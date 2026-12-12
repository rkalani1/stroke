// 7.14.3: local imaging studies with no registry record (listed, not screened),
// TESTED's 5-day enrollment window and VERIFY's campus note, from the local
// study team's lists (2026-05-13, 2026-05-26, 2025-12-22, 2026-12-11).
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { localStudies, localStudyNames } from '../src/evidence/localStudies.js';
import { LocalStudies } from '../src/components/LocalStudies.jsx';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { evaluateAll, createInitialScreenerState } from '../src/evidence/screener-eval.js';
import Trials from '../src/Trials.jsx';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
// Contact-shaped text only; institution and person names are checked by the CI leak guard (private denylist).
const IDENTIFIERS = /@|\(\d{3}\)|\d{3}[-.\s]\d{4}|local pi|principal investigator|who to call/i;

describe('local studies without a registry record', () => {
  it('lists the ESUS imaging study, MOCHA, NEXUS and Subtypes, each with a dated status', () => {
    expect(localStudies.map(s => s.name)).toEqual(['ESUS imaging study', 'MOCHA', 'NEXUS', 'Subtypes']);
    expect(localStudyNames(localStudies)).toBe('ESUS imaging study, MOCHA, NEXUS and Subtypes');
    for (const s of localStudies) {
      expect(s.statusLabel, s.id).toMatch(/local study team.*20\d\d-\d\d-\d\d/);
      expect(s.checkDate, s.id).toMatch(/^2026-(05-13|12-11)$/);
      expect(s.classification).toBe('ischemic');
    }
  });

  it('carries the study team criteria for ESUS and MOCHA and says criteria are pending for NEXUS and Subtypes', () => {
    const [esus, mocha, nexus, subtypes] = localStudies;
    expect(esus.window).toBe('Scan within 6 months of stroke onset');
    expect(esus.exclusion).toEqual(['Age under 35', 'eGFR under 35', 'Contraindication to MRI with gadolinium contrast', 'Surgery within 30 days before stroke onset']);
    expect(mocha.window).toBe('Scan within 4 months of stroke onset');
    expect(mocha.exclusion).toContain('History of bilateral carotid revascularization');
    for (const s of [nexus, subtypes]) expect([s.inclusion, s.exclusion, s.statusLabel]).toEqual([[], [], 'Active per local study team (2026-12-11); criteria not yet provided']);
  });

  it('stays institution-clean: no investigator or contact details', () => {
    expect(JSON.stringify(localStudies)).not.toMatch(IDENTIFIERS);
    expect(renderToStaticMarkup(<LocalStudies />)).not.toMatch(IDENTIFIERS);
  });

  it('renders in Database after the registry profiles, outside the profile counts and the screener', () => {
    const html = renderToStaticMarkup(<Trials sub="database" onNavigate={() => {}} />);
    expect(html).toContain('Local studies without a registry record (4)');
    expect(html.indexOf('data-local-studies')).toBeGreaterThan(html.indexOf('trials-database-panel'));
    expect(html).toContain(`${screenerTrials.length} study profiles`);
    const names = localStudies.map(s => s.name);
    const r = evaluateAll({ ...createInitialScreenerState(), classification: 'ischemic', onsetVal: 30, onsetUnit: 'days', age: 60 });
    expect([...r.eligible, ...r.pending, ...r.soon, ...r.excluded].map(item => item.trial.acronym)).not.toEqual(expect.arrayContaining([names[1]]));
  });
});

describe('TESTED enrollment window (local study team, 2026-05-26)', () => {
  it('screens up to 6 days from LKW: presentation within 24 h, then enrollment within 5 days', () => {
    const t = trial('TESTED');
    expect(t.enrollmentWindowText).toBe('Presentation ≤ 24 hours; enroll ≤ 5 days after presentation');
    expect(t.eligibility.criteria.find(c => c.field === 'onsetDays').value).toBe(6);
    expect(t.sourceGaps.at(-1)).toMatch(/^Local study-team note 2026-05-26: .*up to 5 days after presentation/);
  });

  it('excludes TESTED at 7 days from LKW and keeps it at 3 days', () => {
    const base = { ...createInitialScreenerState(), classification: 'ischemic', age: 70, onsetUnit: 'days' };
    const at = days => { const r = evaluateAll({ ...base, onsetVal: days }); return [...r.eligible, ...r.pending, ...r.soon].some(item => item.trial.acronym === 'TESTED'); };
    expect(at(3)).toBe(true);
    expect(at(7)).toBe(false);
  });
});

describe('VERIFY campus note (local study team, 2025-12-22)', () => {
  it('records that it is not recruited at every local campus, without contact details', () => {
    const note = trial('VERIFY').sourceGaps.at(-1);
    expect(note).toBe('Local study-team note 2025-12-22: not recruited at every local campus because of equipment and timing; confirm the campus with the study team.');
    expect(note).not.toMatch(IDENTIFIERS);
  });
});
