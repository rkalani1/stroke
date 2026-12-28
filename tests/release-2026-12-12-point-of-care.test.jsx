// 7.15.0: point-of-care changes from the 2026-12-12 review — safety review filled from entered
// values, the code stroke view, opt-in tab-only keeping of the Encounter, door metrics and a ±10 kg
// dose range in the case bar, at-a-glance tables, a Heidelberg/sICH worksheet, bedside search
// synonyms, and the acute trial prompt.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { safetyAnswersFromEntries, pendingEntryAnswers } from '../src/clinical/safety-prefill.js';
import { KEEP_KEY, SAVED_KEY, CLAIM_KEY, KEEP_TTL_MS, keepEncounterPref, setKeepEncounterPref, saveEncounter, restoreEncounter, clearSavedEncounter } from '../src/encounter-persistence.js';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { newEncounter } from '../src/workspace-state.js';
import { classifyReviewedHeidelberg, extraSupplementaryResult } from '../src/supplementary-calculators-extra.js';
import { EXTRA_SUPPLEMENTARY_IDS } from '../src/supplementary-extra-ids.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import { acuteTrialMatches } from '../src/components/AcuteTrialPrompt.jsx';
import * as screenerEval from '../src/evidence/screener-eval.js';
import * as screenerPrefill from '../src/evidence/screener-prefill.js';
import Trials from '../src/Trials.jsx';

const NOW = new Date('2026-12-12T10:00:00');
const encounter = patch => { const base = newEncounter(); return { ...base, ...patch, note: { ...base.note, ...patch.note }, timeline: { ...base.timeline, ...patch.timeline }, actions: { ...base.actions, ...patch.actions }, details: { ...base.details, ...patch.details } }; };
const reference = JSON.parse(fs.readFileSync(new URL('../data/clinical-reference.json', import.meta.url), 'utf8')).data;

describe('safety review filled from entered values', () => {
  const note = { ctHemorrhageStatus: 'absent', presentingBP: '160/90', plateletCount: '220', glucose: '140', ptt: '30', lastDOACType: 'none' };
  it('answers only the items an entered value decides, each with its source', () => {
    const answers = safetyAnswersFromEntries(note, NOW);
    expect(Object.keys(answers).sort()).toEqual(['currentICH', 'elevatedAPTT', 'highGlucose', 'lowGlucose', 'lowPlatelets', 'recentDOAC', 'recentHeparin', 'severeUncontrolledHTN', 'warfarinElevatedINR'].sort());
    expect(answers.currentICH).toEqual({ value: false, source: 'CT hemorrhage review: absent' });
    expect(answers.lowPlatelets.value).toBe(false);
    expect(Object.values(answers).every(answer => typeof answer.value === 'boolean' && answer.source)).toBe(true);
  });
  it('leaves blank fields, high BP and an unknown DOAC dose time to the clinician', () => {
    expect(safetyAnswersFromEntries({}, NOW)).toEqual({});
    expect(safetyAnswersFromEntries({ presentingBP: '185/100' }, NOW).severeUncontrolledHTN).toBeUndefined();
    expect(safetyAnswersFromEntries({ lastDOACType: 'apixaban' }, NOW).recentDOAC).toEqual({ value: true, source: 'apixaban with no valid last-dose time' });
    expect(safetyAnswersFromEntries({ lastDOACType: 'warfarin', inr: '1.2' }, NOW).warfarinElevatedINR).toBeUndefined();
  });
  it('flags abnormal values as Yes and skips items already answered', () => {
    const answers = safetyAnswersFromEntries({ plateletCount: '80', glucose: '45', ptt: '55' }, NOW);
    expect([answers.lowPlatelets.value, answers.lowGlucose.value, answers.elevatedAPTT.value]).toEqual([true, true, true]);
    expect(pendingEntryAnswers({ ...note, tnkContraindicationChecklist: { currentICH: false } }, NOW).currentICH).toBeUndefined();
  });
});

// Node has no Web Storage; a minimal stand-in with the same calls.
const memoryStorage = () => { const map = new Map(); return { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), clear: () => map.clear(), keys: () => [...map.keys()] }; };
describe('opt-in keeping of the Encounter in this tab', () => {
  beforeEach(() => { globalThis.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage() }; });
  const state = encounter({ note: { age: '70' } });
  it('is off by default and restores nothing', () => {
    expect(keepEncounterPref()).toBe(false);
    saveEncounter(state, '7.15.0');
    expect(restoreEncounter('7.15.0')).toBeNull();
    expect(window.sessionStorage.getItem(SAVED_KEY)).toBeNull();
  });
  it('restores the same version within 12 h, in sessionStorage only', () => {
    setKeepEncounterPref(true);
    expect(window.localStorage.getItem(KEEP_KEY)).toBe('1');
    const t = Date.now();
    saveEncounter(state, '7.15.0', t);
    // The choice, and the single-use claim that says whose copy this is (TAB-01), under a key of this window's own
    // name: window names and minted claims, never a clinical value. The Encounter itself stays in sessionStorage.
    expect(window.localStorage.keys().sort()).toEqual([KEEP_KEY, `${CLAIM_KEY}.${JSON.parse(window.sessionStorage.getItem(SAVED_KEY)).tab}`].sort());
    expect(restoreEncounter('7.15.0', t + 1000).state.note.age).toBe('70');
  });
  it('discards an older version, an expired save, and everything when turned off', () => {
    setKeepEncounterPref(true);
    const t = Date.now();
    saveEncounter(state, '7.14.3', t);
    // 2026-12-26 (state-03): a copy that held entries reports why it was dropped, so the person is told
    // rather than finding an empty form; the copy itself is cleared either way.
    expect(restoreEncounter('7.15.0', t)).toMatchObject({ discarded: 'version' });
    expect(window.sessionStorage.getItem(SAVED_KEY)).toBeNull();
    saveEncounter(state, '7.15.0', t);
    expect(restoreEncounter('7.15.0', t + KEEP_TTL_MS)).toMatchObject({ discarded: 'expired' });
    expect(window.sessionStorage.getItem(SAVED_KEY)).toBeNull();
    saveEncounter(state, '7.15.0', t);
    setKeepEncounterPref(false);
    expect(window.sessionStorage.getItem(SAVED_KEY)).toBeNull();
    clearSavedEncounter();
  });
});

describe('case bar door metrics and estimated-weight dose range', () => {
  const at = time => `2026-12-12T${time}`;
  const now = new Date(at('10:30')).getTime();
  const base = { context: 'acute', note: { diagnosisCategory: 'ischemic', weight: '80', lkwDate: '2026-12-12', lkwTime: '08:00' }, timeline: { arrival: at('09:00') } };
  it('runs a door clock from the recorded arrival', () => {
    expect(caseSummary(encounter(base), now).door).toMatchObject({ label: 'Door', detail: 'since arrival' });
  });
  it('shows door-to-needle once IVT is recorded, cautioning above 60 min', () => {
    const treated = encounter({ ...base, drug: 'TNK', decisions: { ivt: 'Recommended' }, actions: { administered: true, administrationTime: at('10:05') } });
    expect(caseSummary(treated, now).door).toMatchObject({ label: 'Door–needle', short: 'D–N', value: '65 min', flag: 'caution' });
  });
  it('gives the ±10 kg dose range only for an estimated weight', () => {
    const tnk = { ...base, drug: 'TNK', note: { ...base.note, lastDOACType: 'none' } };
    expect(caseSummary(encounter(tnk), now).doseRange).toBe('');
    expect(caseSummary(encounter({ ...tnk, details: { weightEstimated: 'yes' } }), now).doseRange).toMatch(/^±10 kg: \d+(\.\d+)?–\d+(\.\d+)? mg$/);
  });
});

describe('Heidelberg bleeding classification worksheet', () => {
  const answers = patch => ({ hbcClass: '1c', hbcNihss4: false, hbcItem2: false, hbcIntervention: false, hbcOtherCause: false, ...patch });
  it('is a reviewed Calculators-only worksheet citing von Kummer 2015', () => {
    expect(EXTRA_SUPPLEMENTARY_IDS).toContain('heidelberg-bleeding');
    const def = calculatorDefinitions.find(record => record.id === 'heidelberg-bleeding');
    expect(def.sourceUrl).toBe('https://pubmed.ncbi.nlm.nih.gov/26330447/');
    expect(def.module).toBe('supplementary-calculators-extra');
  });
  it('needs a class and every clinical answer', () => {
    expect(classifyReviewedHeidelberg({ hbcClass: '2' })).toBeNull();
    expect(classifyReviewedHeidelberg(answers({ hbcClass: '9' }))).toBeNull();
  });
  it('calls a hemorrhage symptomatic only with qualifying worsening and no other cause', () => {
    expect(classifyReviewedHeidelberg(answers()).category).toBe('Class 1c (PH1) · asymptomatic (Heidelberg)');
    expect(classifyReviewedHeidelberg(answers({ hbcItem2: true })).category).toContain('symptomatic (Heidelberg)');
    expect(classifyReviewedHeidelberg(answers({ hbcIntervention: true, hbcOtherCause: true })).category).toContain('asymptomatic');
  });
  it('adds the SITS-MOST definition only for PH2 with NIHSS worse by ≥4', () => {
    expect(classifyReviewedHeidelberg(answers({ hbcClass: '2', hbcNihss4: true })).detail).toContain('SITS-MOST');
    expect(classifyReviewedHeidelberg(answers({ hbcClass: '1c', hbcNihss4: true })).detail).not.toContain('SITS-MOST');
    expect(extraSupplementaryResult({ note: {}, supplementary: { 'heidelberg-bleeding': answers({ hbcClass: '3b' }) } }, 'heidelberg-bleeding').category).toBe('Class 3b · asymptomatic (Heidelberg)');
  });
});

describe('at-a-glance tables', () => {
  const now = new Date('2026-12-25T23:59:59Z');
  it('ships on the core acute topics and passes the reference contract', () => {
    const withGlance = reference.topics.filter(topic => topic.atAGlance).map(topic => topic.id);
    for (const id of ['acute-bp', 'acute-reperfusion', 'evt-selection', 'ich-management', 'antithrombotic-reversal', 'post-ivt-complications', 'stroke-program-quality']) expect(withGlance).toContain(id);
    expect(validateClinicalReference(reference, { now })).toEqual([]);
  });
  it('rejects malformed rows', () => {
    const changed = mutate => { const copy = structuredClone(reference); mutate(copy.topics.find(topic => topic.atAGlance)); return copy; };
    expect(validateClinicalReference(changed(topic => { topic.atAGlance = [topic.atAGlance[0]]; }), { now }).length).toBeGreaterThan(0);
    expect(validateClinicalReference(changed(topic => { topic.atAGlance[0].extra = 'x'; }), { now }).length).toBeGreaterThan(0);
    expect(validateClinicalReference(changed(topic => { topic.atAGlance[0].action = ''; }), { now }).length).toBeGreaterThan(0);
  });
  it('states the Target: Stroke Phase III door-to-needle goals', () => {
    const quality = reference.topics.find(topic => topic.id === 'stroke-program-quality');
    expect(quality.atAGlance[0].action).toBe('≤60 min in ≥85%, ≤45 min in ≥75%, ≤30 min in ≥50% of treated patients');
  });
});

describe('bedside search wording', () => {
  const index = buildSearchIndex(reference);
  const ids = query => searchIndex(index, query).map(record => record.id);
  it.each([['sICH', 'calc:heidelberg-bleeding'], ['Heidelberg', 'calc:heidelberg-bleeding'], ['febrile', 'topic:'], ['door-to-needle', 'topic:stroke-program-quality']])('finds %s', (query, prefix) => {
    expect(ids(query).some(id => id.startsWith(prefix))).toBe(true);
  });
});

describe('acute trial prompt', () => {
  const modules = { ...screenerEval, ...screenerPrefill };
  it('offers nothing before the Encounter has facts to screen', () => {
    expect(acuteTrialMatches(modules, newEncounter(), NOW.getTime())).toEqual([]);
  });
  it('returns only hyperacute or acute-window studies', () => {
    const state = encounter({ context: 'acute', note: { diagnosisCategory: 'ischemic', age: '70', nihss: '12', lkwDate: '2026-12-12', lkwTime: '08:30' } });
    const trials = acuteTrialMatches(modules, state, NOW.getTime());
    expect(trials.every(trial => ['hyperacute', 'acute_subacute'].includes(trial.timeCategory))).toBe(true);
  });
});

describe('Trials header', () => {
  it('folds the local imaging-study note under a summary that counts the studies', () => {
    expect(renderToStaticMarkup(<Trials />)).toContain('Local imaging studies not screened (4)');
  });
});
