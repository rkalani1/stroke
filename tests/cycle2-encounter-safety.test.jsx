import { describe, expect, it } from 'vitest';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';

const dapt = { age: 65, anticoagulationExcluded: true, strokeType: 'ischemic', nihss: 2, timeFromOnsetH: 12, noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true, atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false, ichRisk: 'reviewed' };

describe('source applicability', () => {
  it.each([undefined, null, '', ' ', '65years', true, {}, NaN, Infinity, -1, 0, 10, 17.99, 121])('does not select an adult DAPT regimen for age %s', age => {
    const result = recommendAcuteDAPT({ ...dapt, age });
    expect(result.regimen).toBe('—');
    expect(result.dosing).toBeNull();
    expect(result.duration).toBeNull();
  });
  it.each([18, 65, '65', 120])('preserves the complete modeled adult screen at age %s', age => {
    expect(recommendAcuteDAPT({ ...dapt, age }).regimen).toBe('clopidogrel+ASA');
  });
  it.each([{ timeFromOnsetH: 36 }, { nihss: 10 }, { strokeType: 'tia', abcd2: 2 }])('does not convert an unmatched branch into a treatment selection: %o', patch => {
    const result = recommendAcuteDAPT({ ...dapt, ...patch });
    expect(result.regimen).toBe('individualized-review');
    expect(result.dosing).toBeNull();
    expect(result.duration).toBeNull();
    expect(result.rationale).toContain('does not select single antiplatelet therapy');
  });
});

describe('trial-specific DAPT age and timing bounds', () => {
  it.each([
    [{ age: 39, nihss: 4 }, 'THALES'],
    [{ age: 20, nihss: 4 }, 'THALES'],
    [{ age: 39, cyp2c19LOF: true }, 'CHANCE-2'],
    [{ age: 20, cyp2c19LOF: true }, 'CHANCE-2'],
    [{ age: 34, nihss: 4, atherosclerotic: true, timeFromOnsetH: 48 }, 'INSPIRES'],
    [{ age: 81, nihss: 4, atherosclerotic: true, timeFromOnsetH: 48 }, 'INSPIRES'],
    [{ age: 90, strokeType: 'tia', abcd2: 4, atherosclerotic: true, timeFromOnsetH: 48 }, 'INSPIRES'],
    [{ age: 20, timeFromOnsetH: 12.01 }, 'CHANCE / POINT'],
    [{ age: 39, strokeType: 'tia', abcd2: 4, timeFromOnsetH: 24 }, 'CHANCE / POINT']
  ])('labels an out-of-trial-population age as the AHA/ASA 2026 guideline tier: %o', (patch, trial) => {
    const result = recommendAcuteDAPT({ ...dapt, ...patch });
    // AHA/ASA 2026 DAPT recommendations carry no age limit; the trial gap is disclosed.
    expect(result.regimen).not.toBe('individualized-review');
    expect(result.duration).toBeTruthy();
    expect(result.dosing).toBeTruthy();
    expect(result.class).toContain(`guideline tier; age outside the ${trial} trial population`);
    expect(result.rationale).toContain(`${trial} enrolled`);
    expect(result.rationale).toContain('AHA/ASA 2026 recommendation is not age-restricted');
  });
  it.each([
    [{ age: 40, nihss: 4 }, 'ticagrelor+ASA'],
    [{ age: 40, cyp2c19LOF: true }, 'ticagrelor+ASA (CHANCE-2)'],
    [{ age: 35, nihss: 4, atherosclerotic: true, timeFromOnsetH: 48 }, 'clopidogrel+ASA'],
    [{ age: 80, nihss: 4, atherosclerotic: true, timeFromOnsetH: 72 }, 'clopidogrel+ASA'],
    [{ age: 18, timeFromOnsetH: 12 }, 'clopidogrel+ASA'],
    [{ age: 39, strokeType: 'tia', abcd2: 4, timeFromOnsetH: 12 }, 'clopidogrel+ASA'],
    [{ age: 40, timeFromOnsetH: 24 }, 'clopidogrel+ASA']
  ])('preserves a modeled branch at the source boundary: %o', (patch, regimen) => {
    expect(recommendAcuteDAPT({ ...dapt, ...patch }).regimen).toBe(regimen);
  });
});

describe('current anticoagulation reconciliation for DAPT', () => {
  it.each([undefined, null, '', false, 'true'])('requires an explicit reviewed helper premise: %s', anticoagulationExcluded => {
    const result = recommendAcuteDAPT({ ...dapt, anticoagulationExcluded });
    expect(['—', 'individualized-review']).toContain(result.regimen);
    expect(result.dosing).toBeNull();
    expect(result.duration).toBeNull();
  });
});
