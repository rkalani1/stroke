import { describe, expect, it } from 'vitest';
import { measureICHVolume, nihssOptions, scoreNIHSS } from '../src/bedside-calculators.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';

describe('honest NIHSS and ABC/2 totals', () => {
  it('never imputes zero from an incomplete NIHSS and totals documented UN items per NIHSS rules', () => {
    expect(scoreNIHSS({})).toBeNull();
    const entries = Object.fromEntries(NIHSS_ITEMS.map(item => [item.id, nihssOptions(item)[0][0]]));
    expect(scoreNIHSS(entries)).toEqual({ score: 0, max: 42, detail: '' });
    // UN (untestable) is a documented finding: all 15 items documented, UN not scored.
    entries.dysarthria = 'UN'; expect(scoreNIHSS(entries)).toMatchObject({ score: 0, detail: '1 item untestable (UN), not counted' });
    entries.motor_arm_left = 'UN'; entries.motor_arm_right = '4';
    expect(scoreNIHSS(entries)).toMatchObject({ score: 4, detail: '2 items untestable (UN), not counted' });
    // An item that is simply not assessed still withholds the total.
    delete entries.dysarthria; expect(scoreNIHSS(entries)).toBeNull();
  });
  it('offers UN only on NIHSS items whose rules allow it', () => {
    const withUn = NIHSS_ITEMS.filter(item => item.options.some(option => option.includes('(UN)'))).map(item => item.id);
    expect(withUn).toEqual(['motor_arm_left', 'motor_arm_right', 'motor_leg_left', 'motor_leg_right', 'limb_ataxia', 'dysarthria']);
    for (const id of ['motor_arm_left', 'motor_arm_right', 'motor_leg_left', 'motor_leg_right', 'limb_ataxia']) expect(NIHSS_ITEMS.find(item => item.id === id).options).toContain('Amputation/joint fusion (UN)');
  });
  it('needs every ABC/2 dimension, complete and whole where counted', () => {
    const v = { a: '4.2', b: '3.6', thicknessMm: '5', numSlices: '6' };
    expect(measureICHVolume(v).score).toBeCloseTo(22.7, 1);
    for (const patch of [{ a: '' }, { numSlices: '1.5' }, { thicknessMm: '5mm' }]) expect(measureICHVolume({ ...v, ...patch })).toBeNull();
  });
});
