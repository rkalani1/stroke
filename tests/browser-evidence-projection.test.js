import { describe, expect, it } from 'vitest';
import { projectClinicalClaims } from '../scripts/browser-evidence-projection.mjs';
import { CLINICAL_CLAIMS } from '../src/clinical/claim-registry.js';

describe('browser evidence projection preserves every rendered clinical field', () => {
  it('keeps dose and source-limit text identical while leaving complete source records intact', () => {
    const source = Object.values(CLINICAL_CLAIMS), before = JSON.stringify(source);
    for (const record of projectClinicalClaims(source)) {
      const original = CLINICAL_CLAIMS[record.id];
      for (const field of ['id','dose','population','limits','sourceLabel','sourceUrl','reviewedAt','reviewScope']) expect(record[field]).toEqual(original[field]);
      expect(record.sources).toEqual(original.sources?.map(({label,url}) => ({label,url})));
    }
    expect(JSON.stringify(source)).toBe(before);
    expect(CLINICAL_CLAIMS['prognostic-score-limits'].text).toContain('not individual recovery ceilings');
  });
});
