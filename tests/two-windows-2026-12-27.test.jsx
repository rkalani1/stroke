// Seventh round, two windows of one app (TAB-03): the theme is shared in localStorage but was not followed between
// windows, and the second window's own Theme control reported a setting the app no longer held. Driven in the built
// app in headless Chromium, two real windows in one browsing context.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const ORIGIN = 'http://stroke.test/';
const SHELL = '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>';
let browser, files, css, context;
beforeAll(async () => {
  const outdir = path.join(root, '.two-windows-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir,
    chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = [read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n');
  browser = await chromium.launch();
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

// One browsing context, so the windows below share localStorage exactly as two tabs of one browser do.
async function openContext() {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 950 } });
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: SHELL });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/') && relative.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
}
async function newWindow() {
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(`${ORIGIN}#/tools`);
  await page.locator('#workspace-main').waitFor();
  return page;
}
const poll = check => expect.poll(check, { timeout: 15000, interval: 50 });

describe('the theme every window of this app shows (TAB-03)', { timeout: 180000 }, () => {
  const themeSelect = page => page.locator('.utility-theme select');
  const appliedTheme = page => page.evaluate(() => document.documentElement.dataset.theme);
  const openMore = page => page.locator('.workspace-utilities > summary').click();

  it('follows a change made in another window, and reports the setting that is stored', async () => {
    await openContext();
    const first = await newWindow(), second = await newWindow();
    await openMore(second);
    expect(await appliedTheme(second)).toBe('light');
    expect(await themeSelect(second).inputValue()).toBe('auto');
    await openMore(first);
    await themeSelect(first).selectOption('dark');
    await poll(() => appliedTheme(first)).toBe('dark');
    // The second window, untouched: the appearance and its own Theme control both follow the stored choice.
    await poll(() => appliedTheme(second)).toBe('dark');
    expect(await themeSelect(second).inputValue()).toBe('dark');
    expect(await second.evaluate(() => localStorage.getItem('stroke.v7.theme'))).toBe('dark');
    // And back the other way, so neither window is the one that decides.
    await themeSelect(second).selectOption('light');
    await poll(() => appliedTheme(first)).toBe('light');
    expect(await themeSelect(first).inputValue()).toBe('light');
  });
});
