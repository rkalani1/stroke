// Encounter and case bar review, 2026-12-26 (findings ENC-02 to ENC-05): what the clinician is told when an attestation is
// cleared, when a thrombolytic record is incomplete, when a late treatment was selected on perfusion, and when the bar holds
// the dose. Expected values come from the entered values and from the thresholds quoted here, not from the implementation.
// Synthetic data only.
// Imaging-selected IVT past 4.5 h: EXTEND (core <70 mL, mismatch ratio >1.2, mismatch volume >10 mL) and WAKE-UP (DWI-FLAIR
// mismatch treated within 4.5 h of symptom recognition), as src/encounter-clinical-review.js states them.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import CaseBar, { caseSummary } from '../src/components/CaseBar.jsx';
import EncounterOverview from '../src/components/EncounterOverview.jsx';
import { encounterOverview } from '../src/encounter-overview.js';
import { ivtHold } from '../src/ivt-hold.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { hasEntries } from '../src/encounter-persistence.js';
import { newEncounter, updateEncounter } from '../src/workspace-state.js';

const DAY = '2026-12-26', NOW = new Date(`${DAY}T10:00:00`).getTime();
// The case bar component reads the device clock.
beforeAll(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); });
afterAll(() => { vi.useRealTimers(); });
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
// Ischemic stroke 2 h after LKW at 10:00, 80 kg, TNK selected, every safety item answered No and the review attested.
const ischemic = (patch = {}) => make({ nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
  note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '08:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true, ...patch.note } });
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const page = (state, now = NOW) => plain(renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />));
const bar = state => plain(renderToStaticMarkup(<CaseBar state={state} documentLabel="note" />));
const overview = state => plain(renderToStaticMarkup(<EncounterOverview state={state} now={NOW} />));
const openItems = (state, now = NOW) => (page(state, now).match(/Administration recorded with open items: (.*?)\. Reconcile and document\./)?.[1] || '').split('; ');

describe('an examination change that clears the safety attestation says so beside the checkbox (ENC-02)', () => {
  const CLEARED = 'The examination changed; confirm the safety review again for the current NIHSS.';
  const scored = Object.fromEntries(NIHSS_ITEMS.map(item => [item.id, item.options[0]]));
  it('names the cleared attestation where it was given, for a reported total and for an itemized examination', () => {
    // Before 7.17.2 the attestation was cleared in silence and the screens then asked to "Complete the IVT contraindication
    // review", which reads as an unanswered checklist item although every item is still answered No.
    const reported = updateEncounter(ischemic(), prev => ({ ...prev, reportedNihss: '14' }));
    expect(reported.note.ivtContraindicationsReviewed).toBe(false);
    expect(reported.safetyReviewStale).toBe(true);
    const text = page(reported);
    expect(text).toContain(`Safety review completed by clinician ${CLEARED}`);
    expect(text).toContain('all items answered, no concern recorded');
    const itemized = updateEncounter(ischemic({ nihssSource: 'itemized', nihss: scored }), prev => ({ ...prev, nihss: { ...prev.nihss, motor_arm_left: NIHSS_ITEMS.find(item => item.id === 'motor_arm_left').options[2] } }));
    expect(itemized.safetyReviewStale).toBe(true);
    expect(page(itemized)).toContain(CLEARED);
  });
  it('says nothing where no attestation was cleared: never given, given again, or after treatment', () => {
    const never = updateEncounter(ischemic({ note: { ivtContraindicationsReviewed: false } }), prev => ({ ...prev, reportedNihss: '14' }));
    expect(never.safetyReviewStale).toBeUndefined();
    expect(page(never)).not.toContain(CLEARED);
    const again = updateEncounter(updateEncounter(ischemic(), prev => ({ ...prev, reportedNihss: '14' })), prev => ({ ...prev, note: { ...prev.note, ivtContraindicationsReviewed: true } }));
    expect(again.safetyReviewStale).toBeUndefined();
    expect(page(again)).not.toContain(CLEARED);
    // A post-treatment re-examination never reopened the pre-treatment review, so there is nothing to confirm again.
    const treated = updateEncounter(ischemic({ actions: { administered: true, administrationTime: `${DAY}T09:00`, administeredDose: '20', agentConfirmed: 'TNK' } }), prev => ({ ...prev, reportedNihss: '14' }));
    expect(treated.note.ivtContraindicationsReviewed).toBe(true);
    expect(treated.safetyReviewStale).toBeUndefined();
    expect(page(treated)).not.toContain(CLEARED);
    // The marker is recorded only while it holds, so an encounter with nothing entered is still nothing kept.
    const blank = updateEncounter(newEncounter(), prev => ({ ...prev, note: { ...prev.note, age: '' } }));
    expect(hasEntries(blank)).toBe(false);
  });
});

describe('an administration recorded without the agent is visible on the case bar (ENC-03)', () => {
  // The title names every reason the note gives for the same record (SWEEP-01), so the time-alone entry adds the
  // checkbox to the agent; tests/encounter-bar-note-2026-12-26d.test.jsx covers the gaps that are not the agent.
  const TITLE = 'IV thrombolytic administration recorded without the agent. In Encounter, select the agent given. No dose and no 24 h check schedule are shown until the record is complete.';
  const TITLE_UNTICKED = 'IV thrombolytic administration recorded without the agent and without the administration checkbox ticked. In Encounter, select the agent given; tick "IV thrombolytic administration explicitly recorded" if the drug was given. No dose and no 24 h check schedule are shown until the record is complete.';
  const partial = (patch = {}) => ischemic({ drug: '', ...patch, actions: { administrationTime: `${DAY}T09:00`, administeredDose: '20', ...patch.actions } });
  it('names the entry, by the checkbox or by the time alone, instead of reading as nothing given', () => {
    // Before 7.17.2 the bar showed only "Dose —" here, so a recorded administration was invisible on it.
    for (const [label, state, title] of [['checkbox ticked', partial({ actions: { administered: true } }), TITLE], ['time alone', partial(), TITLE_UNTICKED]]) {
      const summary = caseSummary(state, NOW);
      expect(summary.administrationIncomplete, label).toBe(true);
      expect(summary.dose, label).toEqual({ label: 'IVT given', value: 'Check entry', detail: 'agent not selected', title, flag: 'caution' });
      expect(bar(state), label).toContain('IVT given Check entry');
      expect(bar(state), label).toContain('agent not selected');
    }
  });
  it('leaves a pre-treatment hold in front of it, and names the entry in the same cell', () => {
    // A partial record never lifts a hold (encounter-fixes-2026-10-21): a recorded CT hemorrhage is still what the cell says.
    const bleed = partial({ actions: { administered: true }, note: { ctHemorrhageStatus: 'present' } });
    expect(caseSummary(bleed, NOW).administrationIncomplete).toBe(true);
    expect(caseSummary(bleed, NOW).dose).toMatchObject({ label: 'IVT dose', value: 'Held', detail: 'CT hemorrhage' });
    expect(caseSummary(bleed, NOW).dose.title).toBe(`CT hemorrhage recorded; no dose shown ${TITLE}`);
  });
  it('still withholds the dose, the 24 h schedule and the post-IVT BP limit until the agent is recorded', () => {
    // The strict gate is deliberate: without the agent there is no dose arithmetic and no monitoring schedule to show.
    const state = partial({ actions: { administered: true }, note: { presentingBP: '186/100' } });
    const summary = caseSummary(state, NOW);
    expect(summary.administered).toBe(false);
    expect(summary.administeredAt).toBe('');
    expect(summary.window).toMatchObject({ text: '4.5 h in 2:30' });
    expect(summary.bpTitle).toBe('Not below 185/110 (pre-IVT)');
    expect(page(state)).toContain('Monitoring timer inactive: explicit administration, drug and a valid past timestamp required.');
  });
  it('says nothing when the record is complete, or when no administration is entered at all', () => {
    const complete = ischemic({ actions: { administered: true, administrationTime: `${DAY}T09:00`, administeredDose: '20', agentConfirmed: 'TNK' } });
    expect(caseSummary(complete, NOW).administrationIncomplete).toBe(false);
    expect(caseSummary(complete, NOW).dose).toMatchObject({ label: 'TNK given', detail: '20 mg' });
    const nothing = ischemic({ drug: '' });
    expect(caseSummary(nothing, NOW).administrationIncomplete).toBe(false);
    expect(bar(nothing)).not.toContain('Check entry');
  });
});

describe('a perfusion mismatch over a large ischemic core is not an imaging selection (ENC-04)', () => {
  // IVT at 09:00 with LKW 02:00 is 7 h after onset, so the open-items check asks for a recorded MRI or perfusion mismatch.
  const late = (patch = {}) => ischemic({ ...patch, note: { lkwTime: '02:00', ...patch.note },
    actions: { administered: true, administrationTime: `${DAY}T09:00`, administeredDose: '20', agentConfirmed: 'TNK', ...patch.actions }, details: { preIvtBP: '150/80', ...patch.details } });
  const UNSELECTED = 'given more than 4.5 h after LKW and no MRI or perfusion mismatch recorded';
  it('keeps the open item at a core of 70 mL or more, whatever the ratio and mismatch volume', () => {
    // Core 100 mL with 200 mL hypoperfused: ratio 2.0 and mismatch 100 mL both pass, the EXTEND core limit (<70 mL) does not.
    expect(openItems(late({ note: { coreVolume: '100', penumbraVolume: '200' } }))).toContain(UNSELECTED);
    expect(openItems(late({ note: { coreVolume: '70', penumbraVolume: '200' } }))).toContain(UNSELECTED);
  });
  it('accepts a mismatch inside the core limit, and the MRI route, as before', () => {
    // Core 69 mL with 140 mL hypoperfused: ratio 2.03, mismatch 71 mL, core under 70 mL.
    expect(openItems(late({ note: { coreVolume: '69', penumbraVolume: '140' } }))).not.toContain(UNSELECTED);
    expect(openItems(late({ note: { coreVolume: '20', penumbraVolume: '60' } }))).not.toContain(UNSELECTED);
    const mri = { wakeUpStrokeWorkflow: { dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true } } };
    expect(openItems(late({ note: { coreVolume: '100', penumbraVolume: '200', ...mri } }))).not.toContain(UNSELECTED);
    // Inside 4.5 h no imaging selection is asked for.
    expect(openItems(late({ note: { coreVolume: '100', penumbraVolume: '200' }, actions: { administrationTime: `${DAY}T04:00` } }))).not.toContain(UNSELECTED);
  });
});

describe('the at-a-glance line reads as a hold whenever the case bar holds the dose (ENC-05)', () => {
  // Every core entry of the ischemic order recorded, so the line falls to the hold.
  const recorded = (patch = {}) => ischemic({ ...patch, decisions: { ivt: 'Specialist review', evt: 'Specialist review', ...patch.decisions }, actions: { disposition: 'Admit to stroke unit', ...patch.actions } });
  it('reports the holds the safety review does not cause: a closed window, an implausible weight, an age under 18', () => {
    // Before 7.17.2 the line read "Core entries recorded" beside a case bar showing the dose held.
    for (const [value, state] of [
      ['Held', recorded({ note: { lkwTime: '02:00' } })],
      ['Check weight', recorded({ note: { weight: '8' } })],
      ['Not shown', recorded({ note: { age: '12' } })]
    ]) {
      const { missing, hold, doseHeld } = encounterOverview(state, NOW);
      expect(missing, value).toEqual([]);
      expect(ivtHold(state, NOW), value).toBeNull();
      expect(hold, value).toBeNull();
      expect(caseSummary(state, NOW).dose.value, value).toBe(value);
      expect(doseHeld, value).toBe(true);
      expect(overview(state), value).toContain('IVT held');
    }
  });
  it('still reads as recorded when the bar shows a dose, and counts missing entries first', () => {
    const open = recorded({ decisions: { ivt: 'Recommended' } });
    expect(caseSummary(open, NOW).dose).toMatchObject({ label: 'TNK', value: '20 mg' });
    expect(encounterOverview(open, NOW).doseHeld).toBe(false);
    expect(overview(open)).toContain('Core entries recorded');
    const unfinished = recorded({ note: { lkwTime: '02:00', glucose: '' } });
    expect(encounterOverview(unfinished, NOW).doseHeld).toBe(true);
    expect(overview(unfinished)).toContain('1 core entry missing');
  });
});
