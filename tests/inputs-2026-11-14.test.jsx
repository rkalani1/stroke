// Number-entry review 2026-11-14 (audit a11y-02, logic-01, ux-09, a11y-06), synthetic data only.
// An out-of-range entry is named beside its field exactly when the worksheet does not use it: the expected
// answers come from the scoring functions and the dose arithmetic, never from the hint code. Then the hints,
// aria-invalid and the live regions in Chromium.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { weightInKg, weightLimit } from '../src/calculator-inputs.js';
import { formatElapsed } from '../src/clinical/elapsed.js';
import { calculatorEntryIssue, calculatorProgress, supplementaryResult } from '../src/calculator-utilities.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { updateSupplementaryField } from '../src/supplementary-calculators.js';
import { calculateTNKDoseReviewed } from '../src/calculators.js';

const definition = id => calculatorDefinitions.find(item => item.id === id);
const sheet = (id, note, answers, rest) => renderToStaticMarkup(<SupplementaryCalculators state={{ note, supplementary: { [id]: answers }, ...rest }} update={() => {}} tool={id} definitions={[definition(id)]} />);
const flagged = value => typeof value === 'string';
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const inputTag = (html, label) => html.match(new RegExp(`<input[^>]*aria-label="${escape(label)}"[^>]*>`))?.[0] || '';
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
// The hint a field's aria-describedby points to, or null.
// A worksheet's own range message carries no role; the refusal of an unreadable entry is an alert
// (tests/calculator-entries-2026-12-26b.test.jsx).
const hintFor = (html, label) => { const id = attr(inputTag(html, label), 'aria-describedby'); return id ? html.match(new RegExp(`<small id="${escape(id)}" class="field-error">([^<]*)</small>`))?.[1] ?? null : null; };

describe('the shared fields name the entry the worksheets do not use', () => {
  const dose = (weight, rest) => sheet('tnk', { weight }, { lytic: 'tnk' }, rest);
  it('shows the range under the age, linked and marked invalid, and nothing for a used or empty entry', () => {
    const age = value => sheet('abcd2', { age: value }, {});
    expect(hintFor(age('250'), 'Age (years)')).toBe('Out of range: enter 0–120.');
    expect(attr(inputTag(age('250'), 'Age (years)'), 'aria-invalid')).toBe('true');
    for (const value of ['10', '']) {
      expect(age(value)).not.toContain('field-error');
      expect(attr(inputTag(age(value), 'Age (years)'), 'aria-invalid'), value).toBeUndefined();
    }
  });
  it('names an out-of-range weight in its unit and in the dose result', () => {
    const kg = dose('900');
    expect(hintFor(kg, 'Weight (kg)')).toMatch(/^Out of range: enter .*350\.$/);
    expect(attr(inputTag(kg, 'Weight (kg)'), 'aria-invalid')).toBe('true');
    expect(kg).toContain('Weight (kg) out of range');
    expect(dose('0')).toContain('Weight (kg) out of range');
    const lb = dose(weightInKg('2000', 'lb'), { weightUnit: 'lb' });
    expect(hintFor(lb, 'Weight (lb)')).toMatch(/^Out of range: enter .*771\.61\.$/);
    expect(lb).toContain('Weight (lb) out of range');
    expect(dose('')).toContain('1 item unanswered');
    expect(dose('350')).not.toContain('field-error');
    expect(dose('350')).toContain('>25 mg<');
  });
  it('names a weight of zero beside its field too', () => {
    expect(hintFor(dose('0'), 'Weight (kg)')).toBe('Out of range: enter above 0, up to 350.');
  });
  it('caps the pound field at the largest 0.01 lb entry the 350 kg dose limit accepts (logic-01)', () => {
    expect(weightLimit('lb')).toBe(771.61);
    expect(calculateTNKDoseReviewed(weightInKg('771.61', 'lb'), 'guideline')).not.toBeNull();
    expect(calculateTNKDoseReviewed(weightInKg('771.62', 'lb'), 'guideline')).toBeNull();
    expect(attr(inputTag(dose('80', { weightUnit: 'lb' }), 'Weight (lb)'), 'max')).toBe('771.61');
    expect(attr(inputTag(dose('80'), 'Weight (kg)'), 'max')).toBe('350');
  });
  it('does not mark a stored 350 kg invalid because it displays as 771.62 lb (logic-01)', () => {
    const html = dose('350', { weightUnit: 'lb' });
    expect(html).toContain('>25 mg<');
    expect(attr(inputTag(html, 'Weight (lb)'), 'value')).toBe('771.62');
    expect(attr(inputTag(html, 'Weight (lb)'), 'aria-invalid')).toBeUndefined();
  });
});

describe('worksheet number fields name the entry the score does not use', () => {
  const S = () => ({ note: { age: '59', sex: 'M', weight: '80', heightCm: '175' }, supplementary: {} });
  const fill = (state, id, values) => Object.entries(values).reduce((next, [key, value]) => updateSupplementaryField(next, id, key, value), state);
  const complete = {
    abcd2: { tiaConfirmed: true, initialSystolic: '400', initialDiastolic: '1', clinicalFeatures: 'other', duration: 'under10', diabetes: false },
    phases: { unrupturedSaccular: true, population: 'northAmericaEurope', hypertension: false, sizeMm: '5', earlierSAH: false, site: 'ica' },
    nascet: { side: 'left', minimumDiameterMm: '0.1', distalDiameterMm: '8', patentExtracranialICA: true, nearOcclusion: false },
    'stop-bang': { sb_snoring: false, sb_tired: false, sb_observed: false, sb_pressure: false, neckCm: '38' },
    // 7.14.0 worksheets.
    'boston-v2': { bostonPresentation: true, lobarLesions: '2', whiteMatterFeature: false, deepHemorrhage: false, otherCause: false },
    'evt-2026': { evtSite: 'proximal', evtTime: 'early', evtNihss: '10', evtMrs: '0-1', evtAspects: '8', evtUnder80: true, evtMassEffect: false },
    'doac-label': { doac: 'apixaban', afConfirmed: true, crcl: '60', creatinine: '1.0', dialysis: false, labelInteraction: false },
    // 8.0.0: the calculators from the retired Encounter.
    'ich-volume': { a: '4', b: '3', thicknessMm: '5', numSlices: '6' },
    'ich-score': { gcsTotal: '15', volumeMl: '10', ivh: false, infratentorial: false },
    crcl: { creatinine: '1.2' },
    dawn: { nihss: '12', hours: '10', coreMl: '20' },
    defuse3: { nihss: '12', hours: '10', coreMl: '20', hypoperfusedMl: '60', perfusionModality: 'ct', aspects: '8' },
    'large-core': { vessel: 'M1', nihss: '12', hours: '5', premorbidMRS: '0', aspects: '4', coreMl: '60' },
    dapt: { strokeType: 'ischemic', nihss: '2', hours: '6', hemorrhageExcluded: true, noncardioembolicConfirmed: true, reperfusionExcluded: true, anticoagulation: 'none', antiplateletContraindicationsReviewed: true, ichRisk: 'reviewed', atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false },
    wfns: { sahConfirmed: true, gcsTotal: '14', motorDeficit: false }
  };
  // ABCD² takes the place of the NIHSS for a TIA.
  const answers = (id, key) => id === 'dapt' && key === 'abcd2' ? { ...complete.dapt, strokeType: 'tia', abcd2: '5' } : complete[id];
  // The edges of each range, and a fraction, which only a whole-number field refuses.
  const probes = { initialSystolic: ['0', '0.5', '2', '150.5', '400', '401', '4001'], initialDiastolic: ['0', '1', '80.5', '300', '301'], sizeMm: ['-5', '0', '0.1', '5.5', '200', '200.1'], minimumDiameterMm: ['-5', '0', '0.1', '2.5', '8'], distalDiameterMm: ['-5', '0', '8', '8.5'], neckCm: ['9', '10', '38.5', '100', '100.5', '1001'], lobarLesions: ['-1', '0', '1.5', '999', '1000'], evtNihss: ['-1', '0', '10.5', '42', '43'], evtAspects: ['-1', '0', '8.5', '10', '11'], crcl: ['-1', '0', '60.5', '400', '401'], creatinine: ['0', '0.1', '1.5', '30', '30.5'],
    a: ['-1', '0', '0.1', '4'], b: ['-1', '0', '0.1', '4'], thicknessMm: ['-1', '0', '0.1', '4'], numSlices: ['0', '1', '2.5', '3'], gcsTotal: ['2', '3', '14.5', '15', '16'], volumeMl: ['-1', '0', '0.1', '500', '500.1'], nihss: ['-1', '0', '10.5', '42', '43'], hours: ['-1', '0', '7.5', '200'], coreMl: ['-1', '0', '10.5', '1000', '1001'], hypoperfusedMl: ['-1', '20', '60.5', '1000', '1001'], aspects: ['-1', '0', '4.5', '10', '11'], abcd2: ['-1', '0', '2.5', '7', '8'] };
  const numeric = calculatorDefinitions.flatMap(definition => (definition.fields || []).filter(field => field.type === 'number').map(field => [definition.id, field.key, field]));
  it('covers every number field of every worksheet', () => {
    expect([...new Set(numeric.map(([id]) => id))].sort()).toEqual(Object.keys(complete).sort());
    expect([...new Set(numeric.map(([, key]) => key))].sort()).toEqual(Object.keys(probes).sort());
  });
  it.each(numeric)('%s %s', (id, key, field) => {
    expect(supplementaryResult(fill(S(), id, answers(id, key)), id), 'the complete worksheet scores').not.toBeNull();
    for (const value of probes[key]) {
      const result = supplementaryResult(fill(S(), id, { ...answers(id, key), [key]: value }), id);
      // Above 30 mg/dL the clearance worksheet gives no estimate either, only a prompt to check the unit.
      const unused = result === null || id === 'crcl' && value === '30.5' && result.score === undefined;
      expect(flagged(calculatorEntryIssue(field, value)), `${key} ${value}`).toBe(unused);
    }
  });
  it('names the field in the result status instead of counting it as answered', () => {
    expect(calculatorProgress(fill(S(), 'abcd2', { initialSystolic: '4001' }), definition('abcd2')).status).toBe('First BP after TIA: systolic (mmHg) out of range · 5 items unanswered');
    expect(calculatorProgress(fill(S(), 'abcd2', { ...complete.abcd2, initialSystolic: '4001' }), definition('abcd2')).status).toBe('First BP after TIA: systolic (mmHg) out of range');
    expect(calculatorProgress(fill(S(), 'stop-bang', { ...complete['stop-bang'], neckCm: '1001' }), definition('stop-bang')).status).toBe('Measured neck circumference (cm) out of range');
    expect(calculatorProgress(fill(S(), 'nascet', { ...complete.nascet, minimumDiameterMm: '-5' }), definition('nascet')).status).toBe('Minimum residual lumen diameter (mm) out of range');
    expect(calculatorProgress(fill(S(), 'abcd2', { ...complete.abcd2, initialSystolic: '139', initialDiastolic: '150' }), definition('abcd2')).status).toBe('Not scored: the first systolic BP must exceed the diastolic.');
    expect(calculatorProgress({ ...fill(S(), 'stop-bang', complete['stop-bang']), note: { ...S().note, weight: '900' } }, definition('stop-bang')).status).toBe('Weight (kg) out of range');
    expect(calculatorProgress({ ...fill(S(), 'stop-bang', complete['stop-bang']), note: { ...S().note, heightCm: '40' } }, definition('stop-bang')).status).toBe('Height (cm) out of range');
  });
  it('shows the hint in the label block, linked and marked invalid', () => {
    const html = renderToStaticMarkup(<SupplementaryCalculators state={fill(S(), 'abcd2', { initialSystolic: '4001', initialDiastolic: '90' })} update={() => {}} tool="abcd2" definitions={calculatorDefinitions} />);
    expect(hintFor(html, 'First BP after TIA: systolic (mmHg)')).toBe('Out of range: enter 1–400.');
    expect(attr(inputTag(html, 'First BP after TIA: systolic (mmHg)'), 'aria-invalid')).toBe('true');
    expect(html).toMatch(/<span>First BP after TIA: systolic \(mmHg\)<small id="[^"]+" class="field-error">/);
    expect(attr(inputTag(html, 'First BP after TIA: diastolic (mmHg)'), 'aria-invalid')).toBeUndefined();
    expect(hintFor(html, 'First BP after TIA: diastolic (mmHg)')).toBeNull();
  });
});

describe('one elapsed-time format (ux-09)', () => {
  it('formats whole minutes, then hours with two-digit minutes, then days', () => {
    expect([0, 0.9, 30, 59.99, 60, 95, 125, 2879, 2880, 3024, -5].map(formatElapsed)).toEqual(['0 min', '0 min', '30 min', '59 min', '1 h 00 min', '1 h 35 min', '2 h 05 min', '47 h 59 min', '2.0 d', '2.1 d', '0 min']);
  });
});

// ── In Chromium: the app shell built from source ──
const root = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'http://stroke.test/';
let browser, files, context, page, css, reference;
beforeAll(async () => {
  // The committed tailwind.css is regenerated at integration; the current shell sources (plain CSS) follow it.
  css = ['tailwind.css', 'src/design/tokens.css', 'src/design/shell.css'].map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  reference = fs.readFileSync(path.join(root, 'data/clinical-reference.json'), 'utf8');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.inputs-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.inputs-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch();
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });
async function open(hash) {
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale: 'en-US', viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: reference });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.clock.setFixedTime(new Date('2026-10-21T10:00:00-07:00'));
  await page.goto(`${ORIGIN}${hash}`);
}
// What a screen reader gets: the accessibility tree's invalid state and description for one element.
async function accessible(selector) {
  const cdp = await context.newCDPSession(page);
  const { root: doc } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector });
  const [node] = (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes;
  return { invalid: node.properties?.find(property => property.name === 'invalid')?.value?.value === 'true', description: node.description?.value || '' };
}

describe('number entries in the running worksheets', { timeout: 60000 }, () => {
  it('names an out-of-range entry as it is typed and clears it when corrected', async () => {
    await open('#/tools/dapt');
    const age = '#calc-dapt input[aria-label="Age (years)"]';
    await page.locator(age).fill('250');
    expect(await accessible(age)).toEqual({ invalid: true, description: 'Out of range: enter 0–120.' });
    expect(await page.locator('#calc-dapt .field-error').innerText()).toBe('Out of range: enter 0–120.');
    await page.locator(age).fill('25');
    expect(await accessible(age)).toEqual({ invalid: false, description: '' });
    expect(await page.locator('#calc-dapt .field-error').count()).toBe(0);
  });
  it('checks pounds against the 350 kg limit and refuses the dose', async () => {
    await open('#/tools/tnk');
    const card = page.locator('#calc-tnk'), weight = card.getByLabel('Weight (lb)', { exact: true }), error = card.locator('.field-error');
    await card.getByLabel('Drug and dosing').selectOption('tnk');
    await card.locator('.unit-toggle label', { hasText: 'lb' }).click();
    await weight.fill('771.62');
    expect(await error.innerText()).toMatch(/^Out of range: enter .*771\.61\.$/);
    expect(await accessible('#calc-tnk input[aria-label="Weight (lb)"]')).toMatchObject({ invalid: true, description: await error.innerText() });
    expect(await card.locator('.calc-result').innerText()).toContain('Weight (lb) out of range');
    await weight.fill('771.61');
    expect(await error.count()).toBe(0);
    expect(await card.locator('.calc-result').innerText()).toContain('25 mg');
  });
  it('keeps each caution\'s status region mounted, so only its text changes (a11y-06)', async () => {
    const mark = () => page.evaluate(() => document.querySelectorAll('[role="status"]').forEach(node => node.setAttribute('data-mounted-before', '')));
    const regionExisted = text => page.locator('.calc-card').getByText(text).first().evaluate(node => node.closest('[role="status"]')?.hasAttribute('data-mounted-before') ?? false);
    await open('#/tools/tnk');
    const card = id => page.locator(`#calc-${id}`);
    await card('tnk').getByLabel('Drug and dosing').selectOption('tnk');
    await mark();
    await card('tnk').getByLabel('Weight (kg)', { exact: true }).fill('8');
    expect(await regionExisted('Weight below 30 kg'), 'dose').toBe(true);
    await page.evaluate(() => { location.hash = '#/tools/ich-volume'; });
    await card('ich-volume').waitFor();
    await mark();
    for (const [label, value] of [['A: largest diameter (cm)', '4'], ['B: perpendicular diameter (cm)', '3'], ['Slice thickness (mm)', '1'], ['Number of slices with hematoma', '2']]) await card('ich-volume').getByLabel(label).fill(value);
    expect(await regionExisted('Confirm slice thickness is entered in millimeters'), 'ABC/2 thickness').toBe(true);
    // The caution texts are not live regions of their own (no nested status regions).
    expect(await page.locator('[role="status"] [role="status"]').count()).toBe(0);
  });
  it('names an out-of-range worksheet entry and states it in the result', async () => {
    await open('#/tools/abcd2');
    const systolic = page.getByLabel('First BP after TIA: systolic (mmHg)', { exact: true });
    await systolic.fill('4001');
    expect(await accessible('#calc-abcd2 input[aria-label="First BP after TIA: systolic (mmHg)"]')).toEqual({ invalid: true, description: 'Out of range: enter 1–400.' });
    // The shared age is one of the six.
    expect(await page.locator('#calc-abcd2 .calc-result').innerText()).toContain('First BP after TIA: systolic (mmHg) out of range · 6 items unanswered');
    await systolic.fill('140');
    expect(await accessible('#calc-abcd2 input[aria-label="First BP after TIA: systolic (mmHg)"]')).toEqual({ invalid: false, description: '' });
  });
});
