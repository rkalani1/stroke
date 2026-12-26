// Worksheet entry review 2026-12-26b (CALC-01, CALC-02, CALC-03), synthetic data only.
//
// CALC-01: a score pushed into the Encounter with "Use in Encounter" is withdrawn when the imaging it was read
// from changes. Documenting a study time, or any CTA entry, cannot change what the non-contrast head CT shows,
// so it must leave an applied ASPECTS where it is; a changed CT read, a changed region, hemisphere, diagnosis or
// context must still discard it. The expected answers come from the scoring functions and the apply rules.
// CALC-02: a number the engine refuses is named beside its field. Expected flags come from the engines
// themselves (feed the entry, see whether it scores), never from the field declarations.
// CALC-03: a number the control could not read at all records nothing, so the field says so in the Encounter's
// own words. Checked in Chromium, which is the only place input.validity.badInput exists.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorEntryIssue, calculatorProgress, supplementaryResult } from '../src/calculator-utilities.js';
import { ASPECTS_REGIONS, PC_ASPECTS_REGIONS, applySupplementaryScore, canApplySupplementaryScore, supplementaryReviewed, updateSupplementaryField } from '../src/supplementary-calculators.js';
import { newEncounter, updateEncounter } from '../src/workspace-state.js';

const definition = id => calculatorDefinitions.find(item => item.id === id);
const flagged = value => typeof value === 'string';
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const inputTag = (html, label) => html.match(new RegExp(`<input[^>]*aria-label="${escape(label)}"[^>]*>`))?.[0] || '';
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const hintFor = (html, label) => html.match(new RegExp(`<span>[^<]*${escape(label)}<small id="[^"]+"[^>]*>([^<]*)</small>`))?.[1] ?? null;

describe('an applied ASPECTS survives imaging documentation that cannot change the read', () => {
  // The reported case: acute ischemic Encounter, left hemisphere, caudate + insular ribbon + M4 affected and the
  // other seven regions "No" — ASPECTS 7/10 — reviewed and pushed into the Encounter.
  const AFFECTED = { 'aspects-regions': ['C', 'I', 'M4'], 'pc-aspects-regions': ['pons'] };
  const REGIONS = { 'aspects-regions': ASPECTS_REGIONS, 'pc-aspects-regions': PC_ASPECTS_REGIONS };
  const SCORE = { 'aspects-regions': ['aspects', 7], 'pc-aspects-regions': ['pcAspects', 8] };
  const edit = (state, id, key, value) => updateEncounter(state, previous => updateSupplementaryField(previous, id, key, value));
  function applied(id) {
    let state = newEncounter();
    state = updateEncounter(state, previous => ({ ...previous, context: 'acute', note: { ...previous.note, diagnosisCategory: 'ischemic' } }));
    if (id === 'aspects-regions') state = edit(state, id, 'hemisphere', 'left');
    state = edit(state, id, 'regions', Object.fromEntries(REGIONS[id].map(region => [region.key, AFFECTED[id].includes(region.key)])));
    expect(supplementaryResult(state, id), `${id} scores from its regions`).toEqual({ score: SCORE[id][1], max: 10 });
    state = edit(state, id, 'reviewed', true);
    expect(canApplySupplementaryScore(state, id)).toBe(true);
    return updateEncounter(state, previous => applySupplementaryScore(previous, id));
  }
  const documented = (state, note) => updateEncounter(state, previous => ({ ...previous, note: { ...previous.note, ...note } }));

  it.each(['aspects-regions', 'pc-aspects-regions'])('%s reaches the Encounter from the regions alone', id => {
    const [key, score] = SCORE[id];
    expect(applied(id)[key]).toBe(score);
  });

  // Entering any of these is the step that erased the applied score before this fix.
  it.each([
    ['the head CT time', { ctTime: '11:20' }],
    ['the head CT date', { ctDate: '2026-12-26' }],
    ['the CTA date and time', { ctaDate: '2026-12-26', ctaTime: '11:25' }],
    ['the CTA findings', { ctaResults: 'Left M1 occlusion' }]
  ])('keeps the applied score and the attestation when %s is documented', (_label, note) => {
    for (const id of ['aspects-regions', 'pc-aspects-regions']) {
      const state = documented(applied(id), note);
      expect(state[SCORE[id][0]], `${id} after ${JSON.stringify(note)}`).toBe(SCORE[id][1]);
      expect(state.supplementary.applied[id]?.value).toBe(SCORE[id][1]);
      expect(supplementaryReviewed(state, id)).toBe(true);
    }
  });

  it.each(['aspects-regions', 'pc-aspects-regions'])('%s still withdraws when the CT read itself changes', id => {
    const state = documented(applied(id), { ctResults: 'Early ischemic change in a further region' });
    expect(state[SCORE[id][0]]).toBe('');
    expect(state.supplementary.applied[id]).toBeUndefined();
    expect(supplementaryReviewed(state, id)).toBe(false);
  });

  it('still withdraws when a region, the hemisphere, the diagnosis or the context changes', () => {
    const start = applied('aspects-regions');
    const region = edit(start, 'aspects-regions', 'regions', { ...start.supplementary['aspects-regions'].regions, M5: true });
    expect(region.aspects).toBe('');
    expect(supplementaryResult(region, 'aspects-regions')).toEqual({ score: 6, max: 10 });
    expect(edit(start, 'aspects-regions', 'hemisphere', 'right').aspects).toBe('');
    expect(documented(start, { diagnosisCategory: 'tia' }).aspects).toBe('');
    expect(updateEncounter(start, previous => ({ ...previous, context: 'follow-up' })).aspects).toBe('');
  });

  it('leaves the SAH and carotid worksheets keyed on every documented study', () => {
    // Neither reaches an Encounter score, so a withdrawn attestation costs no entered work; narrowing the ASPECTS
    // key must not narrow theirs.
    let state = newEncounter();
    for (const [key, value] of Object.entries({ side: 'left', minimumDiameterMm: '2', distalDiameterMm: '5', patentExtracranialICA: true, nearOcclusion: false }))
      state = edit(state, 'nascet', key, value);
    state = edit(state, 'nascet', 'reviewed', true);
    expect(supplementaryReviewed(state, 'nascet')).toBe(true);
    expect(supplementaryReviewed(documented(state, { ctaDate: '2026-12-26' }), 'nascet')).toBe(false);
    expect(supplementaryReviewed(documented(state, { ctTime: '11:20' }), 'nascet')).toBe(false);
  });
});

describe('a worksheet count the engine reads as a whole number says so', () => {
  const state = () => ({ context: 'acute', note: { diagnosisCategory: 'tia', age: '59', sex: 'M', weight: '80', heightCm: '175' }, gcs: {}, dapt: {}, supplementary: {} });
  const fill = (value, id, values) => Object.entries(values).reduce((next, [key, entry]) => updateSupplementaryField(next, id, key, entry), value);
  // One scoring set per worksheet with number fields, as tests/inputs-2026-11-14.test.jsx holds them.
  const complete = {
    abcd2: { tiaConfirmed: true, initialSystolic: '150', initialDiastolic: '80', clinicalFeatures: 'other', duration: 'under10', diabetes: false },
    phases: { unrupturedSaccular: true, population: 'northAmericaEurope', hypertension: false, sizeMm: '5', earlierSAH: false, site: 'ica' },
    nascet: { side: 'left', minimumDiameterMm: '2', distalDiameterMm: '8', patentExtracranialICA: true, nearOcclusion: false },
    'stop-bang': { sb_snoring: false, sb_tired: false, sb_observed: false, sb_pressure: false, neckCm: '38' },
    'boston-v2': { bostonPresentation: true, lobarLesions: '2', whiteMatterFeature: false, deepHemorrhage: false, otherCause: false },
    'evt-2026': { evtSite: 'proximal', evtTime: 'early', evtNihss: '10', evtMrs: '0-1', evtAspects: '8', evtUnder80: true, evtMassEffect: false },
    'doac-label': { doac: 'apixaban', afConfirmed: true, crcl: '60', creatinine: '1.0', dialysis: false, labelInteraction: false }
  };
  // A fractional entry well inside each field's declared range, so only the whole-number rule can refuse it.
  const FRACTION = { initialSystolic: '150.5', initialDiastolic: '80.5', sizeMm: '5.5', minimumDiameterMm: '2.5', distalDiameterMm: '8.5', neckCm: '38.5', lobarLesions: '1.5', evtNihss: '10.5', evtAspects: '8.5', crcl: '60.5', creatinine: '1.5' };
  const numeric = calculatorDefinitions.flatMap(item => (item.fields || []).filter(field => field.type === 'number').map(field => [item.id, field.key, field]));
  it('covers every number field of every worksheet', () => {
    expect(numeric.map(([id, key]) => `${id}.${key}`).sort()).toEqual(['abcd2.initialDiastolic', 'abcd2.initialSystolic', 'boston-v2.lobarLesions', 'doac-label.crcl', 'doac-label.creatinine',
      'evt-2026.evtAspects', 'evt-2026.evtNihss', 'nascet.distalDiameterMm', 'nascet.minimumDiameterMm', 'phases.sizeMm', 'stop-bang.neckCm']);
    expect(numeric.filter(([, key]) => FRACTION[key] === undefined)).toEqual([]);
    expect(Object.keys(complete).sort()).toEqual([...new Set(numeric.map(([id]) => id))].sort());
  });
  it.each(numeric)('%s %s: a fractional entry is named exactly when the engine refuses it', (id, key, field) => {
    expect(supplementaryResult(fill(state(), id, complete[id]), id), 'the whole worksheet scores').not.toBeNull();
    const scored = supplementaryResult(fill(state(), id, { ...complete[id], [key]: FRACTION[key] }), id);
    expect(flagged(calculatorEntryIssue(field, FRACTION[key])), `${key} ${FRACTION[key]}`).toBe(scored === null);
  });
  it('names the whole-number rule and the range in one message', () => {
    expect(calculatorEntryIssue(definition('boston-v2').fields.find(field => field.key === 'lobarLesions'), '1.5')).toBe('Out of range: enter a whole number from 0 to 999.');
    const evt = definition('evt-2026').fields;
    expect(calculatorEntryIssue(evt.find(field => field.key === 'evtNihss'), '10.5')).toBe('Out of range: enter a whole number from 0 to 42.');
    expect(calculatorEntryIssue(evt.find(field => field.key === 'evtAspects'), '8.5')).toBe('Out of range: enter a whole number from 0 to 10.');
    // A whole entry inside the range is still used, and nothing entered is still nothing entered.
    for (const value of ['0', '10', '42']) expect(calculatorEntryIssue(evt.find(field => field.key === 'evtNihss'), value)).toBe(false);
    expect(calculatorEntryIssue(evt.find(field => field.key === 'evtNihss'), '')).toBeUndefined();
  });
  it('names the field in the result status instead of "check the entered values"', () => {
    const boston = calculatorProgress(fill(state(), 'boston-v2', { ...complete['boston-v2'], lobarLesions: '1.5' }), definition('boston-v2'));
    expect(boston.status).toBe('Strictly lobar hemorrhagic lesions on T2* (ICH + microbleeds + cSS/cSAH foci) out of range');
    expect(boston.blocked).toBeFalsy();
    expect(calculatorProgress(fill(state(), 'evt-2026', { ...complete['evt-2026'], evtAspects: '8.5' }), definition('evt-2026')).status).toBe('ASPECTS (anterior) or pc-ASPECTS (basilar) out of range');
  });
  it('shows the message in the label block, linked and marked invalid', () => {
    const value = { ...state(), note: { ...state().note, diagnosisCategory: 'ich', age: '72' } };
    const html = renderToStaticMarkup(<SupplementaryCalculators state={fill(value, 'boston-v2', { ...complete['boston-v2'], lobarLesions: '1.5' })} update={() => {}} tool="boston-v2" definitions={calculatorDefinitions} />);
    const label = 'Strictly lobar hemorrhagic lesions on T2* (ICH + microbleeds + cSS/cSAH foci)';
    expect(hintFor(html, label)).toBe('Out of range: enter a whole number from 0 to 999.');
    expect(attr(inputTag(html, label), 'aria-invalid')).toBe('true');
    const message = html.match(/<small id="[^"]+" class="field-error">Out of range: enter a whole number from 0 to 999\.<\/small>/)?.[0];
    expect(attr(inputTag(html, label), 'aria-describedby')).toBe(attr(message || '', 'id'));
  });
});

describe('a worksheet number the control could not read names itself', { timeout: 60000 }, () => {
  let browser, script, page;
  const MESSAGE = 'Not recorded: enter a number.';
  beforeAll(async () => {
    const bundled = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'silent', stdin: {
      resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
      import SupplementaryCalculators from './src/components/SupplementaryCalculators.jsx';
      import {Field} from './src/components/Field.jsx';
      import {calculatorDefinitions} from './src/supplementary-calculator-definitions.js';
      import {reconcileSupplementaryAppliedScores} from './src/supplementary-calculators.js';
      const root=createRoot(document.getElementById('root'));
      // The Encounter's own number field beside the worksheet, so the two messages are compared, not assumed.
      const draw=()=>root.render(<><div id="encounter-probe"><Field label="Encounter number" type="number" value={window.encounterValue ?? ''} onChange={value=>{window.encounterValue=value;draw();}} /></div>
        <SupplementaryCalculators definitions={calculatorDefinitions} state={window.model} tool={window.tool} update={update=>{const previous=window.model;window.model=reconcileSupplementaryAppliedScores(previous,typeof update==='function'?update(previous):update);draw();}}/></>);
      window.renderTools=(state,tool)=>{window.model=state;window.tool=tool;window.encounterValue='';flushSync(draw)};
      window.entry=(id,key)=>window.model.supplementary?.[id]?.[key];
    ` } });
    script = bundled.outputFiles[0].text;
    browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
  }, 120000);
  beforeEach(async () => {
    page = await browser.newPage();
    page.setDefaultTimeout(15000);
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: script });
  });
  afterEach(async () => { await page?.close(); });
  afterAll(async () => { await browser?.close(); });

  const open = (id, note) => page.evaluate(([state, tool]) => window.renderTools(state, tool),
    [{ context: 'acute', note: { diagnosisCategory: 'sah', age: '60', ...note }, gcs: {}, dapt: {}, details: {}, supplementary: {} }, id]);

  it.each([
    ['phases', 'sizeMm', 'Maximum aneurysm diameter (mm)', '2e'],
    ['phases', 'sizeMm', 'Maximum aneurysm diameter (mm)', '-'],
    ['abcd2', 'initialSystolic', 'First BP after TIA: systolic (mmHg)', '2e']
  ])('%s %s: "%s" typed as %s records nothing and says so', async (id, key, label, typed) => {
    await open(id, { diagnosisCategory: id === 'abcd2' ? 'tia' : 'sah' });
    const input = page.locator(`#calc-${id} input[aria-label="${label}"]`);
    await input.click();
    await page.keyboard.type(typed);
    await page.keyboard.press('Tab');
    expect(await input.evaluate(node => node.validity.badInput), 'the control could not read the entry').toBe(true);
    expect(await input.inputValue()).toBe('');
    expect(String(await page.evaluate(([a, b]) => window.entry(a, b), [id, key]) ?? ''), 'nothing is recorded').toBe('');
    expect(await input.getAttribute('aria-invalid')).toBe('true');
    const error = page.locator(`#calc-${id} .field-error`);
    expect(await error.count()).toBe(1);
    expect(await error.textContent()).toBe(MESSAGE);
    // Announced on leaving the field, where no value change re-renders the result line.
    expect(await error.getAttribute('role')).toBe('alert');
    expect(await input.getAttribute('aria-describedby')).toBe(await error.getAttribute('id'));
  });

  it('uses the same message and aria-invalid as the Encounter field for the same entry', async () => {
    await open('phases');
    for (const selector of ['#encounter-probe input', '#calc-phases input[aria-label="Maximum aneurysm diameter (mm)"]']) {
      const input = page.locator(selector);
      await input.click();
      await page.keyboard.type('2e');
      await page.keyboard.press('Tab');
      expect(await input.getAttribute('aria-invalid'), selector).toBe('true');
      expect(await page.locator(`${selector.startsWith('#encounter') ? '#encounter-probe' : '#calc-phases'} .field-error`).textContent(), selector).toBe(MESSAGE);
    }
  });

  it('clears the message as soon as a number is entered, and never shadows a stored entry', async () => {
    await open('phases');
    const input = page.locator('#calc-phases input[aria-label="Maximum aneurysm diameter (mm)"]');
    const error = page.locator('#calc-phases .field-error');
    await input.click();
    await page.keyboard.type('2e');
    await page.keyboard.press('Tab');
    expect(await error.count()).toBe(1);
    await input.click();
    await input.fill('');
    await page.keyboard.type('7');
    expect(await error.count()).toBe(0);
    expect(await input.getAttribute('aria-invalid')).toBeNull();
    await page.keyboard.press('Tab');
    expect(await error.count()).toBe(0);
    expect(await page.evaluate(() => window.entry('phases', 'sizeMm'))).toBe('7');
    expect(await page.locator('#calc-phases [role="status"]').first().textContent()).toContain('unanswered');
  });

  it('leaves a readable entry the worksheet cannot use with its own range message', async () => {
    await open('stop-bang', { diagnosisCategory: 'ischemic', sex: 'M', weight: '80', heightCm: '175' });
    const input = page.locator('#calc-stop-bang input[aria-label="Measured neck circumference (cm)"]');
    await input.click();
    await page.keyboard.type('5');
    await page.keyboard.press('Tab');
    const error = page.locator('#calc-stop-bang .field-error');
    expect(await error.textContent()).toBe('Out of range: enter 10 to 100.');
    expect(await error.getAttribute('role')).toBeNull();
  });
});
