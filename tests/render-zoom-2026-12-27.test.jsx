// Resize Text (2026-12-27), synthetic data only. A clinician who enlarges text to 200% must still be able to read and
// operate every control: the page may reflow, but nothing may be laid out past the edge of the screen, no label may
// paint on top of its neighbour, and no surface may need to be dragged sideways. Expected values come from WCAG 2.2
// (1.4.4 Resize Text, 1.4.10 Reflow) and from the stated layout rules, not from the implementation — so the assertions
// are "inside its own box" and "no horizontal scrollbar", never a pinned pixel.
//
// 200% text zoom is the browser's text-only zoom: the root font size doubled, the viewport unchanged. The same
// surfaces are checked at the default text size too, because the fix for one must not move the other.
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
  const outdir = path.join(root, '.render-zoom-2026-12-27-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')],
    charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const shell = '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>';
async function open(hash, viewport, options) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', locale: 'en-US', ...options });
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: shell });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: read('data/clinical-reference.json') });
    if (relative.endsWith('.woff2')) return route.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(root, relative)) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  // Every surface but the Encounter is a lazy chunk: measuring its placeholder measures nothing.
  await page.waitForFunction(() => !/Loading (trials|evidence|calculators|protocols|encounter|install)/i.test(document.body.innerText));
  await fontsApplied(page);
  await settle();
}
const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
// Text-only zoom, as a browser applies it: the root font size, not the viewport.
const enlarge = async (percent = 200) => {
  await page.evaluate(size => { document.documentElement.style.fontSize = `${size}%`; }, percent);
  await settle();
};
const openEveryDisclosure = async () => {
  for (let pass = 0; pass < 2; pass++) {
    await page.evaluate(() => { for (const d of document.querySelectorAll('details')) if (!d.classList.contains('workspace-utilities')) d.open = true; });
    await settle();
  }
};

// What the page itself can tell us about overflow, with no pixel expectation in it:
//   scroll     — the horizontal scrollbar the document offers (WCAG 1.4.10 allows none)
//   crossing   — visible boxes laid out past either edge of the viewport, excluding anything a non-scrolling
//                ancestor clips back inside and anything inside a strip that scrolls sideways on purpose
//   spilling   — an element's own text painted outside its own content box, which is how a label in a fixed
//                grid cell ends up on top of the next cell's label
const overflow = () => page.evaluate(() => {
  const de = document.documentElement, vw = innerWidth;
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '')
    + ' «' + ((el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 44)) + '»';
  const shown = el => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true }) && el.getClientRects().length > 0;
  const hidden = el => {                                   // the visually-hidden pattern, anywhere up the tree
    for (let n = el; n && n !== de; n = n.parentElement) {
      const cs = getComputedStyle(n), b = n.getBoundingClientRect();
      if (cs.clipPath !== 'none' && b.width <= 2 && b.height <= 2) return true;
      if (parseFloat(cs.opacity) === 0) return true;
    }
    return false;
  };
  const clipper = el => {
    for (let n = el.parentElement; n && n !== de; n = n.parentElement) {
      const ox = getComputedStyle(n).overflowX;
      if (/(auto|scroll|hidden|clip)/.test(ox)) return { node: n, scrolls: /(auto|scroll)/.test(ox) };
    }
    return null;
  };
  const all = [...document.body.querySelectorAll('*')].filter(el => shown(el) && !hidden(el));
  const crossing = [], spilling = [], range = document.createRange();
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 || r.height > 0) {
      const over = Math.max(r.right - vw, -r.left);
      if (over > 1) {
        const c = clipper(el);
        const contained = c && (c.scrolls || (c.node.getBoundingClientRect().right <= vw + 1 && c.node.getBoundingClientRect().left >= -1));
        const parent = el.parentElement;
        const sameAsParent = parent && parent !== document.body && shown(parent)
          && Math.abs(parent.getBoundingClientRect().right - r.right) < 1.5 && parent.getBoundingClientRect().right - vw > 0.5;
        if (!contained && !sameAsParent) crossing.push({ el: name(el), over: +over.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1) });
      }
    }
    const cs = getComputedStyle(el);
    if (!/visible/.test(cs.overflowX) || /^(inline|ruby|contents)$/.test(cs.display)) continue;
    let left = Infinity, right = -Infinity, any = false;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) { if (rect.width <= 0) continue; left = Math.min(left, rect.left); right = Math.max(right, rect.right); any = true; }
    }
    if (!any) continue;
    const box = el.getBoundingClientRect();
    const inner = [box.left + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0),
      box.right - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0)];
    const out = Math.max(right - inner[1], inner[0] - left);
    if (out > 1) spilling.push({ el: name(el), out: +out.toFixed(1), boxWidth: +(inner[1] - inner[0]).toFixed(1) });
  }
  const se = document.scrollingElement || de;
  return { scroll: +(se.scrollWidth - se.clientWidth).toFixed(1), crossing, spilling };
});
const clean = report => ({ scroll: report.scroll <= 1 ? 0 : report.scroll, crossing: report.crossing, spilling: report.spilling });
const NOTHING = { scroll: 0, crossing: [], spilling: [] };

// The rect a control is actually painted in, and whether a press at its centre reaches it.
const control = (selector, within) => page.evaluate(([selector, within]) => {
  const el = document.querySelector(selector), box = el.getBoundingClientRect();
  const host = within ? document.querySelector(within).getBoundingClientRect() : null;
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return {
    insideViewport: box.left >= -1 && box.right <= innerWidth + 1,
    insideHost: !host || (box.left >= host.left - 1 && box.right <= host.right + 1),
    reachable: !!hit && (hit === el || el.contains(hit) || hit.contains(el)),
    width: +box.width.toFixed(1), right: +box.right.toFixed(1), hostRight: host ? +host.right.toFixed(1) : null
  };
}, [selector, within]);

// Where an overlay's dismiss control sits relative to the title block beside it.
const headShape = selector => page.evaluate(sel => {
  const row = document.querySelector(sel);
  const title = row.firstElementChild.getBoundingClientRect(), close = row.querySelector('button').getBoundingClientRect();
  return { beside: close.left >= title.right - 1, onOneLine: close.top < title.bottom + 1 };
}, selector);

const PHONE = { width: 320, height: 900 };

describe('200% text zoom: the Encounter', () => {
  // R-01 (safety). The vitals and lab grids keep three fixed fractions at every width below 1232 px, so at 200% a
  // label is wider than its own cell. Overprinted labels left the reader unable to tell the systolic box from the
  // diastolic one — and presenting blood pressure gates IV thrombolysis.
  it('keeps every field label inside its own column, with no two labels painted on top of each other', async () => {
    for (const width of [320, 360, 390]) {
      await open('#/encounter', { width, height: 900 });
      await openEveryDisclosure();
      await enlarge(200);
      const labels = await page.evaluate(() => {
        const range = document.createRange();
        const measured = [];
        for (const span of document.querySelectorAll('.workspace-field > span')) {
          if (!span.getClientRects().length) continue;
          const cs = getComputedStyle(span), box = span.getBoundingClientRect();
          let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, any = false;
          for (const node of span.childNodes) {
            if (node.nodeType !== 3 || !node.textContent.trim()) continue;
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) {
              if (rect.width <= 0) continue;
              left = Math.min(left, rect.left); right = Math.max(right, rect.right);
              top = Math.min(top, rect.top); bottom = Math.max(bottom, rect.bottom); any = true;
            }
          }
          if (!any) continue;
          measured.push({ text: span.textContent.trim(), left, right, top, bottom,
            boxRight: box.right - (parseFloat(cs.paddingRight) || 0), boxLeft: box.left + (parseFloat(cs.paddingLeft) || 0) });
        }
        const outside = measured.filter(m => m.right - m.boxRight > 1 || m.boxLeft - m.left > 1)
          .map(m => `${m.text} (+${(m.right - m.boxRight).toFixed(1)} px)`);
        const collisions = [];
        for (let i = 0; i < measured.length; i++) for (let j = i + 1; j < measured.length; j++) {
          const a = measured[i], b = measured[j];
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)
            collisions.push(`${a.text} / ${b.text}`);
        }
        return { counted: measured.length, outside, collisions };
      });
      expect(labels.counted, `${width} px: no labels measured`).toBeGreaterThan(20);
      expect({ width, ...labels, counted: undefined }).toEqual({ width, counted: undefined, outside: [], collisions: [] });
      await context.close(); context = null;
    }
  }, 180000);

  // R-03. The NIHSS source control chooses between an itemised score and a reported total — whether the app computes
  // the score or trusts the number it was given. Its track could not shrink, so it pushed "Reported total" off the
  // screen and gave the whole Encounter a sideways drag.
  it('wraps the NIHSS source control inside its column instead of scrolling the page sideways', async () => {
    await open('#/encounter', PHONE);
    await enlarge(200);
    const track = await page.evaluate(() => {
      const el = document.querySelector('.nihss-head > .segmented'), box = el.getBoundingClientRect();
      const host = el.parentElement.getBoundingClientRect();
      const options = [...el.querySelectorAll('label > span')].map(span => ({
        label: span.textContent.trim(), onScreen: span.getBoundingClientRect().right <= innerWidth + 1
      }));
      return { insideHost: box.right <= host.right + 1 && box.left >= host.left - 1, options };
    });
    expect(track.insideHost).toBe(true);
    expect(track.options).toEqual([{ label: 'Itemized', onScreen: true }, { label: 'Reported total', onScreen: true }]);
    expect(clean(await overflow())).toEqual(NOTHING);
  }, 120000);

  it('reflows the whole Encounter into a 320 px screen in both themes', async () => {
    for (const colorScheme of ['light', 'dark']) {
      await open('#/encounter', PHONE, { colorScheme });
      await openEveryDisclosure();
      await enlarge(200);
      expect({ colorScheme, ...clean(await overflow()) }).toEqual({ colorScheme, ...NOTHING });
      await context.close(); context = null;
    }
  }, 180000);
});

describe('200% text zoom: Calculators, Evidence and search', () => {
  // R-08. The index is the entry point to every scoring tool; its two fixed columns cut the right-hand names at the
  // screen edge, so "ICH volume" could not be told from "ICH score" without dragging the page sideways.
  it('drops the Calculators index to one column rather than cut an entry name', async () => {
    await open('#/tools', PHONE);
    await enlarge(200);
    const links = await page.evaluate(() => {
      const list = document.querySelector('.tools-surface .tool-links'), box = list.getBoundingClientRect();
      const host = list.parentElement.getBoundingClientRect();
      return { columns: getComputedStyle(list).gridTemplateColumns.split(' ').length, insideHost: box.right <= host.right + 1,
        entries: [...list.children].filter(li => li.getBoundingClientRect().right > innerWidth + 1).map(li => li.textContent.trim()) };
    });
    expect(links).toEqual({ columns: 1, insideHost: true, entries: [] });
    expect(clean(await overflow())).toEqual(NOTHING);
  }, 120000);

  // R-07. The count is how a clinician knows how many topics sit under each heading before opening a section. It was
  // laid out past the right edge of a 320 px screen. It still shares the title's first line, which is the design.
  it('keeps every Evidence section heading and its topic count on screen, the count beside the title', async () => {
    await open('#/evidence', PHONE);
    await enlarge(200);
    const headings = await page.evaluate(() => [...document.querySelectorAll('.reference-group > h2')].map(h2 => {
      const count = h2.querySelector('span'), box = h2.getBoundingClientRect(), tag = count.getBoundingClientRect();
      return { title: h2.textContent.trim().slice(0, 40), countOnScreen: tag.right <= innerWidth + 1 && tag.left >= -1,
        countInsideHeading: tag.right <= box.right + 1, countOnFirstLine: tag.top < box.top + tag.height + 1 };
    }));
    expect(headings.length).toBeGreaterThan(3);
    for (const h of headings) expect(h).toEqual({ ...h, countOnScreen: true, countInsideHeading: true, countOnFirstLine: true });
    expect(clean(await overflow())).toEqual(NOTHING);
  }, 120000);

  // R-10. The chip row is the fast path from search to the IVT contraindication list; a chip wider than the dialog was
  // cut at its border with no ellipsis, during a code stroke.
  it('keeps every search jump chip inside the search dialog', async () => {
    await open('#/encounter', PHONE);
    await page.keyboard.press('Control+K');
    await page.locator('.quick-search__chips a[role="option"]').first().waitFor();
    await enlarge(200);
    const chips = await page.evaluate(() => {
      const dialog = document.querySelector('.quick-search').getBoundingClientRect();
      return [...document.querySelectorAll('.quick-search__chips a[role="option"]')]
        .map(a => ({ label: a.textContent.trim(), box: a.getBoundingClientRect() }))
        .filter(c => c.box.right > dialog.right + 1 || c.box.right > innerWidth + 1)
        .map(c => `${c.label} ends at ${c.box.right.toFixed(1)} px, dialog at ${dialog.right.toFixed(1)} px`);
    });
    expect(chips).toEqual([]);
    expect(clean(await overflow())).toEqual(NOTHING);
  }, 120000);
});

describe('200% text zoom: Trials', () => {
  // R-04. The cut-off half of each local-study card was the value, not the label: enrolment windows, target enrolment
  // and study design for the studies a clinician is deciding whether to screen a patient for.
  it('keeps the local-study cards and their values inside a 320 px screen', async () => {
    await open('#/trials/database', PHONE);
    await page.locator('[data-local-study]').first().waitFor();
    await openEveryDisclosure();
    await enlarge(200);
    expect(clean(await overflow())).toEqual(NOTHING);
    const cards = await page.evaluate(() => [...document.querySelectorAll('[data-local-study]')]
      .filter(li => li.getBoundingClientRect().right > innerWidth + 1).map(li => li.dataset.localStudy));
    expect(cards).toEqual([]);
  }, 120000);

  // R-05. The dialog's only visible dismiss affordance was cut to "Cl" by the dialog's own edge, and on a touch device
  // there is no Escape key to fall back on.
  it('keeps the trial-details Close button whole, inside the dialog and pressable', async () => {
    await open('#/trials', PHONE);
    await enlarge(200);
    await page.getByRole('button', { name: 'STEP', exact: true }).click();
    await page.locator('.trial-details').waitFor();
    await settle();
    const close = await control('.trial-details button[aria-label="Close trial details"]', '.trial-details');
    expect(close).toEqual({ ...close, insideViewport: true, insideHost: true, reachable: true });
  }, 120000);

  // R-12. A scrollbar on one tab at one layout switch, with nothing beyond the edge, sends a clinician hunting for
  // content that is not there and makes vertical scrolling drift sideways over the eligibility rows.
  it('offers no horizontal scrollbar at the width where the screener switches to two panes', async () => {
    for (const width of [1024, 1031]) {
      await open('#/trials', { width, height: 900 });
      await enlarge(200);
      expect({ width, ...clean(await overflow()) }).toEqual({ width, ...NOTHING });
      await context.close(); context = null;
    }
  }, 180000);
});

describe('200% text zoom: the page shell', () => {
  // R-06. This sheet is shown to the iOS users the app most wants to install it, and its top-right dismiss control —
  // the first place a phone user looks — was an empty outline with the ✕ itself off the screen.
  it('keeps the install sheet close button inside the sheet and pressable', async () => {
    await open('#/encounter', PHONE);
    await enlarge(200);
    await page.locator('details.workspace-utilities > summary').click();
    await page.getByRole('button', { name: 'Install app' }).click();
    await page.locator('.install-sheet').waitFor();
    await settle();
    const close = await control('.install-sheet button[aria-label="Close install instructions"]', '.install-sheet');
    expect(close).toEqual({ ...close, insideViewport: true, insideHost: true, reachable: true });
  }, 120000);

  // R-11. In the 40 px band where the primary nav first un-docks, the track broke out of the header's content column
  // and hung outside the page frame — which reads as a broken render in a tool asking to be trusted with decisions.
  it('keeps the primary nav inside the header, aligned with the brand, where it first un-docks', async () => {
    for (const width of [769, 790, 808]) {
      await open('#/encounter', { width, height: 900 });
      await enlarge(200);
      const header = await page.evaluate(() => {
        const bar = document.querySelector('.workspace-header'), nav = document.querySelector('.workspace-secondary');
        const cs = getComputedStyle(bar), box = bar.getBoundingClientRect();
        const inner = [box.left + (parseFloat(cs.paddingLeft) || 0), box.right - (parseFloat(cs.paddingRight) || 0)];
        const navBox = nav.getBoundingClientRect(), brand = document.querySelector('.workspace-brand').getBoundingClientRect();
        return { docked: getComputedStyle(nav).position === 'fixed', insideHeader: navBox.left >= inner[0] - 1 && navBox.right <= inner[1] + 1,
          startsWithBrand: Math.abs(navBox.left - brand.left) <= 1 };
      });
      expect({ width, ...header }).toEqual({ width, docked: false, insideHeader: true, startsWithBrand: true });
      expect({ width, ...clean(await overflow()) }).toEqual({ width, ...NOTHING });
      await context.close(); context = null;
    }
  }, 180000);
});

// R-02 is the one finding at the default text size: 683 x 384 is a 1366 x 768 laptop at 200% browser zoom, and the
// short-landscape rule trimmed away the reservation the bottom-docked tab bar needs, parking the last ~61 px of every
// tab behind it for good.
describe('short landscape windows keep the docked tab bar out of the content', () => {
  const SURFACES = [['Calculators', '#/tools'], ['FTE', '#/fte'], ['Trials screener', '#/trials'], ['Trials tables', '#/trials/tables'],
    ['Trials database', '#/trials/database'], ['Evidence', '#/evidence']];
  // 681-768 x <=500 is the overlap of the short-landscape rule and the docked-nav range; the four corners around it
  // are where the dock either un-docks or was already reserved for.
  for (const [width, height] of [[700, 450], [683, 384], [680, 480], [768, 501], [769, 480]]) {
    it(`reserves the dock and leaves every control reachable at ${width} x ${height}`, async () => {
      for (const [name, hash] of SURFACES) {
        await open(hash, { width, height });
        await openEveryDisclosure();
        const bottom = await page.evaluate(async () => {
          const nav = document.querySelector('.workspace-secondary');
          const docked = getComputedStyle(nav).position === 'fixed';
          const se = document.scrollingElement;
          window.scrollTo(0, se.scrollHeight);
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          const bar = nav.getBoundingClientRect();
          // Nothing may stay behind the bar once the page is scrolled as far as it goes. Only a docked bar is asked
          // about: un-docked, it rides in the header, where covering scrolled-away content is what a header does.
          const covered = [];
          if (docked) for (const el of document.querySelectorAll('a[href],button:not([disabled]),summary,input,select,textarea')) {
            if (nav.contains(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) continue;
            if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue;   // not wholly in view
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (hit && nav.contains(hit)) covered.push((el.getAttribute('aria-label') || el.textContent || el.id).trim().replace(/\s+/g, ' ').slice(0, 44));
          }
          // A docked bar must be paid for in page padding; an un-docked one needs nothing.
          const reserved = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
          return { docked, reservesTheDock: !docked || reserved >= bar.height - 1.5, covered };
        });
        expect({ surface: name, ...bottom }).toEqual({ surface: name, docked: width <= 768, reservesTheDock: true, covered: [] });
        await context.close(); context = null;
      }
    }, 240000);
  }
});

// Everything above reflows at 200%. None of it may move at the default text size: these are the places the reflow
// rules touch, measured at the size the design was drawn for.
describe('the default text size is unchanged', () => {
  it('keeps the Calculators index at two columns below 640 px and four above', async () => {
    for (const [width, columns] of [[320, 2], [390, 2], [480, 2], [639, 2], [640, 4], [900, 4]]) {
      await open('#/tools', { width, height: 900 });
      const shape = await page.evaluate(() => {
        const list = document.querySelector('.tools-surface .tool-links');
        const tracks = getComputedStyle(list).gridTemplateColumns.split(' ').map(parseFloat);
        return { columns: tracks.length, even: new Set(tracks.map(w => w.toFixed(1))).size === 1 };
      });
      expect({ width, ...shape }).toEqual({ width, columns, even: true });
      await context.close(); context = null;
    }
  }, 180000);

  it('keeps the Encounter toolbar switches on one line at 320 px and the NIHSS source beside its heading', async () => {
    await open('#/encounter', PHONE);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.segmented')].map(el => ({
      label: (el.querySelector('legend')?.textContent || '').trim(),
      lines: new Set([...el.querySelectorAll('label')].map(l => Math.round(l.getBoundingClientRect().top))).size
    })));
    expect(rows.length).toBeGreaterThan(2);
    for (const row of rows) expect(row).toEqual({ ...row, lines: 1 });
  }, 120000);

  it('keeps the Evidence counts, the local-study columns and the two dialog heads on one line', async () => {
    await open('#/evidence', { width: 390, height: 900 });
    const headings = await page.evaluate(() => [...document.querySelectorAll('.reference-group > h2')].map(h2 => {
      const tag = h2.querySelector('span').getBoundingClientRect();
      return tag.top < h2.getBoundingClientRect().top + tag.height + 1;
    }));
    expect(headings.length).toBeGreaterThan(3);
    expect(headings.every(Boolean)).toBe(true);
    await context.close(); context = null;

    await open('#/trials/database', { width: 390, height: 900 });
    await page.locator('[data-local-study]').first().waitFor();
    await openEveryDisclosure();
    const facts = await page.evaluate(() => [...document.querySelectorAll('.local-study-facts')].map(dl => {
      const [term, value] = [dl.querySelector('dt').getBoundingClientRect(), dl.querySelector('dd').getBoundingClientRect()];
      return { sideBySide: value.left >= term.right - 1, labelFits: term.width > 10 };
    }));
    expect(facts.length).toBeGreaterThan(2);
    for (const row of facts) expect(row).toEqual({ sideBySide: true, labelFits: true });
    await context.close(); context = null;

    // Both overlays keep the dismiss control beside the title, on its line, at the default text size: the reflow
    // rule shrinks the title block, it does not drop the control to a line of its own.
    for (const width of [320, 390, 414, 768]) {
      await open('#/trials', { width, height: 900 });
      await page.getByRole('button', { name: 'STEP', exact: true }).click();
      await page.locator('.trial-details').waitFor();
      expect({ width, ...await headShape('.trial-details__head') }).toEqual({ width, beside: true, onOneLine: true });
      await context.close(); context = null;

      await open('#/encounter', { width, height: 900 });
      await page.locator('details.workspace-utilities > summary').click();
      await page.getByRole('button', { name: 'Install app' }).click();
      await page.locator('.install-sheet').waitFor();
      expect({ width, ...await headShape('.install-sheet__head') }).toEqual({ width, beside: true, onOneLine: true });
      await context.close(); context = null;
    }
  }, 300000);

  it('offers no horizontal scrollbar on any surface at a phone, tablet and desktop width', async () => {
    for (const [name, hash] of [['Encounter', '#/encounter'], ['Calculators', '#/tools'], ['FTE', '#/fte'], ['Trials', '#/trials'],
      ['Trials database', '#/trials/database'], ['Evidence', '#/evidence']]) {
      for (const width of [320, 768, 1024, 1440]) {
        await open(hash, { width, height: 900 });
        await openEveryDisclosure();
        const scroll = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
        expect({ name, width, scroll: scroll <= 1 ? 0 : scroll }).toEqual({ name, width, scroll: 0 });
        await context.close(); context = null;
      }
    }
  }, 300000);
});
