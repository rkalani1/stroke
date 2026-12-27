import { caseSummary } from './components/CaseBar.jsx';
import { numericInput } from './encounter-clinical-review.js';
import { TIA_RISK_FIELDS } from './encounter-details.js';
import { ivtHold } from './ivt-hold.js';
import { SAFETY_ITEMS } from './clinical/safety-items.js';
import { DIAGNOSES, encounterTiming, encounterNihss, encounterVolume, nihssUnenteredItems } from './workspace-state.js';

const bpValues = state => String(state.note.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));

// Navigation cues only. These do not gate documentation or determine eligibility.
export function encounterOverview(state, now) {
  const n = state.note, dx = n.diagnosisCategory, { decisions, dapt, details = {} } = state;
  const exam = encounterNihss(state), timed = encounterTiming(n, now).clock, volume = encounterVolume(state.volume);
  const [sbp, dbp] = bpValues(state), basilar = n.vesselOcclusion.includes('Basilar');
  const number = (value, min, max, integer) => numericInput(value, { min, max, integer }) !== null;
  // A GCS component that cannot be tested (intubation, sedation) is recorded, although it gives no total.
  const gcsGap = ['eye', 'verbal', 'motor'].find(key => !state.gcs[key]), tiaGap = TIA_RISK_FIELDS.find(([key]) => !details[key])?.[0];
  // Each entry: whether it is recorded, its name, its field and what was typed there. A decision once recorded waits for no fact.
  const diagnosis = [DIAGNOSES[dx], 'Working diagnosis', 'input-diagnosis'];
  const lkw = [n.lkwUnknown || timed, 'LKW date and time', n.lkwDate && !n.lkwTime ? 'input-lkwTime' : 'input-lkw-date', n.lkwDate + n.lkwTime];
  // Unknown onset: the discovery time anchors the imaging-selected window.
  const discovery = [!n.lkwUnknown || timed, 'Discovery time', n.discoveryDate && !n.discoveryTime ? 'input-discoveryTime' : 'input-discovery-date', n.discoveryDate + n.discoveryTime];
  const nihss = exam.source === 'reported' ? [exam.complete, 'Reported NIHSS total', 'input-reported-nihss', state.reportedNihss] : [exam.complete, 'NIHSS examination', `nihss-${nihssUnenteredItems(state.nihss)[0]?.id}`];
  const disabling = [typeof n.disablingDeficit === 'boolean' || decisions.ivt, 'Disabling deficit', 'input-disablingDeficit'];
  const gcs = [!gcsGap, 'GCS', `input-gcs-${gcsGap}`];
  const ct = [['absent', 'present', 'uncertain'].includes(n.ctHemorrhageStatus), 'CT hemorrhage review', 'input-ct-review'];
  const anticoagulant = [n.lastDOACType, 'Anticoagulant exposure', 'input-anticoagulant'];
  const bp = [sbp && dbp, 'Blood pressure', sbp ? 'input-dbp' : 'input-sbp', n.presentingBP];
  const glucose = [number(n.glucose, Number.MIN_VALUE), 'Glucose', 'input-glucose', n.glucose];
  const ichVolume = [volume && !volume.unitWarning, 'ICH volume', 'calc-ich-volume', Object.values(state.volume).join('')];
  const ichLocation = [details.ichLocation, 'ICH location', 'encounter-detail-ichLocation'];
  const ventricles = [typeof state.ich.ivh === 'boolean' && typeof state.ich.infratentorial === 'boolean', 'IVH and infratentorial origin', 'calc-ich-score'];
  const age = [number(n.age, 0, 120), 'Age', 'input-age', n.age];
  const weight = [number(n.weight, Number.MIN_VALUE, 350), 'Weight', 'input-weight', n.weight];
  const mrs = [number(n.premorbidMRS, 0, 6, true), 'Baseline mRS', 'calc-mrs'];
  // The IVT screen reads the attestation as a completed review only with every contraindication item answered
  // (screenNote in Encounter.jsx), so this cue uses the same test: the attestation checkbox alone never reads as a
  // recorded safety review while the panel beside it still lists unanswered items and the screen waits for the review.
  const reviewed = n.ivtContraindicationsReviewed && SAFETY_ITEMS.every(item => typeof n.tnkContraindicationChecklist[item.id] === 'boolean');
  const safety = [reviewed || decisions.ivt === 'Not recommended' || state.actions.administered, 'Safety review', 'safety-title'];
  const ivt = [decisions.ivt, 'IVT clinician decision', 'input-ivt-decision'];
  const vessels = [n.vesselOcclusion.length || decisions.evt, 'Vessel imaging', 'input-vessels'];
  const aspects = [decisions.evt || !basilar && !/ICA|M1|M2/.test(n.vesselOcclusion.join()) || number(basilar ? state.pcAspects : state.aspects, 0, 10, true), ...(basilar ? ['pc-ASPECTS', 'calc-pc-aspects', state.pcAspects] : ['ASPECTS', 'calc-aspects', state.aspects])];
  const evt = [decisions.evt, 'EVT clinician decision', 'input-evt-decision'];
  const abcd2 = [number(dapt.abcd2, 0, 7, true), 'ABCD²', 'input-abcd2', dapt.abcd2];
  const tiaRisk = [!tiaGap, 'TIA risk features', `encounter-detail-${tiaGap}`];
  const disposition = [state.actions.disposition, 'Disposition', 'input-disposition'];
  const events = [details.recurrentEvents, 'Recurrent events', 'encounter-detail-recurrentEvents'];
  const currentMrs = [details.followupMrs, 'Current mRS', 'encounter-detail-followupMrs'];
  const plan = [details.antithromboticPlanType || details.antithromboticPlan || !dx || ['mimic', 'other'].includes(dx), 'Antithrombotic plan', 'encounter-detail-antithromboticPlanType'];
  // The order in which missing entries are named. Acute care: what the time-critical decision for that diagnosis waits for,
  // most urgent first, then the baseline facts, the review, the decisions and the disposition. Ischemic: every entry the IVT
  // and EVT screens ask for. A bleed needs GCS (ICH score), the anticoagulant (reversal) and BP first, and the longer NIHSS
  // last. Follow-up: what a clinic visit decides on.
  const order = {
    ischemic: [diagnosis, lkw, discovery, nihss, disabling, ct, anticoagulant, bp, glucose, age, weight, mrs, safety, ivt, vessels, aspects, evt, disposition],
    ich: [diagnosis, lkw, gcs, anticoagulant, bp, ct, ichVolume, ichLocation, ventricles, glucose, age, weight, mrs, nihss, disposition],
    sah: [diagnosis, lkw, gcs, anticoagulant, bp, ct, glucose, age, weight, mrs, nihss, disposition],
    tia: [diagnosis, lkw, nihss, ct, anticoagulant, bp, glucose, age, weight, mrs, abcd2, tiaRisk, disposition],
    acute: [diagnosis, lkw, nihss, ct, bp, glucose, age, weight, mrs, disposition],
    'follow-up': [diagnosis, age, events, currentMrs, bp, plan]
  };
  // A typed value that is invalid, incomplete or a future time still counts as missing, labelled "check entry".
  const missing = (order[state.context === 'acute' ? dx : 'follow-up'] || order.acute).filter(([recorded]) => !recorded)
    .map(([, label, target, typed]) => ({ label: String(typed ?? '').replace(/\//g, '').trim() ? `${label} (check entry)` : label, target }));
  // The cue names the next missing entry. A correction comes sooner: a contradicted answer or hemorrhage on CT at once; an
  // uncertain CT, a BP or a glucose that holds IVT just before that decision. Any other hold (a recorded concern) stays on
  // the case bar and is named once nothing is missing.
  const hold = ivtHold(state, now), held = encounterHoldCue(state, now), [first] = missing;
  const correction = hold?.contradicted ? HOLD_CUES.contradicted : (hold?.cause === 'ct-present' || first?.target === 'input-ivt-decision' && held !== HOLD_CUES.review) && held;
  // The case bar holds the thrombolytic dose for more than a safety review: an implausible weight, an age under 18, an
  // unusable time or a closed window (doseHold in components/CaseBar.jsx), and an administration record it cannot read
  // as given ("Check entry"). Report every one of them, so this bar never reads as recorded-and-nothing-held while the
  // bar beside it withholds the dose. A dose shown as given is not a hold, whatever is flagged on it.
  const summary = caseSummary(state, now);
  const doseHeld = summary.administrationIncomplete || ['Held', 'Check weight', 'Not shown'].includes(summary.dose?.value);
  return { missing, hold, doseHeld, next: correction || first || held };
}

// The case bar's IVT hold and this cue name the same next field (ivt-hold.js).
const HOLD_CUES = {
  'ct-present': { label: 'CT hemorrhage recorded', target: 'input-ct-review' },
  'ct-uncertain': { label: 'CT hemorrhage review', target: 'input-ct-review' },
  contradicted: { label: 'Contradicted safety answer', target: 'safety-title' },
  anticoagulant: { label: 'Anticoagulant exposure', target: 'input-anticoagulant' },
  review: { label: 'Safety review', target: 'safety-title' },
  bp: { label: 'BP not below 185/110', target: 'input-sbp' },
  glucose: { label: 'Glucose outside 50–400 mg/dL', target: 'input-glucose' }
};
export function encounterHoldCue(state, now) {
  const hold = ivtHold(state, now);
  return hold && HOLD_CUES[hold.correct || hold.cause];
}

export function focusEncounterTarget(id) {
  const target = document.getElementById(id);
  if (!target) return;
  for (let element = target; element; element = element.parentElement) {
    if (element.tagName === 'DETAILS') element.open = true;
  }
  target.scrollIntoView({ block: 'start', behavior: 'auto' });
  (target.tagName === 'DETAILS' ? target.firstElementChild : target).focus({ preventScroll: true });
}
