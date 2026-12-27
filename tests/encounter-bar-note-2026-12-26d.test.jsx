// Sweep of 7.21.0 (SWEEP-01, SWEEP-02, NUM-2, note-tia-disposition-review-absent): a caution the screen shows and the
// note carries must not stop at one of them. Expected values come from the entered values and from the sentences the
// note and the cited guideline use, not from the implementation. Synthetic data only.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import CaseBar, { caseSummary } from '../src/components/CaseBar.jsx';
import EncounterOverview from '../src/components/EncounterOverview.jsx';
import { encounterOverview } from '../src/encounter-overview.js';
import { SAFETY_ITEMS, SAFETY_TIERS } from '../src/clinical/safety-items.js';
import { tiaReadinessEntries } from '../src/clinical/tia-readiness-documentation.js';
import { buildSummary, encounterTiaReadiness, newEncounter } from '../src/workspace-state.js';

const DAY = '2026-12-26', NOW = new Date(`${DAY}T10:00:00`).getTime();
// The case bar component reads the device clock.
beforeAll(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); });
afterAll(() => { vi.useRealTimers(); });
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
// Acute ischemic stroke 2 h after LKW at 10:00, 80 kg, every core entry recorded, both decisions Recommended.
const ischemic = (patch = {}) => make({ nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
  note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '08:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true, ...patch.note },
  decisions: { ivt: 'Recommended', evt: 'Recommended', ...patch.decisions },
  actions: { disposition: 'Admission', ...patch.actions } });
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const bar = state => plain(renderToStaticMarkup(<CaseBar state={state} documentLabel="note" />));
const glance = state => plain(renderToStaticMarkup(<EncounterOverview state={state} now={NOW} />));
const noteAdministration = state => buildSummary(state, NOW).match(/IVT administration: [^.]*(?:\.[^ ]|[^.])*/)?.[0] || '';

describe('an IV thrombolytic the note cannot read as given is never shown as a dose still to give (SWEEP-01)', () => {
  const given = (patch = {}) => ischemic({ ...patch, actions: { administered: true, administeredDose: '25', ...patch.actions } });
  // Each state the note reports as "not documented as given", with the reason the note gives for it.
  const unusable = [
    ['no administration time', given(), 'time not entered', 'without an administration time'],
    ['a future administration time', given({ actions: { administrationTime: `${DAY}T12:00` } }), 'check the time entered', 'with an administration time that is in the future, invalid or an unresolved repeated hour'],
    ['an invalid administration date', given({ actions: { administrationTime: '2026-02-30T08:00' } }), 'check the time entered', 'with an administration time that is in the future, invalid or an unresolved repeated hour'],
    ['no agent', given({ drug: '', actions: { administrationTime: `${DAY}T09:00` } }), 'agent not selected', 'without the agent'],
    ['the checkbox not ticked', ischemic({ actions: { administrationTime: `${DAY}T09:00`, administeredDose: '25' } }), 'administration not ticked', 'without the administration checkbox ticked']
  ];
  it('names the entry on the case bar, with the reason, instead of the pre-treatment dose arithmetic', () => {
    // Before this fix only a missing agent was named: with the agent selected the bar showed "TNK 20 mg · 4 mL", the
    // dose still to give, beside a note reading "IVT administration: not documented as given (timestamp not entered)".
    for (const [label, state, detail, phrase] of unusable) {
      expect(noteAdministration(state), label).toContain('not documented as given');
      const summary = caseSummary(state, NOW);
      expect(summary.administered, label).toBe(false);
      expect(summary.administrationIncomplete, label).toBe(true);
      expect(summary.dose, label).toMatchObject({ label: 'IVT given', value: 'Check entry', detail, flag: 'caution' });
      expect(summary.dose.title, label).toContain(`IV thrombolytic administration recorded ${phrase}`);
      expect(summary.dose.title, label).toContain('No dose and no 24 h check schedule are shown until the record is complete.');
      expect(bar(state), label).toContain('IVT given Check entry');
      expect(bar(state), label).not.toMatch(/TNK 20 mg/);
    }
  });
  it('names every gap at once when more than one is open', () => {
    const typedTimeOnly = ischemic({ drug: '', actions: { administrationTime: '2026-02-30T08:00' } });
    expect(caseSummary(typedTimeOnly, NOW).dose.title).toBe('IV thrombolytic administration recorded without the agent, with an administration time that is in the future, invalid or an unresolved repeated hour and without the administration checkbox ticked. In Encounter, select the agent given; correct the administration date and time; tick "IV thrombolytic administration explicitly recorded" if the drug was given. No dose and no 24 h check schedule are shown until the record is complete.');
    expect(noteAdministration(typedTimeOnly)).toContain('not documented as given (administration checkbox not ticked; agent not selected; entered time 2026-02-30 08:00 is invalid or future');
  });
  it('keeps an estimated-weight dose range off the bar while the record cannot be read as given', () => {
    // "±10 kg: 15–25 mg" is a dose to mix; it must not stand beside a recorded administration.
    const estimated = given({ details: { weightEstimated: 'yes' } });
    expect(caseSummary(estimated, NOW).doseRange).toBe('');
    expect(bar(estimated)).not.toContain('±10 kg');
    const untreated = ischemic({ details: { weightEstimated: 'yes' } });
    expect(caseSummary(untreated, NOW).doseRange).toBe('±10 kg: 17.5–22.5 mg');
  });
  it('still shows a pre-treatment hold first, and the complete record as given', () => {
    const bleed = given({ note: { ctHemorrhageStatus: 'present' } });
    expect(caseSummary(bleed, NOW).dose).toMatchObject({ label: 'IVT dose', value: 'Held', detail: 'CT hemorrhage' });
    expect(caseSummary(bleed, NOW).dose.title).toContain('without an administration time');
    const complete = given({ actions: { administrationTime: `${DAY}T09:00`, administeredDose: '20', agentConfirmed: 'TNK' } });
    expect(caseSummary(complete, NOW).administrationIncomplete).toBe(false);
    expect(caseSummary(complete, NOW).dose).toMatchObject({ label: 'TNK given', value: '9:00 AM', detail: '20 mg' });
    // Nothing recorded at all is not an incomplete record: the bar shows the dose arithmetic it always has.
    const nothing = ischemic();
    expect(caseSummary(nothing, NOW).administrationIncomplete).toBe(false);
    expect(caseSummary(nothing, NOW).dose).toMatchObject({ label: 'TNK', value: '20 mg' });
    // A recorded dose alone is not an administration record either: the note gives no reason for it ("not documented as
    // given"), and the Encounter only offers the dose field under a ticked checkbox.
    const doseOnly = ischemic({ actions: { administeredDose: '25' } });
    // 2026-12-27: the note also carries the recorded dose and its discrepancy, so a dose entered without an
    // administration is visible as the inconsistency it is. What this test pins is that it is never offered
    // as a dose still to give.
    expect(noteAdministration(doseOnly)).toBe('IVT administration: not documented as given; administered dose recorded as 25 mg [differs from the calculated dose by more than 10%; confirm dose and weight], retained for review');
    expect(caseSummary(doseOnly, NOW).administrationIncomplete).toBe(false);
  });
});

describe('the glance line never reads "Core entries recorded" while the bar withholds the dose (SWEEP-02)', () => {
  it('reports the hold for an administration record the bar cannot read as given', () => {
    // encounterOverview reported only the three hold values ('Held', 'Check weight', 'Not shown'), never 'Check entry'.
    const partial = ischemic({ drug: '', actions: { administered: true, administrationTime: `${DAY}T09:00`, administeredDose: '20', disposition: 'Admission' } });
    expect(encounterOverview(partial, NOW).missing).toEqual([]);
    expect(caseSummary(partial, NOW).dose.value).toBe('Check entry');
    expect(encounterOverview(partial, NOW).doseHeld).toBe(true);
    expect(glance(partial)).toContain('IVT held');
    expect(glance(partial)).not.toContain('Core entries recorded');
  });
  it('still reads "Core entries recorded" when nothing is held and the record is complete', () => {
    const complete = ischemic({ actions: { administered: true, administrationTime: `${DAY}T09:00`, administeredDose: '20', agentConfirmed: 'TNK', disposition: 'Admission' } });
    expect(encounterOverview(complete, NOW)).toMatchObject({ missing: [], doseHeld: false });
    expect(glance(complete)).toContain('Core entries recorded');
    const held = ischemic({ note: { glucose: '40' } });
    expect(encounterOverview(held, NOW).doseHeld).toBe(true);
  });
});

describe('the two IVT checklist rows partition unruptured aneurysms at the guideline band (NUM-2)', () => {
  const label = id => SAFETY_ITEMS.find(item => item.id === id).label;
  it('leaves no size unclassified: the benefit row is <10 mm, so its complement is ≥10 mm', () => {
    // AHA/ASA 2019 AIS update (Powers et al., Stroke 2019;50:e344-e418): "small or moderate-sized (<10 mm)" unruptured
    // aneurysms are the benefit band. A 10.0 mm unsecured aneurysm matched neither row while this one read ">10 mm".
    expect(label('intracranialAneurysm')).toBe('Unruptured intracranial aneurysm (<10 mm or secured)');
    expect(label('unrupturedAneurysm10mm')).toBe('Unruptured unsecured intracranial aneurysm ≥10 mm');
    const rows = [label('unrupturedAneurysm10mm'), label('intracranialAneurysm')].join(' ');
    expect(rows).not.toContain('>10 mm');
    // Both rows stay on the checklist, in the tiers they were in.
    const tier = id => SAFETY_TIERS.find(([, items]) => items.some(item => item.id === id))[0];
    expect([tier('unrupturedAneurysm10mm'), tier('intracranialAneurysm')]).toEqual(['absolute', 'benefit']);
  });
  it('carries the corrected band into the note when the row is answered Yes', () => {
    const state = ischemic({ note: { tnkContraindicationChecklist: { ...allNo, unrupturedAneurysm10mm: true } } });
    expect(buildSummary(state, NOW)).toContain('Recorded safety concerns: Unruptured unsecured intracranial aneurysm ≥10 mm');
  });
});

describe('the TIA disposition review is available to the note (note-tia-disposition-review-absent)', () => {
  const tia = (details = {}) => make({ dapt: { abcd2: '3' }, details,
    note: { diagnosisCategory: 'tia', age: '70', sex: 'M', lkwDate: DAY, lkwTime: '06:00', presentingBP: '140/80', glucose: '100', ctHemorrhageStatus: 'absent', lastDOACType: 'none' } });
  const entries = state => tiaReadinessEntries(encounterTiaReadiness(state));
  it('carries the verdict, the count reviewed and the workup gaps as note entries', () => {
    // The screen states all three (src/components/TiaReadiness.jsx); the note carried the raw selections only.
    const [verdict, reviewed, gaps] = entries(tia({ tiaMri: 'Not indicated' }));
    expect(verdict).toEqual(['TIA disposition review', 'Disposition assessment incomplete. Unchecked criteria do not establish low risk; no outpatient clearance is generated.']);
    expect(reviewed).toEqual(['High-risk features reviewed', '0/5 explicitly reviewed; not yet reviewed: TIA presentation with DWI lesion; Crescendo or recurrent episodes; Persistent deficit at reassessment; Presumed symptomatic extracranial or intracranial stenosis >50%; Suspected cardioembolic source']);
    expect(gaps[0]).toBe('TIA workup / follow-up gaps');
    expect(gaps[1]).toContain('MRI / DWI: recorded as not indicated; the AHA 2023 TIA statement prefers MRI, ideally within 24 h of symptom onset');
    expect(gaps[1]).toContain('Rapid follow-up (ideally ≤48 h): confirmation not documented.');
  });
  it('names a recorded high-risk feature with the urgent verdict', () => {
    const [verdict, reviewed] = entries(tia({ tiaPersistentDeficit: 'yes' }));
    expect(verdict[1]).toBe('Urgent stroke-team evaluation and disposition review: a high-risk feature is recorded. This checklist does not independently determine admission or discharge. Recorded concerns: Persistent deficit at reassessment.');
    expect(reviewed[1]).toContain('1/5 explicitly reviewed');
  });
  it('says what was confirmed when the review and the workup are complete', () => {
    const done = { tiaDwiPositive: 'no', tiaMri: 'Completed', tiaRecurrent: 'no', tiaPersistentDeficit: 'no', tiaSevereCarotid: 'no', tiaCardioembolic: 'no', tiaVascularImaging: 'Completed', tiaCardiacWorkup: 'Completed', tiaWorkupComplete: 'yes', tiaFollowupAccess: 'yes' };
    const [verdict, reviewed, gaps] = entries(tia(done));
    expect(verdict[1]).toContain('Risk-feature assessment recorded.');
    expect(reviewed[1]).toBe('5/5 explicitly reviewed');
    expect(gaps[1]).toBe('none; MRI / DWI, head / neck vascular imaging and ECG / rhythm workup recorded as completed, with same-day workup and rapid follow-up confirmed.');
  });
  it('has nothing to say outside an acute TIA encounter', () => {
    expect(tiaReadinessEntries(encounterTiaReadiness(ischemic()))).toEqual([]);
    expect(tiaReadinessEntries(null)).toEqual([]);
  });
});
