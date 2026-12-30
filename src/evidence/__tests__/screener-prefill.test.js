// Facts the "Anticoagulant at onset" choice answers on the Trials screener (screener-answers.js).
import { describe, expect, it } from 'vitest';
import { createInitialScreenerState, evaluateAll } from '../screener-eval.js';
import { applyAnticoagulant, anticoagulantFacts } from '../screener-answers.js';

describe('anticoagulant at onset', () => {
  // LMWH is parenteral, so it says nothing about oral anticoagulant use.
  it('answers oral anticoagulation and the DOAC/LMWH exclusion, and nothing else', () => {
    expect(anticoagulantFacts('none')).toEqual({ takingOac: false, exclusions: { exDoacLmwhAtOnset: false } });
    expect(anticoagulantFacts('doac')).toEqual({ takingOac: true, exclusions: { exDoacLmwhAtOnset: true } });
    expect(anticoagulantFacts('vka')).toEqual({ takingOac: true, exclusions: { exDoacLmwhAtOnset: false } });
    expect(anticoagulantFacts('lmwh')).toEqual({ takingOac: 'unselected', exclusions: { exDoacLmwhAtOnset: true } });
    expect(anticoagulantFacts('unselected')).toEqual({ takingOac: 'unselected', exclusions: { exDoacLmwhAtOnset: undefined } });
  });

  // NCT07260916 (MINUTE) exclusion 6: "Concurrent use of direct oral anticoagulants or low molecular weight heparin at ICH onset".
  it('excludes MINUTE for a DOAC or LMWH only', () => {
    const reasons = kind => evaluateAll(applyAnticoagulant({ ...createInitialScreenerState(), classification: 'ich' }, kind)).excluded.find(i => i.trial.acronym === 'MINUTE')?.exclusionReasons;
    for (const kind of ['doac', 'lmwh']) expect(reasons(kind), kind).toEqual(['Concurrent DOAC or LMWH at ICH onset']);
    for (const kind of ['none', 'vka', 'unselected']) expect(reasons(kind), kind).toBeUndefined();
  });

  it('lets the anticoagulant fact be changed back to unknown', () => {
    const doac = applyAnticoagulant({ ...createInitialScreenerState(), exclusions: { exPregnancy: false } }, 'doac');
    expect(doac).toMatchObject({ anticoagulant: 'doac', takingOac: true });
    expect(doac.exclusions).toEqual({ exPregnancy: false, exDoacLmwhAtOnset: true });
    const unknown = applyAnticoagulant(doac, 'unselected');
    expect(unknown).toMatchObject({ anticoagulant: 'unselected', takingOac: 'unselected', exclusions: { exPregnancy: false } });
    expect(Object.keys(unknown.exclusions)).toEqual(['exPregnancy']);
  });
});
