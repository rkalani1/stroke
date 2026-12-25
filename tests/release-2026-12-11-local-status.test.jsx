// 7.14.2: local study-team report of 2026-12-11. INTERCEPT and TELE-REHAB-2 are
// not yet open at this site; DISCOVERY no longer enrolls here; site imaging
// studies without a stored profile are named on the page.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { enrollmentLabel, evaluateAll, createInitialScreenerState, LOCAL_STATUS_LABELS } from '../src/evidence/screener-eval.js';
import { eligibilityTables } from '../src/evidence/eligibilityTables.js';
import { buildTableMarkdown } from '../src/components/EligibilityTables.jsx';
import { TrialSourceContext } from '../src/components/TrialScreener.jsx';
import Trials from '../src/Trials.jsx';
import { UNPROFILED_NOTE } from '../src/components/LocalStudies.jsx';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);

describe('local study-team status (2026-12-11)', () => {
  it('labels the two studies not yet open here as local, keeping the registry status visible', () => {
    for (const acronym of ['INTERCEPT', 'TELE-REHAB-2']) {
      const t = trial(acronym);
      expect(t.status, acronym).toBe('soon');
      expect(t.externalMetadata.registryStatus, acronym).toBe('RECRUITING');
      expect(enrollmentLabel(t), acronym).toBe('Not yet open locally (registry: recruiting)');
      expect(t.sourceGaps.at(-1), acronym).toMatch(/^Local study-team check 2026-12-11: not yet open at this site/);
    }
  });

  it('closes DISCOVERY locally, keeps it in Database and out of the criteria tables', () => {
    const t = trial('DISCOVERY');
    expect([t.status, t.referenceOnly, enrollmentLabel(t)]).toEqual(['closed', true, LOCAL_STATUS_LABELS.not_enrolling]);
    expect(eligibilityTables.flatMap(table => table.trials).some(item => item.acronym === 'DISCOVERY')).toBe(false);
  });

  it('leaves every other profile without a local status', () => {
    const others = screenerTrials.filter(t => !['INTERCEPT', 'TELE-REHAB-2', 'DISCOVERY'].includes(t.acronym));
    for (const t of others) expect(t.externalMetadata.localActivationStatus, t.acronym).toBe('not_assessed');
  });

  it('lists a not-yet-open study under LATER and explains the "locally" marking in the copied note', () => {
    const state = { ...createInitialScreenerState(), classification: 'ischemic', onsetVal: 120, onsetUnit: 'days', age: 60 };
    const r = evaluateAll(state);
    expect(r.soon.map(item => item.trial.acronym)).toEqual(expect.arrayContaining(['TELE-REHAB-2', 'INTERCEPT']));
    expect([...r.eligible, ...r.pending].map(item => item.trial.acronym)).not.toContain('TELE-REHAB-2');
    expect(r.briefingNote.split('\n')[1]).toBe('Statuses are overall registry statuses at that check, except where marked "locally" (dated local study-team check); local site activation is otherwise not confirmed.');
    expect(r.briefingNote).toContain('- TELE-REHAB-2 (NCT06682429) · Not yet open locally (registry: recruiting)');
  });

  it('states the dated local check in the source context and the criteria tables', () => {
    const html = renderToStaticMarkup(<TrialSourceContext trial={trial('INTERCEPT')} />);
    expect(html).toContain('Local activation: not yet open at the local study-team check of <time dateTime="2026-12-11">December 11, 2026</time>.');
    expect(renderToStaticMarkup(<TrialSourceContext trial={trial('DISCOVERY')} />)).toContain('Local enrollment: closed at the local study-team check of');
    expect(renderToStaticMarkup(<TrialSourceContext trial={trial('STEP')} />)).toContain('Local activation: not confirmed here.');
    const markdown = buildTableMarkdown(eligibilityTables.find(table => table.trials.some(item => item.acronym === 'INTERCEPT')));
    expect(markdown).toContain('Not yet open locally at the 2026-12-11 study-team check (registry: recruiting)');
    expect(markdown).toContain('Local activation pending.');
  });

  it('points to the local imaging studies listed in Database', () => {
    // 7.14.3: the four local imaging studies are now listed at the end of Database.
    expect(UNPROFILED_NOTE).toBe('Local imaging studies with no registry record (ESUS Subtypes, MOCHA, NEXUS and MYELIN) are listed at the end of Database; they are not screened. Ask the stroke research coordinator about other local imaging studies.');
    expect(renderToStaticMarkup(<Trials />)).toContain(UNPROFILED_NOTE);
    expect(screenerTrials.some(t => /MOCHA|NEXUS|MYELIN/.test(t.acronym))).toBe(false);
  });
});
