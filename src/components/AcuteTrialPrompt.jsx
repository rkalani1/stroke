import React from 'react';
import { liveOnArrival, useLiveAfterMount } from './live-region.js';

// Studies with an acute enrollment window that the facts entered so far do not rule out, shown inside the Encounter
// during an acute consultation. The Trials screener's own modules run it (loaded on demand, so the Encounter's first load is
// unchanged): the Encounter facts are applied as the screener's "Use these facts" would, without changing the
// screener. A first-pass registry screen, never an eligibility decision; the study team decides.
const ACUTE_WINDOWS = new Set(['hyperacute', 'acute_subacute']);

export function acuteTrialMatches({ evaluateAll, createInitialScreenerState, screenerPrefillFromEncounter, applyEncounterPrefill }, state, nowMs) {
  const initial = createInitialScreenerState();
  const prefill = screenerPrefillFromEncounter(state, nowMs);
  if (!prefill?.patch) return [];
  const screened = evaluateAll(applyEncounterPrefill(initial, prefill, initial), undefined, nowMs);
  // The screener asks for basal ganglia or thalamus and has no "deep", so a recorded Deep ICH stays unknown there; it still
  // rules out a study that requires a lobar ICH.
  const deep = state.note.diagnosisCategory === 'ich' && state.details?.ichLocation === 'Deep';
  const needsLobar = trial => trial.eligibility?.criteria?.some(rule => rule.field === 'ichLocation' && rule.value === 'lobar');
  return [...screened.eligible, ...screened.pending].map(item => item.trial).filter(trial => ACUTE_WINDOWS.has(trial.timeCategory) && !(deep && needsLobar(trial)));
}

export default function AcuteTrialPrompt({ state, now, compact }) {
  const relevant = state.context === 'acute' && ['ischemic', 'ich'].includes(state.note.diagnosisCategory);
  const [modules, setModules] = React.useState(null);
  // A download that never arrives is reported, not swallowed. An absent row reads as
  // "no study matched", which this component cannot claim when the screen never ran:
  // a tab holding an older index.html than the deployed chunks, or an incomplete
  // precache, 404s the screener modules. The notice stays inside the row rather than
  // throwing to the Encounter's SurfaceBoundary, which would replace the whole
  // Encounter over an adjunct screen.
  const [loadFailed, setLoadFailed] = React.useState(false);
  React.useEffect(() => {
    if (!relevant || modules) return undefined;
    let live = true;
    Promise.all([import('../evidence/screener-eval.js'), import('../evidence/screener-prefill.js')])
      .then(([evaluation, prefill]) => { if (live) setModules({ ...evaluation, ...prefill }); })
      .catch(() => { if (live) setLoadFailed(true); });
    return () => { live = false; };
  }, [relevant, modules]);
  const minute = Math.floor(now / 60000);
  const screen = React.useMemo(() => {
    if (!relevant || !modules) return { trials: [], threw: false };
    try { return { trials: acuteTrialMatches(modules, state, now), threw: false }; } catch { return { trials: [], threw: true }; }
    // Re-run on any entry and once a minute (windows close with time), not on every clock tick.
  }, [relevant, modules, state, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const trials = screen.trials;
  // A failure recorded before a later retry succeeded is not reported.
  const screenUnavailable = (loadFailed && !modules) || screen.threw;
  const icaLesion = state.note.diagnosisCategory === 'ischemic' && (state.note.vesselOcclusion || []).includes('ICA');
  // The row arrives once the screener modules have downloaded, long after this component first rendered, so its
  // status region is told when it is on screen: a region inserted already holding this list was read out in full
  // the moment a working diagnosis was chosen (src/components/live-region.js).
  const shown = Boolean(relevant && (trials.length || icaLesion || screenUnavailable));
  const live = useLiveAfterMount(shown);
  if (!shown) return null;
  return <li data-tone="neutral" data-acute-trials><div aria-live={liveOnArrival(live, 'status')} role="status"><b>Trials</b><div>
    {screenUnavailable && <p>Screen unavailable in this tab: no study was ruled in or out. <a href="#/trials/screener">Open the screener</a>, or reload when connected.</p>}
    {trials.length > 0 && <p>Not ruled out so far{compact ? '' : ' (enrollment window)'}: {trials.map(trial => compact ? trial.acronym : `${trial.acronym} (${trial.enrollmentWindowText})`).join(compact ? ', ' : '; ')}. First-pass registry screen, not eligibility; call the study team early.{compact && <> <a href="#/trials/screener">Open the screener</a></>}</p>}
    {icaLesion && <p>ICA occlusion recorded: PICASSO (tandem or proximal ICA lesions during EVT) is a criteria reference, not screened. See <a href="#/trials/tables">Trials tables</a>.</p>}
  </div></div></li>;
}
