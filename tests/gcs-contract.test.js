import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { scoreGCS } from '../src/bedside-calculators.js';
import { reviewedGcs } from '../src/calculator-inputs.js';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { reviewedCalculatorText } from '../src/calculator-utilities.js';

const definition = calculatorDefinitions.find(item => item.id === 'gcs');
const state = gcs => ({ note: {}, supplementary: { gcs } });

describe('GCS worksheet and its strict total', () => {
  it('retains all valid eye/verbal/motor score combinations', () => {
    for (let eye=1;eye<=4;eye++) for (let verbal=1;verbal<=5;verbal++) for (let motor=1;motor<=6;motor++) {
      const values={eye,verbal,motor}, text=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,String(value)]));
      expect(reviewedGcs(values)).toBe(eye+verbal+motor);
      expect(reviewedGcs(text)).toBe(eye+verbal+motor);
      expect(scoreGCS(text)).toEqual({score:eye+verbal+motor,max:15,detail:`E${eye} V${verbal} M${motor}`});
    }
  });
  it.each(['', ' ', undefined, null, false, true, 0, -1, 7, 9, 1.5, '4abc', '4/4', '0x4', 'NT', NaN, Infinity, -Infinity])('rejects incomplete, malformed or out-of-range component %s', value => {
    for (const key of ['eye','verbal','motor']) {
      const items={eye:'4',verbal:'5',motor:'6',[key]:value};
      expect(reviewedGcs(items)).toBeNull();
      expect(scoreGCS(items)).toBeNull();
    }
  });
  it.each([undefined, null, false, true, 15, '456', [], {}])('does not turn a missing or malformed record into a score: %j', input => {
    expect(scoreGCS(input)).toBeNull();
  });
  it('records an untestable component without imputing it or giving a total', () => {
    const gcs={eye:'4',verbal:'UN',motor:'6'};
    expect(reviewedGcs(gcs)).toBeNull();
    expect(scoreGCS(gcs)).toEqual({category:'E4, V NT, M6',detail:'No total: a component is not testable (NT)'});
    expect(reviewedCalculatorText(state(gcs),definition).split('\n')[0]).toBe('GCS: E4, V NT, M6 — No total: a component is not testable (NT).');
    expect(scoreGCS({...gcs,motor:''})).toBeNull();
  });
  it('presents response descriptions with no default score', () => {
    const html=renderToStaticMarkup(React.createElement(SupplementaryCalculators,{state:state(undefined),update(){},tool:'gcs',definitions:[definition]}));
    for (const label of ['4: Spontaneous','3: To sound','2: To pressure','5: Oriented','4: Confused','6: Obeys commands','5: Localizing','4: Normal flexion','3: Abnormal flexion','2: Extension']) expect(html).toContain(label);
    expect(html.match(/Not testable<\/option>/g)).toHaveLength(3);
    expect(html.match(/<option value="" selected="">Select…/g)).toHaveLength(3);
    expect(html).toContain('3 items unanswered');
  });
});
