import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TrialScreener, StudyDatabase } from './components/TrialScreener.jsx';
import { EligibilityTables } from './components/EligibilityTables.jsx';
import { longDates } from './components/trial-display.js';
import { screenerTrials } from './evidence/screenerTrials.js';
import { registryCheckLabel, registryCheckAgeText } from './evidence/screener-eval.js';

const VIEWS = [['screener', 'Screener'], ['tables', 'Tables'], ['database', 'Database']];
const CHECK_DATES = screenerTrials.map(trial => trial.externalMetadata?.verificationDate).filter(Boolean).sort();
// One date when every profile was checked together, otherwise the oldest-to-newest range.
const CHECK_LABEL = registryCheckLabel(CHECK_DATES);
const OLDEST_CHECK = CHECK_DATES[0] || null;
const RECRUITING = screenerTrials.filter(trial => trial.status === 'enrolling').length;
// One page-level statement replaces the registry/activation boilerplate that
// used to repeat on every card. The age refers to the oldest check shown.
const pageCaveat = now => {
  const age = registryCheckAgeText(OLDEST_CHECK, now);
  return `First-pass screen${CHECK_LABEL && `, ${longDates(CHECK_LABEL)}${age && ` (${age})`}`}: confirm full criteria, local activation and consent.`;
};

// The shell runs its clock only on Encounter and Protocols (src/app.jsx), so the `now` this surface is handed is
// frozen for as long as the clinician stays on Trials — and the registry-check age (pageCaveat above, and the same
// figure on every Database profile) is the one line that says how old the trial snapshot is before they counsel a
// patient about a study. Read from a stopped clock it reported the data as fresher than it is, by a day for every
// midnight a shift or a workstation tab left open crossed. This is deliberately not the shell's one-second clock,
// which this surface is meant to be free of: the figure counts whole days, so once a minute is already finer than
// it needs. It re-reads wall time whenever the tab comes back, which is also when a sleeping laptop wakes, as the
// one-second clock in src/use-current-time.js does.
function useCheckClock(active) {
  const [at, setAt] = useState(Date.now);
  useEffect(() => {
    let timer;
    const refresh = () => {
      clearInterval(timer);
      setAt(Date.now());
      if (active && !document.hidden) timer = setInterval(() => setAt(Date.now()), 60000);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [active]);
  return at;
}

export default function Trials({ sub = 'screener', onNavigate, active = true, encounter = null, now = null }) {
  const [localView, setLocalView] = useState('screener');
  // Never behind the shell's clock, which does run while the clinician is on Encounter, and still moving here.
  const checkClock = useCheckClock(active);
  const checkedAt = Math.max(typeof now === 'number' ? now : 0, checkClock);
  const view = VIEWS.some(([id]) => id === (onNavigate ? sub : localView)) ? (onNavigate ? sub : localView) : 'screener';
  const [copyState, setCopyState] = useState(null);
  const copyEpoch = useRef(0), fallback = useRef(null);
  const clearCopy = useCallback(() => { copyEpoch.current += 1; setCopyState(null); }, []);
  const navigate = id => { clearCopy(); if (onNavigate) onNavigate(id); else setLocalView(id); };
  const moveTab = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = VIEWS.findIndex(([id]) => id === view);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? VIEWS.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + VIEWS.length) % VIEWS.length;
    const id = VIEWS[index][0]; navigate(id); document.getElementById(`trials-${id}-tab`)?.focus();
  };
  useEffect(clearCopy, [view, clearCopy]);
  useEffect(() => { if (!active) clearCopy(); }, [active, clearCopy]);
  useEffect(() => { if (copyState?.failed) { fallback.current?.focus(); fallback.current?.select(); } }, [copyState]);
  const copyToClipboard = useCallback(async (text, label) => {
    const epoch = ++copyEpoch.current;
    setCopyState(null);
    try {
      await navigator.clipboard.writeText(text);
      if (copyEpoch.current === epoch) setCopyState({ label, failed: false });
    } catch {
      if (copyEpoch.current === epoch) setCopyState({ label, text, failed: true });
    }
  }, []);
  const copied = copyState && !copyState.failed ? copyState.label : null;
  return <section className="trials-surface space-y-4 break-words" aria-labelledby="trials-title">
    {/* The count line Evidence and Calculators carry; no role=status, because these two numbers are fixed at build. */}
    <div><header className="workspace-heading"><h1 id="trials-title">Trials</h1><p className="workspace-help">{RECRUITING} marked recruiting · {screenerTrials.length} study profiles</p></header>
      <p className="workspace-help">{pageCaveat(checkedAt)}</p></div>
    <div role="tablist" aria-label="Trials sub-view" onKeyDown={moveTab} className="flex flex-wrap gap-1 rounded-lg border border-line bg-paper-2 p-1 sm:max-w-md">
      {VIEWS.map(([id, label]) => <button key={id} type="button" id={`trials-${id}-tab`} role="tab" tabIndex={view === id ? 0 : -1} aria-selected={view === id} aria-controls={`trials-${id}-panel`} className={`min-h-[44px] !min-w-max flex-1 basis-0 rounded-md px-2 text-sm font-semibold ${view === id ? 'bg-card text-ink shadow-card' : 'text-mute hover:text-ink-2'}`} onClick={() => navigate(id)}>{label}</button>)}
    </div>
    {/* The screener is handed the shell clock unchanged: it already takes the later of that and its own 30-second
        tick (TrialScreener), so the ages in its profiles move while the page sits here, and its eligibility timing
        keeps the cadence it was given. */}
    <div id="trials-screener-panel" role="tabpanel" aria-labelledby="trials-screener-tab" hidden={view !== 'screener'}><TrialScreener copyToClipboard={copyToClipboard} copied={copied} onStateChange={clearCopy} active={active && view === 'screener'} encounter={encounter} now={now} /></div>
    <div id="trials-tables-panel" role="tabpanel" aria-labelledby="trials-tables-tab" hidden={view !== 'tables'}><EligibilityTables copyToClipboard={copyToClipboard} copied={copied} onStateChange={clearCopy} /></div>
    {/* The panel's h2 keeps the study cards (h3) one level below the page h1. */}
    <div id="trials-database-panel" role="tabpanel" aria-labelledby="trials-database-tab" hidden={view !== 'database'}><h2 className="sr-only">Study database</h2><StudyDatabase active={active && view === 'database'} now={checkedAt} /></div>
    {/* Always rendered (out of the flow unless copying failed; the button shows a success), so each copy outcome is announced; a live region inserted with its text often is not. */}
    <div role="status" className={copyState?.failed ? 'workspace-result' : 'sr-only'}>{copyState && (copyState.failed ? <><p>Clipboard unavailable. Select the text below and copy it manually.</p><textarea ref={fallback} aria-label="Trial copy fallback" readOnly rows={8} value={copyState.text} /></> : `${copyState.label} copied.`)}</div>
  </section>;
}
