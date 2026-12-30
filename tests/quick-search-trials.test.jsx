// Global search reaches the Trials database profiles (TO-8 / SPS-05). Renders the real
// QuickSearch with no `trials` prop, exactly as src/app.jsx does, in Chromium. The reference download is
// unavailable here (about:blank cannot resolve ./data/...), so the test also shows that
// study records do not depend on the Evidence download.
import { beforeAll, afterAll, beforeEach, afterEach, describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { readClinicalReference } from '../scripts/reference-data.mjs';

const BUILD_SIGNATURE = "export function buildSearchIndex(reference) {";
let browser, page, script;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser',
    // Count index builds without touching the shipped module.
    plugins: [{ name: 'count-index-builds', setup(builder) {
      builder.onLoad({ filter: /quick-search-index\.js$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8');
        if (!source.includes(BUILD_SIGNATURE)) throw new Error('buildSearchIndex signature changed; update the counter');
        return { contents: source.replace(BUILD_SIGNATURE, `${BUILD_SIGNATURE} globalThis.__qsBuilds = (globalThis.__qsBuilds || 0) + 1;`), loader: 'js' };
      });
    } }],
    stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React, { useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import QuickSearch from './src/components/QuickSearch.jsx';
      function Harness() {
        const [open, setOpen] = useState(true), [, setTick] = useState(0);
        window.rerender = () => setTick(value => value + 1);
        return <QuickSearch open={open} onClose={() => setOpen(false)} version="test" />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    ` } });
  script = result.outputFiles[0].text;
  browser = await chromium.launch();
});
beforeEach(async () => {
  page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: script });
  await page.locator('dialog.quick-search[open] input').waitFor();
});
afterEach(async () => { await page?.close(); });
afterAll(async () => { await browser?.close(); });

const options = () => page.locator('#quick-search-results [role="option"]').evaluateAll(nodes => nodes.map(node => ({
  group: node.closest('[role="group"]').querySelector('.quick-search__group').textContent,
  title: node.querySelector('.quick-search__title').textContent,
  meta: node.querySelector('.quick-search__meta')?.textContent || '',
  href: node.getAttribute('href')
})));

describe('global search reaches study profiles', () => {
  it('finds CLARITY by NCT number with its registry status first', async () => {
    await page.fill('dialog.quick-search input', 'NCT07174414');
    expect(await options()).toEqual([{ group: 'Trials', title: 'CLARITY', meta: 'Recruiting (registry) · Cilostazol for Prevention of Recurrent Stroke Trial', href: '#/trials/database?q=CLARITY' }]);
  });
  // Registry statuses read on ClinicalTrials.gov 2026-12-10: NCT07174414 RECRUITING (NOT_YET_RECRUITING on 2026-10-17),
  // NCT06682429 RECRUITING; NCT03936361 (SATURN) RECRUITING
  // at its recorded 2026-10-31 check. SATURN replaced SISTER here when SISTER left the catalog (2026-11-01).
  it('finds SATURN by acronym as a recruiting study', async () => {
    await page.fill('dialog.quick-search input', 'SATURN');
    expect((await options())[0]).toEqual({ group: 'Trials', title: 'SATURN', meta: 'Recruiting (registry) · Statins Use in Intracerebral Hemorrhage Patients', href: '#/trials/database?q=SATURN' });
  });
  it('no longer offers the removed SISTER and FASTEST Part 2 profiles', async () => {
    for (const query of ['SISTER', 'NCT05948566', 'FASTEST-2', 'FASTEST Part 2', 'NCT07227246']) {
      await page.fill('dialog.quick-search input', query);
      expect((await options()).filter(option => option.group === 'Trials'), query).toEqual([]);
    }
  });
  it('finds TELE-REHAB-2 by its registry acronym and opens the study database', async () => {
    await page.fill('dialog.quick-search input', 'tr2');
    expect(await options()).toEqual([{ group: 'Trials', title: 'TELE-REHAB-2', meta: 'Not yet open locally (registry: recruiting) · Telerehabilitation in the home after stroke', href: '#/trials/database?q=TELE-REHAB-2' }]);
    await page.fill('dialog.quick-search input', 'NCT06682429');
    await page.keyboard.press('Enter');
    // Since r3-trials the pick carries the study, so the Database opens filtered to it.
    expect(await page.evaluate(() => location.hash)).toBe('#/trials/database?q=TELE-REHAB-2');
    expect(await page.locator('dialog.quick-search[open]').count()).toBe(0);
  });
  it('no longer offers the removed CAPTIVA and CAPPRICORN-1 profiles (2026-12-10)', async () => {
    for (const query of ['CAPTIVA', 'NCT05047172', 'CAPPRICORN-1', 'cAPPricorn-1', 'NCT06393712']) {
      await page.fill('dialog.quick-search input', query);
      expect((await options()).filter(option => option.group === 'Trials'), query).toEqual([]);
    }
  });
  it('indexes every study profile by acronym and NCT number', async () => {
    for (const trial of screenerTrials) {
      for (const query of [trial.acronym, trial.externalMetadata.nct]) {
        await page.fill('dialog.quick-search input', query);
        expect((await options()).filter(option => option.group === 'Trials').map(option => option.title), query).toContain(trial.acronym);
      }
    }
  });
  it('builds the index once per data change, not on every keystroke or parent render', async () => {
    const before = await page.evaluate(() => globalThis.__qsBuilds);
    expect(before).toBeGreaterThan(0);
    await page.locator('dialog.quick-search input').pressSequentially('carotid', { delay: 10 });
    await page.evaluate(() => { window.rerender(); window.rerender(); window.rerender(); });
    await page.waitForTimeout(50);
    expect(await page.evaluate(() => globalThis.__qsBuilds)).toBe(before);
  });
});

describe('trial records leave the other search groups alone', () => {
  it('returns the same calculator and evidence records with and without trials', () => {
    const trials = screenerTrials.map(trial => ({ acronym: trial.acronym, nct: trial.externalMetadata?.nct, body: trial.exactFullStudyName }));
    const reference = readClinicalReference();
    for (const query of ['reversal', 'blood pressure', 'tnk', 'sah', 'thrombectomy', 'angioedema']) {
      const others = data => searchIndex(buildSearchIndex(data), query, Infinity).filter(record => record.group !== 'Trials').map(record => record.id);
      expect(others({ ...reference, trials }), query).toEqual(others(reference));
      expect(others(reference).length, query).toBeGreaterThan(0);
    }
  });
});
