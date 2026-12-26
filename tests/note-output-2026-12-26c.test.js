// What the app writes out, second independent review of 7.20.0 (2026-12-26c): the slice-thickness caution, the
// CT-after-IVT ordering check, the pre-IVT BP threshold, the Team handoff's consent/discussion record and presenting
// deficit, the safety line against contradicted answers, and an applied worksheet score that an unrelated Encounter
// edit erased. Expected values come from the entries and the sources quoted here, not from the implementation.
// Synthetic data only.
// Kothari 1996 (PMID 8711791): ABC/2, C = number of slices with hemorrhage x slice thickness.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513): BP below 185/110 before IVT (COR 1); a head CT
//   excluding hemorrhage precedes the lytic.
// ICH score (Hemphill 2001, PMID 11283388): one point for volume >= 30 mL, one for age >= 80, GCS 5-12 one point.
import { describe, expect, it } from 'vitest';
import { buildSummary, newEncounter, updateEncounter } from '../src/workspace-state.js';
import { DOCUMENT_FORMATS } from '../src/documentation-output.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { applySupplementaryScore, updateSupplementaryField, supplementaryResult, supplementaryReviewed, ASPECTS_REGIONS } from '../src/supplementary-calculators.js';

const now = new Date('2026-12-26T14:00:00').getTime();
const VARIANTS = DOCUMENT_FORMATS.flatMap(([format]) => ['phone', 'video'].map(consultationType => [format, consultationType]));
const everyVariant = state => VARIANTS.map(([documentFormat, consultationType]) =>
  [`${documentFormat}/${consultationType}`, buildSummary({ ...state, documentFormat, consultationType }, now)]);

// A 5 mm slice thickness typed into the millimeter field as 0.5 (i.e. read as centimeters) underestimates the
// hematoma tenfold: 8 x 7.5 x 0.5 / 2 = 15 mL for a 150 mL hemorrhage, and an ICH score of 2 for one of 3.
function thicknessEncounter() {
  const state = newEncounter();
  Object.assign(state.note, { diagnosisCategory: 'ich', age: '81' });
  state.gcs = { eye: '3', verbal: '4', motor: '5' };
  state.volume = { a: '8', b: '7.5', thicknessMm: '0.5', numSlices: '10' };
  state.ich = { ivh: false, infratentorial: false };
  return state;
}

describe('ABC/2 slice-thickness caution in the copied note', () => {
  it('states the entered volume, the units to confirm and the tenfold underestimate', () => {
    const note = buildSummary({ ...thicknessEncounter(), documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('ABC/2 volume: 15 mL (approximate) [C (slices × thickness) = 0.5 cm, less than half the smaller axial diameter (7.5 cm). Confirm slice thickness is entered in millimeters (for example 5, not 0.5); if centimeters were entered, the volume, ICH score and volume-based prompts are underestimated tenfold]');
  });

  it('names the unconfirmed volume point beside the score it was derived from', () => {
    const note = buildSummary({ ...thicknessEncounter(), documentFormat: 'consultation', consultationType: 'video' }, now);
    // The caution is a heuristic, so the score is reported, not withheld as an implausible centimeter entry is.
    expect(note).toContain('ICH score: 2/6 (severity grade; not an individual prognosis) [the volume point is unconfirmed until the ABC/2 slice-thickness units are checked]');
  });

  it.each(VARIANTS)('carries the caution into the %s %s note', (documentFormat, consultationType) => {
    const note = buildSummary({ ...thicknessEncounter(), documentFormat, consultationType }, now);
    for (const phrase of ['slice thickness is entered in millimeters', 'underestimated tenfold', 'the volume point is unconfirmed']) expect(note).toContain(phrase);
  });

  it('drops the caution once the thickness is corrected to millimeters', () => {
    const state = thicknessEncounter();
    state.volume = { ...state.volume, thicknessMm: '5' };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('ABC/2 volume: 150 mL (approximate)');
    expect(note).toContain('ICH score: 3/6 (severity grade; not an individual prognosis)');
    expect(note).not.toContain('slice thickness');
    expect(note).not.toContain('unconfirmed');
  });

  it('keeps the implausible-centimeter withhold, which the caution does not duplicate', () => {
    const state = thicknessEncounter();
    state.volume = { a: '40', b: '40', thicknessMm: '0.5', numSlices: '10' };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('confirm centimeter units before interpretation');
    expect(note).toContain('ICH score: withheld: confirm ABC/2 centimeter units');
    expect(note).not.toContain('slice thickness');
  });
});

// Head CT at 13:10, thrombolysis recorded at 12:40: the note's own timestamps say the lytic preceded the imaging.
function treatedEncounter() {
  const state = newEncounter();
  Object.assign(state.note, { diagnosisCategory: 'ischemic', age: '70', weight: '70', sex: 'M',
    lkwDate: '2026-12-26', lkwTime: '11:30', ctDate: '2026-12-26', ctTime: '13:10',
    ctResults: 'no acute hemorrhage', ctHemorrhageStatus: 'absent' });
  state.drug = 'TNK';
  Object.assign(state.actions, { administered: true, administrationTime: '2026-12-26T12:40', administeredDose: '17.5', agentConfirmed: 'TNK' });
  state.decisions = { ivt: 'Recommended', evt: '' };
  state.details = { preIvtBP: '196/104', preIvtBPTime: '12:38' };
  return state;
}

describe('head CT recorded after the thrombolysis time', () => {
  it.each(VARIANTS)('flags the ordering in the %s %s note', (documentFormat, consultationType) => {
    const note = buildSummary({ ...treatedEncounter(), documentFormat, consultationType }, now);
    expect(note).toContain('[head CT recorded after the IVT time; confirm the pre-IVT CT time]');
  });

  it('prints the flag with the CT it questions, not with an unrelated study', () => {
    const note = buildSummary({ ...treatedEncounter(), documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('NCCT Head (2026-12-26 13:10 [head CT recorded after the IVT time; confirm the pre-IVT CT time]): no acute hemorrhage');
    expect(note).toContain('CTA Head/Neck (time not documented)');
  });

  it('says nothing when the CT precedes the administration', () => {
    const state = treatedEncounter();
    state.note = { ...state.note, ctTime: '12:10' };
    expect(buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now)).not.toContain('after the IVT time');
  });

  it('leaves a follow-up encounter alone, where the recorded study may be the post-treatment scan', () => {
    const state = { ...treatedEncounter(), context: 'follow-up' };
    expect(buildSummary({ ...state, documentFormat: 'follow-up', consultationType: 'video' }, now)).not.toContain('after the IVT time');
  });
});

describe('pre-IVT blood pressure on the administration line', () => {
  it.each(VARIANTS)('names the 185/110 pre-treatment limit in the %s %s note', (documentFormat, consultationType) => {
    const note = buildSummary({ ...treatedEncounter(), documentFormat, consultationType }, now);
    expect(note).toContain('pre-IVT BP 196/104 at 12:38 [196/104 not below 185/110 before IVT; review]');
  });

  it('prints a BP inside the limit without a flag', () => {
    const state = treatedEncounter();
    state.details = { ...state.details, preIvtBP: '162/88' };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('pre-IVT BP 162/88 at 12:38');
    expect(note).not.toContain('185/110');
  });

  it('flags a diastolic at the limit, which the systolic alone would pass', () => {
    const state = treatedEncounter();
    state.details = { ...state.details, preIvtBP: '170/110' };
    expect(buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now)).toContain('[170/110 not below 185/110 before IVT; review]');
  });

  it('names an entry it cannot read as a systolic/diastolic pair instead of passing it on', () => {
    const state = treatedEncounter();
    state.details = { ...state.details, preIvtBP: 'elevated' };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('pre-IVT BP elevated at 12:38 [not readable as a systolic/diastolic pair; correct before interpretation]');
  });

  it('reads the last pair of a recorded trajectory, as the Encounter does', () => {
    const state = treatedEncounter();
    state.details = { ...state.details, preIvtBP: '200/110 then 175/95' };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('pre-IVT BP 200/110 then 175/95 at 12:38');
    expect(note).not.toContain('not below 185/110');
  });
});

// A thrombolytic given and an artery punctured, with both consents recorded as Declined.
function declinedConsentEncounter() {
  const state = treatedEncounter();
  Object.assign(state.actions, { punctureTime: '2026-12-26T13:20', discussion: 'Discussed (explicitly recorded)',
    consent: 'Declined', consentTime: '2026-12-26T12:30', evtDiscussion: 'Discussed', evtConsent: 'Declined', evtConsentTime: '2026-12-26T13:00' });
  state.decisions = { ivt: 'Recommended', evt: 'Recommended' };
  Object.assign(state.note, { symptoms: 'sudden global aphasia, dense right hemiplegia', pmh: 'hypertension, CKD stage 3',
    chiefComplaint: 'sudden aphasia and right arm weakness' });
  return state;
}

describe('Team handoff: the discussion and consent record', () => {
  it.each(VARIANTS)('carries a Declined consent and its reconcile flag in the %s %s note', (documentFormat, consultationType) => {
    const note = buildSummary({ ...declinedConsentEncounter(), documentFormat, consultationType }, now);
    expect(note).toContain('IVT consent status: Declined [administration recorded; reconcile]');
    expect(note).toContain('EVT consent status: Declined [puncture recorded; reconcile]');
  });

  it('carries the discussion record and the consent times with it', () => {
    const note = buildSummary({ ...declinedConsentEncounter(), documentFormat: 'handoff', consultationType: 'video' }, now);
    expect(note).toContain('IVT discussion: Discussed (explicitly recorded)');
    expect(note).toContain('EVT discussion: Discussed');
    expect(note).toContain('IVT consent time: 2026-12-26 12:30');
    expect(note).toContain('EVT consent time: 2026-12-26 13:00');
  });

  it('still leaves the free-text discussion details to the longer forms', () => {
    const state = declinedConsentEncounter();
    state.actions = { ...state.actions, discussionDetails: 'LONG NARRATIVE NOT FOR THE COMPACT HANDOFF' };
    expect(buildSummary({ ...state, documentFormat: 'handoff', consultationType: 'video' }, now)).not.toContain('LONG NARRATIVE');
    expect(buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now)).toContain('LONG NARRATIVE');
  });
});

describe('Team handoff: the presenting deficit and the history', () => {
  it('states the deficit the receiving team re-examines against', () => {
    const note = buildSummary({ ...declinedConsentEncounter(), documentFormat: 'handoff', consultationType: 'video' }, now);
    expect(note).toContain('Deficit: sudden global aphasia, dense right hemiplegia');
    expect(note).toContain('PMH: hypertension, CKD stage 3');
  });

  it('states a missing deficit rather than omitting the line, in an ICH scored only by GCS', () => {
    const state = newEncounter();
    Object.assign(state.note, { diagnosisCategory: 'ich', age: '77', sex: 'M' });
    state.gcs = { eye: '3', verbal: '2', motor: '5' };
    const note = buildSummary({ ...state, documentFormat: 'handoff', consultationType: 'video' }, now);
    expect(note).toContain('Deficit: [symptoms not documented]');
    expect(note).not.toContain('PMH:');
  });

  it('puts the deficit above the onset and the examination', () => {
    const note = buildSummary({ ...declinedConsentEncounter(), documentFormat: 'handoff', consultationType: 'video' }, now);
    const lines = note.split('\n');
    expect(lines.findIndex(line => line.startsWith('Deficit:'))).toBeLessThan(lines.findIndex(line => line.startsWith('Last known well')));
    expect(lines.findIndex(line => line.startsWith('Deficit:'))).toBeLessThan(lines.findIndex(line => line.startsWith('NIHSS:')));
  });
});

// Every checklist item answered No and the review attested, beside entered values that contradict four of those answers.
function contradictedSafetyEncounter() {
  const state = newEncounter();
  Object.assign(state.note, { diagnosisCategory: 'ischemic', age: '70', weight: '70', sex: 'M',
    lkwDate: '2026-12-26', lkwTime: '13:00', plateletCount: '40', lastDOACType: 'warfarin', inr: '3.5',
    glucose: '38', medications: 'aspirin 81 mg daily', ivtContraindicationsReviewed: true,
    tnkContraindicationChecklist: Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false])) });
  return state;
}

describe('safety review line against contradicted answers', () => {
  it.each(VARIANTS)('qualifies the attestation in the %s %s note', (documentFormat, consultationType) => {
    const note = buildSummary({ ...contradictedSafetyEncounter(), documentFormat, consultationType }, now);
    expect(note).toContain('IVT safety review: marked complete by clinician; 4 "No" answers contradicted by entered values');
  });

  it('no longer reports an all-No checklist as a clean one', () => {
    const note = buildSummary({ ...contradictedSafetyEncounter(), documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('Recorded safety concerns: none; every checklist item answered No, 4 of them contradicted by entered values');
    expect(note).not.toContain('Recorded safety concerns: none; every checklist item answered No\n');
  });

  it('counts one contradiction in the singular and keeps the unanswered count', () => {
    const state = contradictedSafetyEncounter();
    Object.assign(state.note, { lastDOACType: '', inr: '', glucose: '90', medications: '' });
    state.note.tnkContraindicationChecklist = { ...state.note.tnkContraindicationChecklist, currentICH: undefined };
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('IVT safety review: marked complete by clinician; 1 "No" answer contradicted by entered values; 1 checklist item unanswered (checklist incomplete)');
  });

  it('leaves a review with no contradictions unqualified', () => {
    const state = contradictedSafetyEncounter();
    Object.assign(state.note, { plateletCount: '250', lastDOACType: 'none', inr: '1.0', glucose: '110', medications: 'none' });
    const note = buildSummary({ ...state, documentFormat: 'consultation', consultationType: 'video' }, now);
    expect(note).toContain('Recorded safety concerns: none; every checklist item answered No');
    expect(note).toContain('IVT safety review: marked complete by clinician');
    expect(note).not.toContain('contradicted by entered values');
  });
});

const applyWorksheet = (state, id, answers) => {
  let next = state;
  for (const [key, value] of Object.entries(answers)) next = updateEncounter(next, previous => updateSupplementaryField(previous, id, key, value));
  next = updateEncounter(next, previous => updateSupplementaryField(previous, id, 'reviewed', true));
  return updateEncounter(next, previous => applySupplementaryScore(previous, id));
};
const abcd2Applied = () => {
  const state = newEncounter();
  state.note = { ...state.note, diagnosisCategory: 'tia', age: '72', presentingBP: '150/95' };
  return applyWorksheet(state, 'abcd2', { tiaConfirmed: true, initialSystolic: '150', initialDiastolic: '95', clinicalFeatures: 'weakness', duration: '10to59', diabetes: true });
};

describe('a score applied to the Encounter from a worksheet', () => {
  it('survives an age correction inside the same ABCD² band', () => {
    const applied = abcd2Applied();
    expect(applied.dapt.abcd2).toBe(6);
    const corrected = updateEncounter(applied, previous => ({ ...previous, note: { ...previous.note, age: '73' } }));
    expect(corrected.dapt.abcd2).toBe(6);
    // The worksheet and the Encounter must not answer the same question differently at the same moment.
    expect(supplementaryResult(corrected, 'abcd2').score).toBe(6);
  });

  it('keeps the number in the note the clinician copies', () => {
    const corrected = updateEncounter(abcd2Applied(), previous => ({ ...previous, note: { ...previous.note, age: '73' } }));
    expect(buildSummary({ ...corrected, documentFormat: 'consultation', consultationType: 'phone' }, now)).toContain('ABCD²: 6/7 (reviewed)');
  });

  it('withdraws the worksheet attestation and its provenance, so re-applying needs a new attestation', () => {
    const corrected = updateEncounter(abcd2Applied(), previous => ({ ...previous, note: { ...previous.note, age: '73' } }));
    expect(supplementaryReviewed(corrected, 'abcd2')).toBe(false);
    expect(corrected.supplementary.applied.abcd2).toBeUndefined();
    expect(updateEncounter(corrected, previous => applySupplementaryScore(previous, 'abcd2')).supplementary.applied.abcd2).toBeUndefined();
  });

  it('is not erased by a later unrelated edit either', () => {
    let state = updateEncounter(abcd2Applied(), previous => ({ ...previous, note: { ...previous.note, age: '73' } }));
    state = updateEncounter(state, previous => ({ ...previous, note: { ...previous.note, glucose: '110' } }));
    expect(state.dapt.abcd2).toBe(6);
  });

  it('still goes when the edit changes the score the worksheet produces', () => {
    const crossed = updateEncounter(abcd2Applied(), previous => ({ ...previous, note: { ...previous.note, age: '59' } }));
    expect(supplementaryResult(crossed, 'abcd2').score).toBe(5);
    expect(crossed.dapt.abcd2).toBe('');
  });

  it('still goes when the working diagnosis means the score no longer applies', () => {
    const changed = updateEncounter(abcd2Applied(), previous => ({ ...previous, note: { ...previous.note, diagnosisCategory: 'ischemic' } }));
    expect(changed.dapt.abcd2).toBe('');
  });

  it('keeps an applied ASPECTS across an age correction, and still withdraws it when the CT read changes', () => {
    const state = newEncounter();
    state.note = { ...state.note, diagnosisCategory: 'ischemic' };
    const applied = applyWorksheet(state, 'aspects-regions', { hemisphere: 'left', regions: Object.fromEntries(ASPECTS_REGIONS.map(region => [region.key, false])) });
    expect(applied.aspects).toBe(10);
    expect(updateEncounter(applied, previous => ({ ...previous, note: { ...previous.note, age: '73' } })).aspects).toBe(10);
    // The two ASPECTS worksheets score the documented head CT itself, so a different read may make the regions stale.
    expect(updateEncounter(applied, previous => ({ ...previous, note: { ...previous.note, ctResults: 'Normal head CT; no early ischemic change.' } })).aspects).toBe('');
  });
});
