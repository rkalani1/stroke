// Page shell, 2026-12-25: header, external links, case bar layout, More, quick search and print, in Chromium with the
// shipped fonts. Expected values come from the stated layout rules (the case bar is one row from 1024 px and two rows
// on a phone, with Copy in the first; 44 px targets; one line per external link at 360 px) and from WCAG 2.2 (1.4.3,
// 1.4.4, 1.4.10, 1.4.11, 2.4.2, 2.4.3, 2.4.7, 2.4.11), not from the implementation.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import CaseBar from '../src/components/CaseBar.jsx';
import { newEncounter } from '../src/workspace-state.js';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const NOW = new Date(2026, 9, 17, 14, 0).getTime();
let browser, files, css, context, page;

beforeAll(async () => {
  const outdir = path.join(root, '.shell-2026-12-25-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')],
    charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const html = body => `<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body>${body}</body></html>`;
async function serve(viewport, options) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', locale: 'en-US', ...options });
  page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: html('<div id="root"></div><script type="module" src="app.js"></script>') });
    if (relative === 'blank') return route.fulfill({ contentType: 'text/html', body: html('') });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: read('data/clinical-reference.json') });
    if (relative.endsWith('.woff2')) return route.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(root, relative)) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
}
async function open(hash, viewport, options) {
  await serve(viewport, options);
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  await fontsApplied(page);
}
const enlarge = percent => page.evaluate(size => { document.documentElement.style.fontSize = `${size}%`; return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); }, percent);
const box = selector => page.locator(selector).evaluate(node => { const { left, top, right, bottom, width, height } = node.getBoundingClientRect(); return { left, top, right, bottom, width, height }; });
const focused = () => page.evaluate(() => document.activeElement.id);
const style = (selector, property) => page.locator(selector).first().evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
// WCAG contrast ratio of two computed colours.
const contrast = (...colours) => { const [a, b] = colours.map(colour => colour.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).map(([r, g, b]) => .2126 * r + .7152 * g + .0722 * b).sort((x, y) => y - x); return (a + .05) / (b + .05); };
const field = label => page.locator('#tabpanel-encounter').getByLabel(label, { exact: true }).first();

describe('case bar layout', { timeout: 60000 }, () => {
  const vitals = { age: '71', sex: 'F', weight: '82', presentingBP: '196/104', glucose: '142', lkwDate: '2026-10-17', lkwTime: '12:20' };
  const encounter = ({ note, ...rest }) => { const base = newEncounter(); return { ...base, ...rest, note: { ...base.note, ...vitals, ...note }, actions: { ...base.actions, ...rest.actions }, timeline: { ...base.timeline, ...rest.timeline } }; };
  const alteplase = { drug: 'Alteplase', nihssSource: 'reported', reportedNihss: '21', actions: { administered: true, administrationTime: '2026-10-17T12:50', agentConfirmed: 'Alteplase', administeredDose: '73.8' }, timeline: { arrival: '2026-10-17T11:35' } };
  // The widest realistic bars: a held dose beside a running door clock; a partial NIHSS with flagged three-digit
  // values; an estimated weight; unknown onset, also on an anticoagulant; alteplase given; a post-lytic hemorrhage.
  const STATES = {
    held: encounter({ note: { diagnosisCategory: 'ischemic' }, timeline: { arrival: '2026-10-17T13:15' } }),
    partial: encounter({ note: { diagnosisCategory: 'ischemic', age: '103', weight: '142.5', presentingBP: '205/118', glucose: '412' }, nihss: { consciousness: 'Drowsy (1)', loc_questions: 'One correct (1)' } }),
    estimated: encounter({ drug: 'Alteplase', note: { diagnosisCategory: 'ischemic', presentingBP: '172/94', weight: '102', lastDOACType: 'none' }, nihssSource: 'reported', reportedNihss: '22', details: { weightEstimated: 'yes' }, timeline: { arrival: '2026-10-17T13:15' } }),
    discovery: encounter({ note: { diagnosisCategory: 'ischemic', lkwUnknown: true, discoveryDate: '2026-10-17', discoveryTime: '12:45' } }),
    'discovery on apixaban': encounter({ note: { diagnosisCategory: 'ischemic', lkwUnknown: true, discoveryDate: '2026-10-17', discoveryTime: '12:45', lastDOACType: 'apixaban' } }),
    given: encounter({ ...alteplase, note: { diagnosisCategory: 'ischemic', lkwTime: '10:20', lastDOACType: 'none' } }),
    'post-lytic ICH': encounter({ ...alteplase, note: { diagnosisCategory: 'ich', lkwTime: '10:20', lastDOACType: 'apixaban' }, gcs: { eye: '3', verbal: '4', motor: '5' } })
  };
  // The bar alone; its invisible tap areas are left out, so a cell's scroll width is that of its text.
  const show = async (state, stacked, extra = '') => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try { return await page.evaluate(async ([bar, css]) => { document.body.innerHTML = `<style>.case-bar ::before { content: none !important; } ${css}</style><div class="workspace-shell">${bar}</div>`; await document.fonts.ready; }, [renderToStaticMarkup(<CaseBar state={state} stacked={stacked} documentLabel="Pulsara summary" blocked={0} onCopy={() => {}} copyStatus="" onFocusEncounter={() => {}} />), extra]); } finally { vi.useRealTimers(); quiet.mockRestore(); }
  };
  // Shown texts that leave the bar or cover one another, as pairs; empty when everything is readable.
  const collisions = () => page.evaluate(() => {
    const bar = document.querySelector('.case-bar').getBoundingClientRect(), found = [], shown = [];
    for (const node of document.querySelectorAll('.case-bar :is(.case-bar__dx, .case-bar__badge, .case-bar__item, .case-bar__link, .case-bar__copy)')) {
      const { left, top, right, bottom, width } = node.getBoundingClientRect();
      if (!width) continue;
      const name = node.textContent.slice(0, 20);
      if (left < bar.left || right > bar.right || top < bar.top || bottom > bar.bottom || node.scrollWidth > node.clientWidth + 1) found.push(name);
      for (const other of shown) if (left < other.right && right > other.left && top < other.bottom - 1 && bottom > other.top + 1) found.push(`${other.name} / ${name}`);
      shown.push({ name, left, top, right, bottom });
    }
    return found;
  });

  for (const width of [1024, 1231, 1232, 1440]) it(`is one row at ${width} px in every state`, async () => {
    await serve({ width, height: 800 });
    await page.goto(`${ORIGIN}blank`);
    for (const [name, state] of Object.entries(STATES)) {
      await show(state, false);
      expect((await box('.case-bar')).height, name).toBeLessThanOrEqual(58);
      expect(await collisions(), name).toEqual([]);
      expect(await page.locator('.case-bar__copy').innerText(), name).toMatch(/^Copy note/);
    }
  });

  for (const width of [320, 360, 390, 820]) it(`keeps Copy in the first row above the measurements at ${width} px`, async () => {
    await serve({ width, height: 844 });
    await page.goto(`${ORIGIN}blank`);
    for (const [name, state] of Object.entries(STATES)) {
      await show(state, true);
      const [dx, copy, items] = [await box('.case-bar__dx'), await box('.case-bar__copy'), await box('.case-bar__items')];
      // Only on a 320 px screen does an anticoagulant beside a discovery time leave Copy no room there.
      if (width > 320 || name !== 'discovery on apixaban') expect(copy.top < dx.bottom && copy.bottom > dx.top && copy.left > dx.right, name).toBe(true);
      expect(items.top, name).toBeGreaterThanOrEqual(copy.bottom);
      expect(await collisions(), name).toEqual([]);
      // Two rows, taller by the lines a hold reason or a dose range wraps to (a third row starts at 113 px); only a
      // 320 px screen and the hemorrhage's eighth value take a third row.
      if (width > 320 && name !== 'post-lytic ICH') expect((await box('.case-bar')).height, name).toBeLessThanOrEqual(107);
      // The dose and the door time share a row, wherever it is.
      const [dose, door] = await page.locator('.case-bar__treatment > *').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().top));
      if (door !== undefined) expect(Math.abs(dose - door), name).toBeLessThan(3);
    }
  });

  it('keeps every text of the bar apart when the reader widens the text spacing (WCAG 1.4.12)', async () => {
    for (const width of [360, 820, 1024, 1440]) {
      await serve({ width, height: 844 });
      await page.goto(`${ORIGIN}blank`);
      for (const [name, state] of Object.entries(STATES)) {
        await show(state, width < 1024, '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }');
        expect(await collisions(), `${name}, ${width} px`).toEqual([]);
      }
      await context.close();
    }
  });

  it('says that alteplase was given, on a phone in the line with the dose', async () => {
    for (const width of [390, 820, 1100]) {
      await serve({ width, height: 844 });
      await page.goto(`${ORIGIN}blank`);
      await show(STATES.given, width < 1024);
      const cell = page.locator('.case-bar__treatment > *').first();
      expect((await cell.innerText()).replace(/\s+/g, ' '), `${width} px`).toMatch(width === 390 ? /ALTEPLASE 12:50 PM 73\.8 mg given/ : /ALTEPLASE GIVEN 12:50 PM 73\.8 mg/);
      expect(await page.getByRole('link', { name: /^Alteplase given 12:50 PM.*Open in Encounter/ }).count()).toBe(1);
      await context.close();
    }
  });

  it('shows age and sex beside an exposure badge where they fit, and drops them before the diagnosis or Copy', async () => {
    const seen = () => page.locator('.case-bar__dx').evaluate(link => {
      const row = link.firstElementChild.getBoundingClientRect(), text = document.createRange();
      return [link.firstElementChild.firstChild, link.querySelector('.case-bar__demo')].map(node => { text.selectNodeContents(node); const { left, right, top } = text.getBoundingClientRect(); return left >= row.left - 1 && right <= row.right + 1 && top < row.bottom - 1; });
    });
    await serve({ width: 390, height: 844 });
    await page.goto(`${ORIGIN}blank`);
    await show(STATES['post-lytic ICH'], true);
    expect(await seen()).toEqual([true, true]);
    await page.setViewportSize({ width: 320, height: 640 });
    await show(STATES.discovery, true);
    expect(await seen()).toEqual([true, false]);
    expect((await box('.case-bar__copy')).top).toBeLessThan((await box('.case-bar__dx')).bottom);
  });

  it('shows a held dose with its whole reason, and opens the exposure field from another surface', async () => {
    await open('#/encounter', { width: 390, height: 844 });
    await field('Working diagnosis').selectOption('ischemic');
    await page.evaluate(() => { location.hash = '#/trials'; });
    await page.locator('.trials-surface').first().waitFor();
    const held = page.locator('.case-bar').getByRole('link', { name: /IVT dose/ });
    // 2026-12-27 (F2): the name carries the short wording too where the long one does not contain it, so that
    // what is on screen at narrow widths ("Wt") is part of the name (WCAG 2.5.3).
    await page.locator('.case-bar').getByRole('link', { name: /Weight\s*Wt\s*not entered\W+Open in Encounter/ }).waitFor();
    expect(await held.locator('small').innerText()).toBe('anticoagulant not assessed');
    await held.click();
    await expect.poll(focused).toBe('input-anticoagulant');
    expect((await box('#input-anticoagulant')).top).toBeGreaterThanOrEqual((await box('.case-bar')).bottom);
  });

  it('opens what an empty dose waits for: the agent, the weight, or the decision against IVT', async () => {
    await open('#/encounter', { width: 1280, height: 800 });
    await field('Working diagnosis').selectOption('ischemic');
    await field('Anticoagulant exposure').selectOption('none');
    const dose = page.locator('.case-bar').getByRole('link', { name: /dose.*Open in Encounter/i });
    await dose.click();
    expect(await focused()).toBe('calc-tnk');
    await field('Selected IV thrombolytic').selectOption('TNK');
    await dose.click();
    expect(await focused()).toBe('input-weight');
    await page.fill('#input-weight', '8.2');
    await page.locator('#input-age').focus();
    expect(await dose.innerText()).toContain('Check weight');
    await dose.click();
    expect(await focused()).toBe('input-weight');
    await field('IVT clinician decision').selectOption('Not recommended');
    await page.locator('#input-age').focus();
    await dose.click();
    expect(await focused()).toBe('input-ivt-decision');
  });

  it('opens the event timeline from the door time', async () => {
    await open('#/encounter', { width: 1280, height: 800 });
    await field('Working diagnosis').selectOption('ischemic');
    await page.getByText('Consultation timer & event timeline', { exact: true }).click();
    await field('ED arrival (local)').fill('2026-10-17T13:15');
    await page.getByText('Consultation timer & event timeline', { exact: true }).click();
    await page.evaluate(() => { location.hash = '#/evidence'; });
    await page.locator('.case-bar').getByRole('link', { name: /^Door/ }).click();
    await expect.poll(focused).toBe('event-timeline');
    expect(await page.locator('#event-timeline').evaluate(summary => summary.parentElement.open)).toBe(true);
    expect((await box('#event-timeline')).top).toBeGreaterThanOrEqual((await box('.encounter-section-nav')).bottom);
  });

  it('gives every link, value and Copy a 44 px target, on a phone and on one row', async () => {
    await open('#/encounter', { width: 390, height: 844 });
    await field('Working diagnosis').selectOption('ich');
    for (const [id, value] of [['age', '71'], ['weight', '82'], ['sbp', '210'], ['dbp', '118'], ['glucose', '142']]) await page.fill(`#input-${id}`, value);
    await field('Anticoagulant exposure').selectOption('apixaban');
    for (const width of [320, 390, 820, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForFunction(stacked => Boolean(document.querySelector('.case-bar__head .case-bar__actions')) === stacked, width < 1024);
      // Hit testing sees the invisible part of a target; rounding costs up to 1 px.
      const small = await page.evaluate(() => {
        window.scrollTo(0, 0);
        return [...document.querySelectorAll('.case-bar :is(a, button)')].filter(node => node.getBoundingClientRect().width).map(node => {
          const { left, top, width, height } = node.getBoundingClientRect(), x = left + width / 2, y = top + height / 2;
          const reach = (dx, dy) => { let n = 0; while (n < 60 && node.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += .5; return n; };
          return [node.textContent.slice(0, 20), reach(1, 0) + reach(-1, 0), reach(0, 1) + reach(0, -1)];
        }).filter(([, across, down]) => across < 43 || down < 43);
      });
      expect(small, `${width} px`).toEqual([]);
    }
  });

  for (const colorScheme of ['light', 'dark']) it(`keeps Copy and the card links legible in the ${colorScheme} theme`, async () => {
    await open('#/encounter', { width: 1280, height: 800 }, { colorScheme });
    await field('Working diagnosis').selectOption('ich');
    const bar = await style('.case-bar', 'background-color'), fill = await style('.case-bar__copy', 'background-color');
    expect(contrast(fill, bar)).toBeGreaterThanOrEqual(3);
    expect(contrast(await style('.case-bar__copy', 'color'), fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(await style('.case-bar__link', 'color'), bar)).toBeGreaterThanOrEqual(4.5);
  });

  it('moves Copy to the end of the tab order when the bar becomes one row', async () => {
    await open('#/encounter', { width: 1023, height: 800 });
    await field('Working diagnosis').selectOption('ischemic');
    const order = () => page.evaluate(() => [...document.querySelectorAll('.case-bar :is(.case-bar__copy, .case-bar__items)')].map(node => node.className));
    expect(await order()).toEqual(['case-bar__copy', 'case-bar__items']);
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect.poll(order).toEqual(['case-bar__items', 'case-bar__copy']);
  });
});

describe('header and external links', { timeout: 60000 }, () => {
  it('keeps the external links one line each in one 44 px row down to 360 px, and inside a 320 px screen', async () => {
    await open('#/encounter', { width: 360, height: 740 });
    const row = () => page.locator('.workspace-external__link').evaluateAll(links => links.map(link => {
      const { left, right, top, height } = link.getBoundingClientRect(), text = document.createRange();
      text.selectNodeContents(link);
      return { label: link.textContent, lines: text.getClientRects().length, left, right, top, height };
    }));
    for (const width of [360, 390, 820, 1440]) {
      await page.setViewportSize({ width, height: 740 });
      const links = await row();
      expect(links.map(link => link.label)).toEqual(['Telestroke Map', 'UpToDate Expert AI', 'OpenEvidence']);
      expect(links.map(link => [link.lines, link.height, link.top]), `${width} px`).toEqual(links.map(() => [1, 44, links[0].top]));
    }
    await page.setViewportSize({ width: 320, height: 640 });
    for (const link of await row()) { expect(link.height).toBeGreaterThanOrEqual(44); expect(link.left).toBeGreaterThanOrEqual(0); expect(link.right).toBeLessThanOrEqual(320); }
  });

  it('tells screen readers that the external links open a new tab', async () => {
    await open('#/encounter', { width: 390, height: 844 });
    const { nodes } = await (await context.newCDPSession(page)).send('Accessibility.getFullAXTree');
    const names = nodes.filter(node => node.role?.value === 'link').map(node => node.name.value);
    for (const label of ['Telestroke Map', 'UpToDate Expert AI', 'OpenEvidence']) expect(names).toContain(`${label} (opens in a new tab)`);
  });

  for (const colorScheme of ['light', 'dark']) it(`outlines the current docked tab, not only by its tint (${colorScheme})`, async () => {
    await open('#/encounter', { width: 390, height: 844 }, { colorScheme });
    const ring = await style('.workspace-secondary > a[aria-current="page"]', 'box-shadow');
    expect(ring).toMatch(/inset$/);
    expect(contrast(ring, await style('.workspace-secondary', 'background-color'))).toBeGreaterThanOrEqual(3);
  });

  it('lets the header and case bar scroll away in a 1440 x 900 window at 200% zoom', async () => {
    await open('#/encounter', { width: 720, height: 450 });
    await field('Working diagnosis').selectOption('ischemic');
    const pinned = () => page.evaluate(() => ['.workspace-header', '.case-bar'].map(selector => getComputedStyle(document.querySelector(selector)).position));
    expect(await pinned()).toEqual(['static', 'static']);
    await page.setViewportSize({ width: 390, height: 664 });
    expect(await pinned()).toEqual(['sticky', 'sticky']);
  });

  it('fits the search field between the name and the tabs, with text enlarged too', async () => {
    await open('#/encounter', { width: 769, height: 800 });
    for (const [width, percent] of [[769, 100], [820, 100], [1024, 100], [1440, 100], [1024, 150], [1024, 200], [1280, 150], [1280, 200], [1440, 200], [390, 200], [390, 100], [320, 100]]) {
      await page.setViewportSize({ width, height: 800 });
      await enlarge(percent);
      // The name's own text: its box could shrink under it.
      const brand = await page.locator('.workspace-brand').evaluate(node => { const text = document.createRange(); text.selectNodeContents(node); return { right: text.getBoundingClientRect().right }; });
      const search = await box('.workspace-search'), nav = await box('.workspace-secondary'), more = await box('.workspace-utilities'), header = await box('.workspace-header');
      const at = `${width} px, ${percent}% text`;
      expect(Math.min(search.width, search.height), at).toBeGreaterThanOrEqual(44);
      expect(search.left, at).toBeGreaterThanOrEqual(brand.right);
      for (const [one, next] of width > 768 ? [[search, nav], [nav, more]] : [[search, more]]) expect(one.right <= next.left || one.bottom <= next.top, at).toBe(true);
      for (const part of width > 768 ? [nav, more] : [more]) expect(part.right <= header.right && part.bottom <= header.bottom, at).toBe(true);
      // The word shows wherever it fits: on every phone, and beside the tabs from a tablet on.
      if (percent === 100) expect((await box('.workspace-search__text')).width > 1, at).toBe(width !== 769);
      await page.locator('.workspace-utilities > summary').click();
      const panel = await box('.utility-panel');
      expect(panel.left >= 0 && panel.right <= width, `More panel at ${at}`).toBe(true);
      await page.locator('.workspace-utilities > summary').click();
    }
  });

  it('keeps the header on one row when "More" carries the marker of a deferred update', async () => {
    await open('#/encounter', { width: 320, height: 640 });
    const height = async () => (await box('.workspace-header')).height, plain = {};
    const widths = [320, 390, 768, 769, 810, 900, 1024, 1440];
    for (const width of widths) { await page.setViewportSize({ width, height: 640 }); plain[width] = await height(); }
    await page.locator('.workspace-utilities > summary').evaluate(summary => summary.insertAdjacentHTML('beforeend', '<span class="workspace-utilities__badge" aria-hidden="true">Update</span>'));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 640 });
      expect(await height(), `${width} px`).toBe(plain[width]);
      const [mark, header] = [await box('.workspace-utilities__badge'), await box('.workspace-header')];
      expect(mark.left >= header.left && mark.right <= header.right && mark.top >= header.top && mark.bottom <= header.bottom, `${width} px`).toBe(true);
    }
  });

  it('keeps every docked tab label inside its fifth of the screen at 320 px and at 200% text', async () => {
    await open('#/encounter', { width: 320, height: 640 });
    const spill = () => page.locator('.workspace-secondary > a').evaluateAll(tabs => tabs.filter(tab => { const label = tab.querySelector('span').getBoundingClientRect(), cell = tab.getBoundingClientRect(); return label.left < cell.left || label.right > cell.right; }).map(tab => tab.textContent));
    expect(await spill()).toEqual([]);
    expect(await page.locator('.workspace-secondary span').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(11);
    await page.setViewportSize({ width: 390, height: 844 });
    await enlarge(200);
    expect(await spill()).toEqual([]);
  });

  it('lists the encounter controls first in More, then the app, then what only informs', async () => {
    await open('#/encounter', { width: 390, height: 844 });
    await page.locator('.workspace-utilities > summary').click();
    const panel = page.locator('.utility-panel');
    await panel.getByRole('button', { name: 'Install app', exact: true }).waitFor();
    const controls = await panel.locator('button, input, select').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label') || (node.labels?.[0] || node).textContent.trim()));
    expect(controls).toEqual(['New encounter', expect.stringMatching(/^Keep this encounter after a reload/), 'Theme', 'Install app']);
    expect(await panel.evaluate(node => node.lastElementChild.textContent)).toMatch(/Version \d+\.\d+\.\d+/);
  });
});

describe('quick search starting points', { timeout: 60000 }, () => {
  it('offers them before a search and when nothing matches, and opens one only after it is chosen', async () => {
    await open('#/encounter', { width: 1280, height: 800 });
    await page.getByRole('button', { name: /^Search/ }).click();
    const starts = page.getByRole('listbox', { name: 'Starting points', exact: true }), query = page.locator('.quick-search').getByRole('combobox');
    await starts.getByRole('option', { name: 'Dose by weight', exact: true }).waitFor();
    const names = await starts.getByRole('option').allInnerTexts();
    for (const name of ['BP targets', 'Reversal', 'IVT contraindications', 'EVT eligibility', 'NIHSS', 'ICH volume', 'Trial screener']) expect(names).toContain(name);
    for (const text of ['', 'zzqx']) {
      await query.fill(text);
      await expect.poll(() => starts.getByRole('option').count()).toBe(names.length);
      expect(await query.getAttribute('aria-activedescendant')).toBe(null);
      await query.press('Enter');
      expect(await page.locator('.quick-search').evaluate(node => node.open)).toBe(true);
      expect(await page.evaluate(() => location.hash)).toBe('#/encounter');
    }
    expect(await page.locator('.quick-search__hint').innerText()).toBe('No matches. Try a drug, score, trial or topic.');
    await query.press('ArrowDown'); await query.press('ArrowDown');
    expect(await starts.getByRole('option', { selected: true }).innerText()).toBe('BP targets');
    await query.press('Enter');
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/protocols/ischemic/qr-bp');
  });
});

describe('after a search pick', { timeout: 60000 }, () => {
  const pick = async text => {
    await page.keyboard.press('Control+k');
    await page.locator('.quick-search[open] input').fill(text);
    await page.locator('.quick-search [data-active="true"]', { hasText: new RegExp(text, 'i') }).waitFor();
    await page.keyboard.press('Enter');
  };
  const inside = selector => expect.poll(() => page.evaluate(value => Boolean(document.activeElement.closest(value)), selector));

  it('focus is in the opened page, which the title and the main region name', async () => {
    await open('#/encounter', { width: 1280, height: 800 });
    // From a field on a surface that the pick hides, then from the document itself.
    await page.locator('#input-weight').focus();
    for (const [text, surface, name] of [['eligibility tables', '.trials-surface', 'Trial tables'], ['Trials · database', '.trials-surface', 'Trial database'], ['Evidence', '.reference-surface', 'Evidence'], ['Calculators', '.tools-surface', 'Calculators']]) {
      await pick(text);
      await expect.poll(focused).toBe('workspace-main');
      expect(await page.title()).toBe(`Stroke · ${name}`);
      await page.getByRole('main', { name, exact: true }).locator(surface).waitFor();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(value => Boolean(document.activeElement.closest(value)), surface), text).toBe(true);
    }
    await pick('MINUTE');
    await inside('#workspace-main').toBe(true);
  });

  it('a calculator or an Encounter section still takes the focus itself', async () => {
    await open('#/encounter', { width: 1280, height: 800 });
    await pick('CHA₂DS₂-VASc');
    await inside('.tools-surface :is(select, input)').toBe(true);
    await pick('Documentation & handoff');
    await expect.poll(focused).toBe('handoff-title');
    await page.waitForTimeout(300);
    expect(await focused()).toBe('handoff-title');
  });
});

describe('print and display settings', { timeout: 60000 }, () => {
  it('prints the Encounter without the app around it, in the light theme, with the whole note', async () => {
    await open('#/encounter', { width: 740, height: 900 }, { colorScheme: 'dark' });
    await field('Working diagnosis').selectOption('ischemic');
    await page.locator('#tabpanel-encounter').getByRole('button', { name: /^Generate / }).first().click();
    const note = page.locator('[data-generated-note]'), theme = () => page.evaluate(() => document.documentElement.dataset.theme);
    const shown = () => page.evaluate(() => ['.workspace-header', '.workspace-secondary', '.workspace-external', '.case-bar', '#encounter-title'].filter(selector => document.querySelector(selector).checkVisibility()));
    expect(await theme()).toBe('dark');
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    // With a note generated the paper carries the note on its own pages, not the form it came from, so the
    // Encounter's own title goes with the form (PRINT-06, tests/print-2026-12-27.test.jsx).
    expect(await shown()).toEqual([]);
    expect(await page.locator('.encounter-print-sheet').isVisible()).toBe(true);
    expect(await theme()).toBe('light');
    // White paper: fills are printed, so a page background would be too.
    expect(await page.evaluate(() => ['html', 'body', '.workspace-shell'].map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor))).toEqual(Array(3).fill('rgba(0, 0, 0, 0)'));
    // The whole note, printed from a block of its own rather than the text area: Chrome fragments a form control's
    // inner box without honouring its line boxes, and a text area taller than the page was cut and repeated.
    expect(await note.isVisible()).toBe(false);
    const sheet = page.locator('.encounter-print-sheet pre');
    expect(await sheet.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
    expect(await sheet.evaluate(node => node.textContent)).toBe(await note.inputValue());
    expect(contrast(await style('.encounter-print-sheet h2', 'color'), 'rgb(255, 255, 255)')).toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    expect(await theme()).toBe('dark');
    // Protocols prints as it is on screen.
    await page.evaluate(() => { location.hash = '#/protocols/ischemic'; });
    await page.locator('#tabpanel-protocols').waitFor();
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    expect([await theme(), await page.locator('.workspace-header').isVisible(), await page.locator('.case-bar').isVisible()]).toEqual(['dark', true, true]);
  });

  it('marks the result that Enter opens in forced colours', async () => {
    await open('#/encounter', { width: 1280, height: 800 }, { forcedColors: 'active' });
    await page.keyboard.press('Control+k');
    await page.locator('.quick-search[open] input').fill('dose');
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => page.locator('.quick-search [role="option"]').evaluateAll(nodes => nodes.slice(0, 3).map(node => getComputedStyle(node).outlineStyle))).toEqual(['none', 'solid', 'none']);
  });

  for (const colorScheme of ['light', 'dark']) it(`strengthens card and menu edges when more contrast is asked for (${colorScheme})`, async () => {
    await open('#/encounter', { width: 1280, height: 800 }, { colorScheme, contrast: 'more' });
    await page.locator('.workspace-utilities > summary').click();
    for (const selector of ['.workflow-section', '.utility-panel', '.utility-action']) expect(contrast(await style(selector, 'border-top-color'), await style('.workflow-section', 'background-color')), selector).toBeGreaterThanOrEqual(3);
  });
});
