import { formatEncounterDetails, encounterDetailWarnings, TIA_RISK_FIELDS, treatmentGaps } from './encounter-details.js';
import { tiaReadinessEntries } from './clinical/tia-readiness-documentation.js';
import { formatTimeline, encounterClockTimestamp, evtReperfusionIssue, treatmentRecorded, reversalIssue } from './encounter-timeline.js';
import { formatDocumentation } from './documentation-output.js';
import { reconcileSupplementaryAppliedScores, supplementaryResult } from './supplementary-calculators.js';
import { NIHSS_ITEMS } from './clinical/nihss-items.js';
import { SAFETY_ITEMS, BENEFIT_ITEM_IDS } from './clinical/safety-items.js';
import { calculateNIHSS, calculateICHVolumeReviewed, calculateICHScore, calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed, abc2ThicknessCaution } from './calculators.js';
import { formatPerfusionForExport } from './clinical/perfusion-documentation.js';
import { reviewAdministeredDose } from './clinical/administered-dose.js';
import { reviewBpCues, parsePreIvtBp } from './clinical/bp-cues.js';
import { formatWakeUpScreenForExport } from './clinical/wake-up-documentation.js';
import { numericInput, reviewedGcs, gcsDocumentation, evaluateVideoTreatment, evaluateWakeUpScreen, reviewedTiaDisposition, documentedIvtContext, uncoveredAnticoagulant, sleepMidpointIssue, assessAnticoagulantExposure, safetyChecklistSignals, postpartumCue } from './encounter-clinical-review.js';
import { computeLKWCountdown, computeNeurocheckSchedule } from './calculators-extended.js';
import { timestampCandidates, formatRecordedInstant, enteredTime } from './clinical/timestamp.js';
import { getPublicDemoPhiWarnings } from './public-demo-guardrails.js';

export const DIAGNOSES = { ischemic: 'Ischemic stroke', ich: 'Intracerebral hemorrhage', sah: 'Subarachnoid hemorrhage', tia: 'TIA', cvt: 'Cerebral venous thrombosis', mimic: 'Stroke mimic', other: 'Other / uncertain' };
export function newEncounter() {
  return {
    context: 'acute', consultationType: 'phone', documentFormat: 'consultation', weightUnit: 'kg', details: {}, timeline: {}, supplementary: {}, note: { diagnosisCategory: '', age: '', weight: '', sex: '', creatinine: '', heightCm: '', premorbidMRS: '', lkwDate: '', lkwTime: '', lkwClock: null, lkwUnknown: false, discoveryDate: '', discoveryTime: '', discoveryClock: null, presentingBP: '', glucose: '', ctHemorrhageStatus: '', disablingDeficit: '', vesselOcclusion: [], m2Segment: '', lastDOACType: '', lastDOACDose: '', inr: '', ptt: '', anticoagulantDoseIntent: '', medications: '', tnkContraindicationChecklist: {}, ivtContraindicationsReviewed: false, wakeUpStrokeWorkflow: {}, coreVolume: '', penumbraVolume: '', mismatchRatio: '', pregnancyStroke: false, chiefComplaint: '', symptoms: '', pmh: '', heartRate: '', spO2: '', temperature: '', plateletCount: '', pt: '', ctDate: '', ctTime: '', ctClock: null, ctResults: '', ctpResults: '', ctaDate: '', ctaTime: '', ctaClock: null, ctaResults: '', ekgResults: '', nihssDetails: '', clinicianName: '', ticiScore: '' },
    nihssSource: 'itemized', reportedNihss: '', nihss: {}, nihssBulkZero: [], gcs: {}, aspects: '', pcAspects: '', volume: { a: '', b: '', thicknessMm: '', numSlices: '' }, ich: { ivh: '', infratentorial: '' },
    drug: '', doseAuthority: 'guideline', decisions: { ivt: '', evt: '' }, actions: { administered: false, administrationTime: '', administeredDose: '', punctureTime: '', reperfusionTime: '', discussion: '', discussionDetails: '', consent: '', consentTime: '', evtDiscussion: '', evtConsent: '', evtConsentTime: '', monitoring: '', disposition: '', handoff: '' },
    rationale: '', assessment: '', dapt: {}, evtMassEffect: '', draft: null, revision: 0
  };
}
export function encounterVolume(volume) {
  const thickness = numericInput(volume.thicknessMm, { min: Number.MIN_VALUE });
  const slices = numericInput(volume.numSlices, { min: 1, integer: true });
  if (thickness === null || slices === null) return null;
  const slicesCm = thickness * slices / 10;
  const result = calculateICHVolumeReviewed({ lengthCm: volume.a, widthCm: volume.b, slicesCm });
  if (!result || result.unitWarning) return result;
  // The shared card's plausibility check is "above 15 cm", and a tenfold slip of 1.5 cm lands on exactly 15 —
  // the one value it misses, and the commonest slip there is. The Encounter's own caution is inclusive, so a
  // dimension of 15 cm or more is named rather than scored silently. The shared estimate and its Protocols
  // projection keep the published test.
  const dimensions = [volume.a, volume.b, slicesCm].map(numericInput);
  return dimensions.some(dimension => dimension !== null && dimension >= 15)
    ? { ...result, unitWarning: 'Confirm all three dimensions are in centimeters. A dimension of 15 cm or more is implausible: entering millimeters for one dimension inflates ABC/2 tenfold.' }
    : result;
}
// Clinical thresholds use the unrounded ABC/2 flags, never its display value.
export function protocolVolumeEstimate(volume) {
  return volume ? { value: volume.volume, display: volume.volume.toFixed(1), exceeds15: volume.meetsNonTraumaticIphDualConsultVolume, exceeds30: volume.isLarge, unitWarning: volume.unitWarning } : null;
}
export function daptReperfusionReview(state) {
  const recordedTreatment = state.actions.administered || state.actions.administrationTime || state.actions.punctureTime || state.actions.reperfusionTime;
  const decisionsReviewed = state.note.diagnosisCategory === 'tia' || (state.decisions.ivt === 'Not recommended' && state.decisions.evt === 'Not recommended');
  return { excluded: state.dapt.reperfusionExcluded === true && !recordedTreatment && decisionsReviewed, recordedTreatment: Boolean(recordedTreatment) };
}
// POINT excludes a clear anticipated indication for anticoagulation. Prior
// exposure alone is not that indication; reconcile its current status explicitly.
const anticoagulantExposureFlags = ['recentDOAC', 'recentHeparin', 'warfarinElevatedINR'];
export function daptAnticoagulationReview(state) {
  const n = state.note, review = state.dapt.anticoagulationReview;
  const plan = state.details?.antithromboticPlanType;
  if (review === 'ongoing' || ['Anticoagulant', 'Combination under specialist review'].includes(plan)) return { excluded: false, reason: 'Ongoing anticoagulation or an anticoagulant plan/indication requires individualized review.' };
  // The DAPT source trials excluded AF and other cardioembolic sources. AF is an anticoagulation
  // indication; other cardioembolic sources (endocarditis, PFO) need source-specific therapy.
  if (state.details?.afDetected === 'yes') return { excluded: false, afTiming: true, reason: 'AF is documented in Etiology: an anticoagulation indication that the DAPT source trials excluded. See anticoagulation timing.' };
  if (state.details?.toastClassification === 'Cardioembolism') return { excluded: false, reason: 'A cardioembolic mechanism is documented in Etiology; the DAPT source trials excluded it. Choose antithrombotic therapy by the specific source.' };
  if (state.note?.diagnosisCategory === 'tia' && state.details?.tiaCardioembolic === 'yes') return { excluded: false, reason: 'A suspected cardioembolic source is recorded in the TIA review; the DAPT source trials excluded cardioembolic mechanisms. Reconcile it with "Noncardioembolic mechanism confirmed" and choose therapy by the specific source.' };
  if (review === 'prophylaxis') return { excluded: false, reason: 'Prophylactic anticoagulation needs separate review of agent, dose and applicable source before selecting combined treatment.' };
  if (!['none', 'stopped'].includes(review)) return { excluded: undefined, reason: 'Review current anticoagulation and any continuing indication before interpreting a DAPT source screen.' };
  if (!['none', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban', 'warfarin', 'heparin', 'lmwh'].includes(n.lastDOACType)) return { excluded: undefined, reason: 'Anticoagulant exposure remains unassessed; reconcile it with the current anticoagulation review.' };
  if (review === 'none' && (n.lastDOACType !== 'none' || documentedIvtContext(n, true).medicationReconciliation || anticoagulantExposureFlags.some(key => n.tnkContraindicationChecklist?.[key] === true))) return { excluded: false, reason: 'Exposure, medication or checklist entries conflict with no anticoagulant use. Reconcile actual use and indication; text cannot establish drug activity.' };
  if (review === 'stopped' && n.lastDOACType === 'none') return { excluded: false, reason: 'Document the prior anticoagulant exposure or reconcile the stopped-exposure selection with no exposure.' };
  return { excluded: true, reason: review === 'stopped' ? 'Prior exposure reviewed as stopped with no ongoing indication; this does not establish drug clearance.' : 'No ongoing anticoagulant use or indication reviewed; confirm remaining source criteria.' };
}
const anticoagulationSources = state => [state.note.lastDOACType, state.note.lastDOACDose, state.note.anticoagulantDoseIntent, state.note.medications, state.details?.antithromboticPlanType, state.details?.antithromboticPlan, state.details?.afDetected, ...anticoagulantExposureFlags.map(key => state.note.tnkContraindicationChecklist?.[key])];

export function encounterTiaReadiness(state) {
  if (state.context !== 'acute' || state.note?.diagnosisCategory !== 'tia') return null;
  const details = state.details || {};
  // A DWI "No" is established only by a completed MRI; otherwise it stays unreviewed (unknown is not negative).
  const assessment = Object.fromEntries(TIA_RISK_FIELDS.map(([key, name]) => [name,
    details[key] === 'yes' ? true : details[key] === 'no' && (key !== 'tiaDwiPositive' || details.tiaMri === 'Completed') ? false : undefined]));
  const missing = TIA_RISK_FIELDS.filter(([, name]) => typeof assessment[name] !== 'boolean').map(([key, , label]) => details[key] === 'no' ? `${label} (No recorded without a completed MRI)` : key === 'tiaCardioembolic' && details.afDetected === 'yes' ? `${label} (atrial fibrillation is documented)` : label);
  const concerns = TIA_RISK_FIELDS.filter(([, name]) => assessment[name] === true).map(([, , label]) => label);
  const gaps = [
    // AHA 2023 TIA ED statement: vessel imaging and ECG are warranted for every TIA (-44, -26); MRI is preferred,
    // ideally within 24 h, with admission, transfer or timely outpatient MRI when unavailable acutely (-12, -15).
    ...[['tiaMri', 'MRI / DWI'], ['tiaVascularImaging', 'Head / neck vascular imaging'], ['tiaCardiacWorkup', 'ECG / rhythm workup']]
      .filter(([key]) => details[key] !== 'Completed')
      .map(([key, label]) => details[key] === 'Not indicated'
        ? `${label}: recorded as not indicated; the AHA 2023 TIA statement ${key === 'tiaMri' ? 'prefers MRI, ideally within 24 h of symptom onset (if unavailable acutely: admission, transfer or a timely outpatient MRI)' : 'considers it warranted for every TIA'}. Document the reason.`
        : `${label}: completion or a clinician-reviewed alternative remains to be documented.`),
    ...[['tiaWorkupComplete', 'Same-day workup'], ['tiaFollowupAccess', 'Rapid follow-up (ideally ≤48 h)']]
      .filter(([key]) => details[key] !== 'yes')
      .map(([key, label]) => `${label}: ${details[key] === 'no' ? 'not confirmed' : 'confirmation not documented'}.`)
  ];
  return { ...reviewedTiaDisposition({ ...assessment, assessmentReviewed: missing.length === 0 }),
    reviewed: missing.length === 0, reviewedCount: TIA_RISK_FIELDS.length - missing.length, missing, concerns, gaps };
}
// `encounter` is set by ivt-hold.js alone: the case bar and the next-entry cue read the safety review with the drug names and
// sentences of the Encounter. The Protocols tab calls this without it.
export function protocolEncounter(state, nowMs = Date.now(), encounter = false) {
  const n = state.note, compatible = state.context === 'acute' && n.diagnosisCategory === 'ischemic';
  const hours = compatible ? encounterTiming(n, nowMs).hours ?? '' : '';
  const nihss = compatible ? encounterNihss(state).total ?? '' : '';
  const [bpSystolic = '', bpDiastolic = ''] = n.presentingBP.split('/').map(value => numericInput(value, { min: 0 }) === null ? '' : value.trim());
  const shared = { age: n.age, nihss, preMRS: n.premorbidMRS };
  // An affirmative IVT card requires an explicit "none documented" anticoagulant
  // exposure. A DOAC, heparin, warfarin, unreconciled or unassessed exposure is a
  // safety hold even when the Encounter screen labels it pending rather than review.
  const treatment = compatible ? evaluateVideoTreatment({ note: { ...n, nihss }, clock: hours === '' ? null : { total: hours, label: 'LKW' }, aspects: state.aspects, pcAspects: state.pcAspects, now: new Date(nowMs), encounter }).tnk : null;
  const exposure = compatible ? assessAnticoagulantExposure(n, new Date(nowMs), encounter) : null;
  const safetyReasons = [
    ...(treatment?.reviewRequired === true ? [treatment.reason] : []),
    ...(exposure && exposure.status !== 'none' ? [n.lastDOACType ? `Anticoagulant exposure — ${exposure.reason}.` : 'Anticoagulant exposure not yet assessed in Encounter.'] : [])
  ];
  const safetyReviewRequired = compatible && safetyReasons.length > 0;
  // Unassessed exposure is a gap to fill (caution); recorded concerns are critical.
  const safetyReviewSeverity = treatment?.reviewRequired === true || exposure?.status === 'block' || exposure?.status === 'review' ? 'critical' : 'caution';
  const vessels = Array.isArray(n.vesselOcclusion) ? n.vesselOcclusion : [];
  const evtBranch = vessels.includes('Basilar') || vessels.includes('Vertebral') ? 'basilar' : !vessels.some(v => ['ICA', 'M1'].includes(v)) && vessels.some(v => ['M2', 'M3 / distal', 'ACA', 'PCA'].includes(v)) ? 'm2-distal' : 'anterior';
  // Encounter MRI/perfusion entries pre-fill the protocol IVT card (read-only there).
  const workflow = n.wakeUpStrokeWorkflow || {};
  const discovery = encounterClockTimestamp(n, 'discovery');
  const recognitionHours = validTimestamp(discovery, nowMs) ? (nowMs - new Date(discovery).getTime()) / 3600000 : null;
  const imaging = {};
  // The WAKE-UP MRI rule (recognition within 4.5 h) is pre-filled only where it is the MRI route:
  // unknown onset, or a known LKW of 9 h or more, with a recorded discovery time. A known 4.5-9 h
  // interval accepts MRI mismatch on the LKW clock, so the card's checkbox stays editable there.
  const wakeUpContext = recognitionHours !== null && (n.lkwUnknown === true || (hours !== '' && Number(hours) >= 9));
  if (compatible && workflow.mriAvailable === true && wakeUpContext) imaging.mriDwiFlairMismatch = workflow.dwi?.positiveForLesion === true && workflow.flair?.noMarkedHyperintensity === true && workflow.dwiLesionUnderOneThirdMCA === true && recognitionHours <= 4.5;
  const wakeUpRecognition = imaging.mriDwiFlairMismatch === true && n.lkwUnknown !== true;
  const core = numericInput(n.coreVolume, { min: 0 }), total = numericInput(n.penumbraVolume, { min: 0 });
  if (compatible && core !== null && total !== null && total >= core) Object.assign(imaging, { ctpCoreMl: core, ...(core > 0 ? { ctpRatio: Math.round(total / core * 100) / 100 } : {}), ctpMismatchVolMl: Math.round((total - core) * 10) / 10 });
  const lvoOnCta = vessels.some(v => ['ICA', 'M1', 'M2'].includes(v)) ? true : vessels.length === 1 && vessels[0] === 'None' ? false : null;
  // Fixed source values define review validity; wall-clock advancement does not
  // reset local attestations, but elapsed time is recalculated on every render.
  const sourceKey = JSON.stringify([state.context, n, nihssSourceInput(state), state.aspects, state.pcAspects, state.evtMassEffect]);
  return {
    sourceKey, compatible, evtBranch, safetyReviewRequired, safetyReviewReason: safetyReviewRequired ? safetyReasons.join(' ') : '', safetyReviewSeverity: safetyReviewRequired ? safetyReviewSeverity : '', drug: state.drug || '',
    ivt: { ...imaging, age: n.age, weight: n.weight, glucose: n.glucose, hoursFromLKW: hours, wakeUpOrUnknownOnset: n.lkwUnknown, wakeUpRecognition, preMRS: n.premorbidMRS, bpSystolic, bpDiastolic, ichOnCT: compatible && ['present', 'absent'].includes(n.ctHemorrhageStatus) ? n.ctHemorrhageStatus === 'present' : null, disablingDeficit: compatible && typeof n.disablingDeficit === 'boolean' ? n.disablingDeficit : null, ...(compatible && lvoOnCta !== null ? { lvoOnCta } : {}) },
    anterior: { ...shared, aspectsScore: compatible ? state.aspects : '', timeFromLKWh: hours, coreVolume: compatible ? n.coreVolume : '', massEffect: compatible && typeof state.evtMassEffect === 'boolean' ? state.evtMassEffect : null },
    m2: { ...shared, aspectsScore: compatible ? state.aspects : '', hoursFromLKWh: hours },
    basilar: { ...shared, pcAspects: compatible ? state.pcAspects : '', hoursFromLKWh: hours }
  };
}
export function deviceTimeZoneText(nowMs = Date.now()) {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const abbreviation = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(new Date(nowMs)).find(part => part.type === 'timeZoneName')?.value;
    return `local to the documenting device (${[...new Set([zone, abbreviation])].filter(Boolean).join(', ')})`;
  } catch { return 'local to the documenting device'; }
}
// Encounter field each applied worksheet score is written to (the `applications` map of supplementary-calculators.js).
const REVIEWED_SCORE_IDS = { aspects: 'aspects-regions', pcAspects: 'pc-aspects-regions', abcd2: 'abcd2' };
const reviewedScoreValue = (state, key) => key === 'abcd2' ? state.dapt?.abcd2 : state[key];
const withReviewedScore = (state, key, value) => key === 'abcd2' ? { ...state, dapt: { ...state.dapt, abcd2: value } } : { ...state, [key]: value };
// An Encounter edit withdraws a worksheet attestation (reconcileSupplementaryAppliedScores), and that also deleted the
// number the attestation was applied from — silently, and while the worksheet went on reporting the same score. But
// withdrawing an attestation is not the same as deleting a reviewed entry: the Encounter draws exactly that line for
// the IVT safety review below, and the identical number typed by hand into the same field has always survived, so the
// score's behaviour turned on provenance the clinician cannot see. The reviewed number therefore stays in its field,
// with the worksheet attestation withdrawn (it must be given again before the score can be applied anew), whenever the
// worksheet still produces that same score from the current inputs — an age corrected within one ABCD² band, say.
// It still goes when the score no longer applies (the context or the working diagnosis changed) and when the head CT
// read it was taken from changed: the two ASPECTS worksheets score that CT, so their regions may now be stale
// (WORKSHEET_IMAGING in supplementary-calculators.js, review 2026-12-26).
function keepReviewedScores(state, proposed, reconciled) {
  if (state.context !== proposed.context || state.note.diagnosisCategory !== proposed.note.diagnosisCategory
    || state.note.ctResults !== proposed.note.ctResults) return reconciled;
  let output = reconciled;
  for (const [key, id] of Object.entries(REVIEWED_SCORE_IDS)) {
    const applied = proposed.supplementary?.applied?.[id], kept = reviewedScoreValue(proposed, key);
    if (!applied || !hasValue(kept) || hasValue(reviewedScoreValue(reconciled, key))) continue;
    if (supplementaryResult(reconciled, id)?.score === applied.value) output = withReviewedScore(output, key, kept);
  }
  return output;
}
export function updateEncounter(state, updater) {
  const proposed = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
  const next = keepReviewedScores(state, proposed, reconcileSupplementaryAppliedScores(state, proposed));
  const contextChanged = next.context !== state.context || next.note.diagnosisCategory !== state.note.diagnosisCategory;
  const nihssChanged = JSON.stringify(nihssSourceInput(next)) !== JSON.stringify(nihssSourceInput(state));
  // A post-treatment re-examination does not reopen the pre-treatment safety review.
  let note = nihssChanged && !(next.actions?.administered && next.actions?.administrationTime) ? { ...next.note, ivtContraindicationsReviewed: false } : next.note;
  // An attestation the examination cleared is not the same as one never given, so Encounter says so beside the checkbox.
  // Recorded top-level, like nihssBulkZero, so Protocols inputs are unchanged; and only while it holds, so an encounter
  // with nothing else entered stays empty (encounter-persistence.js). A new attestation ends it.
  const safetyReviewStale = !note.ivtContraindicationsReviewed
    && (nihssChanged && state.note.ivtContraindicationsReviewed === true || next.safetyReviewStale === true) || undefined;
  for (const prefix of ['lkw', 'discovery', 'ct', 'cta']) {
    const key = `${prefix}Clock`, clock = note[key];
    const edited = note[`${prefix}Date`] !== state.note[`${prefix}Date`] || note[`${prefix}Time`] !== state.note[`${prefix}Time`];
    if (clock && (clock.value !== `${note[`${prefix}Date`]}T${note[`${prefix}Time`]}` || edited && clock === state.note[key])) note = { ...note, [key]: null };
  }
  // LMWH and UFH share the dose-intent field; a different agent starts with no recorded intent,
  // so a UFH 'prophylactic' entry can never carry over to relax the LMWH hold.
  if (note.lastDOACType !== state.note.lastDOACType && note.anticoagulantDoseIntent) note = { ...note, anticoagulantDoseIntent: '' };
  const anticoagulationChanged = contextChanged || JSON.stringify(anticoagulationSources(next)) !== JSON.stringify(anticoagulationSources(state));
  const dapt = { ...next.dapt, ...(contextChanged || nihssChanged ? { reperfusionExcluded: undefined } : {}), ...(anticoagulationChanged ? { anticoagulationReview: undefined } : {}) };
  return { ...next, note, dapt, safetyReviewStale, revision: state.revision + 1, draft: state.draft ? { ...state.draft, stale: true } : null };
}
// The Pulsara / Epic note goes with an acute consultation and the Follow-up note with a follow-up, so one choice sets
// both; a format picked for another purpose stays.
export const setEncounterContext = (state, context) => ({ ...state, context,
  documentFormat: !['consultation', 'follow-up'].includes(state.documentFormat) ? state.documentFormat : context === 'acute' ? 'consultation' : 'follow-up' });
// A manually reviewed score has its own provenance, even when its value is
// numerically identical to a previously applied worksheet result.
export function setEncounterReviewedScore(state, key, value) {
  const id = REVIEWED_SCORE_IDS[key];
  if (!id) return state;
  const applied = { ...state.supplementary?.applied };
  delete applied[id];
  return { ...withReviewedScore(state, key, value), supplementary: { ...state.supplementary, applied } };
}
// NIHSS rules: an item scored UN (amputation/joint fusion for limb items,
// intubation/physical barrier for dysarthria) is documented but not scored. With
// all 15 items documented, the total sums the scored items and reports the UN
// count; an item that is simply not assessed still withholds the total.
export function nihssAssessment(responses) {
  const entered = NIHSS_ITEMS.filter(item => item.options.includes(responses[item.id]));
  const complete = entered.length === NIHSS_ITEMS.length;
  const untestable = entered.filter(item => responses[item.id].includes('(UN)')).length;
  const valid = Object.fromEntries(entered.map(item => [item.id, responses[item.id]]));
  return { complete, count: entered.length, untestable, partial: calculateNIHSS(valid), total: complete ? calculateNIHSS(valid) : null };
}
export const nihssUntestableNote = count => count > 0 ? `${count} item${count === 1 ? '' : 's'} untestable (UN)` : '';
// "Set unentered items to 0" records which items it filled (top-level nihssBulkZero, never
// inside note or nihss, so Protocols inputs are unchanged). An item keeps that provenance
// while it still holds its 0 option and until it is scored individually.
export const nihssUnenteredItems = (nihss = {}) => NIHSS_ITEMS.filter(item => !item.options.includes(nihss[item.id]));
export const nihssBulkZeroItems = state => state.nihssSource === 'reported' ? [] : NIHSS_ITEMS.filter(item => (state.nihssBulkZero || []).includes(item.id) && /\(0\)$/.test(String(state.nihss?.[item.id] || '')));
export const nihssBulkZeroNote = items => !items.length ? ''
  : items.length === NIHSS_ITEMS.length ? `all ${items.length} items set to 0 by bulk entry, not individually scored`
  : `${items.length} item${items.length === 1 ? '' : 's'} set to 0 by bulk entry, not individually scored (${items.map(item => item.name.split('.')[0]).join(', ')})`;
export function nihssWithBulkZero(state) {
  const fill = nihssUnenteredItems(state.nihss);
  return { ...state, nihss: { ...state.nihss, ...Object.fromEntries(fill.map(item => [item.id, item.options.find(option => option.endsWith('(0)'))])) },
    nihssBulkZero: [...new Set([...(state.nihssBulkZero || []), ...fill.map(item => item.id)])] };
}
// An individually entered (or cleared) item is no longer a bulk entry.
export const setNihssItem = (state, id, value) => ({ ...state, nihss: { ...state.nihss, [id]: value }, nihssBulkZero: (state.nihssBulkZero || []).filter(entry => entry !== id) });
// Keep the itemized examination and a reported total separately. Only the
// selected source can supply a current score; an invalid report never falls back.
function nihssSourceInput(state) {
  return state.nihssSource === 'reported' ? ['reported', state.reportedNihss] : ['itemized', state.nihss];
}
export function encounterNihss(state) {
  if (state.nihssSource !== 'reported') return { ...nihssAssessment(state.nihss), source: 'itemized' };
  const total = numericInput(state.reportedNihss, { min: 0, max: 42, integer: true });
  return { source: 'reported', complete: total !== null, total, count: null, untestable: 0, partial: null };
}
// Existing countdown validates calendar, DST gaps, finite values and future times.
export function validTimestamp(value, nowMs = Date.now()) {
  return computeLKWCountdown(value, nowMs) ? new Date(value) : null;
}
export function encounterTiming(note, nowMs = Date.now()) {
  const lkw = encounterClockTimestamp(note, 'lkw');
  const discovery = encounterClockTimestamp(note, 'discovery');
  const timestamp = note.lkwUnknown ? discovery : lkw;
  const clock = computeLKWCountdown(timestamp, nowMs);
  return { timestamp, clock, label: note.lkwUnknown ? 'Discovery' : 'LKW', invalid: Boolean(timestamp && !clock), hours: !note.lkwUnknown && clock ? (nowMs - new Date(timestamp).getTime()) / 3600000 : null };
}
// Why a recorded treatment needs reconciling: the encounter is no longer acute ischemic stroke ('' otherwise).
export const treatmentContext = state => state.context === 'acute' && state.note.diagnosisCategory === 'ischemic' || !treatmentRecorded(state) ? ''
  : `${state.context === 'acute' ? `working diagnosis ${DIAGNOSES[state.note.diagnosisCategory] || 'not documented'}` : 'follow-up / review context'}, not acute ischemic stroke`;
// Incompatible state is retained for reconciliation, but never projected into outputs.
export function activeNote(state) {
  const note = { ...state.note, nihss: encounterNihss(state).total ?? '' };
  if (note.diagnosisCategory !== 'ischemic' || state.context !== 'acute') {
    note.wakeUpStrokeWorkflow = {};
    note.vesselOcclusion = [];
    note.ivtContraindicationsReviewed = false;
  }
  return note;
}
export function outputWarnings(state) {
  const noteFields = ['age', 'weight', 'sex', 'creatinine', 'heightCm', 'premorbidMRS', 'presentingBP', 'glucose', 'inr', 'ptt', 'medications', 'chiefComplaint', 'symptoms', 'pmh', 'heartRate', 'spO2', 'temperature', 'plateletCount', 'pt', 'ctTime', 'ctResults', 'ctaResults', 'ekgResults', 'nihssDetails', 'clinicianName', 'ctpResults'];
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const timePattern = /^\d{2}:\d{2}(?::\d{2})?$/;
  const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})?$/;
  // Structured clinical dates are allowed; malformed date fields and all
  // narrative fields still pass through the identifier scan.
  const malformedDates = [
    ...['lkwDate', 'discoveryDate', 'ctDate', 'ctaDate'].map(key => [state.note[key], datePattern]),
    ...['lkwTime', 'discoveryTime', 'ctaTime'].map(key => [state.note[key], timePattern]),
    [state.note.lastDOACDose, timestampPattern],
    ...['lkwClock', 'discoveryClock', 'ctClock', 'ctaClock'].flatMap(key => [[state.note[key]?.value, timestampPattern], [state.note[key]?.instant, timestampPattern]])
  ].filter(([value, pattern]) => typeof value === 'string' && !pattern.test(value)).map(([value]) => value);
  const actionTimes = ['administrationTime', 'punctureTime', 'reperfusionTime', 'consentTime', 'evtConsentTime'];
  const actionTexts = Object.entries(state.actions).filter(([key, value]) => typeof value === 'string' && !(actionTimes.includes(key) && timestampPattern.test(value))).map(([, value]) => value);
  const texts = [state.rationale, state.assessment, state.gcs.notTestableReason, ...noteFields.map(key => state.note[key]), state.note.lastDOACType, ...malformedDates, ...actionTexts];
  return [...new Set([...texts.flatMap(getPublicDemoPhiWarnings), ...encounterDetailWarnings(state, getPublicDemoPhiWarnings), ...Object.values(state.timeline || {}).filter(value => value && !timestampPattern.test(value)).flatMap(getPublicDemoPhiWarnings)])];
}
// A delayed clipboard result must never attest or select a newer draft.
export async function copySummary(stateRef, text, writeText) {
  const state = stateRef.current, draft = state.draft;
  if (!draft || draft.stale || draft.text !== text || outputWarnings(state).length) return 'blocked';
  const current = () => stateRef.current.draft === draft && stateRef.current.revision === state.revision && !draft.stale;
  try { await writeText(text); return current() ? 'copied' : 'superseded'; }
  catch { return current() ? 'denied' : 'superseded'; }
}
// Documentation is generated only from the current canonical sources. The
// templates format recorded facts and clinician text; they never attest care.
// A value is documented when something readable was entered. A structure is not a value this app can document: a
// stored copy that holds one where a field belongs (encounter-persistence.js discards those it is given the chance to
// check) would otherwise be coerced by String() and reach the chart note as "Medications: [object Object]", which the
// next clinician reads as a field reviewed and empty rather than as a field the app could not read. The numeric fields
// already refuse one (documentedMeasurement); here it reads as nothing documented, which is what it is.
const hasValue = value => value !== '' && value !== null && value !== undefined && typeof value !== 'object' && String(value).trim() !== '';
// The free-text pre-IVT BP reader now lives with the BP cues that use it (clinical/bp-cues.js).
export { parsePreIvtBp };
// The recorded IV thrombolytic administration (checkbox, agent and a valid past timestamp), as the case bar, the
// Encounter open items and the note all read it.
const recordedAdministration = (state, nowMs) => Boolean(state.actions?.administered && state.drug && validTimestamp(state.actions.administrationTime, nowMs));
// The BP cues the case bar shows beside the entered reading, for the note to carry: one rule for both surfaces, so a
// cue the clinician saw on screen is a cue the receiving or ICU team reads. The rules, their sources and their
// precedence live in clinical/bp-cues.js; this supplies the encounter readings they need. Maintaining BP below 180/105
// for the first 24 h after IVT is AHA/ASA 2026 COR 1.
export const bpCueReview = (state, nowMs = Date.now()) => reviewBpCues(state, nowMs, {
  timing: encounterTiming(state.note || {}, nowMs),
  nihss: encounterNihss(state).total,
  volume: encounterVolume(state.volume || {})
});
// The upper phase limit alone ('' while the acute-ICH target above 140 systolic applies, and for a reading at goal or
// one that cannot be read as a pair). Pinned to the case bar over a grid by tests/note-cautions-2026-12-26d.test.jsx;
// the note prints the whole cue (bpCueReview), low side included.
export const bpPhaseLimitReview = (state, nowMs = Date.now()) => bpCueReview(state, nowMs).phase;
// Whether an imaging-selected pathway is recorded for a thrombolysis given at `at`: a DWI-FLAIR mismatch, or a
// perfusion mismatch inside the ischemic-core limit the perfusion screen itself reads (EXTEND, core <70 mL) — a ratio
// and a mismatch volume over a large core are not an imaging selection. One home for the check the note
// (ivtImagingSelectionGap) and the Encounter's open items (Encounter.jsx ivtOpenItems) both make; read at the recorded
// administration, so an exam that has changed since does not alter the conclusion. False with no usable `at`.
export function ivtImagingSelectionRecorded(note = {}, at) {
  const { dwi, flair } = note.wakeUpStrokeWorkflow || {};
  if (dwi?.positiveForLesion === true && flair?.noMarkedHyperintensity === true) return true;
  if (!at) return false;
  const screen = evaluateWakeUpScreen(note, at);
  return Boolean(screen.perfusionCoreOk && screen.perfusionRatioOk && screen.perfusionMismatchVolOk);
}
// Past 4.5 h from a known LKW, or with the LKW unknown, IV thrombolysis needs imaging selection: a recorded DWI-FLAIR
// mismatch, or a perfusion mismatch inside the ischemic-core limit the perfusion screen itself reads (EXTEND, core
// <70 mL). The same check the Encounter lists among the administration's open items (Encounter.jsx ivtOpenItems);
// '' when it does not apply or a mismatch is recorded. Evaluated at the recorded administration, so a later note does
// not change the conclusion.
export function ivtImagingSelectionGap(state, nowMs = Date.now()) {
  // state.note, not activeNote: this returns '' outside acute ischemic stroke, where the two differ, and nothing read
  // here (the DWI/FLAIR answers and the perfusion volumes) depends on the projected NIHSS activeNote fills in.
  const n = state.note || {};
  if (!(state.context === 'acute' && n.diagnosisCategory === 'ischemic')) return '';
  const administration = recordedAdministration(state, nowMs) ? validTimestamp(state.actions.administrationTime, nowMs) : null;
  if (!administration) return '';
  const lkwAt = n.lkwUnknown ? null : validTimestamp(encounterClockTimestamp(n, 'lkw'), nowMs);
  const elapsedMs = lkwAt ? administration.getTime() - lkwAt.getTime() : null;
  if (!(n.lkwUnknown || elapsedMs > 4.5 * 3600000)) return '';
  if (ivtImagingSelectionRecorded(n, administration)) return '';
  return `given ${n.lkwUnknown ? 'with LKW unknown' : `${(elapsedMs / 3600000).toFixed(1)} h after LKW`} and no MRI or perfusion mismatch recorded`;
}
const documented = (value, fallback = 'not documented') => hasValue(value) ? String(value).trim() : fallback;
const timestampReview = value => timestampCandidates(value).length > 1 ? 'ambiguous local time; choose the recorded clock occurrence before interpretation' : 'invalid or future; correct before interpretation';
// A recorded event time as local wall time, or its written value with the reason it needs correction.
const recordedTime = (value, nowMs) => validTimestamp(value, nowMs) ? formatRecordedInstant(value, nowMs) : `${enteredTime(value, nowMs)} (${timestampReview(value)})`;
function documentedDateTime(date, time, nowMs, recordedTimestamp) {
  if (!hasValue(date) && !hasValue(time)) return 'not documented';
  if (!hasValue(date) || !hasValue(time)) return documentedPartialDateTime(date, time);
  const local = `${date}T${time}`, timestamp = recordedTimestamp === undefined ? local : recordedTimestamp;
  // A UTC offset is added for a repeated local hour or a daylight-saving change before the note (formatRecordedInstant).
  const shown = timestamp ? formatRecordedInstant(timestamp, nowMs) || '' : '', offset = / \(UTC[^)]*\)$/.exec(shown)?.[0] || '';
  const instant = timestamp !== local && !timestamp ? ' (recorded instant unavailable)' : offset;
  // A clock instant stamped before a device time-zone change reads as a different wall time here.
  const moved = timestamp !== local && validTimestamp(timestamp, nowMs) && !shown.startsWith(`${date} ${time}`) ? ` [recorded instant is ${shown} on this device; review]` : '';
  return `${date} ${time}${moved || `${instant}${validTimestamp(timestamp, nowMs) ? '' : ` (${timestampReview(timestamp)})`}`}`;
}
// One rendering for a study or event time entered without its date (and for a date entered without its time), wherever
// it appears: the entry, then the missing half named in prose, then one correction prompt. The head CT, the CTA, the
// last known well and the symptom discovery now read alike — the identical omission was described two ways, and the
// gentler wording sat on the head CT, the study behind door-to-CT, CT-to-IVT and the pre-IVT ordering check. A
// bracketed "[date not documented]" also read as an unfilled template slot rather than as a statement.
function documentedPartialDateTime(date, time) {
  const dateText = documented(date, ''), timeText = documented(time, '');
  // A lone entry that is not a clock time is named as malformed rather than as half-entered.
  if (timeText && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(timeText)) return `${timeText} (invalid time; correct before interpretation)`;
  return `${dateText || timeText}; ${dateText ? 'time' : 'date'} not documented (incomplete date/time; correct before interpretation)`;
}
// A plain decimal prints as entered (INR 1.0 keeps its written precision); any other accepted form
// (1e3, +5, 0120) prints as the parsed number, so BP and measurements read alike.
const enteredNumber = (raw, number) => /^(0|[1-9]\d*)(\.\d+)?$/.test(raw) ? raw : String(number);
// Note-only BP text: the stored presentingBP ("SBP/DBP") is never rewritten. '' when nothing is
// entered; an incomplete, malformed or reversed pair is flagged instead of printed raw.
export function documentedBp(value, unit = '') {
  const raw = String(value ?? '').trim();
  if (!raw || /^\/?$/.test(raw.replace(/\s/g, ''))) return '';
  const parts = raw.split('/').map(part => part.trim());
  if (parts.length === 2 && (!parts[0] || !parts[1])) return `[BP incomplete: systolic ${parts[0] || 'not documented'}, diastolic ${parts[1] || 'not documented'}; correct before interpretation]`;
  const sbp = parts.length === 2 ? numericInput(parts[0], { min: 1, max: 400 }) : null, dbp = parts.length === 2 ? numericInput(parts[1], { min: 1, max: 300 }) : null;
  if (sbp === null || dbp === null) return `[BP ${raw} invalid; correct before interpretation]`;
  return `${enteredNumber(parts[0], sbp)}/${enteredNumber(parts[1], dbp)}${unit}${sbp <= dbp ? ' [systolic not above diastolic; check order]' : ''}`;
}
// Note-only measurement text: '' when not entered; a non-numeric or out-of-range entry is flagged.
const MEASUREMENT_RANGES = { glucose: [Number.MIN_VALUE, 2000], heartRate: [Number.MIN_VALUE, 300], spO2: [Number.MIN_VALUE, 100], temperature: [Number.MIN_VALUE, 115], inr: [Number.MIN_VALUE, 20], ptt: [Number.MIN_VALUE, 300], pt: [Number.MIN_VALUE, 300], creatinine: [Number.MIN_VALUE, 30] };
export function documentedMeasurement(key, value, unit = '') {
  if (!hasValue(value)) return '';
  const raw = String(value).trim(), [min, max] = MEASUREMENT_RANGES[key] || [-Infinity, Infinity];
  const number = numericInput(raw, { min, max });
  if (number === null) return `[${raw} invalid; correct before interpretation]`;
  // The field is labelled °F; a value below 80 °F reads as a Celsius entry.
  if (key === 'temperature' && number < 80) return `[${raw} °F implausible; check unit]`;
  // The unit caution the creatinine-clearance panel shows beside the entry (calculators.js: above 20 mg/dL asks for
  // unit confirmation rather than rejecting the value, 1 mg/dL = 88.4 µmol/L). The panel sits inside a collapsed
  // disclosure, so the note is the only other place the caution can reach a reader; creatinine drives DOAC dose
  // review and contrast decisions downstream.
  if (key === 'creatinine' && number > 20) return `${enteredNumber(raw, number)}${unit} [above 20 mg/dL; confirm the unit — if the laboratory reports µmol/L, divide by 88.4 and re-enter]`;
  return `${enteredNumber(raw, number)}${unit}`;
}
// One terminal-punctuation test for the whole note: entered text that already ends a sentence or a clause takes no
// second separator from the template. Shared by `joined` and `clause` in the consultation block, by the attribution
// line below, and by `end` in documentation-output.js, so no line reads "text;;", "text:;" or "text..".
const TERMINAL_PUNCTUATION = /[.;:,!?]$|[\u2014/-]\s*$/;
const unfilledPromptPattern = /:[ \t]*\[ \][ \t]*$/gm;
// Inserted documentation prompts leave "Label: [ ]" blanks; an unfilled blank is never copied as documentation.
export const unfilledPromptCount = state => ['discussionDetails', 'monitoring', 'handoff'].reduce((count, key) => count + (String(state.actions?.[key] || '').match(unfilledPromptPattern) || []).length, 0);
const markUnfilledPrompts = text => hasValue(text) ? String(text).replace(unfilledPromptPattern, ': [blank; not documented]') : text;
export function buildSummary(state, nowMs = Date.now()) {
  const text = buildConsultationSummary(state, nowMs);
  // In the telephone paragraph an entry's own "?" or "!" ends its sentence, so the template's period after it goes.
  const consultation = state.consultationType === 'phone' && state.documentFormat !== 'handoff' ? text.replace(/([?!])\.(?=\s|$)/g, '$1') : text;
  // A recorded administration carries the pre-IVT BP on its own line; do not repeat it in the details.
  const administrationLine = state.actions?.administered && state.drug && validTimestamp(state.actions.administrationTime, nowMs);
  // The 24 h schedule belongs to the acute encounter; a follow-up note carries it only while checks are still due.
  const checksDue = administrationLine && (state.context === 'acute' || nowMs - administrationLine.getTime() <= 24 * 3600000);
  return formatDocumentation(state, consultation, formatEncounterDetails(state, nowMs, { omit: administrationLine ? ['preIvtBP', 'preIvtBPTime'] : [] }), formatTimeline(state, nowMs), checksDue ? neurocheckScheduleLine(state.actions.administrationTime, nowMs) : '', documentAttribution(state));
}
// The post-thrombolysis neuro-check schedule (q15 min for 2 h, q30 min for 6 h, hourly to 24 h) as clock times,
// for the receiving team. Uses the recorded administration time; the schedule is not a monitoring order.
// Each time is formatted from its exact instant against the note-generation time, so a repeated daylight-saving
// hour or an offset change after administration carries its UTC offset, as the other exported times do.
export function neurocheckScheduleLine(administrationTime, nowMs = Date.now()) {
  const schedule = computeNeurocheckSchedule(administrationTime);
  if (!schedule) return '';
  const at = ms => formatRecordedInstant(`${new Date(ms).toISOString().slice(0, 16)}Z`, nowMs);
  const start = schedule.start.getTime(), hour = 3600 * 1000;
  return `Post-thrombolysis neuro-check schedule (from recorded administration ${at(start)}): every 15 min to ${at(start + 2 * hour)}, every 30 min to ${at(start + 8 * hour)}, hourly to ${at(schedule.end.getTime())}.`;
}
function buildConsultationSummary(state, nowMs = Date.now()) {
  const n = activeNote(state), exam = encounterNihss(state);
  const acuteIschemic = n.diagnosisCategory === 'ischemic' && state.context === 'acute';
  const diagnosis = DIAGNOSES[n.diagnosisCategory] || 'not documented';
  const sex = n.sex === 'M' ? 'male' : n.sex === 'F' ? 'female' : documented(n.sex, '[sex not documented]');
  const ageValue = numericInput(n.age, { min: 0, max: 120 });
  const demographics = `${hasValue(n.age) && ageValue === null ? `[age ${String(n.age).trim()} invalid; correct before interpretation]` : documented(n.age, '[age not documented]')} year old ${sex}`;
  const weightKg = numericInput(n.weight, { min: Number.MIN_VALUE, max: 350 });
  // Below 30 kg the case bar withholds the dose ("Check weight") and the Encounter raises an implausibility caution
  // (components/CaseBar.jsx doseHold and Encounter.jsx doseCautions, the same limit as the MCP dose contract): most
  // often a decimal slip or a pounds entry. The caution travels with every printing of the weight and with the dose
  // calculated from it, because the note's own administered-dose check measures against this same weight and so
  // reports no discrepancy. There is no upper plausibility band: above 350 kg the entry is already invalid.
  const weightImplausible = weightKg !== null && weightKg < 30 ? ' [below 30 kg; implausible for adult dosing, confirm kilograms and decimal placement]' : '';
  const weightText = weightKg === null ? '' : `${Math.round(weightKg * 10) / 10} kg${weightImplausible}`;
  const weightEntry = hasValue(n.weight) && weightKg === null ? '[weight invalid; correct before interpretation]' : weightText;
  // Platelets entered per µL (>= 2000) are shown in K/µL, as the IVT screen reads them. 1,000–1,999 is the one band that
  // screen refuses to read (marked thrombocytosis in K/µL, or profound thrombocytopenia typed per µL), so no unit is
  // asserted for it: the entry carries the same units marker the safety signals and the IVT screen use
  // (safetyChecklistSignals and ivtLabConcerns in encounter-clinical-review.js), which the same note already prints.
  const platelets = numericInput(n.plateletCount, { min: 0 });
  const plateletText = !hasValue(n.plateletCount) ? '' : platelets === null ? `[${String(n.plateletCount).trim()} invalid; correct before interpretation]`
    : platelets >= 1000 && platelets < 2000 ? `${platelets} [units unconfirmed: K/µL or per µL]`
    : `${platelets >= 2000 ? Number((platelets / 1000).toPrecision(6)) : platelets} K/µL`;
  // PCC reversal is weight-based, so weight is decision-relevant for anticoagulated ICH too.
  const medicationAnticoagulant = documentedIvtContext(n, true).medicationReconciliation;
  const anticoagulatedIch = n.diagnosisCategory === 'ich' && (n.lastDOACType && n.lastDOACType !== 'none' || medicationAnticoagulant);
  // Acute ischemic stroke: an unanswered disabling-deficit question is stated, never omitted.
  const disabling = !acuteIschemic ? '' : `Disabling deficit: ${typeof n.disablingDeficit === 'boolean' ? n.disablingDeficit ? 'yes' : 'no' : 'not assessed'}`;
  // Every BP cue the case bar flags beside this same value (bpCueReview): the upper limit in force at the recorded
  // phase, the acute-ICH target above 140 systolic, or a low-side warning against lowering too far. The reading the
  // clinician saw flagged on screen carries that flag into every note, for the receiving or ICU team.
  const bpCueFlag = bpCueReview(state, nowMs).text, bpAnnotation = bpCueFlag ? ` [${bpCueFlag}]` : '';
  const bpValue = documentedBp(n.presentingBP);
  const bpText = bpValue ? `${bpValue}${bpAnnotation}` : '', glucoseText = documentedMeasurement('glucose', n.glucose);
  const chiefComplaint = documented(n.chiefComplaint);
  // The telephone paragraph sets symptoms and past history inside one sentence: an entry's own closing period, comma or
  // semicolon goes (an abbreviation such as "b.i.d." keeps its period), and "None" reads as a phrase.
  const abbreviation = /(?:^|[^\w.])(?:\w\.){2,}$/;
  const paragraph = state.consultationType === 'phone';
  const clause = text => !paragraph || abbreviation.test(text) ? text : text.replace(/[\s.,;:]+$/, '') || text;
  const symptoms = clause(documented(n.symptoms, '[symptoms not documented]')), history = clause(documented(n.pmh, '[PMH not documented]'));
  const pmh = paragraph && /^none( known)?$/i.test(history) ? `no ${/known/i.test(history) ? 'known ' : ''}past medical history` : history;
  const discovery = documentedDateTime(n.discoveryDate, n.discoveryTime, nowMs, encounterClockTimestamp(n, 'discovery'));
  // Ordering checks compare valid recorded instants only; an invalid or ambiguous LKW is flagged on its own line.
  const lkwMs = n.lkwUnknown ? NaN : validTimestamp(encounterClockTimestamp(n, 'lkw'), nowMs)?.getTime() ?? NaN;
  const discoveryMs = validTimestamp(encounterClockTimestamp(n, 'discovery'), nowMs)?.getTime() ?? NaN;
  // Treatment cannot come before LKW or before the symptoms were discovered (an AM/PM or date slip).
  const precedes = value => validTimestamp(value, nowMs) && (new Date(value) < lkwMs ? 'LKW' : new Date(value) < discoveryMs ? 'symptom discovery' : '');
  // A CT or CTA earlier than that may be an older study or a date slip.
  const studyOrder = key => { const event = precedes(encounterClockTimestamp(n, key)); return event ? ` [precedes ${event}; confirm this study is for the current event]` : ''; };
  // An entered sleep midpoint can open the extended window, so it always prints: here, or with the CTP screen of an unknown onset.
  const midpoint = n.wakeUpStrokeWorkflow.sleepMidpoint, midpointIssue = sleepMidpointIssue(n, new Date(nowMs));
  const midpointText = hasValue(midpoint) && (midpointIssue || !(n.lkwUnknown && n.wakeUpStrokeWorkflow.mriAvailable === false)) ? `; sleep midpoint: ${recordedTime(midpoint, nowMs)}${midpointIssue && ` [${midpointIssue}; review recorded dates/times]`}` : '';
  // A known LKW (e.g., bedtime) keeps an entered discovery time; discovery cannot precede LKW.
  const lkw = n.lkwUnknown
    ? `Last known well: UNKNOWN. Discovery: ${discovery}; discovery does not establish onset${midpointText}`
    : `Last known well (date/time): ${documentedDateTime(n.lkwDate, n.lkwTime, nowMs, encounterClockTimestamp(n, 'lkw'))}${discovery === 'not documented' ? '' : `; symptom discovery: ${discovery}${discoveryMs < lkwMs ? ' [discovery precedes LKW; review recorded dates/times]' : ''}`}${midpointText}`;
  const examText = exam.source === 'reported'
    ? exam.complete ? `${exam.total}/42 (reported total)` : 'reported total missing or invalid; no current score'
    : exam.complete ? `${exam.total}/42 (all items documented${exam.untestable ? `; ${nihssUntestableNote(exam.untestable)}, not scored` : ''}${nihssBulkZeroItems(state).length ? `; ${nihssBulkZeroNote(nihssBulkZeroItems(state))}` : ''})`
    // With no item scored there is no partial sum to report (a "0" would read as an examined NIHSS of 0).
    : `incomplete: ${exam.count}/${NIHSS_ITEMS.length} items${exam.count ? `; partial sum ${exam.partial}` : ' scored'}; no completed score`;
  // Item scores let the receiving team compare a later exam item by item (omitted for an all-zero exam).
  const nihssItems = exam.source !== 'reported' && exam.complete && (exam.total > 0 || exam.untestable) ? NIHSS_ITEMS.map(item => { const match = String(state.nihss?.[item.id] || '').match(/\((\d|UN)\)$/); return match ? `${item.name.split('.')[0]} ${match[1]}` : null; }).filter(Boolean).join(', ') : '';
  const examTextWithItems = nihssItems ? `${examText}; items ${nihssItems}` : examText;
  const examDetails = hasValue(n.nihssDetails) ? ` — ${String(n.nihssDetails).trim()}` : '';
  const extraExam = [];
  if (hasValue(n.premorbidMRS)) extraExam.push(`Pre-mRS: ${n.premorbidMRS}`);
  else if (acuteIschemic) extraExam.push('Pre-mRS: not documented');
  if (['eye', 'verbal', 'motor'].some(key => hasValue(state.gcs[key]))) extraExam.push(gcsDocumentation(state.gcs));
  else if (state.context === 'acute' && n.diagnosisCategory === 'ich') extraExam.push('GCS: not documented');
  // After entered text that ends a sentence or a clause, the template's own "; " drops its ";" (an abbreviation such as
  // "b.i.d." keeps it); entered text itself is never rewritten. A radiology impression closed with a semicolon, a line
  // ending in a colon before a list, or a trailing comma, hyphen, em dash or slash ends the entry as a period does —
  // the same terminal test as `clause` above and `end` in documentation-output.js, so no line reads "text;;" or "text:;".
  const joined = (text, rest) => text + (TERMINAL_PUNCTUATION.test(text) && !abbreviation.test(text) ? rest.slice(1) : rest);
  const examLine = joined(`${examTextWithItems}${examDetails}`, `${disabling ? `; ${disabling}` : ''}${extraExam.length ? `; ${extraExam.join('; ')}` : ''}`);
  const aspects = acuteIschemic ? numericInput(state.aspects, { min: 0, max: 10, integer: true }) : null;
  const pcAspects = acuteIschemic ? numericInput(state.pcAspects, { min: 0, max: 10, integer: true }) : null;
  // An entered but invalid reviewed score is flagged, not silently dropped.
  const scoreText = (label, raw, value) => value !== null ? `; ${label}: ${value}` : acuteIschemic && hasValue(raw) ? `; [${label} ${String(raw).trim()} invalid; correct before interpretation]` : '';
  // A study time in parentheses reads "time not documented", so it is not mistaken for the study itself.
  const studyTime = text => text === 'not documented' ? 'time not documented' : text;
  const administration = state.actions.administered && state.drug && validTimestamp(state.actions.administrationTime, nowMs);
  // The head CT that excludes hemorrhage comes before the lytic. A CT recorded after the administration means one of
  // the two times is wrong, or imaging followed treatment; the note cannot tell which, so it says so where it prints
  // the CT, as the Encounter does beside the administration it flags (Encounter.jsx ivtOpenItems). Acute care only:
  // at follow-up the recorded study may be the post-treatment scan, which belongs after the administration.
  const ctAfterIvt = state.context === 'acute' && administration && validTimestamp(encounterClockTimestamp(n, 'ct'), nowMs) > administration
    ? ' [head CT recorded after the IVT time; confirm the pre-IVT CT time]' : '';
  const ctTimestamp = studyTime(documentedDateTime(n.ctDate, n.ctTime, nowMs, encounterClockTimestamp(n, 'ct'))) + studyOrder('ct') + ctAfterIvt;
  const ctaTimestamp = studyTime(documentedDateTime(n.ctaDate, n.ctaTime, nowMs, encounterClockTimestamp(n, 'cta'))) + studyOrder('cta');
  // Later in the course the hemorrhage may have resolved, so only the acute review can contradict the ICH diagnosis.
  const ctReviewIssue = state.context === 'acute' && n.diagnosisCategory === 'ich' && n.ctHemorrhageStatus === 'absent' ? ' [conflicts with the ICH diagnosis; reconcile]' : '';
  const ct = joined(documented(n.ctResults), `; CT hemorrhage review: ${documented(n.ctHemorrhageStatus)}${ctReviewIssue}${scoreText('ASPECTS', state.aspects, aspects)}${scoreText('pc-ASPECTS', state.pcAspects, pcAspects)}`);
  const M2_LABEL = { 'dominant-proximal': 'dominant proximal', codominant: 'codominant', nondominant: 'nondominant', distal: 'distal' };
  const vessels = acuteIschemic ? n.vesselOcclusion.map(v => v === 'M2' && M2_LABEL[n.m2Segment] ? `M2 (${M2_LABEL[n.m2Segment]})` : v).join(', ') : '';
  const cta = joined(documented(n.ctaResults), vessels ? `; Vessel imaging: ${vessels}` : acuteIschemic ? '; Vessel imaging: not documented' : '');
  const perfusion = acuteIschemic ? formatPerfusionForExport({ ctpStructured: { coreVolume: n.coreVolume, penumbraVolume: n.penumbraVolume }, ctpResults: n.ctpResults }) : documented(n.ctpResults, '');
  const recommendations = [];
  const entry = (label, value) => { if (hasValue(value)) recommendations.push(`${label}: ${String(value).trim()}`); };
  const ANTICOAGULANT_LABEL = { none: 'none documented', heparin: 'heparin (UFH)', lmwh: 'LMWH', other: 'other agent (see medications)' };
  // Acute ICH/SAH reversal and acute IVT depend on exposure: an unassessed exposure is printed, never omitted,
  // and a medication-record anticoagulant without a structured agent is flagged rather than shown as "none".
  const acuteHemorrhage = state.context === 'acute' && ['ich', 'sah'].includes(n.diagnosisCategory);
  const exposureReconcile = uncoveredAnticoagulant(n) ? ` [medication record names an${n.lastDOACType && n.lastDOACType !== 'none' ? 'other' : ''} anticoagulant; reconcile actual use and last dose]` : '';
  if (acuteIschemic || acuteHemorrhage || hasValue(n.lastDOACType) || (state.context === 'acute' && medicationAnticoagulant)) entry('Anticoagulant exposure', `${n.lastDOACType ? ANTICOAGULANT_LABEL[n.lastDOACType] || n.lastDOACType : 'not assessed'}${exposureReconcile}`);
  // The timing is the whole question for an exposure that can block thrombolysis (therapeutic LMWH within 24 h is an
  // absolute exclusion on the app's own checklist, and the IVT card is held for exactly this entry), so a recorded
  // agent without a last-dose time says so rather than dropping the line: the same convention as INR, aPTT and
  // "Anticoagulant reversal status: not documented" elsewhere in this note.
  if (n.lastDOACType && n.lastDOACType !== 'none') entry('Last anticoagulant dose', hasValue(n.lastDOACDose) ? recordedTime(n.lastDOACDose, nowMs) : 'not documented');
  // The Encounter asks for time-critical reversal here, so a missing status is stated (the timeline does it for a recorded time).
  if (acuteHemorrhage && (n.lastDOACType ? n.lastDOACType !== 'none' : medicationAnticoagulant) && !hasValue(state.details?.ichReversalStatus) && !reversalIssue(state)) entry('Anticoagulant reversal status', 'not documented');
  // Dose intent decides whether the exposure blocks IVT at all, so an unselected intent is stated, not omitted.
  if (n.lastDOACType === 'lmwh') entry('LMWH dose intent', hasValue(n.anticoagulantDoseIntent) ? n.anticoagulantDoseIntent : 'not documented');
  // Documentation only: prophylactic SC heparin is standard care, unlike treatment-dose UFH.
  if (n.lastDOACType === 'heparin') entry('UFH dose intent', n.anticoagulantDoseIntent === 'prophylactic' ? 'prophylactic SC' : n.anticoagulantDoseIntent === 'therapeutic' ? 'treatment dose' : hasValue(n.anticoagulantDoseIntent) ? `${String(n.anticoagulantDoseIntent).trim()} (unrecognized selection; review)` : 'not documented');
  // Recorded treatment prints whatever the working diagnosis or context; outside acute ischemic stroke it is flagged.
  const treated = acuteIschemic || treatmentRecorded(state);
  if (acuteIschemic) {
    // Evaluated at a recorded IVT administration, so a later note does not change the conclusion; otherwise at note time.
    // The imaging screen itself is ischemic-only: it is never projected into an ICH, SAH or mimic note.
    const at = administration || new Date(nowMs);
    if (n.lkwUnknown || n.wakeUpStrokeWorkflow.mriAvailable !== undefined) recommendations.push(formatWakeUpScreenForExport(n, at, `evaluated at ${administration ? 'the recorded IVT administration' : 'note generation'}, ${formatRecordedInstant(`${at.toISOString().slice(0, 16)}Z`, nowMs)}`));
  }
  // The safety record belongs to the treatment, not to the working diagnosis: with an IVT or EVT recorded, the
  // Encounter keeps listing the recorded concerns, the attestation and the clinician decisions as open items beside
  // the administration whatever the diagnosis became (a thrombolysed mimic, a post-lytic ICH). So these lines carry on
  // the same `treated` test the treatment lines use, with the reconciliation flag printed first.
  if (treated) {
    // Printed before the safety lines so a reader meets the diagnosis mismatch first; '' (and so dropped) for an
    // acute ischemic encounter, which is the only context where nothing needs reconciling.
    entry('Recorded reperfusion treatment', treatmentContext(state) && (n.diagnosisCategory === 'ischemic' ? 'from the index stroke (follow-up encounter); confirm against the acute record' : `[${treatmentContext(state)}; reconcile]`));
    const checklist = n.tnkContraindicationChecklist || {};
    const concerns = Object.keys(checklist).filter(key => checklist[key] === true && !BENEFIT_ITEM_IDS.has(key)).map(key => SAFETY_ITEMS.find(item => item.id === key)?.label || key);
    const benefitFactors = Object.keys(checklist).filter(key => checklist[key] === true && BENEFIT_ITEM_IDS.has(key)).map(key => SAFETY_ITEMS.find(item => item.id === key)?.label || key);
    const unanswered = SAFETY_ITEMS.filter(item => typeof checklist[item.id] !== 'boolean').length;
    const signals = safetyChecklistSignals(n, nowMs, state.details);
    const conflicts = SAFETY_ITEMS.filter(item => signals[item.id]?.conflict && checklist[item.id] === false);
    const unansweredText = unanswered ? `; ${unanswered} checklist item${unanswered === 1 ? '' : 's'} unanswered (checklist incomplete)` : '';
    // An answer contradicted by an entered value is the third reason an attestation cannot be read as a cleared review,
    // and on the Encounter the most severe: it holds the dose calculation ("Re-review these items"). So it qualifies the
    // attestation beside the recorded concerns and the unanswered items, and an all-No checklist no longer reads as
    // clean while the conflicts are listed on the next line.
    const conflictText = conflicts.length ? `; ${conflicts.length} "No" answer${conflicts.length === 1 ? '' : 's'} contradicted by entered values` : '';
    entry('Recorded safety concerns', concerns.join('; ') || (unanswered ? 'none recorded (unchecked does not mean reviewed)' : benefitFactors.length ? 'none among contraindications' : `none; every checklist item answered No${conflicts.length ? `, ${conflicts.length} of them contradicted by entered values` : ''}`));
    if (benefitFactors.length) entry('Recorded factors where IVT benefit generally outweighs risk', benefitFactors.join('; '));
    if (conflicts.length) entry('Entered values conflicting with a "No" answer', conflicts.map(item => `${item.label} (${signals[item.id].reason})`).join('; '));
    // The one caution that exists because no checklist item asks about the postpartum state: without it the note sets
    // "Recorded safety concerns: none; every checklist item answered No" beside the recorded pregnancy/postpartum
    // context with nothing naming what is still to confirm (postpartumCue in encounter-clinical-review.js).
    entry('Checklist answer to confirm', postpartumCue(n, state.details));
    // The attestation is read from the stored entry, not the projection: outside acute ischemic stroke activeNote
    // clears it (the pre-treatment screen no longer applies), but with a treatment recorded the review the clinician
    // gave is part of that treatment's record. A review the examination withdrew is not a review never done — the app
    // tracks the difference (safetyReviewStale) and says so on screen, so the note says it too instead of printing
    // the same "not documented" for both.
    entry('IVT safety review', state.note.ivtContraindicationsReviewed ? `marked complete by clinician${concerns.length ? '; recorded concerns remain' : ''}${conflictText}${unansweredText}`
      : state.safetyReviewStale ? `withdrawn — the examination changed after the attestation; confirm the safety review again for the current NIHSS${concerns.length ? '; recorded concerns remain' : ''}${conflictText}${unansweredText}`
      : 'not documented');
    // Mass effect is the EVT imaging review, so it stays with the acute ischemic encounter that asks for it.
    if (acuteIschemic && typeof state.evtMassEffect === 'boolean') entry('Significant mass effect on imaging', state.evtMassEffect ? 'present' : 'absent (reviewed)');
    for (const type of ['ivt', 'evt']) entry(`${type.toUpperCase()} clinician decision`, state.decisions[type] || 'not documented');
  }
  if (treated) {
    const a = state.actions;
    const calculated = administration ? state.drug === 'TNK' ? calculateTNKDoseReviewed(n.weight, state.doseAuthority) : calculateAlteplaseDoseReviewed(n.weight) : null;
    // The recorded administered dose is reported whether or not the calculated dose is available.
    const doseRaw = hasValue(a.administeredDose) ? String(a.administeredDose).trim() : '';
    const doseValue = doseRaw ? numericInput(doseRaw, { min: Number.MIN_VALUE, max: 100 }) : null;
    const { aboveMax, differsFrom } = reviewAdministeredDose({ drug: state.drug, weight: n.weight, dose: doseValue });
    const administeredText = !doseRaw ? 'administered dose not recorded' : doseValue === null ? `[administered dose ${doseRaw} invalid; correct before interpretation]` : `administered dose recorded as ${doseValue} mg${aboveMax ? ` (above the ${aboveMax} mg maximum; review)` : differsFrom.length ? ' [differs from the calculated dose by more than 10%; confirm dose and weight]' : ''}`;
    const calculatedText = administration ? ` (${calculated ? `calculated ${state.drug === 'TNK' ? `${calculated.calculatedDose} mg by ${state.doseAuthority === 'fda-label' ? 'US label weight band' : `0.25 mg/kg${calculated.weightKg * 0.25 > 25 ? ' (maximum 25 mg)' : ''}`}` : `${calculated.totalDose} mg total by 0.9 mg/kg${calculated.capped ? ' (maximum 90 mg)' : ''}: ${calculated.bolus} mg bolus, ${calculated.infusion} mg infusion`} for ${Math.round(calculated.weightKg * 10) / 10} kg` : `calculated dose unavailable: weight ${hasValue(n.weight) ? 'invalid' : 'not documented'}`}; ${administeredText})` : '';
    // A dose calculated from an implausible weight reads as a correctly calculated dose, and reviewAdministeredDose
    // above measures the given dose against that same weight, so it reports no discrepancy either. The caution
    // therefore travels with the calculated dose, as its own clause: the dose-arithmetic wording on the line above is
    // a reviewed clinical statement fingerprinted by the claim trace (docs/clinical-claim-occurrences.json), and
    // nothing about the arithmetic itself changes here.
    const doseWeightCaveat = administration && calculated && weightImplausible ? ` [calculated from ${Math.round(weightKg * 10) / 10} kg, an implausible adult weight; the calculated dose and this dose check are unreliable until the kilograms are confirmed]` : '';
    // The entered text is printed as written, with the same threshold the Encounter applies to it (Encounter.jsx
    // ivtOpenItems): below 185/110 before IVT (AHA/ASA 2026, COR 1). Every other value on this line is annotated when
    // it falls outside what the app stands behind, and an unreadable pair is named rather than passed on as a reading.
    // With no pre-IVT BP recorded the Encounter checks the entered BP against the same limit and lists it as an open
    // item on the administration; without that clause the note printed the entered pressure bare.
    const preIvtBp = parsePreIvtBp(state.details?.preIvtBP);
    const preIvtBpReview = !hasValue(state.details?.preIvtBP) ? ''
      : !preIvtBp ? ' [not readable as a systolic/diastolic pair; correct before interpretation]'
      : preIvtBp.sbp < 185 && preIvtBp.dbp < 110 ? '' : ` [${preIvtBp.text} not below 185/110 before IVT; review]`;
    // An absent BP needs no clause of its own here: every format already states "BP not documented" with the vitals.
    const [enteredSbp, enteredDbp = null] = String(n.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
    const enteredBpReview = enteredSbp !== null && enteredDbp !== null && (enteredSbp >= 185 || enteredDbp >= 110)
      ? ` [entered BP ${enteredSbp}/${enteredDbp} not below 185/110 before IVT; record the last pre-IVT BP and time]` : '';
    const preIvtBpText = hasValue(state.details?.preIvtBP) ? `; pre-IVT BP ${String(state.details.preIvtBP).trim()}${hasValue(state.details?.preIvtBPTime) ? ` at ${String(state.details.preIvtBPTime).trim()}` : ''}${preIvtBpReview}${preIvtBp ? '' : enteredBpReview}` : `; pre-IVT BP not documented${enteredBpReview}`;
    // Reconcile the record against the LKW, the imaging-selected pathway and the documented decision (an AM/PM slip, a
    // treatment outside the standard window with no mismatch recorded, or a stale decision). Thrombolysis past 4.5 h
    // without documented imaging selection is off-guideline, and this note is what the receiving team, the stroke
    // registry and any later review read; the Encounter lists it beside the administration (Encounter.jsx ivtOpenItems).
    const imagingSelectionGap = ivtImagingSelectionGap(state, nowMs);
    const ivtReview = administration ? [precedes(a.administrationTime) && `[IVT time precedes ${precedes(a.administrationTime)}; review recorded dates/times]`,
      imagingSelectionGap && `[${imagingSelectionGap}; confirm the imaging-selected pathway]`,
      state.decisions.ivt !== 'Recommended' && `[IVT clinician decision is '${state.decisions.ivt || 'not documented'}'; reconcile]`].filter(Boolean).join(' ') : '';
    // A partial record names what is missing and keeps an entered time visible (proposed vs completed action).
    const ivtTime = a.administrationTime, ivtTimeValid = validTimestamp(ivtTime, nowMs);
    const ivtMissing = [!a.administered && 'administration checkbox not ticked', !state.drug && 'agent not selected', !hasValue(ivtTime) && 'timestamp not entered', hasValue(ivtTime) && !ivtTimeValid && `entered time ${enteredTime(ivtTime, nowMs)} is ${timestampReview(ivtTime)}`].filter(Boolean);
    // A dose entered against an incomplete record is kept here too, the way the entered time is: otherwise a dose that
    // was given but mis-timestamped is held nowhere but the input field, and travels in no note format.
    const retainedDose = !doseRaw ? '' : `; ${administeredText}${doseValue === null ? '' : ', retained for review'}`;
    const ivtNotGiven = `${!a.administered && !hasValue(ivtTime) ? 'not documented as given' : `not documented as given (${ivtMissing.join('; ')})${ivtTimeValid ? `; entered time ${formatRecordedInstant(ivtTime, nowMs)} retained for review` : ''}`}${retainedDose}`;
    // The agent field is pre-filled from the dose-calculation selection until the clinician confirms it.
    const agentUnconfirmed = administration && a.agentConfirmed !== state.drug ? ' [agent pre-filled from the dose-calculation selection; confirm the agent given]' : '';
    entry('IVT administration', administration ? `${state.drug} at ${formatRecordedInstant(ivtTime, nowMs)}${calculatedText}${doseWeightCaveat}${preIvtBpText}${ivtReview ? ` ${ivtReview}` : ''}${agentUnconfirmed}` : ivtNotGiven);
    // A recorded EVT action (puncture, reperfusion or mTICI) against a non-'Recommended' decision is flagged once, on the
    // puncture line, else the reperfusion line, else the missing-puncture line.
    const evtLine = a.punctureTime || !a.reperfusionTime ? 'punctureTime' : 'reperfusionTime';
    const evtFlags = key => [
      precedes(a[key]) && `[precedes ${precedes(a[key])}; review recorded dates/times]`,
      key === evtLine && (a.punctureTime || a.reperfusionTime || state.note.ticiScore) && state.decisions.evt !== 'Recommended' && `[EVT clinician decision is '${state.decisions.evt || 'not documented'}'; reconcile]`,
      key === 'reperfusionTime' && ['0', '1'].includes(state.note.ticiScore) && `[mTICI ${state.note.ticiScore} recorded with a reperfusion time; review]`
    ].filter(Boolean).join(' ');
    // Like IVT administration, a missing puncture time is stated: a recommendation or consent never implies the procedure.
    for (const [key, label] of [['punctureTime', 'EVT puncture'], ['reperfusionTime', 'EVT reperfusion']]) {
      // An unusable entered time is printed with its own reason and is never read as a performed procedure, but it
      // still carries the reconciliation flags: those are triggered by any entered puncture, reperfusion or mTICI
      // entry, not by a usable one, so correcting the timestamp must not be what makes a procedure-versus-decision
      // contradiction appear.
      const issue = key === 'reperfusionTime' ? evtReperfusionIssue(state, nowMs).replace(/\.$/, '') : '', flags = evtFlags(key).replace(/^\[/, ' [');
      entry(label, !a[key] ? key === 'punctureTime' ? `not documented${treatmentGaps(state).evt ? ` [${treatmentGaps(state).evt} recorded; reconcile]` : ''}${flags}` : ''
        : validTimestamp(a[key], nowMs) ? `${formatRecordedInstant(a[key], nowMs)}${issue ? ` (${issue})` : ''}${flags}` : `${recordedTime(a[key], nowMs)}${flags}`);
    }
    entry('Recorded mTICI grade', state.note.ticiScore);
    // A Declined consent beside a recorded administration or puncture is reconciled, as a contrary decision is. A
    // presumed basis is not a recorded conversation: the circumstances that allow it (an incapacitated patient with no
    // reachable surrogate, in an emergency) are what a later reader has to be able to check, so the status carries that
    // qualifier wherever it is recorded. This is the one home for that wording; the unused buildEvtConsentText builder
    // that also held it has been removed.
    const consentStatus = (status, done, action) => `${status || 'not documented'}${status === 'Presumed basis' ? ' [presumed consent basis recorded; verify and document the circumstances]' : ''}${status === 'Declined' && done ? ` [${action} recorded; reconcile]` : ''}`;
    entry('IVT discussion', a.discussion || 'not documented');
    entry('IVT consent status', consentStatus(a.consent, a.administered, 'administration'));
    const consentAfter = (value, actionTime) => validTimestamp(value, nowMs) && validTimestamp(actionTime, nowMs) && new Date(value).getTime() > new Date(actionTime).getTime();
    // An entered consent time is kept even without a consent status.
    const consentTime = (value, status, actionTime, action) => value ? `${recordedTime(value, nowMs)}${consentAfter(value, actionTime) ? ` [recorded after the ${action} time; confirm the consent timeline]` : ''}${status ? '' : ' [consent status not documented]'}` : '';
    entry('IVT consent time', consentTime(a.consentTime, a.consent, ivtTime, administration ? 'administration' : 'entered IVT'));
    entry('EVT discussion', a.evtDiscussion || 'not documented');
    entry('EVT consent status', consentStatus(a.evtConsent, a.punctureTime, 'puncture'));
    entry('EVT consent time', consentTime(a.evtConsentTime, a.evtConsent, a.punctureTime, 'puncture'));
  }
  if (n.diagnosisCategory === 'ich') {
    const volume = encounterVolume(state.volume);
    // The slice-thickness unit check the Encounter shows beside the estimate (Encounter.jsx: only where the volume is
    // not already implausible). It is a heuristic, so it does not withhold the ICH score the way an implausible
    // centimeter entry does; it travels with the volume and names the score's unconfirmed volume point, because the
    // note is read by people who did not see the screen.
    const thicknessCaution = volume && !volume.unitWarning ? abc2ThicknessCaution(state.volume) : null;
    entry('ABC/2 volume', volume ? volume.unitWarning ? `[ABC/2 volume ${volume.volume} mL implausible; confirm centimeter units before interpretation]` : `${volume.volume} mL (approximate)${thicknessCaution ? ` [${thicknessCaution.text.replace(/\.$/, '')}]` : ''}` : 'incomplete or invalid');
    entry('Intraventricular hemorrhage', typeof state.ich.ivh === 'boolean' ? state.ich.ivh ? 'present' : 'absent (reviewed)' : 'not assessed');
    // The recorded location and the infratentorial answer can contradict each other either way.
    const ichLocationConflict = typeof state.ich.infratentorial === 'boolean' && (state.ich.infratentorial ? ['Lobar', 'Deep'] : ['Cerebellar', 'Brainstem']).includes(state.details?.ichLocation);
    entry('Infratentorial origin', typeof state.ich.infratentorial === 'boolean' ? `${state.ich.infratentorial ? 'present' : 'absent (reviewed)'}${ichLocationConflict ? ` [conflicts with ICH location ${state.details.ichLocation}; reconcile before interpretation]` : ''}` : 'not assessed');
    const gcs = reviewedGcs(state.gcs);
    if (ageValue !== null && gcs !== null && volume && !volume.unitWarning && !ichLocationConflict && typeof state.ich.ivh === 'boolean' && typeof state.ich.infratentorial === 'boolean') entry('ICH score', `${calculateICHScore({ gcs: gcs <= 4 ? 'gcs34' : gcs <= 12 ? 'gcs512' : 'gcs1315', age80: ageValue >= 80, volume30: volume.isLarge, ivh: state.ich.ivh, infratentorial: state.ich.infratentorial, criteriaReviewed: true })}/6 (severity grade; not an individual prognosis)${thicknessCaution ? ' [the volume point is unconfirmed until the ABC/2 slice-thickness units are checked]' : ''}`);
    // A score that cannot be calculated is stated, with the reason, rather than omitted.
    else entry('ICH score', volume?.unitWarning ? 'withheld: confirm ABC/2 centimeter units' : ichLocationConflict ? 'withheld: ICH location conflicts with infratentorial origin; reconcile' : 'not calculated (requires age, complete GCS, ABC/2 volume, IVH and infratentorial origin)');
  }
  // SAH grades from the Encounter worksheets (AHA/ASA aSAH 2023: document a validated clinical grade).
  if (n.diagnosisCategory === 'sah') {
    const huntHess = supplementaryResult(state, 'hunt-hess'), wfns = supplementaryResult(state, 'wfns'), fisher = supplementaryResult(state, 'modified-fisher');
    if (huntHess) entry('Hunt–Hess grade', `${huntHess.grade} (${huntHess.description.replace(/\.$/, '')})`);
    if (wfns) entry('WFNS grade', `${wfns.grade} (GCS ${wfns.gcs})`);
    if (fisher) entry('Modified Fisher grade', `${fisher.grade} (${fisher.description.replace(/\.$/, '')})`);
    if (state.context === 'acute' && !huntHess && !wfns) entry('Clinical grade (Hunt–Hess / WFNS)', 'not documented');
  }
  // ABCD² is entered in the acute DAPT screen; follow-up notes carry it only when one was recorded.
  if (n.diagnosisCategory === 'tia' && (state.context === 'acute' || hasValue(state.dapt?.abcd2))) {
    const abcd2 = numericInput(state.dapt?.abcd2, { min: 0, max: 7, integer: true });
    entry('ABCD²', abcd2 !== null ? `${abcd2}/7 (reviewed)` : hasValue(state.dapt?.abcd2) ? `[ABCD² ${String(state.dapt.abcd2).trim()} invalid; correct before interpretation]` : 'not documented');
  }
  // The TIA disposition review decides admission against discharge, and reached no note: it is printed here,
  // beside the score it reads. encounterTiaReadiness is null outside an acute TIA encounter, and tiaReadinessEntries(null) is [].
  for (const [label, value] of tiaReadinessEntries(encounterTiaReadiness(state))) entry(label, value);
  entry('Discussion details', markUnfilledPrompts(state.actions.discussionDetails));
  entry('Clinician rationale / recommendations', state.rationale);
  entry('Monitoring actions documented', markUnfilledPrompts(state.actions.monitoring));
  entry('Disposition', state.actions.disposition || (state.context === 'acute' ? 'not documented' : ''));
  entry('Handoff', markUnfilledPrompts(state.actions.handoff));
  // Telestroke spans time zones: entered and stamped times are wall-clock times on the documenting device.
  entry('Times', deviceTimeZoneText(nowMs));
  // Decision-relevant measurements stay explicit when missing: BP and glucose in acute care; platelets,
  // INR and weight for acute ischemic stroke; INR with warfarin; aPTT with heparin/LMWH exposure.
  const acute = state.context === 'acute';
  const inrRequired = acuteIschemic || n.lastDOACType === 'warfarin', pttRequired = ['heparin', 'lmwh'].includes(n.lastDOACType);
  const weightRequired = acuteIschemic || anticoagulatedIch;
  const assessment = documented(state.assessment, ''), medications = documented(n.medications, '');

  if (state.documentFormat === 'handoff') {
    // The discussion and consent record travels: each entry is one recorded word, and a consent of 'Declined' beside a
    // recorded administration or puncture carries the app's own "[... recorded; reconcile]" flag — the kind of
    // contradiction an oncoming team is handed over to resolve. Only the free-text 'Discussion details' stays out,
    // with the other narrative history this form leaves behind.
    const labels = new Set(['Times', 'ABCD²', 'TIA disposition review', 'High-risk features reviewed', 'TIA workup / follow-up gaps', 'ICH score', 'Hunt–Hess grade', 'WFNS grade', 'Modified Fisher grade', 'Clinical grade (Hunt–Hess / WFNS)', 'UFH dose intent', 'Anticoagulant exposure', 'Last anticoagulant dose', 'LMWH dose intent', 'Anticoagulant reversal status', 'Recorded safety concerns', 'Recorded factors where IVT benefit generally outweighs risk', 'Entered values conflicting with a "No" answer', 'Checklist answer to confirm', 'IVT safety review', 'Significant mass effect on imaging', 'IVT clinician decision', 'EVT clinician decision', 'Recorded reperfusion treatment', 'IVT administration', 'EVT puncture', 'EVT reperfusion', 'Recorded mTICI grade', 'IVT discussion', 'IVT consent status', 'IVT consent time', 'EVT discussion', 'EVT consent status', 'EVT consent time', 'ABC/2 volume', 'Intraventricular hemorrhage', 'Infratentorial origin', 'Clinician rationale / recommendations', 'Monitoring actions documented', 'Disposition', 'Handoff']);
    const handoffLine = line => labels.has(line.slice(0, line.indexOf(':'))) || line.startsWith('Wake-up / unknown-onset imaging screen');
    const weight = weightEntry ? ` · Wt ${weightEntry}` : weightRequired ? ' · Wt not documented' : '';
    const labItem = (label, text, required) => hasValue(text) ? `${label} ${text}` : required ? `${label} not documented` : '';
    // Creatinine travels when one was entered (never as a "not documented" prompt, which this short form leaves out):
    // it drives DOAC dose review and contrast decisions for the receiving team, and it is the entry whose unit caution
    // would otherwise reach no handoff at all.
    const labs = [labItem('Glucose', documentedMeasurement('glucose', n.glucose, ' mg/dL'), acute), labItem('Platelets', plateletText, acuteIschemic), labItem('INR', documentedMeasurement('inr', n.inr), inrRequired), labItem('aPTT', documentedMeasurement('ptt', n.ptt, ' s'), pttRequired), labItem('Cr', documentedMeasurement('creatinine', n.creatinine, ' mg/dL'), false)].filter(Boolean).join('; ');
    const vitals = [bpValue ? `BP ${documentedBp(n.presentingBP, ' mmHg')}${bpAnnotation}` : acute ? 'BP not documented' : '',
      labItem('HR', documentedMeasurement('heartRate', n.heartRate), false), labItem('SpO2', documentedMeasurement('spO2', n.spO2, '%'), false),
      labItem('Temp', documentedMeasurement('temperature', n.temperature, '°F'), false)].filter(Boolean).join('; ');
    // The deficit to re-examine against is the first thing the receiving team needs, and this form may carry no NIHSS
    // items at all (ICH and SAH are scored by GCS) and no Assessment. The history travels beside the medications it
    // bears on, where one was entered: a comorbidity such as CKD changes contrast and dosing decisions.
    const deficit = documented(n.symptoms, '[symptoms not documented]'), pastHistory = documented(n.pmh, '');
    return ['Team handoff', `${demographics}${weight} · ${diagnosis}${state.context === 'follow-up' ? ' · follow-up' : ''}`,
      `Deficit: ${deficit}`, lkw, `NIHSS: ${examLine}`,
      `CT (${ctTimestamp}): ${ct}`, `CTA: ${cta}`, hasValue(perfusion) ? `CTP: ${perfusion}` : '',
      // New atrial fibrillation on the monitor changes the receiving team's anticoagulation question; the structured
      // "Atrial fibrillation documented" answer alone does not carry what the rhythm strip was read as.
      hasValue(n.ekgResults) ? `Telemetry/EKG: ${String(n.ekgResults).trim()}` : '',
      // Fever, tachycardia and desaturation are among the first things an oncoming team acts on, and this was the one
      // format that carried none of them. The pressure keeps every cue the case bar flagged beside it, and a measured
      // vital is no longer dropped because no pressure was entered.
      vitals ? `Vitals: ${vitals}` : '',
      // The receiving team needs the coagulation values behind any reversal or IVT decision.
      labs ? `Labs: ${labs}` : '',
      pastHistory ? `PMH: ${pastHistory}` : '',
      medications ? `Medications: ${medications}` : '',
      assessment ? `Assessment: ${assessment}` : '',
      ...recommendations.filter(handoffLine)].filter(Boolean).join('\n');
  }

  if (state.consultationType === 'phone') {
    const weight = weightText ? ` (Wt: ${weightText})` : hasValue(n.weight) ? ' (Wt: [invalid; correct before interpretation])' : '';
    const lab = (label, value, required) => hasValue(value) ? `${label}: ${value}` : required ? `${label}: not documented` : '';
    const vitals = [lab('BP (mmHg)', bpText, acute), lab('Glucose (mg/dL)', glucoseText, acute),
      lab('HR (beats/min)', documentedMeasurement('heartRate', n.heartRate)), lab('SpO2 (%)', documentedMeasurement('spO2', n.spO2)), lab('Temp (°F)', documentedMeasurement('temperature', n.temperature)),
      lab('Plt', plateletText, acuteIschemic), lab('INR', documentedMeasurement('inr', n.inr), inrRequired), lab('aPTT (s)', documentedMeasurement('ptt', n.ptt), pttRequired),
      lab('Cr (mg/dL)', documentedMeasurement('creatinine', n.creatinine)), lab('PT (s)', documentedMeasurement('pt', n.pt))].filter(Boolean).join('; ');
    // Acute care states what is missing; a follow-up names onset, NIHSS and acute imaging only when something was entered.
    const fact = (entries, text) => acute || entries.some(hasValue) ? ` ${text}.` : '';
    // One paragraph: a line break inside entered text becomes "; " unless the line already ends a clause
    // (a sentence period; an abbreviation such as "p.o." or "b.i.d." still gets the separator).
    return `${demographics}${weight} with ${pmh} ${state.context === 'follow-up' ? 'seen in follow-up for' : 'who presents with'} ${symptoms}.${hasValue(n.chiefComplaint) ? ` Chief complaint: ${chiefComplaint}.` : ''}${fact([n.lkwUnknown || '', n.lkwDate, n.lkwTime, n.discoveryDate, n.discoveryTime], lkw)}${extraExam.length ? ` ${extraExam.join('. ')}.` : ''}${fact([exam.source === 'reported' ? state.reportedNihss : exam.count || '', n.nihssDetails], `NIHSS score: ${examTextWithItems}${examDetails}`)}${disabling ? ` ${disabling}.` : ''} Working diagnosis: ${diagnosis}.${fact([n.ctDate, n.ctTime, n.ctResults, n.ctHemorrhageStatus], `Head CT (${ctTimestamp}): ${ct}`)}${fact([n.ctaDate, n.ctaTime, n.ctaResults], `CTA Head/Neck (${ctaTimestamp}): ${cta}`)}${fact([perfusion], `CTP: ${documented(perfusion)}`)}${hasValue(n.ekgResults) ? ` Telemetry/EKG: ${String(n.ekgResults).trim()}.` : ''}${vitals ? ` ${vitals}.` : ''}${medications ? ` Medications: ${medications}.` : ''}${assessment ? ` Assessment: ${assessment}.` : ''} ${recommendations.join('. ')}.`.replace(/(\.[a-z]\.|[^\s.;:!?,])[ \t]*\n\s*/gi, '$1; ').replace(/\s*\n\s*/g, ' ').replace(/([^.])\.\.(?=\s|$)/g, '$1.')
      // The template's own sentence period after entered text that already ends in a separator: "Assessment: plan;."
      // and "Disposition: see neurology -." read as two endings, so the template's period gives way to the entry's.
      .replace(/([;:,\u2014/-])[ \t]*\.(?=\s|$)/g, '$1');
  }
  // Optional measurements appear only when entered; core fields keep an explicit "not documented".
  const optional = (label, text, required = false) => hasValue(text) ? `, ${label} ${text}` : required ? `, ${label} not documented` : '';
  const visit = state.context === 'acute' ? 'Acute stroke evaluation' : 'Stroke follow-up';
  // The header names the visit; the chief complaint has its own line directly below it. Appending it to the header too
  // printed the same entry twice on adjacent lines of every Epic-format note.
  return `Reason for Consultation: ${visit}

Chief complaint: ${chiefComplaint}
${lkw}
HPI: ${demographics} p/w ${symptoms}
Relevant PMH: ${pmh}
Medications: ${documented(n.medications)}

Objective:
Vitals: BP ${bpText || 'not documented'}${optional('HR', documentedMeasurement('heartRate', n.heartRate))}${optional('SpO2', documentedMeasurement('spO2', n.spO2, '%'))}${optional('Temp', documentedMeasurement('temperature', n.temperature, '°F'))}${optional('Wt', weightEntry, weightRequired)}
Labs: Glucose ${documentedMeasurement('glucose', n.glucose, ' mg/dL') || 'not documented'}${optional('Plt', plateletText, acuteIschemic)}${optional('Cr', documentedMeasurement('creatinine', n.creatinine, ' mg/dL'))}${optional('INR', documentedMeasurement('inr', n.inr), inrRequired)}${optional('aPTT', documentedMeasurement('ptt', n.ptt, ' s'), pttRequired)}${optional('PT', documentedMeasurement('pt', n.pt, ' s'))}
Exam: NIHSS ${examLine}

Imaging findings:
NCCT Head (${ctTimestamp}): ${ct}
CTA Head/Neck (${ctaTimestamp}): ${cta}
CTP: ${documented(perfusion)}
Telemetry/EKG: ${documented(n.ekgResults)}

Assessment and Plan:
Suspected Diagnosis: ${diagnosis}${assessment ? `
${assessment}` : ''}

Recommendations:
${recommendations.join('\n')}`;
}
// The documenting clinician closes the document, after the detail groups, the timeline and the neuro-check schedule
// (documentation-output.js formatDocumentation), so a reader who meets the attribution has reached the end of the note
// rather than a signature followed by ten more sections. The Epic forms state it even when unentered, as they do for
// every other core field; the one-line Pulsara summary and the Team handoff — the form handed to another team, which
// carried no attribution at all — print it as a line of their own once a name is entered.
function documentAttribution(state) {
  const name = state.note?.clinicianName, entered = hasValue(name) ? String(name).trim() : '';
  if (state.documentFormat === 'handoff') return entered ? `Documenting clinician: ${entered}` : '';
  // The paragraph's own sentence period, unless the entered name already ends one.
  if (state.consultationType === 'phone') return entered ? `Clinician: ${entered}${TERMINAL_PUNCTUATION.test(entered) ? '' : '.'}` : '';
  return `Clinician Name: ${documented(name)}`;
}
