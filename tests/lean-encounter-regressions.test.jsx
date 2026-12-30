import { describe, expect, it } from 'vitest';
import { measureICHVolume, scoreICH } from '../src/bedside-calculators.js';

describe('ICH score', () => {
  it('has no individualized prognosis output', () => {
    // GCS 15 = 0, age 80 = 1, 32 mL = 1.
    const result = scoreICH({ age: '80', gcsTotal: '15', volumeMl: '32', ivh: false, infratentorial: false });
    expect(result).toMatchObject({ score: 2, max: 6, detail: 'Severity grade, not an individual prognosis' });
    expect(JSON.stringify(result)).not.toMatch(/mortality|%|survival/i);
  });
  it.each([['5.99', 29.9, 0], ['6', 30, 1], ['6.01', 30.1, 1]])('scores the 30 mL threshold the same from the measured and the shown volume at diameter %s', (a, shown, score) => {
    // Independent ABC/2: 5 cm * 2 cm * A / 2 = 5A; 29.95, 30, 30.05 mL.
    expect(measureICHVolume({ a, b: '5', thicknessMm: '10', numSlices: '2' }).score).toBe(shown);
    for (const volumeMl of [5 * Number(a), shown]) expect(scoreICH({ age: '65', gcsTotal: '15', volumeMl: String(volumeMl), ivh: false, infratentorial: false }).score).toBe(score);
  });
});
