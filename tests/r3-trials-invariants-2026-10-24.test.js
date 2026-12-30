// Trials screener invariants under random edit sequences (r3-trials §9, 2026-10-24). Seeded, deterministic
// sequences of edits and classification choices run on ICH, ischemic and TIA screens. After every step the
// screen is compared with a reference model written here from the rule, not from the implementation: an edit
// writes only its own keys; choosing a classification keeps each fact the new screen shows, returns the others
// to unknown, and restarts the anticoagulant, OAC and exclusion answers. No text may contain undefined/null/NaN,
// and no study may be a potential match while a fact it reads is unknown.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialScreenerState, evaluateAll, EXCLUSION_ITEMS, ONSET_PRESETS, potentialMatches, VISIBLE_FACTS, withClassification } from '../src/evidence/screener-eval.js';
import { answerFacts, applyAnticoagulant } from '../src/evidence/screener-answers.js';
import { TrialScreener } from '../src/components/TrialScreener.jsx';

const FACTS = ['age', 'afibHistory', 'afOrFlutterHistory', 'anticoagulant', 'takingOac'];
const TRACKED = [...FACTS, 'exDoacLmwhAtOnset', 'exPregnancy'];
const isExclusion = key => key.startsWith('ex');
// Tracked facts each screen shows a control for (key facts plus ASPIRE's AF-or-flutter study fact on ICH).
const VISIBLE = { ich: ['age', 'anticoagulant', 'afibHistory', 'afOrFlutterHistory'], ischemic: ['age', 'afibHistory', 'takingOac'], tia: ['age', 'afibHistory', 'takingOac'] };
const CLASSES = Object.keys(VISIBLE);
// What each "Anticoagulant at onset" option states, from its label: None means no anticoagulant at onset;
// DOAC is oral anticoagulation at onset; VKA is oral but neither DOAC nor LMWH; LMWH is parenteral and says
// nothing about oral use.
const SELECT = {
  none: { takingOac: false, exDoacLmwhAtOnset: false },
  doac: { takingOac: true, exDoacLmwhAtOnset: true },
  vka: { takingOac: true, exDoacLmwhAtOnset: false },
  lmwh: { takingOac: 'unselected', exDoacLmwhAtOnset: true },
  unselected: { takingOac: 'unselected', exDoacLmwhAtOnset: undefined }
};
const value = (state, key) => isExclusion(key) ? state.exclusions[key] : state[key];
const view = state => Object.fromEntries(TRACKED.map(key => [key, value(state, key)]));
const classified = (model, cls) => Object.fromEntries(TRACKED.map(key => [key, isExclusion(key) ? undefined : VISIBLE[cls].includes(key) && !['anticoagulant', 'takingOac'].includes(key) ? model[key] : 'unselected']));

// Every read field of a potential match must be known (an `or` needs one fully known branch).
const missing = v => v === undefined || v === null || v === '' || v === 'unselected' || (typeof v === 'number' && !Number.isFinite(v));
const knownCriterion = (c, p) => c.operator === 'or' ? c.branches.some(b => b.criteria.every(cc => knownCriterion(cc, p))) : !missing(p[c.field]);

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Every other fact of the screen answered (all other exclusions absent), so studies can reach a potential
// match once the tracked facts are known.
const OTHER_FACTS = {
  ich: { minutePresentationNihss: 10, minutePresentationGcs: 12, preMrs: 0, ichLocation: 'bg', ichVolume: 25, statin: false, ueWeakness: true, self_consent: true, rehab: 'yes' },
  ischemic: { nihss: 10, minutePresentationNihss: 10, preMrs: 0, aspects: 8, vessel: 'ica_m1', presentedWithin24h: true, unilateralSymptomatic: true, ueWeakness: true, self_consent: true, language: 'english', currentMrs: 3, availability_54w: true, rehab: 'yes', antithromboticSoc: true },
  tia: { abcd2: 6, antithromboticSoc: true }
};
const otherExclusions = cls => Object.fromEntries(EXCLUSION_ITEMS.filter(item => item.classifications.includes(cls) && !TRACKED.includes(item.id)).map(item => [item.id, false]));

// Returns the number of potential matches seen, so the match check cannot pass by never running.
function run(seed, steps, rendered) {
  const rand = rng(seed), pick = list => list[Math.floor(rand() * list.length)], tri = () => pick([true, false, 'unselected']);
  let state = createInitialScreenerState(), model = view(state), matches = 0;
  const log = [`seed ${seed}`], trace = extra => [...log, extra].filter(Boolean).join('\n  ');
  const edit = (written, next) => { state = next; Object.assign(model, written); };
  const classify = cls => {
    state = withClassification(state, cls); model = classified(model, cls);
    log.push(`classification → ${cls}`);
    if (rand() < 0.7) {
      const preset = pick(ONSET_PRESETS);
      edit({}, answerFacts(state, { ...OTHER_FACTS[cls], onsetVal: preset.val, onsetUnit: preset.unit, onsetRangeHours: preset.rangeHours, exclusions: otherExclusions(cls) }));
      log.push(`onset ${preset.name} and the other facts`);
    }
  };
  classify(pick(CLASSES));
  for (let step = 0; step < steps; step += 1) {
    const control = rand() < 0.15 ? 'classify' : pick([...VISIBLE[state.classification], ...(state.classification === 'ich' ? ['exDoacLmwhAtOnset'] : []), 'exPregnancy', 'exPregnancy', 'reset']);
    if (control === 'classify') classify(pick(CLASSES));
    else if (control === 'anticoagulant') { const kind = pick(Object.keys(SELECT)); edit({ anticoagulant: kind, ...SELECT[kind] }, applyAnticoagulant(state, kind)); }
    else if (control === 'reset') edit({ exDoacLmwhAtOnset: undefined, exPregnancy: undefined }, answerFacts(state, { exclusions: Object.fromEntries(Object.keys(state.exclusions).map(id => [id])) }));
    else if (isExclusion(control)) { const v = pick([true, false, false, undefined]); edit({ [control]: v }, answerFacts(state, { exclusions: { [control]: v } })); }
    else { const v = control === 'age' ? pick(['55', '60', '72', 'unselected']) : tri(); edit({ [control]: v }, answerFacts(state, { [control]: v })); }
    log.push(control);
    expect(view(state), trace()).toEqual(model);
    const r = evaluateAll(state);
    expect(r.briefingNote, trace()).not.toMatch(/undefined|NaN|\bnull\b/);
    for (const item of potentialMatches(r)) {
      matches += 1;
      const { criteria = [], exclusions = [] } = item.trial.eligibility;
      // A recordedOnly exclusion may stay unanswered: the study lists it for confirmation instead.
      expect([...criteria, ...exclusions.filter(c => !c.recordedOnly)].every(c => knownCriterion(c, r.params)), trace(`${item.trial.acronym} is a potential match with an unknown fact`)).toBe(true);
    }
  }
  if (rendered) expect(renderToStaticMarkup(React.createElement(TrialScreener, { initialState: state })).replace(/<[^>]+>/g, ' '), trace('screen text')).not.toMatch(/undefined|NaN|\bnull\b/);
  return matches;
}

describe('screener invariants over random edit sequences (r3-trials §9)', () => {
  it('the reference visibility table matches the screen\'s controls', () => {
    for (const cls of CLASSES) for (const key of FACTS) expect(VISIBLE_FACTS[cls].includes(key), `${cls} ${key}`).toBe(VISIBLE[cls].includes(key));
  });

  // 12 seed blocks × 80 sequences × 14 steps; every 10th sequence also renders the screener.
  it.each(Array.from({ length: 12 }, (_, i) => i + 1))('seed block %i holds every invariant', block => {
    let matches = 0;
    for (let i = 0; i < 80; i += 1) matches += run(block * 1000 + i, 14, i % 10 === 0);
    expect(matches).toBeGreaterThan(0);
  }, 20000);
});
