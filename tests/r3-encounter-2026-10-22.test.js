import { describe, expect, it } from 'vitest';
import { evaluateLargeCoreEVT } from '../src/calculators-extended.js';
import { calculateReviewedSTOPBANG } from '../src/supplementary-calculators.js';

describe('Large-core screen discloses the unmodeled RESCUE-Japan LIMIT 6–24 h subset (calculators#2)', () => {
  const run = patch => evaluateLargeCoreEVT({ age: 86, nihss: 10, aspects: 4, timeFromLKWh: 14, premorbidMRS: 1, lvoLocation: 'M1', ...patch });
  it('names the subset when no modeled branch is met at 6–24 h with ASPECTS 3–5', () => {
    const result = run();
    expect(result.matchingTrials).toEqual([]);
    expect(result.rationale).toContain('RESCUE-Japan LIMIT: Only the ≤6 h ASPECTS 3–5 subset is modeled; its 6–24 h DWI-ASPECTS 3–5 without FLAIR change subset is not evaluated.');
  });
  it('does not add it within 6 h, below the trial NIHSS, above its mRS or outside ASPECTS 3–5', () => {
    for (const patch of [{ timeFromLKWh: 5 }, { nihss: 5 }, { premorbidMRS: 2 }, { aspects: 2 }, { timeFromLKWh: 25 }]) expect(run(patch).rationale).not.toContain('subset is not evaluated');
    // Within 6 h LIMIT itself is a modeled match.
    expect(run({ timeFromLKWh: 5 }).matchingTrials).toContain('RESCUE-Japan LIMIT');
  });
});

describe('STOP-BANG BMI item is strictly above 35 kg/m² (calculators#3)', () => {
  const sb = patch => calculateReviewedSTOPBANG({ age: '55', sex: 'M', weight: '101.15', heightCm: '170', neckCm: '38', sb_snoring: true, sb_tired: false, sb_observed: false, sb_pressure: false, ...patch });
  it('101.15 kg at 170 cm is exactly 35.0 and scores 0 for BMI (snoring, age and male: 3/8)', () => {
    expect(sb()).toMatchObject({ bmi: 35, score: 3, bang: { bmi: false } });
    expect(sb({ weight: '185.15', heightCm: '230' })).toMatchObject({ bmi: 35, bang: { bmi: false } });
  });
  it('101.16 kg at 170 cm (35.003) scores the BMI item', () => {
    expect(sb({ weight: '101.16' })).toMatchObject({ score: 4, bang: { bmi: true } });
  });
});
