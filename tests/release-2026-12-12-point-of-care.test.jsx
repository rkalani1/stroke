// 7.15.0: point-of-care changes from the 2026-12-12 review — at-a-glance tables, a Heidelberg/sICH worksheet and
// bedside search synonyms.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { classifyReviewedHeidelberg, extraSupplementaryResult } from '../src/supplementary-calculators-extra.js';
import { EXTRA_SUPPLEMENTARY_IDS } from '../src/supplementary-extra-ids.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import Trials from '../src/Trials.jsx';

const reference = JSON.parse(fs.readFileSync(new URL('../data/clinical-reference.json', import.meta.url), 'utf8')).data;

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
  const now = new Date('2026-12-31T23:59:59Z');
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

describe('Trials header', () => {
  it('folds the local imaging-study note under a summary that counts the studies', () => {
    expect(renderToStaticMarkup(<Trials />)).toContain('Local imaging studies not screened (4)');
  });
});
