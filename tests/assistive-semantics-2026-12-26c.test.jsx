// What assistive technology is told, 2026-12-26 (round c). Five semantic defects, each checked against what a
// screen reader actually receives (the accessibility tree: names, levels and descriptions), not against markup:
//
//  * a11y-trial-heading-names   every study heading in the Screener and Database announced "Full criteria for X",
//                               because the heading's only child is the opener and its aria-label overrode the text.
//  * a11y-trial-heading-levels  "Insufficient information" (h3) and "Later" (h2) carry one .trial-group treatment
//                               and two levels, so the Later group's studies read as peers of a group name.
//  * a11y-nihss-bulk-marker-hidden  the per-item "set by bulk entry" marker sat in an aria-hidden paragraph, so the
//                               clinician heard how many items were filled by bulk entry but never which.
//  * a11y-collapsed-worksheet-score-hidden  a finished worksheet's score renders only while its card is collapsed,
//                               and was aria-hidden there, while the body's role=status Result is out of the tree.
//  * a11y-route-change-silent   a surface change from the primary nav moved no focus and announced nothing; a hash
//                               route change announces neither the new title nor the main landmark's name.
//
// Expectations come from WCAG 2.2 (1.3.1 Info and Relationships, 2.4.6 Headings and Labels, 4.1.2 Name, Role, Value)
// and from this app's own conventions elsewhere (plain acronym headings in Tables and Local studies; the always
// rendered sr-only role=status regions beside #app-update-status). Synthetic data only.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { supplementaryResult, updateSupplementaryField } from '../src/supplementary-calculators.js';
import { withShippedFonts, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const resolveDir = root;

let browser, css;
beforeAll(async () => {
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 180000);
afterAll(async () => { await browser?.close(); });

const bundle = async contents => (await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: { resolveDir, loader: 'jsx', contents } })).outputFiles[0].text;

// What a screen reader gets for one element: its computed name and description, from the accessibility tree.
async function accessible(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  const { root: doc } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector });
  const [node] = (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes;
  return { name: node.name?.value || '', description: node.description?.value || '' };
}

describe('every study heading names its study (a11y-trial-heading-names, a11y-trial-heading-levels)', { timeout: 60000 }, () => {
  let page, script;
  const screened = screenerTrials.filter(trial => !trial.referenceOnly && trial.status !== 'closed').map(trial => trial.acronym);
  beforeAll(async () => {
    script = await bundle(`
      import React, { useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import Trials from './src/Trials.jsx';
      function Harness() {
        const [sub, setSub] = useState('screener');
        window.setTrialsView = setSub;
        return <Trials sub={sub} onNavigate={setSub} active={true} encounter={null} now={Date.now()} />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    `);
  }, 120000);
  beforeEach(async () => {
    page = await browser.newPage({ timezoneId: 'UTC', viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.setContent('<div id="root"></div>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
  });
  afterEach(async () => { await page?.close(); });

  it('announces the acronym, not the opener action, for every screened study in the overview', async () => {
    const overview = page.getByRole('region', { name: 'Studies in this screener', exact: true });
    expect(screened.length).toBe(11);
    for (const acronym of screened) expect(await overview.getByRole('heading', { name: acronym, exact: true, level: 3 }).count()).toBe(1);
    // The action is a description of the opener, never part of a heading's name.
    expect(await page.getByRole('heading', { name: /criteria/i }).count()).toBe(0);
    expect(await overview.getByRole('button', { name: /^Full criteria for /, exact: false }).count()).toBe(0);
    expect(await overview.getByRole('button', { name: 'MINUTE', exact: true }).count()).toBe(1);
  });

  it('names the Database opener by its study and keeps the action as its description', async () => {
    await page.getByRole('tab', { name: 'Database', exact: true }).click();
    await page.getByRole('searchbox').fill('STEP');
    const card = '#trials-database-panel article[data-trial="STEP"]';
    expect(await accessible(page, `${card} h3`)).toEqual({ name: 'STEP', description: '' });
    expect(await accessible(page, `${card} h3 button`)).toEqual({ name: 'STEP', description: 'Opens full criteria' });
    // Still the one control that opens the stored profile.
    await page.getByRole('button', { name: 'STEP', exact: true }).click();
    expect(await page.getByRole('dialog').innerText()).toContain('Inclusion criteria');
  });

  it('gives result groups of one appearance one heading level, and their studies the next', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    await page.getByRole('heading', { name: 'Possible candidates (not definitive)', exact: true, level: 2 }).waitFor();
    const outline = await page.locator('#trial-results').evaluate(column => {
      const level = node => Number(node.tagName.slice(1));
      const heading = node => node.querySelector('h1, h2, h3, h4, h5, h6');
      return {
        groups: [...column.querySelectorAll('.trial-group')].filter(node => /^H[1-6]$/.test(node.tagName)).map(node => ({
          title: node.textContent.replace(/\s+/g, ' ').trim(), level: level(node),
          font: `${getComputedStyle(node).fontSize}/${getComputedStyle(node).fontWeight}/${getComputedStyle(node).fontFamily}`,
          x: Math.round(node.getBoundingClientRect().x),
        })),
        studies: [...column.querySelectorAll('article[data-trial]')].map(card => ({ trial: card.dataset.trial, level: level(heading(card)) })),
      };
    });
    // The state leaves studies in more than one group, one of them Later.
    expect(outline.groups.length).toBeGreaterThan(1);
    expect(outline.groups.filter(group => /^Later \(\d+\)$/.test(group.title)).length).toBe(1);
    // One treatment, one level: the groups share font and left edge, so they share a level.
    expect(new Set(outline.groups.map(group => group.font)).size).toBe(1);
    expect(new Set(outline.groups.map(group => group.x)).size).toBe(1);
    expect(new Set(outline.groups.map(group => group.level)).size).toBe(1);
    // Below the section heading, above their own studies.
    expect(outline.groups[0].level).toBe(3);
    expect(outline.studies.length).toBeGreaterThan(0);
    expect([...new Set(outline.studies.map(study => study.level))]).toEqual([4]);
    expect(await page.getByRole('heading', { name: /^Later \(\d+\)$/, level: 3 }).count()).toBe(1);
    expect(await page.getByRole('heading', { name: /^Later \(\d+\)$/, level: 2 }).count()).toBe(0);
  });

  it('names the "not met" openers by their study too', async () => {
    await page.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
    // An age outside every screened window puts studies in the "not met" list.
    await page.getByRole('spinbutton', { name: 'Age (y)', exact: true }).fill('100');
    const notMet = page.locator('#trial-results > details');
    await notMet.waitFor();
    await notMet.locator('summary').click();
    const openers = notMet.getByRole('button');
    expect(await openers.count()).toBeGreaterThan(0);
    for (const name of await openers.allTextContents()) {
      expect(await notMet.getByRole('button', { name, exact: true }).count()).toBe(1);
    }
    expect(await notMet.getByRole('button', { name: /^Full criteria for /, exact: false }).count()).toBe(0);
    const described = await openers.first().evaluate(node => document.getElementById(node.getAttribute('aria-describedby'))?.textContent);
    expect(described).toBe('Opens full criteria');
  });
});

describe('a bulk-filled NIHSS item says so per item (a11y-nihss-bulk-marker-hidden)', { timeout: 60000 }, () => {
  let page, script;
  const BULK_NOTE = 'Set to 0 by bulk entry; not individually scored.';
  beforeAll(async () => {
    script = await bundle(`
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      import Encounter from './src/Encounter.jsx';
      import { newEncounter, updateEncounter } from './src/workspace-state.js';
      const root = createRoot(document.getElementById('root'));
      const now = new Date('2026-10-01T12:00:00').getTime();
      window.state = newEncounter();
      window.state.note.diagnosisCategory = 'ischemic';
      const update = patch => { window.state = updateEncounter(window.state, patch); render(); };
      function render() { flushSync(() => root.render(<Encounter state={window.state} update={update} now={now} onGenerate={() => {}} onCopy={() => {}} onGenerateAndCopy={() => {}} copyStatus="" onReset={() => {}} />)); }
      render();
    `);
  }, 120000);
  beforeEach(async () => {
    page = await browser.newPage({ timezoneId: 'UTC', viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: script });
    await page.evaluate(() => { for (const node of document.querySelectorAll('details')) node.open = true; });
  });
  afterEach(async () => { await page?.close(); });

  it('describes the item bulk entry filled, and leaves an examined item undescribed', async () => {
    await page.getByRole('radiogroup', { name: '1a. Level of Consciousness', exact: true }).getByRole('radio', { name: /Alert/ }).check();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Set unentered items to 0', exact: true }).click();
    await page.locator('#nihss-loc_questions input:checked').waitFor({ state: 'attached' });
    // The aggregate says how many; the row has to say which.
    expect(await page.locator('#calc-nihss .workspace-result').first().innerText()).toBe('Complete NIHSS: 0/42 · 14 items set to 0 by bulk entry');
    const examined = await accessible(page, '#nihss-consciousness input:checked');
    const filled = await accessible(page, '#nihss-loc_questions input:checked');
    expect(examined.description).toBe('');
    expect(filled.description).toBe(BULK_NOTE);
    // Both still carry their visible choice as their name (WCAG 2.5.3): only the description differs.
    // (Spacing between the score and the label is the stylesheet's, which this harness does not load.)
    expect(filled.name.replace(/\s+/g, '')).toBe('0Bothcorrect');
    expect(examined.name.replace(/\s+/g, '')).toBe('0Alert');
    // Every row bulk entry filled says so, and no other row does.
    const described = await page.locator('.nihss-row').evaluateAll((rows, note) => rows.map(row => [
      row.id,
      (row.querySelector('input:checked')?.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
        .map(id => row.querySelector(`#${CSS.escape(id)}`)?.textContent).join(' '),
      Boolean(row.querySelector('.nihss-choice')?.textContent.includes('set by bulk entry')),
    ]).filter(([, text, marked]) => text === note || marked), BULK_NOTE);
    expect(described.length).toBe(14);
    expect(described.every(([, text, marked]) => text === BULK_NOTE && marked)).toBe(true);
    expect(described.some(([id]) => id === 'nihss-consciousness')).toBe(false);
  });

  it('drops the description once the item is scored by hand', async () => {
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Set unentered items to 0', exact: true }).click();
    await page.locator('#nihss-consciousness input:checked').waitFor({ state: 'attached' });
    expect((await accessible(page, '#nihss-consciousness input:checked')).description).toBe(BULK_NOTE);
    // Tapping the already-checked 0 confirms the item as individually scored.
    await page.locator('#nihss-consciousness input:checked').click({ force: true });
    await expect.poll(() => page.locator('#nihss-consciousness .nihss-choice').innerText()).toBe('0 · Alert');
    expect((await accessible(page, '#nihss-consciousness input:checked')).description).toBe('');
    expect(await page.locator('#nihss-consciousness .sr-only').count()).toBe(0);
  });
});

describe('a finished worksheet carries its score while collapsed (a11y-collapsed-worksheet-score-hidden)', { timeout: 60000 }, () => {
  let page, script;
  const caseState = () => ({ context: 'acute', note: { diagnosisCategory: 'tia', age: '70', sex: 'M', presentingBP: '150/95', premorbidMRS: '0' }, gcs: {}, dapt: {}, aspects: '', pcAspects: '', supplementary: {} });
  const completedAbcd2 = () => Object.entries({ tiaConfirmed: true, initialSystolic: '150', initialDiastolic: '95', clinicalFeatures: 'speech', duration: '10to59', diabetes: true })
    .reduce((state, [key, value]) => updateSupplementaryField(state, 'abcd2', key, value), caseState());
  beforeAll(async () => {
    script = await bundle(`
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      import SupplementaryCalculators from './src/components/SupplementaryCalculators.jsx';
      import { calculatorDefinitions } from './src/supplementary-calculator-definitions.js';
      const root = createRoot(document.getElementById('root'));
      const draw = () => root.render(<SupplementaryCalculators definitions={calculatorDefinitions} state={window.model} tool={window.tool} update={() => {}} />);
      window.renderTools = (state, tool) => { window.model = state; window.tool = tool; flushSync(draw); };
    `);
  }, 120000);
  beforeEach(async () => {
    page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(10000);
    await page.setContent('<div id="root"></div>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
  });
  afterEach(async () => { await page?.close(); });

  it('puts the collapsed card’s score in its accessible name, as the eye reads it', async () => {
    expect(supplementaryResult(completedAbcd2(), 'abcd2')).toEqual({ score: 5, max: 7 });
    await page.evaluate(state => window.renderTools(state), completedAbcd2());
    const card = page.locator('#calc-abcd2');
    expect(await card.evaluate(node => node.open)).toBe(false);
    // The eye reads the figure beside the name; the ear gets both in the summary's one name, with the
    // colon that separates them. Spacing around it is the summary's flex layout, so it is not compared.
    expect((await card.locator('> summary').innerText()).replace(/\s+/g, '')).toBe('ABCD²:5/7');
    expect((await accessible(page, '#calc-abcd2 > summary')).name.replace(/\s+/g, '')).toBe('ABCD²:5/7');
    // The worksheet's own name stays the heading's name.
    expect(await accessible(page, '#calc-abcd2 .calc-summary-name')).toMatchObject({ name: 'ABCD²' });
    expect(await card.locator('.calc-summary-score').getAttribute('aria-hidden')).toBe(null);
  });

  it('does not announce the score twice once the card is open', async () => {
    await page.evaluate(state => window.renderTools(state, 'abcd2'), completedAbcd2());
    const card = page.locator('#calc-abcd2');
    expect(await card.evaluate(node => node.open)).toBe(true);
    // shell.css hides the summary score when open; the body's role=status Result carries the figure instead.
    expect(await card.locator('.calc-summary-score').evaluate(node => getComputedStyle(node).display)).toBe('none');
    expect(await accessible(page, '#calc-abcd2 > summary')).toMatchObject({ name: 'ABCD²' });
    expect(await card.getByRole('status').first().innerText()).toContain('5/7');
  });

  it('shows no score on a worksheet that is not finished', async () => {
    await page.evaluate(state => window.renderTools(state), caseState());
    for (const id of ['abcd2', 'chadsvasc']) expect(await page.locator(`#calc-${id} .calc-summary-score`).count()).toBe(0);
    expect(await accessible(page, '#calc-abcd2 > summary')).toMatchObject({ name: 'ABCD²' });
  });
});

describe('a surface change announces the surface (a11y-route-change-silent)', { timeout: 90000 }, () => {
  let files, reference, context, page;
  beforeAll(async () => {
    const outdir = path.join(root, '.assistive-semantics-test');
    const result = await build({
      absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
      outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
      inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
      define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent',
    });
    files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
    reference = read('data/clinical-reference.json');
  }, 180000);
  afterEach(async () => { await context?.close(); context = null; });

  const nav = label => page.locator('nav[aria-label="Primary navigation"] a', { hasText: label });
  const announced = () => page.locator('#app-surface-status').textContent();
  async function open(hash = '#/encounter') {
    context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.route(`${ORIGIN}**`, route => {
      const relative = new URL(route.request().url()).pathname.slice(1);
      if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
      if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
      if (relative === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: reference });
      if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
      return route.fulfill({ status: 404, body: 'Not found' });
    });
    await page.goto(`${ORIGIN}${hash}`);
    await page.locator('#input-age').waitFor({ state: 'attached' });
  }

  it('writes the new page name to a polite region the page carried from the start', async () => {
    await open('#/encounter');
    // Registered before it has anything to say: a region inserted with its text often is not announced.
    expect(await page.locator('#app-surface-status').evaluate(node => [node.getAttribute('role'), node.className, node.textContent])).toEqual(['status', 'sr-only', '']);
    await nav('Trials').click();
    await expect.poll(announced).toBe('Trials');
    // The nav keeps focus, which is why the announcement is the only confirmation there is.
    expect(await page.evaluate(() => [document.activeElement.tagName, document.activeElement.textContent])).toEqual(['A', 'Trials']);
    expect(await page.evaluate(() => document.title)).toBe('Stroke · Trials');
    await nav('Calculators').click();
    await expect.poll(announced).toBe('Calculators');
    await nav('Encounter').click();
    await expect.poll(announced).toBe('Encounter workspace');
  });

  it('stays silent when the main landmark takes focus and names the surface itself', async () => {
    await open('#/encounter');
    await page.locator('#input-age').focus();
    await page.evaluate(() => { location.hash = '#/trials'; });
    await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe('workspace-main');
    expect(await page.locator('#workspace-main').getAttribute('aria-label')).toBe('Trials');
    expect(await announced()).toBe('');
  });

  it('says nothing on a route that only moves within the surface', async () => {
    await open('#/encounter');
    await nav('Trials').click();
    await expect.poll(announced).toBe('Trials');
    await page.evaluate(() => { location.hash = '#/trials/database'; });
    await page.locator('#trials-database-panel input[type="search"]').waitFor();
    // Still the Trials surface: the sub-view reports itself, so the region is left as it is rather than
    // repeating the surface or cancelling an announcement still being read.
    expect(await announced()).toBe('Trials');
    expect(await page.evaluate(() => document.title)).toBe('Stroke · Trial database');
  });
});
