import { describe, it, expect } from 'vitest';
import { calculateICHScore, calculateICHVolume, calculateCrCl } from '../src/calculators.js';

describe('calculateICHScore', () => {
  // 2026-10-21: every binary criterion is now an explicit boolean (absent = false), so these
  // GCS-tier cases state the four negative answers instead of relying on omission.
  const negatives = { age80: false, volume30: false, ivh: false, infratentorial: false };
  it('GCS 3-4 scores 2', () => {
    expect(calculateICHScore({ gcs: 'gcs34', criteriaReviewed: true, ...negatives })).toBe(2);
  });
  it('GCS 5-12 scores 1', () => {
    expect(calculateICHScore({ gcs: 'gcs512', criteriaReviewed: true, ...negatives })).toBe(1);
  });
  it('aggregates all positive factors (max = 6)', () => {
    const items = { gcs: 'gcs34', age80: true, volume30: true, ivh: true, infratentorial: true, criteriaReviewed: true };
    expect(calculateICHScore(items)).toBe(6);
  });
  it('returns null until the GCS tier and binary-criteria review are explicit', () => {
    expect(calculateICHScore({})).toBeNull();
    expect(calculateICHScore({ gcs: 'gcs1315' })).toBeNull();
    expect(calculateICHScore({ criteriaReviewed: true })).toBeNull();
    // An omitted criterion is unresolved, not a scored "no" (was 0 before 2026-10-21).
    expect(calculateICHScore({ gcs: 'gcs1315', criteriaReviewed: true })).toBeNull();
    expect(calculateICHScore({ gcs: 'gcs1315', criteriaReviewed: true, ...negatives })).toBe(0);
  });
});

describe('calculateICHVolume (ABC/2)', () => {
  it('computes A*B*C/2', () => {
    const r = calculateICHVolume({ lengthCm: 4, widthCm: 3, slicesCm: 5 });
    expect(r.volume).toBe(30);
    expect(r.isLarge).toBe(true);
  });
  it('keeps 15 mL below the large-hematoma tier', () => {
    const r = calculateICHVolume({ lengthCm: 3, widthCm: 2, slicesCm: 5 });
    expect(r.volume).toBe(15);
    expect(r.isLarge).toBe(false);
  });
  it('returns null for zero dimension', () => {
    expect(calculateICHVolume({ lengthCm: 0, widthCm: 3, slicesCm: 5 })).toBeNull();
  });
});

describe('calculateCrCl', () => {
  it('Cockcroft-Gault matches hand calc', () => {
    // 70 y/o male, 80 kg, Cr 1.0 → ((140-70)*80)/(72*1) = 77.77
    const r = calculateCrCl(70, 80, 'M', 1.0);
    expect(r.value).toBeCloseTo(77.8, 1);
    expect(r.renalCategory).toBe('mild');
  });
  it('female factor 0.85 applied', () => {
    const r = calculateCrCl(70, 80, 'F', 1.0);
    expect(r.value).toBeCloseTo(66.1, 1);
  });
  it('returns null for invalid inputs', () => {
    expect(calculateCrCl(0, 80, 'M', 1)).toBeNull();
    expect(calculateCrCl(70, 80, 'X', 1)).toBeNull();
    expect(calculateCrCl(70, 80, 'M', 0)).toBeNull();
  });
  it('flags obese and computes AdjBW CrCl', () => {
    // 5'10" = 177.8 cm, 120 kg → BMI ~38
    const r = calculateCrCl(70, 120, 'M', 1.0, 177.8);
    expect(r.isObese).toBe(true);
    expect(r.adjBwValue).toBeGreaterThan(0);
    expect(r.obesityWarning).toMatch(/BMI/);
  });
});
