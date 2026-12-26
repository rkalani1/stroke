import { beforeAll, afterAll, beforeEach, afterEach, describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { buildTableHtml, buildTableMarkdown } from '../src/components/EligibilityTables.jsx';
import { eligibilityTables } from '../src/evidence/eligibilityTables.js';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { longDates, shownPhase } from '../src/components/trial-display.js';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const record = screenerTrials.find(trial => trial.acronym === 'STEP').externalMetadata;
let browser, page, script, css;
beforeAll(async () => {
  css = await readFile(new URL('../tailwind.css', import.meta.url), 'utf8');
  const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: {
    resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React, { useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import Trials from './src/Trials.jsx';
      import { newEncounter } from './src/workspace-state.js';
      window.newEncounter = newEncounter;
      function Harness() {
        const [sub,setSub] = useState('screener'), [active,setActive] = useState(true), [encounter,setEncounter] = useState(null);
        window.setTrialsActive = setActive; window.setTrialsView = setSub; window.setEncounter = setEncounter;
        return <Trials sub={sub} onNavigate={setSub} active={active} encounter={encounter} now={Date.now()} />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    `,
  } });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ args: RENDER_ARGS });
});
beforeEach(async () => {
  page = await browser.newPage({ timezoneId: 'UTC' }); // as on CI: the LKW below is built from the real clock
  page.setDefaultTimeout(10000);
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: withShippedFonts(css) });
  await page.evaluate(() => {
    window.copies = []; window.denyClipboard = false;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => {
      if (window.denyClipboard) throw new Error('Denied');
      window.copies.push(text);
    } } });
  });
  await page.addScriptTag({ content: script });
  await fontsApplied(page);
  await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
});
afterEach(async () => { await page?.close(); });
afterAll(async () => { await browser?.close(); });

describe('restored independent Trials workspace', { timeout: 20000 }, () => {
  it('keeps three readable study-screening views in one row on narrow phones', async () => {
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await page.getByRole('tab').allTextContents()).toEqual(['Screener', 'Tables', 'Database']);
    expect(await page.locator('#trials-completed-panel').count()).toBe(0);
    const geometry = await page.getByRole('tab').evaluateAll(tabs => tabs.map(tab => {
      const rect = tab.getBoundingClientRect();
      return { top: rect.top, width: rect.width, height: rect.height, fits: tab.scrollWidth <= tab.clientWidth };
    }));
    expect(new Set(geometry.map(tab => tab.top)).size).toBe(1);
    expect(Math.max(...geometry.map(tab => tab.width)) - Math.min(...geometry.map(tab => tab.width))).toBeLessThan(1);
    expect(geometry.every(tab => tab.fits && tab.height >= 44)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
  it('moves the selected tab and focus with arrows, Home and End', async () => {
    await page.getByRole('tab', { name: 'Screener', exact: true }).focus();
    for (const [key, label] of [['ArrowRight', 'Tables'], ['End', 'Database'], ['ArrowRight', 'Screener'], ['ArrowLeft', 'Database'], ['ArrowLeft', 'Tables'], ['Home', 'Screener']]) {
      await page.keyboard.press(key);
      const selected = page.getByRole('tab', { name: label, exact: true });
      expect(await selected.getAttribute('aria-selected')).toBe('true');
      expect(await selected.evaluate(el => el === document.activeElement)).toBe(true);
      expect(await page.locator('[role="tab"][tabindex="0"]').count()).toBe(1);
    }
  });
  it('starts unknown, preserves two-tap screening across views, and resets to unknown', async () => {
    expect(await page.getByRole('button', { name: 'Copy screening summary' }).count()).toBe(0);
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    expect(await page.getByText('Onset not recorded; timing remains unknown.', { exact: false }).count()).toBe(1);
    expect(await page.getByRole('button', { name: '< 4.5h Hyperacute' }).getAttribute('aria-pressed')).toBe('false');
    await page.getByRole('button', { name: '< 4.5h Hyperacute' }).click();
    await page.getByRole('tab', { name: 'Tables', exact: true }).click();
    await page.getByRole('tab', { name: 'Screener', exact: true }).click();
    expect(await page.getByRole('button', { name: '< 4.5h Hyperacute' }).getAttribute('aria-pressed')).toBe('true');
    await page.getByRole('button', { name: 'Reset screen', exact: true }).click();
    expect(await page.getByRole('button', { name: 'Copy screening summary' }).count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).getAttribute('aria-pressed')).toBe('false');
  });

  it('retains dated source limits without removed visible framing', async () => {
    const body = await page.locator('body').innerText();
    expect(body).toContain('Screening does not determine treatment eligibility');
    expect(body).not.toMatch(/synthetic|public demo|\bPHI\b/i);
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    // The registry date and activation caveat are stated once for the page,
    // and in full in each study's details, instead of on every card.
    expect(body).toMatch(/First-pass screen, registry checked [^()]*\d{4}( \((today|1 day ago|\d+ days ago)\))?: confirm full criteria, local activation and consent\./);
    expect(body).toContain(`registry checked ${longDates(record.verificationDate)}`);
    await page.getByRole('searchbox').fill('NCT06289985');
    expect(await page.locator('#trials-database-panel article').count()).toBe(1);
    const card = await page.locator('#trials-database-panel article').innerText();
    expect(card).toContain('Recruiting');
    expect(card).not.toContain('Phase N/A');
    expect(card).not.toContain('Local activation');
    await page.getByRole('button', { name: 'STEP', exact: true }).click();
    const text = await page.getByRole('dialog').innerText();
    expect(text).toContain(`Recorded registry check: ${longDates(record.verificationDate)}`);
    expect(text).toContain(`Last update posted, as recorded at that check: ${longDates(record.registryLastUpdatePosted)}; the live record may be newer.`);
    expect(text).not.toMatch(/\d{4}-\d\d-\d\d/);
    expect(text).toContain('Local activation: not confirmed');
    expect(text).toContain('Inclusion criteria'); expect(text).toContain('Exclusion criteria');
    expect(text).toContain('Source gaps / confirmation required');
    expect(text).not.toMatch(/synthetic|public demo|\bPHI\b/i);
  });

  it('supports modal keyboard closure and removes portalled dialogs on leaving Trials', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    await page.getByRole('searchbox').fill('STEP');
    const trigger = page.getByRole('button', { name: 'STEP', exact: true });
    await trigger.click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Close trial details');
    await page.keyboard.press('Escape');
    expect(await page.getByRole('dialog').count()).toBe(0);
    expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
    await trigger.click(); await page.getByRole('dialog').waitFor();
    await page.evaluate(() => window.setTrialsActive(false));
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    await page.evaluate(() => window.setTrialsActive(true));
    expect(await page.getByRole('dialog').count()).toBe(0);
    expect(await page.getByRole('searchbox').inputValue()).toBe('STEP');
  });

  it('copies only on explicit action and offers a nonpersistent selected failure fallback', async () => {
    expect(await page.evaluate(() => window.copies.length)).toBe(0);
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.getByRole('button', { name: 'Copy screening summary', exact: true }).click();
    await page.getByText('Screening summary copied.', { exact: true }).waitFor();
    // The button itself shows the outcome: the page-end status is far off screen.
    const again = page.getByRole('button', { name: 'Copied ✓', exact: true });
    expect(await again.count()).toBe(1);
    const copied = await page.evaluate(() => window.copies[0]);
    expect(copied).toContain('Inputs: Ischemic stroke · LKW unknown');
    expect(copied).toContain('POTENTIAL MATCH (0) — every modeled criterion met; not a definitive match');
    expect(copied).toMatch(/INSUFFICIENT INFORMATION \(\d+\) — at least one modeled fact unknown/);
    expect(copied).not.toContain('ACT NOW');
    expect(copied).toContain('confirm full criteria, local activation and consent');
    expect(copied).toBe(await page.locator('[aria-label="Screening summary preview"]').textContent());
    await page.evaluate(() => { window.denyClipboard = true; });
    await again.click();
    const fallback = page.getByRole('textbox', { name: 'Trial copy fallback', exact: true });
    await fallback.waitFor();
    expect(await page.getByRole('button', { name: 'Copy screening summary', exact: true }).count()).toBe(1);
    expect(await fallback.evaluate(el => el.readOnly && el.selectionStart === 0 && el.selectionEnd === el.value.length)).toBe(true);
    // copy-10: one plain instruction for every copy (formerly the lowercased label, e.g. "this ischemic stroke — acute … (markdown)").
    const instruction = 'Clipboard unavailable. Select the text below and copy it manually.';
    expect(await page.getByText(instruction, { exact: true }).count()).toBe(1);
    await page.getByRole('button', { name: 'TIA', exact: true }).click();
    expect(await fallback.count()).toBe(0);
    await page.getByRole('tab', { name: 'Tables', exact: true }).click();
    await page.evaluate(() => { window.denyClipboard = false; });
    await page.getByRole('button', { name: 'Copy as HTML', exact: true }).first().click();
    await again.waitFor();
    // Only the format just copied says so (the closed phases expose no buttons).
    expect(await page.getByRole('button', { name: /^Copy as/ }).allInnerTexts()).toEqual(['Copy as Markdown']);
    await page.evaluate(() => { window.denyClipboard = true; });
    await page.getByRole('button', { name: 'Copy as Markdown', exact: true }).first().click();
    await fallback.waitFor();
    expect(await again.count()).toBe(0);
    expect(await fallback.inputValue()).toContain('STEP');
    expect(await page.getByText(instruction, { exact: true }).count()).toBe(1);
    await page.evaluate(() => window.setTrialsActive(false));
    await page.waitForFunction(() => !document.querySelector('[aria-label="Trial copy fallback"]'));
  });

  it('surfaces future windows and not-yet-enrolling studies separately from collapsed exclusions', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.getByRole('button', { name: '< 4.5h Hyperacute' }).click();
    const later = page.getByRole('region', { name: 'Later', exact: true });
    expect(await later.isVisible()).toBe(true);
    expect(await later.locator('article').count()).toBeGreaterThan(1);
    expect(await later.innerText()).toContain('Before study window');
    // CLARITY is recruiting on the registry, so it is screened now, not listed under Later.
    expect(await later.locator('article[data-trial="CLARITY"]').count()).toBe(0);
    expect(await page.locator('#trials-screener-panel article[data-trial="CLARITY"]').innerText()).toContain('Recruiting (registry)');
    expect(await page.locator('#trials-screener-panel').innerText()).not.toContain('registry not yet updated');
    const excluded = page.locator('#trials-screener-panel details').filter({ has: page.locator('summary', { hasText: /^Does not meet documented criteria/ }) });
    expect(await excluded.count()).toBe(0); // no informative miss yet; other stroke types are not listed
    expect(await page.locator('#trials-screener-panel').innerText()).not.toMatch(/Requires ICH/);
    await page.getByRole('button', { name: 'Copy screening summary', exact: true }).click();
    const copied = await page.evaluate(() => window.copies[0]);
    expect(copied).toContain('LATER (');
    expect(copied).toContain('CLARITY (NCT07174414) · Recruiting (registry)');
    expect(copied).toBe(await page.locator('[aria-label="Screening summary preview"]').textContent());
    await page.getByRole('button', { name: 'Clear onset to unknown', exact: true }).click();
    // VERIFY (24–96 h) was before its window at < 4.5 h; with onset unknown it is a candidate again.
    expect(await page.locator('#trials-screener-panel article[data-trial="VERIFY"]').innerText()).toContain('Recruiting');
    expect(await page.locator('[aria-label="Screening summary preview"]').textContent()).toContain('LKW unknown');
  });

  it('combines independent database filters and restores the full catalog with a focused clear action', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const classification = page.getByRole('combobox', { name: 'Classification', exact: true }), status = page.getByRole('combobox', { name: 'Status', exact: true });
    await classification.selectOption({ label: 'TIA' });
    expect(await page.locator('#trials-database-panel article').count()).toBe(2);
    expect(await page.locator('#trials-database-panel article').allInnerTexts()).toEqual([expect.stringContaining('CLARITY'), expect.stringContaining('INTERCEPT')]);
    // INTERCEPT is not yet open locally (2026-12-11), so it moves from Recruiting to Not yet open.
    expect(await status.locator('option').allTextContents()).toEqual(['All (2)', 'Recruiting (1)', 'Not yet open (1)', 'Not enrolling (0)']);
    await status.selectOption('enrolling');
    expect(await page.locator('#trials-database-panel article').count()).toBe(1);
    await status.selectOption('soon');
    expect(await page.locator('#trials-database-panel article').allInnerTexts()).toEqual([expect.stringContaining('Not yet open locally (registry: recruiting)')]);
    await status.selectOption('closed');
    expect(await page.locator('#trials-database-panel article').count()).toBe(0);
    expect(await page.locator('#trials-database-panel').innerText()).toContain('No studies match these filters.');
    await page.getByRole('button', { name: 'Clear search and filters', exact: true }).click();
    // 7.14.0: 13 profiles plus eleven registry references.
    expect(await page.locator('#trials-database-panel article').count()).toBe(24);
    expect(await page.getByRole('searchbox').evaluate(el => el === document.activeElement)).toBe(true);
    expect(await classification.locator('option').allTextContents()).toEqual(['All', 'Ischemic stroke', 'TIA', 'Hemorrhage (ICH)', 'SAH', 'AF (stroke not required)', 'Other population']);
    await classification.selectOption('sah');
    expect(await page.locator('#trials-database-panel article').evaluateAll(cards => cards.map(card => card.dataset.trial).sort())).toEqual(['Autologous mitochondria', 'BLOCK-SAH', 'DISCOVERY']);
    await classification.selectOption('all');
    // CAPTIVA and CAPPRICORN-1 were removed on 2026-12-10; DISCOVERY stopped enrolling locally on 2026-12-11.
    await status.selectOption('closed');
    expect(await page.locator('#trials-database-panel article').allInnerTexts()).toEqual([expect.stringContaining('Not enrolling locally (registry: recruiting)')]);
  });

  it('shows four-column tables on desktop and the same source content in stacked mobile cards', async () => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('tab', { name: 'Tables', exact: true }).click();
    const title = eligibilityTables[0].title;
    const table = page.getByRole('table', { name: title, exact: true });
    expect(await table.isVisible()).toBe(true);
    expect(await table.getByRole('columnheader').allTextContents()).toEqual(['Study', 'Summary', 'Inclusion criteria', 'Exclusion criteria']);
    // A study has the chips and the window it has in Screener and Database. The page line gives the registry check and asks for local activation.
    const picasso = table.getByRole('row').filter({ hasText: 'NCT05611242' });
    expect((await picasso.getByRole('cell').first().innerText()).split(/\n+/)).toEqual(['PICASSO', 'NCT05611242', 'Recruiting (registry)', 'Phase 3', 'Not screened']);
    expect(await picasso.getByRole('cell').nth(1).innerText()).toMatch(/^Window: ≤ 16 hours\n/);
    expect(await table.innerText()).not.toMatch(/Phase N\/A|\d{4}-\d\d-\d\d/);
    await page.setViewportSize({ width: 390, height: 844 });
    const cards = page.locator(`[aria-label="${title} study cards"]`);
    expect(await cards.isVisible()).toBe(true);
    expect(await page.getByRole('table', { name: title, exact: true }).count()).toBe(0);
    expect(await cards.locator('article').count()).toBe(7);
    expect(await cards.innerText()).toContain('STEP');
    expect(await cards.innerText()).toContain('PICASSO');
    expect(await cards.innerText()).toContain('Not screened');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // The criteria open under their study, complete.
    const step = eligibilityTables[0].trials.find(trial => trial.acronym === 'STEP');
    const card = cards.locator('article').filter({ hasText: step.nct });
    expect(await card.getByText(step.eligibility[0], { exact: true }).isVisible()).toBe(false);
    await card.getByText(`Criteria: ${step.eligibility.length} inclusion · ${step.exclusions.length} exclusion`, { exact: true }).click();
    for (const line of [step.eligibility[0], step.exclusions.at(-1)]) expect(await card.getByText(longDates(line), { exact: true }).isVisible(), line).toBe(true);
  });

  it('shows the enrolling studies before a classification is chosen', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const overview = page.getByRole('region', { name: 'Studies in this screener', exact: true });
    expect(await overview.isVisible()).toBe(true);
    const text = await overview.innerText();
    for (const acronym of ['STEP', 'MINUTE', 'CLARITY', 'ASPIRE', 'VERIFY']) expect(text).toContain(acronym);
    // Removed from the catalog on 2026-11-01.
    for (const acronym of ['SISTER', 'FASTEST-2']) expect(text).not.toContain(acronym);
    expect(await overview.getByRole('heading', { level: 3 }).getByRole('button').count()).toBe(11);
    expect(text).toContain('Reference only (not screened): PICASSO, ESTER-DOAC, EVEREST');
    // 2026-12-26 (T5): the closed group carries its own enrollment label. DISCOVERY's registry record
    // reads RECRUITING; only the local site is closed, so a bare "Not enrolling" read as a registry status.
    expect(text).toContain('Not enrolling locally (registry: recruiting): DISCOVERY.');
    expect(text).not.toContain('Not enrolling: DISCOVERY.');
    await overview.getByRole('button', { name: 'MINUTE', exact: true }).click();
    expect(await page.getByRole('dialog').innerText()).toContain('Minimally Invasive Neuroendoscopic Ultra-Early Targeted ICH Evacuation');
  });

  it('imports Encounter facts only on request and still allows every field to be changed', async () => {
    expect(await page.getByRole('region', { name: 'Encounter facts' }).count()).toBe(0);
    await page.evaluate(() => {
      const s = window.newEncounter();
      const lkw = new Date(Date.now() - 1.5 * 3600000);
      const pad = n => String(n).padStart(2, '0');
      Object.assign(s.note, { diagnosisCategory: 'ich', age: '60', premorbidMRS: '0', lastDOACType: 'apixaban', lkwDate: `${lkw.getFullYear()}-${pad(lkw.getMonth() + 1)}-${pad(lkw.getDate())}`, lkwTime: `${pad(lkw.getHours())}:${pad(lkw.getMinutes())}` });
      s.gcs = { eye: '4', verbal: '4', motor: '6' };
      s.volume = { a: '4', b: '3', thicknessMm: '5', numSlices: '8' };
      window.setEncounter(s);
    });
    const banner = page.getByRole('region', { name: 'Encounter facts' });
    await banner.waitFor();
    expect(await banner.innerText()).toMatch(/From Encounter: ICH · LKW 1 h \d{2} min · 60 y · Current GCS 14 · 24\.0 mL · pre-mRS 0 · on DOAC/);
    // Nothing is applied automatically.
    expect(await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).getAttribute('aria-pressed')).toBe('false');
    await banner.getByRole('button', { name: 'Use these facts', exact: true }).click();
    expect(await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).getAttribute('aria-pressed')).toBe('true');
    expect(await page.getByLabel('GCS', { exact: true }).count()).toBe(0);
    const studyFacts = page.locator('#trials-screener-panel details').filter({ has: page.locator('summary', { hasText: /^Study-specific facts/ }) });
    await studyFacts.locator('summary').click();
    expect(await page.getByLabel('GCS at presentation', { exact: true }).inputValue()).toBe('');
    expect(await page.getByLabel('NIHSS at presentation', { exact: true }).inputValue()).toBe('');
    await page.getByLabel('GCS at presentation', { exact: true }).fill('14');
    await page.getByLabel('NIHSS at presentation', { exact: true }).fill('8');
    expect(await page.getByLabel('Volume (mL)').inputValue()).toBe('24');
    expect(await page.getByLabel('Anticoagulant at onset').inputValue()).toBe('doac');
    expect(Number(await page.getByLabel('Exact hours from LKW').inputValue())).toBeCloseTo(1.5, 1);
    const notMet = page.locator('#trials-screener-panel details').filter({ has: page.locator('summary', { hasText: /^Does not meet documented criteria/ }) });
    await notMet.locator('summary').click();
    expect(await notMet.innerText()).toContain('Concurrent DOAC or LMWH at ICH onset');
    // Override: no anticoagulant and a basal ganglia location make MINUTE possible again.
    await page.getByLabel('Anticoagulant at onset').selectOption('none');
    await page.getByLabel('ICH location').selectOption('bg');
    const candidates = page.getByRole('region', { name: 'Possible candidates', exact: true });
    expect(await candidates.locator('article[data-trial="MINUTE"]').count()).toBe(1);
    await page.getByLabel('Anticoagulant at onset').selectOption('');
    expect(await page.getByLabel('DOAC or LMWH at ICH onset').inputValue()).toBe('');
  });

  it('returns to the place last read, or to the caution when the Encounter has changed since the import', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const encounter = age => page.evaluate(value => { const s = window.newEncounter(); Object.assign(s.note, { diagnosisCategory: 'ischemic', age: value }); window.setEncounter(s); }, age);
    await encounter('71');
    const banner = page.getByRole('region', { name: 'Encounter facts' });
    const primary = () => banner.getByRole('button').first().evaluate(el => [el.textContent, el.classList.contains('workspace-primary')]);
    expect(await primary()).toEqual(['Use these facts', true]);
    await banner.getByRole('button').click();
    expect(await primary()).toEqual(['Applied ✓ · reapply', false]);
    const leaveAndReturn = async change => {
      await page.evaluate(() => scrollTo(0, 1500));
      await page.evaluate(() => window.setTrialsActive(false));
      await change();
      await page.evaluate(() => window.setTrialsActive(true));
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      return page.evaluate(() => scrollY);
    };
    expect(await leaveAndReturn(async () => {})).toBe(1500);
    expect(await leaveAndReturn(() => encounter('17'))).toBeLessThan(500);
    expect(await banner.innerText()).toContain('Caution: the Encounter facts changed after import');
    expect((await banner.boundingBox()).y).toBeGreaterThanOrEqual(0);
    expect(await primary()).toEqual(['Reapply Encounter facts', true]);
  });

  it('keeps an import shown as applied, in the same place, while single facts are edited', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      const s = window.newEncounter(), lkw = new Date(Date.now() - 6000000).toISOString();
      Object.assign(s.note, { diagnosisCategory: 'ischemic', age: '71', lkwDate: lkw.slice(0, 10), lkwTime: lkw.slice(11, 16) });
      window.setEncounter(s);
    });
    const banner = page.getByRole('region', { name: 'Encounter facts' }), nihss = page.getByLabel('NIHSS', { exact: true });
    const state = async () => [await banner.getByRole('button').first().innerText(), await banner.getByRole('status').innerText()];
    await banner.getByRole('button', { name: 'Use these facts', exact: true }).click();
    const live = ['Applied ✓ · reapply', 'Encounter facts applied (timing live from the Encounter LKW). Every field can still be changed; anything not recorded stays unknown.'];
    expect(await state()).toEqual(live);
    const place = await nihss.evaluate(el => el.getBoundingClientRect().top + scrollY);
    await nihss.fill('4');
    expect(await state()).toEqual(live);
    expect(await nihss.evaluate(el => el.getBoundingClientRect().top + scrollY)).toBe(place);
    // A typed interval replaces the live timing, so the banner no longer calls it live.
    await page.getByLabel('Exact hours from LKW').fill('3');
    expect(await state()).toEqual([live[0], 'Encounter facts applied. Every field can still be changed; anything not recorded stays unknown.']);
    // Choosing a classification starts a new screen and ends the import.
    await page.getByRole('button', { name: 'TIA', exact: true }).click();
    expect(await state()).toEqual(['Use these facts', '']);
  });

  it('shows every imported fact in full on phones and puts the next step on the first screen', async () => {
    await page.evaluate(() => {
      const s = window.newEncounter();
      Object.assign(s.note, { diagnosisCategory: 'ischemic', age: '71', vesselOcclusion: ['ICA'], lastDOACType: 'none', antithromboticMedications: 'apixaban' });
      window.setEncounter(s);
    });
    const banner = page.getByRole('region', { name: 'Encounter facts' }), facts = banner.locator('p').first();
    expect(await facts.innerText()).toContain('ICA (intracranial vs cervical not recorded; not imported)');
    // Each word is on top (no button lies over it) and inside the box; no line starts with a separator.
    const hidden = () => facts.evaluate(p => {
      const box = p.closest('section').getBoundingClientRect(), walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), range = document.createRange(), bad = [];
      while (walker.nextNode()) for (const word of walker.currentNode.data.matchAll(/\S+/g)) {
        range.setStart(walker.currentNode, word.index); range.setEnd(walker.currentNode, word.index + word[0].length);
        const at = range.getBoundingClientRect();
        if (at.right > box.right || !p.contains(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)) || word[0] === '·' && at.left - box.left < 20) bad.push(word[0]);
      }
      return bad;
    });
    for (const [width, height, text] of [[320, 568, '100%'], [360, 740, '100%'], [390, 844, '100%'], [390, 844, '200%'], [820, 1180, '100%']]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(size => { document.documentElement.style.fontSize = size; scrollTo(0, 0); }, text);
      expect(await hidden(), `${width} px, text ${text}`).toEqual([]);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await page.setViewportSize({ width: 375, height: 667 });
    // Applied: the next step is the filled button in the same card, once, and no longer a link under step 1.
    await banner.getByRole('button', { name: 'Use these facts', exact: true }).click();
    const jump = page.getByRole('button', { name: /^View \d+ possible candidates? ↓$/ });
    expect([await jump.count(), await banner.locator(jump).count(), await jump.evaluate(el => el.classList.contains('workspace-primary'))]).toEqual([1, 1, true]);
    const [applied, next] = await Promise.all([banner.getByRole('button').first().boundingBox(), jump.boundingBox()]);
    expect(next.y - applied.y - applied.height).toBeLessThanOrEqual(12);
    await jump.click();
    expect(await page.evaluate(() => document.activeElement.id)).toBe('trial-results-status');
    // An outdated import offers Reapply first; its results stay reachable from step 1.
    await page.evaluate(() => { const s = window.newEncounter(); Object.assign(s.note, { diagnosisCategory: 'ischemic', age: '72' }); window.setEncounter(s); });
    await banner.getByRole('button', { name: 'Reapply Encounter facts', exact: true }).waitFor();
    expect([await jump.count(), await banner.locator(jump).count()]).toEqual([1, 0]);
    // On wide screens the results stand beside the facts, so there is nothing to jump to.
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(await jump.isVisible()).toBe(false);
  });

  it('leads a subarachnoid hemorrhage, which the screener does not model, to its studies in Database', async () => {
    await page.evaluate(() => { const s = window.newEncounter(); s.note.diagnosisCategory = 'sah'; window.setEncounter(s); });
    const banner = page.getByRole('region', { name: 'Encounter facts' });
    expect(await banner.innerText()).toContain('From Encounter: SAH — No modeled studies for this diagnosis');
    const href = await banner.getByRole('link', { name: 'SAH studies in Database', exact: true }).getAttribute('href');
    await page.evaluate(to => { window.setTrialsView('database'); location.hash = to; }, href);
    await page.waitForFunction(() => document.activeElement.textContent.startsWith('3 of '));
    expect(await page.locator('#trials-database-panel article').evaluateAll(cards => cards.map(card => card.dataset.trial).sort())).toEqual(['Autologous mitochondria', 'BLOCK-SAH', 'DISCOVERY']);
  });

  it('breaks no word of the views, the time ranges or the filters when the text is twice as large', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const broken = selector => page.locator(selector).evaluateAll(els => els.flatMap(el => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), bad = [];
      while (walker.nextNode()) for (const word of walker.currentNode.data.matchAll(/\S+/g)) {
        range.setStart(walker.currentNode, word.index); range.setEnd(walker.currentNode, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1) bad.push(word[0]);
      }
      return bad;
    }));
    expect(await broken('[role="tab"]')).toEqual([]);
    expect(await broken('#trials-screener-panel [aria-pressed]')).toEqual([]);
    expect(await page.locator('.trial-mark').first().evaluate(el => el.getBoundingClientRect().width)).toBe(40);
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    expect(await broken('#trials-database-panel label > span')).toEqual([]);
  });

  it('reports unmodeled Encounter diagnoses without offering an import', async () => {
    await page.evaluate(() => { const s = window.newEncounter(); s.note.diagnosisCategory = 'cvt'; window.setEncounter(s); });
    const banner = page.getByRole('region', { name: 'Encounter facts' });
    await banner.waitFor();
    expect(await banner.innerText()).toContain('From Encounter: CVT — No modeled studies for this diagnosis');
    expect(await banner.getByRole('button').count()).toBe(0);
  });

  it('shows compact candidate cards with chips and an expandable confirmation list', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.getByLabel('Exact hours from LKW').fill('3');
    await page.getByLabel('Age (y)').fill('72');
    await page.getByLabel('NIHSS', { exact: true }).fill('3');
    await page.getByLabel('Occlusion site').selectOption('ica_m1');
    const step = page.locator('#trials-screener-panel article[data-trial="STEP"]');
    const text = await step.innerText();
    expect(text).toContain('NCT06289985');
    expect(text).toContain('Recruiting');
    expect(text).not.toContain('Phase N/A');
    expect(text).toContain('Window: Presentation ≤ 24 hours');
    expect(text).not.toMatch(/Local activation|Registry status at recorded check/);
    const summary = step.locator('summary');
    expect(await summary.innerText()).toMatch(/^\d+ to confirm · \d+ met( · \d+ modeled facts? unknown)?$/);
    await summary.click();
    const list = await step.locator('details').innerText();
    expect(list).toContain('Meets Branch 1');
    expect(list).toContain('Confirm pre-stroke mRS ≤ 2');
    expect(list).not.toMatch(/\{value\}/);
    expect(list).not.toContain('Full registry/protocol, local activation and consent confirmation required');
  });

  it('finds registry acronyms and table-only studies in Database search', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    for (const [query, acronym] of [['TR-2', 'TELE-REHAB-2'], ['tr2', 'TELE-REHAB-2'], ['SCOUTS3', 'SCOUTS-3'], ['MRPICS', 'MR-PICS'], ['PICASSO', 'PICASSO']]) {
      await page.getByRole('searchbox').fill(query);
      const cards = page.locator('#trials-database-panel article');
      expect(await cards.count(), query).toBe(1);
      expect(await cards.getAttribute('data-trial'), query).toBe(acronym);
    }
    // The SISTER and FASTEST Part 2 profiles were removed on 2026-11-01; CAPTIVA and CAPPRICORN-1 on 2026-12-10.
    for (const query of ['SISTER', 'NCT05948566', 'FASTEST Part 2', 'FASTEST-2', 'NCT07227246', 'captiva', 'NCT05047172', 'cAPPricorn-1', 'NCT06393712', 'ALN-APP']) {
      await page.getByRole('searchbox').fill(query);
      expect(await page.locator('#trials-database-panel article').count(), query).toBe(0);
    }
    await page.getByRole('searchbox').fill('PICASSO');
    expect(await page.locator('#trials-database-panel article').innerText()).toContain('Not screened');
    await page.getByRole('searchbox').fill('STEP');
    expect((await page.locator('#trials-database-panel article').allInnerTexts()).some(text => text.includes('PICASSO'))).toBe(false);
  });

  it('offers Reset only once something is chosen and returns focus to the first choice', async () => {
    const reset = page.getByRole('button', { name: 'Reset screen', exact: true });
    expect(await reset.count()).toBe(0);
    await page.getByRole('button', { name: 'TIA', exact: true }).click();
    await reset.click();
    expect(await reset.count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).evaluate(el => el === document.activeElement)).toBe(true);
  });

  it('lands on the count above a study picked in global search', async () => {
    await page.evaluate(() => { window.setTrialsView('database'); location.hash = '#/trials/database?q=MINUTE'; });
    await page.waitForFunction(() => document.activeElement.textContent === '1 of 24 studies');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => [document.activeElement.textContent, document.getElementById(document.activeElement.getAttribute('aria-describedby'))?.textContent])).toEqual(['MINUTE', 'Opens full criteria']);
  });

  it('describes an unreadable onset at its field and names the summary preview', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    const onset = page.getByRole('spinbutton', { name: 'Exact hours from LKW', exact: true });
    const described = () => onset.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')).textContent);
    expect(await described()).toBe('Onset not recorded; timing remains unknown.');
    await onset.fill('-5');
    expect(await described()).toBe('Not a valid interval; timing remains unknown.');
    expect(await onset.getAttribute('aria-invalid')).toBe('true');
    await page.getByText('Preview screening summary', { exact: true }).click();
    expect(await page.getByRole('region', { name: 'Screening summary preview', exact: true }).count()).toBe(1);
  });

  it('draws the focus ring inside the criteria-table cards, which clip an outside one', async () => {
    await page.getByRole('tab', { name: 'Tables', exact: true }).click();
    const heading = page.locator('#trials-tables-panel summary').filter({ hasText: /^Inpatient/ });
    await heading.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    expect(await heading.evaluate(el => [el === document.activeElement, getComputedStyle(el).outlineStyle, parseFloat(getComputedStyle(el).outlineOffset) < 0])).toEqual([true, 'solid', true]);
  });

  it('leaves room for the focus ring of every control in the facts column, which scrolls and so clips', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click();
    expect(await page.locator('.trial-screening-filters').evaluate(column => {
      const box = column.getBoundingClientRect();
      return [...column.querySelectorAll('button, input, select, summary')].filter(el => {
        const ring = el.getBoundingClientRect();
        return ring.width && (ring.left - 5 < box.left || ring.right + 5 > box.right || ring.top - 5 < box.top);
      }).map(el => el.textContent.slice(0, 30));
    })).toEqual([]);
  });

  it('gives the key facts two columns on narrow phones, three from 390 px, and mutes the unanswered ones', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    const field = name => page.getByLabel(name, { exact: true });
    const rows = async () => (await Promise.all(['Age (y)', 'NIHSS', 'Pre-stroke mRS', 'ASPECTS'].map(name => field(name).evaluate(el => Math.round(el.getBoundingClientRect().bottom))))).map((y, _, all) => all.indexOf(y));
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await rows()).toEqual([0, 0, 2, 2]);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await rows()).toEqual([0, 0, 0, 3]);
    const color = name => field(name).evaluate(el => getComputedStyle(el).color);
    await field('ASPECTS').selectOption('9');
    expect(await color('ASPECTS')).toBe(await color('Age (y)'));
    expect(await color('Pre-stroke mRS')).toBe(await field('Age (y)').evaluate(el => getComputedStyle(el, '::placeholder').color));
  });

  it('closes a profile with Back, staying in Trials at the same place', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const trigger = page.getByRole('button', { name: 'STAR', exact: true });
    await trigger.scrollIntoViewIfNeeded();
    const place = await page.evaluate(() => [scrollY, history.length]);
    expect(place[0]).toBeGreaterThan(1000);
    for (const leave of [() => page.evaluate(() => history.back()), () => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close trial details' }).click()]) {
      await trigger.click(); await page.getByRole('dialog').waitFor();
      expect(await page.evaluate(() => history.state?.profile)).toBe(true);
      await leave();
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await page.waitForFunction(() => !history.state?.profile);
      expect(await page.evaluate(() => scrollY)).toBe(place[0]);
      expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
    }
    // Repeated openings do not pile up history entries.
    expect(await page.evaluate(() => history.length)).toBe(place[1] + 1);
  });

  it('marks every result group with a glyph and words, repeated on its cards', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.getByLabel('Exact hours from LKW').fill('2');
    // CLARITY excludes atrial fibrillation.
    await page.getByLabel('Atrial fibrillation documented').selectOption('true');
    const marks = region => page.getByRole('region', { name: region, exact: true }).locator('.trial-mark').evaluateAll(els => els.map(el => el.dataset.mark));
    for (const [region, mark, words] of [['Insufficient information', '?', 'Not ruled out'], ['Later', '→', 'Before window or not yet open']]) {
      const group = page.getByRole('region', { name: region, exact: true }), cards = await group.locator('article').count();
      expect(cards, region).toBeGreaterThan(0);
      expect(await marks(region), region).toEqual(Array(cards + 1).fill(mark));
      expect(await group.innerText(), region).toContain(words);
      expect(await group.getByRole('heading').first().innerText(), region).toBe(`${region} (${cards})`);
    }
    // No study matches yet: one plain line instead of a heading, a mark and a count of nothing.
    const match = page.getByRole('region', { name: 'Potential match', exact: true });
    expect([await match.innerText(), await match.getByRole('heading').count(), await match.locator('.trial-mark').count()]).toEqual(['No study has every modeled criterion met.', 0, 0]);
    const excluded = page.locator('#trials-screener-panel summary').filter({ hasText: 'Does not meet documented criteria' });
    expect(await excluded.innerText()).toMatch(/^Does not meet documented criteria \(\d+\)\s+(.*, )?CLARITY/);
    expect(await excluded.locator('.trial-mark').getAttribute('data-mark')).toBe('×');
  });

  it('lists the unscreened local imaging studies after the results', async () => {
    const after = () => page.evaluate(() => {
      const note = document.querySelector('#trials-screener-panel [data-unprofiled-studies]'), last = [...document.querySelectorAll('#trials-screener-panel :is(article, li button)')].filter(el => !note.contains(el)).at(-1);
      return Boolean(last.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(await after()).toBe(true);
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    expect(await after()).toBe(true);
    const note = page.locator('#trials-screener-panel [data-unprofiled-studies]');
    expect(await note.locator('summary').innerText()).toMatch(/^Local imaging studies not screened \(4\)\s+ESUS Subtypes, MOCHA, NEXUS and MYELIN$/);
    await note.locator('summary').click();
    expect(await note.innerText()).toContain('MOCHA (recruiting locally as of December 15, 2026): ');
  });

  it('searches and filters local studies together with the registry profiles', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const local = page.locator('#trials-database-panel [data-local-study]');
    expect(await local.count()).toBe(4);
    await page.getByRole('searchbox').fill('mocha');
    expect(await local.evaluateAll(els => els.map(el => el.dataset.localStudy))).toEqual(['mocha']);
    const panel = page.locator('#trials-database-panel');
    expect(await panel.getByRole('status').innerText()).toBe(`0 of ${screenerTrials.length} studies · 1 local study`);
    expect(await panel.innerText()).not.toContain('No studies match');
    await page.getByRole('searchbox').fill('');
    await page.getByRole('combobox', { name: 'Classification', exact: true }).selectOption('ich');
    expect(await local.count()).toBe(0);
    await page.getByRole('combobox', { name: 'Classification', exact: true }).selectOption('ischemic');
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('soon');
    expect(await local.count()).toBe(0);
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('enrolling');
    expect(await local.count()).toBe(4);
    await page.getByRole('searchbox').fill('zzz');
    expect(await panel.innerText()).toContain('No studies match these filters.');
  });

  it('lists the acute studies first and no phase that says nothing', async () => {
    const rank = { hyperacute: 0, acute_subacute: 1, subacute_chronic: 2 };
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const cards = page.locator('#trials-database-panel article');
    const order = (await cards.evaluateAll(els => els.map(el => el.dataset.trial))).map(acronym => rank[screenerTrials.find(trial => trial.acronym === acronym).timeCategory]);
    expect(order).toEqual([...order].sort());
    expect(await page.locator('#trials-database-panel').innerText()).not.toMatch(/Phase N\/A|\d{4}-\d\d-\d\d/);
    expect([shownPhase({ phase: 'NA' }), shownPhase({ phase: 'PHASE2, PHASE3' }), shownPhase({ studyType: 'OBSERVATIONAL' })]).toEqual(['', 'Phase 2/3', 'Observational']);
    expect(longDates('checked 2026-12-10 and 2026-01-02')).toBe('checked December 10, 2026 and January 2, 2026');
    // A date that does not exist is shown as written, never as another day.
    expect(longDates('2026-02-30, 2026-13-45')).toBe('2026-02-30, 2026-13-45');
  });

  it('wraps every profile inside its dialog at 320 px, long addresses included', async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const { opened, wide } = await page.evaluate(async () => {
      const result = { opened: 0, wide: [] };
      for (const card of document.querySelectorAll('#trials-database-panel [data-trial]')) {
        card.querySelector('button').click();
        await new Promise(requestAnimationFrame);
        const dialog = document.querySelector('[role="dialog"]');
        result.opened += 1;
        if (dialog.scrollWidth > dialog.clientWidth) result.wide.push(card.dataset.trial);
        const closed = new Promise(done => addEventListener('popstate', done, { once: true }));
        dialog.querySelector('button').click();
        await closed;
      }
      return result;
    });
    expect(opened).toBe(screenerTrials.length);
    expect(wide).toEqual([]);
  });

  it('fits 390 px without horizontal overflow or small targets in light and dark themes', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click();
      await page.getByRole('button', { name: '< 4.5h Hyperacute' }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), theme).toBe(true);
      const small = await page.locator('#trials-screener-panel').evaluate(panel => [...panel.querySelectorAll('button, select, input, summary, a[href]')].filter(el => el.offsetParent !== null).filter(el => el.getBoundingClientRect().height < 44).map(el => el.outerHTML.slice(0, 80)));
      expect(small, theme).toEqual([]);
    }
  });

  it('leaves the whole height of every study link tappable, not only its box', async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    for (const view of ['Screener', 'Tables', 'Database']) {
      await page.getByRole('tab', { name: view, exact: true }).click();
      const { links, covered } = await page.evaluate(() => {
        const links = [...document.querySelectorAll('.trials-surface article :is(button, a)')].filter(el => el.checkVisibility());
        return { links: links.length, covered: links.filter(el => {
          el.scrollIntoView({ block: 'center' });
          const { left, width, top, bottom } = el.getBoundingClientRect();
          return bottom - top < 44 || [top + 1, bottom - 1].some(y => document.elementFromPoint(left + width / 2, y)?.closest('button, a') !== el);
        }).map(el => el.textContent) };
      });
      expect(links, view).toBeGreaterThan(5);
      expect(covered, view).toEqual([]);
    }
  });

  it('keeps the column names of the criteria tables in view, and no link under them', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('tab', { name: 'Tables', exact: true }).click();
    const names = page.getByRole('table').first().getByRole('columnheader');
    await page.evaluate(() => scrollTo(0, 1200));
    // The app header above them is 72 px tall by default.
    expect(await names.evaluateAll(cells => cells.map(cell => Math.round(cell.getBoundingClientRect().top)))).toEqual([72, 72, 72, 72]);
    expect(await names.last().evaluate(cell => { const { left, width, top, height } = cell.getBoundingClientRect(); return document.elementFromPoint(left + width / 2, top + height / 2) === cell; })).toBe(true);
    const link = page.getByRole('table').first().getByRole('link', { name: /^NCT05611242/ });
    await link.focus();
    await link.evaluate(el => el.scrollIntoView({ block: 'start' }));
    expect((await link.boundingBox()).y).toBeGreaterThanOrEqual((await names.first().boundingBox()).y + (await names.first().boundingBox()).height);
    // Too short a window for a sticky app header: the names stick to its top edge.
    await page.setViewportSize({ width: 1200, height: 420 });
    await page.evaluate(() => scrollTo(0, 1200));
    expect(Math.round((await names.first().boundingBox()).y)).toBe(0);
  });

  it('keeps every quantity of a study on one line at any width', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    for (const width of [320, 360, 390, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const { found, broken } = await page.locator('#trials-database-panel article > p').evaluateAll(lines => {
        let found = 0; const broken = [], range = document.createRange();
        for (const line of lines) {
          const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT), nodes = []; let text = '';
          while (walker.nextNode()) { nodes.push([text.length, walker.currentNode]); text += walker.currentNode.data; }
          const at = index => { const [start, node] = nodes.findLast(([from]) => from <= index); return [node, index - start]; };
          for (const match of text.matchAll(/(?:[≤≥<>] ?)?\d+(?:\.\d+)?(?:–\d+)?(?: (?:h|hours|min|mL|days|weeks|months)\b)?/g)) {
            found += 1;
            range.setStart(...at(match.index)); const [node, offset] = at(match.index + match[0].length - 1); range.setEnd(node, offset + 1);
            if (new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1) broken.push(match[0]);
          }
        }
        return { found, broken };
      });
      expect(found).toBeGreaterThan(60);
      expect(broken, `${width} px`).toEqual([]);
    }
  });

  it('gives each study in paired Database cards one line for its name and one for its chips', async () => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    const middle = el => { const { top, height } = el.getBoundingClientRect(); return top + height / 2; };
    const uneven = await page.locator('#trials-database-panel article').evaluateAll((cards, source) => {
      const middleOf = new Function(`return ${source}`)();
      return cards.filter(card => {
        const [name, registry] = [card.querySelector('button'), card.querySelector('a')].map(middleOf), chips = [...card.querySelector('h3').nextElementSibling.children].map(middleOf);
        return Math.abs(name - registry) > 4 || Math.min(...chips) < name + 12 || Math.max(...chips) - Math.min(...chips) > (chips.length > 2 && card.dataset.trial === 'DISCOVERY' ? 40 : 4);
      }).map(card => card.dataset.trial);
    }, String(middle));
    expect(uneven).toEqual([]);
    // The date of the study-team list stands once above the local studies, not on every card.
    const local = page.locator('[data-local-studies]');
    expect((await local.innerText()).match(/December 15, 2026/g)).toHaveLength(1);
    expect(await local.locator('[data-local-study]').first().innerText()).toContain('Recruiting per local study team');
  });

  it('keeps the results clear of the facts on a phone held sideways and beside them on a short wide window', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    const gap = () => page.evaluate(() => {
      const facts = document.querySelector('.trial-screening-filters'), results = document.getElementById('trial-results').getBoundingClientRect(), box = facts.getBoundingClientRect();
      return { beside: results.left >= box.right, below: results.top >= box.top + facts.scrollHeight, fits: box.height <= innerHeight };
    });
    await page.setViewportSize({ width: 844, height: 390 });
    expect(await gap()).toMatchObject({ beside: false, below: true });
    await page.setViewportSize({ width: 1100, height: 430 });
    expect(await gap()).toMatchObject({ beside: true, fits: true });
  });

  it('preserves full source gaps and dated status in both table export formats', () => {
    for (const table of eligibilityTables) {
      for (const buildCopy of [buildTableHtml, buildTableMarkdown]) {
        const text = buildCopy(table);
        for (const trial of table.trials) {
          expect(text).toContain(trial.acronym);
          expect(text).toContain(trial.sourceDate || 'not recorded in this table');
          expect(text).toContain('Local activation is not confirmed');
          if (trial.sourceGaps?.length) expect(text).toContain('Source gaps / confirmation required');
        }
      }
    }
  });
});
