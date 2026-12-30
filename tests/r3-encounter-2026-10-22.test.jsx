// The Calculators tab in Chromium with a fake clock: the idle notice (2026-10-22) and New patient.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'http://stroke.test/';
let browser, files, context, page;
const field = label => page.locator('#calc-ich-score').getByLabel(label, { exact: true });
const idle = () => page.locator('.calc-stale');
beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.r3-encounter-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.r3-encounter-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch();
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(time = '2026-10-22T10:00:00-07:00') {
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale: 'en-US', viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(path.join(root, relative), 'utf8') });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.clock.install({ time: new Date(Date.parse(time) - 1000) });
  await page.clock.pauseAt(new Date(time));
  await page.goto(`${ORIGIN}#/tools/ich-score`);
  await field('Age (years)').waitFor();
}

describe('idle notice and New patient, tab kept visible (encounter-ui#2)', { timeout: 40000 }, () => {
  it('appears 2 h after the first entry with no visibility change, stays through new entries, and goes when it is answered', async () => {
    await open();
    await field('Age (years)').fill('70');
    await page.clock.runFor(119 * 60000);
    expect(await idle().count()).toBe(0);
    await page.clock.runFor(61 * 60000);
    // At the top of the page and beside the open worksheet's result.
    expect(await idle().locator('p').allInnerTexts()).toEqual(Array(2).fill('Entries from more than 3 hours ago are still here. Different patient?'));
    await field('ICH volume (mL)').fill('12');
    expect(await idle().count()).toBe(2);
    await page.getByRole('button', { name: 'Same patient', exact: true }).last().click();
    expect(await idle().count()).toBe(0);
    expect(await field('Age (years)').inputValue()).toBe('70');
  });
  it('shows no notice while nothing is entered', async () => {
    await open();
    await page.clock.runFor(180 * 60000);
    expect(await idle().count()).toBe(0);
  });
  it('New patient keeps everything when cancelled and clears shared and worksheet entries when accepted', async () => {
    await open();
    await field('Age (years)').fill('71'); await field('ICH volume (mL)').fill('12');
    const reset = page.getByRole('button', { name: 'New patient', exact: true });
    page.once('dialog', dialog => dialog.dismiss());
    await reset.click();
    expect([await field('Age (years)').inputValue(), await field('ICH volume (mL)').inputValue()]).toEqual(['71', '12']);
    page.once('dialog', dialog => dialog.accept());
    await reset.click();
    expect([await field('Age (years)').inputValue(), await field('ICH volume (mL)').inputValue()]).toEqual(['', '']);
  });
});
