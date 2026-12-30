import { describe, expect, it } from 'vitest';
import { getClinicalClaim } from '../src/clinical/claim-registry.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';

describe('ICH score limit (AHA/ASA 2026, sections 6.1 and 6.2)', () => {
  const LABEL = 'AHA/ASA 2026 ICH guideline', URL_2026 = 'https://doi.org/10.1161/STR.0000000000000541';
  it('cites the 2026 guideline, says what was read and keeps the sole-basis warning', () => {
    const claim = getClinicalClaim('prognostic-score-limits');
    expect(claim).toMatchObject({ sourceLabel: LABEL, sourceUrl: URL_2026 });
    expect(claim.sources[0]).toEqual({ label: LABEL, url: URL_2026 });
    expect(claim.text).toContain('it is reasonable to look beyond baseline severity when judging prognosis (AHA/ASA 2026, COR 2a). No score should be the sole basis for an individual prognosis');
    expect(claim.text).not.toMatch(/2022|general framework/);
    expect(claim.reviewScope).toMatch(/two AHA slide sets read December 25, 2026; full text not read\./);
  });
  it('states that limit on the ICH score worksheet', () => {
    expect(calculatorDefinitions.find(item => item.id === 'ich-score').limits).toBe(getClinicalClaim('prognostic-score-limits').text);
  });
});
