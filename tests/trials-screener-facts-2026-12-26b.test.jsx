// The study-specific facts panel must agree with the engine that reads them. ASPIRE's
// "Non-valvular AF or atrial flutter" is established by the key fact "Atrial fibrillation
// documented" (buildScreenerParams), so the panel may not report it as unanswered while the
// result already lists it as met. Reproduced on the ICH screen at 2026-12-26.
import { beforeAll, afterAll, afterEach, describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { RENDER_ARGS } from './shipped-fonts.mjs';

let browser, page, script, css;
beforeAll(async () => {
  css = await readFile(new URL('../tailwind.css', import.meta.url), 'utf8');
  const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: {
    resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React, { useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import Trials from './src/Trials.jsx';
      function Harness() {
        const [sub, setSub] = useState('screener');
        return <Trials sub={sub} onNavigate={setSub} active encounter={null} now={Date.now()} />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    `
  } });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ args: RENDER_ARGS });
});
const open = async () => {
  page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2026-12-26T12:00:00') });
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: script });
  await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
};
afterEach(async () => { await page?.close(); });
afterAll(async () => { await browser?.close(); });

// The review case: ICH 720 h (30 days) from LKW, age 70, pre-stroke mRS 1, lobar.
const ichCase = async () => {
  await page.getByRole('button', { name: /Hemorrhage \(ICH\)/ }).click();
  await page.getByLabel('Exact hours from LKW').fill('720');
  await page.getByLabel('Age (y)', { exact: true }).fill('70');
  await page.getByLabel('Pre-stroke mRS').selectOption('1');
  await page.getByLabel('ICH location').selectOption('lobar');
};
const studyFacts = () => page.locator('#trials-screener-panel details').filter({ has: page.locator('summary', { hasText: 'Study-specific facts' }) });
const aspireMet = async () => {
  const card = page.locator('article[data-trial="ASPIRE"]').first();
  await card.waitFor();
  await card.locator('details summary').first().click();
  return card.innerText();
};

describe('study-specific facts the engine reads from the key facts', () => {
  it('counts and shows ASPIRE\'s non-valvular AF as answered once atrial fibrillation is documented', async () => {
    await open();
    await ichCase();
    const panel = studyFacts();
    expect(await panel.locator('summary').innerText()).toContain('(0 of 6 answered)');
    await page.getByLabel('Atrial fibrillation documented').selectOption('true');
    // The engine now reads the fact as met, so the panel says so too.
    expect(await aspireMet()).toContain('Atrial fibrillation or flutter history recorded');
    expect(await panel.locator('summary').innerText()).toContain('(1 of 6 answered)');
    await panel.locator('summary').click();
    const fact = panel.getByLabel('Non-valvular AF or atrial flutter');
    expect(await fact.inputValue()).toBe('true');
    expect(await fact.locator('option:checked').innerText()).toBe('Yes');
    // And it says where that answer came from, so "Unknown" here does not read as a lost answer.
    expect(await panel.innerText()).toContain('Answered by the key facts above.');
  });

  it('lets an answer on the panel override the key fact in both directions', async () => {
    await open();
    await ichCase();
    await page.getByLabel('Atrial fibrillation documented').selectOption('true');
    const panel = studyFacts();
    await panel.locator('summary').click();
    await panel.getByLabel('Non-valvular AF or atrial flutter').selectOption('false');
    expect(await panel.locator('summary').innerText()).toContain('(1 of 6 answered)');
    const notMet = page.locator('#trials-screener-panel details').filter({ has: page.locator('summary', { hasText: /^Does not meet documented criteria/ }) });
    await notMet.locator('summary').click();
    expect(await notMet.innerText()).toMatch(/ASPIRE/);
    // No hint while the answer is the panel's own.
    expect(await panel.innerText()).not.toContain('Answered by the key facts above.');
  });

  it('still counts a fact the engine reads under another name (upper-limb motor deficit)', async () => {
    await open();
    await ichCase();
    const panel = studyFacts();
    await panel.locator('summary').click();
    await panel.getByLabel('Upper-limb motor deficit').selectOption('true');
    expect(await panel.locator('summary').innerText()).toContain('(1 of 6 answered)');
    expect(await panel.getByLabel('Upper-limb motor deficit').inputValue()).toBe('true');
    expect(await panel.innerText()).not.toContain('Answered by the key facts above.');
  });
});
