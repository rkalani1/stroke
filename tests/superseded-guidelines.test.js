// Review dates did not show that the 2022 ICH guideline was replaced on December 17, 2026. A replaced guideline is marked
// by hand with supersededBy in src/reference/coverage.json, and scripts/check-currency.mjs lists what still quotes it.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { guidelineQuotes, supersededQuotes } from '../scripts/check-currency.mjs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { supersedingId, validateClinicalReference } from '../scripts/validate-reference.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const coverage = JSON.parse(fs.readFileSync(new URL('../src/reference/coverage.json', import.meta.url), 'utf8'));
const reference = readClinicalReference();

const records = [{ id: 'ich-2022', supersededBy: '43202381' }, { id: 'ich-2026' }, { id: 'sah-2023' }, { id: 'sah-2023-imaging' }];
const topic = (id, ...recommendations) => ({ id, recommendations: recommendations.map(rec => ({ id: rec })) });

describe('superseded guidelines still quoted in recommendations', () => {
  it('lists a replaced guideline with every topic and source projection that still quotes it', () => {
    const projection = { file: 'src/guidelines/ich-2022.json', id: 'ich-2022', recommendations: [{ id: 'ich-2022-22' }, { section: 'Reversal' }] };
    const quotes = guidelineQuotes(records, [topic('ich-management', 'ich-2026-4.1-sbp', 'ich-2022-95'), topic('sah', 'sah-2023-4'), { id: 'no-recommendations' }], [projection]);
    expect(supersededQuotes(records, quotes)).toEqual([{ id: 'ich-2022', supersededBy: '43202381', quotedIn: [
      { where: 'ich-management', id: 'ich-2022-95' },
      { where: 'src/guidelines/ich-2022.json', id: 'ich-2022-22' },
      { where: 'src/guidelines/ich-2022.json', id: 'Reversal' }
    ] }]);
  });

  it('lists nothing once the last quote of the old edition is gone', () => {
    expect(supersededQuotes(records, guidelineQuotes(records, [topic('ich-management', 'ich-2026-4.1-sbp')], []))).toEqual([]);
  });

  it('gives a recommendation to the longest matching guideline id, never to a similar one', () => {
    expect(guidelineQuotes(records, [topic('sah', 'sah-2023-4', 'sah-2023-imaging-4', 'sah-20235')], []).map(quote => quote.guideline)).toEqual(['sah-2023', 'sah-2023-imaging', undefined]);
  });

  it('accepts a PMID or a DOI only', () => {
    for (const value of ['43202381', '10.1161/STR.0000000000000541']) expect(supersedingId(value)).toBe(true);
    for (const value of [43202381, '', 'ich-2026', '0', 'https://pubmed.ncbi.nlm.nih.gov/43202381/', '10.1161/STR 541']) expect(supersedingId(value)).toBe(false);
    expect(() => supersededQuotes([{ id: 'ich-2022', supersededBy: 'ich-2026' }], [])).toThrow('ich-2022: supersededBy must be a PMID or DOI');
    const data = structuredClone(reference);
    data.topics[0].sources[0].supersededBy = 'ich-2026';
    expect(validateClinicalReference(data).some(error => error.endsWith('source supersededBy must be a PMID or DOI'))).toBe(true);
  });

  it('can trace every topic recommendation to a coverage record', () => {
    expect(guidelineQuotes(coverage, reference.topics, []).filter(quote => !quote.guideline)).toEqual([]);
  });

  it('marks the 2022 ICH guideline as replaced by the 2026 edition', () => {
    expect(coverage.find(record => record.id === 'ich-2022').supersededBy).toBe('43202381');
    for (const record of coverage.filter(record => record.supersededBy !== undefined)) expect(supersedingId(record.supersededBy), record.id).toBe(true);
  });

  it('reports the list from the command line and fails only with --strict', () => {
    const run = (...args) => spawnSync(process.execPath, ['scripts/check-currency.mjs', ...args], { cwd: root, encoding: 'utf8' });
    const report = run('--json');
    expect(report.status, report.stderr).toBe(0);
    const { superseded, stale } = JSON.parse(report.stdout);
    for (const record of superseded) {
      expect(coverage.find(source => source.id === record.id).supersededBy).toBe(record.supersededBy);
      expect(record.quotedIn.length).toBeGreaterThan(0);
    }
    expect(run().stdout).toContain(`Superseded guidelines still quoted in topic recommendations or src/guidelines: ${superseded.length || 'none'}. Card prose, claims and Protocols text are not searched.`);
    expect(run('--strict').status).toBe(superseded.length || stale.length ? 1 : 0);
  });
});
