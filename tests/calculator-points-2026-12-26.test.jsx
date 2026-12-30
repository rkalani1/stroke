// Review 2026-12-26: what a worksheet shows about its own arithmetic — the point value beside every scored item,
// the points the shared age contributes, and the figure for a score whose scale starts below zero.
// Every expected point value comes from the scoring function itself (flip one answer, read the difference), so a
// label can never drift from the arithmetic; the published weights are checked in the source-review tests.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorResultParts, sharedAgePoints, supplementaryResult } from '../src/calculator-utilities.js';

const definition = id => calculatorDefinitions.find(item => item.id === id);
// "(+1)", "(−3)" or "(+1 if No)" at the end of an item label.
const SCORED = /\(([+\u2212]\d+)( if No)?\)$/;
const scoredFor = field => {
  const match = SCORED.exec(field.label);
  return match ? { points: Number(match[1].replace('\u2212', '-')), ifNo: match[2] !== undefined } : null;
};
// Items whose answer only admits the worksheet's source population; they score nothing either way.
const GATES = ['tiaConfirmed', 'afConfirmed', 'cryptogenicStrokeWithPfo', 'unrupturedSaccular'];
// Entries and shared values a score needs to exist, chosen so that nothing but the flipped item scores.
const ENTRIES = {
  abcd2: { initialSystolic: '130', initialDiastolic: '80', clinicalFeatures: 'other', duration: 'under10' },
  phases: { population: 'northAmericaEurope', sizeMm: '5', site: 'ica' },
  'stop-bang': { neckCm: '35' },
  'ich-score': { gcsTotal: '15', volumeMl: '10' }
};
// An age each score gives no point for (ABCD² under 60, CHA₂DS₂-VASc/VA under 65, HAS-BLED 65 or less, PHASES
// under 70, STOP-BANG 50 or less, ICH score under 80; RoPE runs the other way and gives its 0 points at 70 and above).
const AGE_FREE = { abcd2: '18', chadsvasc: '18', chadsva: '18', 'has-bled': '18', rope: '70', phases: '18', 'stop-bang': '18', 'ich-score': '18' };
const NOTE = {
  abcd2: { age: '55' }, chadsvasc: { age: '55', sex: 'M' }, 'has-bled': { age: '55' }, rope: { age: '72' },
  phases: { age: '55' }, chadsva: { age: '55' }, 'stop-bang': { age: '40', sex: 'F', weight: '60', heightCm: '170' },
  'canadian-tia': {}, 'boston-v2': { age: '72' }, 'ich-score': { age: '55' }
};
const baseAnswers = id => (definition(id).fields || []).reduce((answers, field) =>
  field.type === 'truth' ? { ...answers, [field.key]: GATES.includes(field.key) || scoredFor(field)?.ifNo === true } : answers, { ...ENTRIES[id] });
const stateFor = (id, answers, note = {}) => ({ note: { ...NOTE[id], ...note }, supplementary: { [id]: answers } });
// The hint under the shared age: "Scores +1 point", or '' where the age earns none of the worksheet's points.
const ageHint = (id, age) => {
  const html = renderToStaticMarkup(<SupplementaryCalculators state={stateFor(id, baseAnswers(id), { age })} update={() => {}} tool={id} definitions={calculatorDefinitions.filter(item => item.id === id)} />);
  expect(html).toContain('aria-label="Age (years)"');
  return html.match(/<span>Age \(years\)(?:<small[^>]*>([^<]*)<\/small>)?<\/span>/)[1] ?? '';
};

describe('every scored Yes/No item names the points it adds', () => {
  const scored = calculatorDefinitions.filter(item => (item.fields || []).some(field => scoredFor(field)));
  it('covers every worksheet with scored Yes/No items', () => {
    expect(scored.map(item => item.id).sort()).toEqual(['abcd2', 'canadian-tia', 'chadsva', 'chadsvasc', 'has-bled', 'ich-score', 'phases', 'rope', 'stop-bang']);
  });
  it.each(scored.map(item => [item.id]))('%s items move the score by the points on their labels', id => {
    const base = baseAnswers(id), start = supplementaryResult(stateFor(id, base), id);
    expect(start, 'the base answers score').not.toBeNull();
    for (const field of definition(id).fields) {
      const points = scoredFor(field);
      if (!points) continue;
      const flipped = supplementaryResult(stateFor(id, { ...base, [field.key]: !base[field.key] }), id);
      expect(flipped.score - start.score, `${id}.${field.key}: ${field.label}`).toBe(points.points);
    }
  });
  it('leaves an applicability gate, a grade-table item and a classification item without a point value', () => {
    for (const [id, key] of [['abcd2', 'tiaConfirmed'], ['rope', 'cryptogenicStrokeWithPfo'], ['wfns', 'motorDeficit'],
      ['modified-fisher', 'ivh'], ['pascal', 'largeShunt'], ['boston-v2', 'deepHemorrhage'], ['heidelberg-bleeding', 'hbcNihss4']])
      expect(definition(id).fields.find(field => field.key === key).label, `${id}.${key}`).not.toMatch(SCORED);
  });
  it('says RoPE scores the absence of each vascular risk factor, as Kent 2013 does', () => {
    const labels = Object.fromEntries(definition('rope').fields.map(field => [field.key, field.label]));
    expect(labels.hypertension).toBe('History of hypertension (+1 if No)');
    expect(labels.smoker).toBe('Smoker (+1 if No)');
    expect(labels.corticalInfarct).toBe('Cortical infarct on imaging (+1)');
  });
});

describe('the shared age names the points it contributes', () => {
  it('covers every age-weighted worksheet', () => {
    expect(calculatorDefinitions.filter(item => sharedAgePoints({ note: { age: '70' } }, item)).map(item => item.id).sort()).toEqual(Object.keys(AGE_FREE).sort());
  });
  it.each(Object.keys(AGE_FREE).map(id => [id]))('%s age points match its own scoring function', id => {
    const base = baseAnswers(id), zero = supplementaryResult(stateFor(id, base, { age: AGE_FREE[id] }), id);
    for (const age of ['18', '29', '30', '39', '40', '49', '50', '51', '55', '59', '60', '64', '65', '66', '69', '70', '74', '75', '79', '80', '120']) {
      const added = supplementaryResult(stateFor(id, base, { age }), id).score - zero.score;
      expect(sharedAgePoints({ note: { age } }, definition(id)), `${id} at ${age}`).toBe(`+${added} point${added === 1 ? '' : 's'}`);
    }
  });
  it('shows the contribution beside the age, and none where the age only admits the population', () => {
    // CHA₂DS₂-VASc: 65–74 is 1 point, 75 and over 2. RoPE at 72 earns none of its five age points.
    expect(ageHint('chadsvasc', '72')).toBe('Scores +1 point');
    expect(ageHint('chadsvasc', '75')).toBe('Scores +2 points');
    expect(ageHint('rope', '72')).toBe('Scores +0 points');
    expect(ageHint('rope', '29')).toBe('Scores +5 points');
    // ICH score: 80 and over is 1 point.
    expect(ageHint('ich-score', '79')).toBe('Scores +0 points');
    expect(ageHint('ich-score', '80')).toBe('Scores +1 point');
    // Boston v2.0 reads the age as a floor for the criteria, not as points.
    expect(ageHint('boston-v2', '72')).toBe('');
    // An age outside the 18–120 the scores read shows no contribution rather than a 0 the arithmetic never made.
    expect(ageHint('chadsvasc', '130')).not.toContain('point');
  });
});

describe('a score whose scale starts below zero shows the total alone', () => {
  const canadian = answers => calculatorResultParts(stateFor('canadian-tia', { ...baseAnswers('canadian-tia'), ...answers }), definition('canadian-tia'));
  const band = 'source band (low \u22123 to 3; medium 4\u20138; high \u22659)';
  it('shows the Canadian TIA total with one minus sign and no denominator', () => {
    // Perry 2021 Table 1: vertigo alone is −3, the floor of the published −3 to 23 total, so "−3/23" would read
    // as a 0–23 scale. The figure takes the minus sign of the band text beside it, not a hyphen.
    const floor = canadian({ ctVertigo: true });
    expect(floor.figure).toBe('\u22123');
    expect(floor.figure).not.toContain('-');
    expect(floor.figure).not.toContain('/');
    expect(floor.text).toBe(`Canadian TIA Score: \u22123 \u2014 Low ${band}.`);
    // First TIA 2 + antiplatelet 3 + diastolic ≥110 3 + AF on ECG 2 + glucose ≥15 3 = 13, the high band.
    const high = canadian({ ctFirstTia: true, ctAntiplatelet: true, ctDiastolic: true, ctAf: true, ctGlucose: true });
    expect(high.figure).toBe('13');
    expect(high.text).toBe(`Canadian TIA Score: 13 \u2014 High ${band}.`);
    expect(canadian({}).figure).toBe('0');
  });
  it('keeps the percentage figure and every other score over its maximum', () => {
    expect(calculatorResultParts({ supplementary: { nascet: { side: 'left' } } }, definition('nascet'), { score: 70, max: 100, unit: '%' }).figure).toBe('70%');
    expect(calculatorResultParts({}, definition('stop-bang'), { score: 3, max: 8, bmi: 28 }).figure).toBe('3/8');
    expect(calculatorResultParts({}, definition('chadsvasc'), { score: 4, max: 9 }).figure).toBe('4/9');
  });
});
