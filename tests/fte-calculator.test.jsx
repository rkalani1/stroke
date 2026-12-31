// The FTE tab: arithmetic against independently worked totals, then the built surface in Chromium.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { FTE_FIELDS, fteEntryError, fteTotal } from '../src/fte.js';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'http://stroke.test/';
let browser, files, context, page;

beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.fte-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.fte-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(hash, locale = 'en-US') {
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale, viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    // The worksheet directory and the evidence surface read their versioned offline resource over the network.
    const disk = path.join(root, relative);
    if (relative.startsWith('data/') && fs.existsSync(disk)) return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(disk) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  page.on('dialog', dialog => dialog.accept());
}

describe('FTE arithmetic', () => {
  it.each([
    ['7 twelve-hour shifts', { shifts: '7' }, 3.5],
    ['a year of one weekly clinic half-day', { clinic: '44' }, 10],
    ['half a year of it', { clinic: '22' }, 5],
    ['one session', { clinic: '1' }, 0.23],
    ['14 inpatient days at 6%', { inpatient3: '2' }, 6],
    ['14 inpatient days at 5%', { inpatient25: '2' }, 5],
    ['7 inpatient days at 4%', { inpatient4: '1' }, 4],
    ['2 five-day consult weeks', { consult: '2' }, 3],
    ['one consult week', { consult: '1' }, 1.5],
    ['a full year', { shifts: '48', clinic: '44', inpatient3: '6', inpatient4: '2', protected: '10', research: '30' }, 100],
    ['a full year with every field', { shifts: '20', clinic: '44', inpatient3: '4', inpatient25: '2', inpatient4: '2', consult: '4', protected: '10', research: '30' }, 91],
    ['an entered zero', { shifts: '0' }, 0]
  ])('%s', (_, entries, expected) => expect(fteTotal(entries)).toBe(expected));
  it('shows no total for nothing entered or an entry it cannot use', () => {
    for (const entries of [{}, { shifts: '' }, { shifts: '-1', clinic: '1' }, { consult: '53' }, { research: 'abc' }]) expect(fteTotal(entries)).toBeNull();
  });
  it('names each field\'s range', () => {
    for (const field of FTE_FIELDS) {
      expect(fteEntryError(field, '')).toBeUndefined();
      expect(fteEntryError(field, String(field.max))).toBe(false);
      expect(fteEntryError(field, String(field.max + 1))).toBe(`Enter 0 to ${field.max}.`);
    }
  });
  it('routes only its own address', () => {
    expect(parseWorkspaceRoute('#/fte')).toEqual({ surface: 'fte' });
    expect(parseWorkspaceRoute('#/fte/extra').surface).toBe('retired');
  });
});

describe('the FTE page', { timeout: 60000 }, () => {
  const field = start => page.getByLabel(new RegExp(`^${start}`));
  const result = () => page.locator('.fte-surface [role="status"]');
  const openFte = async () => { await page.locator('.workspace-utilities > summary').click(); await page.getByRole('link', { name: 'FTE calculator', exact: true }).click(); };
  it('opens from the More panel, totals as typed, keeps entries across tabs and clears them', async () => {
    await open('#/tools');
    await openFte();
    await page.getByRole('heading', { level: 1, name: 'FTE calculator', exact: true }).waitFor();
    expect(await page.title()).toBe('Stroke · FTE calculator');
    // The panel closes, and the page takes the focus the link had.
    expect(await page.locator('.workspace-utilities').evaluate(node => [node.open, node.querySelector('a').getAttribute('aria-current'), document.activeElement.id])).toEqual([false, 'page', 'workspace-main']);
    await field('Consult weeks').pressSequentially('2');
    expect(await result().textContent()).toBe('Total FTE: 3%');
    await field('Research \\(%\\)').pressSequentially('7,5');
    expect(await result().textContent()).toBe('Total FTE: 10.5%');
    await page.getByRole('link', { name: 'Calculators', exact: true }).click();
    await page.getByRole('heading', { level: 1, name: 'Calculators', exact: true }).waitFor();
    await openFte();
    expect(await field('Consult weeks').inputValue()).toBe('2');
    await field('Clinic half-day sessions').pressSequentially('500');
    expect(await result().textContent()).toBe('Total not shown: correct the marked entry.');
    expect(await page.locator('.fte-surface').textContent()).toContain('Enter 0 to 440.');
    await page.getByRole('button', { name: 'Clear entries' }).click();
    expect(await field('Consult weeks').inputValue()).toBe('');
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe('FTE calculator');
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(/fte|consult/i);
  });
  it('fits the four tabs on a 320 px phone, each label whole and each target at least 44 px', async () => {
    await open('#/fte');
    await page.setViewportSize({ width: 320, height: 568 });
    // The label face is inlined: a fallback face is wider and would measure something the site does not show.
    const face = fs.readFileSync(path.join(root, 'assets/fonts/publicsans-normal-600.woff2')).toString('base64');
    await page.addStyleTag({ content: `${fs.readFileSync(path.join(root, 'tailwind.css'), 'utf8')}@font-face{font-family:"Label";font-weight:600;src:url(data:font/woff2;base64,${face})}.workspace-secondary > a > span{font-family:"Label"}` });
    await page.evaluate(() => document.fonts.load('600 11px Label'));
    const tabs = await page.evaluate(() => [...document.querySelectorAll('.workspace-secondary > a')].map(link => {
      const box = link.getBoundingClientRect(), label = link.querySelector('span').getBoundingClientRect();
      return { label: link.textContent, big: box.width >= 44 && box.height >= 44, inside: label.left >= box.left - .5 && label.right <= box.right + .5, font: parseFloat(getComputedStyle(link.querySelector('span')).fontSize) };
    }));
    expect(tabs).toHaveLength(4);
    expect(tabs.filter(tab => !tab.big || !tab.inside || tab.font < 11)).toEqual([]);
    expect(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth)).toBeLessThanOrEqual(1);
  });
});
