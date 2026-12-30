// Regression pins for the 2026-10-03 clinical audit corrections to the acute DAPT screen.
import { describe, expect, it } from 'vitest';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';

describe('M9: DAPT guideline tier before trial-population mismatch', () => {
  const base = { anticoagulationExcluded: true, noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true };
  it('age 35, NIHSS ≤3 at 12-24 h → clopidogrel-aspirin, COR 1 guideline tier', () => {
    const result = recommendAcuteDAPT({ ...base, age: 35, strokeType: 'ischemic', nihss: 2, timeFromOnsetH: 18 });
    expect(result).toMatchObject({ regimen: 'clopidogrel+ASA', duration: '21 days' });
    expect(result.class).toMatch(/^COR 1, LOE A \(AHA\/ASA 2026 AIS\) \(guideline tier/);
  });
  it('age >80, NIHSS 4-5 atherosclerotic <24 h → clopidogrel-aspirin, COR 2a guideline tier', () => {
    const result = recommendAcuteDAPT({ ...base, age: 85, strokeType: 'ischemic', nihss: 5, atherosclerotic: true, timeFromOnsetH: 10 });
    expect(result).toMatchObject({ regimen: 'clopidogrel+ASA', duration: '21 days' });
    expect(result.class).toMatch(/COR 2a, LOE B-R/);
  });
  it('includes the trial loading doses for CHANCE/POINT', () => {
    const result = recommendAcuteDAPT({ ...base, age: 65, strokeType: 'ischemic', nihss: 2, timeFromOnsetH: 6 });
    expect(result.dosing).toMatch(/300 mg in CHANCE; 600 mg in POINT/);
    expect(result.dosing).toMatch(/CHANCE 75–300 mg on day 1, then 75 mg daily/);
    // POINT used daily aspirin 50–325 mg (162 mg x 5 days then 81 mg recommended), not a day-1 load.
    expect(result.dosing).toMatch(/POINT 50–325 mg daily, with 162 mg daily for 5 days then 81 mg daily recommended/);
    expect(result.dosing).not.toMatch(/POINT 50–325 mg on day 1/);
  });
});
