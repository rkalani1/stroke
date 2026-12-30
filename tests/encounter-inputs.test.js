import { describe, it, expect } from 'vitest';
import { weightInKg, displayWeight, nihssKeyboardOption } from '../src/calculator-inputs.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
describe('input conveniences', () => {
  it('keeps canonical kilograms separate from the selected display unit', () => {
    expect(weightInKg('220.46226218', 'lb')).toBeDefined();
    expect(Number(weightInKg('220.46226218', 'lb'))).toBeCloseTo(100, 7);
    expect(displayWeight('100', 'lb')).toBe('220.46');
    expect(displayWeight('100', 'kg')).toBe('100');
    expect(weightInKg('', 'lb')).toBe('');
    expect(weightInKg('0', 'lb')).toBe('0');
    expect(weightInKg('invalid', 'kg')).toBe('');
  });
  it('rounds pounds to the milligram, so no binary conversion tail is stored', () => {
    expect(weightInKg('220.462262', 'lb')).toBe('100');
    expect(weightInKg('83', 'lb')).toBe('37.648167');
  });
});
