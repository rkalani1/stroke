// Three reach-and-reflow defects, 2026-12-26: the runtime-error notice over the docked nav, the Calculators
// index that never pins, and the Add to Home Screen sheet on a short viewport. Built from source in Chromium
// like tests/design-controls-2026-12-26.test.jsx, with the shipped fonts, because every assertion here is a
// measured position. Expected values come from the stated rules, not from the implementation's output:
//   • the primary nav docks to the bottom at 768 px and below (shell.css ".workspace-secondary"), and the
//     update notice clears it with "bottom: calc(76px + env(safe-area-inset-bottom))" — a second notice
//     pinned over the same edge must clear it too (WCAG 2.5.8 / 2.4.11: no control may be covered).
//   • the wide index is "sticky, top: header + case bar + 12px" (shell.css ".reading-index, .calc-index"),
//     so its first group heading must never pass under that chrome at any scroll position.
//   • a dialog that locks body scroll must fit the viewport and scroll inside it (WCAG 1.4.10 reflow at
//     320 px of height, i.e. 400% zoom on a 1280x800 screen).
// Synthetic data only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { RENDER_ARGS, fontsApplied, withShippedFonts } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';

// The page's own recovery script, taken from index.html so the test runs the shipped code.
const indexHtml = read('index.html');
const noticeStart = indexHtml.indexOf('function showRuntimeNotice');
const noticeScript = indexHtml.slice(noticeStart, indexHtml.indexOf('</script>', noticeStart));

let browser, files, css, context, page;

beforeAll(async () => {
  const outdir = path.join(root, '.design-2026-12-26b-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const body = `<div id="root"></div><script>${noticeScript}</script><script type="module" src="app.js"></script>`;
async function open(hash, viewport, colorScheme = 'light') {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, colorScheme, reducedMotion: 'reduce' });
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body>${body}</body></html>` });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/') && relative.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  await fontsApplied(page);
  return page;
}
const rect = selector => page.locator(selector).first().evaluate(node => {
  const { left, top, right, bottom, width, height } = node.getBoundingClientRect();
  return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom), width: Math.round(width), height: Math.round(height) };
});

const PHONE = { width: 360, height: 640 }, TABLET = { width: 768, height: 1024 }, DESKTOP = { width: 1024, height: 768 };

describe('the runtime-error notice leaves the docked nav usable', { timeout: 120000 }, () => {
  // The notice is fixed over the lower edge with z-index 10000. Below 769 px the five primary tabs are
  // docked to that same edge, so the notice has to sit above them the way the update notice does.
  const showNotice = () => page.evaluate(() => {
    window.onerror('synthetic test failure', 'app.js', 1, 1, new Error('synthetic test failure'));
    return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  // Which element a tap at the centre of each tab actually reaches.
  const tabsReached = () => page.evaluate(() => [...document.querySelectorAll('.workspace-secondary > a')].map(link => {
    const box = link.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return { label: link.textContent.trim(), reached: !!hit && link.contains(hit), covering: hit && !link.contains(hit) ? (hit.id || hit.className || hit.tagName) : null };
  }));

  for (const [name, viewport] of [['360x640', PHONE], ['768x1024', TABLET]]) {
    for (const scheme of ['light', 'dark']) {
      it(`keeps all five tabs tappable at ${name} in ${scheme}`, async () => {
        await open('#/encounter', viewport, scheme);
        await page.evaluate(name => { document.documentElement.dataset.theme = name; }, scheme);
        expect(await page.locator('.workspace-secondary').evaluate(node => getComputedStyle(node).position)).toBe('fixed');
        await showNotice();
        await page.locator('#runtime-error-notice').waitFor({ state: 'visible' });
        const notice = await rect('#runtime-error-notice'), nav = await rect('.workspace-secondary');
        expect(notice.bottom).toBeLessThanOrEqual(nav.top);
        const tabs = await tabsReached();
        expect(tabs).toHaveLength(5);
        expect(tabs.filter(tab => !tab.reached)).toEqual([]);
        // The notice's own control stays reachable as well.
        const reload = await page.evaluate(() => {
          const button = document.querySelector('#runtime-error-notice button');
          const box = button.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return { inside: box.top >= 0 && box.bottom <= window.innerHeight, reached: !!hit && button.contains(hit) };
        });
        expect(reload).toEqual({ inside: true, reached: true });
      });
    }
  }

  it('keeps its 12 px offset where the nav is not docked', async () => {
    await open('#/encounter', DESKTOP);
    expect(await page.locator('.workspace-secondary').evaluate(node => getComputedStyle(node).position)).not.toBe('fixed');
    await showNotice();
    const notice = await rect('#runtime-error-notice');
    expect(DESKTOP.height - notice.bottom).toBe(12);
  });
});

describe('the Calculators index stays below the header at every scroll position', { timeout: 120000 }, () => {
  // An encounter is open, so the case bar is on the page and the index's offset includes it.
  async function surface(hash, pane, viewport) {
    await open('#/encounter', viewport);
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.getByLabel('Age (years)', { exact: true }).first().fill('71');
    await page.evaluate(value => { location.hash = value; }, hash);
    await page.locator(pane).waitFor({ state: 'attached' });
    await page.locator('.case-bar').waitFor({ state: 'visible' });
    await page.waitForTimeout(250);
  }
  const tools = viewport => surface('#/tools', '.calc-split', viewport);
  // Where the sticky chrome ends: the index may never rise above its own sticky offset.
  const chrome = (index = '.calc-index') => page.evaluate(selector => {
    const style = getComputedStyle(document.querySelector(selector));
    const read = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
    return { offset: parseFloat(style.top), header: read('--header-h'), caseBar: read('--case-bar-h') };
  }, index);
  const indexAt = () => page.evaluate(() => {
    const index = document.querySelector('.calc-index');
    return {
      scrollY: Math.round(window.scrollY),
      top: Math.round(index.getBoundingClientRect().top),
      heading: Math.round(index.querySelector('h3').getBoundingClientRect().top),
      scrolls: index.scrollHeight > index.clientHeight
    };
  });

  for (const width of [1100, 1280, 1440]) {
    it(`holds the first group heading clear of the chrome at ${width} px`, async () => {
      await tools({ width, height: 900 });
      const { offset, header, caseBar } = await chrome();
      expect(offset).toBeGreaterThanOrEqual(header + caseBar);
      const start = await indexAt();
      expect(start.scrolls).toBe(true);
      // Every stop on the way down, including the very bottom of the page.
      const stops = await page.evaluate(async () => {
        const index = document.querySelector('.calc-index');
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const seen = [];
        for (const y of [...new Set([0, Math.round(max / 3), Math.round(max / 2), max - 40, max])].filter(value => value >= 0)) {
          window.scrollTo(0, y);
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          seen.push({ y: Math.round(window.scrollY), heading: Math.round(index.querySelector('h3').getBoundingClientRect().top) });
        }
        return seen;
      });
      const chromeBottom = header + caseBar;
      expect(stops.filter(stop => stop.heading < chromeBottom)).toEqual([]);
      // No sideways overflow at any of the three widths, and the two panes keep their columns.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const index = await rect('.calc-index'), split = await rect('.calc-split');
      expect(index.left).toBe(split.left);
      expect(index.width).toBeGreaterThanOrEqual(220);
    });
  }

  // The same two-pane pattern on Evidence, where the reading pane is the taller of the two and the row has
  // always had sticky range. Evidence keeps a note and two source links below its row, so its index ends with
  // that row at the page's very last scroll position, as any sticky box does; everywhere else it stays pinned.
  it('keeps the Evidence index pinned below the chrome while the page scrolls', async () => {
    await surface('#/evidence', '.reading-split', { width: 1440, height: 900 });
    const { offset, header, caseBar } = await chrome('.reading-index');
    const stops = await page.evaluate(async () => {
      const index = document.querySelector('.reading-index');
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const seen = [];
      for (const y of [0, Math.round(max / 4), Math.round(max / 2), Math.round(max * 3 / 4), max]) {
        window.scrollTo(0, y);
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        seen.push({ y: Math.round(window.scrollY), heading: Math.round(index.querySelector('h2').getBoundingClientRect().top) });
      }
      return seen;
    });
    expect(stops.slice(0, -1).filter(stop => stop.heading < header + caseBar)).toEqual([]);
    // Pinned, not merely carried along: the middle stops sit exactly at the sticky offset.
    expect(stops.slice(1, -1).map(stop => stop.heading)).toEqual([offset, offset, offset]);
  });
});

describe('the Add to Home Screen sheet fits a short viewport', { timeout: 120000 }, () => {
  async function openSheet(viewport) {
    await open('#/encounter', viewport);
    await page.locator('.workspace-utilities > summary').click();
    await page.getByRole('button', { name: 'Install app' }).click();
    await page.locator('[role="dialog"][aria-labelledby="install-sheet-title"]').waitFor({ state: 'visible' });
    await page.waitForTimeout(150);
  }
  const sheet = '[role="dialog"][aria-labelledby="install-sheet-title"]';
  const reach = selector => page.evaluate(target => {
    const node = document.querySelector(target);
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return { top: Math.round(box.top), bottom: Math.round(box.bottom), onscreen: box.top >= 0 && box.bottom <= window.innerHeight, reached: !!hit && node.contains(hit) };
  }, selector);

  it('shows the heading and the Close button at 360x320', async () => {
    await openSheet({ width: 360, height: 320 });
    const box = await rect(sheet);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.height).toBeLessThanOrEqual(320);
    expect(await reach('#install-sheet-title')).toMatchObject({ onscreen: true });
    expect(await reach('[aria-label="Close install instructions"]')).toMatchObject({ onscreen: true, reached: true });
    // Body scroll is locked, so the sheet itself has to carry the rest of its content.
    expect(await page.locator('body').evaluate(node => node.style.overflow)).toBe('hidden');
    const scrolling = await page.locator(sheet).evaluate(node => ({
      scrolls: node.scrollHeight > node.clientHeight,
      overflowY: getComputedStyle(node).overflowY,
      tabbable: node.getAttribute('tabindex')
    }));
    expect(scrolling).toEqual({ scrolls: true, overflowY: 'auto', tabbable: '0' });
    // Scrolling inside the sheet brings its last control into view, and the heading comes back.
    await page.locator(sheet).evaluate(node => { node.scrollTop = node.scrollHeight; });
    await page.waitForTimeout(100);
    expect(await reach('[role="dialog"][aria-labelledby="install-sheet-title"] > button')).toMatchObject({ onscreen: true, reached: true });
    await page.locator(sheet).evaluate(node => { node.scrollTop = 0; });
    await page.waitForTimeout(100);
    expect(await reach('#install-sheet-title')).toMatchObject({ onscreen: true });
  });

  it('is unchanged on a full-height phone', async () => {
    await openSheet({ width: 360, height: 640 });
    const box = await rect(sheet);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBe(640);
    expect(await page.locator(sheet).evaluate(node => node.scrollHeight > node.clientHeight)).toBe(false);
    expect(await reach('#install-sheet-title')).toMatchObject({ onscreen: true });
    expect(await reach('[aria-label="Close install instructions"]')).toMatchObject({ onscreen: true, reached: true });
    expect(await reach('[role="dialog"][aria-labelledby="install-sheet-title"] > button')).toMatchObject({ onscreen: true, reached: true });
  });
});
