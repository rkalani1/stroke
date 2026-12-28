// Encounter screens, safety list and notes, 2026-12-25 (encounter audit 07–09, 11, 13–17, 19–22, 24–26, 29, 30, 33, 35, 36,
// 38–42, 44, 45, 47, 48, 50, 51 and v01–v07, in the verified wording). Expected values come from the entries and from the sources quoted here, not from the
// implementation. Synthetic data only.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), archived transcription:
//  ais-2026-98 (COR 1): "tenecteplase 0.25 mg/kg (max 25 mg) or alteplase 0.9 mg/kg (max 90 mg)".
//  ais-2026-100 (COR 2a, B-R): "unknown onset time ... within 4.5 hours of symptom recognition"; no age or NIHSS limit.
//  ais-2026-101 (COR 2a, B-R): "patients ineligible for EVT ... within 4.5–9 hours of last known well or within 9 hours of
//      the midpoint of sleep".
//  ais-2026-102 (COR 2b, B-R): "4.5-24 hours from symptom onset or last known well".
//  ais-2026-116 (COR 1, A): 6–24 h, "age under 80 ... ASPECTS 3-5, and without significant mass effect"; -117 (COR 2a): the
//      same within 6 h for "ASPECTS 0-2".
//  ais-2026-121 (COR 3: No Benefit, A): "proximal nondominant or codominant M2 segment, distal MCA, anterior cerebral
//      artery, or posterior cerebral artery".
// SVIN 2026 (PMID 42404835): routine EVT "is not recommended" for M3/M4, ACA and PCA; selected ACA or PCA may be considered (2b).
// ORIENTAL-MeVO (PMID 42127389, NEJM, May 14, 2026): mRS 0–2 58.6 vs 46.6%, symptomatic ICH 4.7 vs 2.2%.
// WAKE-UP (NCT01525290): age 18–80, NIHSS ≤25, pre-stroke mRS 0–1. SATURN (NCT03936361): "Spontaneous lobar ICH".
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import TiaReadiness from '../src/components/TiaReadiness.jsx';
import AcuteTrialPrompt, { acuteTrialMatches } from '../src/components/AcuteTrialPrompt.jsx';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { safetyAnswersFromEntries } from '../src/clinical/safety-prefill.js';
import { formatWakeUpScreenForExport } from '../src/clinical/wake-up-documentation.js';
import { evaluateDAWN, evaluateDEFUSE3 } from '../src/calculators-extended.js';
import { evaluateVideoTreatment, safetyChecklistSignals } from '../src/encounter-clinical-review.js';
import { encounterHoldCue } from '../src/encounter-overview.js';
import { ivtHold } from '../src/ivt-hold.js';
import { buildSummary, daptAnticoagulationReview, newEncounter, protocolEncounter } from '../src/workspace-state.js';
import * as evaluation from '../src/evidence/screener-eval.js';
import * as prefill from '../src/evidence/screener-prefill.js';

const DAY = '2026-12-25', NOW = new Date(`${DAY}T10:00:00`).getTime();
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
// Ischemic stroke 2 h after LKW, 80 kg, TNK selected, every safety item answered No and reviewed: the IVT screen is met.
const ischemic = (patch = {}) => make({ consultationType: 'video', nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
  note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '08:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true, ...patch.note } });
const ich = (patch = {}) => make({ consultationType: 'video', ...patch, note: { diagnosisCategory: 'ich', age: '71', sex: 'M', weight: '90', premorbidMRS: '1', lkwDate: DAY, lkwTime: '07:30', ctHemorrhageStatus: 'present', lastDOACType: 'none', ...patch.note } });
const lkw = (lkwDate, lkwTime) => ({ lkwDate, lkwTime });
const given = (patch = {}) => ischemic({ decisions: { ivt: 'Recommended' }, ...patch, actions: { administered: true, agentConfirmed: patch.drug || 'TNK', administrationTime: `${DAY}T09:30`, administeredDose: '20', ...patch.actions } });
const decode = html => html.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
const render = (state, now = NOW) => decode(renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />));
const codeView = state => { globalThis.sessionStorage = { getItem: () => 'code', setItem() {} }; try { return render(state).split('data-code-strip')[1].split('id="context"')[0]; } finally { delete globalThis.sessionStorage; } };
// The screen line as "tone: text".
// The row's <p> carries aria-live="off" on its first render, so that a section opening does not read its screens out
// as if they had just changed (src/components/live-region.js); a static render never reaches the render that drops it.
const screen = (kind, state, now) => { const [, tone, text] = new RegExp(`data-tone="(\\w+)"><p[^>]*role="status"><b>${kind}</b> <span>([^<]*(?:<(?!/span)[^<]*)*)</span>`).exec(render(state, now)); return `${tone}: ${text}`; };
const ivt = (state, now) => screen('IVT', state, now), evt = state => screen('EVT', state);
const note = (state, documentFormat = 'consultation', consultationType = 'video', now = NOW) => buildSummary({ ...state, documentFormat, consultationType }, now);
const line = (text, label) => text.split('\n').find(entry => entry.startsWith(`${label}: `))?.slice(label.length + 2);
const FORMATS = ['consultation', 'follow-up', 'progress', 'discharge', 'transfer', 'handoff', 'procedure'];
const MRI = { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true }, mriLesionExtentReviewed: true, dwiLesionUnderOneThirdMCA: true };
const GENERAL = 'A recorded contraindication, relative risk factor or contradictory checklist entry requires clinician review';
const RECONCILE = 'The medication record mentions an anticoagulant despite the no-anticoagulant selection.';

describe('the base patient meets the standard-window screen', () => {
  it('shows the met screen, no hold and a 20 mg dose (0.25 mg/kg)', () => {
    expect(ivt(ischemic())).toMatch(/^value: Known-onset standard-window screen: 2\.0 h/);
    expect(caseSummary(ischemic(), NOW).dose).toMatchObject({ label: 'TNK', value: '20 mg' });
    expect(encounterHoldCue(ischemic(), NOW)).toBeNull();
  });
});

describe('drug names in the medication record (08)', () => {
  const taking = (medications, lastDOACType = 'none') => ischemic({ note: { medications, lastDOACType } });
  it.each(['argatroban infusion', 'bivalirudin', 'Angiomax', 'betrixaban', 'Bevyxxa', 'nadroparin', 'phenprocoumon', 'acenocoumarol'])('"%s" beside an exposure of None holds the dose, whether its checklist item says No or nothing', medications => {
    const state = taking(medications), open = { ...state, note: { ...state.note, tnkContraindicationChecklist: { ...allNo, medicationReconciliation: undefined } } };
    expect(safetyChecklistSignals(state.note, NOW).medicationReconciliation).toEqual({ reason: 'medication record names an anticoagulant', conflict: true });
    expect(ivt(state)).toContain(`caution: ${GENERAL}`);
    expect(caseSummary(state, NOW).dose).toMatchObject({ value: 'Held', detail: 'contradicted answer' });
    expect(encounterHoldCue(state, NOW)).toEqual({ label: 'Contradicted safety answer', target: 'safety-title' });
    // Unanswered: nothing is contradicted, and the Protocols card is not the one that holds.
    expect(ivt(open)).toBe(`caution: ${RECONCILE} Reconcile actual use, dose and timing; text matching cannot determine exposure or clearance. Resolve the anticoagulant assessment before an IVT decision.`);
    expect(caseSummary(open, NOW).dose).toMatchObject({ value: 'Held', detail: 'safety review', title: expect.stringMatching(/^No dose shown\. Anticoagulant exposure — The medication record mentions/) });
    expect(encounterHoldCue(open, NOW)).toEqual({ label: 'Safety review', target: 'safety-title' });
    expect(line(note(state), 'Anticoagulant exposure')).toBe('none documented [medication record names an anticoagulant; reconcile actual use and last dose]');
    expect(daptAnticoagulationReview({ ...state, dapt: { anticoagulationReview: 'none' } }).excluded).toBe(false);
    // The Protocols tab keeps the names it was reviewed with (owner decision).
    expect(protocolEncounter(state, NOW).safetyReviewRequired).toBe(false);
  });
  it('is named while the exposure is not assessed, in ischemic stroke and in ICH', () => {
    for (const state of [taking('apixaban 5 mg', ''), ischemic({ note: { medications: 'argatroban infusion', lastDOACType: '', tnkContraindicationChecklist: { ...allNo, medicationReconciliation: undefined } } })]) expect(ivt(state)).toBe('caution: The medication record names an anticoagulant, but exposure is not assessed. Resolve the anticoagulant assessment before an IVT decision.');
    expect(render(ich({ note: { medications: 'argatroban infusion', lastDOACType: '' } }))).toContain('ICH with anticoagulant exposure in the medication record.');
  });
  it.each(['lecanemab', 'Leqembi', 'donanemab', 'Kisunla', 'aducanumab'])('"%s" contradicts a No to anti-amyloid therapy and holds the dose', medications => {
    const state = taking(medications);
    expect(safetyChecklistSignals(state.note, NOW).lecanemab).toEqual({ reason: 'medication record names an anti-amyloid therapy', conflict: true });
    expect(render(state)).toContain('Entered values contradict a "No" answer: Lecanemab or other anti-amyloid therapy (medication record names an anti-amyloid therapy).');
    expect(caseSummary(state, NOW).dose).toMatchObject({ value: 'Held', detail: 'contradicted answer' });
    expect(protocolEncounter(state, NOW).safetyReviewRequired).toBe(false);
  });
  it.each(['Zestril 10 mg', 'Prinivil', 'Vasotec', 'Lotensin', 'Altace', 'Accupril', 'lisinopril'])('"%s" raises the ACE inhibitor item, which holds nothing', medications => {
    expect(safetyChecklistSignals({ medications }, NOW).aceInhibitor).toEqual({ reason: 'medication record names an ACE inhibitor', conflict: true });
    expect(caseSummary(taking(medications), NOW)).toMatchObject({ aceInhibitor: true, dose: { value: '20 mg' } });
  });
  it('leaves other words alone, "no DOAC" among them', () => {
    for (const medications of ['amlodipine; April visit', 'blood thinner', 'Entresto', 'no DOAC', 'NOAC stopped in 2024']) expect(safetyChecklistSignals({ medications, lastDOACType: 'none' }, NOW)).toEqual({});
  });
});

describe('a recorded anticoagulant is not called a contraindication (14)', () => {
  const warfarin = { lastDOACType: 'warfarin', inr: '1.6', pt: '14', ptt: '32', medications: 'warfarin 5 mg daily' };
  const apixaban = { lastDOACType: 'apixaban', lastDOACDose: '2026-12-23T08:00', medications: 'Eliquis 5 mg twice daily' };
  it('says what the recorded agent still needs, in the screen and on the case bar', () => {
    expect(ivt(ischemic({ note: warfarin }))).toBe('caution: INR alone does not establish IVT eligibility. Resolve the anticoagulant assessment before an IVT decision.');
    expect(ivt(ischemic({ note: apixaban }))).toBe('caution: Review actual dose, timing, renal function and drug-specific assays; estimated clearance does not establish IVT eligibility. Resolve the anticoagulant assessment before an IVT decision.');
    expect(caseSummary(ischemic({ note: warfarin }), NOW).dose).toMatchObject({ value: 'Held', title: 'IVT card held. Anticoagulant exposure — INR alone does not establish IVT eligibility.' });
  });
  it('gives the same tone whether or not the medication record names the agent', () => {
    expect(ivt(ischemic({ note: { ...warfarin, medications: '' } }))).toMatch(/^caution: INR alone/);
  });
  it('adds that the record names another anticoagulant', () => {
    expect(ivt(ischemic({ note: { ...apixaban, medications: 'warfarin 5 mg daily, apixaban' } }))).toContain('eligibility. The medication record also names another anticoagulant. Resolve');
    expect(ivt(ischemic({ note: { ...apixaban, medications: 'on a DOAC (apixaban)' } }))).not.toContain('another anticoagulant');
    expect(ivt(ischemic({ note: { ...warfarin, lastDOACType: 'other', medications: 'argatroban infusion' } }))).not.toContain('another anticoagulant');
  });
  it('keeps the general sentence for a recorded concern or a contradicted answer', () => {
    expect(ivt(ischemic({ note: { ...warfarin, tnkContraindicationChecklist: { ...allNo, priorICH: true } } }))).toContain(GENERAL);
    expect(ivt(ischemic({ note: { ...apixaban, lastDOACDose: `${DAY}T02:00` } }))).toContain(GENERAL);
  });
  it('leaves the Protocols banner as reviewed', () => {
    for (const patch of [warfarin, apixaban]) expect(protocolEncounter(ischemic({ note: patch }), NOW).safetyReviewReason).toContain(GENERAL);
  });
});

describe('a second anticoagulant in the medication record (v01)', () => {
  const answers = (lastDOACType, medications, extra) => safetyAnswersFromEntries(ischemic({ note: { lastDOACType, medications, ...extra } }).note, NOW);
  const ITEMS = ['warfarinElevatedINR', 'recentDOAC', 'recentHeparin'];
  it.each([
    ['warfarin', 'warfarin 5 mg, enoxaparin 80 mg every 12 h', { inr: '1.4', pt: '14', ptt: '30' }], ['none', 'apixaban 5 mg twice daily'], ['none', 'argatroban infusion'],
    ['apixaban', 'apixaban, heparin infusion', { lastDOACDose: '2026-12-22T08:00' }], ['lmwh', 'Lovenox 40 mg, warfarin', { anticoagulantDoseIntent: 'prophylactic' }]
  ])('exposure %s beside "%s": the fill button offers no No for the other agents', (drug, medications, extra) => {
    for (const id of ITEMS) expect(answers(drug, medications, extra)[id]?.value, id).not.toBe(false);
    // Without the second name each settled answer comes back.
    expect(ITEMS.filter(id => answers(drug, drug === 'none' ? '' : drug, extra)[id]?.value === false)).not.toHaveLength(0);
  });
  it('still offers a Yes, which the second name cannot undo', () => {
    expect(answers('apixaban', 'apixaban, warfarin', { lastDOACDose: `${DAY}T02:00` }).recentDOAC).toEqual({ value: true, source: 'apixaban last dose 8 h ago' });
  });
  it('asks for an individual answer and is flagged in every note', () => {
    const state = ischemic({ note: { lastDOACType: 'warfarin', medications: 'warfarin 5 mg, enoxaparin 80 mg' } });
    expect(safetyChecklistSignals(state.note, NOW).medicationReconciliation).toEqual({ reason: 'medication record names another anticoagulant', conflict: false });
    expect(render(state)).toContain('Medication record names another anticoagulant: answer individually.');
    for (const format of FORMATS) expect(line(note(state, format), 'Anticoagulant exposure')).toBe('warfarin [medication record names another anticoagulant; reconcile actual use and last dose]');
    const single = ischemic({ note: { lastDOACType: 'warfarin', medications: 'Coumadin 5 mg' } });
    expect(safetyChecklistSignals(single.note, NOW).medicationReconciliation).toBeUndefined();
    expect(line(note(single), 'Anticoagulant exposure')).toBe('warfarin');
  });
});

describe('the IVT line names the value and the window (26, 33, 35, 42, v03, v06)', () => {
  it('does not say that a low platelet count exceeds a threshold', () => {
    const low = ischemic({ note: { plateletCount: '80' } });
    expect(ivt(low)).toContain('Entered laboratory value needs review against the IVT coagulation thresholds: platelets 80 K/µL (<100).');
    expect(ivt(ischemic({ note: { plateletCount: '80', inr: '1.9' } }))).toContain('Entered laboratory values need review against the IVT coagulation thresholds: platelets 80 K/µL (<100); INR 1.9 (>1.7).');
    expect(protocolEncounter(low, NOW).safetyReviewReason).toContain('Entered laboratory value exceeds the IVT coagulation thresholds: platelets 80 K/µL (<100).');
  });
  it('asks for the units of an ambiguous platelet count in a sentence that reads', () => {
    const html = render(ischemic({ note: { plateletCount: '1500' } }));
    expect(html).toContain('Entered platelets 1500 [units unconfirmed: K/µL or per µL] suggests Yes.');
    expect(html).toContain('Platelet count <100,000/µL (platelets 1500 [units unconfirmed: K/µL or per µL])');
  });
  it('names the BP or the glucose that is out of range, and only that one', () => {
    const high = ischemic({ note: { presentingBP: '190/115', glucose: '118' } });
    expect(ivt(high)).toBe('caution: Correct BP 190/115 (must be below 185/110 before IVT) and reassess persistent deficits before an IVT decision; no eligibility is inferred from this screen.');
    expect(protocolEncounter(high, NOW).safetyReviewReason).toMatch(/^Correct the recorded BP or severe glucose derangement/);
    const reason = patch => evaluateVideoTreatment({ note: { ...high.note, nihss: '9', ...patch }, clock: { total: 2, label: 'LKW' }, now: new Date(NOW), encounter: true }).tnk.reason;
    expect(reason({ presentingBP: '150/80', glucose: '45' })).toMatch(/^Correct glucose 45 mg\/dL \(50–400 for IVT\) and reassess/);
    expect(reason({ glucose: '420' })).toMatch(/^Correct BP 190\/115 \(must be below 185\/110 before IVT\) and glucose 420 mg\/dL \(50–400 for IVT\) and reassess/);
  });
  it('names the BP or the glucose as the hold on the case bar, unless something else holds too', () => {
    const dose = (patch, extra) => caseSummary(ischemic({ ...extra, note: { ...patch } }), NOW).dose;
    expect(dose({ presentingBP: '190/115' })).toMatchObject({ value: 'Held', detail: 'BP not below 185/110', title: 'BP must be below 185/110 before IVT; no dose shown' });
    expect(dose({ glucose: '45', tnkContraindicationChecklist: { ...allNo, lowGlucose: undefined } })).toMatchObject({ value: 'Held', detail: 'glucose outside 50–400', title: 'Glucose must be 50–400 mg/dL before IVT; no dose shown' });
    expect(dose({ presentingBP: '190/115', tnkContraindicationChecklist: { ...allNo, priorICH: true } })).toMatchObject({ value: 'Held', detail: 'safety review' });
    // The next-entry cue reads the shared sentence.
    expect(ivtHold(ischemic({ note: { presentingBP: '190/115' } }), NOW)).toMatchObject({ cause: 'review', correct: 'bp', cardHeld: true, reason: expect.stringMatching(/^Correct the recorded BP/) });
  });
  it('asks only for the disability question when the NIHSS is complete (v06)', () => {
    expect(ivt(ischemic({ note: { disablingDeficit: '' } }))).toBe('neutral: Document whether the residual deficit is disabling.');
    expect(ivt(ischemic({ reportedNihss: '', note: { disablingDeficit: '' } }))).toBe('neutral: Document a complete NIHSS and whether the residual deficit is disabling.');
  });
  it('limits late perfusion-selected IVT to patients who are ineligible for EVT (v03)', () => {
    expect(ivt(ischemic({ note: { lkwTime: '03:50', coreVolume: '12', penumbraVolume: '60' } }))).toBe('neutral: EXTEND partial imaging/time screen met. AHA/ASA 2026 grades this window only for patients ineligible for EVT (COR 2a, LOE B-R). Review drug-specific IVT evidence, full exclusions and EVT plan; do not infer routine TNK eligibility.');
  });
  it('never rounds a time past 4.5 h onto the limit', () => {
    const open = time => ivt(ischemic({ note: { lkwTime: time, ivtContraindicationsReviewed: false } }));
    expect(open('05:29')).toContain(' 4.6 h from LKW is outside the standard 4.5 h window');
    expect(open('05:30')).toBe('neutral: Complete the IVT contraindication review.');
    expect(open('00:00')).toContain(' 10.0 h from LKW is outside');
  });
  it('says more than 24 h after LKW that every window has ended, with its two exceptions', () => {
    const LATE = 'More than 24 h from LKW: outside every AHA/ASA 2026 IVT window unless symptoms were recognized ≤4.5 h ago (MRI mismatch) or the sleep midpoint was ≤9 h ago (perfusion mismatch).';
    expect(ivt(ischemic({ note: lkw('2026-12-24', '09:59') }))).toBe(`neutral: ${LATE}`);
    expect(ivt(ischemic({ note: { ...lkw('2026-12-22', '10:00'), ctHemorrhageStatus: '' } }))).toBe(`neutral: Confirm that reviewed imaging excludes hemorrhage. ${LATE}`);
    // Up to 24 h imaging can still open the extended window.
    expect(ivt(ischemic({ note: lkw('2026-12-24', '10:00') }))).toBe('neutral: Outside the standard IVT window. A complete imaging-selected, drug-specific pathway is required.');
  });
});

describe('WAKE-UP criteria met, patient outside its population (24, 25)', () => {
  const wake = (patch = {}, extra = {}) => ischemic({ ...extra, note: { lkwUnknown: true, ...lkw('', ''), discoveryDate: DAY, discoveryTime: '08:20', wakeUpStrokeWorkflow: MRI, ...patch } });
  const OUTSIDE = 'MRI mismatch and recognition time are documented;', NO_LIMIT = 'AHA/ASA 2026 (COR 2a, LOE B-R) sets no such limit: individualize with the stroke team.';
  it('names the age or NIHSS limit and that the 2026 recommendation has none', () => {
    expect(ivt(wake({ age: '84' }))).toBe(`caution: ${OUTSIDE} age 84 is above the WAKE-UP limit (80). ${NO_LIMIT}`);
    expect(ivt(wake({}, { reportedNihss: '26' }))).toBe(`caution: ${OUTSIDE} NIHSS 26 is above the WAKE-UP limit (25). ${NO_LIMIT}`);
    for (const at of [{ age: '80' }, { age: '80', premorbidMRS: '1' }]) expect(ivt(wake(at, { reportedNihss: '25' }))).toContain('Imaging-selected partial screen met.');
  });
  it('no longer calls the screen met when the pre-stroke mRS is above 1, on the screen and in the note', () => {
    expect(ivt(wake({ premorbidMRS: '2' }))).toBe(`caution: ${OUTSIDE} pre-stroke mRS 2 is outside the WAKE-UP population (0–1). AHA/ASA 2026 (COR 2a, LOE B-R) states no baseline limit: individualize with the stroke team.`);
    expect(ivt(wake({ premorbidMRS: '3', age: '84' }))).toBe(`caution: ${OUTSIDE} age 84 is above the WAKE-UP limit (80); pre-stroke mRS 3 is outside the WAKE-UP population (0–1). ${NO_LIMIT}`);
    for (const format of FORMATS) expect(note(wake({ premorbidMRS: '2' }), format)).toContain('MRI (WAKE-UP): MRI and recognition-time criteria documented; pre-stroke mRS 2 is outside the WAKE-UP population (0–1); complete eligibility');
    expect(formatWakeUpScreenForExport({ ...wake({ premorbidMRS: '1' }).note, nihss: '9' }, new Date(NOW))).toContain('MRI (WAKE-UP): partial source screen met;');
  });
  it('covers a known bedtime LKW, and stays silent while an MRI or time criterion is open', () => {
    const bedtime = { lkwUnknown: false, ...lkw('2026-12-24', '22:30') };
    expect(ivt(wake({ ...bedtime, age: '84' }))).toContain(OUTSIDE);
    expect(ivt(wake({ ...bedtime, premorbidMRS: '2' }))).toContain(OUTSIDE);
    expect(ivt(wake({ age: '84', wakeUpStrokeWorkflow: { ...MRI, dwi: { positiveForLesion: false } } }))).toContain('Onset is unknown. Discovery time is not LKW');
    expect(ivt(wake({ age: '84', discoveryTime: '05:00' }))).toContain('Onset is unknown.');
  });
  it('keeps an EXTEND screen that is met (no age limit)', () => {
    expect(ivt(wake({ age: '84', coreVolume: '12', penumbraVolume: '60', wakeUpStrokeWorkflow: { ...MRI, sleepMidpoint: `${DAY}T02:30` } }))).toContain('Imaging-selected partial screen met.');
  });
  // ais-2026-101 covers "within 9 hours of the midpoint of sleep for wake-up stroke" with the same words as the known late window.
  it('names the EVT limit of perfusion-selected IVT for a wake-up stroke, and not when the MRI pathway is met', () => {
    const LIMIT = 'AHA/ASA 2026 grades perfusion-selected IVT only for patients ineligible for EVT (COR 2a, LOE B-R).', sleepMidpoint = `${DAY}T02:30`;
    expect(ivt(wake({ age: '84', coreVolume: '12', penumbraVolume: '60', wakeUpStrokeWorkflow: { ...MRI, sleepMidpoint } }))).toContain(LIMIT);
    expect(ivt(wake({ coreVolume: '12', penumbraVolume: '60', wakeUpStrokeWorkflow: { mriAvailable: false, sleepMidpoint } }))).toContain(LIMIT);
    for (const at of [{}, { coreVolume: '12', penumbraVolume: '60', wakeUpStrokeWorkflow: { ...MRI, sleepMidpoint } }]) expect(ivt(wake(at))).toMatch(/Imaging-selected partial screen met\. Confirm/);
  });
});

describe('the EVT line (15–17, 45, v02)', () => {
  const core = (aspects, at, evtMassEffect, age = '68') => ischemic({ aspects, evtMassEffect, reportedNihss: '15', note: { ...at, age } });
  const at12h = lkw('2026-12-24', '22:00'), at4h = lkw(DAY, '06:00');
  it('uses a recorded mass effect where the recommendation depends on it', () => {
    expect(evt(core('4', at12h, true))).toBe('caution: ICA/M1 at 6–24 h, ASPECTS 3–5, significant mass effect recorded: outside the AHA/ASA 2026 COR 1 criteria (age <80, no significant mass effect); individualized neurointerventional review.');
    expect(evt(core('2', at4h, true))).toContain('ICA/M1 within 6 h, ASPECTS 0–2, significant mass effect recorded: outside the AHA/ASA 2026 COR 2a criteria');
    expect(evt(core('4', at12h, false))).toMatch(/EVT is recommended only with age <80.*; mass effect recorded as absent\.$/);
    expect(evt(core('4', at12h, ''))).toMatch(/; confirm mass effect on imaging\.$/);
  });
  it('leaves the lines that do not depend on it', () => {
    expect(evt(core('4', at4h, true))).toContain('covered by the AHA/ASA 2026 ASPECTS 3–10 recommendation (COR 1, LOE A)');
    expect(evt(core('2', at12h, true))).toContain('no AHA/ASA 2026 recommendation covers this core size beyond 6 h');
    expect(evt(core('4', at12h, true, '82'))).toContain('age ≥80: outside the AHA/ASA 2026 COR 1 criteria (age <80)');
  });
  // The arms are named: after "COR 3: No Benefit", bare numbers could be read as control against EVT.
  const TRIAL = 'ORIENTAL-MeVO (China, May 2026, after both literature searches; NIHSS ≥6, ≤24 h): mRS 0–2 58.6% with EVT vs 46.6% without, sICH 4.7 vs 2.2%.';
  const vessels = (vesselOcclusion, m2Segment = '') => evt(ischemic({ note: { vesselOcclusion, m2Segment } }));
  it.each([['M3 / distal'], ['ACA'], ['PCA'], ['ACA', 'PCA']])('gives the class for %s %s', (...list) => {
    expect(vessels(list.filter(Boolean))).toBe(`caution: Distal MCA, ACA or PCA occlusion: AHA/ASA 2026 rates EVT COR 3: No Benefit (LOE A); SVIN 2026 also advises against routine EVT, though selected ACA or PCA occlusions may be considered (2b). ${TRIAL} Confirm segment and disability with the neurointerventional team.`);
  });
  it('adds the later trial to codominant, nondominant and distal M2, and keeps the open question elsewhere', () => {
    for (const [segment, name] of [['codominant', 'Codominant'], ['nondominant', 'Nondominant'], ['distal', 'Distal']]) expect(vessels(['M2'], segment)).toBe(`caution: ${name} M2 occlusion: AHA/ASA 2026 rates EVT COR 3: No Benefit (LOE A); SVIN 2026 says it may be considered (2b) with a disabling deficit and NIHSS ≥6. ${TRIAL} Discuss with the neurointerventional team.`);
    for (const list of [['Vertebral'], ['Other'], ['M2'], ['M2', 'ACA']]) expect(vessels(list)).toContain('Medium/distal or other occlusion: confirm the exact segment/dominance');
  });
  it('states a documented absence of occlusion, also in the DAWN / DEFUSE-3 panel', () => {
    const PANEL = 'Vessel imaging shows no occlusion; these screens need an ICA or proximal MCA occlusion.', NO_TARGET = 'caution: Vessel imaging is recorded as showing no occlusion. Reconcile the imaging and clinical assessment; this partial screen has no EVT target.';
    expect(vessels(['None'])).toBe(NO_TARGET);
    // v02: it is the answer whatever the time or the baseline function; an occlusion or no entry keeps the former lines.
    const cases = [[{ lkwUnknown: true, ...lkw('', '') }, 'neutral: Adult EVT assessment incomplete'], [lkw('2026-12-24', '04:00'), 'caution: Beyond the modeled 24-hour window'], [{ premorbidMRS: '' }, 'neutral: Adult EVT assessment incomplete']];
    for (const [patch, former] of cases) {
      expect(evt(ischemic({ note: { ...patch, vesselOcclusion: ['None'] } }))).toBe(NO_TARGET);
      for (const vesselOcclusion of [['M1'], []]) expect(evt(ischemic({ note: { ...patch, vesselOcclusion } }))).toContain(former);
    }
    expect(render(ischemic({ note: { vesselOcclusion: ['None'] } }))).toContain(PANEL);
    expect(render(ischemic())).not.toContain(PANEL);
  });
});

describe('screens after a recorded treatment (13, 29)', () => {
  const IVT_DONE = 'neutral: IV thrombolysis is recorded; this pre-treatment screen no longer applies.', EVT_DONE = 'neutral: An EVT procedure is recorded; this pre-treatment screen no longer applies.';
  it('ends the IVT screen with IVT, and the EVT screen with a puncture, a reperfusion time or an mTICI grade', () => {
    const treated = given({ note: { presentingBP: '188/106' } });
    expect(ivt(treated)).toBe(IVT_DONE);
    expect(evt(treated)).toContain('Adult ICA/M1 partial guideline screen met');
    for (const patch of [{ actions: { punctureTime: `${DAY}T09:20` } }, { actions: { reperfusionTime: `${DAY}T09:50` } }, { note: { ticiScore: '2b' } }]) {
      expect(evt(ischemic(patch))).toBe(EVT_DONE);
      expect(ivt(ischemic(patch))).toContain('Known-onset standard-window screen');
    }
    expect(codeView(treated)).toContain('<b>IVT</b> <span>IV thrombolysis is recorded');
  });
  it('keeps both screens for a time that is not a performed treatment yet', () => {
    expect(ivt(given({ actions: { administrationTime: `${DAY}T10:30` } }))).toContain('Known-onset standard-window screen');
    expect(evt(ischemic({ actions: { punctureTime: `${DAY}T10:30` } }))).toContain('Adult ICA/M1 partial guideline screen met');
  });
  it('ends the imaging-selected line too', () => {
    const wake = { note: { lkwUnknown: true, ...lkw('', ''), discoveryDate: DAY, discoveryTime: '08:20', wakeUpStrokeWorkflow: MRI } };
    expect(render(ischemic(wake))).toContain('Imaging-selected IVT:');
    expect(render(given(wake))).not.toContain('Imaging-selected IVT:');
  });
  it('calls a recorded treatment a conflict in the DAPT screen only when the exclusion is ticked', () => {
    const CONFLICT = 'Recorded reperfusion administration or procedure timing conflicts with this exclusion.', NOT_MODELED = 'IVT or EVT is recorded: this DAPT screen models patients without reperfusion treatment.';
    expect(render(given())).toContain(NOT_MODELED);
    expect(render(given())).not.toContain(CONFLICT);
    expect(render(given({ dapt: { reperfusionExcluded: true } }))).toContain(CONFLICT);
    expect(render(ischemic())).not.toContain(NOT_MODELED);
  });
});

describe('safety summary (11, 50, v04)', () => {
  it('names contradicted answers in the code stroke strip', () => {
    // BP 192/112 is not a contradiction (it may respond to treatment); INR 1.9 and aPTT 45 s are.
    const contradicted = ischemic({ note: { inr: '1.9', ptt: '45' } });
    expect(codeView(contradicted)).toContain('<b>Safety</b> <span>2 "No" answers contradicted by entered values<');
    expect(codeView(ischemic({ note: { ptt: '45', tnkContraindicationChecklist: { ...allNo, priorICH: undefined } } }))).toContain('<b>Safety</b> <span>1 "No" answer contradicted by entered values · 1 unanswered<');
    expect(codeView(ischemic())).toContain('<b>Safety</b> <span>all items answered, no concern recorded<');
  });
  it('asks about the postpartum state when the care context is recorded and Pregnancy is No, without a hold', () => {
    const CUE = 'and Pregnancy is answered No: confirm postpartum status, days since delivery and obstetric input.';
    const state = (details, checklist = allNo) => ischemic({ note: { age: '31', tnkContraindicationChecklist: checklist }, details });
    expect(render(state({ specialContext: 'Pregnancy / postpartum' }))).toContain(`Care context is pregnancy / postpartum ${CUE}`);
    expect(render(state({ specialContext: 'Multiple contexts', postpartumDays: '10' }))).toContain(`Days postpartum are recorded ${CUE}`);
    expect(caseSummary(state({ specialContext: 'Pregnancy / postpartum' }), NOW).dose).toMatchObject({ value: '20 mg' });
    for (const pregnancy of [true, undefined]) expect(render(state({ specialContext: 'Pregnancy / postpartum' }, { ...allNo, pregnancy }))).not.toContain(CUE);
    for (const details of [{ specialContext: 'Multiple contexts' }, {}]) expect(render(state(details))).not.toContain(CUE);
  });
  it('asks for an individual answer beside a low ASPECTS or a baseline disability, and holds nothing', () => {
    const signals = (aspects, premorbidMRS = '0') => safetyChecklistSignals({ premorbidMRS }, NOW, {}, aspects);
    expect(signals('5')).toEqual({ largeInfarct: { reason: 'reviewed ASPECTS 5', conflict: false }, extensiveHypoattenuation: { reason: 'reviewed ASPECTS 5', conflict: false } });
    expect(signals('', '2')).toEqual({ preexistingDisability: { reason: 'baseline mRS 2', conflict: false } });
    for (const quiet of [signals('6'), signals(''), signals('5.5'), signals('', '1'), signals('', '')]) expect(quiet).toEqual({});
    const state = ischemic({ aspects: '2', note: { premorbidMRS: '3', tnkContraindicationChecklist: {} } }), html = render(state);
    expect(html.match(/Reviewed ASPECTS 2: answer individually\./g)).toHaveLength(2);
    expect(html).toContain('Baseline mRS 3: answer individually.');
    expect(html).toMatch(/Answer individually \(entered values relate to them\): [^.]*Pre-existing disability; Extensive hypoattenuation \(>1\/3 MCA territory\); Frank hypodensity/);
    expect(caseSummary(ischemic({ aspects: '2', note: { premorbidMRS: '3' } }), NOW).dose).toMatchObject({ value: '20 mg' });
  });
});

describe('the bleed prompt after IVT (v07)', () => {
  const PROMPT = 'Neuro decline, headache, vomiting or acute hypertension after IVT: stop any infusion and get an emergent CT.', SWELLING = ' Tongue or lip swelling: airway first.';
  const treated = (details, patch) => render(given({ ...patch, details }));
  it('stays beside a recorded angioedema, without repeating the airway advice', () => {
    const html = treated({ postTreatmentAngioedema: 'yes' });
    expect(html).toContain('Post-thrombolysis angioedema recorded: airway first');
    expect(html).toContain(`${PROMPT}<`);
    expect(treated({})).toContain(`${PROMPT}${SWELLING}<`);
  });
  it('gives way to a recorded hemorrhage, and in a follow-up ends with the 24 h of checks', () => {
    for (const hemorrhagicTransformation of ['PH1', 'PH2', 'Other hemorrhage']) expect(treated({ hemorrhagicTransformation, postTreatmentAngioedema: 'yes' })).not.toContain(PROMPT);
    const followUp = (day, time) => treated({}, { context: 'follow-up', actions: { administrationTime: `${day}T${time}` } });
    expect(followUp('2026-12-24', '14:00')).toContain(PROMPT);
    for (const at of [['2026-12-24', '09:59'], ['2026-09-25', '09:10']]) expect(followUp(...at)).not.toContain(PROMPT);
    expect(render(ischemic())).not.toContain(PROMPT);
  });
});

describe('TIA review with documented atrial fibrillation (39)', () => {
  const tia = details => renderToStaticMarkup(<TiaReadiness state={make({ note: { diagnosisCategory: 'tia' }, details })} />);
  it('notes it beside the open cardioembolic question and answers nothing', () => {
    expect(tia({ afDetected: 'yes' })).toContain('Suspected cardioembolic source (atrial fibrillation is documented).');
    expect(tia({ afDetected: 'yes' })).toContain('0/5 high-risk features explicitly reviewed.');
    for (const details of [{ afDetected: 'no' }, {}, { afDetected: 'yes', tiaCardioembolic: 'no' }]) expect(tia(details)).not.toContain('atrial fibrillation is documented');
  });
});

describe('study prompt (19, 38)', () => {
  const modules = { ...evaluation, ...prefill };
  const names = ichLocation => acuteTrialMatches(modules, ich({ details: { ichLocation } }), NOW).map(trial => trial.acronym);
  it('leaves out a study of lobar ICH when the hemorrhage is deep', () => {
    expect(names('Deep')).not.toContain('SATURN');
    expect(names('Deep')).toContain('MINUTE');
    for (const location of ['Lobar', '', 'Multiple', 'Uncertain']) expect(names(location)).toContain('SATURN');
  });
  it('does not call every listed study time-critical', () => {
    const useState = vi.spyOn(React, 'useState').mockReturnValue([modules, () => {}]);
    try {
      const html = renderToStaticMarkup(<AcuteTrialPrompt state={ich()} now={NOW} />);
      expect(html).toContain('Not ruled out so far (enrollment window): ');
      expect(html).toMatch(/SCOUTS-3 \(≤30 days\)/);
      expect(html).not.toMatch(/time-critical/i);
    } finally { useState.mockRestore(); }
  });
});

describe('DAWN and DEFUSE-3 outside their windows (44)', () => {
  it('gives the time since LKW as a duration', () => {
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 5.5 }).reason).toBe('Outside DAWN window (6–24 h); LKW 5 h 30 min ago');
    expect(evaluateDEFUSE3({ age: 70, nihss: 12, coreMl: 10, hypoperfusedMl: 60, timeFromLKWh: 5.5 }).reason).toBe('Outside DEFUSE-3 window (6–16 h); LKW 5 h 30 min ago');
    // Rounded away from the limit on both sides.
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 5.999 }).reason).toContain('LKW 5 h 59 min ago');
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 24.001 }).reason).toContain('LKW 24 h 01 min ago');
  });
});

describe('notes: times and order (07, 21, 51)', () => {
  it('flags a head CT or CTA before the LKW or the discovery, in the note and under its field', () => {
    const studies = { ctDate: DAY, ctTime: '07:30', ctaDate: DAY, ctaTime: '07:35' }, early = ischemic({ note: studies });
    const FLAG = '[precedes LKW; confirm this study is for the current event]';
    for (const type of ['phone', 'video']) for (const time of ['07:30', '07:35']) expect(note(early, 'consultation', type)).toContain(`(${DAY} ${time} ${FLAG})`);
    expect(note(early, 'handoff')).toContain(`CT (${DAY} 07:30 ${FLAG}): `);
    for (const study of ['Head CT', 'CTA']) expect(render(early)).toContain(`>${study} time is before LKW: confirm this study is for the current event.<`);
    const unknown = ischemic({ note: { ...studies, ctaTime: '08:30', lkwUnknown: true, discoveryDate: DAY, discoveryTime: '08:20' } });
    expect(note(unknown)).toContain('07:30 [precedes symptom discovery; confirm this study is for the current event])');
    expect(render(unknown)).toContain('Head CT time is before symptom discovery: confirm');
    const after = ischemic({ note: { ...studies, ctTime: '08:00', ctaTime: '08:05' } });
    expect(note(after)).not.toContain('precedes');
    expect(render(after)).not.toContain('time is before');
  });
  it('prints an entered sleep midpoint once, whatever the LKW and the pathway', () => {
    const at = (patch, sleepMidpoint = `${DAY}T02:30`) => ischemic({ note: { ...lkw('2026-12-24', '22:30'), ...patch, wakeUpStrokeWorkflow: { ...patch?.wakeUpStrokeWorkflow, sleepMidpoint } } });
    for (const format of FORMATS) expect(note(at({ discoveryDate: DAY, discoveryTime: '08:20' }), format)).toContain(`Last known well (date/time): 2026-12-24 22:30; symptom discovery: ${DAY} 08:20; sleep midpoint: ${DAY} 02:30\n`);
    expect(note(at({}, `${DAY}T12:30`))).toContain(`; sleep midpoint: ${DAY} 12:30 (invalid or future; correct before interpretation)`);
    const count = state => note(state).match(/sleep midpoint: 2026/gi)?.length;
    for (const mriAvailable of [true, false, undefined]) expect(count(at({ lkwUnknown: true, discoveryDate: DAY, discoveryTime: '08:20', wakeUpStrokeWorkflow: { mriAvailable } }))).toBe(1);
  });
  it('drops the neuro-check schedule from a follow-up once its 24 h are over', () => {
    const SCHEDULE = 'Post-thrombolysis neuro-check schedule', later = NOW + 25 * 3600000;
    const followUp = given({ context: 'follow-up' });
    for (const format of ['handoff', 'progress', 'transfer']) {
      expect(note(followUp, format), format).toContain(SCHEDULE);
      expect(note(followUp, format, 'video', later), format).not.toContain(SCHEDULE);
      expect(note(given(), format, 'video', later), format).toContain(SCHEDULE);
    }
  });
  it('prints the chief complaint once, on its own line, and never in place of the visit type', () => {
    const text = (context, chiefComplaint) => note(ischemic({ context, note: { chiefComplaint } }));
    const first = (context, chiefComplaint) => text(context, chiefComplaint).split('\n')[0];
    expect(first('follow-up', 'Stroke follow-up')).toBe('Reason for Consultation: Stroke follow-up');
    expect(first('acute', 'acute stroke evaluation.')).toBe('Reason for Consultation: Acute stroke evaluation');
    // The header names the visit; the complaint has its own line below it, and is not appended to the header as well.
    expect(first('follow-up', 'Left facial droop')).toBe('Reason for Consultation: Stroke follow-up');
    const droop = text('follow-up', 'Left facial droop');
    expect(droop).toContain('\nChief complaint: Left facial droop\n');
    expect(droop.match(/Left facial droop/g)).toHaveLength(1);
  });
});

describe('notes: treatment (09, 15, 30, 36)', () => {
  const dose = state => line(note(state), 'IVT administration');
  const OFF = '[differs from the calculated dose by more than 10%; confirm dose and weight]';
  it.each([['TNK', '50', '25', true], ['TNK', '80', '2.5', true], ['Alteplase', '80', '20', true], ['TNK', '80', '20', false], ['TNK', '80', '22.5', false], ['TNK', '120', '25', false], ['Alteplase', '120', '90', false], ['TNK', '', '20', false]])('%s for "%s" kg, %s mg given: flagged %s', (drug, weight, administeredDose, flagged) => {
    const text = dose(given({ drug, note: { weight }, actions: { administeredDose } }));
    expect(text).toContain(`administered dose recorded as ${administeredDose} mg${flagged ? ` ${OFF}` : ''})`);
  });
  it('names the maximum first when it is exceeded', () => {
    const text = dose(given({ note: { weight: '80' }, actions: { administeredDose: '40' } }));
    expect(text).toContain('40 mg (above the 25 mg maximum; review)');
    expect(text).not.toContain(OFF);
  });
  it('gives the rule behind the calculated dose, with the maximum where it applies', () => {
    expect(dose(given({ note: { weight: '80' } }))).toContain('calculated 20 mg by 0.25 mg/kg for 80 kg;');
    expect(dose(given({ note: { weight: '100' }, actions: { administeredDose: '25' } }))).toContain('calculated 25 mg by 0.25 mg/kg for 100 kg;');
    expect(dose(given({ note: { weight: '120' }, actions: { administeredDose: '25' } }))).toContain('calculated 25 mg by 0.25 mg/kg (maximum 25 mg) for 120 kg;');
    expect(dose(given({ drug: 'Alteplase', actions: { administeredDose: '72' } }))).toContain('calculated 72 mg total by 0.9 mg/kg: 7.2 mg bolus, 64.8 mg infusion for 80 kg;');
    expect(dose(given({ drug: 'Alteplase', note: { weight: '120' }, actions: { administeredDose: '90' } }))).toContain('calculated 90 mg total by 0.9 mg/kg (maximum 90 mg): 9 mg bolus, 81 mg infusion for 120 kg;');
  });
  it('carries a recorded mass effect in every format, before the decisions', () => {
    for (const format of FORMATS) {
      expect(note(ischemic({ evtMassEffect: true }), format)).toMatch(/Significant mass effect on imaging: present\nIVT clinician decision/);
      expect(note(ischemic({ evtMassEffect: false }), format)).toContain('Significant mass effect on imaging: absent (reviewed)');
      expect(note(ischemic(), format)).not.toContain('ass effect');
    }
  });
  it('treats the treatment of the index stroke as history at follow-up, and keeps every other mismatch flagged', () => {
    const HISTORY = 'from the index stroke (follow-up encounter); confirm against the acute record', later = NOW + 90 * 86400000;
    const visit = given({ context: 'follow-up' });
    for (const format of FORMATS) expect(line(note(visit, format, 'video', later), 'Recorded reperfusion treatment'), format).toBe(HISTORY);
    expect(render(visit, later)).toMatch(/data-tone="neutral"[^>]*role="status">Recorded reperfusion treatment: from the index stroke \(follow-up encounter\)\. It stays in every note and the case bar; confirm it against the acute record\.</);
    const mimic = given({ context: 'follow-up', note: { diagnosisCategory: 'mimic' } });
    expect(line(note(mimic, 'consultation', 'video', later), 'Recorded reperfusion treatment')).toBe('[follow-up / review context, not acute ischemic stroke; reconcile]');
    expect(render(mimic, later)).toContain('not acute ischemic stroke. It stays in every note and the case bar; reconcile.');
    expect(note(given())).not.toContain('Recorded reperfusion treatment');
  });
});

describe('notes: hemorrhage (20, 41, 47, 48)', () => {
  it('states that no reversal status is recorded for a hemorrhage on an anticoagulant', () => {
    const GAP = 'Anticoagulant reversal status: not documented';
    for (const dx of ['ich', 'sah']) for (const format of FORMATS) expect(note(ich({ note: { diagnosisCategory: dx, lastDOACType: 'apixaban' } }), format)).toContain(`\n${GAP}\n`);
    expect(note(ich({ note: { lastDOACType: '', medications: 'apixaban 5 mg' } }))).toContain(GAP);
    for (const patch of [{}, { note: { lastDOACType: '' } }, { context: 'follow-up', note: { lastDOACType: 'apixaban' } }, { note: { lastDOACType: 'apixaban' }, details: { ichReversalStatus: 'Planned' } }]) expect(note(ich(patch))).not.toContain(GAP);
    // A recorded reversal time already carries the missing status on its own line.
    const timed = note(ich({ note: { lastDOACType: 'apixaban' }, timeline: { reversal: `${DAY}T09:00` } }));
    expect(timed).toContain("[reversal status is 'not documented'; reconcile]");
    expect(timed).not.toContain(GAP);
  });
  it('closes the Hunt–Hess description without a period', () => {
    const sah = ich({ note: { diagnosisCategory: 'sah' }, supplementary: { 'hunt-hess': { sahConfirmed: true, grade: '3' } } });
    expect(line(note(sah), 'Hunt–Hess grade')).toBe('3 (Drowsiness, confusion or a mild focal neurologic deficit)');
  });
  it('withholds the ICH score for a supratentorial location with an infratentorial Yes, as for the opposite conflict', () => {
    // GCS 14, age 71, 20 mL, no IVH: 0 points, or 1 with an infratentorial origin.
    const scored = (ichLocation, infratentorial) => ich({ volume: { a: '4', b: '4', thicknessMm: '5', numSlices: '5' }, gcs: { eye: '4', verbal: '4', motor: '6' }, ich: { ivh: false, infratentorial }, details: { ichLocation } });
    for (const location of ['Lobar', 'Deep']) {
      const text = note(scored(location, true));
      expect(line(text, 'Infratentorial origin')).toBe(`present [conflicts with ICH location ${location}; reconcile before interpretation]`);
      expect(line(text, 'ICH score')).toBe('withheld: ICH location conflicts with infratentorial origin; reconcile');
      expect(render(scored(location, true))).toContain(`ICH location is ${location.toLowerCase()} but Infratentorial origin is Yes; reconcile before scoring.`);
      expect(line(note(scored(location, false)), 'ICH score')).toContain('0/6');
    }
    for (const location of ['Cerebellar', 'Brainstem', 'Multiple', 'Uncertain', '']) expect(line(note(scored(location, true)), 'ICH score')).toContain('1/6');
  });
  it('asks to reconcile an ICH diagnosis with a CT review of no hemorrhage, in acute care only', () => {
    const CUE = 'CT hemorrhage review is recorded as absent; reconcile it with the ICH diagnosis.', FLAG = 'CT hemorrhage review: absent [conflicts with the ICH diagnosis; reconcile]';
    const absent = { ctHemorrhageStatus: 'absent' };
    expect(render(ich({ note: absent }))).toContain(CUE);
    for (const format of FORMATS) expect(note(ich({ note: absent }), format)).toContain(FLAG);
    // A later scan can be clear, and SAH can be CT-negative.
    for (const patch of [{ context: 'follow-up', note: absent }, { note: { ...absent, diagnosisCategory: 'sah' } }, {}]) { expect(render(ich(patch))).not.toContain(CUE); expect(note(ich(patch))).not.toContain(FLAG); }
  });
});

describe('notes: handoff and wording (22, 40)', () => {
  it('hands over the interval change, the course, the medications and atrial fibrillation', () => {
    const text = note(given({ note: { medications: 'lisinopril 20 mg daily', tnkContraindicationChecklist: { ...allNo, aceInhibitor: true } }, details: { symptomTrajectory: 'Progressive', onsetNihss: '8', courseObservations: 'New severe headache; NIHSS 8 to 15', afDetected: 'yes', strokeTerritory: 'Anterior circulation', echoStatus: 'Ordered' } }), 'handoff');
    for (const part of ['Interval examination / symptom course: New severe headache; NIHSS 8 to 15', 'Symptom trajectory: Progressive', 'Previously documented onset NIHSS: 8', 'Medications: lisinopril 20 mg daily', 'Recorded factors where IVT benefit generally outweighs risk: ACE inhibitor use', 'Atrial fibrillation documented: Yes']) expect(text).toContain(`${part}\n`);
    for (const part of ['Clinical territory', 'Echocardiography status']) expect(text).not.toContain(part);
    const quiet = note(ischemic({ details: { afDetected: 'no' } }), 'handoff');
    expect(quiet).not.toMatch(/Medications:|Atrial fibrillation/);
  });
  it('reads as sentences in the telephone paragraph and leaves the video note as entered', () => {
    const first = (pmh, symptoms) => note(ischemic({ note: { pmh, symptoms } }), 'consultation', 'phone').split(' Last known well')[0].split(' with ').slice(1).join(' with ');
    expect(first('Hypertension, AF.', 'left weakness.')).toBe('Hypertension, AF who presents with left weakness.');
    expect(first('None', 'left weakness, onset at breakfast?')).toBe('no past medical history who presents with left weakness, onset at breakfast?');
    expect(first('none known.', 'left weakness!')).toBe('no known past medical history who presents with left weakness!');
    // A doubt stays a doubt, an abbreviation keeps its period, and "None" with more text is not "no history".
    expect(first('hypertension, AF?', 'left weakness')).toBe('hypertension, AF? who presents with left weakness.');
    expect(first('AF on apixaban 5 mg b.i.d.', 'weakness after aspirin b.i.d.')).toBe('AF on apixaban 5 mg b.i.d. who presents with weakness after aspirin b.i.d.');
    expect(first('None other than hypertension', 'left weakness')).toBe('None other than hypertension who presents with left weakness.');
    const video = note(ischemic({ note: { pmh: 'None.', symptoms: 'left weakness?' } }));
    expect(video).toContain('p/w left weakness?\nRelevant PMH: None.\n');
  });
});
