// DOM checks for the 2026-10-17 Trials review: the three visible screening states and the Database ICH filter.
import { beforeAll, afterAll, afterEach, describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';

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
        return <Trials sub={sub} onNavigate={setSub} active />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    `
  } });
  script = result.outputFiles[0].text;
  browser = await chromium.launch();
});
const open = async () => {
  page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2026-10-17T12:00:00') });
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: script });
  await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
};
afterEach(async () => { await page?.close(); });
afterAll(async () => { await browser?.close(); });

describe('Trials review 2026-10-17', () => {

  it('separates potential matches from studies with insufficient information', async () => {
    await open();
    await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click();
    const match = page.getByRole('region', { name: 'Potential match', exact: true });
    const insufficient = page.getByRole('region', { name: 'Insufficient information', exact: true });
    expect(await match.locator('article').count()).toBe(0);
    expect(await match.innerText()).toContain('No study has every modeled criterion met.');
    // TELE-REHAB-2 is not yet open locally (2026-12-11), so it is listed under Later.
    expect(await insufficient.locator('article').count()).toBe(4);
    expect(await insufficient.locator('article[data-trial="MINUTE"]').innerText()).toMatch(/\d+ modeled facts unknown/);
    expect(await page.getByRole('heading', { name: /possible candidates/i }).count()).toBe(1);
    // Answer every modeled MINUTE fact (FASTEST-2 carried this check until 2026-11-01).
    await page.getByLabel('Exact hours from LKW').fill('1');
    await page.getByLabel('Age (y)').fill('70');
    await page.locator('summary', { hasText: 'Study-specific facts' }).click();
    await page.getByLabel('NIHSS at presentation', { exact: true }).fill('10');
    await page.getByLabel('GCS at presentation', { exact: true }).fill('14');
    await page.getByLabel('Pre-stroke mRS').selectOption('0');
    await page.getByLabel('Volume (mL)').fill('20');
    await page.getByLabel('ICH location').selectOption('bg');
    await page.locator('summary', { hasText: 'Optional exclusion review' }).click();
    const exclusions = ['Suspected secondary cause for ICH (vascular malformation incl. cavernous malformation or AVM, aneurysm, neoplasm, hemorrhagic transformation of an infarct, venous infarct)', 'Midbrain extension or infratentorial/thalamic location', 'DOAC or LMWH at ICH onset', 'Pregnancy'];
    for (const label of exclusions.slice(0, -1)) await page.getByLabel(label, { exact: true }).selectOption('false');
    // One modeled exclusion still unknown keeps it out of the potential matches.
    expect(await match.locator('article').count()).toBe(0);
    expect(await insufficient.locator('article[data-trial="MINUTE"]').innerText()).toContain('1 modeled fact unknown');
    await page.getByLabel(exclusions.at(-1), { exact: true }).selectOption('false');
    expect(await match.locator('article').allInnerTexts()).toEqual([expect.stringContaining('MINUTE')]);
    expect(await match.locator('article[data-trial="MINUTE"]').innerText()).toContain('Recruiting (registry)');
    expect(await page.getByRole('status').filter({ hasText: 'potential match' }).innerText()).toMatch(/^1 potential match · \d+ insufficient information · \d+ later · \d+ not met$/);
  }, 30000);

  it('lists the ICH studies under the Database ICH filter (CAPPRICORN-1 removed 2026-12-10; DISCOVERY not enrolling locally 2026-12-11)', async () => {
    await open();
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    await page.getByRole('combobox', { name: 'Classification', exact: true }).selectOption({ label: 'Hemorrhage (ICH)' });
    expect(await page.locator('#trials-database-panel article').evaluateAll(cards => cards.map(c => c.dataset.trial))).toEqual(['MINUTE', 'SATURN', 'SCOUTS-3', 'DISCOVERY', 'ASPIRE', 'TELE-REHAB-2']);
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('closed');
    expect(await page.locator('#trials-database-panel article').evaluateAll(cards => cards.map(c => c.dataset.trial))).toEqual(['DISCOVERY']);
  }, 30000);
});
