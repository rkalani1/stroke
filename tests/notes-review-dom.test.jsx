// Bulk NIHSS zero in the browser: what "Set the rest to 0" fills, and how the result says so.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

let browser, script, page;
beforeAll(async () => {
  const bundled = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
    import React, { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { CalculatorDirectory } from './src/Tools.jsx';
    import { newCalculatorState } from './src/calculator-state.js';
    import { calculatorDefinitions } from './src/supplementary-calculator-definitions.js';
    function Harness() {
      const [state, update] = useState(newCalculatorState);
      return <CalculatorDirectory state={state} update={update} onReset={() => {}} tool="nihss" definitions={calculatorDefinitions} />;
    }
    createRoot(document.getElementById('root')).render(<Harness />);
  ` } });
  script = bundled.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 60000);
afterAll(async () => { await browser?.close(); });

beforeEach(async () => {
  page = await browser.newPage(); page.setDefaultTimeout(8000);
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: script });
});
afterEach(async () => { await page?.close(); });

let asked;
const item = name => page.getByRole('radiogroup', { name, exact: true });
const result = () => page.locator('#calc-nihss .calc-result').innerText();
const fill = () => page.getByRole('button', { name: 'Set the rest to 0', exact: true });

describe('bulk NIHSS zero in the browser', { timeout: 30000 }, () => {
  beforeEach(async () => {
    await item('5a. Motor Arm-Left').getByRole('radio', { name: /Some effort against gravity/ }).check();
    page.once('dialog', dialog => { asked = dialog.message(); dialog.accept(); });
    await fill().click();
  });
  it('fills only unanswered items, says how many, and drops one scored by its key', async () => {
    expect(asked).toBe('Set 14 unanswered items to 0? Only do this after examining each one.');
    // 2 + 14 × 0 = 2.
    await expect.poll(result).toContain('2/42');
    expect(await result()).toContain('14 items set to 0 together, not scored individually');
    // Complete exam: nothing is left to fill.
    expect(await fill().count()).toBe(0);
    await item('1b. LOC Questions').getByRole('radio').first().focus();
    await page.keyboard.press('0');
    await expect.poll(result).toContain('13 items set to 0 together');
  });
  it('a tap on the already-checked 0 confirms that item individually', async () => {
    await item('1a. Level of Consciousness').getByRole('radio').first().click();
    await expect.poll(result).toContain('13 items set to 0 together');
  });
});
