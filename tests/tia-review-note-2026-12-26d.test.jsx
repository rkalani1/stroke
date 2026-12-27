// The TIA disposition review decides admission against discharge, and reached no note variant. It is printed
// beside the ABCD² it reads, in every format, and the team handoff carries it too.
import { describe, expect, it } from 'vitest';
import { buildSummary, newEncounter } from '../src/workspace-state.js';

const NOW = Date.parse('2026-12-26T18:00:00Z');
const FORMATS = ['consultation', 'handoff', 'pulsara', 'epic', 'telephone', 'transfer', 'ems'];
const LABELS = ['TIA disposition review', 'High-risk features reviewed', 'TIA workup / follow-up gaps'];

const tia = () => {
  const base = newEncounter();
  return { ...base, note: { ...base.note, diagnosisCategory: 'tia', age: '68' }, details: { ...(base.details || {}), tiaMri: 'Not indicated' } };
};

describe('the TIA disposition review reaches the note', () => {
  it.each(FORMATS)('prints all three entries in the %s format', format => {
    const text = buildSummary({ ...tia(), documentFormat: format, consultationType: 'video' }, NOW);
    for (const label of LABELS) expect(text, `${label} in ${format}`).toContain(label);
  });

  it('states that an incomplete review establishes nothing', () => {
    const text = buildSummary({ ...tia(), documentFormat: 'consultation', consultationType: 'video' }, NOW);
    expect(text).toMatch(/Unchecked criteria do not establish low risk/);
    expect(text).toMatch(/0\/5 explicitly reviewed/);
  });

  it('says nothing of the kind outside an acute TIA encounter', () => {
    const base = newEncounter();
    const ischemic = { ...base, note: { ...base.note, diagnosisCategory: 'ischemic', age: '68' }, documentFormat: 'consultation', consultationType: 'video' };
    const text = buildSummary(ischemic, NOW);
    for (const label of LABELS) expect(text).not.toContain(label);
  });
});
