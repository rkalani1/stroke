import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Encounter from './Encounter.jsx';
import { BUILD_PUBLIC_DEMO, BUILD_TARGET_MARKER } from './build-flags.js';
import { newEncounter, updateEncounter, setEncounterReviewedScore, encounterVolume, protocolVolumeEstimate, protocolEncounter, encounterNihss, encounterTiming, copySummary, buildSummary, outputWarnings } from './workspace-state.js';
import { restoreEncounter, saveEncounter, clearSavedEncounter, keepEncounterPref, setKeepEncounterPref } from './encounter-persistence.js';
import { documentationLabel, copyStatusMessage } from './documentation-output.js';
import { focusEncounterTarget } from './encounter-overview.js';
import CaseBar from './components/CaseBar.jsx';
import { NAV_ICONS, SearchIcon } from './components/NavIcons.jsx';
import { revealProtocolTarget } from './protocol-navigation.js';
import { parseWorkspaceRoute } from './workspace-routing.js';
import { ENCOUNTER_DETAIL_GROUPS } from './encounter-details.js';
import { bootstrapTheme, getThemePref, setThemePref } from './design/theme.js';
import { bindSWController, onUpdateReady, acceptUpdate, offlineState } from './design/sw-controller.js';
import { opensSearch } from './design/shortcuts.js';
const InstallAppButton = lazy(() => import('./components/InstallAppButton.jsx').then(module => ({ default: module.InstallAppButton })));
import { elapsedEncounterTime } from './clinical/encounter-time.js';
import { useCurrentTime } from './use-current-time.js';
const ProtectedProtocols = lazy(() => import('./ProtectedProtocols.jsx'));
const Trials = lazy(() => import('./Trials.jsx'));
// Evidence props are stable, so memo keeps the hidden surface from re-running its search on every keystroke and clock tick.
const Reference = lazy(() => import('./Reference.jsx').then(module => ({ default: React.memo(module.default) })));
const Tools = lazy(() => import('./Tools.jsx'));
const QuickSearch = lazy(() => import('./components/QuickSearch.jsx'));
const QuickReference = lazy(() => import('./components/QuickReference.jsx'));
const APP_VERSION = '7.15.0';
const getPublicDemoMode = () => {
  if (BUILD_PUBLIC_DEMO) return true;
  return /(^|\.)github\.io$/i.test(window.location.hostname || '');
};
const PUBLIC_DEMO_MODE = getPublicDemoMode();
const MAP_URL = 'https://rkalani1.github.io/telestroke-expansion-map/';
const UPDATE_READY_TEXT = 'A new version is ready. Updating reloads this page and clears its session; finish or copy your note first.';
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
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed && this.props.styled) return <section role="alert" className="retirement-message"><h1>{this.props.label} unavailable</h1><p>The {this.props.label.toLowerCase()} download failed. Your Encounter entries remain in this session. Return to Encounter, or explicitly reload when connected to retry; reloading clears the session.</p><p className="workspace-inline-links"><a href="#/encounter">Return to Encounter</a></p><button type="button" className="workspace-secondary-action" onClick={() => { if (window.confirm('Reload to retry the download? Current encounter entries will be cleared.')) location.reload(); }}>Reload to retry</button></section>;
    return this.state.failed ? <section role="alert"><h1>{this.props.label || 'Protocols'} unavailable</h1><p>The {(this.props.label || 'Protocols').toLowerCase()} download failed. Your Encounter entries remain in this session. Return to Encounter, or explicitly reload when connected to retry; reloading clears the session.</p><a href="#/encounter">Return to Encounter</a><button type="button" onClick={() => { if (window.confirm('Reload to retry the download? Current encounter entries will be cleared.')) location.reload(); }}>Reload to retry</button></section> : this.props.children;
  }
}

function App() {
  // Opt-in (More panel): a saved Encounter from this tab, under 12 h old and from this version, is restored.
  const [restored, setRestored] = useState(() => restoreEncounter(APP_VERSION));
  const [state, setState] = useState(() => restored ? { ...newEncounter(), ...restored.state } : newEncounter());
  const [keepEncounter, setKeepEncounter] = useState(keepEncounterPref);
  useEffect(() => { if (keepEncounter) saveEncounter(state, APP_VERSION); }, [state, keepEncounter]);
  const utilitiesRef = useRef(null);
  const [utilitiesVisited, setUtilitiesVisited] = useState(false);
  const stateRef = useRef(state); stateRef.current = state;
  const [route, setRoute] = useState(() => parseWorkspaceRoute(location.hash));
  // Per-surface scroll memory; `focus` hands an Encounter target to the next commit.
  const scrollMemory = useRef({ surface: route.surface, sub: route.sub || '', positions: {}, pending: null, focus: null });
  const [protocolVisited, setProtocolVisited] = useState(route.surface === 'protocols');
  const [evidenceVisited, setEvidenceVisited] = useState(route.surface === 'evidence');
  const [trialsVisited, setTrialsVisited] = useState(route.surface === 'trials');
  const [epoch, setEpoch] = useState(0);
  const hasTimestamp = Boolean(Object.values(state.timeline || {}).some(Boolean) || state.note.lkwDate && state.note.lkwTime || state.note.discoveryDate && state.note.discoveryTime || state.note.lastDOACDose || state.note.wakeUpStrokeWorkflow.sleepMidpoint || state.actions.consentTime || state.actions.evtConsentTime || state.actions.administrationTime || state.actions.punctureTime || state.actions.reperfusionTime);
  const [now, refreshNow] = useCurrentTime(hasTimestamp && ['encounter', 'protocols'].includes(route.surface));
  const [theme, setTheme] = useState(getThemePref);
  const [copyStatus, setCopyStatus] = useState('');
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
    // Chrome reveals only the caret line of a text area reached with Tab, which can leave the rest of
    // the field and its focus indicator under the docked nav or update notice; the root scroll padding
    // reserves that chrome, so bring the whole field into view. The frozen Protocols tab is left as is.
    const reveal = ({ key, target }) => key === 'Tab' && target.tagName === 'TEXTAREA' && !target.closest('#tabpanel-protocols') && target.scrollIntoView({ block: 'nearest' });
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
  const update = updater => { refreshNow(); setState(prev => updateEncounter(prev, updater)); setCopyStatus(''); };
  useEffect(() => {
    if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/encounter`);
    // The per-surface memory below is the only scroll restoration on hash routes.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // Each surface keeps its own scroll position (per sub-tab) unless the route names a target.
    const changed = () => {
      const next = parseWorkspaceRoute(location.hash), memory = scrollMemory.current, sub = next.sub || '';
      if (utilitiesRef.current?.open) utilitiesRef.current.open = false;
      if (next.surface !== memory.surface) {
        memory.positions[memory.surface] = { sub: memory.sub, y: window.scrollY };
        const saved = memory.positions[next.surface];
        memory.pending = next.target || next.tool || next.section || next.focusId || memory.focus ? null : { surface: next.surface, y: saved && saved.sub === sub ? saved.y : 0 };
      }
      memory.surface = next.surface; memory.sub = sub;
      setRoute(next); if (next.surface === 'protocols') setProtocolVisited(true); if (next.surface === 'trials') setTrialsVisited(true); if (next.surface === 'evidence') setEvidenceVisited(true);
    };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useLayoutEffect(() => {
    const memory = scrollMemory.current;
    if (memory.pending?.surface !== route.surface) return;
    const { y } = memory.pending;
    memory.pending = null;
    // Lazily mounted surfaces grow after the first paint; retry briefly until the
    // saved offset fits, and stop as soon as the user scrolls or types.
    let frames = 0, frame = 0;
    const attempt = () => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && frames++ < 60) frame = requestAnimationFrame(attempt); };
    const stop = () => cancelAnimationFrame(frame);
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    events.forEach(type => window.addEventListener(type, stop, { passive: true }));
    attempt();
    return () => { stop(); events.forEach(type => window.removeEventListener(type, stop)); };
  }, [route]);
  useEffect(() => {
    const memory = scrollMemory.current;
    if (route.surface !== 'encounter' || !memory.focus) return;
    const { id, then } = memory.focus;
    memory.focus = null;
    const frame = requestAnimationFrame(() => { focusEncounterTarget(id); then?.(); });
    return () => cancelAnimationFrame(frame);
  }, [route, epoch]);
  // The window title names the current surface, so screen readers and tab switchers confirm a route change.
  useEffect(() => {
    const label = { encounter: 'Encounter workspace', protocols: route.sub === 'ich' ? 'ICH protocols' : 'Ischemic protocols', trials: 'Trials', evidence: 'Evidence', tools: 'Calculators', retired: 'Page retired' }[route.surface];
    document.title = label ? `Stroke · ${label}` : 'Stroke';
  }, [route.surface, route.sub]);
  // shell.css sizes the root scroll padding per surface (the Encounter's sticky section nav).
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
  // Tool deep links reveal their target on navigation, and again when a diagnosis change first
  // renders a gated tool; other diagnosis edits never move scroll or focus.
  const toolReveal = useRef({ route: null, missing: false });
  useEffect(() => {
    if ((!route.tool && !route.section) || route.surface !== 'encounter') return;
    const routeChanged = toolReveal.current.route !== route;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(route.section ? `encounter-details-${route.section}` : `calc-${route.tool}`);
      const wasMissing = !routeChanged && toolReveal.current.missing;
      toolReveal.current = { route, missing: !target };
      // A diagnosis-gated tool is not rendered yet: show the inline 'needs a … encounter' action instead.
      if (!target) { if (routeChanged) { window.scrollTo(0, 0); (document.querySelector('#workspace-main .workspace-inline-action button') || document.getElementById('input-diagnosis'))?.focus({ preventScroll: true }); } return; }
      if (!routeChanged && !wasMissing) return;
      const container = target.closest('details'); if (container) container.open = true;
      target.querySelectorAll('details:not(.source-limits)').forEach(detail => { detail.open = true; });
      target.scrollIntoView({ block: 'start', behavior: 'auto' });
      const control = target.matches('input,select,button') ? target : target.querySelector('input,select,button,summary');
      (control || target).focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [route, state.note.diagnosisCategory]);
  useEffect(() => {
    if (route.surface !== 'protocols' || !route.target) return;
    const reveal = () => revealProtocolTarget(route.target);
    if (reveal()) return;
    const observer = new MutationObserver(() => { if (reveal()) observer.disconnect(); });
    observer.observe(document.getElementById('workspace-main'), { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [route]);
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
    const recheck = () => {
      if (!registration || document.visibilityState !== 'visible' || Date.now() - lastCheck < 30 * 60000) return;
      lastCheck = Date.now();
      const next = offlineState(registration);
      if (next.waiting) { setOfflineStatus(next.status); setUpdateReady(prev => prev || {}); }
      registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', recheck); window.addEventListener('pageshow', recheck);
    const recheckTimer = setInterval(recheck, 60 * 60000);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).then(reg => {
        registration = reg;
        if (reg.waiting) setUpdateReady({});
        const watch = worker => worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') { const next = offlineState(reg); setOfflineStatus(next.status); if (next.waiting) setUpdateReady({}); }
          if (worker.state === 'redundant') setOfflineStatus(reg.active ? 'Update download failed; current version kept' : 'Offline download failed; this tab needs internet');
        });
        watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
        if (reg.active) setOfflineStatus(offlineState(reg).status);
        reg.update().catch(() => {});
      }).catch(() => setOfflineStatus('Offline mode unavailable in this browser'));
    } else setOfflineStatus('Offline mode unavailable in this browser');
    return () => { unsubscribe(); window.removeEventListener('beforeinstallprompt', beforeInstall); window.removeEventListener('appinstalled', installed); document.removeEventListener('visibilitychange', recheck); window.removeEventListener('pageshow', recheck); clearInterval(recheckTimer); };
  }, []);
  const reset = () => {
    if (!window.confirm('Start a new encounter? All current entries, drafts and timers will be cleared.')) return;
    if (utilitiesRef.current) utilitiesRef.current.open = false;
    // The epoch remounts the Encounter too, so partly typed native inputs (a date without its year) are cleared.
    setState(newEncounter()); setEpoch(v => v + 1); setCopyStatus(''); clearSavedEncounter(); setRestored(null);
    // Point the memory at a fresh Encounter first so the outgoing surface's offset is not re-saved; focus then
    // starts at the new Encounter's heading, at the top of the page.
    const here = location.hash === '#/encounter';
    Object.assign(scrollMemory.current, { positions: {}, focus: { id: 'encounter-title', then: () => window.scrollTo(0, 0) }, surface: 'encounter', sub: '', pending: here ? null : { surface: 'encounter', y: 0 } });
    if (here) window.scrollTo(0, 0); else location.hash = '#/encounter';
  };
  // Focus an Encounter target, switching surfaces first when needed; the focus runs
  // after the Encounter panel is visible and replaces any restored scroll offset.
  const goToEncounter = (id, then) => {
    if (parseWorkspaceRoute(location.hash).surface === 'encounter') { focusEncounterTarget(id); then?.(); return; }
    scrollMemory.current.focus = { id, then };
    location.hash = '#/encounter';
  };
  // Every clipboard outcome is reported: a superseded or blocked copy must not look like success.
  const reportCopy = (result, label, onDenied) => {
    setCopyStatus(copyStatusMessage(result, label));
    if (result === 'denied') onDenied();
  };
  const copy = async text => {
    // A preview with time-dependent text (elapsed times, future-time checks) is regenerated before copying.
    if (buildSummary(stateRef.current, Date.now()) !== text) { await generateAndCopy(); return; }
    // Clear first so a repeated identical outcome still changes the live region and is announced again.
    setCopyStatus('');
    const result = await copySummary(stateRef, text, value => navigator.clipboard.writeText(value));
    reportCopy(result, documentationLabel(stateRef.current), () => document.querySelector('[data-generated-note]')?.select());
  };
  // One tap: regenerate the current note from canonical fields, then copy it.
  const generateAndCopy = async () => {
    const current = stateRef.current;
    if (outputWarnings(current).length) { goToEncounter('handoff-title'); return; }
    const text = buildSummary(current, Date.now()), draft = { text, revision: current.revision, stale: false };
    stateRef.current = { ...current, draft };
    setState(prev => prev.revision === current.revision ? { ...prev, draft } : prev);
    setCopyStatus('');
    const result = await copySummary(stateRef, text, value => navigator.clipboard.writeText(value));
    reportCopy(result, documentationLabel(current), () => goToEncounter('handoff-title', () => document.querySelector('[data-generated-note]')?.select()));
  };
  const timing = encounterTiming(state.note, now);
  const volume = encounterVolume(state.volume);
  const sharedProtocol = { ...protocolEncounter(state, now), onChange: (key, value) => update(prev => {
    if (key === 'aspectsScore' || key === 'pcAspects') return setEncounterReviewedScore(prev, key === 'aspectsScore' ? 'aspects' : key, value);
    if (key === 'massEffect') return { ...prev, evtMassEffect: value };
    if (key === 'bpSystolic' || key === 'bpDiastolic') {
      const parts = prev.note.presentingBP.split('/');
      parts[key === 'bpSystolic' ? 0 : 1] = value;
      return { ...prev, note: { ...prev.note, presentingBP: `${parts[0] || ''}/${parts[1] || ''}` } };
    }
    const noteKey = { preMRS: 'premorbidMRS', wakeUpOrUnknownOnset: 'lkwUnknown', ichOnCT: 'ctHemorrhageStatus' }[key] || key;
    const noteValue = key === 'ichOnCT' ? value === null ? '' : value ? 'present' : 'absent' : value;
    return { ...prev, note: { ...prev.note, [noteKey]: noteValue } };
  }) };
  // SAH opens the ICH tab (SAH card, reversal), as the case bar and Encounter BP links do.
  const protocolSub = ['ich', 'sah'].includes(state.note.diagnosisCategory) ? 'ich' : 'ischemic';
  const primaryNav = <nav key="nav" className="workspace-secondary" aria-label="Primary navigation">{[['encounter', '#/encounter', 'Encounter'], ['protocols', `#/protocols/${protocolSub}`, 'Protocols'], ['trials', '#/trials', 'Trials'], ['evidence', '#/evidence', 'Evidence'], ['tools', '#/tools', 'Calculators']].map(([surface, href, label]) => { const Icon = NAV_ICONS[surface]; return <a key={surface} href={href} aria-current={route.surface === surface ? 'page' : undefined}><Icon /><span>{label}</span></a>; })}</nav>;
  const failedUpdate = () => setUpdateReady({ message: 'Update failed. Current encounter remains open; try again when connected.' });
  const utilities = <details key="more" ref={utilitiesRef} className="workspace-utilities" onToggle={event => { if (event.currentTarget.open) setUtilitiesVisited(true); }}><summary aria-label={updateDeferred ? 'More utilities, update ready' : 'More utilities'}>More{updateDeferred && <span className="workspace-utilities__badge" aria-hidden="true">Update</span>}</summary><div className="utility-panel">{updateDeferred && <button type="button" className="utility-action utility-update" onClick={() => acceptUpdate().catch(failedUpdate)}>Update now · reloads and clears this session</button>}<label>Theme<select aria-label="Theme" value={theme} onChange={e => { setThemePref(e.target.value); setTheme(e.target.value); }}>{[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label><button type="button" className="utility-action" onClick={() => { if (utilitiesRef.current) utilitiesRef.current.open = false; reset(); }}>Start new encounter</button><label className="utility-check"><input type="checkbox" checked={keepEncounter} onChange={event => { const on = event.target.checked; setKeepEncounterPref(on); setKeepEncounter(on); if (!on) setRestored(null); }} /> <span>Keep this encounter after a reload<small>This browser tab only, for 12 h; never sent anywhere. New encounter clears it.</small></span></label>{utilitiesVisited && <SurfaceBoundary label="Install options" styled><Suspense fallback={<p role="status">Loading install options…</p>}><InstallAppButton className="w-full justify-center" installPrompt={installPrompt} isInstalled={isInstalled} onInstall={async () => { if (!installPrompt) return; try { await installPrompt.prompt(); const choice = await installPrompt.userChoice; if (choice.outcome === 'accepted') setInstalled(true); setInstallPrompt(null); } catch { setInstallPrompt(null); } }} /></Suspense></SurfaceBoundary>}<p className="utility-shortcuts"><kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> search</p><p>Version {APP_VERSION}</p><p role="status">{offlineStatus}</p></div></details>;
  const externalReferences = <nav className="workspace-external" aria-label="External references"><a href={MAP_URL} target="_blank" rel="noopener noreferrer">Telestroke Map</a><a href="https://ai.uptodate.com/" target="_blank" rel="noopener noreferrer">UpToDate Expert AI</a><a href="https://www.openevidence.com/" target="_blank" rel="noopener noreferrer">OpenEvidence</a></nav>;
  // NIHSS, mRS, renal and GCS tools always render; ICH volume and severity need an ICH encounter, the rest acute ischemic stroke (DAPT also TIA).
  const ichTool = ['ich-volume', 'ich-score'].includes(route.tool);
  const targetUnavailable = route.tool && !['nihss', 'mrs', 'crcl', 'gcs'].includes(route.tool) && (ichTool ? state.note.diagnosisCategory !== 'ich' : !(state.context === 'acute' && (state.note.diagnosisCategory === 'ischemic' || route.tool === 'dapt' && state.note.diagnosisCategory === 'tia')));
  // A section deep link whose group is gated off for this encounter says so instead of silently focusing the diagnosis.
  const sectionGroup = route.section && ENCOUNTER_DETAIL_GROUPS.find(group => group.id === route.section);
  const sectionUnavailable = sectionGroup?.when && !sectionGroup.when(state);
  return <div className="app-shell workspace-shell" data-build={BUILD_TARGET_MARKER} data-demo={PUBLIC_DEMO_MODE ? 'synthetic' : 'private'} data-version={APP_VERSION}>
    <a className="workspace-skip" href="#workspace-main" onClick={event => { event.preventDefault(); const main = document.getElementById('workspace-main'); main?.focus(); main?.scrollIntoView({ block: 'start' }); }}>Skip to content</a>
    <header className="workspace-header"><a className="workspace-brand" href="#/encounter"><span className="workspace-mark" aria-hidden="true"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg></span>Stroke</a>
      {/* The visible "Search" starts the accessible name (WCAG 2.5.3); the shortcut hint is decoration. */}
      <button type="button" className="workspace-search" onClick={openSearch} aria-keyshortcuts="Control+K Meta+K"><SearchIcon /><span className="workspace-search__text">Search</span><span className="sr-only"> protocols, calculators, evidence and trials</span><kbd aria-hidden="true">{MAC_LIKE ? '⌘K' : 'Ctrl K'}</kbd></button>
      {navDocked ? [utilities, primaryNav] : [primaryNav, utilities]}</header>
    {externalReferences}
    {/* Only a tab the worker controls has every screen offline; otherwise (first visit, hard reload, no
        service worker) the banner repeats the More panel's status, which says this tab needs internet. */}
    <p className="workspace-offline" role="status">{online ? '' : `Offline · ${navigator.serviceWorker?.controller ? 'the workspace still works; external and source links need internet' : offlineStatus}`}</p>
    <CaseBar state={state} documentLabel={documentationLabel(state)} blocked={outputWarnings(state).length} onCopy={generateAndCopy} copyStatus={copyStatus} announceCopy={route.surface !== 'encounter'} />
    {searchVisited && <SurfaceBoundary label="Search" styled><Suspense fallback={null}><QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} onFocusEncounter={goToEncounter} version={APP_VERSION} protocolSub={route.surface === 'protocols' && route.sub ? route.sub : protocolSub} /></Suspense></SurfaceBoundary>}
    {/* Always rendered, so screen readers hear the update notice when it appears; a live region inserted together with its text often is not announced. */}
    <p id="app-update-status" className="sr-only" role="status">{updateReady ? updateReady.message || UPDATE_READY_TEXT : ''}</p>
    {updateReady && <aside ref={updateNotice} className="workspace-update" aria-label="App update"><p>{updateReady.message || UPDATE_READY_TEXT}</p><button type="button" onClick={() => acceptUpdate().catch(failedUpdate)}>Reload to update</button><button type="button" onClick={() => { setUpdateReady(null); setUpdateDeferred(true); requestAnimationFrame(() => utilitiesRef.current.firstChild.focus()); }}>Later</button></aside>}
    <main id="workspace-main" tabIndex={-1}>
      <div hidden={route.surface !== 'encounter'}>{restored && <div role="status" className="workspace-result workspace-inline-action" data-tone="neutral" data-restored-encounter><span>{`Encounter restored from this tab (last saved ${new Date(restored.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}). Use New encounter for a different patient.`}</span></div>}{sectionUnavailable && <div role="status" className="workspace-result workspace-inline-action" data-tone="caution"><span>{sectionGroup.title} is not shown for this encounter's diagnosis or setting.</span></div>}{targetUnavailable && <div role="status" className="workspace-result workspace-inline-action" data-tone="caution"><span>{ichTool ? 'This calculator needs an ICH encounter.' : 'This tool needs an acute ischemic stroke encounter.'}</span><button type="button" className="workspace-secondary-action" onClick={() => update(prev => ({ ...prev, context: 'acute', note: { ...prev.note, diagnosisCategory: ichTool ? 'ich' : route.tool === 'dapt' && prev.note.diagnosisCategory === 'tia' ? 'tia' : 'ischemic' } }))}>{ichTool ? 'Set ICH' : 'Set acute ischemic stroke'}</button></div>}<Encounter key={epoch} onReset={reset} state={state} update={update} now={now} copyStatus={copyStatus} onCopy={copy} onGenerateAndCopy={generateAndCopy} onGenerate={text => { setState(prev => ({ ...prev, draft: { text, revision: prev.revision, stale: false } })); setCopyStatus(''); }} /></div>
      {protocolVisited && <div hidden={route.surface !== 'protocols'}>{sharedProtocol.safetyReviewRequired && <p role="status" className="workspace-result workspace-inline-action" data-tone={sharedProtocol.safetyReviewSeverity || 'critical'}><span><strong>IVT card held.</strong> {sharedProtocol.safetyReviewReason || 'Unresolved safety or anticoagulant concern in Encounter.'}</span><a href="#/encounter" onClick={event => { event.preventDefault(); goToEncounter('safety-title'); }}>Review in Encounter</a></p>}<SurfaceBoundary label="Quick reference"><Suspense fallback={null}><QuickReference sub={route.sub || 'ischemic'} weightKg={Number(state.note.weight) > 0 && Number(state.note.weight) <= 350 ? Number(state.note.weight) : undefined} reversal={state.context === 'acute' && ['ich', 'sah'].includes(state.note.diagnosisCategory) ? { agent: state.note.lastDOACType, inr: state.note.inr, lastDoseHours: state.note.lastDOACDose && Number.isFinite(Date.parse(state.note.lastDOACDose)) && Date.parse(state.note.lastDOACDose) <= now ? (now - Date.parse(state.note.lastDOACDose)) / 3600000 : null } : undefined} /></Suspense></SurfaceBoundary><p className="workspace-linked">Linked to Encounter: NIHSS, elapsed time and shared measurements update these cards.</p><SurfaceBoundary key={epoch}><Suspense fallback={<p role="status">Loading protocols…</p>}><ProtectedProtocols encounter={sharedProtocol} key={epoch} active={route.surface === 'protocols'} telestrokeNote={state.note} setTelestrokeNote={change => update(prev => ({ ...prev, note: typeof change === 'function' ? change(prev.note) : change }))} nihssScore={encounterNihss(state).total ?? 0} consultationType={state.consultationType === 'phone' ? 'telephone' : 'video'} pocketCardsCaseEpoch={epoch} managementSubTab={route.sub || 'ischemic'} setManagementSubTab={sub => { location.hash = `#/protocols/${sub}`; }} navigateTo={tab => { if (tab === 'encounter') goToEncounter('input-diagnosis'); else location.hash = '#/tools'; }} timeFromLKW={timing.clock ? elapsedEncounterTime({ time: new Date(timing.timestamp), label: timing.label }, new Date(now)) : null} ichVolumeParams={state.volume} setIchVolumeParams={change => update(prev => ({ ...prev, volume: typeof change === 'function' ? change(prev.volume) : change }))} ichVolumeEstimate={protocolVolumeEstimate(volume)} /></Suspense></SurfaceBoundary></div>}
      {trialsVisited && <div hidden={route.surface !== 'trials'}><SurfaceBoundary label="Trials" styled key={epoch}><Suspense fallback={<p role="status">Loading trials…</p>}><Trials key={epoch} sub={route.sub || 'screener'} onNavigate={sub => { location.hash = sub === 'screener' ? '#/trials' : `#/trials/${sub}`; }} active={route.surface === 'trials'} encounter={state} now={now} /></Suspense></SurfaceBoundary></div>}
      {evidenceVisited && <div hidden={route.surface !== 'evidence'}><SurfaceBoundary label="Evidence" styled><Suspense fallback={<p role="status">Loading evidence…</p>}><Reference version={APP_VERSION} focusId={route.focusId} active={route.surface === 'evidence'} /></Suspense></SurfaceBoundary></div>}
      {route.surface === 'tools' && <SurfaceBoundary label="Calculators" styled><Suspense fallback={<p role="status">Loading calculators…</p>}><Tools state={state} update={update} tool={route.tool} version={APP_VERSION} /></Suspense></SurfaceBoundary>}
      {/* One plain name for the heading and the window title; Search opens the global search dialog. */}
      {route.surface === 'retired' && <section className="retirement-message"><h1>Page retired</h1><p>This page is no longer part of Stroke. Search for what you need, or open Encounter or Calculators.</p><p className="workspace-inline-links"><button type="button" onClick={openSearch}>Search</button><a href="#/encounter">Encounter</a><a href="#/tools">Calculators</a></p></section>}
    </main>
  </div>;
}
bootstrapTheme();
createRoot(document.getElementById('root')).render(<App />);
