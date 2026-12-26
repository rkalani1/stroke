import React, { useLayoutEffect, useRef } from 'react';
import { activeNote, encounterTiming, encounterNihss, encounterVolume, validTimestamp, parsePreIvtBp } from '../workspace-state.js';
import { numericInput, reviewedGcs, evaluateWakeUpScreen, wakeUpPopulationGap, wakeUpPremorbidGap, sleepMidpointIssue, ACE_INHIBITOR } from '../encounter-clinical-review.js';
import { ivtHold } from '../ivt-hold.js';
import { encounterHoldCue } from '../encounter-overview.js';
import { calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed } from '../calculators.js';
import { computeNeurocheckSchedule } from '../calculators-extended.js';
import { useCurrentTime } from '../use-current-time.js';
import { revealProtocolTarget } from '../protocol-navigation.js';
import { formatElapsed } from '../clinical/encounter-time.js';
import { timelineIntervals } from '../encounter-timeline.js';
import { reviewAdministeredDose } from '../clinical/administered-dose.js';

const SHORT_DX = { ischemic: 'Ischemic', ich: 'ICH', sah: 'SAH', tia: 'TIA', cvt: 'CVT', mimic: 'Mimic', other: 'Other' };
export const ANTICOAGULANT_LABELS = { apixaban: 'Apixaban', rivaroxaban: 'Rivaroxaban', dabigatran: 'Dabigatran', edoxaban: 'Edoxaban', warfarin: 'Warfarin', heparin: 'Heparin', lmwh: 'LMWH', other: 'Anticoagulant' };
const pad = value => String(value).padStart(2, '0');
const clockTime = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// A time on another day carries its date: "Dec 25, 5:00 AM". The one convention for a recorded instant shown as a clock
// time anywhere in the shell (src/app.jsx uses it for the restored-encounter banner, whose 12 h window spans midnight).
export const dayClock = (at, nowMs) => `${new Date(at).toDateString() === new Date(nowMs).toDateString() ? '' : `${new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' })}, `}${clockTime(at)}`;
// Phone pill: checks are at most an hour apart, so h:mm without AM/PM is unambiguous there.
const shortClock = at => { const d = new Date(at); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const hoursMinutes = ms => { const minutes = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`; };
const entered = value => value !== null && value !== undefined && String(value).trim() !== '';
const listed = items => items.length > 2 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items.join(' and ');

// Why a recorded IV thrombolytic administration cannot be read as given, in the order the bar names it: the agent first
// (no dose and no 24 h schedule without it), then the time, then the checkbox. The reasons the note gives for the same
// record (ivtMissing in workspace-state.js), and for the time the sentence the Encounter gives for the same field
// ("future, invalid or an unresolved repeated hour"). `detail` is the short phrase the bar cell shows, `without` and
// `fix` the long ones its title reads. Nothing recorded at all, and a complete record, are not gaps: both are empty.
function administrationGaps(state, nowMs) {
  const a = state.actions || {}, time = a.administrationTime, typed = entered(time);
  if (!a.administered && !typed) return [];
  if (a.administered && state.drug && validTimestamp(time, nowMs)) return [];
  return [
    !state.drug && { detail: 'agent not selected', without: 'without the agent', fix: 'select the agent given' },
    !typed && { detail: 'time not entered', without: 'without an administration time', fix: 'enter the administration date and time' },
    typed && !validTimestamp(time, nowMs) && { detail: 'check the time entered', without: 'with an administration time that is in the future, invalid or an unresolved repeated hour', fix: 'correct the administration date and time' },
    !a.administered && { detail: 'administration not ticked', without: 'without the administration checkbox ticked', fix: 'tick "IV thrombolytic administration explicitly recorded" if the drug was given' }
  ].filter(Boolean);
}

// Read-only projection of the current Encounter for the sticky case bar.
// It never decides eligibility: window references are elapsed-time arithmetic.
export function caseSummary(state, nowMs) {
  const n = state.note, timing = encounterTiming(n, nowMs), exam = encounterNihss(state);
  const acuteIschemic = state.context === 'acute' && n.diagnosisCategory === 'ischemic';
  const age = numericInput(n.age, { min: 0, max: 120 });
  const weight = numericInput(n.weight, { min: Number.MIN_VALUE, max: 350 });
  const [sbp, dbp = null] = String(n.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
  const glucose = numericInput(n.glucose, { min: 1 });
  // Once IV thrombolysis is recorded, the next neuro/BP check replaces the lytic countdown, whatever the later
  // working diagnosis or context (a thrombolysed mimic, a post-lytic ICH).
  const administered = state.actions?.administered && state.drug && validTimestamp(state.actions.administrationTime, nowMs);
  const schedule = administered ? computeNeurocheckSchedule(state.actions.administrationTime) : null;
  const unconfirmed = state.actions?.agentConfirmed !== state.drug;
  // An administration entered without the agent, without a usable time, or without the checkbox is not a record the app
  // can read as given: the dose arithmetic, the estimated-weight range and the 24 h schedule still wait for it, and a
  // pre-treatment hold is still shown first, but the bar names the entry instead of reading as nothing given. It is the
  // note's own test and the note's own reasons (ivtMissing / ivtNotGiven in workspace-state.js), so a record the note
  // reports as "not documented as given" is never shown here as a dose still to give.
  const gaps = administrationGaps(state, nowMs);
  const administrationIncomplete = !administered && gaps.length > 0;
  const incompleteEntry = administrationIncomplete
    ? `IV thrombolytic administration recorded ${listed(gaps.map(gap => gap.without))}. In Encounter, ${gaps.map(gap => gap.fix).join('; ')}. No dose and no 24 h check schedule are shown until the record is complete.`
    : '';
  // A recorded dose above the agent maximum, or more than 10% off the dose for the recorded weight, is flagged here and in
  // Encounter, as in the note.
  const { aboveMax: overMax, differsFrom } = reviewAdministeredDose(administered ? { drug: state.drug, weight: n.weight, dose: state.actions.administeredDose } : {});
  const doseOff = !overMax && differsFrom.length ? `administered dose more than 10% off the calculated ${differsFrom[0]} mg${differsFrom[1] ? ` or US-label ${differsFrom[1]} mg` : ''}: confirm dose and weight` : '';
  const nextCheck = schedule?.checks.find(check => check.at.getTime() > nowMs);
  let window = null;
  if (timing.invalid) window = { text: 'Check time', tone: 'critical' };
  else if (schedule) window = nextCheck ? { text: `Next check ${clockTime(nextCheck.at)}`, short: `Next ${shortClock(nextCheck.at)}`, tone: 'open' } : { text: '24 h schedule ended', short: '24 h over', tone: 'neutral' };
  else if (timing.clock) {
    const elapsed = timing.clock.elapsedMinutes * 60000;
    // Each window includes its limit (within 4.5 h, within 24 h), as in the Encounter screens.
    // Unknown LKW: the WAKE-UP MRI route requires treatment within 4.5 h of symptom recognition.
    if (n.lkwUnknown) { const toRecognition = timing.clock.toLyticMs; window = !acuteIschemic ? { text: 'since discovery', tone: 'neutral' } : toRecognition >= 0 ? { text: `4.5 h from discovery in ${hoursMinutes(toRecognition)}`, short: `Disc ${hoursMinutes(toRecognition)}`, tone: toRecognition <= 30 * 60000 ? 'caution' : 'open' } : { text: '4.5 h from discovery passed', short: 'Disc passed', tone: 'neutral' }; }
    else if (acuteIschemic && timing.clock.toLyticMs >= 0) window = { text: `4.5 h in ${hoursMinutes(timing.clock.toLyticMs)}`, tone: timing.clock.toLyticMs <= 30 * 60000 ? 'caution' : 'open' };
    else if (acuteIschemic && timing.clock.toLateEvtMs >= 0) window = { text: `24 h in ${hoursMinutes(timing.clock.toLateEvtMs)}`, tone: 'neutral' };
    else if (elapsed >= 24 * 3600000) window = { text: '>24 h', tone: 'neutral' };
  }
  // Dose arithmetic is shown only for a selected agent with no recorded hold: never a default agent, and never beside a
  // held IVT card, a hemorrhage/uncertain CT review, an implausible adult weight or age, an unusable LKW, or a closed
  // window (doseHold).
  const hold = acuteIschemic && !administered && state.decisions?.ivt !== 'Not recommended' ? doseHold(state, nowMs, timing, weight, age) : null;
  const dose = acuteIschemic && !hold && weight !== null && ['TNK', 'Alteplase'].includes(state.drug) && state.decisions?.ivt !== 'Not recommended' ? (state.drug === 'Alteplase' ? calculateAlteplaseDoseReviewed(n.weight) : calculateTNKDoseReviewed(n.weight, state.doseAuthority)) : null;
  const gcs = ['ich', 'sah', 'cvt'].includes(n.diagnosisCategory) ? reviewedGcs(state.gcs) : null;
  // BP flags by phase, AHA/ASA 2026 AIS guideline table 16 (ais-2026-72/74/76 in src/reference/expanded-vascular.json
  // acute-bp; -70, -71 and -73 in the full transcription at archive/pre-encounter-first-20261001-4f8e99d):
  // - ais-2026-72 (COR 1): SBP "lowered below 185 mmHg and DBP below 110 mmHg before initiating IVT therapy".
  // - ais-2026-74 (COR 1): "After IVT treatment, BP is recommended to be maintained below 180/105 mmHg for at least the
  //   first 24 hours"; kept in acute care when the working diagnosis changes after a recorded IVT, and in a follow-up while
  //   those 24 h of checks still run.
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
  // Acute ICH with SBP above 140 has its own rule (ichBpFlag), which takes precedence for a post-lytic ICH. It reads
  // the systolic value alone, so a missing diastolic does not hide it; every other upper limit needs both values.
  const bpKnown = sbp !== null && dbp !== null;
  const ich = state.context === 'acute' && n.diagnosisCategory === 'ich';
  // After IVT the entered BP may still be the presenting value; a documented pre-IVT BP shows that.
  const preIvt = parsePreIvtBp(state.details?.preIvtBP);
  // A procedure is recorded by its puncture time, or by a reperfusion time or mTICI grade entered without one
  // (Encounter flags the missing puncture); the 24 h window runs from the puncture, else from reperfusion.
  const evtAnchor = state.actions?.punctureTime || state.actions?.reperfusionTime;
  const puncture = acuteIschemic && evtAnchor ? validTimestamp(evtAnchor, nowMs) : null;
  const evtRecorded = acuteIschemic && Boolean(evtAnchor || n.ticiScore), evtHours = puncture ? (nowMs - puncture.getTime()) / 3600000 : null;
  const { ivt, evt } = state.decisions || {}, ivtDeclined = ivt === 'Not recommended', past24 = timing.hours > 24;
  const late = evaluateWakeUpScreen(n, new Date(nowMs)), { dwi, flair } = n.wakeUpStrokeWorkflow || {};
  const imagingOpen = (late.discoveryHours === null ? dwi?.positiveForLesion === true && flair?.noMarkedHyperintensity === true : late.discoveryHours <= 4.5) || late.midpointHours !== null && late.midpointHours <= 9;
  const proximal = n.vesselOcclusion?.some(vessel => ['ICA', 'M1', 'M2', 'Basilar'].includes(vessel));
  const ivtClosed = ivtDeclined || !ivt && past24 && !imagingOpen, noReperfusion = ivtClosed && (evt === 'Not recommended' || !evt && (past24 && !proximal || n.vesselOcclusion?.length === 1 && n.vesselOcclusion[0] === 'None'));
  const upperBpFlag = ich && sbp > 140 ? ichBpFlag(state, sbp, timing, exam.total)
    : !bpKnown ? null
    : administered && (state.context === 'acute' || nextCheck) ? sbp >= 180 || dbp >= 105 ? `Not below the post-IVT limit of 180/105${preIvt ? `; documented pre-IVT BP ${preIvt.text}. Update the entered BP with the current reading` : ''}` : null
    : evtHours > 24 ? sbp >= 220 || dbp >= 120 ? 'At or above 220/120 more than 24 h after EVT: AHA/ASA 2026 gives no upper BP limit beyond 24 h; confirm the current BP goal' : null
    : evtRecorded ? sbp > 180 || dbp > 105 ? 'Above 180/105 (during and 24 h after EVT)' : null
    : acuteIschemic && noReperfusion ? sbp >= 220 || dbp >= 120 ? 'At or above 220/120 without IVT or EVT: the benefit of starting treatment in the first 48–72 h is uncertain (AHA/ASA 2026, COR 2b)' : null
    : acuteIschemic && ivtClosed ? sbp > 185 || dbp > 110 ? 'Above 185/110 (before EVT without IVT)' : null
    : acuteIschemic && (sbp >= 185 || dbp >= 110) ? 'Not below 185/110 (pre-IVT)' : null;
  // Low side: guards against lowering too far, read from the systolic value alone and shown only where no upper limit is
  // flagged. A value under 50 is an entry still being typed. After EVT a missing time does not end the 72 h, as above.
  const recanalized = evtRecorded && !(evtHours > 72) && ['2b', '2c', '3'].includes(n.ticiScore) && n.vesselOcclusion?.some(vessel => ['ICA', 'M1'].includes(vessel));
  const lowerBpFlag = !(sbp >= 50) ? null
    : ich && sbp < 130 ? 'ICH: SBP <130 → stop active lowering; 130 is the stop-treatment threshold in spontaneous ICH (AHA/ASA 2026)'
    : recanalized && sbp < 140 ? 'SBP <140 within 72 h of successful EVT (anterior LVO, mTICI 2b–3): avoid active BP lowering unless another condition requires it (AHA/ASA 2026, COR 3: Harm)' : null;
  const bpFlag = upperBpFlag || lowerBpFlag;
  // Door clock (acute care): a completed door-to-puncture or door-to-needle interval once that treatment is recorded,
  // else door-in to door-out, else minutes running since a recorded ED arrival. Same intervals as the event timeline.
  const intervals = state.context === 'acute' ? timelineIntervals(state, nowMs) : [];
  const interval = label => intervals.find(item => item.label === label && item.minutes !== null);
  const arrival = state.context === 'acute' && state.timeline?.arrival ? validTimestamp(state.timeline.arrival, nowMs) : null;
  const toPuncture = interval('Door to puncture'), toNeedle = interval('Door to IVT'), dido = interval('Door-in to door-out');
  const door = toPuncture ? { label: 'Door–puncture', short: 'D–P', value: `${toPuncture.minutes} min` }
    : toNeedle ? { label: 'Door–needle', short: 'D–N', value: `${toNeedle.minutes} min`, flag: toNeedle.minutes > 60 ? 'caution' : undefined, title: toNeedle.minutes > 60 ? 'Door-to-needle above 60 minutes' : 'Door-to-needle (recorded arrival to recorded IVT administration)' }
    : dido ? { label: 'Door-in–out', short: 'DIDO', value: `${dido.minutes} min` }
    : arrival && nowMs >= arrival.getTime() ? { label: 'Door', value: formatElapsed(Math.floor((nowMs - arrival.getTime()) / 60000)), detail: 'since arrival', title: 'Minutes since the recorded ED arrival' } : null;
  // Estimated weight: show the dose for ±10 kg so a band change is visible before mixing. Once a dose is recorded as
  // given, only that dose shows: a range would read as doubt about what was given. An administration recorded but not
  // readable as given is the same case — a range to mix must not stand beside it.
  const weightRange = dose && !administered && !administrationIncomplete && state.details?.weightEstimated === 'yes' && weight !== null ? [Math.max(30, weight - 10), weight + 10].map(value => state.drug === 'Alteplase' ? calculateAlteplaseDoseReviewed(value)?.totalDose : calculateTNKDoseReviewed(value, state.doseAuthority)?.calculatedDose) : null;
  // Whether anything at all is entered: nothing else is shown without it.
  const hasData = Boolean(n.diagnosisCategory || age !== null || timing.timestamp || n.lkwUnknown || exam.complete || exam.count || sbp !== null || glucose !== null || weight !== null);
  // Every entry a value here is measured from: the LKW or discovery clock, the last anticoagulant dose and the sleep
  // midpoint (both read by the IVT hold and the imaging-selected windows), the 24 h check schedule, the EVT windows, and
  // any event in the timeline (the door clock runs from the recorded arrival, and each interval is read against now).
  // The entry, not the value it produces: a time entered in the future is shown as a check to make and turns into a
  // running value as the clock passes it. src/app.jsx runs the Encounter's clock on the same entries and the two consent
  // times, which nothing here is measured from.
  const timeEntries = Boolean(timing.timestamp || n.lastDOACDose || n.wakeUpStrokeWorkflow?.sleepMidpoint
    || state.actions?.administrationTime || state.actions?.punctureTime || state.actions?.reperfusionTime
    || Object.values(state.timeline || {}).some(Boolean));
  return {
    door,
    doseRange: weightRange && weightRange.every(value => value !== undefined && value !== null) ? `±10 kg: ${weightRange[0]}–${weightRange[1]} mg` : '',
    dx: SHORT_DX[n.diagnosisCategory] || '', dxKey: n.diagnosisCategory || '',
    demographics: [age !== null ? String(age) : '', n.sex === 'M' || n.sex === 'F' ? n.sex : ''].filter(Boolean).join(' '),
    timeLabel: n.lkwUnknown ? 'Discovery' : 'LKW',
    elapsed: timing.clock ? formatElapsed(timing.clock.elapsedMinutes) : timing.invalid ? '!' : n.lkwUnknown && !timing.timestamp ? 'unknown' : '',
    window,
    nihss: exam.complete ? String(exam.total) : exam.source === 'itemized' && exam.count ? String(exam.partial) : '',
    nihssPartial: !exam.complete && exam.source === 'itemized' && exam.count > 0,
    nihssDocumented: exam.count || 0,
    gcs: gcs === null ? '' : String(gcs),
    bp: bpKnown ? `${sbp}/${dbp}` : bpFlag ? `${sbp}/—` : '',
    // bpHigh marks either flag, high or low.
    bpHigh: Boolean(bpFlag), bpTitle: bpFlag || undefined,
    administered: Boolean(administered), administeredAt: administered ? dayClock(state.actions.administrationTime, nowMs) : '',
    administrationIncomplete,
    glucose: glucose === null ? '' : String(glucose),
    // 50 and 400 are the IVT limits; hypoglycemia is treated below 60 (ais-2026-81, COR 1, acute ischemic stroke). The
    // treatment instruction comes first and is given for every glucose below 60 in every working diagnosis: the IVT band
    // is wider, so testing it first dropped the instruction as the hypoglycemia worsened, and named a window that cannot
    // apply to a bleed or a TIA. Where both hold, both sentences are given, and the Encounter asks for the correction
    // after the last one.
    glucoseFlag: glucose === null ? '' : [glucose < 60 ? `Glucose below 60 mg/dL: treat hypoglycemia${acuteIschemic ? ' (AHA/ASA 2026, COR 1)' : ''}` : '', glucose < 50 || glucose > 400 ? 'Glucose outside 50–400 mg/dL' : ''].filter(Boolean).join('. '),
    weight: weight === null ? '' : `${Math.round(weight * 10) / 10}`,
    // Why no dose is shown when nothing is held: name the missing input, not a generic one.
    doseNote: state.decisions?.ivt === 'Not recommended' ? 'IVT clinician decision is Not recommended; no dose shown' : `${!['TNK', 'Alteplase'].includes(state.drug) ? `Select the IV thrombolytic${weight === null ? ' and enter a valid weight (kg)' : ''}` : 'Enter a valid weight (kg)'} in Encounter for dose arithmetic; not an eligibility decision`,
    // An agent pre-filled from the dose calculation is not named until it is confirmed (as in the note).
    doseAboveMax: overMax, doseOff,
    dose: administered ? { label: unconfirmed ? 'IVT given' : state.drug === 'Alteplase' ? 'Alteplase given' : 'TNK given', value: dayClock(state.actions.administrationTime, nowMs), detail: state.actions.administeredDose ? `${state.actions.administeredDose} mg` : '', title: `Recorded administration time${unconfirmed ? '; confirm the agent given in Encounter' : ''}${overMax ? `; administered dose above the ${overMax} mg maximum` : doseOff && `; ${doseOff}`}`, flag: unconfirmed || overMax || doseOff ? 'caution' : undefined }
      : hold ? { label: 'IVT dose', value: hold.value, detail: hold.detail, title: `${hold.title}${administrationIncomplete ? ` ${incompleteEntry}` : ''}`, flag: hold.flag }
      : administrationIncomplete ? { label: 'IVT given', value: 'Check entry', detail: gaps[0].detail, title: incompleteEntry, flag: 'caution' } : dose ? state.drug === 'Alteplase' ? { label: 'Alteplase', value: `${dose.totalDose} mg`, detail: `${dose.bolus} mg bolus` } : { label: 'TNK', value: `${dose.calculatedDose} mg`, detail: dose.volume } : null,
    anticoagulant: n.lastDOACType && n.lastDOACType !== 'none' ? ANTICOAGULANT_LABELS[n.lastDOACType] || 'Anticoagulant' : '',
    aceInhibitor: ACE_INHIBITOR.test(n.medications || ''),
    hasData,
    // Whether the bar has to keep reading the clock: it is pinned to every surface, and the Encounter's clock
    // (src/app.jsx) renders it again only on the Encounter, so a value that stops moving here is shown as current while
    // it is stale. False while nothing is on screen, so no interval runs behind a bar that is not there.
    clockRuns: hasData && timeEntries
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
function ichBpFlag(state, sbp, timing, nihss) {
  const entered = encounterVolume(state.volume || {}), volume = entered && !entered.unitWarning ? entered : null;
  const postLytic = Boolean(state.actions?.administered);
  const slower = [!postLytic && timing.clock?.elapsedMinutes > 360 && `${state.note.lkwUnknown ? 'discovery' : 'LKW'} >6 h ago`, volume?.rawVolume > 30 && 'volume >30 mL'].filter(Boolean);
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

// Why the case bar withholds dose arithmetic. The reason is the Encounter's reading of the answers (a contradicted "No"
// read as "Yes"); the cause is shared with the Encounter next-entry cue (ivt-hold.js).
const heldTitle = hold => `${hold.contradicted ? 'Entered values contradict a "No" safety answer; no dose shown.' : hold.cardHeld ? 'IVT card held.' : 'No dose shown.'} ${hold.reason}`;
const HOLD_TEXT = {
  'ct-present': () => ({ detail: 'CT hemorrhage', title: 'CT hemorrhage recorded; no dose shown' }),
  'ct-uncertain': () => ({ detail: 'CT uncertain', title: 'CT hemorrhage review uncertain or conflicting; no dose shown' }),
  contradicted: hold => ({ detail: 'contradicted answer', title: heldTitle(hold) }),
  anticoagulant: hold => ({ detail: 'anticoagulant not assessed', title: heldTitle(hold) }),
  review: hold => ({ detail: 'safety review', title: heldTitle(hold) }),
  bp: () => ({ detail: 'BP not below 185/110', title: 'BP must be below 185/110 before IVT; no dose shown' }),
  glucose: () => ({ detail: 'glucose outside 50–400', title: 'Glucose must be 50–400 mg/dL before IVT; no dose shown' })
};
function doseHold(state, nowMs, timing, weight, age) {
  const hold = ivtHold(state, nowMs);
  if (hold) return { value: 'Held', flag: 'caution', ...HOLD_TEXT[hold.correct || hold.cause](hold) };
  // Same limit as the MCP dose contract: below 30 kg is implausible for adult dosing (often a decimal slip).
  if (weight !== null && weight < 30) return { value: 'Check weight', flag: 'caution', title: 'Weight below 30 kg is implausible for adult IVT dosing; confirm kilograms and decimal placement. No dose shown.' };
  if (age !== null && age < 18) return { value: 'Not shown', flag: 'caution', title: 'Age under 18: adult dose arithmetic does not apply; use the pediatric specialist pathway.' };
  // The time: Encounter asks for a correction, or says that the patient is outside the standard window, on the same
  // entries. A Recommended decision or an imaging-selected screen that is met opens the extended window.
  if (!['TNK', 'Alteplase'].includes(state.drug)) return null;
  if (timing.invalid) return { value: 'Held', flag: 'caution', detail: 'check time', title: `${timing.label} time is invalid, in the future or ambiguous; no dose shown` };
  if ((state.note.lkwUnknown || timing.hours > 4.5) && state.decisions?.ivt !== 'Recommended') {
    const note = activeNote(state), at = new Date(nowMs), wake = evaluateWakeUpScreen(note, at), midpoint = wake.extendEligible && !wake.wakeUpEligible && sleepMidpointIssue(note, at);
    if (midpoint) return { value: 'Held', flag: 'caution', detail: 'check time', title: `Sleep midpoint ${midpoint}; no dose shown unless the IVT decision is Recommended` };
    // Age above 80 or NIHSS above 25 holds the MRI screen itself: the bar then names the trial limit, as the Encounter's
    // IVT line does, instead of reading as a screen nobody documented (wakeUpPopulationGap in encounter-clinical-review.js).
    const population = wake.wakeUpEligible ? null : wakeUpPopulationGap(note, at);
    if (!wake.extendEligible && (!wake.wakeUpEligible || wakeUpPremorbidGap(note, at))) return { value: 'Held', flag: 'caution', detail: state.note.lkwUnknown ? 'onset unknown' : 'past 4.5 h',
      title: population ? `${state.note.lkwUnknown ? 'LKW unknown' : 'More than 4.5 h since LKW'}. ${population.text} No dose shown unless the IVT decision is Recommended.`
        : `${state.note.lkwUnknown ? 'LKW unknown' : 'More than 4.5 h since LKW'} and ${wake.wakeUpEligible ? 'the WAKE-UP MRI screen also needs a pre-stroke mRS of 0–1' : 'no imaging-selected screen met'}; no dose shown unless the IVT decision is Recommended` };
  }
  return null;
}

// The long wording always reaches screen readers; shell.css shows the short one where a row is tight.
const Wording = ({ long, short }) => short ? <><span className="case-bar__long">{long}</span><span className="case-bar__short" aria-hidden="true">{short}</span></> : long;
// With an href the whole cell is the link, and `action` says in its name what it opens.
function Item({ label, short, value, detail, flag, title, pill, held, quiet, action, ...link }) {
  const Cell = link.href ? 'a' : 'div';
  // data-detail lets a narrow phone row set the detail under the value, and data-held sets the value beside
  // its label with the reason under both (shell.css). A quiet detail shows only with the long labels.
  return <Cell className="case-bar__item" data-empty={value ? undefined : ''} data-flag={flag || undefined} data-held={held ? '' : undefined} data-detail={value && detail && !quiet ? '' : undefined} title={link.href ? undefined : title} {...link}>
    <span className="case-bar__label"><Wording long={label} short={short} /></span>{' '}
    <span className="case-bar__value" title={link.href ? title : undefined}>{value || <><span aria-hidden="true">—</span>{!title && <span className="sr-only">not entered</span>}</>}{flag === 'caution' && <span className="case-bar__flag" aria-hidden="true">!</span>}{detail && <small className={quiet && 'case-bar__long'}>{detail}</small>}{title && <span className="sr-only">, {title}</span>}</span>
    {pill && <span className="case-bar__window" data-tone={pill.tone}><Wording long={pill.text} short={pill.short} /></span>}
    {link.href && <span className="sr-only">. {action}</span>}
  </Cell>;
}

// Mounting the bar in flow pushes everything below it down by its height. Keep the element
// being worked in (the focused one, or else the one at mid-screen) where it was. Browser scroll
// anchoring does this only sometimes (never at the top of the page), so the shift is measured
// before and after the DOM update and only the uncompensated remainder is scrolled.
class HoldPositionOnMount extends React.Component {
  getSnapshotBeforeUpdate(previous) {
    if (previous.shown || !this.props.shown || typeof document === 'undefined') return null;
    const focused = document.activeElement;
    const target = focused && focused !== document.body && focused !== document.documentElement ? focused : document.elementFromPoint?.(window.innerWidth / 2, window.innerHeight / 2);
    return target ? { target, top: target.getBoundingClientRect().top } : null;
  }
  componentDidUpdate(previous, state, snapshot) {
    if (!snapshot || !snapshot.target.isConnected) return;
    const shift = snapshot.target.getBoundingClientRect().top - snapshot.top;
    if (shift >= 1) window.scrollBy(0, shift);
  }
  render() { return this.props.children; }
}

// A link to the current route fires no hashchange; reveal its target directly.
const revealIfCurrent = (href, target) => event => { if (location.hash === href) { event.preventDefault(); revealProtocolTarget(target); } };

const cardLink = path => ({ href: `#/protocols/${path}`, onClick: revealIfCurrent(`#/protocols/${path}`, path.split('/')[1]) });

// announceCopy: off on Encounter, whose own status region already announces the copy result.
// stacked: below 1024 px the measurements take a second row, so Copy moves into the first one here, in the
// DOM, and focus order follows what is on screen.
export default function CaseBar({ state, documentLabel, blocked, onCopy, copyStatus, announceCopy = false, stacked = false, onFocusEncounter }) {
  const bar = useRef(null);
  // Read the clock on every render, so a timestamp set to "now" is never newer than the time it is measured against.
  const at = Date.now(), c = caseSummary(state, at);
  // Tick only while a shown value moves with the clock (clockRuns), wherever the clinician is: the bar is pinned to
  // every surface, so a stopped clock is never out of sight. Resume and edits still refresh it.
  useCurrentTime(c.clockRuns);
  // Sticky offsets (section nav, scroll padding) follow the bar's real height as it wraps.
  useLayoutEffect(() => {
    const node = bar.current, root = document.documentElement;
    if (!node) return undefined;
    const sync = () => root.style.setProperty('--case-bar-h', `${Math.ceil(node.getBoundingClientRect().height)}px`);
    sync();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    observer?.observe(node);
    return () => { observer?.disconnect(); root.style.removeProperty('--case-bar-h'); };
  }, [c.hasData]);
  if (!c.hasData) return <HoldPositionOnMount shown={false} />;
  const dx = state.note.diagnosisCategory, bleed = ['ich', 'sah'].includes(dx);
  const acuteIschemic = state.context === 'acute' && dx === 'ischemic';
  const sub = bleed ? 'ich' : 'ischemic';
  // In acute ischemic stroke the anticoagulant matters for IVT eligibility, not reversal.
  const badge = acuteIschemic ? { path: 'ischemic/contraindications', title: 'Anticoagulant exposure documented · open IVT contraindications', action: 'open IVT contraindications' } : { path: `${sub}/qr-reversal`, title: 'Anticoagulant exposure documented · open the reversal table', action: 'open reversal table' };
  const bpLink = acuteIschemic || c.administered || state.context === 'acute' && bleed;
  // Contextual cards, most needed first: a full row drops them from the end (shell.css). Thrombolytic dosing only
  // where it can apply: acute ischemic stroke, no diagnosis yet or, last, a recorded administration.
  const doseCard = ['Dose table', `${sub}/qr-dose`];
  const cards = [
    !c.administered && (acuteIschemic || !dx) && doseCard,
    c.administered && ['Post-lytic bleed', 'ischemic/qr-sich'],
    bpLink && ['BP targets', `${sub}/qr-bp`],
    c.administered && c.aceInhibitor && ['Angioedema', 'ischemic/qr-angioedema'],
    (bleed || c.anticoagulant && !acuteIschemic) && ['Reversal', `${sub}/qr-reversal`],
    c.administered && doseCard
  ].filter(Boolean);
  // Each value opens its field in Encounter. The dose opens what it waits for: the entry that holds it (the time when
  // the hold has no cue of its own), the weight, or the agent.
  const timeField = state.note.lkwUnknown ? 'input-discovery-date' : 'input-lkw-date';
  const field = target => onFocusEncounter && { href: '#/encounter', onClick: event => { event.preventDefault(); onFocusEncounter(target); }, action: 'Open in Encounter' };
  const held = c.dose?.value === 'Held';
  const doseField = c.administered ? 'handoff-title'
    // An incomplete record opens the agent select when that is what is missing, else the administration record itself.
    : c.administrationIncomplete ? (state.drug ? 'handoff-title' : 'calc-tnk')
    : state.decisions?.ivt === 'Not recommended' ? 'input-ivt-decision'
    : held ? encounterHoldCue(state, at)?.target || timeField
    : c.dose?.value === 'Check weight' || !c.dose && ['TNK', 'Alteplase'].includes(state.drug) ? 'input-weight'
    : 'calc-tnk';
  const doseDetail = c.doseRange || c.dose?.detail;
  // On a phone the longest label, "Alteplase given", hands its second word to the line with the dose.
  const given = stacked && c.dose?.label === 'Alteplase given';
  const actions = <div className="case-bar__actions">
    <div className="case-bar__links">{cards.map(([label, path]) => <a key={label} className="case-bar__link" {...cardLink(path)}>{label}</a>)}</div>
    {/* No-break space: on a two-line phone button the count stays with "flags". */}
    <button type="button" className="case-bar__copy" onClick={onCopy}>{blocked ? `Review ${blocked} flag${blocked === 1 ? '' : 's'}` : /copied\.$/.test(copyStatus || '') ? 'Copied ✓' : <>Copy note<span className="sr-only"> ({documentLabel})</span><span className="sr-only"> (case bar)</span></>}</button>
    {announceCopy && <span className="sr-only" role="status">{copyStatus}</span>}
  </div>;
  return <HoldPositionOnMount shown><section ref={bar} className="case-bar" aria-label="Current encounter">
    <div className="case-bar__head">
      <a className="case-bar__dx" data-dx={c.dxKey || undefined} href="#/encounter" aria-label={`Open Encounter: ${[c.dx || 'No diagnosis', c.demographics].filter(Boolean).join(' · ')}`}><span>{c.dx || 'No diagnosis'}{c.demographics && <span className="case-bar__demo">· {c.demographics}</span>}</span></a>
      {c.anticoagulant && <a className="case-bar__badge" {...cardLink(badge.path)} title={badge.title}><span className="sr-only">Anticoagulant: </span>{c.anticoagulant}<span className="sr-only">, {badge.action}</span></a>}
      <div className="case-bar__time"><Item label={c.timeLabel} value={c.elapsed} pill={c.window} flag={c.window?.tone === 'critical' ? 'critical' : undefined} {...field(timeField)} /></div>
      {stacked && actions}
    </div>
    <div className="case-bar__items">
      {c.gcs ? <Item label="GCS" value={c.gcs} {...field('calc-gcs')} /> : null}
      <Item label="NIHSS" value={c.nihss} detail={c.nihssPartial ? 'partial' : undefined} flag={c.nihssPartial ? 'partial' : undefined} title={c.nihssPartial ? `Partial itemized sum: ${c.nihssDocumented} of 15 items documented` : undefined} {...field(state.nihssSource === 'reported' ? 'input-reported-nihss' : 'calc-nihss')} />
      <Item label="BP" value={c.bp} flag={c.bpHigh ? 'caution' : undefined} title={c.bpTitle} {...(c.bpHigh && bpLink ? { ...cardLink(`${sub}/qr-bp`), action: 'Open BP targets' } : field('input-sbp'))} />
      <Item label="Glucose" short="Glu" value={c.glucose} flag={c.glucoseFlag ? 'caution' : undefined} title={c.glucoseFlag || undefined} {...field('input-glucose')} />
      <Item label="Weight" short="Wt" value={c.weight && `${c.weight} kg`} {...field('input-weight')} />
      {(acuteIschemic || c.administered || c.administrationIncomplete || c.door) && <div className="case-bar__treatment">
        {(acuteIschemic || c.administered || c.administrationIncomplete) && <Item label={c.dose?.label || 'Dose'} short={given ? 'Alteplase' : c.dose?.label === 'IVT dose' ? 'Dose' : undefined} value={c.dose?.value} detail={given ? <>{doseDetail} <span className="case-bar__short" aria-hidden="true">given</span></> : doseDetail} held={held} flag={c.dose?.flag} title={c.dose?.title || (c.dose ? `Dose arithmetic only; not an eligibility decision${c.doseRange ? `. Weight estimated; ${c.doseRange}` : ''}` : c.doseNote)} {...field(doseField)} />}
        {c.door && <Item label={c.door.label} short={c.door.short} value={c.door.value} detail={c.door.detail} quiet flag={c.door.flag} title={c.door.title} {...field('event-timeline')} />}
      </div>}
    </div>
    {!stacked && actions}
  </section></HoldPositionOnMount>;
}
