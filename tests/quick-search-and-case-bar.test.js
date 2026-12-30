import { describe, expect, it } from 'vitest';
import { buildSearchIndex, searchIndex, groupResults } from '../src/quick-search-index.js';

const reference = {
  topics: [{ id: 'af-timing', title: 'AF anticoagulation timing after stroke', category: 'Secondary prevention', keywords: ['ELAN', 'DOAC'], summary: 'Early DOAC start.' }],
  studies: [{ id: 'elan', title: 'ELAN — early vs later DOAC', year: 2023, keywords: ['AF'], question: 'Timing', population: 'AF', result: 'Noninferior', later: 'Pooled with CATALYST.' }],
  calculators: [{ id: 'abcd2', name: 'ABCD²', category: 'TIA' }]
};

describe('global quick search', () => {
  const index = buildSearchIndex(reference);
  it('ranks exact names first, and marks results that lack a term', () => {
    expect(searchIndex(index, 'ELAN')[0].id).toBe('study:elan');
    expect(searchIndex(index, 'abcd2')[0].id).toBe('calc:abcd2');
    expect(searchIndex(index, 'catalyst').map(record => record.id)).toEqual(['study:elan']);
    expect(searchIndex(index, 'elan zzzz').map(record => [record.id, record.closest])).toEqual([['study:elan', 'elan'], ['topic:af-timing', 'elan']]);
    expect(searchIndex(index, 'zzzz')).toEqual([]);
    expect(searchIndex(index, '')).toEqual([]);
  });
  it('leads with the best match, then keeps the stable group order', () => {
    const results = searchIndex(index, 'elan');
    const groups = groupResults(results);
    expect(groups[0][0]).toBe(results[0].group);
    const mixed = [{ id: 's', group: 'Studies', title: 'S' }, { id: 'e', group: 'Evidence', title: 'E' }, { id: 'c', group: 'Calculators', title: 'C' }];
    expect(groupResults(mixed).map(([group]) => group)).toEqual(['Calculators', 'Evidence', 'Studies']);
    expect(groupResults(mixed.filter(record => record.group !== 'Calculators')).map(([group]) => group)).toEqual(['Studies', 'Evidence']);
  });
});
