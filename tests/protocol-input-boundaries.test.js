import { describe, expect, it } from 'vitest';
import { calculateAlteplaseDoseReviewed, calculateICHScore, calculateTNKDoseReviewed } from '../src/calculators.js';
import { scoreGCS } from '../src/bedside-calculators.js';

describe('Dose and score input boundaries', () => {
  it('does not replace complete GCS with a partial sum or an invented ICH assessment', () => {
    expect(scoreGCS({})).toBeNull();
    expect(scoreGCS({ eye: '4', verbal: '5' })).toBeNull();
    expect(calculateICHScore({ gcs: 'gcs1315' })).toBeNull();
    for (const verbal of ['3', '4', '5']) expect(scoreGCS({ eye: '4', verbal, motor: '6' }).score).toBeGreaterThanOrEqual(13);
  });
  it('does not derive thrombolytic doses for non-finite or non-positive weights', () => {
    for (const weight of ['', 'not-a-number', Number.NaN, Number.POSITIVE_INFINITY, 0, -1]) {
      expect(calculateTNKDoseReviewed(weight)).toBeNull();
      expect(calculateAlteplaseDoseReviewed(weight)).toBeNull();
    }
    expect(calculateAlteplaseDoseReviewed(80)).not.toBeNull();
    expect(calculateAlteplaseDoseReviewed(350)).not.toBeNull();
    expect(calculateTNKDoseReviewed(350)).not.toBeNull();
    expect(calculateTNKDoseReviewed(350.01)).toBeNull();
    expect(calculateAlteplaseDoseReviewed(351)).toBeNull();
  });
});
