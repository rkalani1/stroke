// The cautions the Encounter shows and the generated note has to carry, exhaustive sweep of 7.21.0 (2026-12-26d).
// Each case here is one caution, hold or qualifier that the screen displays and that reached no note variant: the
// phase-specific BP limit, the anticoagulant dose intent and last-dose time, an implausible adult weight, the safety
// record of a treatment recorded outside acute ischemic stroke, thrombolysis past 4.5 h with no imaging selection, the
// creatinine unit caution, a retained post-lytic complication, a withdrawn safety review, an administered dose on an
// incomplete record, the EVT reconciliation flags on an unusable timestamp, and the postpartum cue.
// Expected values come from the entries and the sources quoted below, not from the implementation. Synthetic data only.
//
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), archived transcription:
//   ais-2026-72 (COR 1): BP "lowered below 185 mmHg and DBP below 110 mmHg before initiating IVT therapy".
//   ais-2026-74 (COR 1): "After IVT treatment, BP is recommended to be maintained below 180/105 mmHg for at least the
//       first 24 hours".
//   ais-2026-76 (COR 2a): EVT, "at or below 180/105 mmHg during and for 24 hours after the procedure".
//   ais-2026-73 (COR 2a): "for whom EVT is planned and who have not received IVT", "at or below 185/110 mmHg".
//   ais-2026-98 (COR 1): IVT "within 4.5 hours"; tenecteplase 0.25 mg/kg (maximum 25 mg).
//   ais-2026-100 (COR 2a, B-R): imaging-selected IVT beyond the standard window (WAKE-UP DWI-FLAIR mismatch treated
//       within 4.5 h of symptom recognition; EXTEND perfusion mismatch, ischemic core <70 mL).
// Therapeutic LMWH within 24 h is an absolute exclusion on the app's own IVT checklist (clinical/safety-items.js).
// Creatinine: 1 mg/dL = 88.4 µmol/L; above 20 mg/dL the app asks for unit confirmation (src/calculators.js).
// Adult IVT dose arithmetic is withheld below 30 kg (src/components/CaseBar.jsx doseHold, src/Encounter.jsx).
import { describe, expect, it } from 'vitest';
import { buildSummary, newEncounter, updateEncounter, bpPhaseLimitReview, ivtImagingSelectionGap } from '../src/workspace-state.js';
import { caseSummary } from '../src/components/CaseBar.jsx';
import * as clinicalReview from '../src/encounter-clinical-review.js';
import { DOCUMENT_FORMATS } from '../src/documentation-output.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';

const now = new Date('2026-12-26T14:00:00').getTime();
const VARIANTS = DOCUMENT_FORMATS.flatMap(([format]) => ['phone', 'video'].map(consultationType => [format, consultationType]));
const everyVariant = state => VARIANTS.map(([documentFormat, consultationType]) =>
  [`${documentFormat}/${consultationType}`, buildSummary({ ...state, documentFormat, consultationType }, now)]);
const oneNote = (state, documentFormat = 'consultation', consultationType = 'video') => buildSummary({ ...state, documentFormat, consultationType }, now);
// Every variant carries the phrase, so no note format drops a caution the screen showed.
const expectEveryVariant = (state, phrase) => {
  for (const [variant, note] of everyVariant(state)) expect(note, variant).toContain(phrase);
};
const expectNoVariant = (state, phrase) => {
  for (const [variant, note] of everyVariant(state)) expect(note, variant).not.toContain(phrase);
};

const ischemic = (note = {}, state = {}) => {
  const base = newEncounter();
  Object.assign(base.note, { diagnosisCategory: 'ischemic', age: '70', sex: 'M', weight: '80', lkwDate: '2026-12-26', lkwTime: '09:00', ...note });
  return { ...base, ...state };
};
const allAnsweredNo = state => ({ ...state, note: { ...state.note, tnkContraindicationChecklist: Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false])), ivtContraindicationsReviewed: true } });
const givenTnk = (state, { dose = '20', at = '2026-12-26T11:00' } = {}) => ({
  ...state, drug: 'TNK', decisions: { ...state.decisions, ivt: 'Recommended' },
  actions: { ...state.actions, administered: true, administrationTime: at, administeredDose: dose, agentConfirmed: 'TNK' }
});

describe('the phase-specific BP limit reaches the note (ais-2026-72/73/74/76)', () => {
  it('carries the post-IVT limit beside a BP of 190/108 with thrombolysis recorded', () => {
    // 190/108 is above 180/105; the first 24 h after IVT are COR 1, and this note is what the ICU team reads.
    const state = givenTnk(ischemic({ presentingBP: '190/108' }));
    expectEveryVariant(state, 'Not below the post-IVT limit of 180/105');
  });

  it('states the entered BP against the pre-IVT limit on the administration line when no pre-IVT BP is recorded', () => {
    const state = givenTnk(ischemic({ presentingBP: '190/108' }));
    expectEveryVariant(state, 'pre-IVT BP not documented [entered BP 190/108 not below 185/110 before IVT; record the last pre-IVT BP and time]');
  });

  it('adds no clause of its own when no BP was entered, which every format already states', () => {
    const state = givenTnk(ischemic());
    expectEveryVariant(state, 'pre-IVT BP not documented');
    expectNoVariant(state, 'pre-IVT BP not documented [');
    expect(oneNote(state)).toContain('Vitals: BP not documented');
  });

  it('checks the entered BP when the recorded pre-IVT BP is not readable as a pair', () => {
    const state = { ...givenTnk(ischemic({ presentingBP: '190/108' })), details: { preIvtBP: 'see nursing flowsheet' } };
    expectEveryVariant(state, '[entered BP 190/108 not below 185/110 before IVT; record the last pre-IVT BP and time]');
  });

  it('carries the pre-IVT limit before any treatment is recorded', () => {
    expectEveryVariant(ischemic({ presentingBP: '190/95' }), 'Not below 185/110 (pre-IVT)');
  });

  it('carries the EVT limit while a procedure is recorded', () => {
    const state = ischemic({ presentingBP: '190/108', ticiScore: '2b' }, { actions: { ...newEncounter().actions, punctureTime: '2026-12-26T12:00' } });
    expectEveryVariant(state, 'Above 180/105 (during and 24 h after EVT)');
  });

  it('carries the EVT-without-IVT limit once thrombolysis is declined', () => {
    const state = ischemic({ presentingBP: '190/112' }, { decisions: { ivt: 'Not recommended', evt: 'Recommended' } });
    expectEveryVariant(state, 'Above 185/110 (before EVT without IVT)');
  });

  it('adds nothing to a BP at goal for its phase', () => {
    const atGoal = givenTnk(ischemic({ presentingBP: '150/80' }));
    expectNoVariant(atGoal, '180/105');
    expectNoVariant(atGoal, '185/110');
    expect(oneNote(atGoal)).toContain('Vitals: BP 150/80');
  });

  it('leaves an unreadable pair to its own flag rather than asserting a limit', () => {
    const state = ischemic({ presentingBP: '190' });
    expect(bpPhaseLimitReview(state, now)).toBe('');
    expect(oneNote(state)).toContain('[BP 190 invalid; correct before interpretation]');
  });

  // One rule for the screen and the note: the case bar's own sentence, or nothing.
  it('agrees with the case bar over a grid of phases, diagnoses and readings', () => {
    const readings = ['', '150/80', '184/109', '185/110', '186/111', '190/108', '221/121'];
    const phases = [
      ['before treatment', state => state],
      ['IVT recorded', state => givenTnk(state)],
      ['IVT declined', state => ({ ...state, decisions: { ...state.decisions, ivt: 'Not recommended' } })],
      ['EVT recorded', state => ({ ...state, note: { ...state.note, ticiScore: '2b' }, actions: { ...state.actions, punctureTime: '2026-12-26T12:00' } })],
      ['EVT more than 24 h ago', state => ({ ...state, note: { ...state.note, ticiScore: '2b' }, actions: { ...state.actions, punctureTime: '2026-12-24T12:00' } })],
      ['no reperfusion', state => ({ ...state, note: { ...state.note, lkwDate: '2026-12-24', lkwTime: '09:00', vesselOcclusion: ['None'] }, decisions: { ivt: 'Not recommended', evt: 'Not recommended' } })]
    ];
    const diagnoses = [['ischemic', 'acute'], ['ischemic', 'follow-up'], ['ich', 'acute'], ['mimic', 'acute'], ['tia', 'acute']];
    let compared = 0;
    for (const [diagnosisCategory, context] of diagnoses) {
      for (const presentingBP of readings) {
        for (const [, phase] of phases) {
          const state = phase(ischemic({ diagnosisCategory, presentingBP }, { context }));
          const where = `${diagnosisCategory}/${context} ${presentingBP || 'no BP'}`;
          const bar = caseSummary(state, now).bpTitle || '';
          const [sbp] = presentingBP.split('/').map(Number);
          // Two case-bar cues this helper deliberately does not model, so the note never contradicts the screen:
          // the acute-ICH target above 140 systolic, and the low-side cues, which warn against lowering.
          const deferred = context === 'acute' && diagnosisCategory === 'ich' && (sbp > 140 || sbp < 130);
          if (deferred) expect(bpPhaseLimitReview(state, now), where).toBe('');
          else expect(bpPhaseLimitReview(state, now), where).toBe(bar);
          compared += 1;
        }
      }
    }
    expect(compared).toBe(diagnoses.length * readings.length * phases.length);
  });
});

describe('the anticoagulant entries that decide whether an exposure blocks thrombolysis', () => {
  it('states a missing last-dose time rather than dropping the line', () => {
    // The IVT card is held for exactly this entry; therapeutic LMWH within 24 h is an absolute exclusion, so the
    // timing is the whole question and silence reads as a complete anticoagulant record.
    const state = allAnsweredNo(ischemic({ lastDOACType: 'lmwh', anticoagulantDoseIntent: 'therapeutic' }));
    expectEveryVariant(state, 'Last anticoagulant dose: not documented');
    expectEveryVariant(state, 'LMWH dose intent: therapeutic');
  });

  it('states a missing LMWH dose intent', () => {
    expectEveryVariant(ischemic({ lastDOACType: 'lmwh' }), 'LMWH dose intent: not documented');
  });

  it('states a missing UFH dose intent', () => {
    expectEveryVariant(ischemic({ lastDOACType: 'heparin' }), 'UFH dose intent: not documented');
  });

  it('states a missing last-dose time for a DOAC too', () => {
    expectEveryVariant(ischemic({ lastDOACType: 'apixaban' }), 'Last anticoagulant dose: not documented');
  });

  it('keeps a recorded last-dose time and a recognized UFH intent', () => {
    const state = ischemic({ lastDOACType: 'heparin', anticoagulantDoseIntent: 'prophylactic', lastDOACDose: '2026-12-26T06:00' });
    expectEveryVariant(state, 'UFH dose intent: prophylactic SC');
    expectEveryVariant(state, 'Last anticoagulant dose: 2026-12-26 06:00');
    expectNoVariant(state, 'Last anticoagulant dose: not documented');
  });

  it('says nothing about a dose or intent when no agent is recorded', () => {
    expectNoVariant(ischemic({ lastDOACType: 'none' }), 'Last anticoagulant dose');
  });
});

describe('an implausible adult weight travels with the weight and the dose derived from it', () => {
  it('annotates a weight below 30 kg wherever the note prints it', () => {
    // 25 kg is a decimal or transposition slip for 85; a quarter-dose tenecteplase documented as correct is a
    // treatment-failure risk, and the note's own administered-dose check measures against this same weight.
    const state = givenTnk(ischemic({ weight: '25' }), { dose: '6.3' });
    expectEveryVariant(state, '25 kg [below 30 kg; implausible for adult dosing, confirm kilograms and decimal placement]');
  });

  it('says the calculated dose and the dose check are unreliable until the kilograms are confirmed', () => {
    const state = givenTnk(ischemic({ weight: '25' }), { dose: '6.3' });
    expectEveryVariant(state, 'calculated 6.25 mg by 0.25 mg/kg for 25 kg; administered dose recorded as 6.3 mg) [calculated from 25 kg, an implausible adult weight; the calculated dose and this dose check are unreliable until the kilograms are confirmed]');
  });

  it('adds nothing to a plausible adult weight', () => {
    const state = givenTnk(ischemic({ weight: '85' }), { dose: '21.25' });
    expectNoVariant(state, 'implausible');
    expect(oneNote(state)).toContain('Wt 85 kg');
  });
});

describe('the safety record of a treatment recorded outside acute ischemic stroke (SWEEP-03)', () => {
  const withConcern = diagnosisCategory => {
    const concern = SAFETY_ITEMS.find(item => item.label === 'Active internal bleeding');
    const state = ischemic({ diagnosisCategory, tnkContraindicationChecklist: { [concern.id]: true }, ivtContraindicationsReviewed: true });
    return givenTnk(state, { at: '2026-12-26T09:00' });
  };

  it.each(['ich', 'sah', 'tia', 'cvt', 'mimic', 'other', ''])('keeps the concerns, the attestation and the decisions for a %s encounter', diagnosisCategory => {
    const state = withConcern(diagnosisCategory);
    expectEveryVariant(state, 'Recorded safety concerns: Active internal bleeding');
    expectEveryVariant(state, 'IVT safety review: marked complete by clinician; recorded concerns remain');
    expectEveryVariant(state, 'IVT clinician decision: Recommended');
    expectEveryVariant(state, 'EVT clinician decision: not documented');
  });

  it('prints the reconciliation flag before the safety lines it qualifies', () => {
    const note = oneNote(withConcern('ich'));
    expect(note).toContain('Recorded reperfusion treatment: [working diagnosis Intracerebral hemorrhage, not acute ischemic stroke; reconcile]');
    expect(note.indexOf('Recorded reperfusion treatment')).toBeLessThan(note.indexOf('Recorded safety concerns'));
  });

  it('does not project the ischemic imaging screen into a hemorrhage note', () => {
    const state = { ...withConcern('ich'), note: { ...withConcern('ich').note, lkwUnknown: true, discoveryDate: '2026-12-26', discoveryTime: '08:00' } };
    expectNoVariant(state, 'Wake-up / unknown-onset imaging screen');
  });

  it('keeps the safety lines out of an encounter with no treatment recorded', () => {
    expectNoVariant(ischemic({ diagnosisCategory: 'ich' }), 'Recorded safety concerns');
    expectNoVariant(ischemic({ diagnosisCategory: 'ich' }), 'IVT safety review');
  });
});

describe('thrombolysis beyond the standard window with no imaging selection recorded', () => {
  const lateIvt = (note = {}) => givenTnk(allAnsweredNo(ischemic({ lkwTime: '04:00', ...note })));

  it('names the elapsed time and the missing mismatch on the administration line', () => {
    expectEveryVariant(lateIvt(), '[given 7.0 h after LKW and no MRI or perfusion mismatch recorded; confirm the imaging-selected pathway]');
  });

  it('names an unknown LKW the same way', () => {
    const state = lateIvt({ lkwUnknown: true, discoveryDate: '2026-12-26', discoveryTime: '10:30' });
    expectEveryVariant(state, '[given with LKW unknown and no MRI or perfusion mismatch recorded; confirm the imaging-selected pathway]');
  });

  it('drops the flag once a DWI-FLAIR mismatch is recorded', () => {
    const state = lateIvt({ wakeUpStrokeWorkflow: { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true } } });
    expect(ivtImagingSelectionGap(state, now)).toBe('');
    expectNoVariant(state, 'confirm the imaging-selected pathway');
  });

  it('drops the flag for a perfusion mismatch inside the EXTEND core limit', () => {
    const state = lateIvt({ coreVolume: '20', penumbraVolume: '90' });
    expect(ivtImagingSelectionGap(state, now)).toBe('');
    expectNoVariant(state, 'confirm the imaging-selected pathway');
  });

  it('keeps a perfusion mismatch over a large ischemic core flagged', () => {
    // A ratio and a mismatch volume over a core of 90 mL are not an imaging selection (EXTEND: core <70 mL).
    const state = lateIvt({ coreVolume: '90', penumbraVolume: '200' });
    expectEveryVariant(state, 'confirm the imaging-selected pathway');
  });

  it('adds nothing inside 4.5 h of a known LKW', () => {
    expectNoVariant(givenTnk(allAnsweredNo(ischemic())), 'confirm the imaging-selected pathway');
  });
});

describe('the creatinine unit caution', () => {
  it('carries the unit caution with a creatinine above 20 mg/dL', () => {
    expectEveryVariant(ischemic({ creatinine: '25' }), '[above 20 mg/dL; confirm the unit — if the laboratory reports µmol/L, divide by 88.4 and re-enter]');
  });

  it('carries the creatinine into the Team handoff, which used to drop it', () => {
    expect(oneNote(ischemic({ creatinine: '25' }), 'handoff')).toContain('Cr 25 mg/dL [above 20 mg/dL; confirm the unit');
  });

  it('leaves a plausible creatinine bare and an out-of-range one invalid', () => {
    expectNoVariant(ischemic({ creatinine: '1.2' }), 'confirm the unit');
    expectEveryVariant(ischemic({ creatinine: '35' }), '[35 invalid; correct before interpretation]');
  });
});

describe('a post-lytic complication the Encounter still acts on', () => {
  const lytic = details => ({ ...givenTnk(ischemic()), details });

  it('keeps a recorded hemorrhage grade when the post-treatment review select was cleared', () => {
    expectEveryVariant(lytic({ hemorrhagicTransformation: 'PH2' }), 'Post-treatment hemorrhagic transformation review: PH2 [retained from an earlier post-treatment review; the Encounter still acts on it]');
  });

  it('keeps recorded angioedema when the review was switched to EVT', () => {
    expectEveryVariant(lytic({ reperfusionReview: 'After EVT', postTreatmentAngioedema: 'yes' }), 'Post-treatment angioedema observed: Yes [retained from an earlier post-treatment review; the Encounter still acts on it]');
  });

  it('marks nothing as retained when the review itself records them', () => {
    const state = lytic({ reperfusionReview: 'After IV thrombolysis', hemorrhagicTransformation: 'PH2', postTreatmentAngioedema: 'yes' });
    expectEveryVariant(state, 'Post-treatment hemorrhagic transformation review: PH2');
    expectNoVariant(state, 'retained from an earlier post-treatment review');
  });

  it('stays silent where the Encounter itself raises nothing', () => {
    // The alert needs a recorded administration; without one the screen shows nothing, so neither does the note.
    expectNoVariant({ ...ischemic(), details: { hemorrhagicTransformation: 'PH2' } }, 'retained from an earlier post-treatment review');
  });
});

describe('a safety review the examination withdrew', () => {
  const stale = () => updateEncounter(allAnsweredNo(ischemic()), prev => ({ ...prev, nihss: { ...prev.nihss, '1a_consciousness': '1 — Not alert (1)' } }));

  it('records the withdrawal rather than printing it as a review never done', () => {
    const state = stale();
    expect(state.safetyReviewStale).toBe(true);
    expectEveryVariant(state, 'IVT safety review: withdrawn — the examination changed after the attestation; confirm the safety review again for the current NIHSS');
  });

  it('still prints "not documented" for a review that was never given', () => {
    expectEveryVariant(ischemic(), 'IVT safety review: not documented');
  });
});

describe('an administered dose on an incomplete administration record (SWEEP-04)', () => {
  it('retains a dose entered with no agent and no timestamp', () => {
    const state = { ...ischemic(), actions: { ...newEncounter().actions, administered: true, administeredDose: '20' } };
    expectEveryVariant(state, 'not documented as given (agent not selected; timestamp not entered); administered dose recorded as 20 mg, retained for review');
  });

  it('retains a dose entered against a future timestamp, with its own dose check', () => {
    const state = { ...ischemic(), drug: 'TNK', actions: { ...newEncounter().actions, administered: true, administeredDose: '25', administrationTime: '2027-06-01T10:00' } };
    expectEveryVariant(state, 'administered dose recorded as 25 mg [differs from the calculated dose by more than 10%; confirm dose and weight], retained for review');
  });

  it('does not call an unreadable dose entry retained for review', () => {
    const state = { ...ischemic(), actions: { ...newEncounter().actions, administered: true, administeredDose: '20mg' } };
    expectEveryVariant(state, '[administered dose 20mg invalid; correct before interpretation]');
    expectNoVariant(state, 'retained for review');
  });
});

describe('EVT reconciliation flags survive an unusable timestamp (SWEEP-05)', () => {
  const evt = (actions, note = {}, decisions = {}) => ischemic({ ticiScore: '2b', ...note }, { actions: { ...newEncounter().actions, ...actions }, decisions: { ivt: '', evt: '', ...decisions } });

  it('keeps the decision flag on a future puncture time', () => {
    const state = evt({ punctureTime: '2026-12-26T18:00' });
    expectEveryVariant(state, "EVT puncture: 2026-12-26 18:00 (invalid or future; correct before interpretation) [EVT clinician decision is 'not documented'; reconcile]");
  });

  it('keeps the decision flag on a calendar-invalid puncture time', () => {
    expectEveryVariant(evt({ punctureTime: '2026-02-30T08:00' }), "[EVT clinician decision is 'not documented'; reconcile]");
  });

  it('keeps the mTICI flag on an unusable reperfusion time', () => {
    const state = evt({ punctureTime: '2026-12-26T09:00', reperfusionTime: '2026-02-30T08:00' }, { ticiScore: '0' }, { evt: 'Recommended' });
    expectEveryVariant(state, '[mTICI 0 recorded with a reperfusion time; review]');
  });

  it('still prints the flag for a usable time', () => {
    expectEveryVariant(evt({ punctureTime: '2026-12-26T09:00' }), "EVT puncture: 2026-12-26 09:00 [EVT clinician decision is 'not documented'; reconcile]");
  });
});

describe('the postpartum cue', () => {
  it('carries the sentence the screen shows beside the recorded care context', () => {
    const state = { ...allAnsweredNo(ischemic()), details: { specialContext: 'Pregnancy / postpartum' } };
    expectEveryVariant(state, 'Checklist answer to confirm: Care context is pregnancy / postpartum and Pregnancy is answered No: confirm postpartum status, days since delivery and obstetric input.');
  });

  it('adds nothing when Pregnancy is answered Yes', () => {
    const answered = allAnsweredNo(ischemic());
    const state = { ...answered, note: { ...answered.note, tnkContraindicationChecklist: { ...answered.note.tnkContraindicationChecklist, pregnancy: true } }, details: { specialContext: 'Pregnancy / postpartum' } };
    expectNoVariant(state, 'Checklist answer to confirm');
  });
});

describe('the EVT consent qualifiers have one home, on the live consent entry', () => {
  it('no longer exports the unreachable consent builder', () => {
    expect(clinicalReview.buildEvtConsentText).toBeUndefined();
  });

  it('asks for the circumstances behind a presumed EVT consent basis', () => {
    const state = ischemic({}, { actions: { ...newEncounter().actions, evtConsent: 'Presumed basis', punctureTime: '2026-12-26T12:00' } });
    expectEveryVariant(state, 'EVT consent status: Presumed basis [presumed consent basis recorded; verify and document the circumstances]');
  });

  it('asks the same of a presumed IVT consent basis', () => {
    const state = givenTnk(ischemic());
    expectEveryVariant({ ...state, actions: { ...state.actions, consent: 'Presumed basis' } }, 'IVT consent status: Presumed basis [presumed consent basis recorded; verify and document the circumstances]');
  });

  it('leaves an explicitly recorded consent unqualified', () => {
    const state = ischemic({}, { actions: { ...newEncounter().actions, evtConsent: 'Informed consent' } });
    expectEveryVariant(state, 'EVT consent status: Informed consent');
    expectNoVariant(state, 'presumed consent basis recorded');
  });
});
