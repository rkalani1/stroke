// Printing (2026-12-27), synthetic data only. A note goes into a chart and a card is carried, so what reaches the
// printer is the clinical artefact: these tests drive a real headless Chromium through
// page.emulateMedia({ media: 'print' }) + page.pdf() and read the text, the page it fell on and where on that page it
// was drawn back out of the PDF (tests/print-pdf.mjs). Expected values come from the entries made, from the stored
// study profiles and from the stated printing rules — "the criteria the clinician is reading are on the paper", "no
// line is drawn outside the page box", "no line is printed twice" — never from a pinned page count or pixel.
//
// Every surface is also checked on screen at the default text size in the same run: a print fix that moves the screen
// is a defect of its own, so the print-only copies must have no box on screen and no surface may gain a sideways
// scrollbar. The Protocols surface is not touched here; its print rules are locked and unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';
import { readPrintedPages, printedText, printedHas, printedHolds, squash } from './print-pdf.mjs';
import { newEncounter, buildSummary } from '../src/workspace-state.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { eligibilityTables } from '../src/evidence/eligibilityTables.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const VERSION = /const APP_VERSION = '([^']+)'/.exec(read('src/app.jsx'))[1];
const DAY = '2026-12-27', NOW = new Date(`${DAY}T11:30:00`).getTime();
// Half an inch all round, as a browser's own default print margin: the page box is what a line may not be drawn past.
const MARGIN_PT = 36, MARGIN = { top: '0.5in', right: '0.5in', bottom: '0.5in', left: '0.5in' };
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

// `kept` seeds the opt-in copy this tab restores on load (encounter-persistence.js), which is how an encounter with
// entries is put in front of the page without typing into 35 fields.
async function open(hash, { viewport = { width: 1280, height: 1000 }, kept } = {}) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', locale: 'en-US' });
  // The window name and the unspent claim go with the copy: a copy that cannot present both is another window's to
  // take and is discarded (encounter-persistence.js, TAB-01).
  if (kept) await context.addInitScript(payload => {
    try {
      localStorage.setItem('stroke.v7.keepEncounter', '1');
      localStorage.setItem('stroke.v7.encounterClaim.print-window', JSON.stringify({ claim: 'print-claim', at: Date.now() }));
      sessionStorage.setItem('stroke.v7.tab', 'print-window');
      sessionStorage.setItem('stroke.v7.encounter', payload);
    } catch { /* storage unavailable */ }
  }, JSON.stringify({ version: VERSION, savedAt: NOW, tab: 'print-window', claim: 'print-claim', state: kept }));
  // The encounter is dated on the test day, so the page's clock stays there: on any later day its window has closed.
  await context.clock.setFixedTime(NOW);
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
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  // Every surface but the Encounter is a lazy chunk: printing its placeholder prints nothing.
  await page.waitForFunction(() => !/Loading (trials|evidence|calculators|protocols|encounter|install)/i.test(document.body.innerText));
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

// A line of text drawn past the top or the bottom of the page box. Chrome fragments a form control's inner box without
// honouring its line boxes, which is how one line came out as cut glyph tops at the foot of a page and again, in full,
// above the next page's top margin.
const outsideThePage = pages => pages.flatMap(sheet => sheet.lines
  .filter(line => line.top > sheet.height - MARGIN_PT + 1 || line.bottom < MARGIN_PT - 1)
  .map(line => `page ${sheet.number}: "${line.text.slice(0, 48)}" at y ${line.y.toFixed(1)}`));

// A page whose last line is printed again at the top of the next.
const printedTwice = pages => pages.slice(1).map((sheet, index) => {
  const before = squash(pages[index].lines.at(-1)?.text || '').replace(/\s/g, '');
  const after = squash(sheet.lines[0]?.text || '').replace(/\s/g, '');
  if (!before || !after || before.length < 10) return null;
  return before === after || after.startsWith(before) || before.startsWith(after) ? `pages ${index + 1}/${index + 2}: "${pages[index].lines.at(-1).text.slice(0, 48)}"` : null;
}).filter(Boolean);

// A page that ends with a heading and leaves what it introduces to the next page.
const strandedHeadings = (pages, headings) => pages.slice(0, -1).map(sheet => {
  const last = squash(sheet.lines.at(-1)?.text || '');
  return last && headings.has(last) ? `page ${sheet.number} ends with "${last}"` : null;
}).filter(Boolean);
// Every heading whose content the paper carries. A disclosure summary counts only where its content prints — open, or
// opened for print because it holds an entry; a collapsed section that prints nothing introduces nothing, so its
// summary at the foot of a page strands no reader.
const headingsOn = async () => new Set(await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, legend, details[open] > summary, details:has([data-filled]) > summary')]
  .map(node => (node.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean)));

/* ── the encounter put in front of the page ─────────────────────────────────────────────────────────────────────── */

const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
// Acute ischemic stroke, LKW 08:00 on the test day, every core entry recorded and both decisions Recommended.
function encounter(patch = {}) {
  const blank = newEncounter();
  return {
    ...blank, nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
    note: { ...blank.note, diagnosisCategory: 'ischemic', age: '72', sex: 'F', weight: '80', premorbidMRS: '0',
      lkwDate: DAY, lkwTime: '08:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent',
      disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', tnkContraindicationChecklist: allNo,
      ivtContraindicationsReviewed: true, ...patch.note },
    decisions: { ...blank.decisions, ivt: 'Recommended', evt: 'Recommended', ...patch.decisions },
    actions: { ...blank.actions, disposition: 'Admission', ...patch.actions },
    details: { ...blank.details, ...patch.details }
  };
}
const withNote = state => ({ ...state, draft: { text: buildSummary(state, NOW), revision: state.revision, stale: false } });
// A monitoring record long enough to cross page breaks: a routine one runs to several hundred words.
const longRecord = Array.from({ length: 14 }, (_, index) =>
  `Interval ${index + 1}: neurological examination unchanged, blood pressure within the documented target, no new headache, no vomiting, no neurological decline, airway patent and no tongue or lip swelling recorded at the bedside by the covering nurse and reviewed by the stroke team.`).join(' ');

/* ── the screen, unmoved ────────────────────────────────────────────────────────────────────────────────────────── */

// Nothing added for paper may have a box on screen, and no surface may gain a sideways scrollbar.
const screenUntouched = () => page.evaluate(() => {
  const painted = [...document.querySelectorAll('.print-copy, .print-only, .encounter-print-sheet')]
    .filter(node => node.getClientRects().length > 0)
    .map(node => node.className + ' «' + (node.textContent || '').trim().slice(0, 32) + '»');
  const scroller = document.scrollingElement || document.documentElement;
  return { painted, sideways: +(scroller.scrollWidth - scroller.clientWidth).toFixed(1) > 1, copies: document.querySelectorAll('.print-copy').length };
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
    expect(await screenUntouched()).toMatchObject({ painted: [], sideways: false });
  }, 240000);
});

describe('the Encounter: a note long enough to cross a page break (PRINT-02)', () => {
  it('prints every narrative field between its lines, with nothing drawn outside the page', async () => {
    // No generated note here, so the form itself prints: the monitoring record is a text area, and a text area that
    // crosses a page break used to print a band of cut glyph tops and then the same line again above the next page.
    const kept = encounter({ actions: { disposition: 'Admission', monitoring: longRecord } });
    for (const [paper, options] of [['US Letter portrait', { format: 'Letter' }], ['A4 portrait', { format: 'A4' }]]) {
      await open('#/encounter', { kept });
      const pages = await printed(options);
      expect(pages.length, `${paper}: nothing printed`).toBeGreaterThan(1);
      expect(outsideThePage(pages), `${paper}: text drawn outside the page box`).toEqual([]);
      expect(printedTwice(pages), `${paper}: a line printed on two pages`).toEqual([]);
      // The record itself is on the paper, whole.
      expect(printedHas(pages, 'Interval 1: neurological examination unchanged'), `${paper}: record missing`).toBe(true);
      expect(printedHas(pages, 'Interval 14: neurological examination unchanged'), `${paper}: record truncated`).toBe(true);
      await context.close(); context = null;
    }
  }, 240000);

  it('shows the clinician the text area, not the copy printing uses', async () => {
    await open('#/encounter', { kept: encounter({ actions: { disposition: 'Admission', monitoring: longRecord } }) });
    const state = await screenUntouched();
    expect(state).toMatchObject({ painted: [], sideways: false });
    expect(state.copies, 'no print copies rendered').toBeGreaterThan(0);
    // The record is announced once: the copy is aria-hidden and the text area carries the label.
    expect(await page.evaluate(() => [...document.querySelectorAll('.print-copy')].every(node => node.getAttribute('aria-hidden') === 'true'))).toBe(true);
  }, 240000);
});

describe('an encounter restored after a reload (PRINT-03)', () => {
  const marker = 'RESTOREMARKER 8812 hypertension, prior TIA 2024';
  it('prints what a collapsed section holds instead of its heading alone', async () => {
    await open('#/encounter', { kept: encounter({ note: { chiefComplaint: marker } }) });
    // The restore closes every section again while the values stay in state, which is the state this tests.
    expect(await page.evaluate(() => !!document.querySelector('[data-restored-encounter]')), 'not restored').toBe(true);
    expect(await page.evaluate(text => [...document.querySelectorAll('input')].some(field => field.value.includes(text)), '8812'), 'value lost on restore').toBe(true);
    // The section holding it is closed, which is the state printing used to lose.
    expect(await page.evaluate(text => [...document.querySelectorAll('details')].some(node => !node.open
      && [...node.querySelectorAll('input, textarea')].some(field => field.value.includes(text))), '8812'), 'the entry is not inside a collapsed section').toBe(true);
    const pages = await printed({ format: 'Letter' });
    expect(printedHas(pages, marker), 'the entry is nowhere in the printout').toBe(true);
    expect(printedHas(pages, 'Chief complaint'), 'the entry prints without its label').toBe(true);
    // The heading no longer runs straight into the next section with nothing under it.
    expect(printedText(pages)).not.toMatch(/History & note details\s*\n\s*Consultation & symptom course/);
  }, 240000);

  it('leaves a section that holds nothing collapsed, with its chevron', async () => {
    await open('#/encounter', { kept: encounter({ note: { chiefComplaint: marker } }) });
    const pages = await printed({ format: 'Letter' });
    // Source / limits is reference text, not an entry: opening it on paper would add pages and no record.
    expect(printedHas(pages, 'Cockcroft & Gault'), 'a reference block was opened for print').toBe(false);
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

describe('the printed Encounter does not point at the case bar (PRINT-05)', () => {
  it('prints the window verdict and the time left where the screen points at the bar', async () => {
    const kept = encounter({ note: { lkwDate: DAY, lkwTime: '08:00' } });
    await open('#/encounter', { kept });
    const pill = await page.evaluate(() => document.querySelector('.case-bar__window')?.textContent?.replace(/[\s\u00a0]+/g, ' ').trim() || '');
    expect(pill, 'no window pill on the case bar').toMatch(/ in \d/);
    // On screen the sentence still sends the reader to the bar beside it.
    expect(await page.evaluate(() => document.body.innerText)).toContain('Remaining time is on the case bar');
    const pages = await printed({ format: 'Letter' });
    // The print block hides the case bar, so on paper the sentence has to carry the verdict itself.
    expect(printedText(pages), 'the paper still points at a bar that is not on it').not.toContain('Remaining time is on the case bar');
    expect(printedHas(pages, pill.split(/\s+/).slice(0, 3).join(' ')), `the window verdict "${pill}" is not on the paper`).toBe(true);
  }, 240000);
});

describe('a generated note prints on its own pages (PRINT-06)', () => {
  it('prints the note, with the case it belongs to, and not the form it came from', async () => {
    const state = withNote(encounter());
    await open('#/encounter', { kept: state });
    expect(await page.evaluate(() => !!document.querySelector('textarea[data-generated-note]')), 'no note on the page').toBe(true);
    for (const [paper, options] of PAPERS) {
      const pages = await printed(options);
      const first = pages[0].text;
      // The note used to start on page 18 of 18, after the select boxes, the Yes/No pairs and the NIHSS item list.
      expect(squash(first), `${paper}: the note does not start on page 1`).toContain(squash(state.draft.text.slice(0, 60)));
      expect(squash(printedText(pages)), `${paper}: the note is cut short`).toContain(squash(state.draft.text.slice(-60)));
      // The identifying line the case bar carries, since the case bar does not print.
      expect(printedHas(pages, 'Ischemic'), `${paper}: the sheet does not say which case`).toBe(true);
      // None of the form.
      expect(printedText(pages), `${paper}: the form printed too`).not.toContain('Review contraindications & concerns');
      expect(printedText(pages), `${paper}: the form printed too`).not.toContain('Documentation format');
    }
  }, 240000);

  it('prints the form, not a note, while the preview is stale', async () => {
    const state = withNote(encounter());
    await open('#/encounter', { kept: { ...state, draft: { ...state.draft, stale: true } } });
    const pages = await printed({ format: 'Letter' });
    expect(printedHas(pages, 'Review contraindications & concerns'), 'the form was hidden with no note to show').toBe(true);
    expect(await screenUntouched()).toMatchObject({ painted: [], sideways: false });
  }, 240000);
});

describe('printing with the search dialog open (PRINT-07)', () => {
  it('prints the page behind the dialog, not the dialog on every page', async () => {
    await open('#/encounter', { kept: encounter() });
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
      expect(printedHas(pages, 'Encounter'), `${paper}: the page behind the dialog did not print`).toBe(true);
    }
    // Closing the dialog leaves the screen as it was.
    await page.keyboard.press('Escape');
    await settle();
    expect(await screenUntouched()).toMatchObject({ painted: [], sideways: false });
  }, 240000);
});

describe('a heading is not left at the foot of a page (PRINT-08)', () => {
  it('keeps every heading with what it introduces, on the Encounter, Evidence and Trials', async () => {
    const surfaces = [['the Encounter', '#/encounter', encounter({ actions: { disposition: 'Admission', monitoring: longRecord } })],
      ['an Evidence topic', '#/evidence/acute-reperfusion', undefined],
      ['Trials -> Database', '#/trials/database', undefined]];
    for (const [name, hash, kept] of surfaces) {
      await open(hash, { kept });
      const headings = await headingsOn();
      const pages = await printed({ format: 'Letter' });
      expect(pages.length, `${name}: nothing printed`).toBeGreaterThan(1);
      expect(strandedHeadings(pages, headings), `${name}: a heading was left at the foot of a page`).toEqual([]);
      await context.close(); context = null;
    }
  }, 300000);
});
