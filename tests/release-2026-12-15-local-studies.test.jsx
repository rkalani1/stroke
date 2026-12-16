// 7.15.3: the local study team's list of 2026-12-15. Four prospective,
// single-site, investigator-initiated observational imaging studies, all
// recruiting, none registered on ClinicalTrials.gov. "Subtypes" and the
// earlier "ESUS imaging study" card describe the same study (ESUS Subtypes);
// MYELIN is added. Listed, never screened; institution-clean.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { localStudies, localStudyNames } from '../src/evidence/localStudies.js';
import { LocalStudies } from '../src/components/LocalStudies.jsx';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { evaluateAll, createInitialScreenerState } from '../src/evidence/screener-eval.js';
import Trials from '../src/Trials.jsx';

const IDENTIFIERS = /@|\(\d{3}\)|\d{3}[-.\s]\d{4}|local pi|principal investigator|who to call|\bMPIs?\b|\bco-?is?\b/i;
const study = id => localStudies.find(s => s.id === id);

describe('local studies (study-team list 2026-12-15)', () => {
  it('lists the four recruiting local imaging studies in one place, without the duplicate Subtypes card', () => {
    expect(localStudies.map(s => s.name)).toEqual(['ESUS Subtypes', 'MOCHA', 'NEXUS', 'MYELIN']);
    expect(localStudyNames(localStudies)).toBe('ESUS Subtypes, MOCHA, NEXUS and MYELIN');
    expect(localStudies.some(s => /^(ESUS imaging study|Subtypes)$/.test(s.name))).toBe(false);
    for (const s of localStudies) {
      expect([s.statusLabel, s.checkDate], s.id).toEqual(['Recruiting per local study team (2026-12-15)', '2026-12-15']);
      expect(s.design, s.id).toMatch(/^Prospective observational imaging study; single site, investigator-initiated/);
      expect(s.inclusion.length, s.id).toBeGreaterThan(1);
      expect(s.exclusion.length, s.id).toBeGreaterThan(1);
      expect(s.screenerHint, s.id).toBeTruthy();
    }
  });

  it('carries the 2026-12-15 criteria', () => {
    const subtypes = study('esus-subtypes');
    expect(subtypes.window).toBe('Cardiac MRI within 4 months of the stroke');
    expect(subtypes.enrollmentTarget).toBe('480');
    expect(subtypes.inclusion).toContain('Age over 35');
    expect(subtypes.exclusion).toEqual(expect.arrayContaining(['Prior bilateral carotid surgery or stenting', 'eGFR below 30 mL/min/1.73 m²', 'Prior ablation in the left atrium or left ventricle']));
    const mocha = study('mocha');
    expect(mocha.exclusion).toEqual(expect.arrayContaining(['Large-artery atherosclerotic stenosis over 49%', 'Atrial fibrillation or another possible cardiac source of stroke', 'eGFR below 30 mL/min/1.73 m²']));
    expect(mocha.exclusion).not.toContain('History of bilateral carotid revascularization');
    expect(study('nexus').window).toBe('Cardiac MRI within 6 months of the stroke');
    const myelin = study('myelin');
    expect(myelin.schedule).toBe('Four non-contrast brain MPF MRIs over 6 months');
    expect(myelin.inclusion).toContain('Upper-limb motor impairment (NIHSS Motor Arm ≥ 1), aphasia (NIHSS Best Language ≥ 1), or both');
    expect(myelin.exclusion).toContain('Primary intracerebral hemorrhage or subarachnoid hemorrhage');
    expect(myelin.enrollmentTarget).toBe('90 over 3 years');
  });

  it('names no investigators, contacts or institution-specific order codes', () => {
    const text = JSON.stringify(localStudies);
    expect(text).not.toMatch(IDENTIFIERS);
    expect(text).not.toMatch(/MSTROKE/);
    expect(renderToStaticMarkup(<LocalStudies />)).not.toMatch(IDENTIFIERS);
  });

  it('shows design, visits, window and target enrollment on the Database cards', () => {
    const html = renderToStaticMarkup(<LocalStudies />);
    expect(html).toContain('Local studies without a registry record (4)');
    expect(html).toContain('None has a ClinicalTrials.gov record');
    expect(html).toContain('Study visits');
    expect(html).toContain('Target enrollment');
    expect(html).toContain('data-local-study="myelin"');
  });

  it('gives the key gates on the Trials page and keeps the studies out of the screener', () => {
    const html = renderToStaticMarkup(<Trials />);
    expect(html).toContain('data-local-study-hints');
    expect(html).toContain('MYELIN');
    expect(html).toContain(`${screenerTrials.length} study profiles`);
    const r = evaluateAll({ ...createInitialScreenerState(), classification: 'ischemic', onsetVal: 10, onsetUnit: 'days', age: 60 });
    const screened = [...r.eligible, ...r.pending, ...r.soon, ...r.excluded].map(item => item.trial.acronym);
    for (const name of localStudies.map(s => s.name)) expect(screened).not.toContain(name);
  });
});
