import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Encounter from './Encounter.jsx';
import { BUILD_PUBLIC_DEMO, BUILD_TARGET_MARKER } from './build-flags.js';
import { validTimestamp, newEncounter, updateEncounter, setEncounterContext, setEncounterReviewedScore, encounterVolume, protocolVolumeEstimate, protocolEncounter, encounterNihss, encounterTiming, copySummary, buildSummary, outputWarnings } from './workspace-state.js';
import { restoreEncounter, saveEncounter, clearSavedEncounter, keepEncounterPref, setKeepEncounterPref, hasEntries, encounterTabName, renameEncounterTab, reclaimEncounter, CLAIM_KEY, TAB_CHANNEL } from './encounter-persistence.js';
import { documentationLabel, copyStatusMessage } from './documentation-output.js';
import { focusEncounterTarget } from './encounter-overview.js';
import CaseBar, { dayClock } from './components/CaseBar.jsx';
import { NAV_ICONS, SearchIcon } from './components/NavIcons.jsx';
import { revealProtocolTarget } from './protocol-navigation.js';
import { parseWorkspaceRoute } from './workspace-routing.js';
import { ENCOUNTER_DETAIL_GROUPS } from './encounter-details.js';
import { applyTheme, bootstrapTheme, getThemePref, setThemePref } from './design/theme.js';
import { bindSWController, onUpdateReady, acceptUpdate, offlineState, requestControl } from './design/sw-controller.js';
import { opensSearch } from './design/shortcuts.js';
const InstallAppButton = lazy(() => import('./components/InstallAppButton.jsx').then(module => ({ default: module.InstallAppButton })));
import { elapsedEncounterTime } from './clinical/encounter-time.js';
import { useCurrentTime } from './use-current-time.js';
const ProtectedProtocols = lazy(() => import('./ProtectedProtocols.jsx'));
const Trials = lazy(() => import('./Trials.jsx'));
// Evidence props are stable, so memo keeps the hidden surface from re-running its search on every keystroke and clock tick.
const Reference = lazy(() => import('./Reference.jsx').then(module => ({ default: React.memo(module.default) })));
const Tools = lazy(() => import('./Tools.jsx'));
// Loaded from the calculators chunk: a chunk of its own splits the shared field code and grows the first download.
const Fte = lazy(() => import('./Tools.jsx').then(module => ({ default: module.Fte })));
const QuickSearch = lazy(() => import('./components/QuickSearch.jsx'));
const QuickReference = lazy(() => import('./components/QuickReference.jsx'));
const APP_VERSION = '7.27.0';
const getPublicDemoMode = () => {
  if (BUILD_PUBLIC_DEMO) return true;
  return /(^|\.)github\.io$/i.test(window.location.hostname || '');
};
const PUBLIC_DEMO_MODE = getPublicDemoMode();
const MAP_URL = 'https://rkalani1.github.io/telestroke-expansion-map/';
const UPDATE_READY_TEXT = 'A new version is ready. Updating reloads this page and clears its session; finish or copy your note first.';
// Why the kept entries are gone: one sentence per reason restoreEncounter gives (encounter-persistence.js), plus the
// two this shell settles itself. None of them says the entries were made in the window reading them: a browser hands a
// duplicated tab a copy of the whole sessionStorage namespace, so that is the one thing the app cannot know.
// 'unreadable' is a saved time this device's clock cannot be behind — a clock moved backwards, or a stored value that is
// not a number — so the entries can be seconds old; saying they were half a day old would be false, and would bury the
// clock that moved, which every LKW interval, treatment window and door clock is read from. 'damaged' is the copy
// itself rather than its time: it was there, what it held could not be read, and so nothing can be said about its age
// or its contents — the limit is stated as the test states it (12 h or more), and a reason with no sentence of its own
// falls back to the copy, never to an age the app cannot vouch for. 'claimed' and 'cloned' are the two halves of one
// answer: a copy whose single-use claim another window has already spent, and a copy whose window answered for it on
// TAB_CHANNEL while this one was reading it. 'inherited' is the same cloned copy, left on screen because entries have
// been made here since — there is no safe automatic answer once this window's own work is mixed into it, so the
// clinician is told rather than having the screen taken away. The sentences are built from shared fragments, which is
// also what holds this shell inside its module-graph budget (scripts/check-asset-budget.mjs).
const OTHER = 'another window of this app', STILL_OPEN = `${OTHER}, which is still open`;
const CLEARED = 'The kept entries were cleared: ', REENTER = ' Nothing from them was restored — re-enter what this encounter needs.';
const DISCARDED_NOTICE = {
  version: `${CLEARED}the app has been updated since they were saved.`,
  unreadable: `${CLEARED}the time they were saved at could not be read, or this device's clock has moved backwards since. Check the device clock — event times and treatment windows are read from it.`,
  expired: `${CLEARED}they reached the 12-hour limit.`,
  damaged: `${CLEARED}the saved copy could not be read.${REENTER}`,
  claimed: `${CLEARED}${OTHER} has already taken them.${REENTER}`,
  cloned: `${CLEARED}they belong to ${STILL_OPEN}, and this window only inherited a copy of them. Nothing from them is on this screen.`,
  inherited: `Check every entry on this screen against the patient in front of you: this window started from entries that belong to ${STILL_OPEN}. Use New encounter for a different patient.`
};
// macOS and iPadOS: Command is the shortcut modifier, and Control+K is the native
// "delete to end of line" inside text fields.
const MAC_LIKE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || navigator.userAgentData?.platform === 'macOS';
// At phone and tablet widths the primary nav docks to the bottom of the screen (shell.css), so
// More (top right) comes before it in the DOM: focus runs brand → search → More → nav there,
// and left to right (brand → search → nav → More) on the desktop header.
const NAV_DOCKED_QUERY = '(max-width: 768px)';
// Below this width the case bar is two rows (shell.css).
const CASE_BAR_STACKED_QUERY = '(max-width: 1023px)';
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
    // An optional surface (`dismissable`) that failed to download must not hold the screen: the clinical
    // surfaces are what the clinician came for, and a reload to clear this message can take the encounter
    // with it. Dismissing stands the surface down for this session; the shell and the clinical surfaces
    // are not dismissable, because there would be nothing behind them to return to.
    if (this.state.dismissed) return null;
    const kept = keepEncounterPref();
    // What failed decides what this page may say. A surface fetched on demand can fail because its download never
    // arrived, and a reload with a connection is the way back. The shell, the case bar and the Encounter form
    // (`bundled`) travel in the page's first download, so a failure in one of them is not a download at all: calling
    // it one sends the clinician to reload for a fault the reload repeats, and the entries such a page used to call
    // safe are in a surface that is no longer on screen. A reload that starts a new encounter is the way out of a tab
    // whose kept copy cannot be shown — restoreEncounter discards every copy whose shape it can check, so one that
    // reaches here is one it could not.
    if (this.props.bundled) return <section role="alert" className="retirement-message"><h1>{this.props.label} unavailable</h1><p>The {this.props.label.toLowerCase()} could not be shown. It is part of this page's first download, so there is nothing to retry. Copy anything still on screen that you need; a reload starts a new encounter{kept ? ' and clears the entries this tab kept' : ''}.</p><p className="workspace-inline-links"><a href="#/encounter">Return to Encounter</a></p><button type="button" className="workspace-secondary-action" onClick={() => { if (window.confirm(kept ? 'Reload and start a new encounter? The entries this tab kept are cleared.' : 'Reload and start a new encounter? Current encounter entries are cleared.')) { clearSavedEncounter(); location.reload(); } }}>Reload · start a new encounter</button></section>;
    if (this.props.styled) return <section role="alert" className="retirement-message">{this.props.dismissable && <button type="button" className="utility-action" onClick={() => this.setState({ dismissed: true })}>Dismiss and return to your work</button>}<h1>{this.props.label} unavailable</h1><p>The {this.props.label.toLowerCase()} download failed. Your Encounter entries remain in this session. Return to Encounter, or reload when connected to retry; {kept ? 'this tab keeps your entries unless the reload brings a new version' : 'reloading clears them'}.</p><p className="workspace-inline-links"><a href="#/encounter">Return to Encounter</a></p><button type="button" className="workspace-secondary-action" onClick={() => { if (window.confirm(kept ? 'Reload to retry the download? If the reload brings a new version, the encounter entries are cleared; copy your note first.' : 'Reload to retry the download? Current encounter entries will be cleared.')) location.reload(); }}>Reload to retry</button></section>;
    return <section role="alert"><h1>{this.props.label || 'Protocols'} unavailable</h1><p>The {(this.props.label || 'Protocols').toLowerCase()} download failed. Your Encounter entries remain in this session. Return to Encounter, or explicitly reload when connected to retry; reloading clears the session.</p><a href="#/encounter">Return to Encounter</a><button type="button" onClick={() => { if (window.confirm('Reload to retry the download? Current encounter entries will be cleared.')) location.reload(); }}>Reload to retry</button></section>;
  }
}

function App() {
  // Opt-in (More panel): an Encounter kept in this browser, under 12 h old, from this version and holding the unspent
  // claim to itself, is restored.
  // A stored copy comes back restored, or as a record of why it was discarded (an update to a new version, or the
  // 12-hour limit), so the person is told rather than meeting an empty form where their entries were.
  const [stored, setRestored] = useState(() => restoreEncounter(APP_VERSION));
  const restored = stored && stored.state ? stored : null, discarded = stored && stored.discarded ? stored : null;
  const [state, setState] = useState(() => restored ? { ...newEncounter(), ...restored.state } : newEncounter());
  const [keepEncounter, setKeepEncounter] = useState(keepEncounterPref);
  const [storageRefused, setStorageRefused] = useState('');
  // Saved on an edit or when the option is turned on. A restored Encounter keeps its saved time until it is edited, so
  // neither a reload nor a generated note extends the 12 h. An option that cannot be stored turns itself off: the
  // Encounter must not read as kept when a reload would clear it.
  useEffect(() => {
    if (!keepEncounter || !hasEntries(state)) clearSavedEncounter();
    // restoreEncounter adopts a copy only when it is shaped the way this version writes one, so a restored revision is
    // always a number: an absent one can no longer read as an edit, re-stamp the saved time, restart the 12 h and date
    // the restored banner from the restore instead of from the last entry.
    else if (!saveEncounter(state, APP_VERSION, restored?.state.revision === state.revision ? restored.savedAt : undefined)) {
      // The browser refused to store the copy (a managed browser, or storage full). Resetting the control
      // alone told the clinician nothing and left the stored preference reading as on, so the next window
      // offered keeping again and failed again in the same silence.
      setKeepEncounter(false); setKeepEncounterPref(false);
      setStorageRefused('This browser will not store a copy of the encounter, so keeping it after a reload is unavailable here.');
    }
  }, [state.revision, keepEncounter]);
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
  // A restored encounter needs the clock too, even with no time recorded in it: the banner below dates its clock
  // face against `now` (dayClock), and with the clock stopped it kept the calendar day the page loaded on and so
  // never gained the date of a restore the open page had since crossed midnight on — exactly the question that
  // banner exists to answer. The surfaces are unchanged: both the banner and the recorded times live on them.
  const [now, refreshNow] = useCurrentTime((hasTimestamp || Boolean(restored)) && ['encounter', 'protocols'].includes(route.surface));
  const [theme, setTheme] = useState(getThemePref);
  const [copyStatus, setCopyStatus] = useState('');
  // Everything this window shares with the other windows of this app, in one place. Three things are shared and each
  // is shared differently: the two preferences live in localStorage and every window follows them; the kept Encounter
  // lives in a sessionStorage namespace a browser will clone into a duplicated tab, so a window has to prove a copy is
  // its own before adopting it; and the clipboard is one resource for the whole machine, so a window stops being able
  // to vouch for it the moment it loses sight of it.
  const copyStatusRef = useRef(copyStatus); copyStatusRef.current = copyStatus;
  const restoredRef = useRef(restored); restoredRef.current = restored;
  const tabChannel = useRef(null);
  // A confirmation this window is still entitled to make: the copy wording ends in "copied." (documentation-output.js),
  // and the case bar reads the same ending for its "Copied ✓".
  const confirmedCopy = () => /copied\.$/.test(copyStatusRef.current || '');
  // One choice for every window of this browser: follow a change made in another. The theme is followed as well as the
  // keep preference — a second window that stayed bright while the room was set to Dark also told the clinician, through
  // its own Theme control, that the setting was System. The claim keys are skipped because one is rewritten on every edit
  // in every window, and nothing here reads one.
  useEffect(() => {
    const sync = event => {
      if (event?.key?.startsWith(CLAIM_KEY)) return;
      setKeepEncounter(keepEncounterPref());
      setTheme(getThemePref());
      applyTheme();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  // What this window restored was entered in a window that is still open: the browser cloned that window's whole
  // sessionStorage namespace into this one (Duplicate tab, Reopen closed tab, session restore, window.open without
  // noopener), so one patient's weight, BP, glucose and CT review arrived in a window that took none of them and the
  // thrombolytic dose would be drawn on them. The copy goes and the form starts again. An encounter already edited here
  // is left standing instead — taking the screen away would take this window's own work with it — and the notice then
  // asks for every entry to be checked. Either way this window stops answering to the cloned name, so its own later
  // saves are its own.
  const discardInheritedEncounter = () => {
    renameEncounterTab();
    const adopted = restoredRef.current;
    // Nothing was adopted here, so nothing inherited is on this screen and nothing is taken off it. Under its new name
    // this window's own copy, if it has one, no longer holds a claim, so its next read reports it rather than adopting
    // bytes that may have come from the other window — which is the answer this window cannot make on its own.
    if (!adopted) return;
    clearSavedEncounter();
    if (stateRef.current.revision !== adopted.state.revision) { setRestored({ discarded: 'inherited', savedAt: adopted.savedAt }); return; }
    setRestored({ discarded: 'cloned', savedAt: adopted.savedAt });
    setState(newEncounter()); setEpoch(value => value + 1); setCopyStatus('');
  };
  // The clipboard is one resource and the window that filled it is not told when something else replaces it. "Copied
  // ✓" standing beside one patient's encounter while the clipboard holds another patient's note is how a note reaches
  // the wrong chart, so the confirmation goes the moment this window cannot vouch for the clipboard — it has lost sight
  // of it, or another window of this app has copied since — and the sentence that replaces it says the copy has to be
  // taken again. Replaced on the way out rather than cleared and restated on the way back, so a window returning from
  // the background meets that sentence rather than a screen saying nothing at all about a clipboard it filled. Only a
  // confirmation is replaced: a refusal or a superseded copy already tells the clinician to act, and an edit clears it
  // on its own, with the stale preview to speak for what changed.
  const supersedeCopy = away => {
    if (!confirmedCopy()) return;
    setCopyStatus(`${documentationLabel(stateRef.current)} was copied here, but ${away ? 'this window has been away' : `${OTHER} has copied`} since, so the clipboard may now hold something else. Copy again before pasting.`);
  };
  useEffect(() => {
    const vouch = () => { if (document.visibilityState === 'hidden') supersedeCopy(true); };
    document.addEventListener('visibilitychange', vouch);
    return () => document.removeEventListener('visibilitychange', vouch);
  }, []);
  // The channel the windows of this app settle the two shared resources on. A window announces the name its kept copy
  // is held under; a window that hears its own name answered knows its namespace was cloned and drops what it restored,
  // and the window that answered takes back the single-use claim the clone spent reading it. A successful copy is
  // announced to every window, so a confirmation never outlives the clipboard even with both windows on screen at once.
  // A window with no kept copy has no name to announce and announces none — keeping nothing writes nothing.
  // Three or more copies of one namespace can leave the last reclaim with the wrong window; the worst that costs is a
  // copy discarded with one of these notices, never one silently adopted.
  useEffect(() => {
    if (typeof BroadcastChannel !== 'function') return undefined;
    let channel = null;
    try { channel = new BroadcastChannel(TAB_CHANNEL); } catch { return undefined; }
    tabChannel.current = channel;
    channel.onmessage = ({ data }) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'copied') { supersedeCopy(false); return; }
      // Read, never remembered: this window has no name until its first save mints one, and gives up the name it was
      // cloned with the moment it learns of the clone.
      const name = encounterTabName();
      if (!name || data.tab !== name) return;
      if (data.type === 'open') { channel.postMessage({ type: 'held', tab: name }); reclaimEncounter(); return; }
      if (data.type === 'held') discardInheritedEncounter();
    };
    const mounted = encounterTabName();
    if (mounted) channel.postMessage({ type: 'open', tab: mounted });
    return () => { tabChannel.current = null; channel.close(); };
  }, []);
  const [updateReady, setUpdateReady] = useState(null);
  // After Later, More keeps an "Update" marker until the waiting version is accepted, so a
  // deferred update is never forgotten while the old clinical content stays on screen.
  const [updateDeferred, setUpdateDeferred] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState('Checking offline availability…');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setInstalled] = useState(() => Boolean(navigator.standalone || matchMedia('(display-mode: standalone)').matches));
  const [searchOpen, setSearchOpen] = useState(false), [searchVisited, setSearchVisited] = useState(false);
  const navDocked = useMediaQuery(NAV_DOCKED_QUERY), caseBarStacked = useMediaQuery(CASE_BAR_STACKED_QUERY);
  const openSearch = () => { setSearchVisited(true); setSearchOpen(true); };
  useEffect(() => {
    // Ctrl/⌘ K from anywhere (macOS leaves Control+K to text fields); no single-key shortcut (WCAG 2.1.4).
    const onKey = event => { if (opensSearch(event, { macLike: MAC_LIKE })) { event.preventDefault(); openSearch(); } };
    // Chrome reveals only the caret line of a text area reached with Tab, and leaves a field that is
    // already half visible where it is, under the docked nav or update notice. The root scroll padding
    // and each field's scroll margin reserve that chrome, and scrollIntoView honours both, so the whole
    // field and its focus ring come into view. The frozen Protocols tab is left as is.
    const reveal = ({ key, target }) => {
      if (key !== 'Tab' || target.closest?.('#tabpanel-protocols')) return;
      if (target.tagName !== 'TEXTAREA' && !target.closest?.('.encounter-workflow')) return;
      // A radio or checkbox is seen as its whole label, which reaches further than the control itself.
      const shown = target.matches('[type="radio"], [type="checkbox"]') && target.closest('label') || target;
      shown.scrollIntoView({ block: 'nearest' });
      // A bar pinned to an edge can still cover it: move the page by what that bar covers. Which way follows the
      // edge the bar sits at, not the overlap: a field can disappear entirely behind a bar at the lower edge.
      for (const bar of document.querySelectorAll('.encounter-section-nav, .workspace-update, .workspace-secondary')) {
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
  // Dark-theme text prints pale grey on white paper: print in the light theme, then return. Protocols prints as before.
  useEffect(() => {
    const { dataset } = document.documentElement, light = () => { if (dataset.surface !== 'protocols') dataset.theme = 'light'; };
    window.addEventListener('beforeprint', light); window.addEventListener('afterprint', applyTheme);
    return () => { window.removeEventListener('beforeprint', light); window.removeEventListener('afterprint', applyTheme); };
  }, []);
  const update = updater => { refreshNow(); setState(prev => updateEncounter(prev, updater)); setCopyStatus(''); };
  useEffect(() => {
    if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/encounter`);
    // The per-surface memory below is the only scroll restoration on hash routes.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // A hash the page has no element for makes the browser scroll to the top, and on a slow device it does so
    // before the route change arrives. So where a surface was left is taken when the person acts, not later.
    const mark = () => { const memory = scrollMemory.current; memory.left = { surface: memory.surface, sub: memory.sub, y: window.scrollY }; };
    // Each surface keeps its own scroll position (per sub-tab) unless the route names a target.
    const changed = () => {
      const next = parseWorkspaceRoute(location.hash), memory = scrollMemory.current, sub = next.sub || '';
      if (utilitiesRef.current?.open) utilitiesRef.current.open = false;
      // A focus target is for the Encounter alone (goToEncounter). One that was never used — the route
    // moved on before the panel showed — must not travel: left set, it suppressed the restored position
    // of every surface opened afterwards, which read as a page that would not go back to its place.
    if (next.surface !== 'encounter') memory.focus = null;
    if (next.surface !== memory.surface) {
        const left = memory.left?.surface === memory.surface && memory.left.sub === memory.sub ? memory.left.y : window.scrollY;
        memory.positions[memory.surface] = { sub: memory.sub, y: left };
        const saved = memory.positions[next.surface];
        memory.pending = next.target || next.tool || next.section || next.focusId || memory.focus ? null : { surface: next.surface, y: saved && saved.sub === sub ? saved.y : 0 };
      }
      memory.surface = next.surface; memory.sub = sub;
      setRoute(next); if (next.surface === 'protocols') setProtocolVisited(true); if (next.surface === 'trials') setTrialsVisited(true); if (next.surface === 'evidence') setEvidenceVisited(true);
    };
    window.addEventListener('hashchange', changed);
    ['pointerdown', 'keydown'].forEach(type => window.addEventListener(type, mark, { passive: true, capture: true }));
    return () => {
      window.removeEventListener('hashchange', changed);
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
  useEffect(() => {
    const memory = scrollMemory.current;
    if (route.surface !== 'encounter' || !memory.focus) return;
    const { id, then } = memory.focus;
    memory.focus = null;
    const frame = requestAnimationFrame(() => { focusEncounterTarget(id); then?.(); });
    return () => cancelAnimationFrame(frame);
  }, [route, epoch]);
  // The window title and the main region name the current page, so screen readers and tab switchers confirm a route change.
  const pageName = { encounter: 'Encounter workspace', protocols: route.sub === 'ich' ? 'ICH protocols' : 'Ischemic protocols', trials: { tables: 'Trial tables', database: 'Trial database' }[route.sub] || 'Trials', evidence: 'Evidence', tools: 'Calculators', fte: 'FTE calculator', retired: 'Page retired' }[route.surface];
  useEffect(() => { document.title = `Stroke · ${pageName}`; }, [pageName]);
  // Search gives focus back to what opened it, above the page it opens or on a surface now hidden: unless a target on
  // that page has taken it (a card, field or study), the page does.
  // A link that opens another tab is hidden with its own page: that page takes the focus too.
  const searchOpener = useRef(null), shownSurface = useRef(route.surface);
  // A tap on the primary nav leaves focus on the link, and neither the new title nor the main landmark's
  // name is announced on a hash route change: the surface changed with no confirmation at all. The new
  // page name goes to a polite region instead — but only when the focus below has not moved into main,
  // which names the surface as it lands there, so the two never announce the same change twice.
  const [surfaceName, setSurfaceName] = useState('');
  useEffect(() => {
    const main = document.getElementById('workspace-main'), at = document.activeElement, target = route.target || route.tool || route.section || route.focusId;
    const changed = shownSurface.current !== route.surface;
    const left = changed && !target && (at === document.body || at.closest('[hidden]'));
    shownSurface.current = route.surface;
    const focused = Boolean(left || searchOpener.current && (at === searchOpener.current || !main.contains(at)));
    if (focused) main.focus({ preventScroll: true });
    searchOpener.current = null;
    // Only a surface change, so a move inside one (a Trials tab, a tool deep link) neither repeats the
    // surface nor cancels an announcement still being read.
    if (changed) setSurfaceName(focused ? '' : pageName);
  }, [route]);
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
  // Tool deep links reveal their target on navigation, and again when a diagnosis or context change first
  // renders a gated tool; other edits of either never move scroll or focus.
  const toolReveal = useRef({ route: null, missing: false });
  useEffect(() => {
    if ((!route.tool && !route.section) || route.surface !== 'encounter') return;
    const routeChanged = toolReveal.current.route !== route;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(route.section ? `encounter-details-${route.section}` : `calc-${route.tool}`);
      const wasMissing = !routeChanged && toolReveal.current.missing;
      toolReveal.current = { route, missing: !target };
      // A diagnosis-gated tool is not rendered yet: show the inline 'needs a … encounter' notice instead. The notice takes the
      // focus, never its button: a second Enter after a search must not change the diagnosis.
      if (!target) { if (routeChanged) { window.scrollTo(0, 0); (document.querySelector('[data-tool-gate]') || document.getElementById('input-diagnosis'))?.focus({ preventScroll: true }); } return; }
      if (!routeChanged && !wasMissing) return;
      const container = target.closest('details'); if (container) container.open = true;
      target.querySelectorAll('details:not(.source-limits)').forEach(detail => { detail.open = true; });
      target.scrollIntoView({ block: 'start', behavior: 'auto' });
      const control = target.matches('input,select,button') ? target : target.querySelector('input,select,button,summary');
      (control || target).focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [route, state.note.diagnosisCategory, state.context]);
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
  const reset = () => {
    if (!window.confirm('Start a new encounter? All current entries, drafts and timers will be cleared.')) return;
    if (utilitiesRef.current) utilitiesRef.current.open = false;
    // The last search belongs to the last patient.
    setSearchVisited(false); setEvidenceVisited(false);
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
    // The clipboard is this window's now, so every other window of this app drops the confirmation it was still making.
    if (result === 'copied') tabChannel.current?.postMessage({ type: 'copied' });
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
  // A tap on the open tab (in the header, or in the bar docked below the content), the brand or the case bar's diagnosis returns
  // to the top of the surface already shown, at once (no motion) and with focus on the pressed link. A modified click opens
  // another tab or window; Protocols is left as is.
  const toTop = event => {
    const link = event.target.closest('.workspace-header a, .workspace-secondary a, .case-bar__dx');
    // Against the address bar, not the rendered route: a tap is answered before the next render, so on two taps in
    // quick succession this still held the surface the first one left, and the second read as a tap on the tab
    // already open — scrolling to the top of a surface it was in fact opening, over the position being restored.
    const here = parseWorkspaceRoute(location.hash).surface;
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || here === 'protocols' || parseWorkspaceRoute(link.hash).surface !== here) return;
    window.scrollTo(0, 0); link.focus({ preventScroll: true });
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
  const primaryNav = <nav key="nav" className="workspace-secondary" aria-label="Primary navigation">{[['encounter', '#/encounter', 'Encounter'], ['protocols', `#/protocols/${protocolSub}`, 'Protocols'], ['trials', '#/trials', 'Trials'], ['evidence', '#/evidence', 'Evidence'], ['tools', '#/tools', 'Calculators'], ['fte', '#/fte', 'FTE']].map(([surface, href, label]) => { const Icon = NAV_ICONS[surface]; return <a key={surface} href={href} aria-current={route.surface === surface ? 'page' : undefined}><Icon /><span>{label}</span></a>; })}</nav>;
  const failedUpdate = () => setUpdateReady({ message: 'Update failed. Current encounter remains open; try again when connected.' });
  const utilities = <details key="more" ref={utilitiesRef} className="workspace-utilities" onToggle={event => { if (event.currentTarget.open) setUtilitiesVisited(true); }}><summary aria-label={updateDeferred ? 'More utilities, update ready' : 'More utilities'}>More{updateDeferred && <span className="workspace-utilities__badge" aria-hidden="true">Update</span>}</summary><div className="utility-panel">{updateDeferred && <button type="button" className="utility-action utility-update" onClick={() => acceptUpdate().catch(failedUpdate)}>Update now · reloads and clears this session</button>}<button type="button" className="utility-action" onClick={() => { if (utilitiesRef.current) utilitiesRef.current.open = false; reset(); }}>New encounter</button><label className="utility-check"><input type="checkbox" checked={keepEncounter} disabled={Boolean(storageRefused) || undefined} onChange={event => { const on = event.target.checked; setKeepEncounterPref(on); setKeepEncounter(on); if (!on) setRestored(null); }} /> <span>Keep this encounter after a reload<small>{storageRefused || 'This window only, for 12 h; never sent anywhere. New encounter clears it.'}</small></span></label><label className="workspace-field utility-theme"><span>Theme</span><select aria-label="Theme" value={theme} onChange={e => { setThemePref(e.target.value); setTheme(e.target.value); }}>{[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>{utilitiesVisited && <SurfaceBoundary label="Install options" styled><Suspense fallback={<p role="status">Loading install options…</p>}><InstallAppButton installPrompt={installPrompt} isInstalled={isInstalled} onInstall={async () => { if (!installPrompt) return; try { await installPrompt.prompt(); const choice = await installPrompt.userChoice; if (choice.outcome === 'accepted') setInstalled(true); setInstallPrompt(null); } catch { setInstallPrompt(null); setOfflineStatus('The browser declined the install prompt; add it from the browser menu instead'); } }} /></Suspense></SurfaceBoundary>}<div className="utility-about"><p className="utility-shortcuts"><kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> search</p><p>Version {APP_VERSION}</p><p role="status">{offlineStatus}</p></div></div></details>;
  const externalReferences = <nav className="workspace-external" aria-label="External references">{[[MAP_URL, 'Telestroke Map'], ['https://ai.uptodate.com/', 'UpToDate Expert AI'], ['https://www.openevidence.com/', 'OpenEvidence']].map(([href, label]) => <a key={label} className="workspace-external__link" href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}</nav>;
  // NIHSS, mRS, renal and GCS tools always render; ICH volume and severity need an ICH encounter, the rest acute ischemic stroke (DAPT also TIA).
  const ichTool = ['ich-volume', 'ich-score'].includes(route.tool);
  const targetUnavailable = route.tool && !['nihss', 'mrs', 'crcl', 'gcs'].includes(route.tool) && (ichTool ? state.note.diagnosisCategory !== 'ich' : !(state.context === 'acute' && (state.note.diagnosisCategory === 'ischemic' || route.tool === 'dapt' && state.note.diagnosisCategory === 'tia')));
  // The gate's button states each change it makes to an Encounter already begun; ICH tools show in either context.
  const dx = state.note.diagnosisCategory, gateDx = ichTool ? 'ich' : route.tool === 'dapt' && dx === 'tia' ? 'tia' : 'ischemic';
  const gateAction = dx === gateDx ? 'Change context to acute consultation' : `${dx ? 'Change diagnosis to' : 'Set'} ${ichTool ? 'ICH' : 'acute ischemic stroke'}`;
  // A section deep link whose group is gated off for this encounter says so instead of silently focusing the diagnosis.
  const sectionGroup = route.section && ENCOUNTER_DETAIL_GROUPS.find(group => group.id === route.section);
  const sectionUnavailable = sectionGroup?.when && !sectionGroup.when(state);
  return <div className="app-shell workspace-shell" data-build={BUILD_TARGET_MARKER} data-demo={PUBLIC_DEMO_MODE ? 'synthetic' : 'private'} data-version={APP_VERSION} onClick={toTop}>
    <a className="workspace-skip" href="#workspace-main" onClick={event => { event.preventDefault(); const main = document.getElementById('workspace-main'); main?.focus(); main?.scrollIntoView({ block: 'start' }); }}>Skip to content</a>
    <header className="workspace-header"><a className="workspace-brand" href="#/encounter"><span className="workspace-mark" aria-hidden="true"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg></span>Stroke</a>
      {/* The visible "Search" starts the accessible name (WCAG 2.5.3); the shortcut hint is decoration. */}
      <button type="button" className="workspace-search" onClick={openSearch} aria-keyshortcuts="Control+K Meta+K"><SearchIcon /><span className="workspace-search__text">Search</span><span className="sr-only"> protocols, calculators, evidence and trials</span><kbd aria-hidden="true">{MAC_LIKE ? '⌘K' : 'Ctrl K'}</kbd></button>
      {/* Docked at the lower edge (shell.css, 768 px and below) the nav is rendered after <main>, so Tab reaches it where it is
          seen rather than ahead of the external references, the case bar and every field it sits below (WCAG 2.4.3); the
          header then holds the brand, Search and More in that order. Both branches are arrays, so crossing the breakpoint
          reconciles More by key instead of remounting it with its panel. */}
      {navDocked ? [utilities] : [primaryNav, utilities]}</header>
    {externalReferences}
    {/* Only a tab the worker controls has every screen offline; otherwise (a first visit until its download is complete,
        no service worker) the banner repeats the More panel's status, which says this tab needs internet. */}
    <p className="workspace-offline" role="status">{online ? '' : `Offline · ${navigator.serviceWorker?.controller ? 'the workspace still works; external and source links need internet' : offlineStatus}`}</p>
    <SurfaceBoundary label="Case bar" bundled><CaseBar state={state} documentLabel={documentationLabel(state)} blocked={outputWarnings(state).length} onCopy={generateAndCopy} copyStatus={copyStatus} announceCopy={route.surface !== 'encounter'} stacked={caseBarStacked} onFocusEncounter={goToEncounter} /></SurfaceBoundary>
    {searchVisited && <SurfaceBoundary label="Search" styled dismissable><Suspense fallback={null}><QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} onFocusEncounter={goToEncounter} onOpenPage={opener => { searchOpener.current = opener; }} version={APP_VERSION} protocolSub={route.surface === 'protocols' && route.sub ? route.sub : protocolSub} /></Suspense></SurfaceBoundary>}
    {/* Always rendered, so screen readers hear the update notice when it appears; a live region inserted together with its text often is not announced. */}
    <p id="app-update-status" className="sr-only" role="status">{updateReady ? updateReady.message || UPDATE_READY_TEXT : ''}</p>
    {/* Empty until a surface change that moves no focus, and always rendered, for the same reason. */}
    <p id="app-surface-status" className="sr-only" role="status">{surfaceName}</p>
    {updateReady && <aside ref={updateNotice} className="workspace-update" aria-label="App update"><p>{updateReady.message || UPDATE_READY_TEXT}</p><button type="button" onClick={() => acceptUpdate().catch(failedUpdate)}>Reload to update</button><button type="button" onClick={() => { setUpdateReady(null); setUpdateDeferred(true); requestAnimationFrame(() => utilitiesRef.current.firstChild.focus()); }}>Later</button></aside>}
    <main id="workspace-main" tabIndex={-1} aria-label={pageName}>
      <div hidden={route.surface !== 'encounter'}><SurfaceBoundary label="Encounter" bundled>{/* The notices about the kept copy and this encounter's sections are shown by the surface that holds it: inside the
        boundary, a form that cannot be rendered takes its own account of itself with it, so the banner can never
        announce a restored encounter directly above the error page that replaced the form holding it. */}{discarded && <div role="status" className="workspace-result workspace-inline-action" data-tone="caution" data-discarded-encounter><span>{DISCARDED_NOTICE[discarded.discarded] || DISCARDED_NOTICE.damaged}</span><button type="button" onClick={() => setRestored(null)}>Dismiss</button></div>}{restored && <div role="status" className="workspace-result workspace-inline-action" data-tone="caution" data-restored-encounter><span>{/* The 12 h keep window spans midnight on a night shift, so a time from another calendar day carries its date, as every other recorded instant in the shell does (dayClock). This banner is the only cue that says whether the restored case is still the patient in front of the clinician. */}
        {`Encounter restored from entries kept in this browser as of ${dayClock(restored.savedAt, now)}, not necessarily in this window. Check this is the patient in front of you; use New encounter for a different patient.`}</span></div>}{sectionUnavailable && <div role="status" className="workspace-result workspace-inline-action" data-tone="caution"><span>{sectionGroup.title} is not shown for this encounter's diagnosis or setting.</span></div>}{targetUnavailable && <div role="status" tabIndex={-1} data-tool-gate className="workspace-result workspace-inline-action" data-tone="caution"><span>{ichTool ? 'This calculator needs an ICH encounter.' : 'This tool needs an acute ischemic stroke encounter.'}</span><button type="button" className="workspace-secondary-action" onClick={() => update(prev => ({ ...(ichTool ? prev : setEncounterContext(prev, 'acute')), note: { ...prev.note, diagnosisCategory: gateDx } }))}>{gateAction}</button></div>}<Encounter key={epoch} onReset={reset} kept={keepEncounter} onKeep={() => { setKeepEncounterPref(true); setKeepEncounter(true); document.getElementById('encounter-title')?.focus({ preventScroll: true }); }} state={state} update={update} now={now} copyStatus={copyStatus} onCopy={copy} onGenerateAndCopy={generateAndCopy} onGenerate={text => { setState(prev => ({ ...prev, draft: { text, revision: prev.revision, stale: false } })); setCopyStatus(`${documentationLabel(state)} generated below.`); }} /></SurfaceBoundary></div>
      {protocolVisited && <div hidden={route.surface !== 'protocols'}>{sharedProtocol.safetyReviewRequired && <p role="status" className="workspace-result workspace-inline-action" data-tone={sharedProtocol.safetyReviewSeverity || 'critical'}><span><strong>IVT card held.</strong> {sharedProtocol.safetyReviewReason || 'Unresolved safety or anticoagulant concern in Encounter.'}</span><a href="#/encounter" onClick={event => { event.preventDefault(); goToEncounter('safety-title'); }}>Review in Encounter</a></p>}<SurfaceBoundary label="Quick reference"><Suspense fallback={null}><QuickReference sub={route.sub || 'ischemic'} weightKg={Number(state.note.weight) > 0 && Number(state.note.weight) <= 350 ? Number(state.note.weight) : undefined} reversal={state.context === 'acute' && ['ich', 'sah'].includes(state.note.diagnosisCategory) ? { agent: state.note.lastDOACType, inr: state.note.inr, lastDoseHours: validTimestamp(state.note.lastDOACDose, now) ? (now - new Date(state.note.lastDOACDose).getTime()) / 3600000 : null } : undefined} /></Suspense></SurfaceBoundary><p className="workspace-linked">Linked to Encounter: NIHSS, elapsed time and shared measurements update these cards.</p><SurfaceBoundary key={epoch}><Suspense fallback={<p role="status">Loading protocols…</p>}><ProtectedProtocols encounter={sharedProtocol} key={epoch} active={route.surface === 'protocols'} telestrokeNote={state.note} setTelestrokeNote={change => update(prev => ({ ...prev, note: typeof change === 'function' ? change(prev.note) : change }))} nihssScore={encounterNihss(state).total ?? 0} consultationType={state.consultationType === 'phone' ? 'telephone' : 'video'} pocketCardsCaseEpoch={epoch} managementSubTab={route.sub || 'ischemic'} setManagementSubTab={sub => { location.hash = `#/protocols/${sub}`; }} navigateTo={tab => { if (tab === 'encounter') goToEncounter('input-diagnosis'); else location.hash = '#/tools'; }} timeFromLKW={timing.clock ? elapsedEncounterTime({ time: new Date(timing.timestamp), label: timing.label }, new Date(now)) : null} ichVolumeParams={state.volume} setIchVolumeParams={change => update(prev => ({ ...prev, volume: typeof change === 'function' ? change(prev.volume) : change }))} ichVolumeEstimate={protocolVolumeEstimate(volume)} /></Suspense></SurfaceBoundary></div>}
      {trialsVisited && <div hidden={route.surface !== 'trials'}><SurfaceBoundary label="Trials" styled key={epoch}><Suspense fallback={<p role="status">Loading trials…</p>}><Trials key={epoch} sub={route.sub || 'screener'} onNavigate={sub => { location.hash = sub === 'screener' ? '#/trials' : `#/trials/${sub}`; }} active={route.surface === 'trials'} encounter={state} now={now} /></Suspense></SurfaceBoundary></div>}
      {evidenceVisited && <div hidden={route.surface !== 'evidence'}><SurfaceBoundary label="Evidence" styled><Suspense fallback={<p>Loading evidence…</p>}><Reference version={APP_VERSION} focusId={route.focusId} active={route.surface === 'evidence'} /></Suspense></SurfaceBoundary></div>}
      {route.surface === 'tools' && <SurfaceBoundary label="Calculators" styled><Suspense fallback={<p>Loading calculators…</p>}><Tools state={state} update={update} tool={route.tool} version={APP_VERSION} /></Suspense></SurfaceBoundary>}
      {route.surface === 'fte' && <SurfaceBoundary label="FTE calculator" styled><Suspense fallback={<p>Loading FTE calculator…</p>}><Fte /></Suspense></SurfaceBoundary>}
      {/* One plain name for the heading and the window title; Search opens the global search dialog. */}
      {route.surface === 'retired' && <section className="retirement-message"><h1>Page retired</h1><p>This page is no longer part of Stroke. Search for what you need, or open Encounter or Calculators.</p><p className="workspace-inline-links"><button type="button" onClick={openSearch}>Search</button><a href="#/encounter">Encounter</a><a href="#/tools">Calculators</a></p></section>}
    </main>
    {navDocked && primaryNav}
  </div>;
}
bootstrapTheme();
// A failure anywhere outside a surface used to leave an empty page; the boundary keeps a message
// and the reload affordance on screen instead.
createRoot(document.getElementById('root')).render(<SurfaceBoundary label="Workspace" bundled><App /></SurfaceBoundary>);
