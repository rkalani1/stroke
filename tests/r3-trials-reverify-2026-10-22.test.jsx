// Second independent verification of the round-3 Trials fixes (14 items), repaired 2026-10-22.
// Registry expectations quote the ClinicalTrials.gov records re-read on 2026-10-22 through the
// registry API (full eligibility text): STEP NCT06289985, VERIFY NCT05338697, TELE-REHAB-2 NCT06682429
// (and SISTER NCT05948566, whose checks left with it on 2026-11-01). The STEP 30-h limit is an app
// screening limit, not registry text. Display expectations follow the screener's own rules (tri-state,
// unknown stays unknown). None are copied from implementation output.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import {
  buildScreenerParams, createInitialScreenerState, evaluateAll, evaluateTrialEligibility, EXCLUSION_ITEMS, insufficientInformation,
  ONSET_PRESETS, potentialMatches, refinerItems, toConfirm, withClassification
} from '../src/evidence/screener-eval.js';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
const S = patch => ({ ...createInitialScreenerState(), ...patch });
const evaluate = (acronym, patch) => evaluateTrialEligibility(trial(acronym), buildScreenerParams(S(patch)));
const preset = name => { const p = ONSET_PRESETS.find(b => b.name === name); return { onsetVal: p.val, onsetUnit: p.unit, onsetRangeHours: p.rangeHours }; };
const find = (r, acronym) => [...r.eligible, ...r.pending, ...r.soon, ...r.excluded].find(i => i.trial.acronym === acronym);
const item = id => EXCLUSION_ITEMS.find(entry => entry.id === id);

// NCT06289985: platform inclusion 1 "Suspected diagnosis acute ischemic stroke"; EVT domain inclusion 3
// "Presentation to enrolling hospital within 24 hours of last known well/stroke onset", inclusion 4 "Able to
// initiate arterial puncture within 2 hours from qualifying CTA/MRA or CTP/MRP imaging" (imaging repeated when
// more than 120 minutes pass before randomization); domain exclusion 1.4 "Intracranial occlusion suspected to be
// chronic". The registry states no randomization deadline, so the app stops screening STEP 30 h after LKW.
describe('STEP: the presentation pathway ends at the app\'s 30-h acute screening limit (rv-behavior#0, rv-registry#0)', () => {
  const facts = { classification: 'ischemic', age: 66, nihss: 2, vessel: 'ica_m1', aspects: 9, preMrs: 0,
    exclusions: { exMultipleTerritories: false, exTandem: false, exSeizureAtOnset: false, exSuspectedIcad: false, exPregnancy: false, exIncarcerated: false } };
  const at = (timing, presentedWithin24h) => S({ ...facts, ...timing, presentedWithin24h });
  const LIMIT = /^Beyond the app's 30-h acute screening limit \(not registry text; registry: presentation ≤24 h, puncture ≤2 h from qualifying imaging\)$/;
  const LIMIT_PENDING = 'Confirm LKW is within the app\'s 30-h acute screening limit';

  it('30 h with presentation ≤24 h recorded is a potential match that still asks puncture timing and a chronic occlusion', () => {
    const r = evaluateAll(at({ onsetVal: 30 }, true));
    const step = find(r, 'STEP');
    expect([step.status, step.completeness]).toEqual(['pending', 'potential-match']);
    expect(step.matchedCriteria).toContain('Presented to the study hospital ≤24 h from LKW');
    expect(toConfirm(step)).toContain('Confirm arterial puncture can start ≤2 h from qualifying CTA/MRA or CTP/MRP imaging and the occlusion is not suspected to be chronic');
    expect(r.briefingNote).toContain('window Presentation ≤24 h (app screens ≤30 h)');
  });

  it.each([
    ['30.5 h, presented ≤24 h', { onsetVal: 30.5 }, true],
    ['72 h, presented ≤24 h', { onsetVal: 72 }, true],
    ['72 h, presentation unknown', { onsetVal: 72 }, 'unselected'],
    ['20 days, presented ≤24 h', { onsetVal: 20, onsetUnit: 'days' }, true],
    ['"30–180 days" preset, presented ≤24 h', preset('30–180 days'), true],
    ['"30–180 days" preset, presentation unknown', preset('30–180 days'), 'unselected'],
    ['">6 months" preset, presented ≤24 h', preset('>6 months'), true]
  ])('%s: not met for the app limit, never a candidate, and STEP\'s acute questions are no longer asked', (label, timing, presented) => {
    const state = at(timing, presented);
    const r = evaluateAll(state);
    const step = find(r, 'STEP');
    expect(step.status).toBe('excluded');
    expect(step.exclusionReasons).toHaveLength(1);
    expect(step.exclusionReasons[0]).toMatch(LIMIT);
    expect([...potentialMatches(r), ...insufficientInformation(r)].map(i => i.trial.acronym)).not.toContain('STEP');
    expect(refinerItems(state).map(i => i.id)).not.toContain('exTandem');
    expect(r.briefingNote).toMatch(/\n- STEP: Beyond the app's 30-h acute screening limit/);
    expect(r.briefingNote.split('DOES NOT MEET')[0]).not.toContain('STEP (NCT06289985)');
  });

  it('the "24 h–7 days" preset may still be within 30 h: unknown with presentation recorded (never a potential match), not met with "No"', () => {
    const step = find(evaluateAll(at(preset('24 h–7 days'), true)), 'STEP');
    expect([step.status, step.completeness]).toEqual(['pending', 'insufficient-information']);
    expect(toConfirm(step)).toContain(LIMIT_PENDING);
    const no = find(evaluateAll(at(preset('24 h–7 days'), false)), 'STEP');
    expect(no.status).toBe('excluded');
    expect(no.exclusionReasons).toEqual(['Did not present to the study hospital within 24 h of LKW']);
  });

  it('an unknown LKW leaves the limit to confirm even when presentation is recorded', () => {
    const step = evaluate('STEP', { ...facts, presentedWithin24h: true });
    expect([step.status, step.completeness]).toEqual(['pending', 'insufficient-information']);
    expect(toConfirm(step)).toContain(LIMIT_PENDING);
  });

  it('labels the limit as the app\'s, and keeps the registry summary free of it', () => {
    const step = trial('STEP');
    expect(step.eligibility.criteria.filter(c => c.field === 'onsetHours')).toEqual([expect.objectContaining({ operator: '<=', value: 30 })]);
    expect(step.sourceGaps.join(' ')).toContain('with no stated randomization deadline; the 30-hour screening limit is the app\'s, not the registry\'s');
    expect(step.exactInclusionCriteria.join(' ')).not.toMatch(/\b30\s*(?:h|hours)\b/);
  });
});

describe('choosing a classification (rv-behavior#2)', () => {
  it('keeps the entries the new screen also shows', () => {
    expect(withClassification(S({ classification: 'ischemic', age: 60, preMrs: 2, afibHistory: true }), 'ich')).toMatchObject({ classification: 'ich', age: 60, preMrs: 2, afibHistory: true });
  });
});

describe('VERIFY and TELE-REHAB-2 read their own earlier-stroke items (rv-registry#1)', () => {
  // NCT05338697 (VERIFY) exclusion 6: "Symptomatic stroke in any location within 30 days prior to index stroke."
  // NCT06682429 (TELE-REHAB-2) exclusion 9: "A new symptomatic stroke has occurred since the index stroke, or a
  // separate stroke occurred within 30 days prior to the index stroke" (no symptomatic qualifier).
  const reads = acronym => trial(acronym).eligibility.exclusions.map(e => e.field);
  it('labels each item with its own registry wording and lets only its study read it', () => {
    expect(item('exVerifyStroke30d')).toMatchObject({ label: 'Symptomatic stroke (any location) within the 30 days before the index stroke', classifications: ['ischemic'], trials: ['VERIFY'] });
    expect(item('exRecentStroke30d')).toMatchObject({ label: 'Separate stroke within the 30 days before the index stroke', trials: ['TELE-REHAB-2'] });
    expect(reads('VERIFY')).toContain('exVerifyStroke30d');
    expect(reads('VERIFY')).not.toContain('exRecentStroke30d');
    expect(reads('TELE-REHAB-2')).toContain('exRecentStroke30d');
    expect(reads('TELE-REHAB-2')).not.toContain('exVerifyStroke30d');
  });
  it('at 48 h, an earlier asymptomatic stroke recorded for TELE-REHAB-2 does not exclude VERIFY', () => {
    // Both studies are active at 48 h: VERIFY inside 24-96 h, TELE-REHAB-2 before its 90-270 day window.
    const state = S({ classification: 'ischemic', onsetVal: 48, age: 60, unilateralSymptomatic: true, ueWeakness: true, self_consent: true, language: 'english',
      exclusions: { exRecentStroke30d: true, exVerifyStroke30d: false } });
    expect(refinerItems(state).map(i => i.id)).toEqual(expect.arrayContaining(['exVerifyStroke30d', 'exRecentStroke30d']));
    const r = evaluateAll(state);
    expect(find(r, 'VERIFY').status).toBe('pending');
    expect(find(r, 'TELE-REHAB-2').exclusionReasons).toContain('Excludes separate stroke within 30 days prior');
    expect(r.briefingNote).toContain('Symptomatic stroke (any location) within the 30 days before the index stroke: absent; Separate stroke within the 30 days before the index stroke: present');
  });
  it('a symptomatic earlier stroke excludes VERIFY and, as a separate stroke, TELE-REHAB-2; the VERIFY item never appears on the ICH screen', () => {
    expect(evaluate('VERIFY', { classification: 'ischemic', onsetVal: 48, exclusions: { exVerifyStroke30d: true } }).exclusionReasons).toContain('Excludes symptomatic stroke within 30 days prior');
    expect(evaluate('TELE-REHAB-2', { classification: 'ischemic', onsetVal: 120, onsetUnit: 'days', exclusions: { exVerifyStroke30d: true } }).exclusionReasons).toEqual(['Excludes separate stroke within 30 days prior']);
    const ichLabels = refinerItems(S({ classification: 'ich' })).map(i => i.label).join(' ');
    expect(ichLabels).toContain('Separate stroke within the 30 days before the index stroke');
    expect(ichLabels).not.toMatch(/VERIFY|Symptomatic stroke \(any location\)/);
  });
});

// The SISTER to-confirm wording checks (rv-registry#2, rv-registry#3) left with SISTER on 2026-11-01.

describe('database pick in a browser (rv-behavior#8)', () => {
  let browser, page, script, css, errors;
  beforeAll(async () => {
    css = await readFile(new URL('../tailwind.css', import.meta.url), 'utf8');
    const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: {
      resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
        import React, { useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import Trials from './src/Trials.jsx';
        function Harness() {
          const [sub, setSub] = useState('screener');
          window.setSub = setSub;
          return <Trials sub={sub} onNavigate={setSub} active />;
        }
        createRoot(document.getElementById('root')).render(<Harness />);
      ` } });
    script = result.outputFiles[0].text;
    browser = await chromium.launch();
  });
  afterAll(async () => { await browser?.close(); });
  const open = async () => {
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(10000);
    errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({ time: new Date(2026, 9, 22, 12) });
    await page.setContent('<div id="root"></div>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
  };

  it('ignores a malformed or off-route ?q= instead of crashing Trials', async () => {
    await open();
    try {
      // A truncated shared link is already in the address bar when the database opens (mount), then arrives again by hashchange.
      await page.evaluate(() => { location.hash = '#/trials/database?q=%'; });
      await page.evaluate(() => window.setSub('database'));
      const search = page.getByLabel('Search acronym, name or NCT number in the study database');
      await search.waitFor();
      expect(await search.inputValue()).toBe('');
      await page.evaluate(() => { location.hash = '#/trials/database?q=%E0%A4%A'; });
      await page.waitForTimeout(100);
      expect(errors).toEqual([]);
      expect(await search.inputValue()).toBe('');
      await page.evaluate(() => { location.hash = '#/trials/database?q=INTERCEPT'; });
      await page.locator('#trials-database-panel article[data-trial="INTERCEPT"]').waitFor();
      // A query on another route is not a database pick.
      await page.evaluate(() => { location.hash = '#/evidence?q=STEP'; });
      await page.waitForTimeout(100);
      expect(await search.inputValue()).toBe('INTERCEPT');
    } finally { await page.close(); }
    expect(errors).toEqual([]);
  }, 30000);
});
