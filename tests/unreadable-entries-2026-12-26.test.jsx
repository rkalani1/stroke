// A blood pressure or glucose the IVT screen cannot read must hold the thrombolytic dose.
// Before 7.16.3 an entry above the range the screen parses (SBP over 350, DBP over 250), a
// transposed pair such as 150/200 or a typo such as 12/8 fell through to the waiting branch,
// so the dose appeared: the more extreme the entry, the less the app held. Synthetic data only.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { ivtHold } from '../src/ivt-hold.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { newEncounter, protocolEncounter } from '../src/workspace-state.js';

const DAY = '2026-12-25', NOW = new Date(`${DAY}T10:00:00`).getTime();
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const base = newEncounter();
  return { ...base, ...patch, note: { ...base.note, ...patch.note }, actions: { ...base.actions, ...patch.actions },
    decisions: { ...base.decisions, ...patch.decisions }, details: { ...base.details, ...patch.details } };
};
// Acute ischemic stroke 2 h after last known well, 80 kg, TNK selected, contraindication review complete.
const ischemic = (note = {}) => make({ consultationType: 'video', nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK',
  note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '08:00',
    presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, ivtContraindicationsReviewed: true,
    vesselOcclusion: ['M1'], lastDOACType: 'none', safetyReviewComplete: true, tnkContraindicationChecklist: allNo, ...note } });
const dose = state => caseSummary(state, NOW).dose;

describe('an entry the IVT screen cannot read holds the dose', () => {
  it.each([
    ['351/110', 'a systolic above the range the screen parses'],
    ['120/251', 'a diastolic above the range the screen parses'],
    ['150/200', 'a transposed pair'],
    ['12/8', 'a pair typed without its last digits'],
    ['150/', 'half a pair']
  ])('holds for %s (%s)', bp => {
    const state = ischemic({ presentingBP: bp });
    expect(dose(state).value).toBe('Held');
    expect(ivtHold(state, NOW)).not.toBeNull();
    expect(protocolEncounter(state, NOW).safetyReviewReason).toContain(`Correct the recorded BP ${bp.trim()}`);
  });

  it('holds for a glucose outside the range the screen reads, and names it', () => {
    const state = ischemic({ glucose: '2400' });
    expect(dose(state).value).toBe('Held');
    expect(protocolEncounter(state, NOW).safetyReviewReason).toContain('Correct the recorded glucose 2400');
  });

  it('names both when the BP and the glucose are unreadable', () => {
    const reason = protocolEncounter(ischemic({ presentingBP: '150/200', glucose: '2400' }), NOW).safetyReviewReason;
    expect(reason).toContain('BP 150/200');
    expect(reason).toContain('glucose 2400');
    expect(reason).toContain('they are');
  });

  it('leaves a readable entry as it was', () => {
    expect(dose(ischemic({ presentingBP: '150/80' })).value).toBe('20 mg');
    expect(dose(ischemic({ presentingBP: '184/109' })).value).toBe('20 mg');
    expect(dose(ischemic({ presentingBP: '185/110' })).value).toBe('Held');
    expect(dose(ischemic({ presentingBP: '350/110' })).value).toBe('Held');
  });

  it('still asks for a measurement, rather than holding, when nothing is recorded yet', () => {
    const state = ischemic({ presentingBP: '', glucose: '' });
    expect(protocolEncounter(state, NOW).safetyReviewReason || '').not.toContain('Correct the recorded');
  });
});
