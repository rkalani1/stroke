// What assistive technology is told, 2026-12-27. Three defects from the sweep of every interactive control, each
// checked against the accessibility tree and the real focus order in Chromium, not against markup:
//
//  * a11y-focus-order-docked-nav   at 768 px and below the five primary tabs are docked across the lower edge of the
//                                  viewport but were rendered inside <header>, so Tab reached them straight after
//                                  "More" — 729 px below their own position, and ahead of the external references,
//                                  the case bar and all of main (WCAG 2.4.3 Focus Order).
//  * a11y-duplicate-disclosure-names  disclosure controls across the Trials tables and database carried names
//                                  identical to their siblings ("Source gaps / confirmation required",
//                                  "Criteria: 3 inclusion · 4 exclusion", "Criteria and visits"), so a list of
//                                  controls, or a spoken command, could not tell one study's from another's
//                                  (WCAG 2.4.6 Headings and Labels, 1.3.1 Info and Relationships).
//  * a11y-quick-search-two-cursors  the search results are role="option" anchors driven by the combobox's
//                                  aria-activedescendant, and were Tab stops as well: after Tab, DOM focus sat on one
//                                  row while aria-activedescendant, aria-selected and the highlight named another, so
//                                  two rows read and looked current at once (WCAG 4.1.2 Name, Role, Value).
//
// Built from source with the production split and the shipped fonts, as tests/design-2026-12-26b.test.jsx is, because
// the focus-order assertions here are measured positions. Expected values come from the stated rules, not from the
// implementation's output: focus order follows the visual order the stylesheet gives the docked bar; no two
// simultaneously visible controls of one role share a name; one combobox cursor, named by one row. Synthetic data only.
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
const PHONE = { width: 390, height: 844 }, DESKTOP = { width: 1280, height: 900 };

let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.assistive-2026-12-27-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(hash, viewport, ready = '#tabpanel-encounter') {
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
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator(ready).first().waitFor({ state: 'attached' });
  await fontsApplied(page);
  return page;
}

// Which band of the page holds the focused element, and where that element is drawn.
const focused = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { region: 'nothing', label: '', y: null };
  const box = el.getBoundingClientRect();
  return {
    region: el.closest('.workspace-secondary') ? 'nav' : el.classList.contains('workspace-skip') ? 'skip'
      : el.closest('.workspace-header') ? 'header' : el.closest('.workspace-external') ? 'external'
      : el.closest('.case-bar') ? 'case bar' : el.closest('#workspace-main') ? 'main' : 'other',
    label: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
    y: Math.round(box.top + window.scrollY)
  };
});
const walk = async steps => {
  const stops = [];
  for (let step = 0; step < steps; step += 1) {
    await page.keyboard.press('Tab');
    stops.push(await focused());
  }
  return stops;
};
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';
// Sequential focus order is DOM order only while no element carries a positive tabindex, so the walk checks that too.
const tabbables = scope => page.evaluate(([selector, within]) => [...document.querySelectorAll(within ? `${within} :is(${selector})` : selector)]
  .filter(el => el.checkVisibility() && !el.disabled && Number(el.getAttribute('tabindex') ?? 0) >= 0)
  .map(el => ({ positive: Number(el.getAttribute('tabindex') ?? 0) > 0, nav: !!el.closest('.workspace-secondary'), main: !!el.closest('#workspace-main'), chrome: !!el.closest('.workspace-header, .workspace-external, .case-bar') })), [FOCUSABLE, scope]);
// The order the bands may appear in, once each: the docked bar comes after everything it is drawn below.
const BANDS = ['skip', 'header', 'external', 'case bar', 'main', 'nav'];
const bandOrder = stops => { const seen = [...new Set(stops.map(stop => stop.region))]; return { seen, expected: BANDS.filter(band => seen.includes(band)) }; };

describe('the docked nav is reached where it is seen (a11y-focus-order-docked-nav)', { timeout: 180000 }, () => {
  for (const [hash, ready] of [['#/encounter', '#tabpanel-encounter'], ['#/evidence', '.reference-surface']]) {
    it(`puts the six tabs last in the focus order at 390x844 on ${hash}`, async () => {
      await open(hash, PHONE, ready);
      expect(await page.locator('.workspace-secondary').evaluate(node => getComputedStyle(node).position)).toBe('fixed');
      const all = await tabbables();
      expect(all.filter(item => item.positive)).toEqual([]);
      const navIndexes = all.flatMap((item, index) => item.nav ? [index] : []);
      expect(navIndexes).toHaveLength(6);
      const lastBefore = Math.max(...all.flatMap((item, index) => item.main || item.chrome ? [index] : []));
      expect(Math.min(...navIndexes)).toBeGreaterThan(lastBefore);
      // The walk from the top of the page never reaches the bar early, and the bands it does reach come in order.
      const first = await walk(12);
      expect(first.map(stop => stop.region)).not.toContain('nav');
      const { seen, expected } = bandOrder(first);
      expect(seen).toEqual(expected);
      expect(seen.slice(0, 2)).toEqual(['skip', 'header']);
      // And a Tab from the last control inside main steps onto the first tab of the bar.
      await page.evaluate(selector => {
        const inside = [...document.querySelectorAll(`#workspace-main :is(${selector})`)].filter(el => el.checkVisibility() && !el.disabled && Number(el.getAttribute('tabindex') ?? 0) >= 0);
        inside[inside.length - 1].focus();
      }, FOCUSABLE);
      await page.keyboard.press('Tab');
      expect(await focused()).toMatchObject({ region: 'nav', label: 'Encounter' });
      // Where it is drawn has not moved: still pinned across the lower edge of the viewport.
      expect(await page.locator('.workspace-secondary').evaluate(node => {
        const { left, width, bottom } = node.getBoundingClientRect();
        return { left: Math.round(left), width: Math.round(width) === document.documentElement.clientWidth, bottom: Math.round(bottom) === window.innerHeight };
      })).toEqual({ left: 0, width: true, bottom: true });
    });
  }

  it('keeps the tabs between Search and More in the header where they are not docked', async () => {
    await open('#/encounter', DESKTOP);
    expect(await page.locator('.workspace-header .workspace-secondary').count()).toBe(1);
    expect((await walk(10)).map(stop => stop.region)).toEqual(['skip', 'header', 'header', 'nav', 'nav', 'nav', 'nav', 'nav', 'nav', 'header']);
  });

  it('moves the bar across the breakpoint without remounting the More panel beside it', async () => {
    await open('#/encounter', DESKTOP);
    await page.locator('.workspace-utilities > summary').click();
    await page.locator('.workspace-utilities').evaluate(node => { node.dataset.sameElement = 'yes'; });
    for (const width of [768, 390, 769, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator('.workspace-utilities').evaluate(node => ({ open: node.open, kept: node.dataset.sameElement || null, header: !!node.closest('.workspace-header') })), `${width} px`)
        .toEqual({ open: true, kept: 'yes', header: true });
      expect(await page.locator('.workspace-secondary').evaluate(node => !!node.closest('.workspace-header')), `${width} px`).toBe(width > 768);
    }
  });

  it('leaves the docked tabs off the paper, as the header did while it held them', async () => {
    const chrome = () => page.evaluate(() => Object.fromEntries(['.workspace-header', '.workspace-secondary', '.workspace-external']
      .map(selector => { const node = document.querySelector(selector); return [selector, !node ? 'missing' : node.checkVisibility() ? 'shown' : 'hidden']; })));
    await open('#/encounter', { width: 740, height: 900 });
    expect(await chrome()).toEqual({ '.workspace-header': 'shown', '.workspace-secondary': 'shown', '.workspace-external': 'shown' });
    await page.emulateMedia({ media: 'print' });
    expect(await chrome()).toEqual({ '.workspace-header': 'hidden', '.workspace-secondary': 'hidden', '.workspace-external': 'hidden' });
  });
});

// Every disclosure control the accessibility tree exposes, by its computed name.
async function disclosures() {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  return nodes.filter(node => !node.ignored && /disclosure/i.test(node.role?.value || '') && node.name?.value)
    .map(node => node.name.value.replace(/\s+/g, ' ').trim());
}
const repeated = names => [...names.reduce((counts, name) => counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) || 0) + 1), new Map())]
  .filter(([, count]) => count > 1).map(([name, count]) => `${count}x ${name}`);
// The openers that show at this width, each with the study whose row or card holds it.
const openers = (selector, owner) => page.locator(selector).evaluateAll((nodes, heading) => nodes.filter(node => node.checkVisibility()).map(node => ({
  visible: node.firstElementChild.textContent.replace(/\s+/g, ' ').trim(),
  hidden: node.lastElementChild.className,
  owner: (node.closest('tr, article, [data-local-study]').querySelector(heading) || {}).textContent.trim()
})), owner);

describe('each disclosure names what it opens (a11y-duplicate-disclosure-names)', { timeout: 180000 }, () => {
  for (const [hash, viewport, name] of [['#/trials/tables', DESKTOP, 'tables at 1280'], ['#/trials/tables', PHONE, 'tables at 390'], ['#/trials/database', DESKTOP, 'database at 1280'], ['#/trials/database', PHONE, 'database at 390']]) {
    it(`gives no two of them the same name (${name})`, async () => {
      await open(hash, viewport, '.trials-surface summary');
      const names = await disclosures();
      expect(names.length).toBeGreaterThan(3);
      expect(repeated(names)).toEqual([]);
    });
  }

  it('ends every "Source gaps" name with its own study, and leaves the visible wording alone', async () => {
    await open('#/trials/tables', DESKTOP, '.trials-surface summary');
    const gaps = await openers('.trials-surface td details > summary', 'h3');
    expect(gaps.length).toBeGreaterThan(1);
    const names = await disclosures();
    for (const gap of gaps) {
      expect(gap).toMatchObject({ visible: 'Source gaps / confirmation required', hidden: 'sr-only' });
      expect(names).toContain(`Source gaps / confirmation required · ${gap.owner}`);
    }
  });

  it('names the phone criteria opener and each local study opener after its own study', async () => {
    await open('#/trials/tables', PHONE, '.trials-surface summary');
    const cards = await openers('.trials-surface article > details > summary', 'h3');
    const criteria = await disclosures();
    expect(cards.length).toBeGreaterThan(2);
    for (const card of cards) {
      expect(card.visible).toMatch(/^Criteria: \d+ inclusion · \d+ exclusion$/);
      expect(criteria).toContain(`${card.visible} · ${card.owner}`);
    }
    await open('#/trials/database', DESKTOP, '[data-local-study] summary');
    const studies = await openers('[data-local-study] > details > summary', 'h4');
    const local = await disclosures();
    expect(studies.length).toBeGreaterThan(2);
    for (const study of studies) {
      expect(study.visible).toBe('Criteria and visits');
      expect(local).toContain(`Criteria and visits · ${study.owner}`);
    }
  });
});

describe('the search results keep one cursor (a11y-quick-search-two-cursors)', { timeout: 180000 }, () => {
  const cursor = () => page.evaluate(() => {
    const input = document.querySelector('.quick-search input[role="combobox"]'), focused = document.activeElement;
    return {
      activedescendant: input.getAttribute('aria-activedescendant'),
      selected: [...document.querySelectorAll('.quick-search [aria-selected="true"]')].map(option => option.id),
      highlighted: [...document.querySelectorAll('.quick-search__option')].filter(option => getComputedStyle(option).backgroundColor !== 'rgba(0, 0, 0, 0)').map(option => option.id),
      focusedOption: document.activeElement.closest('.quick-search__option')?.id || null,
      focused: focused.className || focused.tagName.toLowerCase()
    };
  });
  const search = async () => {
    await open('#/encounter', DESKTOP);
    await page.keyboard.press('Control+k');
    await page.locator('.quick-search[open] input').fill('nihss');
    await page.locator('.quick-search__option').first().waitFor();
  };

  it('moves Tab past the list instead of onto a second cursor', async () => {
    await search();
    await page.keyboard.press('ArrowDown');
    const chosen = await cursor();
    expect(chosen.selected).toEqual([chosen.activedescendant]);
    expect(chosen.highlighted).toEqual([chosen.activedescendant]);
    // Two presses used to take focus into the list and leave the state and the highlight on another row.
    for (const press of [1, 2]) {
      await page.keyboard.press('Tab');
      const after = await cursor();
      expect(after.focusedOption, `press ${press}`).toBe(null);
      expect(after.selected, `press ${press}`).toEqual([chosen.activedescendant]);
      expect(after.highlighted, `press ${press}`).toEqual([chosen.activedescendant]);
    }
  });

  it('stops at the field and the close button only, however long the list', async () => {
    await search();
    expect(await page.locator('.quick-search__option').count()).toBeGreaterThan(8);
    const stops = [];
    for (let press = 0; press < 8; press += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => { const el = document.activeElement; return el.closest('.quick-search__option') ? 'option' : el.className || el.tagName.toLowerCase(); }));
    }
    // The footer's model, and the order before the fix minus the 19 option stops: field, close, and round again.
    expect(stops).not.toContain('option');
    expect([...new Set(stops)].filter(stop => stop !== 'body').sort()).toEqual(['input', 'quick-search__close']);
  });

  it('still walks the results with the arrow keys and opens one with Enter', async () => {
    await search();
    const ids = await page.locator('.quick-search__option').evaluateAll(nodes => nodes.map(node => node.id));
    expect((await cursor()).activedescendant).toBe(ids[0]);
    await page.keyboard.press('ArrowDown');
    expect((await cursor()).activedescendant).toBe(ids[1]);
    await page.keyboard.press('ArrowUp');
    expect((await cursor()).activedescendant).toBe(ids[0]);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => document.querySelector('.quick-search')?.open === true)).toBe(false);
  });
});

// F2: the case bar shows a short wording at narrow and middle widths while the accessible name carried only the
// long one, so the visible label was absent from the name (WCAG 2.5.3).
describe('the case bar names what it shows (F2)', () => {
  it('keeps both wordings in the accessible name', () => {
    const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/components/CaseBar.jsx'), 'utf8');
    const wording = source.slice(source.indexOf('const Wording ='), source.indexOf('const Wording =') + 400);
    expect(wording).toContain('case-bar__short');
    // A short form the long one already contains stays hidden; one it does not ("Wt", "Glu") is exposed.
    expect(wording).toContain("aria-hidden={String(long).includes(short) || undefined}");
  });
});
