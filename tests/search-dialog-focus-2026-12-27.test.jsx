// The global search dialog's focus ring, 2026-12-27 (kbd-01).
//
// One Shift+Tab from the search field — or two Tabs — parked focus on <body> while the modal stayed open:
// nothing was focused anywhere on screen, and the three keys the dialog's own footer promises ("↑↓ move ·
// Enter open · Esc close") answered nothing, while the dialog went on showing a highlighted result as if it
// were live. Chromium's own wrap for a modal <dialog> passes through the document body; the two portalled
// sheets in this app wrap Tab themselves (src/components/use-dialog-chrome.js) and never do this.
//
// Measured in Chromium against the real focus order and the live ARIA state, not markup. Expected values come
// from the stated rules — focus inside an open modal stays on one of its own controls (WCAG 2.1.2 No Keyboard
// Trap/2.4.7 Focus Visible), and a dialog that shows a cursor answers the keys that move it (WCAG 4.1.2) —
// not from the implementation's output. Synthetic data only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const DESKTOP = { width: 1280, height: 900 }, PHONE = { width: 390, height: 844 };

let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.search-dialog-focus-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = [read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n');
  browser = await chromium.launch();
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(viewport) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce' });
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/') && relative.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}#/encounter`);
  await page.locator('#tabpanel-encounter').first().waitFor({ state: 'attached' });
}

// Where focus sits, and what the dialog is showing while it sits there.
const where = () => page.evaluate(() => {
  const dialog = document.querySelector('dialog.quick-search');
  const field = dialog?.querySelector('input[role="combobox"]');
  const element = document.activeElement;
  return {
    stop: element === document.body ? 'body' : element.className || element.tagName.toLowerCase(),
    inside: Boolean(dialog && element !== document.body && dialog.contains(element)),
    open: Boolean(dialog?.open),
    modal: Boolean(dialog?.matches(':modal')),
    activedescendant: field?.getAttribute('aria-activedescendant') || null,
    focusVisible: document.querySelectorAll(':focus-visible').length,
    query: field?.value ?? null
  };
});

async function search(viewport, query) {
  await open(viewport);
  await page.keyboard.press('Control+k');
  await page.locator('dialog.quick-search[open] input').fill(query);
  await page.locator('.quick-search__option').first().waitFor();
}

describe('the search dialog answers from every stop it offers (kbd-01)', { timeout: 180000 }, () => {
  it.each([['desktop', DESKTOP], ['phone', PHONE]])('%s: one Shift+Tab from the field stays on a control of the dialog', async (name, viewport) => {
    await search(viewport, 'tnk');
    const before = await where();
    expect(before.open && before.modal, name).toBe(true);
    expect(before.activedescendant, name).toBeTruthy();
    await page.keyboard.press('Shift+Tab');
    const after = await where();
    // The dialog is still open, still modal and still showing the same highlighted row …
    expect(after.open && after.modal, name).toBe(true);
    expect(after.activedescendant, name).toBe(before.activedescendant);
    expect(after.query, name).toBe('tnk');
    // … so focus must still be on something of its own, and that something must be visible.
    expect(after.stop, name).not.toBe('body');
    expect(after.inside, name).toBe(true);
    expect(after.focusVisible, name).toBeGreaterThan(0);
  });

  it('wraps Tab over its own two controls in both directions, never through the body', async () => {
    await search(DESKTOP, 'tnk');
    const stops = [];
    for (let press = 0; press < 6; press += 1) { await page.keyboard.press('Tab'); stops.push(await where()); }
    for (let press = 0; press < 6; press += 1) { await page.keyboard.press('Shift+Tab'); stops.push(await where()); }
    expect(stops.map(stop => stop.stop)).not.toContain('body');
    expect(stops.every(stop => stop.inside)).toBe(true);
    expect(stops.every(stop => stop.open)).toBe(true);
    // The field and the Esc button: the two real controls, and no option row among them.
    expect([...new Set(stops.map(stop => stop.stop))].sort()).toEqual(['input', 'quick-search__close']);
    expect(stops.every(stop => stop.focusVisible > 0)).toBe(true);
  });

  it('still moves the result cursor, and still closes, from the Esc button', async () => {
    await search(DESKTOP, 'tnk');
    const first = (await where()).activedescendant;
    await page.keyboard.press('Shift+Tab');
    expect((await where()).stop).toBe('quick-search__close');
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await where()).activedescendant).not.toBe(first);
    await page.keyboard.press('ArrowUp');
    await expect.poll(async () => (await where()).activedescendant).toBe(first);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await where()).open).toBe(false);
  });

  it('leaves Enter to the control that holds it, and opens the highlighted row from the field', async () => {
    await search(DESKTOP, 'tnk');
    // Enter on the Esc button is that button's own activation: it closes the search, it does not navigate.
    await page.keyboard.press('Shift+Tab');
    const before = await page.evaluate(() => location.hash);
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await where()).open).toBe(false);
    expect(await page.evaluate(() => location.hash)).toBe(before);
    // From the field it still opens the highlighted row.
    await search(DESKTOP, 'nihss');
    const target = await page.evaluate(() => document.getElementById(document.querySelector('dialog.quick-search input[role="combobox"]').getAttribute('aria-activedescendant'))?.getAttribute('href'));
    expect(target).toBeTruthy();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await where()).open).toBe(false);
  });
});
