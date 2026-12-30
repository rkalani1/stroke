// Global search finds IVT targets by drug name and common phrasings (2026-11-14 clinical-logic review).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizeSearch } from '../src/reference-search.js';
import { buildSearchIndex, searchIndex, groupResults } from '../src/quick-search-index.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const { data } = JSON.parse(fs.readFileSync(path.join(root, 'data/clinical-reference.json'), 'utf8'));
const index = buildSearchIndex({ ...data, trials: [] });
const lead = query => { const groups = groupResults(searchIndex(index, query, Infinity)); return groups[0]?.[1]?.[0]?.id || null; };
const ids = query => searchIndex(index, query, Infinity).map(record => record.id);

describe('a thrombolytic drug name also finds targets written in IVT terms', () => {
  it.each([
    ['tpa contraindications', 'topic:acute-reperfusion'], ['tnk contraindications', 'topic:acute-reperfusion'], ['alteplase contraindications', 'topic:acute-reperfusion'],
    ['tpa eligibility', 'topic:acute-reperfusion'], ['ivt eligibility', 'topic:acute-reperfusion'], ['tpa on eliquis', 'topic:acute-reperfusion'],
    ['tpa angioedema', 'topic:post-ivt-complications'], ['tpa reversal', 'topic:post-ivt-complications'], ['tnk reversal', 'topic:post-ivt-complications'],
    ['warfarin bleed', 'topic:antithrombotic-reversal'], ['eliquis bleed', 'topic:antithrombotic-reversal'], ['INR bleed', 'topic:antithrombotic-reversal'], ['INR', 'topic:antithrombotic-reversal'],
    ['nicardipine', 'topic:acute-bp'], ['glioma tpa', 'topic:acute-reperfusion'], ['osmotic therapy', 'topic:malignant-edema'], ['gfr', 'calc:crcl']
  ])('"%s" leads with %s', (query, id) => expect(lead(query)).toBe(id));
  it('ranks a record that matches every word literally above one that needs the drug-name fallback', () => {
    const results = searchIndex(index, 'tpa basilar', Infinity);
    const literal = results.filter(record => ` ${record._keys} ${record._title} ${record._body} `.includes('alteplase'));
    expect(literal.length).toBeGreaterThan(0);
    expect(results.indexOf(literal[0])).toBeLessThan(results.findIndex(record => !` ${record._keys} ${record._title} ${record._body} `.includes('alteplase')));
  });
  it('keeps the bare drug-name leads', () => {
    for (const query of ['tpa', 'tnk', 'alteplase', 'tenecteplase']) expect(lead(query), query).toBe('calc:tnk');
  });
});

describe('common phrasings normalize to the terms the records use', () => {
  it('maps phrasing variants', () => {
    expect(normalizeSearch('mechanical thrombectomy')).toBe('thrombectomy');
    expect(normalizeSearch('intravenous thrombolysis')).toBe('thrombolysis');
    expect(normalizeSearch('IV thrombolysis')).toBe('thrombolysis');
    expect(normalizeSearch('thrombolytics')).toBe('thrombolytic');
    expect(normalizeSearch('reversal agents')).toBe('reversal');
    expect(normalizeSearch('deep vein thrombosis')).toBe('dvt');
    expect(normalizeSearch('venous thromboembolism')).toBe('vte');
  });
  it.each(['mechanical thrombectomy', 'intravenous thrombolysis', 'thrombolytics', 'reversal agents', 'cholesterol', 'deep vein thrombosis'])('"%s" returns results', query => {
    expect(ids(query).length).toBeGreaterThan(0);
  });
});
