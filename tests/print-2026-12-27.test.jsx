// Printing (2026-12-27), synthetic data only. What reaches the printer is the clinical artefact: these tests drive a real headless Chromium through
// page.emulateMedia({ media: 'print' }) + page.pdf() and read the text, the page it fell on and where on that page it
// was drawn back out of the PDF (tests/print-pdf.mjs). Expected values come from the stored
// study profiles and from the stated printing rules — "the criteria the clinician is reading are on the paper", "no
// line is drawn outside the page box", "no line is printed twice" — never from a pinned page count or pixel.
//
// Every surface is also checked on screen at the default text size in the same run: a print fix that moves the screen
// is a defect of its own, so no surface may gain a sideways scrollbar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';
import { readPrintedPages, printedText, printedHas, printedHolds, squash } from './print-pdf.mjs';
import { eligibilityTables } from '../src/evidence/eligibilityTables.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
// Half an inch all round, as a browser's own default print margin.
const MARGIN = { top: '0.5in', right: '0.5in', bottom: '0.5in', left: '0.5in' };
const PAPERS = [['US Letter portrait', { format: 'Letter' }], ['US Letter landscape', { format: 'Letter', landscape: true }],
  ['A4 portrait', { format: 'A4' }], ['A4 landscape', { format: 'A4', landscape: true }]];

let browser, files, css, context, page;

beforeAll(async () => {
  const outdir = path.join(root, '.print-2026-12-27-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')],
    charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 240000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const shell = '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>';
const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));

async function open(hash, { viewport = { width: 1280, height: 1000 } } = {}) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', locale: 'en-US' });
  page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: shell });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: read('data/clinical-reference.json') });
    if (relative.endsWith('.woff2')) return route.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(root, relative)) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'attached' });
  // Every surface is a lazy chunk: printing its placeholder prints nothing.
  await page.waitForFunction(() => !/Loading (trials|evidence|calculators|install)/i.test(document.body.innerText));
  await fontsApplied(page);
  await settle();
}

// What the printer produces, as pages of text with each line's place on the paper.
async function printed(options = {}) {
  await page.emulateMedia({ media: 'print' });
  const buffer = await page.pdf({ printBackground: true, margin: MARGIN, ...options });
  await page.emulateMedia({ media: null });
  await settle();
  return readPrintedPages(buffer);
}

// A page that ends with a heading and leaves what it introduces to the next page.
const strandedHeadings = (pages, headings) => pages.slice(0, -1).map(sheet => {
  const last = squash(sheet.lines.at(-1)?.text || '');
  return last && headings.has(last) ? `page ${sheet.number} ends with "${last}"` : null;
}).filter(Boolean);
// Every heading whose content the paper carries: a closed disclosure introduces nothing.
const headingsOn = async () => new Set(await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, legend, details[open] > summary')]
  .map(node => (node.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean)));

/* ── the screen, unmoved ────────────────────────────────────────────────────────────────────────────────────────── */

const sideways = () => page.evaluate(() => {
  const scroller = document.scrollingElement || document.documentElement;
  return scroller.scrollWidth - scroller.clientWidth > 1;
});

describe('Trials -> Tables: the eligibility criteria reach the paper (PRINT-01)', () => {
  const table = eligibilityTables.find(entry => entry.category === 'ischemic' && entry.phase === 'acute');
  const study = table.trials.find(entry => entry.acronym === 'STEP');
  it('prints the inclusion and exclusion criteria at every paper size, not a bare count of them', async () => {
    await open('#/trials/tables');
    // What the clinician is reading on screen.
    const onScreen = await page.evaluate(() => document.body.innerText);
    expect(onScreen).toContain('Inclusion criteria');
    expect(squash(onScreen)).toContain(squash(study.exclusions[2]));
    for (const [paper, options] of PAPERS) {
      const pages = await printed(options);
      // Before this fix the card branch printed at every width below 1024 px — US Letter in both orientations and A4
      // portrait — and each study came out as "Criteria: 6 inclusion · 10 exclusion" with its criteria nowhere.
      expect(printedHas(pages, 'Inclusion criteria'), `${paper}: no inclusion column`).toBe(true);
      expect(printedHas(pages, 'Exclusion criteria'), `${paper}: no exclusion column`).toBe(true);
      // Every criterion of every study on the table, not one probe: a column of the table is narrow and the text is
      // read in the order the browser drew it (print-pdf.mjs).
      const absent = table.trials.flatMap(trial => [...trial.eligibility, ...trial.exclusions]
        .filter(line => !printedHolds(pages, line)).map(line => `${trial.acronym}: ${line.slice(0, 48)}`));
      expect(absent, `${paper}: criteria missing from the printout`).toEqual([]);
      expect(printedHolds(pages, study.exclusions[2]), `${paper}: ${study.acronym} seizure exclusion missing`).toBe(true);
      expect(printedText(pages), `${paper}: criteria replaced by a count`)
        .not.toContain(`Criteria: ${study.eligibility.length} inclusion`);
    }
    expect(await sideways()).toBe(false);
  }, 240000);
});

describe('Evidence and Calculators: printing does not close what the clinician opened (PRINT-04)', () => {
  const openSources = () => page.evaluate(() => [...document.querySelectorAll('details[open] > summary')].map(node => (node.textContent || '').trim()).filter(text => /^Sources \(/.test(text)));
  it('keeps the sources open across a print, and prints the same document twice', async () => {
    await open('#/evidence/acute-reperfusion');
    await page.evaluate(() => { for (const summary of document.querySelectorAll('.reference-sources > summary')) summary.click(); });
    await settle();
    const before = await openSources();
    expect(before.length, 'no sources disclosure opened').toBeGreaterThan(0);
    const first = await printed({ format: 'Letter' });
    // Chrome lays print out at the paper width, which crosses the 1100 px pane breakpoint: the branch swap used to
    // remount the cards and close every sources and provenance list with them.
    expect(await openSources(), 'printing closed the sources').toEqual(before);
    const second = await printed({ format: 'Letter' });
    expect(printedText(second).length, 'the second print is a different document').toBe(printedText(first).length);
    expect(printedHas(first, 'Source provenance'), 'the opened sources are not on the paper').toBe(true);
  }, 240000);

  it('keeps them open across a resize over the pane breakpoint', async () => {
    await open('#/evidence/acute-reperfusion');
    await page.evaluate(() => { for (const summary of document.querySelectorAll('.reference-sources > summary')) summary.click(); });
    await settle();
    const before = await openSources();
    await page.setViewportSize({ width: 700, height: 1000 });
    await settle();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await settle();
    expect(await openSources(), 'a resize closed the sources').toEqual(before);
  }, 240000);

  it('keeps a worksheet\'s Source / limits open across a resize over the breakpoint', async () => {
    await open('#/tools');
    await page.evaluate(() => document.querySelector('.calc-card .source-limits > summary')?.click());
    await settle();
    const opened = () => page.evaluate(() => [...document.querySelectorAll('.source-limits[open]')].length);
    expect(await opened(), 'no Source / limits opened').toBeGreaterThan(0);
    const before = await opened();
    await page.setViewportSize({ width: 700, height: 1000 });
    await settle();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await settle();
    expect(await opened(), 'a resize closed Source / limits').toBe(before);
  }, 240000);
});

describe('printing with the search dialog open (PRINT-07)', () => {
  it('prints the page behind the dialog, not the dialog on every page', async () => {
    await open('#/tools');
    await page.keyboard.press('Control+k');
    await settle();
    await page.keyboard.type('thrombolysis');
    await page.waitForFunction(() => document.querySelectorAll('.quick-search__option').length > 0);
    await settle();
    expect(await page.evaluate(() => !!document.querySelector('dialog.quick-search[open]')), 'the dialog did not open').toBe(true);
    for (const [paper, options] of [['A4 portrait', { format: 'A4' }], ['US Letter portrait', { format: 'Letter' }]]) {
      const pages = await printed(options);
      // The dialog is painted in the top layer, so it used to reprint over every page, its result list cut off at its
      // own height cap and its typed query missing from page two on.
      for (const sheet of pages) {
        expect(sheet.text, `${paper} page ${sheet.number}: the dialog printed`).not.toMatch(/move · Enter open · Esc close/);
        expect(sheet.text, `${paper} page ${sheet.number}: the dialog printed`).not.toContain('Close search');
      }
      expect(printedHas(pages, 'Calculators'), `${paper}: the page behind the dialog did not print`).toBe(true);
    }
    // Closing the dialog leaves the screen as it was.
    await page.keyboard.press('Escape');
    await settle();
    expect(await sideways()).toBe(false);
  }, 240000);
});

describe('a heading is not left at the foot of a page (PRINT-08)', () => {
  it('keeps every heading with what it introduces, on Evidence, Trials and Calculators', async () => {
    const surfaces = [['an Evidence topic', '#/evidence/acute-reperfusion'], ['Trials -> Database', '#/trials/database'], ['Calculators', '#/tools']];
    for (const [name, hash] of surfaces) {
      await open(hash);
      const headings = await headingsOn();
      const pages = await printed({ format: 'Letter' });
      expect(pages.length, `${name}: nothing printed`).toBeGreaterThan(1);
      expect(strandedHeadings(pages, headings), `${name}: a heading was left at the foot of a page`).toEqual([]);
      await context.close(); context = null;
    }
  }, 300000);
});
