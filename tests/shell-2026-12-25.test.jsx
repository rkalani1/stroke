// Page shell, 2026-12-25: header, external links, More, quick search and print, in Chromium with the shipped fonts.
// Expected values come from the stated layout rules (44 px targets; one line per external link at 360 px) and from
// WCAG 2.2 (1.4.3, 1.4.4, 1.4.10, 1.4.11, 2.4.2, 2.4.3, 2.4.7, 2.4.11), not from the implementation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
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
  await page.locator('#workspace-main').waitFor({ state: 'attached' });
  await fontsApplied(page);
}
const enlarge = percent => page.evaluate(size => { document.documentElement.style.fontSize = `${size}%`; return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); }, percent);
const box = selector => page.locator(selector).evaluate(node => { const { left, top, right, bottom, width, height } = node.getBoundingClientRect(); return { left, top, right, bottom, width, height }; });
const focused = () => page.evaluate(() => document.activeElement.id);
const style = (selector, property) => page.locator(selector).first().evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
// WCAG contrast ratio of two computed colours.
const contrast = (...colours) => { const [a, b] = colours.map(colour => colour.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).map(([r, g, b]) => .2126 * r + .7152 * g + .0722 * b).sort((x, y) => y - x); return (a + .05) / (b + .05); };

describe('header and external links', { timeout: 60000 }, () => {
  it('keeps the brand, Search, OpenEvidence and More on one row, 44 px high and inside the screen, from 320 px up', async () => {
    await open('#/tools', { width: 1440, height: 740 });
    for (const width of [1440, 980, 769, 768, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 740 });
      await expect.poll(() => page.locator('.workspace-secondary').evaluate(node => !!node.closest('.workspace-header'))).toBe(width > 768);
      const boxes = await page.locator('.workspace-header > :is(a, button, details)').evaluateAll(nodes => nodes.map(node => { const { left, right, top, bottom, height } = node.getBoundingClientRect(); return { name: node.className, left, right, middle: Math.round((top + bottom) / 2), height }; }));
      expect(boxes.map(box => box.name), `${width} px`).toEqual(['workspace-brand', 'workspace-search', 'workspace-openevidence', 'workspace-utilities']);
      for (const box of boxes) { expect(Math.abs(box.middle - boxes[0].middle), `${width} px ${box.name}`).toBeLessThanOrEqual(1); expect(box.height).toBeGreaterThanOrEqual(44); expect(box.left).toBeGreaterThanOrEqual(0); expect(box.right).toBeLessThanOrEqual(width); }
    }
  });

  it('opens the map and OpenEvidence in a new tab and never moves this page', async () => {
    await open('#/tools', { width: 1440, height: 760 });
    await page.evaluate(() => { document.addEventListener('click', event => event.preventDefault()); });
    // A page still laying out can put itself back at the top, so scroll until the position holds.
    const hold = () => new Promise(done => { window.scrollTo(0, 40); setTimeout(() => done(scrollY), 100); });
    let y = 0;
    for (let tries = 0; !y && tries < 50; tries++) y = await page.evaluate(hold);
    expect(y).toBeGreaterThan(0);
    for (const name of ['Map', 'OpenEvidence']) {
      const link = page.locator(':is(.workspace-header, .workspace-secondary) a[target]', { hasText: name });
      expect([await link.getAttribute('target'), await link.getAttribute('rel'), await link.getAttribute('aria-current')]).toEqual(['_blank', 'noopener noreferrer', null]);
      // By the mouse alone: the driver's own click may first scroll the page to a pinned element.
      const { x, y: top, width, height } = await link.boundingBox();
      await page.mouse.click(x + width / 2, top + height / 2);
      expect(await page.evaluate(() => [scrollY, location.hash])).toEqual([y, '#/tools']);
    }
  });

  it('tells screen readers that the external links open a new tab', async () => {
    await open('#/tools', { width: 390, height: 844 });
    const { nodes } = await (await context.newCDPSession(page)).send('Accessibility.getFullAXTree');
    const names = nodes.filter(node => node.role?.value === 'link').map(node => node.name.value);
    for (const label of ['Map', 'OpenEvidence']) expect(names).toContain(`${label} (opens in a new tab)`);
  });

  for (const colorScheme of ['light', 'dark']) it(`outlines the current docked tab, not only by its tint (${colorScheme})`, async () => {
    await open('#/tools', { width: 390, height: 844 }, { colorScheme });
    const ring = await style('.workspace-secondary > a[aria-current="page"]', 'box-shadow');
    expect(ring).toMatch(/inset$/);
    expect(contrast(ring, await style('.workspace-secondary', 'background-color'))).toBeGreaterThanOrEqual(3);
  });

  it('lets the header scroll away in a 1440 x 900 window at 200% zoom', async () => {
    await open('#/tools', { width: 720, height: 450 });
    expect(await style('.workspace-header', 'position')).toBe('static');
    await page.setViewportSize({ width: 390, height: 664 });
    expect(await style('.workspace-header', 'position')).toBe('sticky');
  });

  it('fits the search field between the name and the tabs, with text enlarged too', async () => {
    await open('#/tools', { width: 769, height: 800 });
    for (const [width, percent] of [[769, 100], [820, 100], [1024, 100], [1440, 100], [1024, 150], [1024, 200], [1280, 150], [1280, 200], [1440, 200], [390, 200], [390, 100], [320, 100]]) {
      await page.setViewportSize({ width, height: 800 });
      await enlarge(percent);
      // The name's own text: its box could shrink under it. The narrowest phones show the mark alone.
      const brand = await page.locator('.workspace-brand').evaluate(node => { const text = document.createRange(); text.selectNodeContents(node.lastChild.offsetWidth > 1 ? node : node.firstChild); return { right: text.getBoundingClientRect().right }; });
      const search = await box('.workspace-search'), nav = await box('.workspace-secondary'), more = await box('.workspace-utilities'), header = await box('.workspace-header');
      const at = `${width} px, ${percent}% text`;
      expect(Math.min(search.width, search.height), at).toBeGreaterThanOrEqual(44);
      expect(search.left, at).toBeGreaterThanOrEqual(brand.right);
      for (const [one, next] of width > 768 ? [[search, nav], [nav, more]] : [[search, more]]) expect(one.right <= next.left || one.bottom <= next.top, at).toBe(true);
      for (const part of width > 768 ? [nav, more] : [more]) expect(part.right <= header.right && part.bottom <= header.bottom, at).toBe(true);
      // The word shows beside the four tabs from a tablet on; OpenEvidence leaves a phone room for the icon.
      if (percent === 100 && width >= 820) expect((await box('.workspace-search__text')).width > 1, at).toBe(true);
      await page.locator('.workspace-utilities > summary').click();
      const panel = await box('.utility-panel');
      expect(panel.left >= 0 && panel.right <= width, `More panel at ${at}`).toBe(true);
      await page.locator('.workspace-utilities > summary').click();
    }
  });

  it('keeps the header on one row when "More" carries the marker of a deferred update', async () => {
    await open('#/tools', { width: 320, height: 640 });
    const height = async () => (await box('.workspace-header')).height, plain = {};
    const widths = [320, 390, 768, 769, 810, 900, 1024, 1440];
    // The tabs join the header above 768 px, one render after the resize.
    const resize = async width => { await page.setViewportSize({ width, height: 640 }); await page.waitForFunction(inside => Boolean(document.querySelector('.workspace-header .workspace-secondary')) === inside, width > 768); };
    for (const width of widths) { await resize(width); plain[width] = await height(); }
    await page.locator('.workspace-utilities > summary').evaluate(summary => summary.insertAdjacentHTML('beforeend', '<span class="workspace-utilities__badge" aria-hidden="true">Update</span>'));
    for (const width of widths) {
      await resize(width);
      expect(await height(), `${width} px`).toBe(plain[width]);
      const [mark, header] = [await box('.workspace-utilities__badge'), await box('.workspace-header')];
      expect(mark.left >= header.left && mark.right <= header.right && mark.top >= header.top && mark.bottom <= header.bottom, `${width} px`).toBe(true);
    }
  });

  it('keeps every docked tab label inside its column at 320 px and at 200% text', async () => {
    await open('#/tools', { width: 320, height: 640 });
    const spill = () => page.locator('.workspace-secondary > a').evaluateAll(tabs => tabs.filter(tab => { const label = tab.querySelector('span').getBoundingClientRect(), cell = tab.getBoundingClientRect(); return label.left < cell.left || label.right > cell.right; }).map(tab => tab.textContent));
    expect(await spill()).toEqual([]);
    expect(await page.locator('.workspace-secondary span').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(11);
    await page.setViewportSize({ width: 390, height: 844 });
    await enlarge(200);
    expect(await spill()).toEqual([]);
  });

  it('lists the app controls first in More, then what only informs', async () => {
    await open('#/tools', { width: 390, height: 844 });
    await page.locator('.workspace-utilities > summary').click();
    const panel = page.locator('.utility-panel');
    await panel.getByRole('button', { name: 'Install app', exact: true }).waitFor();
    const controls = await panel.locator('button, input, select').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label') || (node.labels?.[0] || node).textContent.trim()));
    expect(controls).toEqual(['Theme', 'Install app']);
    expect(await panel.evaluate(node => node.lastElementChild.textContent)).toMatch(/Version \d+\.\d+\.\d+/);
  });
});

describe('quick search starting points', { timeout: 60000 }, () => {
  it('offers them before a search and when nothing matches, and opens one only after it is chosen', async () => {
    await open('#/tools', { width: 1280, height: 800 });
    await page.getByRole('button', { name: /^Search/ }).click();
    const starts = page.getByRole('listbox', { name: 'Starting points', exact: true }), query = page.locator('.quick-search').getByRole('combobox');
    await starts.getByRole('option', { name: 'NIHSS', exact: true }).waitFor();
    const names = await starts.getByRole('option').allInnerTexts();
    for (const name of ['NIHSS', 'TNK / alteplase dose', 'ICH volume', 'Trial screener']) expect(names).toContain(name);
    // Every starting point opens something: a worksheet or an Evidence record that exists, or a tab.
    const { topics, studies, calculators } = JSON.parse(read('data/clinical-reference.json')).data;
    const targets = new Set(['#/trials', ...[...topics, ...studies].map(({ id }) => `#/evidence/${id}`), ...calculators.map(({ id }) => `#/tools/${id}`)]);
    expect((await starts.getByRole('option').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))).filter(href => !targets.has(href))).toEqual([]);
    for (const text of ['', 'zzqx']) {
      await query.fill(text);
      await expect.poll(() => starts.getByRole('option').count()).toBe(names.length);
      expect(await query.getAttribute('aria-activedescendant')).toBe(null);
      await query.press('Enter');
      expect(await page.locator('.quick-search').evaluate(node => node.open)).toBe(true);
      expect(await page.evaluate(() => location.hash)).toBe('#/tools');
    }
    expect(await page.locator('.quick-search__hint').innerText()).toBe('No matches. Try a drug, score, trial or topic.');
    await query.press('ArrowDown'); await query.press('ArrowDown');
    expect(await starts.getByRole('option', { selected: true }).innerText()).toBe('TNK / alteplase dose');
    await query.press('Enter');
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/tools/tnk');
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
    await open('#/evidence', { width: 1280, height: 800 });
    // From a field on a surface that the pick hides, then from the document itself.
    await page.getByLabel('Find a clinical question').focus();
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

  it('a calculator still takes the focus itself', async () => {
    await open('#/tools', { width: 1280, height: 800 });
    await pick('CHA₂DS₂-VASc');
    await inside('.tools-surface :is(select, input)').toBe(true);
    await page.waitForTimeout(300);
    await inside('.tools-surface :is(select, input)').toBe(true);
  });
});

describe('print and display settings', { timeout: 60000 }, () => {
  it('prints a surface without the app around it, in the light theme', async () => {
    await open('#/tools/crcl', { width: 740, height: 900 }, { colorScheme: 'dark' });
    await page.locator('#calc-crcl').waitFor();
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
    expect(await theme()).toBe('dark');
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    expect(await page.evaluate(() => ['.workspace-header', '.workspace-secondary', '#calc-crcl'].filter(selector => document.querySelector(selector).checkVisibility()))).toEqual(['#calc-crcl']);
    expect(await theme()).toBe('light');
    // White paper: fills are printed, so a page background would be too.
    expect(await page.evaluate(() => ['html', 'body', '.workspace-shell'].map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor))).toEqual(Array(3).fill('rgba(0, 0, 0, 0)'));
    expect(contrast(await style('.tools-surface h1', 'color'), 'rgb(255, 255, 255)')).toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    expect(await theme()).toBe('dark');
  });

  it('marks the result that Enter opens in forced colours', async () => {
    await open('#/tools', { width: 1280, height: 800 }, { forcedColors: 'active' });
    await page.keyboard.press('Control+k');
    await page.locator('.quick-search[open] input').fill('dose');
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => page.locator('.quick-search [role="option"]').evaluateAll(nodes => nodes.slice(0, 3).map(node => getComputedStyle(node).outlineStyle))).toEqual(['none', 'solid', 'none']);
  });

  for (const colorScheme of ['light', 'dark']) it(`strengthens card and menu edges when more contrast is asked for (${colorScheme})`, async () => {
    await open('#/tools', { width: 1280, height: 800 }, { colorScheme, contrast: 'more' });
    await page.locator('.workspace-utilities > summary').click();
    for (const selector of ['.calc-split details.calc-card', '.utility-panel', '.utility-action']) expect(contrast(await style(selector, 'border-top-color'), await style(selector, 'background-color')), selector).toBeGreaterThanOrEqual(3);
  });
});
