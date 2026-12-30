import { describe, expect, it } from 'vitest';
import { evaluateDAWN, evaluateDEFUSE3 } from '../src/calculators-extended.js';

describe('DAWN and DEFUSE-3 outside their windows (44)', () => {
  it('gives the time since LKW as a duration', () => {
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 5.5 }).reason).toBe('Outside DAWN window (6–24 h); LKW 5 h 30 min ago');
    expect(evaluateDEFUSE3({ age: 70, nihss: 12, coreMl: 10, hypoperfusedMl: 60, timeFromLKWh: 5.5 }).reason).toBe('Outside DEFUSE-3 window (6–16 h); LKW 5 h 30 min ago');
    // Rounded away from the limit on both sides.
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 5.999 }).reason).toContain('LKW 5 h 59 min ago');
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 24.001 }).reason).toContain('LKW 24 h 01 min ago');
  });
});
