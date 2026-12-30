// Calculator review 2026-10-17: unit and population cautions (Cockcroft–Gault, Kothari ABC/2). Expected values come from
// the source definitions, not from the code.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculateCrClReviewed, abc2ThicknessCaution } from '../src/calculators.js';

const sheet = (id, answers, note = {}) => renderToStaticMarkup(<SupplementaryCalculators state={{ note, supplementary: { [id]: answers } }} update={() => {}} tool={id} definitions={calculatorDefinitions.filter(item => item.id === id)} />);
const crcl = (answers, note) => sheet('crcl', answers, { age: '70', weight: '80', sex: 'M', ...note });

describe('Cockcroft–Gault creatinine unit and height plausibility', () => {
  it('prompts for µmol/L above 20 mg/dL without changing the arithmetic', () => {
    const r = calculateCrClReviewed(70, 80, 'M', 88);
    expect(r.unitWarning).toMatch(/µmol\/L/);
    expect(r.unitWarning).toMatch(/88\.4/);
    expect(r.rawValue).toBeCloseTo(5600 / 6336, 12);
    expect(calculateCrClReviewed(70, 80, 'M', 20)).toMatchObject({ unitWarning: null, value: 3.9 });
    expect(calculateCrClReviewed(70, 80, 'M', 20.01).unitWarning).not.toBeNull();
    expect(calculateCrClReviewed(70, 80, 'F', 88).unitWarning).not.toBeNull();
    expect(calculateCrClReviewed(70, 80, 'M', 1)).toMatchObject({ value: 77.8, unitWarning: null });
    expect(calculateCrClReviewed(70, 80, 'M', 88 / 88.4)).toMatchObject({ value: 78.1, unitWarning: null });
  });
  it('flags a height outside 120–230 cm; adjusted weight remains for a plausible height', () => {
    expect(calculateCrClReviewed(70, 80, 'M', 1, 66)).toMatchObject({ value: 77.8, heightWarning: expect.stringMatching(/centimeters, not inches/) });
    expect(calculateCrClReviewed(70, 80, 'M', 1, 119.9).heightWarning).not.toBeNull();
    expect(calculateCrClReviewed(70, 80, 'M', 1, 120).heightWarning).toBeNull();
    expect(calculateCrClReviewed(70, 80, 'M', 1, 230).heightWarning).toBeNull();
    expect(calculateCrClReviewed(70, 80, 'M', 1, 230.1).heightWarning).not.toBeNull();
    expect(calculateCrClReviewed(70, 80, 'M', 1).heightWarning).toBeNull();
    // Female 170 cm, 100 kg: IBW 45.5 + 2.3 × (66.929 − 60) = 61.44; AdjBW 61.44 + 0.4 × 38.56 = 76.86; 70 × 76.86 × 0.85 / 72 = 63.5.
    expect(calculateCrClReviewed(70, 100, 'F', 1, 170)).toMatchObject({ adjBwValue: 63.5, heightWarning: null });
  });
  it('shows the unit prompt instead of a CrCl', () => {
    const html = crcl({ creatinine: '88' });
    expect(html).toContain('divide by 88.4');
    expect(html).not.toContain('0.9 mL/min');
    const normal = crcl({ creatinine: '1' });
    expect(normal).toContain('77.8 mL/min');
    expect(normal).not.toContain('divide by 88.4');
  });
  it('omits the adjusted-weight estimate when the height looks like inches', () => {
    const html = crcl({ creatinine: '1' }, { heightCm: '66' });
    expect(html).toContain('77.8 mL/min');
    expect(html).toContain('confirm centimeters, not inches');
    expect(html).not.toMatch(/adjusted weight [\d.]+ mL\/min/);
  });
});

describe('ABC/2 slice thickness entered in centimeters (Kothari: C = slices × thickness)', () => {
  const v = (a, b, thicknessMm, numSlices) => abc2ThicknessCaution({ a, b, thicknessMm, numSlices });
  it('cautions when C is implausibly small for A × B with a thickness of 1 mm or less', () => {
    expect(v('5', '4', '0.5', '6')).toMatchObject({ cCm: 0.3 });
    expect(v('5', '4', '1', '6')).toMatchObject({ cCm: 0.6 });
    expect(v('5', '4', '0.7', '3').cCm).toBe(0.21);
    expect(v('1', '1', '0.5', '4')).toMatchObject({ cCm: 0.2 });
    for (const args of [['5', '4', '5', '6'], ['5', '4', '0.625', '48'], ['5', '4', '0.5', '60'], ['5', '4', '0.625', '32'], ['5', '4', '', '6'], ['5', '4', '0.5', '1.5']]) expect(v(...args)).toBeNull();
  });
  it('passes a correctly entered thin-slice series whose slice count rules centimeters out', () => {
    // 20 slices of 1 mm give C = 2.0 cm, under half of the 5 cm smaller axial diameter, yet the entry is right:
    // read as centimeters those slices would span 20 cm, past the 15 cm this app treats as implausible for a
    // single intracranial dimension, so the thickness can only be the millimeters entered.
    expect(v('6', '5', '1', '20')).toBeNull();
    expect(v('5', '4', '0.625', '30')).toBeNull();
    // At 15 slices of 1 mm the centimeter reading is still possible (15 cm), so the small C is still named.
    expect(v('6', '5', '1', '15')).toMatchObject({ cCm: 1.5 });
    expect(v('6', '5', '1', '16')).toBeNull();
  });
  it('keeps the estimate visible with a non-blocking caution beside it', () => {
    const html = sheet('ich-volume', { a: '5', b: '4', thicknessMm: '0.5', numSlices: '6' });
    expect(html).toContain('>3 mL<');
    expect(html).toContain('C (slices × thickness) = 0.3 cm');
    expect(html).toContain('the volume and any ICH score taken from it are underestimated tenfold');
    const correct = sheet('ich-volume', { a: '5', b: '4', thicknessMm: '5', numSlices: '6' });
    expect(correct).toContain('>30 mL<');
    expect(correct).not.toContain('C (slices × thickness)');
  });
});

describe('dose plausibility cautions (dose arithmetic unchanged)', () => {
  const dose = (weight, age = '70') => sheet('tnk', { lytic: 'tnk' }, { weight, age });
  it('cautions below 30 kg and under age 18', () => {
    expect(dose('8')).toContain('Weight below 30 kg is implausible for adult dosing');
    expect(dose('8')).toContain('>2 mg<');
    expect(dose('29.9')).toContain('Weight below 30 kg');
    expect(dose('30')).toContain('>7.5 mg<');
    expect(dose('30')).not.toContain('Weight below 30 kg');
    expect(dose('60', '17')).toContain('Age under 18: these are adult dose references');
    expect(dose('80')).toContain('>20 mg<');
    expect(dose('80')).not.toMatch(/Weight below 30 kg|Age under 18/);
  });
});
