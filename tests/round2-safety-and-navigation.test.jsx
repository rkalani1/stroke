import { describe, expect, it } from 'vitest';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';
import { groupResults } from '../src/quick-search-index.js';
import { recommendationLabels } from '../src/reference-search.js';

describe('DAPT screen', () => {
  const base = { anticoagulationExcluded: true, noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true, age: 65, strokeType: 'ischemic', nihss: 2 };
  it('writes elapsed time as hours and minutes', () => {
    expect(recommendAcuteDAPT({ ...base, timeFromOnsetH: 3.1 }).rationale).toContain('within 3 h 06 min');
    expect(recommendAcuteDAPT({ ...base, timeFromOnsetH: 80 }).rationale).toContain('(80 h 00 min > 72 h)');
  });
});

describe('recommendation chips', () => {
  it('shows COR 3: No Benefit as neutral and COR 3: Harm as harm', () => {
    expect(recommendationLabels({ cor: '3: No Benefit', loe: 'A' }).tone).toBe('cor-neutral');
    expect(recommendationLabels({ cor: '3: Harm', loe: 'B-R' }).tone).toBe('cor-3');
    expect(recommendationLabels({ cor: '2a', loe: 'B-NR' }).tone).toBe('cor-2a');
  });
});

describe('quick search grouping', () => {
  it('caps long groups, reports the hidden count and expands on request', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ id: `t${i}`, group: 'Evidence', title: `T${i}` }));
    expect(groupResults(many)).toEqual([['Evidence', many.slice(0, 5), 9]]);
    expect(groupResults(many, { expanded: ['Evidence'] })).toEqual([['Evidence', many, 0]]);
    expect(groupResults(many.slice(0, 8))).toEqual([['Evidence', many.slice(0, 8), 0]]);
  });
});
