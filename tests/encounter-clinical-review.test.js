import { describe, expect, it } from 'vitest';
import { numericInput, reviewedGcs, reviewedPhq2, reviewedStopBang } from '../src/calculator-inputs.js';

describe('reviewed number entries and scores', () => {
  it('reports untestable GCS components without a fabricated total', () => {
    expect(reviewedGcs({eye:'4',verbal:'5',motor:'6'})).toBe(15);
    for (const eye of ['NT',null,0,99]) expect(reviewedGcs({eye,verbal:'5',motor:'6'})).toBe(null);
  });
  it('rejects nonfinite or partial numeric strings', () => {
    for (const x of ['', null, undefined, 'Infinity', Infinity, NaN, '-1', '12abc']) expect(numericInput(x, { min: 0 })).toBe(null);
    expect(numericInput('0', { min: 0 })).toBe(0);
  });
  it('does not impute a missing PHQ-2 answer or lose a documented zero', () => {
    expect(reviewedPhq2({phq2_q1:'0'})).toBe(null);
    expect(reviewedPhq2({phq2_q1:'0',phq2_q2:'0'})).toBe(0);
    expect(reviewedPhq2({phq2_q1:'2',phq2_q2:'1'})).toBe(3);
    expect(reviewedPhq2({phq2_q1:'4',phq2_q2:'0'})).toBe(null);
  });
  it('requires STOP-BANG assessment and rejects malformed restored criteria', () => {
    expect(reviewedStopBang({sb_age:true})).toBe(null);
    expect(reviewedStopBang({stopBangAssessed:true})).toBe(0);
    expect(reviewedStopBang({stopBangAssessed:true,sb_age:true})).toBe(1);
    expect(reviewedStopBang({stopBangAssessed:true,sb_age:'false'})).toBe(null);
  });
});
