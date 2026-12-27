// Encounter-only assessments. Do not use these to rewrite locked institutional
// Protocols. A partial source screen is never a complete treatment determination.
// Sources: AHA/ASA AIS2026 doi:10.1161/STR.0000000000000513 §§4.6–4.7;
// EXTEND doi:10.1056/NEJMoa1813046; WAKE-UP doi:10.1056/NEJMoa1804355.
import { reviewedNumber } from './reviewed-number.js';
import { computeLKWCountdown } from './calculators-extended.js';
import { encounterClockTimestamp } from './encounter-timeline.js';

export function numericInput(value, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = reviewedNumber(value);
  return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

export function documentedExamScore(note = {}, calculatedScore, examComplete = false) {
  // An explicit invalid entry requires correction; it cannot revive a prior exam.
  if (note.nihss !== null && note.nihss !== undefined && !['number', 'string'].includes(typeof note.nihss)) return null;
  if (note.nihss !== null && note.nihss !== undefined && String(note.nihss).trim() !== '') {
    return numericInput(note.nihss, { min: 0, max: 42, integer: true });
  }
  return examComplete ? numericInput(calculatedScore, { min: 0, max: 42, integer: true }) : null;
}

export function calculatorField(values = {}, key, encounterValue, sync) {
  // A deliberate clear is data. It must not fall through to a patient value.
  return Object.hasOwn(values, key) ? values[key] : (sync ? encounterValue ?? '' : '');
}

export const hoursSince = (value, now) => {
  const clock = computeLKWCountdown(value, new Date(now).getTime());
  return clock ? (new Date(now).getTime() - new Date(value).getTime()) / 3600000 : null;
};

// The Encounter perfusion screen uses the EXTEND trial thresholds. These differ
// from the institutional Protocols CTP thresholds (core <50 mL, ratio >=1.2,
// mismatch >=10 mL) and from TRACE-III (core <70 mL, ratio >=1.8, mismatch >=15 mL).
export const EXTEND_PERFUSION_SOURCE = 'EXTEND thresholds: core <70 mL, mismatch ratio >1.2, mismatch volume >10 mL, NIHSS 4-26, premorbid mRS <2, 4.5-9 h from last known well or within 9 h of the sleep midpoint';
export function evaluateWakeUpScreen(note = {}, now = new Date()) {
  const workflow = note.wakeUpStrokeWorkflow || {};
  const core = numericInput(note.coreVolume ?? note.ctpStructured?.coreVolume, { min: 0 });
  // This field represents total hypoperfused volume, not the already-subtracted mismatch.
  const hypoperfusion = numericInput(note.penumbraVolume ?? note.ctpStructured?.penumbraVolume, { min: 0 });
  const mismatchVolume = core !== null && hypoperfusion !== null && hypoperfusion >= core ? hypoperfusion - core : null;
  const directRatio = numericInput(note.mismatchRatio ?? note.ctpStructured?.mismatchRatio, { min: 0 });
  const ratio = core !== null && core > 0 && hypoperfusion !== null ? hypoperfusion / core : directRatio;
  const ratioMet = core === 0 && hypoperfusion > 10 ? true : ratio !== null && ratio > 1.2;
  const age = numericInput(note.age, { min: 18, max: 120 });
  const nihss = documentedExamScore(note);
  const mrs = numericInput(note.premorbidMRS, { min: 0, max: 6, integer: true });
  const discoveryHours = hoursSince(encounterClockTimestamp(note, 'discovery'), now);
  const onsetHours = note.lkwUnknown ? null : hoursSince(encounterClockTimestamp(note, 'lkw'), now);
  const midpointHours = hoursSince(workflow.sleepMidpoint, now);
  // EXTEND timed wake-up stroke from the sleep midpoint (≤9 h); a recorded midpoint qualifies even when a bedtime LKW is entered.
  const withinExtendTime = (midpointHours !== null && midpointHours <= 9) || (note.lkwUnknown !== true && onsetHours !== null && onsetHours >= 4.5 && onsetHours <= 9);
  const perfusionCoreOk = core !== null && core < 70;
  const perfusionMismatchVolOk = mismatchVolume !== null && mismatchVolume > 10;
  const common = age !== null && nihss !== null && note.ctHemorrhageStatus === 'absent';
  const autoExtend = common && nihss >= 4 && nihss <= 26 && mrs !== null && mrs < 2 && withinExtendTime && perfusionCoreOk && ratioMet && perfusionMismatchVolOk;
  // Reviewing extent is distinct from documenting a qualifying extent. Legacy
  // review attestations must not imply the AHA/ASA MRI lesion-size criterion.
  // Unknown onset, or a known LKW (e.g. bedtime) beyond 4.5 h with symptoms recognized on waking (AHA/ASA 2026).
  const unwitnessedOrWakeUp = note.lkwUnknown === true || onsetHours !== null && onsetHours > 4.5;
  const autoWakeUp = common && age <= 80 && nihss <= 25 && unwitnessedOrWakeUp && discoveryHours !== null && discoveryHours <= 4.5 && workflow.dwi?.positiveForLesion === true && workflow.flair?.noMarkedHyperintensity === true && workflow.mriLesionExtentReviewed === true && workflow.dwiLesionUnderOneThirdMCA === true;
  return { perfusionSource: EXTEND_PERFUSION_SOURCE, wakeUpApplicable: unwitnessedOrWakeUp ? true : onsetHours !== null ? false : null, wakeUpEligible: autoWakeUp, extendEligible: autoExtend, manualWakeUp: false, manualExtend: false, autoWakeUp, autoExtend, withinExtendTime, discoveryHours, midpointHours, perfusionCoreOk, perfusionRatioOk: ratioMet, perfusionMismatchVolOk, perfusion: { coreVolume: core, penumbraVolume: hypoperfusion, mismatchVolume, mismatchRatio: ratio }, status: autoWakeUp || autoExtend ? 'partial-source-screen-met' : 'incomplete-or-not-met' };
}

// Encounter-only WAKE-UP population check, kept separate from evaluateWakeUpScreen (whose output feeds the
// treatment screen and the Protocols projection). WAKE-UP (NCT01525290) excluded pre-stroke disability
// (mRS >1); a missing or invalid mRS does not meet it. Returns null when the MRI screen is not met or mRS is 0-1.
export function wakeUpPremorbidGap(note = {}, now = new Date()) {
  if (!evaluateWakeUpScreen(note, now).wakeUpEligible) return null;
  const mrs = numericInput(note.premorbidMRS, { min: 0, max: 6, integer: true });
  if (mrs !== null && mrs <= 1) return null;
  return mrs === null
    ? 'WAKE-UP MRI, recognition-time, age and NIHSS criteria are documented, but pre-stroke mRS is not documented; WAKE-UP enrolled only pre-stroke mRS 0–1. Document baseline function before relying on this partial screen.'
    : `WAKE-UP MRI, recognition-time, age and NIHSS criteria are documented, but pre-stroke mRS ${mrs} is outside the WAKE-UP population (mRS 0–1); this partial source screen is not met. Individualized specialist review is required; this is not a contraindication.`;
}
// A sleep midpoint lies between LKW and waking. A recorded one outside them is a date or AM/PM slip, which could open the
// 9 h perfusion window by mistake. '' when it fits or cannot be checked.
export function sleepMidpointIssue(note = {}, now = new Date()) {
  const midpoint = hoursSince(note.wakeUpStrokeWorkflow?.sleepMidpoint, now), lkw = note.lkwUnknown ? null : hoursSince(encounterClockTimestamp(note, 'lkw'), now), discovery = hoursSince(encounterClockTimestamp(note, 'discovery'), now);
  return midpoint === null ? '' : lkw !== null && midpoint > lkw ? 'precedes LKW' : discovery !== null && midpoint < discovery ? 'follows symptom discovery' : '';
}
// The WAKE-UP MRI and recognition-time criteria documented and only a population limit (age 18–80, NIHSS ≤25, pre-stroke
// mRS 0–1) not met: the limit is named, so nobody looks for a missing MRI entry. null in every other case. Age above 80
// and NIHSS above 25 also fail evaluateWakeUpScreen itself, so every surface that reports that screen reads this as well
// (the case-bar dose hold, the Encounter imaging-selected line and the exported note), not only the IVT line. The limits
// belong to the trial; the 2026 recommendation (ais-2026-100, COR 2a, B-R) states none of them. `limits` and `guideline`
// are the parts, for the surfaces that compose their own sentence; `text` is the sentence the IVT line shows.
export function wakeUpPopulationGap(note = {}, now = new Date()) {
  const age = numericInput(note.age, { min: 18, max: 120 }), nihss = documentedExamScore(note), mrs = numericInput(note.premorbidMRS, { min: 0, max: 6, integer: true });
  const limits = [age > 80 && `age ${age} is above the WAKE-UP limit (80)`, nihss > 25 && `NIHSS ${nihss} is above the WAKE-UP limit (25)`, mrs > 1 && `pre-stroke mRS ${mrs} is outside the WAKE-UP population (0–1)`].filter(Boolean);
  if (!limits.length || !evaluateWakeUpScreen({ ...note, ...(age > 80 ? { age: 80 } : {}), ...(nihss > 25 ? { nihss: 25 } : {}) }, now).wakeUpEligible) return null;
  const guideline = `AHA/ASA 2026 (COR 2a, LOE B-R) ${age > 80 || nihss > 25 ? 'sets no such' : 'states no baseline'} limit`;
  return { limits, guideline, text: `MRI mismatch and recognition time are documented; ${limits.join('; ')}. ${guideline}: individualize with the stroke team.` };
}

// Drug-class review, not a pharmacokinetic estimate of thrombolysis eligibility.
// Activase label §2.1; ESO IVT2021 anticoagulant recommendations.
// `encounter`, here and in the functions below, is the Encounter's own reading (screens, safety list, case bar, notes). The
// Protocols projection never sets it, so that tab keeps the drug names and sentences it was reviewed with.
const ANTICOAGULANT = /\b(?:apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|lixiana|warfarin|coumadin|jantoven|heparin|enoxaparin|lovenox|dalteparin|fragmin|tinzaparin|fondaparinux|arixtra)\b/i;
const ENCOUNTER_ANTICOAGULANT = /\b(?:nadroparin|argatroban|bivalirudin|angiomax|betrixaban|bevyxxa|phenprocoumon|acenocoumarol)\b/i;
// What the record may call the agent selected as the exposure; any other name is another anticoagulant.
const SELECTED_AGENT = {
  apixaban: /\b(?:apixaban|eliquis)\b/gi, rivaroxaban: /\b(?:rivaroxaban|xarelto)\b/gi, dabigatran: /\b(?:dabigatran|pradaxa)\b/gi, edoxaban: /\b(?:edoxaban|savaysa|lixiana)\b/gi,
  warfarin: /\b(?:warfarin|coumadin|jantoven)\b/gi, heparin: /\bheparin\b/gi, lmwh: /\b(?:low[- ]molecular[- ]weight heparin|enoxaparin|lovenox|dalteparin|fragmin|tinzaparin|nadroparin)\b/gi,
  other: /\b(?:fondaparinux|arixtra|argatroban|bivalirudin|angiomax|betrixaban|bevyxxa|phenprocoumon|acenocoumarol)\b/gi
};
export function documentedIvtContext(note = {}, encounter = false) {
  const medications = typeof note.medications === 'string' ? note.medications : '';
  // A name in free text prompts reconciliation; it does not establish ingestion,
  // dose, recency, or anticoagulant activity (including negated/history mentions).
  const medicationReconciliation = ANTICOAGULANT.test(medications) || encounter && ENCOUNTER_ANTICOAGULANT.test(medications);
  return { medicationReconciliation, pregnancy: note.pregnancyStroke === true };
}
// The checklist items an anticoagulant exposure answers, one per drug class.
export const ANTICOAGULANT_ITEMS = ['warfarinElevatedINR', 'recentDOAC', 'recentHeparin'];
// An anticoagulant named in the medication record that the exposure entry, which holds one agent, does not cover: any name
// beside "None" or no entry, another agent's name beside a recorded one.
export const uncoveredAnticoagulant = (note = {}) => documentedIvtContext(SELECTED_AGENT[note.lastDOACType] ? { medications: String(note.medications || '').replace(SELECTED_AGENT[note.lastDOACType], '') } : note, true).medicationReconciliation;

export function assessAnticoagulantExposure(note = {}, now = new Date(), encounter = false) {
  const drug = note.lastDOACType;
  const result = (status, reason) => ({ status, recent: status === 'block', note: ` (${reason})`, reason });
  if (!drug && encounter && documentedIvtContext(note, true).medicationReconciliation) return result('unknown', 'The medication record names an anticoagulant, but exposure is not assessed');
  if (drug === 'none' && documentedIvtContext(note, encounter).medicationReconciliation) return result('review', 'The medication record mentions an anticoagulant despite the no-anticoagulant selection. Reconcile actual use, dose and timing; text matching cannot determine exposure or clearance');
  if (drug === 'none') return result('none', 'No anticoagulant use explicitly documented');
  if (!drug) return result('unknown', 'Anticoagulant exposure not assessed');
  const elapsed = hoursSince(note.lastDOACDose, now);
  if (drug === 'warfarin') {
    const inr = numericInput(note.inr, { min: 0.1 });
    return inr === null ? result('unknown', 'Document current INR') : inr > 1.7 ? result('block', 'INR above 1.7') : result('review', 'INR alone does not establish IVT eligibility');
  }
  if (drug === 'heparin') {
    const ptt = numericInput(note.ptt, { min: 1 });
    return ptt === null ? result('unknown', 'UFH exposure requires a current aPTT and dose/time review') : ptt > 40 ? result('block', 'aPTT above 40 seconds') : result('review', 'Review UFH dose, timing and assay; no DOAC clearance model applies');
  }
  if (drug === 'lmwh') {
    if (!['therapeutic', 'prophylactic'].includes(note.anticoagulantDoseIntent) || elapsed === null) return result('unknown', 'Document LMWH dose intent and valid last-dose time');
    if (note.anticoagulantDoseIntent === 'therapeutic' && elapsed < 24) return result('block', 'Therapeutic LMWH within 24 hours');
    return result('review', 'LMWH requires dose-, renal- and timing-specific IVT review');
  }
  if (['apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'].includes(drug)) {
    return result('review', elapsed === null ? 'DOAC timing unknown; drug-specific laboratory and specialist assessment required' : 'Review actual dose, timing, renal function and drug-specific assays; estimated clearance does not establish IVT eligibility');
  }
  return result('review', 'Use an agent-specific anticoagulant and coagulation assessment');
}

// Entered coagulation values above the IVT thresholds (platelets <100 K/µL,
// INR >1.7, aPTT >40 s, PT >15 s; AHA/ASA AIS guideline / institutional list)
// require review even when no anticoagulant or checklist item is recorded.
// A platelet entry of 2000 or more is read as per-µL and converted to K/µL.
export function ivtLabConcerns(note = {}) {
  const concerns = [];
  const platelets = numericInput(note.plateletCount, { min: 0 });
  if (platelets !== null) {
    // 1,000–1,999 is ambiguous (thrombocytosis in K/µL, or severe thrombocytopenia typed per µL): ask for units.
    if (platelets >= 1000 && platelets < 2000) concerns.push(`platelet entry ${platelets}: confirm units (K/µL or per µL)`);
    else {
      const thousands = platelets >= 2000 ? platelets / 1000 : platelets;
      if (thousands < 100) concerns.push(`platelets ${Number(thousands.toPrecision(6))} K/µL (<100)`);
    }
  }
  const inr = numericInput(note.inr, { min: 0.1 });
  if (inr !== null && inr > 1.7) concerns.push(`INR ${inr} (>1.7)`);
  const ptt = numericInput(note.ptt, { min: 1 });
  if (ptt !== null && ptt > 40) concerns.push(`aPTT ${ptt} s (>40)`);
  const pt = numericInput(note.pt, { min: 1 });
  if (pt !== null && pt > 15) concerns.push(`PT ${pt} s (>15)`);
  return concerns;
}

// Entered values that bear on an IVT checklist answer. A conflict means the value
// contradicts a "No" answer; a review signal needs an individual answer. Neither
// answers an item: bulk "No" skips both, and only conflicts raise an alert.
// Thresholds mirror ivtLabConcerns, the checklist labels and assessAnticoagulantExposure.
export const ACE_INHIBITOR = /\b(?:(?:benaze|capto|enala|fosino|lisino|moexi|perindo|quina|rami|trandola|zofeno|cilaza|imida)pril(?:at)?|zestril|prinivil|vasotec|lotensin|altace|accupril)\b/i;
const ANTI_AMYLOID = /\b(?:lecanemab|leqembi|donanemab|kisunla|aducanumab|aduhelm)\b/i;
// Named antiplatelet agents (generic and common US brand names; "ASA" is the usual aspirin abbreviation).
const ANTIPLATELET = /\b(?:aspirin|asa|clopidogrel|plavix|ticagrelor|brilinta|prasugrel|effient|dipyridamole|aggrenox|cilostazol|pletal)\b/i;
export function safetyChecklistSignals(note = {}, now = new Date(), details = {}, aspects = '') {
  const signals = {};
  const flag = (id, reason, conflict = true) => { if (!signals[id] || conflict && !signals[id].conflict) signals[id] = { reason, conflict }; };
  if (['present', 'uncertain'].includes(note.ctHemorrhageStatus)) flag('currentICH', `CT hemorrhage review: ${note.ctHemorrhageStatus}`);
  const [sbp, dbp] = String(note.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
  if (sbp !== null && sbp >= 185 || dbp !== null && dbp >= 110) flag('severeUncontrolledHTN', `BP ${note.presentingBP}`, false);
  const platelets = numericInput(note.plateletCount, { min: 0 });
  const plateletsK = platelets === null ? null : platelets >= 2000 ? platelets / 1000 : platelets;
  if (platelets !== null && platelets >= 1000 && platelets < 2000) flag('lowPlatelets', `platelets ${platelets} [units unconfirmed: K/µL or per µL]`);
  else if (plateletsK !== null && plateletsK < 100) flag('lowPlatelets', `platelets ${Number(plateletsK.toPrecision(6))} K/µL`);
  const inr = numericInput(note.inr, { min: 0.1 }), pt = numericInput(note.pt, { min: 1 }), ptt = numericInput(note.ptt, { min: 1 });
  const drug = note.lastDOACType;
  const coagulation = [inr !== null && inr > 1.7 && `INR ${inr}`, pt !== null && pt > 15 && `PT ${pt} s`].filter(Boolean);
  if (drug === 'warfarin' && (coagulation.length || ptt !== null && ptt > 40)) flag('warfarinElevatedINR', `warfarin with ${[...coagulation, ptt !== null && ptt > 40 && `aPTT ${ptt} s`].filter(Boolean).join(', ')}`);
  else if (coagulation.length) flag('knownBleedingDiathesis', coagulation.join(', '));
  if (drug === 'warfarin' && inr === null && pt === null) flag('warfarinElevatedINR', 'warfarin exposure; current INR not documented', false);
  if (ptt !== null && ptt > 40) flag('elevatedAPTT', `aPTT ${ptt} s`);
  const glucose = numericInput(note.glucose, { min: 1 });
  if (glucose !== null && glucose < 50) flag('lowGlucose', `glucose ${glucose} mg/dL`);
  if (glucose !== null && glucose > 400) flag('highGlucose', `glucose ${glucose} mg/dL`);
  const since = hoursSince(note.lastDOACDose, now);
  const elapsed = since !== null && since >= 0 ? since : null;
  if (['apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'].includes(drug) && (elapsed === null || elapsed < 48)) flag('recentDOAC', elapsed === null ? `${drug} with no valid last-dose time` : `${drug} ${Math.floor(elapsed)} h ago`);
  if (drug === 'lmwh') {
    const intent = note.anticoagulantDoseIntent;
    if (intent === 'therapeutic' && elapsed !== null && elapsed < 24) flag('recentHeparin', `therapeutic LMWH ${Math.floor(elapsed)} h ago`);
    else if (intent !== 'prophylactic' && (intent !== 'therapeutic' || elapsed === null)) flag('recentHeparin', 'LMWH dose intent or last-dose time not documented', false);
  }
  if (drug === 'heparin') flag('recentHeparin', ptt === null ? 'UFH exposure; aPTT not documented' : `UFH exposure; aPTT ${ptt} s`, false);
  if (drug === 'other') flag('medicationReconciliation', 'unspecified anticoagulant', false);
  // Beside "None" or no entry, a name that the shared list lacks contradicts a "No": the Protocols card does not hold for it.
  const recorded = drug && drug !== 'none';
  if (uncoveredAnticoagulant(note)) {
    const reason = `medication record names an${recorded ? 'other' : ''} anticoagulant`;
    flag('medicationReconciliation', reason, !recorded && !documentedIvtContext(note).medicationReconciliation);
    // The fill button leaves the drug-class items to the clinician (safety-prefill.js), so the bulk "No" does too.
    for (const id of ANTICOAGULANT_ITEMS) flag(id, reason, false);
  }
  // Entries elsewhere in the Encounter that answer checklist items (bulk "No" must not overwrite them).
  const context = details?.specialContext;
  if (context === 'Infective endocarditis') flag('infectiveEndocarditis', 'additional care context: infective endocarditis');
  if (context === 'Pregnancy / postpartum') flag('pregnancy', 'additional care context: pregnancy / postpartum', false);
  if (context === 'Multiple contexts') { flag('infectiveEndocarditis', 'multiple care contexts recorded', false); flag('pregnancy', 'multiple care contexts recorded', false); }
  if (details?.seizureAtOnset === 'yes') flag('seizureAtOnset', 'seizure observed at onset');
  if (ANTI_AMYLOID.test(note.medications || '')) flag('lecanemab', 'medication record names an anti-amyloid therapy');
  if (ACE_INHIBITOR.test(note.medications || '')) flag('aceInhibitor', 'medication record names an ACE inhibitor');
  if (ANTIPLATELET.test(note.medications || '')) flag('dualAntiplatelet', 'medication record names an antiplatelet');
  // A low ASPECTS and a baseline disability bear on these items, so each asks for its own answer; neither holds anything.
  // The limits are a design choice: AHA/ASA 2026 names no ASPECTS limit for IVT; ESO 2021 (PMID 33817340) suggests considering
  // it only in selected cases when early ischemic change is extensive (for example, ASPECTS below 7).
  const score = numericInput(aspects, { min: 0, max: 10, integer: true }), baseline = numericInput(note.premorbidMRS, { min: 0, max: 5, integer: true });
  if (score !== null && score <= 5) for (const id of ['largeInfarct', 'extensiveHypoattenuation']) flag(id, `reviewed ASPECTS ${score}`, false);
  if (baseline !== null && baseline >= 2) flag('preexistingDisability', `baseline mRS ${baseline}`, false);
  return signals;
}
// "No" to Pregnancy is right for a postpartum patient, and no checklist item asks about that state, so the safety summary
// says what is left to confirm. It holds nothing.
export const postpartumCue = (note = {}, details = {}) => {
  const recorded = details?.specialContext === 'Pregnancy / postpartum' ? 'Care context is pregnancy / postpartum' : details?.specialContext === 'Multiple contexts' && numericInput(details.postpartumDays, { min: 0 }) !== null && 'Days postpartum are recorded';
  return recorded && note.tnkContraindicationChecklist?.pregnancy === false ? `${recorded} and Pregnancy is answered No: confirm postpartum status, days since delivery and obstetric input.` : '';
};
// The note with each "No" that an entered value contradicts read as "Yes" (the same note when none is), so the Encounter
// IVT screen and the case-bar dose hold exactly as a "Yes" would. The Protocols projection reads the answers as given.
export function contradictedAsYes(note = {}, now = new Date(), details = {}) {
  const checklist = note.tnkContraindicationChecklist || {}, signals = safetyChecklistSignals(note, now, details);
  const ids = Object.keys(signals).filter(id => signals[id].conflict && checklist[id] === false);
  return ids.length ? { ...note, tnkContraindicationChecklist: { ...checklist, ...Object.fromEntries(ids.map(id => [id, true])) } } : note;
}

// The Protocols banner shows only an IVT result that requires review, so `encounter` guards the sentences that would change it.
export function evaluateVideoTreatment({ note = {}, clock, aspects, pcAspects, massEffect, critical = [], now = new Date(), encounter = false } = {}) {
  const pending = reason => ({ eligible: false, confidence: 'low', reason });
  const review = reason => ({ eligible: false, confidence: 'medium', reviewRequired: true, reason });
  const matched = reason => ({ eligible: true, confidence: 'medium', reason });
  const age = numericInput(note.age, { min: 0, max: 120 });
  const nihss = documentedExamScore(note);
  const hours = note.lkwUnknown !== true && clock && !clock.futureWarning && clock.label !== 'Discovery' ? numericInput(clock.total, { min: 0 }) : null;
  const mrs = numericInput(note.premorbidMRS, { min: 0, max: 6, integer: true });
  const wake = evaluateWakeUpScreen(note, now);
  const exposure = assessAnticoagulantExposure(note, now, encounter);
  const bpParts = typeof note.presentingBP === 'string' ? note.presentingBP.trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/) : null;
  const systolic = numericInput(bpParts?.[1], { min: 40, max: 350 });
  const diastolic = numericInput(bpParts?.[2], { min: 20, max: 250 });
  const glucose = numericInput(note.glucose, { min: 1, max: 2000 });
  // What the clinician has written but this screen cannot read: an entry the Encounter accepts but that falls
  // outside the range parsed here (SBP above 350, DBP above 250), a pair whose systolic is not above its
  // diastolic, or a glucose outside 1-2000 mg/dL. An empty entry is not unreadable: it is still to be filled in.
  const written = value => typeof value === 'string' && value.trim() !== '';
  const unreadable = [
    written(note.presentingBP) && (systolic === null || diastolic === null || systolic <= diastolic) ? `BP ${note.presentingBP.trim()}` : '',
    written(note.glucose) && glucose === null ? `glucose ${note.glucose.trim()}` : ''
  ].filter(Boolean);
  const pcScore = numericInput(pcAspects, { min: 0, max: 10, integer: true });
  // A completed-review attestation cannot erase a separately documented concern.
  // Relative factors trigger specialist review, never a permanent exclusion label.
  const checklist = note.tnkContraindicationChecklist || {};
  const context = documentedIvtContext(note, encounter);
  const concernKeys = ['currentICH', 'intracranialTumor', 'aorticDissection', 'activeInternalBleeding', 'giMalignancy', 'sahPresentation', 'infectiveEndocarditis', 'acuteSevereTBI', 'severeUncontrolledHTN', 'lowPlatelets', 'warfarinElevatedINR', 'knownBleedingDiathesis', 'priorICH', 'vascularMalformation', 'pregnancy', 'recentStroke', 'recentHeadTrauma', 'recentIntracranialSurgery', 'recentMajorSurgery', 'recentGIGUBleeding', 'recentArterialPuncture', 'recentLumbarPuncture', 'recentHeparin', 'recentDOAC', 'abnormalCoagUnknown', 'preexistingDisability', 'acutePericarditis', 'unrupturedAneurysm10mm', 'largeInfarct', 'extensiveHypoattenuation', 'cerebralMicrobleeds', 'lecanemab', 'lowGlucose', 'highGlucose', 'elevatedAPTT', 'severeRenalFailure'];
  const recordedConcern = concernKeys.some(key => checklist[key] === true) || context.pregnancy || !encounter && context.medicationReconciliation || checklist.medicationReconciliation === true;
  const malformedConcern = concernKeys.some(key => checklist[key] !== undefined && typeof checklist[key] !== 'boolean');
  const labs = ivtLabConcerns(note);
  const outsideStandardWindow = note.lkwUnknown !== true && hours !== null && hours > 4.5 && !wake.wakeUpEligible && !wake.extendEligible;
  // Every AHA/ASA 2026 IVT recommendation ends 24 h after LKW, 9 h after LKW or the sleep midpoint, or 4.5 h after recognition.
  const beyond24h = 'More than 24 h from LKW: outside every AHA/ASA 2026 IVT window unless symptoms were recognized ≤4.5 h ago (MRI mismatch) or the sleep midpoint was ≤9 h ago (perfusion mismatch).';
  // Rounded up: 4 h 31 min never reads as "4.5 h ... is outside the standard 4.5 h window".
  const windowNote = !outsideStandardWindow ? '' : hours > 24 ? ` ${beyond24h}` : ` ${(Math.ceil(Number((hours * 10).toFixed(6))) / 10).toFixed(1)} h from LKW is outside the standard 4.5 h window; IVT only through an imaging-selected extended-window pathway.`;
  const gap = encounter && !wake.extendEligible ? wakeUpPopulationGap(note, now) : null, populationGap = gap && { ...pending(gap.text), caution: true };
  const midpointIssue = encounter && wake.extendEligible && !wake.wakeUpEligible && !(hours !== null && hours <= 4.5) && sleepMidpointIssue(note, now);
  // BP or glucose can be corrected; the missing imaging pathway of an unknown onset cannot, so the same line names it.
  const onsetNote = encounter && note.lkwUnknown === true && !wake.wakeUpEligible && !wake.extendEligible && !populationGap ? ' Onset is unknown: IVT also needs the MRI/recognition or perfusion/sleep-midpoint pathway.' : '';
  let tnk = pending('Complete onset, examination, imaging and contraindication assessment.');
  if (labs.length) tnk = review(`Entered laboratory value${encounter ? `${labs.length > 1 ? 's need' : ' needs'} review against` : labs.length > 1 ? 's exceed' : ' exceeds'} the IVT coagulation thresholds: ${labs.join('; ')}. Clinician review is required before any IVT decision; do not proceed from this partial screen.`);
  else if (critical.length || exposure.status === 'block' || ['ich', 'sah'].includes(note.diagnosisCategory) || note.tnkAutoBlocked === true || note.infectiveEndocarditis === true || recordedConcern || malformedConcern) tnk = review('A recorded contraindication, relative risk factor or contradictory checklist entry requires clinician review; do not proceed from this partial screen. Relative/correctable factors are not permanent exclusions, and the review attestation does not override them.');
  // An anticoagulant named in the record holds the screen as before, but it is no recorded contraindication: the Encounter
  // says what the anticoagulant entries still need.
  else if (encounter && context.medicationReconciliation) tnk = { ...pending(`${exposure.reason}. ${SELECTED_AGENT[note.lastDOACType] && uncoveredAnticoagulant(note) ? 'The medication record also names another anticoagulant. ' : ''}Resolve the anticoagulant assessment before an IVT decision.`), caution: true };
  else if (note.diagnosisCategory !== 'ischemic') tnk = pending('Confirm the working ischemic-stroke diagnosis and reconcile any alternative diagnosis before applying this partial screen. Diagnostic uncertainty alone is not a permanent IVT contraindication.');
  else if (note.ctHemorrhageStatus === 'present') tnk = review('Reviewed imaging shows hemorrhage: IVT is contraindicated. Reconcile the working diagnosis and use the hemorrhage pathway.');
  else if (age === null || age < 18) tnk = pending(age === null ? 'Document age.' : 'Pediatric stroke: use the pediatric specialist pathway; adult IVT criteria do not apply.');
  else if (nihss === null || typeof note.disablingDeficit !== 'boolean') tnk = pending(nihss === null ? 'Document a complete NIHSS and whether the residual deficit is disabling.' : 'Document whether the residual deficit is disabling.');
  // The guideline answer for a non-disabling deficit does not wait for the full checklist.
  else if (note.disablingDeficit === false) tnk = review('Non-disabling deficit documented: IVT is not recommended for mild non-disabling stroke (AHA/ASA 2026 COR 3: No Benefit, LOE B-R). Reassess disability and use the appropriate antithrombotic pathway.');
  // Extended-window IVT needs the same prerequisites, so they come first; past 4.5 h from a known
  // LKW with no imaging-selected screen met, each prompt also states the window.
  else if (note.ctHemorrhageStatus !== 'absent') tnk = pending(`Confirm that reviewed imaging excludes hemorrhage.${windowNote}`);
  else if (note.ivtContraindicationsReviewed !== true) tnk = pending(`Complete the IVT contraindication review.${windowNote}`);
  // A population gap waits for the BP, glucose and anticoagulant prompts, as it does with an unknown LKW.
  else if (outsideStandardWindow && !populationGap) tnk = pending(hours > 24 ? beyond24h : 'Outside the standard IVT window. A complete imaging-selected, drug-specific pathway is required.');
  // A value the clinician has recorded that this screen cannot read (outside the range it parses, or a
  // transposed pair such as 150/200) holds the dose and asks for a correction. Before this, an unreadable
  // entry fell through to the waiting branch below, so the higher the BP, the less the app held.
  else if (unreadable.length) tnk = review(`Correct the recorded ${unreadable.join(' and ')}: IV thrombolysis is held until ${unreadable.length > 1 ? 'they are' : 'it is'} readable.`);
  else if (systolic === null || diastolic === null || glucose === null) tnk = pending('Document valid current BP and glucose in mg/dL; an attestation does not fill missing measurements.');
  else if (systolic >= 185 || diastolic >= 110 || glucose < 50 || glucose > 400) tnk = review(`Correct ${encounter ? [(systolic >= 185 || diastolic >= 110) && `BP ${systolic}/${diastolic} (must be below 185/110 before IVT)`, (glucose < 50 || glucose > 400) && `glucose ${glucose} mg/dL (50–400 for IVT)`].filter(Boolean).join(' and ') : 'the recorded BP or severe glucose derangement'} and reassess persistent deficits before an IVT decision; no eligibility is inferred from this screen.${onsetNote}`);
  else if (exposure.status !== 'none') tnk = { ...pending(exposure.reason + '. Resolve the anticoagulant assessment before an IVT decision.'), caution: exposure.status === 'review' };
  else if (populationGap) tnk = populationGap;
  else if (midpointIssue) tnk = { ...pending(`Sleep midpoint ${midpointIssue}: review the recorded dates and times before relying on the perfusion screen.`), caution: true };
  else if (note.lkwUnknown === true) tnk = pending(wake.wakeUpEligible || wake.extendEligible ? `Imaging-selected partial screen met. ${wake.wakeUpEligible ? '' : 'AHA/ASA 2026 grades perfusion-selected IVT only for patients ineligible for EVT (COR 2a, LOE B-R). '}Confirm the complete source pathway, drug-specific evidence and EVT plan with the stroke team; this is not standard-window TNK eligibility.` : 'Onset is unknown. Discovery time is not LKW; complete the MRI/recognition or perfusion/sleep-midpoint pathway.');
  else if (hours === null) tnk = pending('Document a valid known-onset/LKW time; future times require correction.');
  else if (hours <= 4.5) tnk = matched(`Known-onset standard-window screen: ${hours.toFixed(1)} h, documented disabling deficit and NIHSS ${nihss}. Clinician confirmation of complete IVT eligibility is required.`);
  else tnk = pending(wake.wakeUpEligible ? 'WAKE-UP partial MRI screen met (DWI-FLAIR mismatch, DWI lesion <1/3 MCA, within 4.5 h of symptom recognition). Confirm the complete pathway, drug and EVT plan; do not infer routine TNK eligibility.' : 'EXTEND partial imaging/time screen met. AHA/ASA 2026 grades this window only for patients ineligible for EVT (COR 2a, LOE B-R). Review drug-specific IVT evidence, full exclusions and EVT plan; do not infer routine TNK eligibility.');
  const vessels = Array.isArray(note.vesselOcclusion) ? note.vesselOcclusion : [];
  const proximal = vessels.some(v => ['ICA', 'M1'].includes(v)), assessedAspects = numericInput(aspects, { min: 0, max: 10, integer: true });
  const massEffectText = massEffect === false ? 'mass effect recorded as absent' : 'confirm mass effect on imaging';
  // PMID 42127389 (NEJM, May 14, 2026). The guideline searched to March 2025, SVIN 2026 (PMID 42404835) to February 2026.
  const mevoTrial = 'ORIENTAL-MeVO (China, May 2026, after both literature searches; NIHSS ≥6, ≤24 h): mRS 0–2 58.6% with EVT vs 46.6% without, sICH 4.7 vs 2.2%.';
  let evt = pending('Document vessel imaging, age, complete NIHSS, baseline function and time.');
  if (['ich', 'sah', 'mimic', 'cvt'].includes(note.diagnosisCategory) || note.ctHemorrhageStatus === 'present' || checklist.currentICH === true) evt = review('The recorded diagnosis or hemorrhage finding conflicts with the modeled ischemic EVT pathway; urgent specialist reconciliation is required.');
  else if (note.diagnosisCategory !== 'ischemic' || note.ctHemorrhageStatus !== 'absent' || critical.length) evt = pending('Confirm ischemic diagnosis, reviewed hemorrhage-negative imaging and resolution of critical clinical concerns before applying the partial EVT screen.');
  else if (age !== null && age < 18) evt = pending('Pediatric occlusion: urgent pediatric neurointerventional review with age-specific imaging/expertise criteria. Adult recommendation tiers do not apply.');
  else if (vessels.length === 1 && vessels[0] === 'None') evt = review('Vessel imaging is recorded as showing no occlusion. Reconcile the imaging and clinical assessment; this partial screen has no EVT target.');
  else if (age === null || nihss === null || mrs === null || hours === null) evt = pending('Adult EVT assessment incomplete: age, NIHSS, premorbid mRS and valid LKW-based interval are required. Unknown onset still warrants urgent expert imaging review.');
  else if (hours > 24) evt = review('Beyond the modeled 24-hour window: individualized urgent neurointerventional review; this screen cannot determine benefit.');
  // AHA/ASA 2026 grades prestroke mRS 2 (2a) and 3–4 (2b) only for ICA/M1 within 6 h with NIHSS ≥6 and ASPECTS ≥6
  // (ais-2026-118/-119); a tier is cited only inside those criteria. An undocumented vessel keeps the vessel prompt.
  else if (vessels.length && mrs > 1) {
    const covered = mrs <= 4 && hours <= 6 && proximal;
    evt = covered && nihss >= 6 && assessedAspects === null ? pending('Document assessed ASPECTS.') : review(covered && nihss >= 6 && assessedAspects >= 6
      ? `Premorbid mRS ${mrs}: per AHA/ASA 2026, EVT ${mrs === 2 ? 'is reasonable (COR 2a, LOE B-NR)' : 'might be reasonable (COR 2b, LOE B-NR)'} for ICA/M1 occlusion within 6 h with NIHSS ≥6 and ASPECTS ≥6; confirm individualized goals.`
      : `Premorbid mRS ${mrs}: ${covered ? 'outside the AHA/ASA 2026 prestroke mRS 2–4 criteria (ICA/M1 within 6 h, NIHSS ≥6, ASPECTS ≥6)' : `no AHA/ASA 2026 recommendation covers this baseline disability${mrs > 4 ? '' : ' with this vessel or time window'}`}; individualized neurointerventional review. Disability is not an automatic exclusion.`);
  } else if (vessels.includes('Basilar')) evt = pcScore === null ? pending('Basilar occlusion: document assessed pc-ASPECTS and brainstem infarct extent.') : nihss >= 10 && pcScore >= 6 ? matched('Basilar occlusion partial guideline screen met: within 24 h, NIHSS ≥10, premorbid mRS 0–1 and pc-ASPECTS ≥6. Confirm full specialist assessment.') : nihss >= 6 && pcScore >= 6 ? review('Basilar occlusion, NIHSS 6–9 with pc-ASPECTS ≥6: EVT benefit within 24 h is not well established (AHA/ASA 2026, COR 2b, B-R); individual neurointerventional review.') : review('Basilar occlusion outside the modeled strong-recommendation tier; individual neurointerventional review.');
  else if (proximal) {
    if (nihss < 6) evt = review('Low-NIHSS proximal occlusion (NIHSS <6): no AHA/ASA 2026 recommendation. MILD-MT (China, open-label, small core with large mismatch, ≤24 h) favored EVT: mRS 0–1 69.4 vs 50.0%, serious procedural complications 13.2%. Assess disability, deterioration and current trials urgently.');
    else if (assessedAspects === null) evt = pending('Document assessed ASPECTS.');
    else if (aspects >= 6) evt = matched('Adult ICA/M1 partial guideline screen met: within 24 h, NIHSS ≥6, ASPECTS ≥6 and premorbid mRS 0–1. Confirm the complete clinical/imaging assessment.');
    // Window-specific large-core tiers: ais-2026-114 (≤6 h, ASPECTS 3–10, COR 1, no age criterion), -117 (≤6 h, ASPECTS 0–2,
    // age <80, no significant mass effect, 2a), -116 (6–24 h, ASPECTS 3–5, age <80, no significant mass effect, COR 1).
    else if (hours <= 6 && aspects >= 3) evt = review('ICA/M1 within 6 h, NIHSS ≥6, ASPECTS 3–5, premorbid mRS 0–1: covered by the AHA/ASA 2026 ASPECTS 3–10 recommendation (COR 1, LOE A), which has no age criterion; confirm the complete assessment with the neurointerventional team.');
    else if (massEffect === true && age < 80 && (hours <= 6 || aspects >= 3)) evt = review(`ICA/M1 ${hours <= 6 ? 'within 6 h, ASPECTS 0–2' : 'at 6–24 h, ASPECTS 3–5'}, significant mass effect recorded: outside the AHA/ASA 2026 COR ${hours <= 6 ? '2a' : '1'} criteria (age <80, no significant mass effect); individualized neurointerventional review.`);
    else if (hours <= 6) evt = review(age < 80 ? `ICA/M1 within 6 h, ASPECTS 0–2: EVT is reasonable only with age <80, NIHSS ≥6, premorbid mRS 0–1 and no significant mass effect (AHA/ASA 2026 COR 2a, LOE B-R); ${massEffectText}.` : 'ICA/M1 within 6 h, ASPECTS 0–2, age ≥80: outside the AHA/ASA 2026 COR 2a criteria (age <80); individualized neurointerventional review.');
    else if (aspects >= 3) evt = review(age < 80 ? `ICA/M1 at 6–24 h, ASPECTS 3–5: EVT is recommended only with age <80, NIHSS ≥6, premorbid mRS 0–1 and no significant mass effect (AHA/ASA 2026 COR 1, LOE A); ${massEffectText}.` : 'ICA/M1 at 6–24 h, ASPECTS 3–5, age ≥80: outside the AHA/ASA 2026 COR 1 criteria (age <80); individualized neurointerventional review.');
    else evt = review('ICA/M1 at 6–24 h, ASPECTS 0–2: no AHA/ASA 2026 recommendation covers this core size beyond 6 h; individualized neurointerventional review.');
  } else if (vessels.length === 1 && vessels[0] === 'M2' && note.m2Segment) {
    if (note.m2Segment === 'dominant-proximal' && hours <= 6 && nihss >= 6 && assessedAspects === null) evt = pending('Document assessed ASPECTS.');
    else if (note.m2Segment === 'dominant-proximal') evt = hours <= 6 && nihss >= 6 && assessedAspects >= 6
      ? review('Dominant proximal M2 within 6 h, NIHSS ≥6, ASPECTS ≥6 and premorbid mRS 0–1: EVT is reasonable, though benefit is uncertain (AHA/ASA 2026 COR 2a, LOE B-NR). Confirm with the neurointerventional team.')
      : review('Dominant proximal M2 outside the AHA/ASA 2026 2a criteria (within 6 h, NIHSS ≥6, ASPECTS ≥6): individualized neurointerventional review.');
    else evt = review(`${{ codominant: 'Codominant', nondominant: 'Nondominant', distal: 'Distal' }[note.m2Segment] || 'Nondominant'} M2 occlusion: AHA/ASA 2026 rates EVT COR 3: No Benefit (LOE A); SVIN 2026 says it may be considered (2b) with a disabling deficit and NIHSS ≥6. ${mevoTrial} Discuss with the neurointerventional team.`);
  } else if (vessels.length && vessels.every(vessel => ['M3 / distal', 'ACA', 'PCA'].includes(vessel))) evt = review(`Distal MCA, ACA or PCA occlusion: AHA/ASA 2026 rates EVT COR 3: No Benefit (LOE A); SVIN 2026 also advises against routine EVT, though selected ACA or PCA occlusions may be considered (2b). ${mevoTrial} Confirm segment and disability with the neurointerventional team.`);
  else if (vessels.length) evt = review('Medium/distal or other occlusion: confirm the exact segment/dominance, disability and current evidence with the neurointerventional team.');
  return { tnk, evt };
}

// buildEvtConsentText (an "EVT COMMUNICATION RECORD" built from a note.consentKit) was removed on 2026-12-26: no
// surface ever called it and nothing in the app ever wrote consentKit, so its qualifiers reached neither the screen nor
// any note. The live EVT consent record is state.actions.evtDiscussion / evtConsent / evtConsentTime, printed by
// workspace-state.js as "EVT discussion" and "EVT consent status". Wiring the builder up would have meant adding a
// second place to document the same consent, which in a clinical record is worse than having none; its one unique
// clinical qualifier — verify the circumstances behind a presumed consent basis — now lives on that live entry instead.

// GCS owner structured assessment aid, checked 2026-10-01:
// https://www.glasgowcomascale.org/download-aid/
// The aid's responses in this app's US spelling and grammar, not a verbatim copy: it prints
// "Orientated" and "Obey commands" where these labels read "Oriented" and "Obeys commands". Keep the
// whole list in one spelling — "Localising" beside "Oriented" told a reader the labels were quoted.
export const GCS_RESPONSES = {
  eye: ['None', 'To pressure', 'To sound', 'Spontaneous'],
  verbal: ['None', 'Sounds', 'Words', 'Confused', 'Oriented'],
  motor: ['None', 'Extension', 'Abnormal flexion', 'Normal flexion', 'Localizing', 'Obeys commands']
};
// Do not total an untestable component or impute one.
export function reviewedGcs(items = {}) {
  const eye = numericInput(items.eye, { min: 1, max: 4, integer: true });
  const verbal = numericInput(items.verbal, { min: 1, max: 5, integer: true });
  const motor = numericInput(items.motor, { min: 1, max: 6, integer: true });
  return [eye, verbal, motor].some(v => v === null) ? null : eye + verbal + motor;
}
export function gcsDocumentation(items = {}) {
  const total = reviewedGcs(items);
  const untestable = value => value === 'UN' || value === 'NT';
  const entries = Object.entries(GCS_RESPONSES).map(([key, descriptions]) => {
    const score = numericInput(items[key], { min: 1, max: descriptions.length, integer: true });
    return { key, score: untestable(items[key]) ? 'NT' : score ?? '?', description: untestable(items[key]) ? 'not testable' : score === null ? 'not assessed' : descriptions[score - 1] };
  });
  const limitation = entries.some(entry => entry.score === 'NT') && items.notTestableReason ? `; limitation: ${items.notTestableReason}` : '';
  return `GCS ${entries.map(entry => `${entry.key[0].toUpperCase()}${entry.score === 'NT' ? '(NT)' : entry.score}`).join(' ')}${total === null ? '; total not reported (incomplete or not testable)' : ` = ${total}/15`}; ${entries.map(entry => `${entry.key}: ${entry.description}`).join('; ')}${limitation}`;
}

export function reviewedPhq2(screen = {}) {
  const first = numericInput(screen.phq2_q1, { min: 0, max: 3, integer: true });
  const second = numericInput(screen.phq2_q2, { min: 0, max: 3, integer: true });
  return first === null || second === null ? null : first + second;
}
export function reviewedStopBang(screen = {}) {
  const keys = ['sb_snoring', 'sb_tired', 'sb_observed', 'sb_pressure', 'sb_bmi', 'sb_age', 'sb_neck', 'sb_gender'];
  if (screen.stopBangAssessed !== true || keys.some(key => screen[key] !== undefined && typeof screen[key] !== 'boolean')) return null;
  return keys.filter(key => screen[key] === true).length;
}
export function reviewedTiaDisposition(assessment = {}) {
  const danger = ['persistentDeficit', 'symptomaticCarotidSevere', 'suspectedCardioembolism', 'crescendoOrRecurrent', 'dwiPositive'];
  if (danger.some(key => assessment[key] === true)) return { status: 'urgent', text: 'Urgent stroke-team evaluation and disposition review: a high-risk feature is recorded. This checklist does not independently determine admission or discharge.' };
  if (assessment.assessmentReviewed !== true) return { status: 'incomplete', text: 'Disposition assessment incomplete. Unchecked criteria do not establish low risk; no outpatient clearance is generated.' };
  return { status: 'review', text: 'Risk-feature assessment recorded. Determine disposition using the complete clinical and vascular/cardiac evaluation, workup availability and reliable rapid follow-up; ABCD² alone cannot clear discharge.' };
}
