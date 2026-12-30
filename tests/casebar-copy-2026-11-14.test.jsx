import { describe, expect, it } from 'vitest';
import { measureICHVolume } from '../src/bedside-calculators.js';
import { calculateICHVolumeReviewed } from '../src/calculators.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';

describe('ICH volume worksheet (copy-01, copy-02)', () => {
  it('names the worksheet units when the shared unit warning fires and leaves the shared string unchanged', () => {
    const { cautions } = measureICHVolume({ a: '45', b: '30', thicknessMm: '5', numSlices: '8' });
    expect(cautions).toHaveLength(1);
    expect(cautions[0]).toMatch(/^Check units: A and B in centimeters, slice thickness in millimeters\./);
    // Three centimeter dimensions: the string for callers that take C directly (the MCP tool).
    expect(calculateICHVolumeReviewed({ lengthCm: 45, widthCm: 30, slicesCm: 4 }).unitWarning).toBe('Confirm all three dimensions are in centimeters. Entering millimeters for one dimension inflates ABC/2 tenfold; doing so for all three inflates it 1000-fold.');
    expect(measureICHVolume({ a: '4', b: '3', thicknessMm: '5', numSlices: '6' }).cautions).toEqual([]);
  });
  it('cites the ICH-specific ABC/2 accuracy study (Webb et al., Stroke 2015;46:2470-6, PMID 26243227), not the ischemic-lesion study', () => {
    const definition = calculatorDefinitions.find(item => item.id === 'ich-volume');
    expect(definition.verificationUrl).toBe('https://pubmed.ncbi.nlm.nih.gov/26243227/');
    // Webb 2015: "accuracy decreases with large, irregular, or lobar clots".
    expect(definition.limits).toContain('Accuracy falls with large, irregular or lobar hematomas');
    expect(JSON.stringify(definition)).not.toContain('PMC2697964');
  });
});

describe('NIHSS item names (copy-09)', () => {
  it('carry no footnote mark that nothing explains, and keep the item numbers', () => {
    expect(NIHSS_ITEMS.map(item => item.name).filter(name => /†/.test(name))).toEqual([]);
    expect(NIHSS_ITEMS.find(item => item.id === 'language').name).toBe('9. Best Language');
    expect(NIHSS_ITEMS.find(item => item.id === 'dysarthria').name).toBe('10. Dysarthria');
  });
});
