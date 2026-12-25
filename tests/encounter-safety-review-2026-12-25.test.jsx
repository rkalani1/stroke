// Independent safety review of the Encounter changes, 2026-12-25: combined findings that the single findings did not cover.
// Expected values come from the entries and from the sources quoted here. Sentences are read from the rendered text, not
// from its markup. Synthetic data only.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), archived transcription:
//  ais-2026-72 (COR 1): SBP "lowered below 185 mmHg and DBP below 110 mmHg before initiating IVT therapy".
//  ais-2026-74 (COR 1): "After IVT treatment, BP is recommended to be maintained below 180/105 mmHg for at least the first 24 hours."
//  ais-2026-100 / -101: IVT for an unknown onset needs a DWI-FLAIR mismatch within 4.5 h of recognition, or salvageable
//      penumbra "within 9 hours of the midpoint of sleep".
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Encounter, { bulkNoPatch } from '../src/Encounter.jsx';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { evaluateVideoTreatment, safetyChecklistSignals, sleepMidpointIssue } from '../src/encounter-clinical-review.js';
import { ivtHold } from '../src/ivt-hold.js';
import { buildSummary, encounterTiming, newEncounter, protocolEncounter } from '../src/workspace-state.js';

const DAY = '2026-12-25', EVE = '2026-12-24', NOW = new Date(`${DAY}T10:00:00`).getTime();
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
// Ischemic stroke 2 h after LKW, 80 kg, TNK selected, every safety item answered No and reviewed: the IVT screen is met.
const ischemic = (patch = {}) => make({ consultationType: 'video', nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
  note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '08:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true, ...patch.note } });
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const page = (state, now = NOW) => plain(renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />));
// The IVT line as the Encounter evaluates it.
const ivt = (state, now = NOW) => {
  const timing = encounterTiming(state.note, now);
  return evaluateVideoTreatment({ note: { ...state.note, nihss: state.reportedNihss }, clock: timing.clock ? { total: timing.hours, label: timing.label } : null, aspects: state.aspects, now: new Date(now), encounter: true }).tnk;
};
const dose = (state, now = NOW) => caseSummary(state, now).dose;
const note = (state, now = NOW, documentFormat = 'consultation') => buildSummary({ ...state, documentFormat }, now);
const MRI = { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true }, mriLesionExtentReviewed: true, dwiLesionUnderOneThirdMCA: true };
const UNKNOWN = { lkwUnknown: true, lkwDate: '', lkwTime: '', discoveryDate: DAY, discoveryTime: '08:20' }, BEDTIME = { lkwDate: EVE, lkwTime: '22:30', discoveryDate: DAY, discoveryTime: '08:20' };

describe('"Mark unanswered as No" beside an anticoagulant that the exposure entry does not cover', () => {
  const ITEMS = ['warfarinElevatedINR', 'recentDOAC', 'recentHeparin', 'medicationReconciliation'];
  const filled = entries => { const { note: n, aspects } = ischemic({ note: { tnkContraindicationChecklist: {}, ...entries } }); return bulkNoPatch({}, safetyChecklistSignals(n, NOW, {}, aspects)); };
  it.each([
    ['none', 'apixaban 5 mg twice daily', 'an'], ['none', 'argatroban infusion', 'an'], ['', 'Lovenox 80 mg', 'an'], ['warfarin', 'warfarin 5 mg, enoxaparin 80 mg every 12 h', 'another'], ['apixaban', 'apixaban, heparin infusion', 'another']
  ])('exposure "%s", record "%s": no "No" for any drug class', (lastDOACType, medications, article) => {
    const entries = { lastDOACType, medications, inr: '1.4', lastDOACDose: '2026-12-22T08:00' }, patch = filled(entries);
    for (const id of ITEMS) expect(patch, id).not.toHaveProperty(id);
    const signals = safetyChecklistSignals(ischemic({ note: entries }).note, NOW);
    for (const id of ITEMS.slice(0, 3)) expect(signals[id]).toEqual({ reason: `medication record names ${article} anticoagulant`, conflict: false });
  });
  it('still answers them when the record names no other agent', () => {
    for (const entries of [{ lastDOACType: 'none', medications: 'amlodipine' }, { lastDOACType: 'apixaban', medications: 'Eliquis 5 mg', lastDOACDose: '2026-12-22T08:00' }]) for (const id of ITEMS) expect(filled(entries)[id], id).toBe(false);
  });
});

describe('what can be corrected is named, and what else is missing beside it', () => {
  const CORRECT = 'Correct BP 190/112 (must be below 185/110 before IVT)', OUTSIDE = 'MRI mismatch and recognition time are documented; age 84 is above the WAKE-UP limit (80).';
  it.each([['an unknown LKW', UNKNOWN], ['a bedtime LKW', BEDTIME]])('outside the WAKE-UP population with %s, BP and anticoagulant come first', (_, times) => {
    const at = extra => ischemic({ note: { ...times, age: '84', wakeUpStrokeWorkflow: MRI, ...extra } });
    expect(ivt(at({}))).toMatchObject({ caution: true, reason: expect.stringContaining(OUTSIDE) });
    expect(ivt(at({ presentingBP: '190/112' })).reason).toContain(CORRECT);
    expect(ivt(at({ glucose: '45' })).reason).toContain('Correct glucose 45 mg/dL (50–400 for IVT)');
    expect(ivt(at({ presentingBP: '' })).reason).toContain('Document valid current BP and glucose');
    expect(ivt(at({ lastDOACType: 'warfarin', inr: '1.4' })).reason).toMatch(/^INR alone does not establish IVT eligibility\. Resolve the anticoagulant assessment/);
    // The bar holds the dose for the BP and has a reason to give, also where the Protocols card holds nothing.
    const high = at({ presentingBP: '190/112' });
    expect(dose(high)).toMatchObject({ value: 'Held', detail: 'BP not below 185/110' });
    expect(ivtHold(high, NOW).reason).toMatch(/^Correct (the recorded BP|BP 190\/112)/);
  });
  const PATHWAY = 'Onset is unknown: IVT also needs the MRI/recognition or perfusion/sleep-midpoint pathway.';
  it('adds the missing imaging pathway to the BP or glucose correction of an unknown onset', () => {
    const late = { ...UNKNOWN, discoveryDate: EVE, discoveryTime: '04:00' };
    for (const entries of [{ presentingBP: '200/100' }, { glucose: '420' }]) expect(ivt(ischemic({ note: { ...late, ...entries } })).reason).toMatch(new RegExp(`^Correct .* no eligibility is inferred from this screen\\. ${PATHWAY.replace('/', '\\/')}$`));
    const selected = ischemic({ note: { ...UNKNOWN, presentingBP: '200/100', wakeUpStrokeWorkflow: MRI } }), known = ischemic({ note: { presentingBP: '200/100' } });
    for (const state of [selected, known]) expect(ivt(state).reason).toMatch(/no eligibility is inferred from this screen\.$/);
  });
  it('leaves the Protocols sentence as reviewed', () => {
    const { safetyReviewReason } = protocolEncounter(ischemic({ note: { ...UNKNOWN, presentingBP: '200/100' } }), NOW);
    expect(safetyReviewReason).toBe('Correct the recorded BP or severe glucose derangement and reassess persistent deficits before an IVT decision; no eligibility is inferred from this screen.');
  });
});

describe('a sleep midpoint outside LKW and waking', () => {
  // Asleep 22:30–06:30, so the midpoint is 02:30. Typed as 2:30 PM and read at 15:00 it would be half an hour old.
  const AFTERNOON = new Date(`${DAY}T15:00:00`).getTime(), PERFUSION = { coreVolume: '12', penumbraVolume: '60' };
  const slept = (sleepMidpoint, patch = {}, extra = {}) => ischemic({ ...extra, note: { lkwDate: EVE, lkwTime: '22:30', discoveryDate: DAY, discoveryTime: '06:30', ...PERFUSION, wakeUpStrokeWorkflow: { mriAvailable: false, sleepMidpoint }, ...patch } });
  const SLIP = 'follows symptom discovery', slip = slept(`${DAY}T14:30`), right = slept(`${DAY}T02:30`);
  it('is named beside the LKW and in every note', () => {
    expect(sleepMidpointIssue(slip.note, AFTERNOON)).toBe(SLIP);
    expect(page(slip, AFTERNOON)).toContain(`Sleep midpoint ${SLIP}; review the recorded dates and times.`);
    for (const format of ['consultation', 'transfer', 'handoff']) expect(note(slip, AFTERNOON, format)).toContain(`; sleep midpoint: ${DAY} 14:30 [${SLIP}; review recorded dates/times]`);
    const unknown = slept(`${DAY}T14:30`, { lkwUnknown: true });
    expect(note(unknown, AFTERNOON)).toContain(`discovery does not establish onset; sleep midpoint: ${DAY} 14:30 [${SLIP}; review recorded dates/times]`);
    expect(note(unknown, AFTERNOON)).toContain(`CTP (EXTEND): perfusion criteria documented; sleep midpoint ${SLIP}, so the time window is unconfirmed;`);
    const early = slept(`${EVE}T21:30`);
    expect(page(early)).toContain('Sleep midpoint precedes LKW; review the recorded dates and times.');
    expect(note(early)).toContain(`; sleep midpoint: ${EVE} 21:30 [precedes LKW; review recorded dates/times]`);
  });
  it('opens no perfusion window: no met screen and no dose', () => {
    for (const patch of [{}, { lkwUnknown: true }]) {
      const state = slept(`${DAY}T14:30`, patch);
      expect(ivt(state, AFTERNOON)).toMatchObject({ eligible: false, caution: true, reason: `Sleep midpoint ${SLIP}: review the recorded dates and times before relying on the perfusion screen.` });
      expect(dose(state, AFTERNOON)).toMatchObject({ value: 'Held', flag: 'caution', detail: 'check time', title: `Sleep midpoint ${SLIP}; no dose shown unless the IVT decision is Recommended` });
    }
    expect(dose(slept(`${DAY}T14:30`, {}, { decisions: { ivt: 'Recommended' } }), AFTERNOON)).toMatchObject({ label: 'TNK', value: '20 mg' });
  });
  it('is silent for a midpoint that fits, which opens and closes the window as before', () => {
    const MORNING = new Date(`${DAY}T10:30:00`).getTime();
    expect(sleepMidpointIssue(right.note, AFTERNOON)).toBe('');
    expect(ivt(right, MORNING).reason).toMatch(/^EXTEND partial imaging\/time screen met\./);
    expect(dose(right, MORNING)).toMatchObject({ label: 'TNK', value: '20 mg' });
    expect(dose(right, AFTERNOON)).toMatchObject({ value: 'Held', detail: 'past 4.5 h' });
    expect(page(right, AFTERNOON)).not.toMatch(/Sleep midpoint (precedes|follows)/);
  });
  it('changes nothing within 4.5 h of a known LKW', () => {
    const state = ischemic({ note: { ...PERFUSION, discoveryDate: DAY, discoveryTime: '08:30', wakeUpStrokeWorkflow: { sleepMidpoint: `${DAY}T09:00` } } });
    expect(ivt(state).reason).toMatch(/^Known-onset standard-window screen: 2\.0 h/);
    expect(dose(state)).toMatchObject({ label: 'TNK', value: '20 mg' });
  });
});

describe('a head CT or CTA from before the event', () => {
  it('is named beside the CT review, not only under its field in the closed section', () => {
    const open = page(ischemic({ note: { ctDate: '2026-12-20', ctTime: '09:05', ctaDate: DAY, ctaTime: '07:30' } })).split('Examination, imaging & lab details')[0];
    for (const study of ['Head CT', 'CTA']) expect(open).toContain(`${study} time is before LKW: confirm this study is for the current event.`);
    expect(page(ischemic({ note: { ctDate: DAY, ctTime: '09:05' } }))).not.toContain('time is before');
  });
});

describe('the 24 h after IVT in a follow-up encounter', () => {
  const cue = (administrationTime, presentingBP) => caseSummary(ischemic({ context: 'follow-up', note: { presentingBP }, actions: { administered: true, agentConfirmed: 'TNK', administrationTime, administeredDose: '20' } }), NOW).bpTitle;
  it('keeps the post-IVT BP limit while the checks run, and ends it with them', () => {
    for (const bp of ['196/100', '150/105']) expect(cue(`${EVE}T14:00`, bp), bp).toMatch(/^Not below the post-IVT limit of 180\/105/);
    expect(cue(`${EVE}T14:00`, '179/104')).toBeUndefined();
    for (const given of [`${EVE}T09:59`, '2026-09-25T09:10']) expect(cue(given, '196/110'), given).toBeUndefined();
  });
});

describe('ICH with a second anticoagulant in the medication record', () => {
  const ich = (lastDOACType, medications) => make({ note: { diagnosisCategory: 'ich', age: '71', weight: '90', ctHemorrhageStatus: 'present', inr: '3.1', lastDOACType, medications } });
  const SECOND = 'The medication record also names another anticoagulant.';
  it('is named in the reversal prompt, because its reversal differs', () => {
    const both = page(ich('warfarin', 'warfarin 5 mg, enoxaparin 80 mg every 12 h'));
    for (const text of ['ICH with anticoagulant exposure.', 'Local protocol: INR 3.1', SECOND]) expect(both).toContain(text);
    for (const state of [ich('warfarin', 'Coumadin 5 mg'), ich('', 'warfarin'), ich('none', 'warfarin')]) expect(page(state)).not.toContain(SECOND);
  });
});
