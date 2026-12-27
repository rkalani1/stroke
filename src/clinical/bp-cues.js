import { numericInput, evaluateWakeUpScreen } from '../encounter-clinical-review.js';
import { computeLKWCountdown } from '../calculators-extended.js';

// The blood-pressure cues for one entered reading: one home for each rule, read by the case bar
// (src/components/CaseBar.jsx) and by the generated note (src/workspace-state.js), so a cue the clinician saw on screen
// is a cue the receiving or ICU team reads. Before 7.22.0 the acute-ICH target and the two low-side cues lived only in
// the case bar and reached no note variant.
//
// Three families, in this precedence:
//  1. The acute-ICH target above 140 systolic (ichBpCue), which takes precedence — for a post-lytic ICH too.
//  2. The upper limit in force at the recorded phase of care (phaseLimitCue), which needs a readable SBP/DBP pair.
//  3. The low-side cues (lowSideCue), shown only where no upper limit is flagged: they warn against lowering too far
//     rather than reporting a value above a limit.
//
// Upper limits by phase, AHA/ASA 2026 AIS guideline table 16 (ais-2026-72/74/76 in src/reference/expanded-vascular.json
// acute-bp; -70, -71 and -73 in the full transcription at archive/pre-encounter-first-20261001-4f8e99d):
// - ais-2026-72 (COR 1): SBP "lowered below 185 mmHg and DBP below 110 mmHg before initiating IVT therapy".
// - ais-2026-74 (COR 1): "After IVT treatment, BP is recommended to be maintained below 180/105 mmHg for at least the
//   first 24 hours"; kept in acute care when the working diagnosis changes after a recorded IVT, and in a follow-up while
//   those 24 h of checks still run (the neurocheck schedule's last check is at 24 h, so the bar's `nextCheck` and the
//   arithmetic here name the same instant).
// - ais-2026-76 (COR 2a): "In patients who undergo EVT, it is reasonable to maintain BP at or below 180/105 mmHg during
//   and for 24 hours after the procedure": a recorded puncture, until 24 h after a valid puncture time (an unusable
//   time, flagged in Encounter, does not end it). The guideline gives no upper limit after that, so from 220/120 a cue
//   asks for the current goal and names no target.
// - ais-2026-77 (COR 3: Harm): "In AIS patients with anterior circulation LVO who have been successfully recanalized by
//   EVT (mTICI 2b, 2c, or 3) without other indications for specific BP targets, intensive SBP reduction to below 140
//   mmHg for the first 72 hours is harmful": the cue is about lowering, not about a low reading.
// - ais-2026-73 (COR 2a): "In patients for whom EVT is planned and who have not received IVT, it is reasonable to
//   maintain BP at or below 185/110 mmHg before the procedure": no IVT given and none to come, whether it was declined
//   or its windows closed on the clock (ivtClosed), with EVT not Not recommended. "At or below" leaves 185/110 itself
//   at goal, which the pre-IVT limit (-72, "below 185 ... and below 110") does not: the same reading as the acute-bp
//   card ("EVT without IVT: ≤185/110 before the procedure"), so how IVT became unavailable never moves the target.
// - ais-2026-71 (COR 3: No Benefit) / -70 (COR 2b), patients "who did not receive IVT or EVT": "BP below 220/120 mmHg
//   ... initiating or reinitiating hypertension treatment within the first 48-72 hours is not effective"; "BP at or
//   above 220/120 mmHg ... the benefit of initiating or reinitiating hypertension treatment ... is uncertain".
//   The acute-bp summary states -73 and -70/-71 as "EVT without IVT: ≤185/110 before the procedure (AHA 2026, 2a)"
//   and "No reperfusion and <220/120: ... does not help; ≥220/120: benefit uncertain (AHA 2026, 2b)".
//   It applies when each treatment is Not recommended, or has no decision and is no longer open. EVT: no occlusion on
//   vessel imaging, or more than 24 h after LKW without an ICA, M1, M2 or basilar occlusion. IVT: more than 24 h after
//   LKW, unless symptoms were recognized 4.5 h ago or less (ais-2026-100), a DWI-FLAIR mismatch still lacks that time,
//   or the sleep midpoint was 9 h ago or less (-101). Recommended or Specialist review keeps the pre-treatment limit, which
//   is EVT's once the IVT windows have closed.

// The same recorded-instant check workspace-state.js validTimestamp makes; computeLKWCountdown (calculators-extended.js)
// is the one home for it and rejects an invalid calendar date, a daylight-saving gap, a non-finite value and a future
// time. Kept here so this module stays below workspace-state.js in the import graph.
const recordedInstant = (value, nowMs) => computeLKWCountdown(value, nowMs) ? new Date(value) : null;

// What every family reads about the recorded phase of care, derived once.
function recordedPhase(state, nowMs) {
  const n = state.note || {};
  const acuteIschemic = state.context === 'acute' && n.diagnosisCategory === 'ischemic';
  // A procedure is recorded by its puncture time, or by a reperfusion time or mTICI grade entered without one
  // (Encounter flags the missing puncture); the 24 h window runs from the puncture, else from reperfusion.
  const evtAnchor = state.actions?.punctureTime || state.actions?.reperfusionTime;
  const puncture = acuteIschemic && evtAnchor ? recordedInstant(evtAnchor, nowMs) : null;
  const administrationAt = state.drug && state.actions?.administered ? recordedInstant(state.actions.administrationTime, nowMs) : null;
  return {
    n, acuteIschemic, administrationAt,
    acuteIch: state.context === 'acute' && n.diagnosisCategory === 'ich',
    evtRecorded: acuteIschemic && Boolean(evtAnchor || n.ticiScore),
    evtHours: puncture ? (nowMs - puncture.getTime()) / 3600000 : null
  };
}

// Acute ICH with SBP above 140 (140 is already inside the target range). AHA/ASA 2026 ICH guideline section 4.1, doi
// 10.1161/STR.0000000000000541, paraphrased from the two AHA slide sets read December 25, 2026 (full text not read):
// - SBP 140–220: 130–140 within 30–60 min of starting treatment (COR 1, A). At volume ≥30 mL or NIHSS ≥20 the same
//   target can be reasonable (COR 2a, C-LD; no time given), so that class is shown instead, on the target alone.
// - SBP >220, mild–moderate ICH: slower titration to 130–140, or a first drop of <30%, about 160–180 (COR 2a, B-NR).
// - Figure 2 (no class): SBP >220, onset >6 h, volume >30 mL or chronic kidney disease each call for more than 1 h. The
//   Encounter has no CKD field, so the text names it.
// - Slide notes (no class): 130 is the stop-treatment threshold. The slides do not repeat the 2022 "COR 3: Harm" for
//   acute lowering below 130, so no class is stated for it.
// The recommendations are for spontaneous ICH: after a recorded IVT the text says so, and the LKW, which then dates the
// ischemic stroke rather than the hemorrhage, is not a reason to go slower. The text ends with what the example
// protocol still says: its 2022 range (below 150 it does not lower SBP), or from SBP 220 its local branch.
function ichBpCue(state, sbp, { timing, nihss, volume: entered }) {
  const volume = entered && !entered.unitWarning ? entered : null;
  const postLytic = Boolean(state.actions?.administered);
  const slower = [!postLytic && timing?.clock?.elapsedMinutes > 360 && `${state.note.lkwUnknown ? 'discovery' : 'LKW'} >6 h ago`, volume?.rawVolume > 30 && 'volume >30 mL'].filter(Boolean);
  const severe = volume?.isLarge || nihss >= 20;
  const grade = `(AHA/ASA 2026, COR ${severe ? '2a at volume ≥30 mL or NIHSS ≥20' : '1'})`, soon = 'within 30–60 min of starting treatment';
  const plan = slower.length ? `${grade}, over more than 1 h (${slower.join(', ')})`
    : `${severe ? `${grade}, ${soon}` : `${soon} ${grade}`}, or over more than 1 h with CKD`;
  return [
    sbp > 220 ? 'ICH: SBP >220 → lower more slowly: titrate to 130–140, or keep the first drop <30%, to about 160–180 (AHA/ASA 2026, COR 2a for mild–moderate ICH), over more than 1 h'
      : `ICH: SBP 140–220 → target 130–140 ${plan}; stop lowering at 130`,
    postLytic && 'These classes are for spontaneous, not post-lytic, ICH',
    sbp >= 220 ? 'Local protocol (SBP ≥220): reduce about 20% (never more than 25%) in the first hour, then gradually to 140–160'
      : `The example protocol still shows the 2022 range (SBP 150–220: keep 130–150${sbp < 150 ? '; SBP <150: no active lowering' : ''})`
  ].filter(Boolean).join('. ');
}

// The upper limit in force at the recorded phase, and the sentence for a reading above it ('' at goal). Every limit
// here needs both values, so an unreadable pair is left to its own flag; '' too while the acute-ICH target above
// applies, so neither surface ever states a laxer limit than that target.
function phaseLimitCue(state, nowMs, sbp, dbp, recorded, timing) {
  const { n, acuteIschemic, administrationAt, evtRecorded, evtHours } = recorded;
  if (sbp === null || dbp === null) return '';
  // After IVT the entered BP may still be the presenting value; a documented pre-IVT BP shows that.
  if (administrationAt && (state.context === 'acute' || nowMs < administrationAt.getTime() + 24 * 3600000)) {
    const preIvt = parsePreIvtBp(state.details?.preIvtBP);
    return sbp >= 180 || dbp >= 105 ? `Not below the post-IVT limit of 180/105${preIvt ? `; documented pre-IVT BP ${preIvt.text}. Update the entered BP with the current reading` : ''}` : '';
  }
  if (evtHours > 24) return sbp >= 220 || dbp >= 120 ? 'At or above 220/120 more than 24 h after EVT: AHA/ASA 2026 gives no upper BP limit beyond 24 h; confirm the current BP goal' : '';
  if (evtRecorded) return sbp > 180 || dbp > 105 ? 'Above 180/105 (during and 24 h after EVT)' : '';
  if (!acuteIschemic) return '';
  // Whether thrombolysis is still open: a decision of Not recommended closes it, and so does the clock once the
  // imaging-selected windows have closed with no decision recorded.
  const { ivt, evt } = state.decisions || {}, past24 = timing?.hours > 24;
  const late = evaluateWakeUpScreen(n, new Date(nowMs)), { dwi, flair } = n.wakeUpStrokeWorkflow || {};
  const imagingOpen = (late.discoveryHours === null ? dwi?.positiveForLesion === true && flair?.noMarkedHyperintensity === true : late.discoveryHours <= 4.5)
    || late.midpointHours !== null && late.midpointHours <= 9;
  const ivtClosed = ivt === 'Not recommended' || !ivt && past24 && !imagingOpen;
  if (!ivtClosed) return sbp >= 185 || dbp >= 110 ? 'Not below 185/110 (pre-IVT)' : '';
  const proximal = n.vesselOcclusion?.some(vessel => ['ICA', 'M1', 'M2', 'Basilar'].includes(vessel));
  const noReperfusion = evt === 'Not recommended' || !evt && (past24 && !proximal || n.vesselOcclusion?.length === 1 && n.vesselOcclusion[0] === 'None');
  if (noReperfusion) return sbp >= 220 || dbp >= 120 ? 'At or above 220/120 without IVT or EVT: the benefit of starting treatment in the first 48–72 h is uncertain (AHA/ASA 2026, COR 2b)' : '';
  return sbp > 185 || dbp > 110 ? 'Above 185/110 (before EVT without IVT)' : '';
}

// Low side: guards against lowering too far, read from the systolic value alone, so a missing diastolic does not hide
// it. A value under 50 is an entry still being typed. After EVT a missing time does not end the 72 h, as above.
function lowSideCue(sbp, recorded) {
  const { n, acuteIch, evtRecorded, evtHours } = recorded;
  const recanalized = evtRecorded && !(evtHours > 72) && ['2b', '2c', '3'].includes(n.ticiScore) && n.vesselOcclusion?.some(vessel => ['ICA', 'M1'].includes(vessel));
  if (!(sbp >= 50)) return '';
  if (acuteIch && sbp < 130) return 'ICH: SBP <130 → stop active lowering; 130 is the stop-treatment threshold in spontaneous ICH (AHA/ASA 2026)';
  return recanalized && sbp < 140 ? 'SBP <140 within 72 h of successful EVT (anterior LVO, mTICI 2b–3): avoid active BP lowering unless another condition requires it (AHA/ASA 2026, COR 3: Harm)' : '';
}

// Last plausible "SBP/DBP" pair in the free-text pre-IVT BP field (a trajectory such as
// "200/110 then 175/95" ends on the pre-treatment value; dates such as 10/03 are skipped), or null.
export function parsePreIvtBp(value) {
  const pairs = [...String(value ?? '').matchAll(/(\d{2,3})\s*\/\s*(\d{2,3})/g)]
    .map(match => ({ sbp: Number(match[1]), dbp: Number(match[2]) }))
    .filter(({ sbp, dbp }) => sbp >= 50 && sbp <= 300 && dbp >= 20 && dbp <= 200 && sbp > dbp);
  const last = pairs[pairs.length - 1];
  return last ? { ...last, text: `${last.sbp}/${last.dbp}` } : null;
}

// Every cue the entered BP earns, in precedence order.
//   `ich`    the acute-ICH target above 140 systolic, which takes precedence
//   `phase`  the upper phase limit ('' while the ICH target applies)
//   `upper`  whichever of those is in force
//   `lower`  the low-side cue, '' whenever an upper cue is flagged
//   `text`   what both surfaces show: the upper cue, else the low-side one
// `reads` carries the encounter readings each surface already has, so this module needs nothing from workspace-state.js:
//   timing   encounterTiming(state.note, nowMs)      the LKW/discovery clock
//   nihss    encounterNihss(state).total             ICH severity
//   volume   encounterVolume(state.volume || {})     ICH severity (an unconfirmed unit is not read)
export function reviewBpCues(state, nowMs, reads = {}) {
  const n = state.note || {};
  const [sbp, dbp = null] = String(n.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
  const recorded = recordedPhase(state, nowMs);
  const ich = recorded.acuteIch && sbp > 140 ? ichBpCue(state, sbp, reads) : '';
  const phase = ich ? '' : phaseLimitCue(state, nowMs, sbp, dbp, recorded, reads.timing);
  const upper = ich || phase;
  const lower = upper ? '' : lowSideCue(sbp, recorded);
  return { ich, phase, upper, lower, text: upper || lower };
}
