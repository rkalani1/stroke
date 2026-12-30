import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { measureICHVolume, screenDEFUSE3 } from '../src/bedside-calculators.js';
import { evaluateDAWN } from '../src/calculators-extended.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { eligibilityTables, PHASE_LABELS } from '../src/evidence/eligibilityTables.js';

describe('calculators and content', () => {
  it('never rounds the shown ICH volume up across a threshold', () => {
    const volume = (a, b, numSlices) => measureICHVolume({ a, b, thicknessMm: '5', numSlices }).score;
    expect(volume('3.7', '2.7', '12')).toBe(29.9);
    expect(volume('3.7', '2.7', '6')).toBe(14.9);
    expect(volume('4.2', '3.6', '6')).toBe(22.7);
  });
  it('formats DAWN window messages as a duration and uses the official limb-ataxia wording', () => {
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 2.2249222 }).reason).toBe('Outside DAWN window (6–24 h); LKW 2 h 13 min ago');
    expect(NIHSS_ITEMS.find(item => item.id === 'limb_ataxia').options).toEqual(['Absent (0)', 'Present in one limb (1)', 'Present in two limbs (2)', 'Amputation/joint fusion (UN)']);
  });
  it('keeps the reference cards on the current guideline grades', () => {
    const vascular = fs.readFileSync(new URL('../src/reference/expanded-vascular.json', import.meta.url), 'utf8');
    expect(vascular).toContain('EVT is reasonable, with uncertain benefit, for a dominant proximal M2 occlusion within 6 h with NIHSS ≥6, ASPECTS ≥6 and prestroke mRS 0–1 (AHA 2026, 2a).');
    expect(vascular).not.toContain('disabling dominant or proximal M2 occlusion (AHA 2026, 2a');
    const glance = id => JSON.parse(vascular).find(card => card.id === id).atAGlance.map(row => `${row.action} [${row.grade}]`);
    expect(glance('lipid-management')).toContain('High-intensity statin to LDL-C <55 and non-HDL-C <85 mg/dL, adding ezetimibe and/or a PCSK9 antibody as needed [ACC/AHA 2026 · COR 1]');
    expect(glance('left-atrial-appendage-closure')).toEqual(expect.arrayContaining(['Percutaneous closure is reasonable if the contraindication is nonreversible [ACC/AHA 2023 · COR 2a]',
      'Closure may be reasonable if the patient can tolerate at least 45 days of anticoagulation [AHA 2021 · COR 2b]']));
  });
  it('labels outpatient trial tables Day 14 onward', () => {
    expect(PHASE_LABELS.outpatient).toBe('Outpatient (day 14 onward)');
    expect(eligibilityTables.filter(table => table.phase === 'outpatient').map(table => table.title)).toEqual(['Ischemic stroke — Outpatient (day 14 onward)', 'Intracerebral hemorrhage (ICH) — Outpatient (day 14 onward)']);
  });
  it('floors DAWN elapsed time so a time just under 6 h never reads 6 h 00 min', () => {
    expect(evaluateDAWN({ age: 70, nihss: 12, coreMl: 10, timeFromLKWh: 5.996 }).reason).toBe('Outside DAWN window (6–24 h); LKW 5 h 59 min ago');
  });
  it('names a total hypoperfused volume below the core on the DEFUSE 3 worksheet', () => {
    expect(screenDEFUSE3({ age: '70', nihss: '12', hours: '8', coreMl: '50', hypoperfusedMl: '30', perfusionModality: 'ct' })).toEqual({ category: 'Check the volumes', detail: expect.stringMatching(/^The total hypoperfused volume \(Tmax >6 s\) includes the core, so it cannot be smaller\./) });
  });
});
