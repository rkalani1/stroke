// Calculator review 2026-10-17: worksheet definitions (mTICI consensus, NASCET bands, STOP-Bang, sources).
// Expected values come from the source definitions, not from the code.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MTICI_DESCRIPTORS, calculateReviewedNASCET, calculateReviewedSTOPBANG } from '../src/supplementary-calculators.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorResultParts, reviewedCalculatorText } from '../src/calculator-utilities.js';

describe('worksheet definitions', () => {
  // Goyal 2014 Table 3, the revision this worksheet uses because it supplies 2c, grades distal branch filling of
  // <50% of the territory as 2a and of ≥50% as 2b. The Zaidat 2013 consensus words 2b as "more than half", which
  // would leave a reperfusion of exactly half in neither grade.
  it('mTICI 2a is less than half and 2b half or more, so exactly half is 2b (Goyal 2014, Table 3)', () => {
    expect(MTICI_DESCRIPTORS['2a']).toMatch(/less than half/);
    expect(MTICI_DESCRIPTORS['2b']).toMatch(/half or more/);
    expect(MTICI_DESCRIPTORS['2b']).not.toMatch(/more than half|at least/);
  });
  const nascet = (minimumDiameterMm, distalDiameterMm) => calculateReviewedNASCET({ side: 'left', patentExtracranialICA: true, nearOcclusion: false, minimumDiameterMm, distalDiameterMm })?.score;
  it('NASCET display never rounds up across the 50% or 70% bands', () => {
    expect(nascet(1.5016, 5)).toBe(69.9);
    expect(nascet(2.5016, 5)).toBe(49.9);
    expect(nascet(1.5, 5)).toBe(70);
    expect(nascet(2.5, 5)).toBe(50);
    expect(nascet(1.4995, 5)).toBe(70);
    expect(nascet(5, 5)).toBe(0);
    expect(nascet(0.001, 5)).toBe('>99.9');
  });
  const stopBang = (weight, heightCm) => calculateReviewedSTOPBANG({ age: '60', sex: 'M', weight, heightCm, neckCm: '38', sb_snoring: false, sb_tired: false, sb_observed: false, sb_pressure: false });
  const definition = calculatorDefinitions.find(item => item.id === 'stop-bang');
  it('STOP-BANG warns on an inch-like height and marks which side of BMI 35 a rounded 35.0 fell on', () => {
    expect(stopBang('80', '66').heightWarning).toMatch(/confirm centimeters, not inches/);
    expect(stopBang('80', '66').score).toBe(3);
    // 140.16 kg at 200 cm is 35.04 kg/m²: the item scores, and one decimal alone would print the threshold itself.
    const justAbove = stopBang('140.16', '200');
    expect(justAbove.bang.bmi).toBe(true);
    expect(calculatorResultParts({}, definition, justAbove).detail).toBe('BMI >35.0 kg/m²');
    // 139.9 kg at 200 cm is 34.975 kg/m²: the item does not score, so the rounded figure reads below 35 too.
    const justBelow = stopBang('139.9', '200');
    expect(justBelow.bang.bmi).toBe(false);
    expect(calculatorResultParts({}, definition, justBelow).detail).toBe('BMI <35.0 kg/m²');
    // 140 kg at 200 cm is exactly 35.00, which does not score the >35 item: the figure stands as calculated.
    const atThreshold = stopBang('140', '200');
    expect(atThreshold.bang.bmi).toBe(false);
    expect(atThreshold.heightWarning).toBeUndefined();
    expect(calculatorResultParts({}, definition, atThreshold).detail).toBe('BMI 35.0 kg/m²');
    expect(calculatorResultParts({}, definition, stopBang('139', '200')).detail).toBe('BMI 34.8 kg/m²');
  });
  it('copies the BMI shown beside the STOP-BANG score with it', () => {
    // Display and copy share one formatter, so a detail computed for the screen belongs in the copied text.
    // A 60-year-old man of 140.16 kg at 200 cm with a 38 cm neck and all four STOP answers No scores 3:
    // BMI 35.04 over 35 (1) + age over 50 (1) + male (1), with the neck at or under 40 cm scoring nothing.
    for (const weight of ['139.9', '140', '140.16']) {
      const parts = calculatorResultParts({}, definition, stopBang(weight, '200'));
      expect(parts.text, weight).toBe(`STOP-BANG: ${parts.figure} — ${parts.detail}.`);
    }
    expect(calculatorResultParts({}, definition, stopBang('140.16', '200')).text).toBe('STOP-BANG: 3/8 — BMI >35.0 kg/m².');
  });
  it('cites the NASCET method paper and the original mRS report', () => {
    const nascetDefinition = calculatorDefinitions.find(item => item.id === 'nascet');
    expect(nascetDefinition.verificationUrl).toBe('https://pmc.ncbi.nlm.nih.gov/articles/PMC7976065/');
    const mrs = calculatorDefinitions.find(item => item.id === 'mrs-descriptors');
    expect(mrs.sourceUrl).toBe('https://pubmed.ncbi.nlm.nih.gov/3363593/');
    expect(reviewedCalculatorText({ supplementary: { 'mrs-descriptors': { grade: '2' } } }, mrs)).toContain('van Swieten');
  });
  it('keeps the calculator registry in step with the worksheet definitions', () => {
    const registry = JSON.parse(fs.readFileSync(new URL('../content/calculators/registry.json', import.meta.url), 'utf8'));
    for (const item of calculatorDefinitions) {
      const entry = registry.find(row => row.id === item.id);
      // The dose and DAPT worksheets are registered under their engines' older ids.
      if (['tnk', 'dapt'].includes(item.id)) { expect(registry.some(row => row.route === item.route)).toBe(true); continue; }
      expect(entry, item.id).toBeTruthy();
      // A moved calculator's entry names the engine under the worksheet, which the MCP tools share.
      for (const key of item.module === 'bedside-calculators' ? ['name', 'category', 'route', 'sourceEndpoint'] : ['name', 'category', 'fn', 'module', 'route', 'scope', 'limits', 'sourceEndpoint']) expect(entry[key], `${item.id}.${key}`).toEqual(item[key]);
    }
  });
});
