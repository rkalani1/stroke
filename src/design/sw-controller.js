/** Page-local consent and once-only reload for service-worker updates. */
const listeners = new Set();
let bound = false;
let updateAccepted = false;
let reloading = false;

export function onUpdateReady(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notify(payload) {
  for (const cb of listeners) {
    try { cb(payload); } catch (_) { /* One listener must not suppress another. */ }
  }
}

function reloadIfAccepted() {
  if (!updateAccepted || reloading) return;
  reloading = true;
  window.location.reload();
}

export function bindSWController() {
  if (bound || typeof navigator === 'undefined' || !navigator.serviceWorker) return;
  bound = true;
  let controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A tab that had no worker was adopted by its own release (requestControl), which is not an update.
    const adopted = !controlled;
    controlled = Boolean(navigator.serviceWorker.controller);
    // Another window or an older worker must not interrupt this page.
    if (updateAccepted) reloadIfAccepted();
    else if (controlled && !adopted) notify({});
  });
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'sw-update-ready') {
      if (data.blocked) updateAccepted = false;
      notify({ version: data.version, message: data.message, blocked: !!data.blocked });
    }
    if (data.type === 'sw-claimed-reload') reloadIfAccepted();
  });
}

/* A tab without a worker (first visit, hard reload) asks the active one to take over, so the screens it opens
   later come from the saved release: offline, and after the next deploy has removed their files. The worker
   agrees only for a page of its own release; a newer one answers "update ready" instead. */
export function requestControl(registration, version) {
  if (!navigator.serviceWorker.controller) registration.active?.postMessage({ type: 'ADOPT_TAB', version });
}

/* What the More panel may claim. A tab the worker does not control (first visit, hard reload; see
   requestControl) still downloads lazily loaded surfaces from the network, so it is not offline-ready.
   `waiting` is an installed update this controlled tab can switch to with Reload. */
export function offlineState(registration) {
  const controlled = Boolean(typeof navigator !== 'undefined' && navigator.serviceWorker?.controller);
  const waiting = controlled && Boolean(registration?.waiting);
  return { waiting, status: !controlled ? 'Saved for offline use · this tab needs internet until reopened' : waiting ? 'Available offline · update ready' : 'Available offline · links need internet' };
}

/* Called only by the visible Reload action; a blocked request can be retried. */
export async function acceptUpdate(worker) {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return;
  bindSWController();
  const reg = await navigator.serviceWorker.getRegistration();
  // Resolve the current waiting worker first; a saved reference may be stale.
  const target = reg?.waiting || worker || reg?.active;
  if (!target) return;
  updateAccepted = true;
  try {
    target.postMessage({ type: 'CLAIM_AND_RELOAD' });
  } catch (error) {
    updateAccepted = false;
    throw error;
  }
}
