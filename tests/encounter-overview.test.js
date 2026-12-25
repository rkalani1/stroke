import { describe, expect, it } from 'vitest';
import { encounterHoldCue, encounterOverview } from '../src/encounter-overview.js';
import { newEncounter } from '../src/workspace-state.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';

const now = new Date('2026-10-01T12:00:00').getTime();
const labels = state => encounterOverview(state, now).missing.map(item => item.label);
describe('encounter navigation readout', () => {
  it('keeps missing data explicit and points to the first missing input', () => {
    const { missing, next } = encounterOverview(newEncounter(), now);
    expect(missing[0]).toEqual({ label: 'Working diagnosis', target: 'input-diagnosis' });
    expect(next).toBe(missing[0]);
    expect(labels(newEncounter())).toEqual(expect.arrayContaining(['NIHSS examination', 'LKW date and time']));
  });
  it('recognizes zero values while retaining invalid numeric entries as missing', () => {
    const s = newEncounter(); Object.assign(s.note, { diagnosisCategory: 'mimic', age: '0', weight: '0', premorbidMRS: '0' });
    // 2026-10-21: an entered but invalid value stays missing and is labelled for correction.
    expect(encounterOverview(s, now).missing.map(item => item.label)).toContain('Weight (check entry)');
    expect(encounterOverview(s, now).missing.map(item => item.label)).not.toContain('Age');
    expect(encounterOverview(s, now).missing.map(item => item.label)).not.toContain('Baseline mRS');
    s.note.age = '121'; expect(encounterOverview(s, now).missing.map(item => item.label)).toContain('Age (check entry)');
  });
  it('does not present a partial or untestable NIHSS as complete', () => {
    const s = newEncounter(); s.nihss = Object.fromEntries(NIHSS_ITEMS.map(item => [item.id, item.options[0]]));
    expect(labels(s)).not.toContain('NIHSS examination');
    // A documented UN item completes the examination.
    s.nihss.dysarthria = 'Intubated/other (UN)';
    expect(labels(s)).not.toContain('NIHSS examination');
    s.nihss.sensory = '';
    expect(encounterOverview(s, now).missing).toContainEqual({ label: 'NIHSS examination', target: 'nihss-sensory' });
  });
  it('keeps discovery distinct from onset, ignores retained LKW while unknown, and flags invalid time', () => {
    const s = newEncounter(); Object.assign(s.note, { diagnosisCategory: 'ischemic', lkwDate: '2026-10-01', lkwTime: '10:00' });
    expect(labels(s).join()).not.toMatch(/LKW|Discovery/);
    s.note.lkwUnknown = true;
    expect(labels(s)).toContain('Discovery time');
    Object.assign(s.note, { discoveryDate: '2026-10-01', discoveryTime: '11:00' });
    expect(labels(s).join()).not.toMatch(/LKW|Discovery/);
    s.note.discoveryTime = '13:00'; expect(labels(s)).toContain('Discovery time (check entry)');
    Object.assign(s.note, { lkwUnknown: false, lkwTime: '13:00' }); expect(labels(s)).toContain('LKW date and time (check entry)');
  });
  it('points the next cue at the same field as an IVT hold', () => {
    const s = newEncounter();
    Object.assign(s.note, { diagnosisCategory: 'ischemic', age: '72', weight: '80', premorbidMRS: '1', lkwDate: '2026-10-01', lkwTime: '10:00', ctHemorrhageStatus: 'absent', glucose: '118', presentingBP: '168/92' });
    expect(encounterHoldCue(s, now)).toEqual({ label: 'Anticoagulant exposure', target: 'input-anticoagulant' });
    s.note.lastDOACType = 'none';
    s.note.ctHemorrhageStatus = 'present';
    expect(encounterHoldCue(s, now)).toEqual({ label: 'CT hemorrhage recorded', target: 'input-ct-review' });
    s.note.diagnosisCategory = 'ich';
    expect(encounterHoldCue(s, now)).toBeNull();
  });
  it('asks a follow-up for what a clinic visit decides on, not for acute entries, and does not mutate state', () => {
    const s = newEncounter(); Object.assign(s, { context: 'follow-up' }); s.note.diagnosisCategory = 'ischemic'; const before = JSON.stringify(s);
    expect(labels(s)).toEqual(['Age', 'Recurrent events', 'Current mRS', 'Blood pressure', 'Antithrombotic plan']);
    expect(JSON.stringify(s)).toBe(before);
  });
});
