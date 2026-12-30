// Selection controls and page counts, 2026-12-26: the segmented control's pointer
// response and the count line the three workspace surfaces share, built from source in Chromium like
// tests/calculators-layout-2026-12-25.test.jsx. Expected values come from the stated rules — "hover only darkens an unselected boundary ... or
// its label" in the selected-states comment block, and one heading rhythm set on .workspace-heading — not from
// the implementation's output.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const reference = read('data/clinical-reference.json');
const shell = read('src/design/shell.css');

let browser, files, css, context, page;
const ORIGIN = 'http://stroke.test/';
beforeAll(async () => {
  const outdir = path.join(root, '.design-controls-2026-12-26-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = [read('tailwind.css'), read('src/design/tokens.css'), shell].join('\n');
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const PHONE = { width: 390, height: 844 }, WIDE = { width: 1280, height: 900 };
async function open(hash, viewport, colorScheme = 'light') {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, colorScheme, reducedMotion: 'reduce' });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: reference });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator('#workspace-main').waitFor({ state: 'attached' });
}
const go = hash => page.evaluate(value => { location.hash = value; }, hash);
const token = name => page.evaluate(property => getComputedStyle(document.documentElement).getPropertyValue(property).trim(), name);
// "rgb(23 47 59)" from a token and "rgb(23, 47, 59)" from a computed colour are the same three numbers.
const channels = value => value.match(/\d+(?:\.\d+)?/g).slice(0, 3).join(',');

describe('the segmented control answers the pointer', { timeout: 60000 }, () => {
  const label = (scope, text) => page.locator(`${scope} .segmented label`).filter({ hasText: text }).first();
  const paint = locator => locator.locator('span').evaluate(el => { const style = getComputedStyle(el); return { color: style.color, background: style.backgroundColor, shadow: style.boxShadow }; });

  // Every sibling pattern in the same comment block (vessel chips, Trials filters and sub-view tabs, NIHSS
  // tiles) moves under the pointer; the segmented control was the one that stayed inert. Its segments have no
  // boundary of their own, so the label darkens to the body ink instead.
  it('an answered control: the unchosen segment darkens to --ink, and the chosen one does not move', async () => {
    await open('#/tools/crcl', WIDE);
    const chosen = label('#calc-crcl', 'kg'), other = label('#calc-crcl', 'lb');
    await expect.poll(() => chosen.locator('input').isChecked()).toBe(true);
    const [ink, ink2] = [await token('--ink'), await token('--ink-2')];
    expect(channels((await paint(other)).color)).toBe(channels(ink2));
    const chosenAtRest = await paint(chosen);
    await other.hover();
    await expect.poll(async () => channels((await paint(other)).color)).toBe(channels(ink));
    // Selection is a fill with a lift; hovering its neighbour leaves both exactly as they were.
    expect(await paint(chosen)).toEqual(chosenAtRest);
    await chosen.hover();
    expect(await paint(chosen)).toEqual(chosenAtRest);
  });

  it('an unanswered control: a worksheet Yes/No darkens under the pointer before either answer is given', async () => {
    await open('#/tools/abcd2', WIDE);
    const yes = label('#calc-abcd2', 'Yes');
    await expect.poll(() => page.locator('#calc-abcd2 .segmented input:checked').count()).toBe(0);
    const [ink, ink2] = [await token('--ink'), await token('--ink-2')];
    expect(channels((await paint(yes)).color)).toBe(channels(ink2));
    await yes.hover();
    await expect.poll(async () => channels((await paint(yes)).color)).toBe(channels(ink));
  });

  it('the focus ring is still the 2 px --c-focus outline, hovered or not', async () => {
    await open('#/tools/crcl', WIDE);
    const other = label('#calc-crcl', 'lb');
    await other.locator('input').focus();
    await other.hover();
    const ring = await other.locator('span').evaluate(el => { const style = getComputedStyle(el); return { width: style.outlineWidth, color: style.outlineColor, offset: style.outlineOffset }; });
    expect(ring.width).toBe('2px');
    expect(ring.offset).toBe('2px');
    expect(channels(ring.color)).toBe(channels(await token('--c-focus')));
  });
});

describe('one count line under the three page titles', { timeout: 90000 }, () => {
  const SURFACES = [['#/evidence', '.reference-surface > .workspace-heading'], ['#/tools', '.tools-surface > .workspace-heading'], ['#/trials', '.trials-surface .workspace-heading']];
  // Evidence, Calculators and Trials each put a count beside the page title. Built three ways they read as
  // three different objects; one shape and one rhythm make them the same line in three places.
  const countLine = selector => page.evaluate(value => {
    const heading = document.querySelector(value), line = heading.querySelector(':scope > p');
    // Says which surface still builds its count another way, instead of throwing on a missing paragraph.
    if (!line) return { tag: [...heading.children].map(child => child.tagName).join('+'), className: heading.className, role: null, text: heading.textContent.trim() };
    const style = getComputedStyle(line), head = getComputedStyle(heading);
    return { tag: line.tagName, className: line.className, role: line.getAttribute('role'), text: line.textContent.trim(),
      marginTop: style.marginTop, marginBottom: style.marginBottom, fontSize: style.fontSize, color: style.color,
      headingMarginBottom: head.marginBottom };
  }, selector);

  it.each([['wide', WIDE], ['phone', PHONE]])('%s: the same element, class, size and colour on all three', async (name, viewport) => {
    await open('#/fte', viewport);
    const lines = [];
    for (const [hash, selector] of SURFACES) {
      await go(hash);
      await page.locator(selector).waitFor();
      lines.push(await countLine(selector));
    }
    for (const line of lines) {
      expect(line.tag, line.text).toBe('P');
      expect(line.className, line.text).toBe('workspace-help');
      // No block margin of its own: the heading sets the rhythm.
      expect([line.marginTop, line.marginBottom], line.text).toEqual(['0px', '0px']);
    }
    expect(lines.map(line => line.fontSize)).toEqual([lines[0].fontSize, lines[0].fontSize, lines[0].fontSize]);
    expect(lines.map(line => line.color)).toEqual([lines[0].color, lines[0].color, lines[0].color]);
    // One rhythm, so the three surfaces start their content the same distance below the title.
    expect(lines.map(line => line.headingMarginBottom)).toEqual([lines[0].headingMarginBottom, lines[0].headingMarginBottom, lines[0].headingMarginBottom]);
  });

  it('the status role is on the two counts that change, and not on the one fixed at build', async () => {
    await open('#/fte', WIDE);
    const roles = {};
    for (const [hash, selector] of SURFACES) {
      await go(hash);
      await page.locator(selector).waitFor();
      roles[hash] = (await countLine(selector)).role;
    }
    // Evidence and Calculators recount on every keystroke; Trials counts the shipped profiles, so announcing it
    // would only repeat the title.
    expect(roles['#/evidence']).toBe('status');
    expect(roles['#/tools']).toBe('status');
    expect(roles['#/trials']).toBe(null);
    await go('#/evidence');
    const line = page.locator('.reference-surface > .workspace-heading > p');
    const before = await line.textContent();
    await page.getByLabel('Find a clinical question').fill('thrombectomy');
    await expect.poll(() => line.textContent()).not.toBe(before);
  });

  it('the rhythm lives on .workspace-heading, not on any one surface', () => {
    const headingRules = shell.split('\n').filter(line => /\.workspace-heading\b/.test(line) && !line.trimStart().startsWith('/*'));
    const perSurface = headingRules.filter(line => /\.(reference|tools|trials)-surface[^{]*\.workspace-heading\s*>\s*p\b/.test(line) && /margin(?!-left)/.test(line));
    expect(perSurface).toEqual([]);
    expect(headingRules.some(line => /^\.workspace-heading\s*>\s*p\s*\{[^}]*margin:/.test(line.trim()))).toBe(true);
  });
});
