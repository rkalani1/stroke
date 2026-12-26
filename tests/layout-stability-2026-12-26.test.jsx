// A finger is already moving when the app re-renders. The next-entry button above the fields names the
// entry to make next, and that name changes length as entries are filled in ("LKW date and time", then
// "LKW date and time (check entry)"): before 7.18.1 the extra line pushed every field below it down 13 px,
// so a tap aimed at Now could land above the button. The button now reserves the taller line.
// Synthetic data only; the clock is left running, as it is at the bedside.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { RENDER_ARGS, fontsApplied, withShippedFonts } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
let browser, files, css, context, page;

beforeAll(async () => {
  const outdir = path.join(root, '.layout-stability-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir,
    chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')],
    charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterAll(async () => { await browser?.close(); });

async function open() {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/') && relative.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    return files.has(relative) ? route.fulfill({ contentType: 'text/javascript', body: files.get(relative) }) : route.fulfill({ status: 404, body: '' });
  });
  page = await context.newPage();
  await page.goto(`${ORIGIN}#/encounter`);
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  await fontsApplied(page);
  return page;
}

describe('the fields stay where they are while an entry is typed', () => {
  it('does not move the Now button when the next entry is named differently', async () => {
    const tab = await open();
    await tab.selectOption('#input-diagnosis', 'ischemic');
    await tab.waitForTimeout(300);
    const nowAt = () => tab.evaluate(() => {
      const button = [...document.querySelectorAll('.lkw-row button')].find(node => node.textContent.trim() === 'Now');
      return Math.round(button.getBoundingClientRect().y + window.scrollY);
    });
    const before = await nowAt();
    const time = tab.getByLabel('LKW time (local)', { exact: true });
    await time.focus();
    await tab.keyboard.type('0');
    expect(await nowAt(), 'one digit typed').toBe(before);
    await tab.keyboard.type('615AM');
    await tab.waitForTimeout(400);
    // The next-entry line now reads "(check entry)", one line longer: the button above keeps its height.
    expect(await tab.evaluate(() => document.querySelector('.encounter-next-entry button').textContent)).toContain('check entry');
    expect(await nowAt(), 'after the typed time settles').toBe(before);
    await tab.keyboard.press('Backspace');
    await tab.waitForTimeout(300);
    expect(await nowAt(), 'after deleting a character').toBe(before);
    await context.close();
  }, 120000);
});
