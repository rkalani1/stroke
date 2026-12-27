// src/evidence/screener-eval.js
//
// Pure, DOM-free port of the standalone stroke-trials-screener eligibility
// engine. No React, no browser globals — fully unit-testable.
//
// COMPLIANCE: unverified studies (sourceCompletenessStatus !== 'complete', and
// status 'placeholder') are surfaced separately and never returned as
// 'eligible' — the engine forces a full registry/protocol confirmation step.

import { screenerTrials } from './screenerTrials.js';
import { tryInt } from './matcher-helpers.js';
import { formatRecordedInstant } from '../clinical/timestamp.js';

/* ── Constants the UI also needs ───────────────────────────────────── */

export const ONSET_PRESETS = [
  { name: '<4.5 h', val: 2, unit: 'hours', rangeHours: [0, 4.5], desc: 'Hyperacute' },
  { name: '4.5–24 h', val: 12, unit: 'hours', rangeHours: [4.5, 24], desc: 'Acute' },
  { name: '24 h–7 days', val: 3, unit: 'days', rangeHours: [24, 168], desc: 'Early Subacute' },
  { name: '7–30 days', val: 15, unit: 'days', rangeHours: [168, 720], desc: 'Subacute' },
  { name: '30–180 days', val: 3, unit: 'months', rangeHours: [720, 4320], desc: 'Late Subacute' },
  { name: '>6 months', val: 8, unit: 'months', rangeHours: [4320, null], desc: 'Chronic' }
];

// Each item lists only screenable profiles that use it. Items used solely by
// closed or reference-only profiles are omitted, so the refiner never asks
// about a criterion that cannot change any screening result.
export const EXCLUSION_ITEMS = [
  { id: 'exMultipleTerritories', label: 'Acute occlusions in multiple vascular territories', classifications: ['ischemic'], trials: ['STEP'] },
  { id: 'exTandem', label: 'Tandem occlusions (cervical + intracranial)', classifications: ['ischemic'], trials: ['STEP'] },
  { id: 'exSeizureAtOnset', label: 'Seizure at stroke onset or before enrollment', classifications: ['ischemic'], trials: ['STEP'] },
  { id: 'exSuspectedIcad', label: 'Known or highly suspected underlying intracranial atherosclerosis (ICAD) at the occlusion', classifications: ['ischemic'], trials: ['STEP'] },
  { id: 'exTerminalIllness', label: 'Known terminal cancer or terminal illness at stroke onset', classifications: ['ischemic'], trials: ['TESTED', 'STEP'] },
  { id: 'exTerminalComorbidity2y', label: 'Life expectancy <24 months due to comorbid terminal conditions', classifications: ['ich'], trials: ['SATURN'] },
  { id: 'exSecondaryIch', label: 'Suspected secondary cause for ICH (vascular malformation incl. cavernous malformation or AVM, aneurysm, neoplasm, hemorrhagic transformation of an infarct, venous infarct)', classifications: ['ich'], trials: ['MINUTE'] },
  // SATURN's own list (NCT03936361 exclusion 1) names no coagulopathy, so it has its own item.
  { id: 'exSaturnSecondaryCause', label: 'Suspected secondary cause per SATURN (e.g., vascular abnormality, tumor, trauma, venous infarction, hemorrhagic transformation of an infarct)', classifications: ['ich'], trials: ['SATURN'] },
  { id: 'exMidbrain', label: 'Midbrain extension or infratentorial/thalamic location', classifications: ['ich'], trials: ['MINUTE'] },
  { id: 'exDoacLmwhAtOnset', label: 'DOAC or LMWH at ICH onset', classifications: ['ich'], trials: ['MINUTE'] },
  { id: 'exPriorIch12m', label: 'Earlier ICH within the 12 months before the index ICH', classifications: ['ich'], trials: ['ASPIRE'] },
  { id: 'exClearAnticoagulationIndication', label: 'Separate mandatory anticoagulation indication (e.g., DVT/PE)', classifications: ['ich'], trials: ['ASPIRE'] },
  { id: 'exClearAntiplateletIndication', label: 'Clear baseline indication for antiplatelet therapy', classifications: ['ich'], trials: ['ASPIRE'] },
  { id: 'exIchScore3', label: 'ICH score >3 on presentation', classifications: ['ich'], trials: ['SATURN'] },
  { id: 'exRecentCoronarySyndrome', label: 'CAD-related MI or unstable angina within the previous 3 months', classifications: ['ich'], trials: ['SATURN'] },
  { id: 'exSpontaneousHemorrhagicStroke', label: 'History of spontaneous hemorrhagic stroke', classifications: ['ischemic'], trials: ['MR-PICS'] },
  { id: 'exIntracranialHemorrhage', label: 'History of intracranial hemorrhage', classifications: ['ischemic', 'tia'], trials: ['INTERCEPT'] },
  { id: 'exBrainBleed2y', label: 'Symptomatic non-traumatic ICH within past 2 years', classifications: ['ischemic', 'tia'], trials: ['CLARITY'] },
  { id: 'exSaptContraindication', label: 'Contraindication to additional SAPT for 6 months', classifications: ['ischemic', 'tia'], trials: ['INTERCEPT'] },
  { id: 'exUntreatedStenosisPlaque', label: 'Untreated ≥50% stenosis or investigator-defined high-risk plaque: carotid, subclavian, vertebral or intracranial artery', classifications: ['ischemic', 'tia'], trials: ['INTERCEPT'] },
  { id: 'exPregnancy', label: 'Pregnancy', classifications: ['ischemic', 'ich', 'tia'], trials: ['STEP', 'MINUTE', 'SCOUTS-3', 'MR-PICS', 'TELE-REHAB-2', 'INTERCEPT', 'VERIFY', 'CLARITY', 'ASPIRE', 'SATURN'] },
  { id: 'exIncarcerated', label: 'Patient is incarcerated (prisoner)', classifications: ['ischemic', 'ich', 'tia'], trials: ['STEP', 'SCOUTS-3', 'CLARITY'] },
  { id: 'exTrach', label: 'Mechanical ventilation, tracheostomy, or supplemental oxygen >4 L/min', classifications: ['ischemic', 'ich'], trials: ['SCOUTS-3'] },
  { id: 'exCpapUse14d', label: 'Positive airway pressure use (e.g., CPAP) within 14 days before the stroke', classifications: ['ischemic', 'ich'], trials: ['SCOUTS-3'] },
  { id: 'exSecondaryIchOrSah', label: 'Stroke related to tumor, vascular malformation, or SAH', classifications: ['ischemic', 'ich'], trials: ['SCOUTS-3'] },
  { id: 'exPriorUeCondition', label: 'Prior paretic-side upper extremity condition limiting use', classifications: ['ischemic'], trials: ['VERIFY'] },
  { id: 'exLegallyBlind', label: 'Legally blind', classifications: ['ischemic'], trials: ['VERIFY'] },
  { id: 'exDenseSensoryLoss', label: 'Dense sensory loss (NIHSS sensory score = 2)', classifications: ['ischemic'], trials: ['VERIFY'] },
  // VERIFY excludes only a symptomatic earlier stroke (NCT05338697 exclusion 6); TELE-REHAB-2 any separate one (NCT06682429 exclusion 9).
  { id: 'exVerifyStroke30d', label: 'Symptomatic stroke (any location) within the 30 days before the index stroke', classifications: ['ischemic'], trials: ['VERIFY'] },
  { id: 'exRecentStroke30d', label: 'Separate stroke within the 30 days before the index stroke', classifications: ['ischemic', 'ich'], trials: ['TELE-REHAB-2'] },
  { id: 'exVerifySeizure', label: 'Seizure after the index stroke, or seizure within 12 months while taking antiseizure medication', classifications: ['ischemic'], trials: ['VERIFY'] },
  { id: 'exSeizures', label: 'History of seizures or epilepsy', classifications: ['ischemic'], trials: ['MR-PICS'] },
  { id: 'exBotoxVns3m', label: 'Botulinum toxin to the paretic arm received in the prior 3 months or expected by the 8-month visit', classifications: ['ischemic', 'ich'], trials: ['TELE-REHAB-2'] },
  { id: 'exTherapeuticAnticoagulation', label: 'Currently taking therapeutic anticoagulation', classifications: ['ischemic'], trials: ['MR-PICS'] },
  { id: 'exHistoryDvtPe', label: 'History of unprovoked DVT or any pulmonary embolus', classifications: ['ischemic'], trials: ['MR-PICS'] },
  { id: 'exRecurrentStroke', label: 'New symptomatic stroke since the index stroke', classifications: ['ischemic', 'ich'], trials: ['TELE-REHAB-2'] },
  { id: 'exLifeExpectancy9m', label: 'Life expectancy <9 months', classifications: ['ischemic', 'ich'], trials: ['TELE-REHAB-2'] },
  { id: 'exCongestiveHeartFailure', label: 'Confirmed heart failure with current or prior symptoms or signs', classifications: ['ischemic', 'tia'], trials: ['CLARITY'] },
  { id: 'exMrPicsCommunication', label: 'Aphasia or cognitive deficits prevent communicating pain/discomfort or understanding motor testing/rehabilitation tasks', classifications: ['ischemic'], trials: ['MR-PICS'] }
];

// Every exclusion id any stored profile can reference, plus retired generic
// ids that must remain inert (they never satisfy a source-specific exclusion).
const ALL_EXCLUSION_IDS = [
  'exTerminalComorbidity2y', 'exRecentCoronarySyndrome', 'exSpontaneousHemorrhagicStroke',
  'exTherapeuticAnticoagulation', 'exMrPicsCommunication', 'exCaaCognitiveImpairment', 'exIntracranialHemorrhage', 'exUntreatedStenosisPlaque',
  'exMultipleTerritories', 'exTandem',
  'exTerminalIllness', 'exSecondaryIch', 'exMidbrain', 'exPriorIch12m',
  'exClearAnticoagulationIndication', 'exClearAntiplateletIndication',
  'exIchScore3', 'exRecentMi3m', 'exLifeExpectancy2y', 'exLifeExpectancy9m',
  'exPriorIchHistory', 'exBrainBleed2y',
  'exSaptContraindication', 'exCarotidStenosis50', 'exPregnancy',
  'exIncarcerated', 'exTrach', 'exCpapUse14d', 'exSecondaryIchOrSah',
  'exPriorUeCondition', 'exLegallyBlind', 'exDenseSensoryLoss',
  'exRecentStroke30d', 'exVerifyStroke30d', 'exSeizures', 'exVerifySeizure', 'exSevereAphasiaCognitive', 'exBotoxVns3m',
  'exAnticoagulation', 'exHistoryDvtPe', 'exRecurrentStroke',
  'exCongestiveHeartFailure', 'exEgfr30',
  'exDoacLmwhAtOnset', 'exSeizureAtOnset', 'exSuspectedIcad', 'exSaturnSecondaryCause'
];

// A recorded "present" also establishes the broader exclusion that contains it: a symptomatic ICH within
// 2 years is a history of intracranial hemorrhage. "Absent" never carries over.
const BROADER_EXCLUSION = {
  exBrainBleed2y: 'exIntracranialHemorrhage', exSpontaneousHemorrhagicStroke: 'exIntracranialHemorrhage',
  exSeizureAtOnset: 'exSeizures', exVerifySeizure: 'exSeizures', exVerifyStroke30d: 'exRecentStroke30d',
  // MINUTE and SATURN both exclude any suspected secondary cause ("such as ..."); only their examples differ.
  exSecondaryIch: 'exSaturnSecondaryCause', exSaturnSecondaryCause: 'exSecondaryIch'
};

/* ── Evaluation Engine ─────────────────────────────────────────────── */

const OPERATORS = {
  '==': (p, v) => p === v,
  '!=': (p, v) => p !== v,
  '>=': (p, v) => typeof p === 'number' && p >= v,
  '<=': (p, v) => typeof p === 'number' && p <= v,
  '>': (p, v) => typeof p === 'number' && p > v,
  '<': (p, v) => typeof p === 'number' && p < v,
  'between': (p, v) => typeof p === 'number' && p >= v[0] && p <= v[1],
  'in': (p, v) => Array.isArray(v) && v.includes(p)
};

const missing = v => v === undefined || v === null || (typeof v === 'string' && (!v.trim() || v === 'unselected')) || (typeof v === 'number' && !Number.isFinite(v));
const SCORE_RANGES = { nihss: [0, 42], minutePresentationNihss: [0, 42], aspects: [0, 10], gcs: [3, 15], minutePresentationGcs: [3, 15], preMrs: [0, 6], currentMrs: [0, 6], abcd2: [0, 7] };
// Physiologically implausible entries stay unknown instead of counting as met facts.
const VALUE_RANGES = { age: [0, 120], ichVolume: [0, 300] };
const CLASSIFICATIONS = ['ischemic', 'tia', 'ich'];
const CATEGORICAL_VALUES = {
  classification: CLASSIFICATIONS,
  vessel: ['ica_m1', 'dominant_m2', 'm2_m3_nd', 'other', 'none'],
  ichLocation: ['bg', 'lobar', 'thalamic', 'infratentorial', 'other'],
  volume: ['bg_large', 'small', 'other'],
  etiology: ['esus', 'cardioembolic', 'laa', 'small_vessel', 'other'],
  rehab: ['yes', 'none'], language: ['english', 'spanish', 'other']
};
// The number a criterion reads from an entry, or null when the entry is missing,
// malformed or outside its range (scores must also be whole numbers); null stays unknown.
export function numericFact(field, value) {
  const n = tryInt(value);
  if (n === null || n < 0 || (SCORE_RANGES[field] && !Number.isInteger(n))) return null;
  const range = SCORE_RANGES[field] || VALUE_RANGES[field];
  if (range && (n < range[0] || n > range[1])) return null;
  // Registry ages are in completed years ("Age >= 18 and <= 80 years"): 80.5 is 80, 17.9 is 17.
  return field === 'age' ? Math.floor(n) : n;
}
function criterionValue(c, p) {
  const value = p[c.field];
  if (missing(value)) return null;
  if (typeof c.value === 'boolean') return typeof value === 'boolean' ? value : null;
  if (CATEGORICAL_VALUES[c.field] && !CATEGORICAL_VALUES[c.field].includes(value)) return null;
  const numeric = ['>=', '<=', '>', '<', 'between'].includes(c.operator) ||
    typeof c.value === 'number' || (Array.isArray(c.value) && c.value.every(v => typeof v === 'number'));
  if (numeric) return numericFact(c.field, value);
  return typeof value === 'string' ? value : null;
}
function validOnsetRange(range, hours) {
  if (!Array.isArray(range) || range.length !== 2 || hours === null) return false;
  const [lo, hi] = range;
  return typeof lo === 'number' && Number.isFinite(lo) && lo >= 0 &&
    (hi === null || (typeof hi === 'number' && Number.isFinite(hi) && hi >= lo)) &&
    hours >= lo && (hi === null || hours <= hi);
}
function evaluateCriterion(c, p) {
  if (c.operator === 'or') {
    const branches = (c.branches || []).map(b => {
      const results = b.criteria.map(cc => evaluateCriterion(cc, p));
      return { inferred: b.inferred, result: results.includes(false) ? false : results.includes(null) ? null : true };
    });
    // An inferred branch (hours from LKW) stands in for a missing answer. It never holds a recorded "No"
    // open; where the two contradict each other, the criterion is unknown.
    const answers = branches.filter(b => !b.inferred).map(b => b.result);
    const answer = answers.includes(true) ? true : answers.includes(null) ? null : false;
    return branches.some(b => b.inferred && b.result) ? (answer === false ? null : true) : answer;
  }
  const val = criterionValue(c, p);
  const op = OPERATORS[c.operator];
  if (!op || missing(val)) return null;
  if (c.field?.startsWith('onset') && Array.isArray(p.onsetRangeHours)) {
    if (!validOnsetRange(p.onsetRangeHours, p.onsetHours)) return null;
    const divisor = c.field === 'onsetDays' ? 24 : c.field === 'onsetMonths' ? 720 : 1;
    const lo = p.onsetRangeHours[0] / divisor;
    const hi = p.onsetRangeHours[1] === null ? Infinity : p.onsetRangeHours[1] / divisor;
    // Preset bands share endpoints (4.5 h, 24 h, 7 d, 30 d, 180 d). A band
    // that touches a study limit only at its endpoint does not overlap that
    // window, so it is a definite miss rather than an unknown.
    if (c.operator === 'between') {
      if (hi <= c.value[0] || lo >= c.value[1]) return false;
      return lo >= c.value[0] && hi <= c.value[1] ? true : null;
    }
    if ((c.operator === '<=' || c.operator === '<') && lo >= c.value && lo > 0) return false;
    if ((c.operator === '>=' || c.operator === '>') && hi <= c.value) return false;
    const atLo = op(lo,c.value), atHi = op(hi,c.value);
    return atLo === atHi ? atLo : null;
  }
  return op(val, c.value);
}

const FIELD_TEXT = {
  age: 'age', nihss: 'NIHSS', aspects: 'ASPECTS', gcs: 'GCS', preMrs: 'pre-stroke mRS', currentMrs: 'current (post-stroke) mRS',
  minutePresentationNihss: 'NIHSS at presentation', minutePresentationGcs: 'GCS at presentation',
  vessel: 'occlusion site', ichLocation: 'ICH location', ichVolume: 'ICH volume (mL)', classification: 'event type',
  onsetHours: 'hours from LKW', onsetDays: 'days from LKW', onsetMonths: 'months from LKW',
  afibHistory: 'documented clinical atrial fibrillation', afOrFlutterHistory: 'atrial fibrillation or flutter', statin: 'statin use at onset',
  takingOac: 'oral anticoagulant at the index stroke', anticoagulant: 'anticoagulant at onset', exUeWeakness: 'upper-extremity motor deficit', presentedWithin24h: 'presentation within 24 h of LKW'
};
const VALUE_TEXT = {
  ica_m1: 'intracranial ICA/M1', dominant_m2: 'dominant M2', m2_m3_nd: 'non-dominant M2/M3', other: 'other', none: 'none',
  bg: 'basal ganglia', lobar: 'lobar', thalamic: 'thalamic', infratentorial: 'infratentorial',
  ischemic: 'ischemic stroke', ich: 'ICH', tia: 'TIA', english: 'English', spanish: 'Spanish', yes: 'yes'
};
const OP_TEXT = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '==': '=', '!=': '≠' };
const valueText = v => VALUE_TEXT[v] ?? String(v);

// Unknown criteria are phrased as questions to answer — never as a matched
// template with an empty "{value}" or as a failed criterion.
export function pendingText(c) {
  if (c.pendingLabel) return c.pendingLabel;
  if (c.operator === 'or') return 'Confirm one pathway: ' + (c.branches || []).map(b => (b.label || '').replace(/^Meets\s+/, '')).filter(Boolean).join(' OR ');
  const label = FIELD_TEXT[c.field] || c.field;
  if (typeof c.value === 'boolean') return `Confirm ${label}${c.value ? '' : ' is absent'}`;
  if (c.operator === 'between') return `Confirm ${label} ${c.value[0]}–${c.value[1]}`;
  if (c.operator === 'in') return `Confirm ${label} is ${c.value.map(valueText).join(' or ')}`;
  const op = OP_TEXT[c.operator] || c.operator;
  // House style: an inequality runs into its number ("≥18"); "=" and "≠" keep their spaces ("= basal ganglia").
  return `Confirm ${label} ${op}${'≥≤<>'.includes(op) ? '' : ' '}${valueText(c.value)}`;
}

function getActiveBranch(c, p) {
  if (c.operator !== 'or') return null;
  return c.branches.find(b => b.criteria.every(cc => evaluateCriterion(cc, p)));
}

// Matched labels show the normalized value (24, not '24.0'; 'intracranial ICA/M1', not 'ica_m1').
function formatLabel(label, p, field) {
  if (!label) return '';
  const value = p[field];
  const shown = typeof value === 'string' && CATEGORICAL_VALUES[field] ? valueText(value) : tryInt(value) ?? value;
  return label.replace('{value}', String(shown));
}

/* ── Default screenerState ─────────────────────────────────────────── */

export function createInitialScreenerState() {
  return {
    classification: 'unselected',
    onsetVal: null,
    onsetUnit: 'hours',
    onsetRangeHours: null,
    // LKW instant (ms) when onset came from the Encounter; elapsed time is then
    // computed live from it. Any manual timing entry clears it.
    onsetAnchorMs: null,
    age: 'unselected',
    nihss: 'unselected',
    // Untestable (UN) and bulk-zeroed items of an imported Encounter NIHSS total; any manual NIHSS entry resets both.
    nihssUntestable: 0,
    nihssBulkZero: 0,
    aspects: 'unselected',
    gcs: 'unselected',
    // Scores at presentation (the NIHSS for MINUTE and TESTED, the GCS for MINUTE), never
    // inferred from current Encounter scores (or from the generic screener NIHSS/GCS).
    minutePresentationNihss: 'unselected',
    minutePresentationGcs: 'unselected',
    preMrs: 'unselected',
    currentMrs: 'unselected',
    vessel: 'unselected',
    etiology: 'unselected',
    ichLocation: 'unselected',
    volume: 'unselected',
    ichVolume: 'unselected',
    // Display value of the "anticoagulant at onset" fact. Selecting it writes
    // the derived OAC/exclusion facts; the engine never reads this field.
    anticoagulant: 'unselected',
    statin: 'unselected',
    language: 'unselected',
    rehab: 'unselected',
    self_consent: 'unselected',
    availability_54w: 'unselected',
    ueWeakness: 'unselected',
    unilateralSymptomatic: 'unselected',
    anteriorCirculation: 'unselected',
    presentedWithin24h: 'unselected',
    afibHistory: 'unselected',
    afOrFlutterHistory: 'unselected',
    takingOac: 'unselected',
    abcd2: 'unselected',
    antithromboticSoc: 'unselected',
    exclusions: {},
    // The last Encounter import: its source (none once a classification choice ended it),
    // the user's latest answers and the standing conflicts (applyEncounterPrefill, answerFacts).
    imported: null
  };
}

export function onsetToHours(onsetVal, onsetUnit) {
  if (typeof onsetVal !== 'number' && (typeof onsetVal !== 'string' || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(onsetVal.trim()))) return null;
  const value = Number(onsetVal);
  const factor = onsetUnit === 'hours' ? 1 : onsetUnit === 'days' ? 24 : onsetUnit === 'months' ? 720 : null;
  if (!Number.isFinite(value) || value < 0 || typeof factor !== 'number') return null;
  const hours = value * factor;
  return Number.isFinite(hours) ? hours : null;
}

// Elapsed hours from an Encounter LKW anchor at nowMs, or null when the state is
// not anchored or no valid clock is supplied (the stored snapshot is used then).
export function anchoredOnsetHours(state, nowMs) {
  const anchor = state?.onsetAnchorMs;
  // Only instants a Date can represent (±8.64e15 ms); anything else is not an anchor.
  const instant = ms => typeof ms === 'number' && Number.isFinite(new Date(ms).getTime());
  if (!instant(anchor) || !instant(nowMs) || nowMs < anchor) return null;
  return (nowMs - anchor) / 3600000;
}

export function buildScreenerParams(state, nowMs = null) {
  const live = anchoredOnsetHours(state, nowMs);
  const rawHours = live !== null ? live : onsetToHours(state.onsetVal, state.onsetUnit);
  const rangeValid = state.onsetRangeHours == null || validOnsetRange(state.onsetRangeHours, rawHours);
  const onsetHours = rangeValid ? rawHours : null;
  const onsetDays = onsetHours === null ? null : onsetHours / 24.0;
  const onsetMonths = onsetDays === null ? null : onsetDays / 30.0;

  const p = {
    classification: state.classification,
    onsetHours,
    onsetRangeHours: rangeValid ? state.onsetRangeHours : null,
    onsetDays,
    onsetMonths,
    age: state.age,
    nihss: state.nihss,
    aspects: state.aspects,
    gcs: state.gcs,
    minutePresentationNihss: state.minutePresentationNihss,
    minutePresentationGcs: state.minutePresentationGcs,
    preMrs: state.preMrs,
    currentMrs: state.currentMrs ?? 'unselected',
    vessel: state.vessel,
    etiology: state.etiology,
    ichLocation: state.ichLocation,
    volume: state.volume,
    ichVolume: state.ichVolume ?? 'unselected',
    statin: state.statin,
    language: ['english', 'spanish', 'other'].includes(state.language) ? state.language : state.language === true ? 'english' : state.language === false ? 'other' : 'unselected',
    rehab: ['yes', 'none'].includes(state.rehab) ? state.rehab : state.rehab === true ? 'yes' : state.rehab === false ? 'none' : 'unselected',
    self_consent: state.self_consent,
    availability_54w: state.availability_54w,
    exUeWeakness: state.ueWeakness,
    unilateralSymptomatic: state.unilateralSymptomatic,
    anteriorCirculation: state.anteriorCirculation,
    presentedWithin24h: state.presentedWithin24h,
    afibHistory: state.afibHistory,
    // AF establishes this broader ASPIRE criterion; absent AF does not exclude flutter.
    // Not while an Encounter import's conflict over it stands: it stays unknown until answered.
    afOrFlutterHistory: typeof state.afOrFlutterHistory === 'boolean' ? state.afOrFlutterHistory : state.afibHistory === true && !conflictStands(state, 'afOrFlutterHistory') ? true : 'unselected',
    takingOac: state.takingOac,
    abcd2: state.abcd2,
    antithromboticSoc: state.antithromboticSoc
  };

  const ex = state.exclusions || {};
  ALL_EXCLUSION_IDS.forEach((id) => {
    p[id] = typeof ex[id] === 'boolean' ? ex[id] : null;
  });
  for (const [id, broader] of Object.entries(BROADER_EXCLUSION)) if (ex[id] === true) p[broader] = true;
  if (state.ichLocation === 'thalamic' || state.ichLocation === 'infratentorial') p.exMidbrain = true;

  return p;
}

export function evaluateTrialEligibility(trial, p) {
  const unscreened = (status, reason) => ({ status, matchedCriteria: [], pendingCriteria: [], exclusionReasons: [reason], sourceGaps: trial.sourceGaps || [] });
  if (trial.status === 'closed') return unscreened('closed', 'Study is closed to enrollment');
  if (trial.status === 'placeholder') return unscreened('placeholder', 'Incomplete study profile in source; screening not possible');
  if (!['enrolling', 'soon'].includes(trial.status)) return unscreened('closed', 'Enrollment status is unknown or inactive; confirm with the study team');
  const criteria = trial.eligibility?.criteria || [];
  const exclusions = trial.eligibility?.exclusions || [];
  // recordedOnly: a recorded fact can exclude; while unanswered, the item stays in manualPending.
  const askedExclusions = exclusions.filter(c => !c.recordedOnly);
  const failed = criteria.filter(c => evaluateCriterion(c, p) === false);
  const hits = exclusions.filter(c => evaluateCriterion(c, p) === true);
  const tooEarly = c => c.field?.startsWith('onset') && typeof p[c.field] === 'number' &&
    ((c.operator === '>=' && p[c.field] < c.value) || (c.operator === '>' && p[c.field] <= c.value) || (c.operator === 'between' && p[c.field] < c.value[0]));
  const futureWindow = failed.length > 0 && failed.every(tooEarly) && hits.length === 0;
  const pendingCriteria = [
    ...criteria.filter(c => evaluateCriterion(c,p) === null).map(pendingText),
    ...askedExclusions.filter(c => evaluateCriterion(c,p) === null).map(c => c.pendingLabel || `Confirm exclusion absent: ${c.error || c.field}`),
    // A shared refiner answer (e.g. 'Pregnancy: absent') can leave a study-specific part open.
    ...exclusions.filter(c => c.residualPending && evaluateCriterion(c,p) === false).map(c => c.residualPending),
    ...(trial.eligibility?.manualPending || [])
  ].filter(Boolean);
  // Every stored profile is a partial summary. Neither absence of a modeled
  // exclusion nor metadata verification establishes complete eligibility.
  pendingCriteria.push(GENERIC_CONFIRMATION);
  const matchedCriteria = criteria.filter(c => evaluateCriterion(c,p) === true).map(c => c.operator === 'or' ? getActiveBranch(c,p)?.label : formatLabel(c.matchedLabel,p,c.field)).filter(Boolean);
  // Tri-state for studies that are not excluded: a potential match only when no
  // modeled criterion or exclusion is unknown. Neither state is definitive
  // eligibility; unmodeled registry items always remain to confirm.
  const unknownModeledCount = criteria.filter(c => evaluateCriterion(c,p) === null).length + askedExclusions.filter(c => evaluateCriterion(c,p) === null).length;
  return {
    status: hits.length || (failed.length && !futureWindow) ? 'excluded' : (trial.status === 'soon' || futureWindow) ? 'soon' : 'pending',
    // A patient before the study window is different from a registry that is
    // not yet recruiting. Preserve both facts when they happen together.
    beforeWindow: futureWindow,
    notYetEnrolling: trial.status === 'soon',
    matchedCriteria: [...new Set(matchedCriteria)],
    pendingCriteria: [...new Set(pendingCriteria)],
    exclusionReasons: [...failed.filter(c => !futureWindow).map(c => c.error), ...hits.map(c => c.error)].filter(Boolean),
    failedFields: [...failed.map(c => c.field || 'pathway'), ...hits.map(c => c.field)],
    sourceGaps: trial.sourceGaps || [],
    unknownModeledCount,
    completeness: unknownModeledCount === 0 ? 'potential-match' : 'insufficient-information'
  };
}

export function isTrialPotentiallyActive(trial, p) {
  if (!['enrolling', 'soon'].includes(trial.status)) return false;
  const res = evaluateTrialEligibility(trial, p);
  return res.status !== 'excluded';
}

// Exclusion items the refiner asks about: those of screened studies that the
// other facts leave possible. The copied summary reports answers to these only.
export function refinerItems(state, nowMs = null) {
  const p = buildScreenerParams({ ...state, exclusions: {} }, nowMs);
  const active = screenerTrials.filter(trial => !trial.referenceOnly && isTrialPotentiallyActive(trial, p)).map(trial => trial.acronym);
  return EXCLUSION_ITEMS.filter(item => item.classifications.includes(state.classification) && item.trials.some(id => active.includes(id)));
}

export function patientTimeCategory(onsetDays) {
  if (typeof onsetDays !== 'number' || !Number.isFinite(onsetDays) || onsetDays < 0) return 'unknown';
  if (onsetDays <= 1) return 'hyperacute';
  if (onsetDays > 1 && onsetDays <= 30) return 'acute_subacute';
  return 'subacute_chronic';
}

export function getTimeSortingScore(trialCategory, patientCategory) {
  if (patientCategory === 'unknown') return 0;
  if (patientCategory === 'hyperacute') {
    if (trialCategory === 'hyperacute') return 3;
    if (trialCategory === 'acute_subacute') return 2;
    return 1;
  } else if (patientCategory === 'acute_subacute') {
    if (trialCategory === 'acute_subacute') return 3;
    if (trialCategory === 'subacute_chronic') return 2;
    return 1;
  }
  if (trialCategory === 'subacute_chronic') return 3;
  if (trialCategory === 'acute_subacute') return 2;
  return 1;
}

function sortListByTime(list, patientCategory) {
  list.forEach((item, idx) => { item.originalIndex = idx; });
  list.sort((a, b) => {
    const scoreA = getTimeSortingScore(a.trial.timeCategory, patientCategory);
    const scoreB = getTimeSortingScore(b.trial.timeCategory, patientCategory);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.originalIndex - b.originalIndex;
  });
  return list;
}

// Reference-only profiles (criteria tables / Database) are never screened.
// nowMs drives the live elapsed time of an Encounter-anchored onset; staleImport
// (true, or the caution to print) marks a summary whose imported Encounter facts have since changed.
export function evaluateAll(state, trials = screenerTrials, nowMs = null, { staleImport = false } = {}) {
  const ready = CLASSIFICATIONS.includes(state.classification);
  const params = buildScreenerParams(state, nowMs);
  const buckets = { eligible: [], pending: [], soon: [], excluded: [], closed: [], incomplete: [] };

  if (ready) {
    trials.filter(trial => !trial.referenceOnly).forEach((trial) => {
      const r = evaluateTrialEligibility(trial, params);
      const item = { trial, status: r.status, beforeWindow: r.beforeWindow || false, notYetEnrolling: r.notYetEnrolling || false, matchedCriteria: r.matchedCriteria, pendingCriteria: r.pendingCriteria, exclusionReasons: r.exclusionReasons || [], failedFields: r.failedFields || [], sourceGaps: r.sourceGaps || [], completeness: r.completeness || 'insufficient-information', unknownModeledCount: r.unknownModeledCount ?? null };
      if (r.status === 'placeholder') buckets.incomplete.push(item);
      else buckets[r.status].push(item);
    });
  }

  const timeCategory = patientTimeCategory(params.onsetDays);
  Object.keys(buckets).forEach(k => sortListByTime(buckets[k], timeCategory));

  return { ready, params, timeCategory, ...buckets, briefingNote: ready ? buildBriefingNote(state, buckets, nowMs, { staleImport }) : '' };
}

// Not-excluded candidates split by completeness. 'eligible' is never produced
// by the engine; it is kept with potential matches for safety only.
export const potentialMatches = results => [...(results?.eligible || []), ...(results?.pending || []).filter(item => item.completeness === 'potential-match')];
export const insufficientInformation = results => (results?.pending || []).filter(item => item.completeness !== 'potential-match');

/* ── Display helpers shared by the UI and the copied summary ───────── */

// Shown on the screen and in the copied summary once the imported Encounter facts have changed;
// the second when the Encounter diagnosis is now one with no screener facts to reapply.
export const STALE_IMPORT_NOTE = 'Caution: the Encounter facts changed after import; reapply before relying on this screen.';
export const STALE_UNMODELED_NOTE = 'Caution: the Encounter diagnosis changed after import to one this screener does not model; reset the screen or choose a classification.';
export const SCREEN_CAVEAT = 'First-pass registry screen — confirm full criteria, local activation and consent.';
export const NOT_MET_TEXT = 'Does not meet documented criteria';

// Registry check dates are stated as one date only when they are all the same;
// otherwise as the oldest-to-newest range, so no listed study looks newer than it is.
export function registryCheckLabel(dates) {
  const sorted = [...new Set((dates || []).filter(d => typeof d === 'string' && d))].sort();
  if (!sorted.length) return '';
  return sorted.length === 1 ? `registry checked ${sorted[0]}` : `registry checked ${sorted[0]} to ${sorted[sorted.length - 1]}`;
}

// Whole days between an ISO check date and the viewer's local calendar day.
// Invalid input, or a device clock before the check, gives null (no age shown).
export function registryCheckAgeDays(checkDate, nowMs) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof checkDate === 'string' ? checkDate : '');
  if (!match || typeof nowMs !== 'number' || !Number.isFinite(nowMs)) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const checked = Date.UTC(year, month - 1, day);
  const parsed = new Date(checked);
  if (parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  const today = new Date(nowMs);
  const days = (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - checked) / 86400000;
  return Number.isInteger(days) && days >= 0 ? days : null;
}
export function registryCheckAgeText(checkDate, nowMs) {
  const days = registryCheckAgeDays(checkDate, nowMs);
  return days === null ? '' : days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`;
}
// The engine appends this to every result; the page states it once instead.
export const GENERIC_CONFIRMATION = 'Full registry/protocol, local activation and consent confirmation required';

export function phaseLabel(metadata = {}) {
  if (metadata.studyType === 'OBSERVATIONAL') return 'Observational';
  const phase = String(metadata.phase || '');
  if (!phase) return '';
  if (phase === 'NA') return 'Phase N/A';
  return 'Phase ' + phase.replace(/PHASE/g, '').split(/[/,\s]+/).filter(Boolean).join('/');
}

// A profile the maintainer marked recruiting before its registry record says so (noted in its sourceGaps).
const aheadOfRegistry = trial => trial.status === 'enrolling' && Boolean(trial.externalMetadata?.registryStatus) && trial.externalMetadata.registryStatus !== 'RECRUITING';

// A local study-team check (recorded with its date) overrides the registry wording for this site only.
export const LOCAL_STATUS_LABELS = { pending: 'Not yet open locally (registry: recruiting)', not_enrolling: 'Not enrolling locally (registry: recruiting)' };
export const localStatus = trial => LOCAL_STATUS_LABELS[trial?.externalMetadata?.localActivationStatus] ? trial.externalMetadata.localActivationStatus : null;

// The note's exceptions name only the markings that appear among the listed studies.
const statusNote = items => {
  const ahead = items.some(item => aheadOfRegistry(item.trial)), local = items.some(item => localStatus(item.trial));
  if (!ahead && !local) return 'Statuses are overall registry statuses at that check; local site activation is not confirmed.';
  const marks = [ahead && '"registry not yet updated"', local && '"locally" (dated local study-team check)'].filter(Boolean).join(' or ');
  return `Statuses are overall registry statuses at that check, except where marked ${marks}; local site activation is otherwise not confirmed.`;
};

export function enrollmentLabel(trial, result) {
  // Registry status is the overall study status; a dated local check is labelled as local.
  const local = localStatus(trial);
  if (local) return LOCAL_STATUS_LABELS[local];
  if (result?.notYetEnrolling || trial.status === 'soon') return 'Not yet recruiting (registry)';
  if (result?.beforeWindow) return 'Before study window';
  if (trial.status === 'enrolling') return aheadOfRegistry(trial) ? 'Recruiting (registry not yet updated)' : 'Recruiting (registry)';
  if (trial.status === 'closed') return trial.externalMetadata?.registryStatus === 'ACTIVE_NOT_RECRUITING' ? 'Not enrolling (active, not recruiting)' : 'Not enrolling';
  return 'Status unverified';
}

export const toConfirm = result => (result?.pendingCriteria || []).filter(line => line !== GENERIC_CONFIRMATION);
// A study for a different stroke type is not a useful "not met" entry.
export const relevantNotMet = excluded => (excluded || []).filter(item => !(item.failedFields || []).includes('classification'));

// Classification names, shared with the screener's buttons.
export const CLASSIFICATION_NOTE_LABELS = {
  ischemic: 'Ischemic stroke',
  tia: 'TIA',
  ich: 'Hemorrhage (ICH)'
};

// The preset band that holds onsetHours, in the band's own words ("24 h–7 days" → "24 h–7 days from LKW").
const onsetNoteLabel = onsetHours => ONSET_PRESETS.find(b => b.rangeHours[1] === null || onsetHours <= b.rangeHours[1]).name + ' from LKW';

// Local wall time as the notes print it ("YYYY-MM-DD HH:MM"); a UTC offset is
// added when that local time repeats, or when its offset differs from the one
// at `ref`, so times across a daylight-saving change agree with the interval.
const wallTime = (ms, ref) => formatRecordedInstant(new Date(ms).toISOString().slice(0, 16) + 'Z', ref);

export function onsetSummary(state, nowMs = null, staleImport = false) {
  const { onsetHours, onsetRangeHours } = buildScreenerParams(state, nowMs);
  if (onsetHours === null) return 'LKW unknown';
  if (Array.isArray(onsetRangeHours)) return onsetNoteLabel(onsetHours) + ' (selected range)';
  const exact = onsetHours < 48 ? onsetHours.toFixed(1) + ' h' : onsetHours < 24 * 60 ? (onsetHours / 24).toFixed(1) + ' d' : (onsetHours / 24 / 30).toFixed(1) + ' mo';
  if (anchoredOnsetHours(state, nowMs) !== null) {
    // Clock times alone on the same local day; dates as well when midnight lies between them.
    const [lkw, asOf] = [state.onsetAnchorMs, nowMs].map(ms => wallTime(ms, nowMs));
    const from = lkw.slice(0, 10) === asOf.slice(0, 10) ? 11 : 0;
    return `LKW ${exact} (Encounter LKW${staleImport ? ' at import' : ''} ${lkw.slice(from)}, as of ${asOf.slice(from)})`;
  }
  return 'LKW ' + exact;
}

// Screened profiles that test a fact for this classification. A profile or
// or-branch whose classification rule excludes it does not count.
export function studiesUsing(field, classification, trials = screenerTrials) {
  const p = { classification };
  const allows = list => list.every(c => c.field !== 'classification' || evaluateCriterion(c, p));
  const reads = c => c.operator === 'or' ? c.branches.some(b => allows(b.criteria) && b.criteria.some(reads)) : c.field === field;
  return trials.filter(t => !t.referenceOnly && ['enrolling', 'soon'].includes(t.status) && allows(t.eligibility.criteria) &&
    [...t.eligibility.criteria, ...t.eligibility.exclusions].some(reads)).map(t => t.acronym);
}

export const YES_NO = [['true', 'Yes'], ['false', 'No']];
// Facts only some studies test, in display order: [state key, label, whole-number
// maximum or options]. Booleans are unknown/yes/no; lists offer the values the criteria test.
const STUDY_FACT_FIELDS = [
  ['minutePresentationNihss', 'NIHSS at presentation', 42],
  ['minutePresentationGcs', 'GCS at presentation', 15],
  ['presentedWithin24h', 'Presented to the study hospital ≤24 h from LKW'],
  // Documented AF also establishes it when this is left unanswered.
  ['afOrFlutterHistory', 'Non-valvular AF or atrial flutter'],
  ['unilateralSymptomatic', 'Unilateral symptoms'],
  ['ueWeakness', 'Upper-limb motor deficit'],
  ['self_consent', 'Able to self-consent'],
  ['language', 'Fluent language', [['english', 'English'], ['spanish', 'Spanish'], ['other', 'Neither']]],
  ['currentMrs', 'Current mRS', 6],
  ['availability_54w', 'Available for the 54-week study'],
  ['rehab', 'Inpatient rehab, stay ≥5 nights expected', [['yes', 'Yes'], ['none', 'No']]],
  ['abcd2', 'ABCD2 score', 7],
  ['antithromboticSoc', 'Guideline antithrombotic therapy (aspirin, clopidogrel and/or ticagrelor)']
];
// Each classification offers the facts its screened profiles read: [key, label, spec, studies].
export const STUDY_FACTS = Object.fromEntries(CLASSIFICATIONS.map(cls => [cls, STUDY_FACT_FIELDS
  .map(([key, label, spec = YES_NO]) => [key, label, spec, studiesUsing(key === 'ueWeakness' ? 'exUeWeakness' : key, cls)]).filter(fact => fact[3].length)]));
const KEY_FACTS = {
  ischemic: ['age', 'nihss', 'preMrs', 'aspects', 'vessel', 'afibHistory', 'takingOac'],
  tia: ['age', 'afibHistory', 'takingOac'],
  ich: ['age', ...(studiesUsing('nihss', 'ich').length ? ['nihss'] : []), ...(studiesUsing('gcs', 'ich').length ? ['gcs'] : []), 'preMrs', 'ichLocation', 'ichVolume', 'anticoagulant', 'statin', 'afibHistory']
};
// Facts each classification shows a control for. Facts outside this set are
// neither shown nor printed, so the copied summary matches the screen.
export const VISIBLE_FACTS = Object.fromEntries(CLASSIFICATIONS.map(cls => [cls, [...KEY_FACTS[cls], ...STUDY_FACTS[cls].map(([key]) => key)]]));
// An Encounter import's conflict over a fact (imported.conflicts) stands until the user answers that fact.
export const conflictStands = (state, key) => key in (state.imported?.conflicts || {});
// Standing conflicts this screen shows the fact for (an exclusion only while the refiner asks it).
export function conflictNote(state, nowMs = null) {
  const cls = state.classification, asked = refinerItems(state, nowMs);
  const names = Object.keys(state.imported?.conflicts || {}).map(key => {
    const item = EXCLUSION_ITEMS.find(entry => entry.id === key);
    return (item ? asked.includes(item) : VISIBLE_FACTS[cls]?.includes(key)) && (item?.label || FIELD_TEXT[key]);
  }).filter(Boolean);
  return names.length ? `Encounter and screener entries differed: ${names.join('; ')}. Exclusions are set to present, other answers to unknown; confirm them.` : '';
}

const RESTARTED = { onsetVal: null, onsetRangeHours: null, onsetUnit: 'hours', onsetAnchorMs: null, anticoagulant: 'unselected', takingOac: 'unselected' };
// Choosing a classification restarts timing, exclusions and the anticoagulant
// answer, and returns every fact the new screen hides to unknown. It also ends
// the Encounter import (no source, so never stale): every other fact shows the
// user's own answer (imported.answers), so nothing imported outlives its staleness
// tracking. The click answers nothing, so a conflict over a fact the new screen
// still shows stands: unknown and listed, its answer kept for the next import of this
// classification to weigh (an import of another classification starts a clean screen). NIHSS provenance follows the NIHSS.
export function withClassification(state, classification) {
  const initial = createInitialScreenerState(), own = state.imported?.answers || state, conflicts = { ...state.imported?.conflicts };
  const shown = key => VISIBLE_FACTS[classification].includes(key.startsWith('nihss') ? 'nihss' : key) && !(key in RESTARTED);
  for (const key in conflicts) if (!shown(key)) delete conflicts[key];
  const next = { ...state, ...Object.fromEntries([...new Set(Object.values(VISIBLE_FACTS).flat()), 'nihssUntestable', 'nihssBulkZero'].map(key => [key, shown(key) && key in own && !(key in conflicts) ? own[key] : initial[key]])),
    ...RESTARTED, classification, exclusions: {}, imported: null };
  const { exclusions, imported, ...answers } = next;
  for (const key in conflicts) answers[key] = own[key];
  return Object.keys(conflicts).length ? { ...next, imported: { source: null, answers, conflicts } } : next;
}

// "NIHSS 7 (excludes 2 untestable items; 3 items set to 0 by bulk entry, not individually
// scored)": the provenance of an Encounter total travels with it.
const itemCount = (n, kind = '') => `${n} ${kind}item${n === 1 ? '' : 's'}`;
export const untestableNote = (count, bulk = 0) => {
  const notes = [count > 0 && `excludes ${itemCount(count, 'untestable ')}`, bulk > 0 && `${itemCount(bulk)} set to 0 by bulk entry, not individually scored`].filter(Boolean);
  return notes.length ? ` (${notes.join('; ')})` : '';
};

// Numeric facts (third element) print the value the criteria read; an entry
// they reject is printed as entered and marked unknown, never as a used fact.
const INPUT_TEXT = [
  ['age', v => 'age ' + v, 1],
  ['nihss', (v, s) => 'NIHSS ' + v + untestableNote(s?.nihssUntestable, s?.nihssBulkZero), 1],
  ['gcs', v => 'GCS ' + v, 1],
  ['preMrs', v => 'pre-mRS ' + v, 1],
  ['aspects', v => 'ASPECTS ' + v, 1],
  ['vessel', v => 'occlusion ' + valueText(v)],
  ['ichLocation', v => 'location ' + valueText(v)],
  ['ichVolume', v => 'volume ' + v + ' mL', 1],
  ['anticoagulant', v => 'anticoagulant at onset: ' + ({ none: 'none', doac: 'DOAC', lmwh: 'LMWH', vka: 'warfarin/VKA' }[v] || v)],
  ['takingOac', v => v ? 'on OAC at index event' : 'not on OAC at index event'],
  ['afibHistory', v => v ? 'atrial fibrillation' : 'no atrial fibrillation'],
  ['statin', v => v ? 'statin at onset' : 'no statin at onset']
];

// Plain-text summary for a note or a research-coordinator message. It carries
// only what the screener was told plus the resulting groups and reasons.
export function buildBriefingNote(state, buckets, nowMs = null, { staleImport = false } = {}) {
  const { eligible = [], pending = [], soon = [], excluded = [] } = buckets;
  const cls = CLASSIFICATION_NOTE_LABELS[state.classification] || String(state.classification || '').toUpperCase();
  const visible = VISIBLE_FACTS[state.classification] || [];
  // Language and rehab print as the engine reads them (legacy booleans are mapped).
  const { language, rehab } = buildScreenerParams(state), shown = { ...state, language, rehab };
  const inputs = [cls, onsetSummary(state, nowMs, staleImport), ...INPUT_TEXT.filter(([key]) => visible.includes(key) && !missing(shown[key])).map(([key, text, numeric]) => {
    const read = numeric ? numericFact(key, shown[key]) : shown[key];
    return read === null ? text(shown[key]) + ' (invalid entry; treated as unknown)' : text(read, state);
  }),
  // Study-specific facts print as "label: the option chosen" (or the number read).
  ...(STUDY_FACTS[state.classification] || []).filter(([key]) => !missing(shown[key])).map(([key, label, spec]) => {
    const v = shown[key], read = typeof spec === 'number' ? numericFact(key, v) : spec.find(([value]) => value === String(v))?.[1];
    return `${/^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label}: ${read ?? v + ' (invalid entry; treated as unknown)'}`;
  })];
  // Only answers the refiner shows (assessments that can still affect a listed study) are reported.
  const asked = refinerItems(state, nowMs);
  const recorded = asked.filter(item => typeof state.exclusions?.[item.id] === 'boolean').map(item => `${item.label}: ${state.exclusions[item.id] ? 'present' : 'absent'}`);
  const checkLabel = registryCheckLabel([...eligible, ...pending, ...soon].map(item => item.trial.externalMetadata?.verificationDate));
  const head = item => {
    const m = item.trial.externalMetadata || {};
    // The status label carries one reason at a time, so a study that is both before its window and
    // not yet recruiting names the second here.
    return `- ${item.trial.acronym} (${m.nct || 'no NCT'}) · ${enrollmentLabel(item.trial, item)}${phaseLabel(m) ? ' · ' + phaseLabel(m) : ''} · window ${item.trial.enrollmentWindowText}${item.beforeWindow && item.notYetEnrolling ? ' · before study window' : ''}`;
  };

  const lines = ['TRIAL SCREEN — first pass' + (checkLabel ? ` (${checkLabel})` : ''), staleImport === true ? STALE_IMPORT_NOTE : staleImport, conflictNote(state, nowMs),
    statusNote([...eligible, ...pending, ...soon]), 'Inputs: ' + inputs.join(' · ')].filter(Boolean);
  if (recorded.length) lines.push('Exclusions recorded: ' + recorded.join('; '));
  lines.push('Anything not listed was not entered and remains unknown.', '');

  // `registry`: only a candidate carries its registry link into the copied note, so the note stays
  // readable for the groups a coordinator is not acting on today (trials-2026-10-21).
  const group = (title, detail, items, unknownCount, registry = true) => {
    lines.push(`${title} (${items.length}) — ${detail}`);
    if (!items.length) lines.push('- None under the entered facts.');
    items.forEach(item => {
      const confirm = toConfirm(item);
      lines.push(head(item) + (unknownCount && item.unknownModeledCount ? ` · ${item.unknownModeledCount} modeled fact${item.unknownModeledCount === 1 ? '' : 's'} unknown` : ''));
      if (confirm.length) lines.push(`  To confirm (${confirm.length}): ${confirm.join('; ')}`);
      lines.push(`  Pathway: ${item.trial.pathway}`);
      if (registry && item.trial.externalMetadata?.registryUrl) lines.push(`  Registry record: ${item.trial.externalMetadata.registryUrl}`);
    });
  };
  const listed = { eligible, pending };
  group('POTENTIAL MATCH', 'every modeled criterion met; not a definitive match', potentialMatches(listed), false);
  lines.push('');
  group('INSUFFICIENT INFORMATION', 'at least one modeled fact unknown', insufficientInformation(listed), true);
  // A Later study renders as a full card on the screen, with what is met, what remains to confirm and
  // the pathway; the copied note carries the same group() detail, so a coordinator reading the note is
  // not told less about a study that opens later than about one listed now.
  if (soon.length) {
    lines.push('');
    group('LATER', 'before window or not yet open', soon, false, false);
  }
  const notMet = relevantNotMet(excluded);
  if (notMet.length) {
    lines.push('', `${NOT_MET_TEXT.toUpperCase()} (${notMet.length})`);
    notMet.forEach(item => lines.push(`- ${item.trial.acronym}: ${item.exclusionReasons.join('; ') || 'modeled criterion not met'}`));
  }
  lines.push('', SCREEN_CAVEAT + ' Screening does not determine treatment eligibility.');
  return lines.join('\n') + '\n';
}

export default evaluateAll;
