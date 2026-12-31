import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BUILD_PUBLIC_DEMO, BUILD_TARGET_MARKER } from './build-flags.js';
import { NAV_ICONS, SearchIcon } from './components/NavIcons.jsx';
import { parseWorkspaceRoute } from './workspace-routing.js';
import { clearRetiredStorage } from './retired-storage.js';
import { applyTheme, bootstrapTheme, getThemePref, setThemePref } from './design/theme.js';
import { bindSWController, onUpdateReady, acceptUpdate, offlineState, requestControl } from './design/sw-controller.js';
import { opensSearch } from './design/shortcuts.js';
const InstallAppButton = lazy(() => import('./components/InstallAppButton.jsx').then(module => ({ default: module.InstallAppButton })));
const Trials = lazy(() => import('./Trials.jsx'));
// Evidence props are stable, so memo keeps the hidden surface from re-running its search on every keystroke and clock tick.
const Reference = lazy(() => import('./Reference.jsx').then(module => ({ default: React.memo(module.default) })));
const Tools = lazy(() => import('./Tools.jsx'));
// Loaded from the calculators chunk: a chunk of its own splits the shared field code and grows the first download.
const Fte = lazy(() => import('./Tools.jsx').then(module => ({ default: module.Fte })));
const QuickSearch = lazy(() => import('./components/QuickSearch.jsx'));
const APP_VERSION = '8.2.0';
const getPublicDemoMode = () => {
  if (BUILD_PUBLIC_DEMO) return true;
  return /(^|\.)github\.io$/i.test(window.location.hostname || '');
};
const PUBLIC_DEMO_MODE = getPublicDemoMode();
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' };
const MAP_URL = 'https://rkalani1.github.io/telestroke-expansion-map/';
const UPDATE_READY_TEXT = 'A new version is ready. Updating reloads this page and clears its entries; finish or copy what you need first.';
// macOS and iPadOS: Command is the shortcut modifier, and Control+K is the native
// "delete to end of line" inside text fields.
const MAC_LIKE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || navigator.userAgentData?.platform === 'macOS';
// At phone and tablet widths the primary nav docks to the bottom of the screen (shell.css), so
// More (top right) comes before it in the DOM: focus runs brand → search → More → nav there,
// and left to right (brand → search → nav → More) on the desktop header.
const NAV_DOCKED_QUERY = '(max-width: 768px)';
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const list = window.matchMedia(query), change = () => setMatches(list.matches);
    change();
    if (list.addEventListener) list.addEventListener('change', change); else list.addListener(change);
    return () => { if (list.removeEventListener) list.removeEventListener('change', change); else list.removeListener(change); };
  }, [query]);
  return matches;
}
class SurfaceBoundary extends React.Component {
  state = { failed: false, dismissed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    // An optional surface (`dismissable`) that failed to download must not hold the screen, so it can be stood down
    // for this session.
    if (this.state.dismissed) return null;
    // `bundled`: the shell itself, which travels in the page's first download, so there is no download to retry.
    const { label, bundled, dismissable } = this.props;
    return <section role="alert" className="retirement-message">{dismissable && <button type="button" className="utility-action" onClick={() => this.setState({ dismissed: true })}>Dismiss and return to your work</button>}
      <h1>{label} unavailable</h1><p>{bundled ? `The ${label.toLowerCase()} could not be shown.` : `The ${label} download failed. Reload when connected to retry.`} Reloading clears calculator and screener entries.</p>
      <button type="button" className="workspace-secondary-action" onClick={() => { if (window.confirm('Reload? Calculator and screener entries will be cleared.')) location.reload(); }}>Reload</button></section>;
  }
}

function App() {
  const utilitiesRef = useRef(null);
  const [utilitiesVisited, setUtilitiesVisited] = useState(false);
  const [route, setRoute] = useState(() => parseWorkspaceRoute(location.hash));
  // Per-surface scroll memory.
  const scrollMemory = useRef({ surface: route.surface, sub: route.sub || route.tool || '', positions: {}, pending: null });
  const [evidenceVisited, setEvidenceVisited] = useState(route.surface === 'evidence');
  const [patient, setPatient] = useState(0);
  const [trialsVisited, setTrialsVisited] = useState(route.surface === 'trials');
  const [theme, setTheme] = useState(getThemePref);
  // The theme chosen in another window of this browser is followed here.
  useEffect(() => {
    const sync = () => { setTheme(getThemePref()); applyTheme(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const [updateReady, setUpdateReady] = useState(null);
  // After Later, More keeps an "Update" marker until the waiting version is accepted, so a
  // deferred update is never forgotten while the old clinical content stays on screen.
  const [updateDeferred, setUpdateDeferred] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState('Checking offline availability…');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setInstalled] = useState(() => Boolean(navigator.standalone || matchMedia('(display-mode: standalone)').matches));
  const [searchOpen, setSearchOpen] = useState(false), [searchVisited, setSearchVisited] = useState(false);
  const navDocked = useMediaQuery(NAV_DOCKED_QUERY);
  const openSearch = () => { setSearchVisited(true); setSearchOpen(true); };
  useEffect(() => {
    // Ctrl/⌘ K from anywhere (macOS leaves Control+K to text fields); no single-key shortcut (WCAG 2.1.4).
    const onKey = event => { if (opensSearch(event, { macLike: MAC_LIKE })) { event.preventDefault(); openSearch(); } };
    // Chrome reveals only the caret line of a text area reached with Tab, and leaves a field that is
    // already half visible where it is, under the docked nav or update notice. The root scroll padding
    // and each field's scroll margin reserve that chrome, and scrollIntoView honours both, so the whole
    // field and its focus ring come into view.
    const reveal = ({ key, target }) => {
      if (key !== 'Tab' || target.tagName !== 'TEXTAREA' && !target.closest?.('.calc-item, .nihss-row')) return;
      // A radio or checkbox is seen as its whole label, which reaches further than the control itself.
      const shown = target.matches('[type="radio"], [type="checkbox"]') && target.closest('label') || target;
      shown.scrollIntoView({ block: 'nearest' });
      // A bar pinned to an edge can still cover it: move the page by what that bar covers. Which way follows the
      // edge the bar sits at, not the overlap: a field can disappear entirely behind a bar at the lower edge.
      for (const bar of document.querySelectorAll('.workspace-update, .workspace-secondary')) {
        if (getComputedStyle(bar).position !== 'fixed') continue;
        const edge = bar.getBoundingClientRect(), field = shown.getBoundingClientRect();
        if (edge.bottom <= field.top || edge.top >= field.bottom) continue;
        window.scrollBy(0, edge.top + edge.bottom > innerHeight ? field.bottom - edge.top : field.top - edge.bottom);
      }
    };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', reveal);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', reveal); };
  }, []);
  // Connectivity for the external-links strip: app content works offline, those links do not.
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', sync); window.addEventListener('offline', sync);
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); };
  }, []);
  // "Search everything" in Evidence and Calculators: the global search opens with the same words (`open` carries them).
  useEffect(() => {
    const searchAll = event => { setSearchVisited(true); setSearchOpen(event.detail); };
    window.addEventListener('search-everything', searchAll);
    return () => window.removeEventListener('search-everything', searchAll);
  }, []);
  // The More panel closes on Escape, a press outside it, or focus moving outside it, so it never covers
  // the focused control (WCAG 2.4.11). A dialog it opened (the install sheet is portalled) is not outside.
  useEffect(() => {
    const close = event => {
      const panel = utilitiesRef.current;
      if (!panel?.open) return;
      if (event.type === 'keydown') {
        // An open dialog (the install sheet) handles its own Escape and restores focus.
        if (event.key !== 'Escape' || document.activeElement?.closest?.('[role="dialog"]')) return;
        const inside = panel.contains(document.activeElement);
        panel.open = false;
        if (inside) panel.querySelector('summary')?.focus();
        return;
      }
      const target = event.target;
      if (!(target instanceof Node) || panel.contains(target) || (target instanceof Element && target.closest('[role="dialog"]'))) return;
      panel.open = false;
    };
    document.addEventListener('keydown', close); document.addEventListener('pointerdown', close); document.addEventListener('focusin', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close); document.removeEventListener('focusin', close); };
  }, []);
  useLayoutEffect(() => {
    const header = document.querySelector('.workspace-header');
    if (!header) return undefined;
    const sync = () => document.documentElement.style.setProperty('--header-h', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    sync();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    observer?.observe(header);
    return () => observer?.disconnect();
  }, [navDocked]);
  // Browser chrome follows data-theme, which System mode also changes outside React on an OS scheme flip.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const sync = () => {
      const surface = getComputedStyle(document.documentElement).getPropertyValue('--c-surface').trim().split(/\s+/).map(Number);
      if (meta && surface.length === 3 && surface.every(Number.isFinite)) meta.setAttribute('content', `rgb(${surface.join(',')})`);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  // Dark-theme text prints pale grey on white paper: print in the light theme, then return.
  useEffect(() => {
    const { dataset } = document.documentElement, light = () => { dataset.theme = 'light'; };
    window.addEventListener('beforeprint', light); window.addEventListener('afterprint', applyTheme);
    return () => { window.removeEventListener('beforeprint', light); window.removeEventListener('afterprint', applyTheme); };
  }, []);
  useEffect(() => {
    if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/tools`);
    // The per-surface memory below is the only scroll restoration on hash routes.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // A hash the page has no element for makes the browser scroll to the top, and on a slow device it does so
    // before the route change arrives. So where a surface was left is taken when the person acts, not later.
    const mark = () => { const memory = scrollMemory.current; memory.left = { surface: memory.surface, sub: memory.sub, y: window.scrollY }; };
    // Each surface keeps its own scroll position (per sub-tab) unless the route names a target.
    const changed = () => {
      const next = parseWorkspaceRoute(location.hash), memory = scrollMemory.current, sub = next.sub || next.tool || '';
      if (utilitiesRef.current?.open) utilitiesRef.current.open = false;
      if (next.surface !== memory.surface) {
        const left = memory.left?.surface === memory.surface && memory.left.sub === memory.sub ? memory.left.y : window.scrollY;
        memory.positions[memory.surface] = { sub: memory.sub, y: left };
        const saved = memory.positions[next.surface];
        memory.pending = next.tool || next.focusId ? null : { surface: next.surface, y: saved && saved.sub === sub ? saved.y : 0 };
      }
      memory.surface = next.surface; memory.sub = sub;
      setRoute(next); if (next.surface === 'trials') setTrialsVisited(true); if (next.surface === 'evidence') setEvidenceVisited(true);
    };
    window.addEventListener('hashchange', changed);
    ['pointerdown', 'keydown'].forEach(type => window.addEventListener(type, mark, { passive: true, capture: true }));
    // A wheel or trackpad moves the page without either; once the address names another page it is no longer this one's.
    const scrolled = () => { if (parseWorkspaceRoute(location.hash).surface === scrollMemory.current.surface) mark(); };
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      window.removeEventListener('hashchange', changed); window.removeEventListener('scroll', scrolled);
      ['pointerdown', 'keydown'].forEach(type => window.removeEventListener(type, mark, { capture: true }));
    };
  }, []);
  useLayoutEffect(() => {
    const memory = scrollMemory.current;
    if (memory.pending?.surface !== route.surface) return;
    const { y } = memory.pending;
    memory.pending = null;
    // A lazily mounted surface grows after the first paint, so the saved offset rarely fits at once. Each
    // attempt goes as near it as the page reaches, so a surface that comes back shorter opens beside what was
    // being read. Frames carry the first ten seconds; after that the workspace's own growth is the signal, for
    // up to thirty, because a loaded machine can take that long to render a surface and a frame budget alone
    // leaves the page at the top. Reaching the offset, the user scrolling or typing, and the route changing all
    // end it, so nothing pulls a settled page away.
    const started = performance.now();
    let frame = 0, timer = 0, observer = null;
    const stop = () => { cancelAnimationFrame(frame); clearInterval(timer); observer?.disconnect(); observer = null; };
    const attempt = () => {
      const page = document.documentElement.scrollHeight;
      window.scrollTo(0, Math.min(y, Math.max(0, page - window.innerHeight)));
      if (Math.abs(window.scrollY - y) <= 2) stop();
    };
    // One budget, not two: the retry runs for thirty seconds whether or not anything is observing. The ten-second
    // frame budget assumed an observer was always attached, but a surface that unmounts on leave (Calculators)
    // comes back through Suspense, and while its fallback is on screen #workspace-main is not in the document, so
    // nothing was observed and the retry stopped at ten seconds — on a loaded machine, before the surface arrived.
    const running = () => performance.now() - started < 30000;
    const tick = () => { attempt(); if (running()) frame = requestAnimationFrame(tick); };
    // A timer as well as frames: a loaded machine, or a page the browser does not consider visible, can starve
    // requestAnimationFrame entirely, and the retry above is the only thing that carries the position to a surface
    // that is still growing. Seen on a build runner under a full parallel suite, where the page stayed at the top
    // with the saved offset never applied. The timer costs one call every 120 ms for as long as the retry lasts.
    const beat = () => { if (!running()) { stop(); return; } attempt(); };
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    events.forEach(type => window.addEventListener(type, stop, { passive: true }));
    // The workspace when it is there, the body otherwise: the body is always in the document, and growing is what
    // the restore is waiting for wherever it happens.
    const watched = document.getElementById('workspace-main') || document.body;
    if (watched && typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => { if (running()) attempt(); else stop(); });
      observer.observe(watched);
    }
    attempt();
    if (Math.abs(window.scrollY - y) > 2) { frame = requestAnimationFrame(tick); timer = setInterval(beat, 120); }
    return () => { stop(); events.forEach(type => window.removeEventListener(type, stop)); };
  }, [route]);
  // The window title and the main region name the current page, so screen readers and tab switchers confirm a route change.
  const pageName = { trials: { tables: 'Trial tables', database: 'Trial database' }[route.sub] || 'Trials', evidence: 'Evidence', tools: 'Calculators', fte: 'FTE calculator', retired: 'Page retired' }[route.surface];
  useEffect(() => { document.title = `Stroke · ${pageName}`; }, [pageName]);
  // Search gives focus back to what opened it, above the page it opens or on a surface now hidden: unless a target on
  // that page has taken it (a field or study), the page does.
  // A link that opens another tab is hidden with its own page: that page takes the focus too.
  const searchOpener = useRef(null), shownSurface = useRef(route.surface);
  // A tap on the primary nav leaves focus on the link, and neither the new title nor the main landmark's
  // name is announced on a hash route change: the surface changed with no confirmation at all. The new
  // page name goes to a polite region instead — but only when the focus below has not moved into main,
  // which names the surface as it lands there, so the two never announce the same change twice.
  const [surfaceName, setSurfaceName] = useState('');
  useEffect(() => {
    const main = document.getElementById('workspace-main'), at = document.activeElement, target = route.tool || route.focusId;
    const changed = shownSurface.current !== route.surface;
    const left = changed && !target && (at === document.body || at.closest('[hidden], .workspace-utilities'));
    shownSurface.current = route.surface;
    const focused = Boolean(left || searchOpener.current && (at === searchOpener.current || !main.contains(at)));
    if (focused) main.focus({ preventScroll: true });
    searchOpener.current = null;
    // Only a surface change, so a move inside one (a Trials tab, a tool deep link) neither repeats the
    // surface nor cancels an announcement still being read.
    if (changed) setSurfaceName(focused ? '' : pageName);
  }, [route]);
  // shell.css reads the surface on screen.
  useLayoutEffect(() => { document.documentElement.dataset.surface = route.surface; }, [route.surface]);
  // While the update notice floats at the bottom, the root scroll padding keeps keyboard focus
  // above it (WCAG 2.4.11); shell.css reads the notice's measured height.
  const updateNotice = useRef(null);
  const noticeShown = Boolean(updateReady);
  useLayoutEffect(() => {
    const root = document.documentElement, notice = updateNotice.current;
    if (!noticeShown || !notice) return undefined;
    const measure = () => root.style.setProperty('--update-notice-h', `${Math.ceil(notice.getBoundingClientRect().height)}px`);
    measure(); root.dataset.updateNotice = '';
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(notice);
    return () => { observer?.disconnect(); delete root.dataset.updateNotice; root.style.removeProperty('--update-notice-h'); };
  }, [noticeShown]);
  useEffect(() => {
    bindSWController();
    const unsubscribe = onUpdateReady(payload => setUpdateReady(payload));
    const beforeInstall = event => { event.preventDefault(); setInstallPrompt(event); };
    const installed = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener('beforeinstallprompt', beforeInstall); window.addEventListener('appinstalled', installed);
    // An installed app can stay open or be resumed for days; re-check for a new version when it
    // becomes visible again (at most every 30 min) and hourly while open. Activation stays behind Reload;
    // an update deferred with Later is offered again at each re-check.
    let registration = null, lastCheck = Date.now();
    // More's status line and the offer of an installed update.
    const sync = () => {
      if (!registration) return;
      const next = offlineState(registration);
      setOfflineStatus(next.status);
      if (next.waiting) setUpdateReady(prev => prev || {});
    };
    const recheck = () => {
      if (!registration || document.visibilityState !== 'visible' || Date.now() - lastCheck < 30 * 60000) return;
      lastCheck = Date.now();
      if (registration.active) { sync(); requestControl(registration, APP_VERSION); }
      registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', recheck); window.addEventListener('pageshow', recheck);
    const recheckTimer = setInterval(recheck, 60 * 60000);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', sync);
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).then(reg => {
        registration = reg;
        const watch = worker => {
          if (!worker) return;
          let saved = worker.state !== 'installing';
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed') { saved = true; sync(); }
            if (worker.state === 'activated') requestControl(reg, APP_VERSION);
            // A saved worker also ends as redundant, when a newer one replaces it; only an unsaved one failed.
            if (worker.state === 'redundant' && !saved) setOfflineStatus(reg.active ? 'Update download failed; current version kept' : 'Offline download failed; this tab needs internet');
          });
        };
        watch(reg.installing); watch(reg.waiting); reg.addEventListener('updatefound', () => watch(reg.installing));
        if (reg.active) { sync(); requestControl(reg, APP_VERSION); }
        reg.update().catch(() => {});
      }).catch(() => setOfflineStatus('Offline mode unavailable in this browser'));
    } else setOfflineStatus('Offline mode unavailable in this browser');
    return () => { unsubscribe(); window.removeEventListener('beforeinstallprompt', beforeInstall); window.removeEventListener('appinstalled', installed); document.removeEventListener('visibilitychange', recheck); window.removeEventListener('pageshow', recheck); navigator.serviceWorker?.removeEventListener('controllerchange', sync); clearInterval(recheckTimer); };
  }, []);
  // A new patient clears the screener and the last searches too; Calculators clears its own entries.
  const newPatient = () => { setPatient(count => count + 1); setSearchVisited(false); setEvidenceVisited(false); scrollMemory.current.positions = {}; };
  // A tap on the open tab (in the header, or in the bar docked below the content), or the brand returns
  // to the top of the surface already shown, at once (no motion) and with focus on the pressed link. A modified click opens
  // another tab or window.
  const toTop = event => {
    const link = event.target.closest('.workspace-header a, .workspace-secondary a');
    // Against the address bar, not the rendered route: a tap is answered before the next render, so on two taps in
    // quick succession this still held the surface the first one left, and the second read as a tap on the tab
    // already open — scrolling to the top of a surface it was in fact opening, over the position being restored.
    const here = parseWorkspaceRoute(location.hash).surface;
    if (!link || link.target || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || parseWorkspaceRoute(link.hash).surface !== here) return;
    window.scrollTo(0, 0); link.focus({ preventScroll: true });
  };
  // The map is another site: a tab that opens a browser tab, never marked as the current page.
  const primaryNav = <nav key="nav" className="workspace-secondary" aria-label="Primary navigation">{[['tools', '#/tools', 'Calculators'], ['map', MAP_URL, 'Map'], ['trials', '#/trials', 'Trials'], ['evidence', '#/evidence', 'Evidence']].map(([surface, href, label]) => { const Icon = NAV_ICONS[surface]; return <a key={surface} href={href} aria-current={route.surface === surface ? 'page' : undefined} {...(surface === 'map' && NEW_TAB)}><Icon /><span>{label}</span></a>; })}</nav>;
  const openEvidence = <a key="openevidence" className="workspace-openevidence" href="https://www.openevidence.com/" {...NEW_TAB}>OpenEvidence</a>;
  const failedUpdate = () => setUpdateReady({ message: 'Update failed. This version stays open; try again when connected.' });
  const utilities = <details key="more" ref={utilitiesRef} className="workspace-utilities" onToggle={event => { if (event.currentTarget.open) setUtilitiesVisited(true); }}><summary aria-label={updateDeferred ? 'More utilities, update ready' : 'More utilities'}>More{updateDeferred && <span className="workspace-utilities__badge" aria-hidden="true">Update</span>}</summary><div className="utility-panel">{updateDeferred && <button type="button" className="utility-action utility-update" onClick={() => acceptUpdate().catch(failedUpdate)}>Update now · reloads and clears entries</button>}<a className="utility-action" href="#/fte" aria-current={route.surface === 'fte' ? 'page' : undefined} onClick={() => { utilitiesRef.current.open = false; }}>FTE calculator</a><label className="workspace-field utility-theme"><span>Theme</span><select aria-label="Theme" value={theme} onChange={e => { setThemePref(e.target.value); setTheme(e.target.value); }}>{[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>{utilitiesVisited && <SurfaceBoundary label="Install options"><Suspense fallback={<p role="status">Loading install options…</p>}><InstallAppButton installPrompt={installPrompt} isInstalled={isInstalled} onInstall={async () => { if (!installPrompt) return; try { await installPrompt.prompt(); const choice = await installPrompt.userChoice; if (choice.outcome === 'accepted') setInstalled(true); setInstallPrompt(null); } catch { setInstallPrompt(null); setOfflineStatus('The browser declined the install prompt; add it from the browser menu instead'); } }} /></Suspense></SurfaceBoundary>}<div className="utility-about"><p className="utility-shortcuts"><kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> search</p><p>Version {APP_VERSION}</p><p role="status">{offlineStatus}</p></div></div></details>;
  return <div className="app-shell workspace-shell" data-build={BUILD_TARGET_MARKER} data-demo={PUBLIC_DEMO_MODE ? 'synthetic' : 'private'} data-version={APP_VERSION} onClick={toTop}>
    <a className="workspace-skip" href="#workspace-main" onClick={event => { event.preventDefault(); const main = document.getElementById('workspace-main'); main?.focus(); main?.scrollIntoView({ block: 'start' }); }}>Skip to content</a>
    <header className="workspace-header"><a className="workspace-brand" href="#/tools"><span className="workspace-mark" aria-hidden="true"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg></span><span className="workspace-brand__name">Stroke</span></a>
      {/* The visible "Search" starts the accessible name (WCAG 2.5.3); the shortcut hint is decoration. */}
      <button type="button" className="workspace-search" onClick={openSearch} aria-keyshortcuts="Control+K Meta+K"><SearchIcon /><span className="workspace-search__text">Search</span><span className="sr-only"> calculators, evidence and trials</span><kbd aria-hidden="true">{MAC_LIKE ? '⌘K' : 'Ctrl K'}</kbd></button>
      {/* Docked at the lower edge (shell.css, 768 px and below) the nav is rendered after <main>, so Tab reaches it where it is
          seen rather than ahead of every field it sits below (WCAG 2.4.3); the
          header then holds the brand, Search, OpenEvidence and More in that order. Both branches are arrays, so crossing the breakpoint
          reconciles More by key instead of remounting it with its panel. */}
      {navDocked ? [openEvidence, utilities] : [primaryNav, openEvidence, utilities]}</header>
    {/* Only a tab the worker controls has every screen offline; otherwise (a first visit until its download is complete,
        no service worker) the banner repeats the More panel's status, which says this tab needs internet. */}
    <p className="workspace-offline" role="status">{online ? '' : `Offline · ${navigator.serviceWorker?.controller ? 'the workspace still works; external and source links need internet' : offlineStatus}`}</p>
    {searchVisited && <SurfaceBoundary label="Search" dismissable><Suspense fallback={null}><QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} onOpenPage={opener => { searchOpener.current = opener; }} version={APP_VERSION} /></Suspense></SurfaceBoundary>}
    {/* Always rendered, so screen readers hear the update notice when it appears; a live region inserted together with its text often is not announced. */}
    <p id="app-update-status" className="sr-only" role="status">{updateReady ? updateReady.message || UPDATE_READY_TEXT : ''}</p>
    {/* Empty until a surface change that moves no focus, and always rendered, for the same reason. */}
    <p id="app-surface-status" className="sr-only" role="status">{surfaceName}</p>
    {updateReady && <aside ref={updateNotice} className="workspace-update" aria-label="App update"><p>{updateReady.message || UPDATE_READY_TEXT}</p><button type="button" onClick={() => acceptUpdate().catch(failedUpdate)}>Reload to update</button><button type="button" onClick={() => { setUpdateReady(null); setUpdateDeferred(true); requestAnimationFrame(() => utilitiesRef.current.firstChild.focus()); }}>Later</button></aside>}
    <main id="workspace-main" tabIndex={-1} aria-label={pageName}>
      {trialsVisited && <div hidden={route.surface !== 'trials'}><SurfaceBoundary key={patient} label="Trials"><Suspense fallback={<p role="status">Loading trials…</p>}><Trials sub={route.sub || 'screener'} onNavigate={sub => { location.hash = sub === 'screener' ? '#/trials' : `#/trials/${sub}`; }} active={route.surface === 'trials'} /></Suspense></SurfaceBoundary></div>}
      {evidenceVisited && <div hidden={route.surface !== 'evidence'}><SurfaceBoundary label="Evidence"><Suspense fallback={<p>Loading evidence…</p>}><Reference version={APP_VERSION} focusId={route.focusId} active={route.surface === 'evidence'} /></Suspense></SurfaceBoundary></div>}
      {route.surface === 'tools' && <SurfaceBoundary label="Calculators"><Suspense fallback={<p>Loading calculators…</p>}><Tools tool={route.tool} request={route} onNewPatient={newPatient} /></Suspense></SurfaceBoundary>}
      {route.surface === 'fte' && <SurfaceBoundary label="FTE calculator"><Suspense fallback={<p>Loading FTE calculator…</p>}><Fte /></Suspense></SurfaceBoundary>}
      {/* One plain name for the heading and the window title; Search opens the global search dialog. */}
      {route.surface === 'retired' && <section className="retirement-message"><h1>Page retired</h1><p>This page is no longer part of Stroke. The Encounter and Protocols tabs were removed; the Encounter calculators are now in Calculators.</p><p className="workspace-inline-links"><button type="button" onClick={openSearch}>Search</button><a href="#/tools">Calculators</a><a href="#/evidence">Evidence</a></p></section>}
    </main>
    {navDocked && primaryNav}
  </div>;
}
bootstrapTheme();
clearRetiredStorage();
// A failure anywhere outside a surface used to leave an empty page; the boundary keeps a message
// and the reload affordance on screen instead.
createRoot(document.getElementById('root')).render(<SurfaceBoundary label="Workspace" bundled><App /></SurfaceBoundary>);
