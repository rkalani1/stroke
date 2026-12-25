import React from 'react';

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
  React.useEffect(() => {
    if (!relevant || modules) return undefined;
    let live = true;
    Promise.all([import('../evidence/screener-eval.js'), import('../evidence/screener-prefill.js')])
      .then(([evaluation, prefill]) => { if (live) setModules({ ...evaluation, ...prefill }); })
      .catch(() => {});
    return () => { live = false; };
  }, [relevant, modules]);
  const minute = Math.floor(now / 60000);
  const trials = React.useMemo(() => {
    if (!relevant || !modules) return [];
    try { return acuteTrialMatches(modules, state, now); } catch { return []; }
    // Re-run on any entry and once a minute (windows close with time), not on every clock tick.
  }, [relevant, modules, state, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const icaLesion = state.note.diagnosisCategory === 'ischemic' && (state.note.vesselOcclusion || []).includes('ICA');
  if (!relevant || (!trials.length && !icaLesion)) return null;
  return <li data-tone="neutral" data-acute-trials><div role="status"><b>Trials</b><div>
    {trials.length > 0 && <p>Not ruled out so far{compact ? '' : ' (enrollment window)'}: {trials.map(trial => compact ? trial.acronym : `${trial.acronym} (${trial.enrollmentWindowText})`).join(compact ? ', ' : '; ')}. First-pass registry screen, not eligibility; call the study team early.{compact && <> <a href="#/trials/screener">Open the screener</a></>}</p>}
    {icaLesion && <p>ICA occlusion recorded: PICASSO (tandem or proximal ICA lesions during EVT) is a criteria reference, not screened. See <a href="#/trials/tables">Trials tables</a>.</p>}
  </div></div></li>;
}
