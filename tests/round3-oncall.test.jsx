import { describe, expect, it } from 'vitest';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';

describe('TIA and search', () => {
  it('offers ticagrelor plus aspirin for TIA with symptomatic stenosis whatever the ABCD2, and states the 7-day window', () => {
    const base = { anticoagulationExcluded: true, noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true, age: 62, strokeType: 'tia' };
    expect(recommendAcuteDAPT({ ...base, abcd2: 3, lvdSymptomatic: true, atherosclerotic: true, timeFromOnsetH: 6 })).toMatchObject({ regimen: 'ticagrelor+ASA', duration: '30 days', class: 'COR 2b, LOE B-R (AHA/ASA 2026 AIS)' });
    expect(recommendAcuteDAPT({ ...base, abcd2: 5, timeFromOnsetH: 30 }).rationale).toMatch(/at least within 7 days \(COR 1, LOE A\)/);
  });
  it('ignores filler words in search', () => {
    const index = buildSearchIndex({ topics: [{ id: 'af-timing', title: 'AF after ischemic stroke: anticoagulation timing', keywords: ['when to start', 'apixaban'] }] });
    expect(searchIndex(index, 'when to start anticoagulation').map(r => r.id)).toContain('topic:af-timing');
    expect(searchIndex(index, 'apixaban timing').map(r => r.id)).toContain('topic:af-timing');
  });
});
