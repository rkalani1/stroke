// Worksheet entry review 2026-12-26b (CALC-02, CALC-03), synthetic data only.
//
// CALC-02: a number the engine refuses is named beside its field (tests/inputs-2026-11-14.test.jsx holds every number
// field to its engine; the wording of the whole-number rule is here).
// CALC-03: a number the control could not read at all records nothing, so the field says so, in the words the FTE
// calculator's fields use. Checked in Chromium, which is the only place input.validity.badInput exists.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorEntryIssue, calculatorProgress } from '../src/calculator-utilities.js';

const definition = id => calculatorDefinitions.find(item => item.id === id);
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const inputTag = (html, label) => html.match(new RegExp(`<input[^>]*aria-label="${escape(label)}"[^>]*>`))?.[0] || '';
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const hintFor = (html, label) => html.match(new RegExp(`<span>[^<]*${escape(label)}<small id="[^"]+"[^>]*>([^<]*)</small>`))?.[1] ?? null;

describe('a worksheet count the engine reads as a whole number says so', () => {
  const sheet = (id, answers) => ({ note: { age: '72' }, supplementary: { [id]: answers } });
  const boston = { bostonPresentation: true, lobarLesions: '1.5', whiteMatterFeature: false, deepHemorrhage: false, otherCause: false };
  const evt = { evtSite: 'proximal', evtTime: 'early', evtNihss: '10', evtMrs: '0-1', evtAspects: '8.5', evtUnder80: true, evtMassEffect: false };
  it('names the whole-number rule and the range in one message', () => {
    expect(calculatorEntryIssue(definition('boston-v2').fields.find(field => field.key === 'lobarLesions'), '1.5')).toBe('Out of range: enter a whole number 0–999.');
    const fields = definition('evt-2026').fields;
    expect(calculatorEntryIssue(fields.find(field => field.key === 'evtNihss'), '10.5')).toBe('Out of range: enter a whole number 0–42.');
    expect(calculatorEntryIssue(fields.find(field => field.key === 'evtAspects'), '8.5')).toBe('Out of range: enter a whole number 0–10.');
    // A whole entry inside the range is still used, and nothing entered is still nothing entered.
    for (const value of ['0', '10', '42']) expect(calculatorEntryIssue(fields.find(field => field.key === 'evtNihss'), value)).toBe(false);
    expect(calculatorEntryIssue(fields.find(field => field.key === 'evtNihss'), '')).toBeUndefined();
  });
  it('names the field in the result status instead of "check the entered values"', () => {
    const progress = calculatorProgress(sheet('boston-v2', boston), definition('boston-v2'));
    expect(progress.status).toBe('Strictly lobar hemorrhagic lesions on T2* (ICH + microbleeds + cSS/cSAH foci) out of range');
    expect(progress.blocked).toBeFalsy();
    expect(calculatorProgress(sheet('evt-2026', evt), definition('evt-2026')).status).toBe('ASPECTS (anterior) or pc-ASPECTS (basilar) out of range');
  });
  it('shows the message in the label block, linked and marked invalid', () => {
    const html = renderToStaticMarkup(<SupplementaryCalculators state={sheet('boston-v2', boston)} update={() => {}} tool="boston-v2" definitions={calculatorDefinitions} />);
    const label = 'Strictly lobar hemorrhagic lesions on T2* (ICH + microbleeds + cSS/cSAH foci)';
    expect(hintFor(html, label)).toBe('Out of range: enter a whole number 0–999.');
    expect(attr(inputTag(html, label), 'aria-invalid')).toBe('true');
    const message = html.match(/<small id="[^"]+" class="field-error">Out of range: enter a whole number 0–999\.<\/small>/)?.[0];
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
      const root=createRoot(document.getElementById('root'));
      // The FTE calculator's number field beside the worksheet, so the two messages are compared, not assumed.
      const draw=()=>root.render(<><div id="field-probe"><Field label="Plain number" type="number" value={window.fieldValue ?? ''} onChange={value=>{window.fieldValue=value;draw();}} /></div>
        <SupplementaryCalculators definitions={calculatorDefinitions} state={window.model} tool={window.tool} update={update=>{window.model=update(window.model);draw();}}/></>);
      window.renderTools=(state,tool)=>{window.model=state;window.tool=tool;window.fieldValue='';flushSync(draw)};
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

  const open = (id, note) => page.evaluate(([state, tool]) => window.renderTools(state, tool), [{ note: { age: '60', ...note }, supplementary: {} }, id]);

  it.each([
    ['phases', 'sizeMm', 'Maximum aneurysm diameter (mm)', '2e'],
    ['phases', 'sizeMm', 'Maximum aneurysm diameter (mm)', '-'],
    ['abcd2', 'initialSystolic', 'First BP after TIA: systolic (mmHg)', '2e']
  ])('%s %s: "%s" typed as %s records nothing and says so', async (id, key, label, typed) => {
    await open(id);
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

  it('uses the same message and aria-invalid as the plain field for the same entry', async () => {
    await open('phases');
    for (const selector of ['#field-probe input', '#calc-phases input[aria-label="Maximum aneurysm diameter (mm)"]']) {
      const input = page.locator(selector);
      await input.click();
      await page.keyboard.type('2e');
      await page.keyboard.press('Tab');
      expect(await input.getAttribute('aria-invalid'), selector).toBe('true');
      expect(await page.locator(`${selector.startsWith('#field') ? '#field-probe' : '#calc-phases'} .field-error`).textContent(), selector).toBe(MESSAGE);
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
    await open('stop-bang', { sex: 'M', weight: '80', heightCm: '175' });
    const input = page.locator('#calc-stop-bang input[aria-label="Measured neck circumference (cm)"]');
    await input.click();
    await page.keyboard.type('5');
    await page.keyboard.press('Tab');
    const error = page.locator('#calc-stop-bang .field-error');
    expect(await error.textContent()).toBe('Out of range: enter 10–100.');
    expect(await error.getAttribute('role')).toBeNull();
  });
});
