// A tap on the open tab, or on the brand, returns to the top (task-flow audit 17), in Chromium.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), ORIGIN = 'http://stroke.test/';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.encounter-guidance-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

// init: a script run before the app.
async function open(hash, { viewport = { width: 390, height: 844 }, init } = {}) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport });
  // Every scroll the page makes, so a position that never moved can say whether anything tried to move it.
  await context.addInitScript(() => { window.__scrolls = []; const real = window.scrollTo.bind(window); window.scrollTo = (...args) => { window.__scrolls.push(args.join(',')); return real(...args); }; });
  if (init) await context.addInitScript(init);
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: read(relative) });
    return files.has(relative) ? route.fulfill({ contentType: 'text/javascript', body: files.get(relative) }) : route.fulfill({ status: 404, body: '' });
  });
  page = await context.newPage(); page.setDefaultTimeout(15000);
  await page.goto(`${ORIGIN}${hash}`); await shown();
  await fontsApplied(page);
}
// Calculators arrives through Suspense, on a loaded machine after seconds; a page that is not there cannot be scrolled.
const shown = () => page.locator('.calc-split, .calc-card').first().waitFor({ state: 'visible', timeout: 30000 });
const poll = check => expect.poll(check, { timeout: 10000, interval: 50 });

describe('a tap on the open tab returns to the top (17)', { timeout: 60000 }, () => {
  // The page must be long enough to scroll before the scroll itself can be measured.
  const down = async () => {
    await poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(300);
    await poll(() => page.evaluate(() => { window.scrollTo(0, 900); return scrollY; })).toBeGreaterThan(300);
    return page.evaluate(() => scrollY);
  };
  // By the mouse alone: the driver's own click may first scroll the page to a pinned element.
  const press = async (selector, key) => {
    // The bar sits lower at the top of the page than when it is stuck: aim once it holds still, or the tap lands beside it.
    let box, last;
    do { last = box; await page.waitForTimeout(60); box = await page.locator(selector).boundingBox(); } while (box?.y !== last?.y);
    if (key) await page.keyboard.down(key);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (key) await page.keyboard.up(key);
  };
  const tab = surface => `.workspace-secondary a[href^="#/${surface}"]`;
  it.each([[390, 844], [1280, 800]])('Calculators, Trials and Evidence at %i px, at once, with focus on the link', async (width, height) => {
    await open('#/tools', { viewport: { width, height } });
    for (const surface of ['trials', 'evidence', 'tools']) {
      await press(tab(surface));
      await down(); await press(tab(surface));
      // There is no motion to wait for, but a slow machine may still be painting the surface.
      await poll(() => page.evaluate(() => scrollY), surface).toBe(0);
      await poll(() => page.evaluate(() => { const link = document.activeElement, box = link.getBoundingClientRect(); return link.getAttribute('aria-current') === 'page' && box.top >= 0 && box.bottom <= innerHeight; }), surface).toBe(true);
    }
    // Another tab still opens where it was left. A loaded machine can take seconds to render
    // the surface again, and the position is restored only once it is there, so wait longer here.
    const left = await down(); await press(tab('trials')); await press(tab('tools'));
    // Both taps have to have landed before the position means anything: a tap that misses leaves the page where it
    // was, which reads as a restore that never happened.
    await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000, interval: 50 }).toBe('#/tools');
    // Calculators unmounts when it is left, so coming back re-mounts it through Suspense. Until its own content is
    // on the page there is nothing to scroll, and on a loaded machine the chunk can take seconds to arrive: wait for
    // the surface, then for the position. Without this the assertion below reads a page that has not been built yet.
    await shown();
    // On the rare runner failure this has shown, say what the page looked like: the position alone cannot tell a
    // restore that never ran from one that ran against a page with nothing to scroll.
    const seen = async () => page.evaluate(() => ({ y: scrollY, page: document.documentElement.scrollHeight, view: innerHeight, hash: location.hash, surface: !!document.querySelector('.calc-split, .calc-card'), scrolls: (window.__scrolls || []).slice(-6), tried: (window.__scrolls || []).length }));
    try {
      await expect.poll(() => page.evaluate(() => scrollY), { timeout: 25000, interval: 50 }).toBe(left);
    } catch (error) {
      throw new Error(`restoring ${left} on ${width}x${height}: ${JSON.stringify(await seen())}`, { cause: error });
    }
  });
  it('two taps in one task open the second tab and keep its place, rather than reading as a tap on the open one', async () => {
    await open('#/tools', { viewport: { width: 1280, height: 800 } });
    const left = await down();
    expect(left).toBeGreaterThan(300);
    // Both taps in a single task, so no render happens between them: this is what a loaded machine produces, and
    // what made the second tap scroll to the top of a surface it was opening (the rendered route still held the
    // surface the first tap left). The page is answered from the address bar now, so the second tap is a move.
    await page.evaluate(() => {
      document.querySelector('.workspace-secondary a[href^="#/trials"]').click();
      document.querySelector('.workspace-secondary a[href^="#/tools"]').click();
    });
    await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000, interval: 50 }).toBe('#/tools');
    await shown();
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 25000, interval: 50 }).toBe(left);
  });

  it('the brand does the same, also from a tool link and with a field focused', async () => {
    // Safari does not focus a link that is clicked: the field scrolled away must not keep the focus there either.
    await open('#/tools/nihss', { init: `addEventListener('mousedown', event => event.preventDefault())` });
    await page.locator('#calc-nihss input').first().focus(); await down(); await press('.workspace-brand');
    expect([await page.evaluate(() => scrollY), await page.evaluate(() => document.activeElement === document.querySelector('.workspace-brand')), await page.evaluate(() => location.hash)]).toEqual([0, true, '#/tools']);
  });
  it('leaves a click that opens another tab or window as it was', async () => {
    await open('#/tools');
    context.on('page', popup => popup.close().catch(() => {}));
    const at = await down();
    for (const key of ['Control', 'Shift', 'Meta']) { await press(tab('tools'), key); await page.bringToFront(); expect(await page.evaluate(() => scrollY), key).toBe(at); }
  });
});
