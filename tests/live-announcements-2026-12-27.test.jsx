// What a screen reader is told, and what an unreadable number does to a value already recorded — round 7,
// 2026-12-27 (srann-01, srann-06, EMPTY-05). Synthetic data only.
//
// Every assertion is about one of two mechanisms, both of them Chromium's, and both recorded here from the DOM
// rather than modelled:
//   * a live region that ENTERS the DOM already holding text is announced — Chromium fires liveRegionChanged for
//     the inserted subtree;
//   * a live role or aria-live attached to or taken from a node already in the DOM, with its content unchanged,
//     announces NOTHING.
// So "announced when it happens" is written here as "the element was inserted carrying its live role and its text",
// and "not announced" as "the role arrived afterwards" or "nothing was inserted". The recorder below is a
// MutationObserver reading exactly those two facts.
//
// The numbers and the dose are the app's own arithmetic for the entries typed (TNK 0.25 mg/kg of 82 kg = 20.5 mg);
// the expected BP and weight are what the clinician entered before the refused entry, because a refusal must leave
// them untouched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const UNREADABLE = 'Not recorded: enter a number.';
const PHONE = { width: 390, height: 780 }, DESKTOP = { width: 1440, height: 1000 };

// Records the two mechanisms above. `inserted`: every element that entered the DOM already being a live region with
// text in it. `roleArrived`: every element already in the DOM that gained a live role or aria-live while holding
// text — the silent case. Marked and read per action, so each test speaks about its own action alone.
const RECORDER = `(() => {
  const LIVE_BY_ROLE = { status: 'polite', alert: 'assertive', log: 'polite' };
  const politeness = node => {
    const explicit = node.getAttribute('aria-live');
    if (explicit) return explicit === 'off' ? null : explicit;
    return LIVE_BY_ROLE[(node.getAttribute('role') || '').toLowerCase()] || null;
  };
  const text = node => (node.textContent || '').replace(/\\s+/g, ' ').trim();
  const name = node => node.tagName.toLowerCase() + (node.id ? '#' + node.id : '')
    + (typeof node.className === 'string' && node.className.trim() ? '.' + node.className.trim().split(/\\s+/).join('.') : '');
  const hidden = node => !node.isConnected || (typeof node.checkVisibility === 'function' && !node.checkVisibility())
    || Boolean(node.closest('[aria-hidden="true"]'));
  const log = { inserted: [], roleArrived: [] };
  window.__live = log;
  window.__liveMark = () => { log.inserted.length = 0; log.roleArrived.length = 0; };
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') {
        for (const added of record.addedNodes) {
          if (added.nodeType !== 1) continue;
          for (const node of [added, ...added.querySelectorAll('*')]) {
            if (politeness(node) && text(node) && !hidden(node)) {
              log.inserted.push({ node: name(node), role: node.getAttribute('role'), live: node.getAttribute('aria-live'), text: text(node) });
            }
          }
        }
      } else if (politeness(record.target) && text(record.target) && !hidden(record.target)) {
        log.roleArrived.push({ node: name(record.target), attribute: record.attributeName, was: record.oldValue, text: text(record.target) });
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['role', 'aria-live'] });
})();`;

let browser, files, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.live-announcements-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(hash, viewport = DESKTOP) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, timezoneId: 'America/Los_Angeles' });
  await context.addInitScript(RECORDER);
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><head></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    if (relative.startsWith('data/') && fs.existsSync(path.join(root, relative))) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  return page;
}

const mark = () => page.evaluate(() => window.__liveMark());
const recorded = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__live)));
// Typed, not filled: only a real keystroke makes a type="number" control report an entry it could not read.
async function retype(selector, text) {
  await page.locator(selector).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
}
const messageUnder = selector => page.locator(selector).evaluate(node => {
  const message = node.closest('label')?.querySelector('.field-error');
  return message ? { text: message.textContent, role: message.getAttribute('role') } : null;
});
const field = (id, label) => `#calc-${id} input[aria-label="${label}"]`;
const WEIGHT = field('tnk', 'Weight (kg)'), SYSTOLIC = field('abcd2', 'First BP after TIA: systolic (mmHg)');
const result = id => page.locator(`#calc-${id} .calc-result`).innerText();
async function dosed() {
  await open('#/tools/tnk');
  await page.locator(WEIGHT).fill('82');
  await page.getByLabel('Drug and dosing').selectOption('tnk');
}

describe('a number the app cannot read leaves the recorded one alone, and says so (srann-01)', { timeout: 180000 }, () => {
  const refusedOnce = async (selector, kept) => {
    // The entry is refused: nothing is recorded, which is not the same as recording an empty field.
    expect(await page.locator(selector).inputValue()).toBe(kept);
    // And the refusal is announced: the message element enters the DOM already carrying role="alert".
    expect(await messageUnder(selector)).toEqual({ text: UNREADABLE, role: 'alert' });
    const log = await recorded();
    expect(log.inserted.filter(entry => entry.text === UNREADABLE).map(entry => entry.role)).toEqual(['alert']);
    expect(log.roleArrived.filter(entry => entry.text === UNREADABLE)).toEqual([]);
  };
  it('keeps the weight, and the dose from it, when "9e" is typed over it', async () => {
    await dosed();
    const dose = await result('tnk');
    expect(dose).toContain('20.5 mg');
    await mark();
    await retype(WEIGHT, '9e');
    await refusedOnce(WEIGHT, '82');
    expect(await result('tnk')).toBe(dose);
    // A readable weight changes the dose inside the status region that was there, so the change is announced.
    await page.locator('#calc-tnk .calc-result').evaluate(node => { node.dataset.sameNode = 'yes'; });
    await retype(WEIGHT, '70');
    expect(await result('tnk')).toContain('17.5 mg');
    expect(await page.locator('#calc-tnk .calc-result').evaluate(node => [node.dataset.sameNode, node.getAttribute('role')])).toEqual(['yes', 'status']);
  });

  it('still clears a value the clinician clears on purpose, and takes the correction after a refusal', async () => {
    await open('#/tools/abcd2');
    await page.locator(SYSTOLIC).fill('150');
    await mark();
    await retype(SYSTOLIC, '16e');
    await refusedOnce(SYSTOLIC, '150');
    // Leaving the field and returning changes nothing: the refusal, and the value under it, stand.
    await page.locator(SYSTOLIC).click();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    await refusedOnce(SYSTOLIC, '150');
    // Delete over the value is an entry cleared on purpose, not a refusal.
    await page.locator(SYSTOLIC).click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    expect([await page.locator(SYSTOLIC).inputValue(), await messageUnder(SYSTOLIC)]).toEqual(['', null]);
    await retype(SYSTOLIC, '165');
    expect([await page.locator(SYSTOLIC).inputValue(), await messageUnder(SYSTOLIC)]).toEqual(['165', null]);
  });

  it('keeps the recorded value when a comma entry reads two ways', async () => {
    await open('#/tools/dawn');
    const hours = field('dawn', 'Hours from last known well');
    await page.locator(hours).fill('10');
    await retype(hours, '1,500');
    expect(await page.locator(hours).inputValue()).toBe('10');
    expect((await messageUnder(hours)).text)
      .toBe('Not recorded: "1,500" reads as 1500 or as 1.5. Enter it with a decimal point, or with no thousands separator.');
  });
});

describe('an out-of-range number is announced too, not only shown (srann-06)', { timeout: 180000 }, () => {
  // A worksheet's range message has no live role of its own: the result, a status region, names the field.
  it.each([['First BP after TIA: systolic (mmHg)', '4001'], ['Age (years)', '260']])('the result names %s when it is out of range', async (label, value) => {
    await open('#/tools/abcd2');
    await retype(field('abcd2', label), value);
    expect((await messageUnder(field('abcd2', label))).text).toMatch(/^Out of range: enter \d+–\d+\.$/);
    expect(await page.locator(field('abcd2', label)).getAttribute('aria-invalid')).toBe('true');
    expect(await result('abcd2')).toContain(`${label} out of range`);
  });
});

describe('the phone jump does not offer candidates the screen ruled out (EMPTY-05)', { timeout: 180000 }, () => {
  it('names the screen result when nothing is left to show', async () => {
    await open('#/trials/screener', PHONE);
    await page.getByRole('button', { name: 'TIA', exact: true }).click();
    await page.locator('#trial-exact-onset').waitFor();
    await page.waitForTimeout(400);
    const jump = page.getByRole('button', { name: /↓$/ });
    expect(await jump.first().innerText()).toMatch(/^View \d+ possible candidates? ↓$/);
    const review = page.locator('details').filter({ hasText: 'Optional exclusion review' }).first();
    await review.evaluate(node => { node.open = true; });
    await page.waitForTimeout(300);
    const selects = review.locator('select');
    for (let index = 0; index < await selects.count(); index += 1) await selects.nth(index).selectOption('true');
    await page.waitForTimeout(700);
    expect(await page.locator('#trial-results-status').innerText()).toContain('0 potential matches');
    expect(await page.locator('#trial-results [data-trial]').count()).toBe(0);
    expect(await jump.first().innerText()).toBe('View the screen result ↓');
    expect(await page.getByRole('button', { name: /possible candidate/ }).count()).toBe(0);
    // It still goes to the result, which is what a phone has to scroll to in order to read what was not met.
    await jump.first().click();
    expect(await page.evaluate(() => document.activeElement.id)).toBe('trial-results-status');
  });
});
