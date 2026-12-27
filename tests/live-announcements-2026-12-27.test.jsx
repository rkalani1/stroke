// What a screen reader is told, and what an unreadable number does to a value already recorded — round 7,
// 2026-12-27 (srann-01, srann-04 … srann-07, srann-09, EMPTY-04, EMPTY-05). Synthetic data only.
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
// the expected BP, glucose and weight are what the clinician entered before the refused entry, because a refusal
// must leave them untouched.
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
  // http://stroke.test is not a secure origin, so there is no navigator.clipboard to write to; the copy path is
  // exercised with a stub that succeeds, because what is under test is what the case bar says about the result.
  if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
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
// The stylesheet is not served to these pages, so the case bar's labels are not uppercased by text-transform and
// its separators collapse differently: the item is read case-insensitively, with its spacing normalised.
const caseBar = async () => (await page.locator('.case-bar').innerText()).replace(/\s+/g, ' ');

async function ischemicEncounter() {
  await open('#/encounter');
  await page.locator('#input-age').waitFor();
  await page.selectOption('#input-diagnosis', 'ischemic');
  await page.waitForTimeout(300);
  await page.locator('#input-age').fill('71');
  await page.locator('#input-weight').fill('82');
  await page.locator('#input-sbp').fill('150');
  await page.locator('#input-dbp').fill('88');
  await page.locator('#input-glucose').fill('142');
  await page.getByLabel('Selected IV thrombolytic').selectOption('TNK');
  await page.waitForTimeout(600);
}

describe('a number the app cannot read leaves the recorded one alone, and says so (srann-01)', { timeout: 180000 }, () => {
  it.each([
    ['#input-sbp', '16e', '150', /BP\s*150\/88/i],
    ['#input-dbp', '9e', '88', /BP\s*150\/88/i],
    ['#input-glucose', '9e', '142', /Glu(?:cose)?\s*Glu?\s*142/i]
  ])('keeps %s at its recorded value when "%s" is typed over it', async (selector, slip, kept, barReads) => {
    await ischemicEncounter();
    const dose = await page.locator('#calc-alteplase .workspace-result').innerText();
    expect(dose).toContain('TNK 20.5 mg');
    await mark();
    await retype(selector, slip);
    // The entry is refused: nothing is recorded, which is not the same as recording an empty field.
    expect(await page.locator(selector).inputValue()).toBe(kept);
    expect(await caseBar()).toMatch(barReads);
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toBe(dose);
    // And the refusal is announced: the message element enters the DOM already carrying role="alert".
    expect(await messageUnder(selector)).toEqual({ text: UNREADABLE, role: 'alert' });
    const log = await recorded();
    expect(log.inserted.filter(entry => entry.text === UNREADABLE).map(entry => entry.role)).toEqual(['alert']);
    expect(log.roleArrived.filter(entry => entry.text === UNREADABLE)).toEqual([]);
  });

  it('still clears a value the clinician clears on purpose, and takes the correction after a refusal', async () => {
    await ischemicEncounter();
    await retype('#input-sbp', '16e');
    expect(await page.locator('#input-sbp').inputValue()).toBe('150');
    // Leaving the field and returning changes nothing: the refusal, and the value under it, stand.
    await page.locator('#input-sbp').click();
    await page.locator('#input-dbp').click();
    await page.waitForTimeout(200);
    expect(await page.locator('#input-sbp').inputValue()).toBe('150');
    expect((await messageUnder('#input-sbp')).text).toBe(UNREADABLE);
    // Delete over the value is an entry cleared on purpose, not a refusal.
    await page.locator('#input-sbp').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    expect([await page.locator('#input-sbp').inputValue(), await messageUnder('#input-sbp')]).toEqual(['', null]);
    expect(await caseBar()).toMatch(/BP\s*—\s*not entered/i);
    await retype('#input-sbp', '165');
    expect([await page.locator('#input-sbp').inputValue(), await messageUnder('#input-sbp')]).toEqual(['165', null]);
    expect(await caseBar()).toMatch(/BP\s*165\/88/i);
  });

  it('keeps the recorded value when a comma entry reads two ways', async () => {
    await ischemicEncounter();
    await retype('#input-glucose', '1,500');
    expect(await page.locator('#input-glucose').inputValue()).toBe('142');
    expect((await messageUnder('#input-glucose')).text)
      .toBe('Not recorded: "1,500" reads as 1500 or as 1.5. Enter it with a decimal point, or with no thousands separator.');
    expect(await caseBar()).toMatch(/Glu(?:cose)?\s*Glu?\s*142/i);
  });
});

describe('an out-of-range number is announced too, not only shown (srann-06)', { timeout: 180000 }, () => {
  it('announces "Out of range" for an age the Encounter will not use', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.waitForTimeout(300);
    await mark();
    await retype('#input-age', '260');
    const message = 'Out of range: enter 0–120.';
    expect(await messageUnder('#input-age')).toEqual({ text: message, role: 'alert' });
    expect(await page.locator('#input-age').getAttribute('aria-invalid')).toBe('true');
    const log = await recorded();
    expect(log.inserted.filter(entry => entry.text === message).map(entry => entry.role)).toEqual(['alert']);
    expect(log.roleArrived.filter(entry => entry.text === message)).toEqual([]);
  });
});

describe('the dose panel names only what is missing (srann-05, EMPTY-04)', { timeout: 180000 }, () => {
  const pending = () => page.locator('#calc-alteplase .workspace-result').innerText();
  it('asks for the drug, the weight, or both — whichever the encounter has not got', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.waitForTimeout(400);
    expect(await pending()).toBe('Select a drug and enter weight.');
    await retype('#input-weight', '80');
    expect(await pending()).toBe('Select a drug.');
    await page.locator('#input-weight').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Tab');
    await page.getByLabel('Selected IV thrombolytic').selectOption('TNK');
    await page.waitForTimeout(400);
    expect(await pending()).toBe('Enter the weight.');
    // The line below it says the same thing, so the two no longer contradict each other.
    expect(await page.locator('#tabpanel-encounter').innerText()).toContain('Enter the weight to see the dose.');
    await retype('#input-weight', '900');
    expect(await pending()).toBe('No dose calculated: the weight entered (900 kg) is out of range.');
  });

  it('does not tell a clinician with TNK selected to select a drug when an entry is refused', async () => {
    await ischemicEncounter();
    await mark();
    await retype('#input-weight', '9e');
    // The refusal keeps 82 kg, so the dose stands; nothing claims a drug or a weight is missing.
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toContain('TNK 20.5 mg');
    const spoken = (await recorded()).inserted.map(entry => entry.text);
    expect(spoken.filter(text => /Select a drug/.test(text))).toEqual([]);
    expect(await page.getByLabel('Selected IV thrombolytic').inputValue()).toBe('TNK');
  });
});

describe('choosing the working diagnosis announces nothing it has not been asked (srann-09)', { timeout: 180000 }, () => {
  it('mounts the sections it opens without reading them out', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await mark();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.waitForTimeout(1500);
    const log = await recorded();
    // Every status region of the sections that open belongs to the page the clinician has just reached; none of it
    // changed, so none of it is announced. The acute trial row arrives later still, with its screener modules.
    expect(log.inserted).toEqual([]);
    // The guideline screens, the dose panel and the trial row are all on screen, and all live, ready for a change.
    expect(await page.locator('#calc-alteplase .workspace-result').getAttribute('role')).toBe('status');
    expect(await page.locator('#calc-alteplase .workspace-result').getAttribute('aria-live')).toBeNull();
    expect(await page.locator('[data-acute-trials] [role="status"]').count()).toBe(1);
    expect(await page.locator('[data-acute-trials] [role="status"]').getAttribute('aria-live')).toBeNull();
  });

  it('announces the dose once a weight changes it', async () => {
    await ischemicEncounter();
    await mark();
    await retype('#input-weight', '70');
    await page.waitForTimeout(400);
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toContain('TNK 17.5 mg');
    expect(await page.locator('#calc-alteplase .workspace-result').getAttribute('role')).toBe('status');
  });
});

describe('a copy is confirmed once, not again on every move (srann-07)', { timeout: 180000 }, () => {
  it('keeps the case bar status mounted and silent while the surface changes', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.locator('#input-age').fill('71');
    await page.waitForTimeout(400);
    const status = page.locator('.case-bar .sr-only[role="status"]');
    expect(await status.count()).toBe(1);
    expect(await status.getAttribute('aria-live')).toBe('off');
    await page.locator('.case-bar__copy').click();
    await page.waitForTimeout(700);
    const copied = await status.textContent();
    expect(copied).toMatch(/copied\.$/);
    // The same node, carrying the same text, on every surface: nothing is inserted and no text changes, so the
    // confirmation is never replayed.
    await page.evaluate(() => { document.querySelector('.case-bar .sr-only[role="status"]').dataset.sameNode = 'yes'; });
    for (const hash of ['#/trials', '#/encounter', '#/trials', '#/evidence']) {
      await mark();
      await page.evaluate(target => { location.hash = target; }, hash);
      await page.waitForTimeout(1200);
      expect([hash, await status.getAttribute('data-same-node'), await status.textContent()]).toEqual([hash, 'yes', copied]);
      expect((await recorded()).inserted.filter(entry => /copied\.$/.test(entry.text))).toEqual([]);
    }
    expect(await status.getAttribute('aria-live')).toBe('polite');
  });

  it('still announces a copy made away from the Encounter', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await page.locator('#input-age').fill('71');
    await page.waitForTimeout(400);
    await page.evaluate(() => { location.hash = '#/trials'; });
    await page.waitForTimeout(1200);
    const status = page.locator('.case-bar .sr-only[role="status"]');
    expect(await status.getAttribute('aria-live')).toBe('polite');
    await page.locator('.case-bar__copy').click();
    await page.waitForTimeout(900);
    expect(await status.textContent()).toMatch(/copied\.$/);
  });
});

describe('a score withdrawn from the Encounter says so (srann-04)', { timeout: 180000 }, () => {
  const card = page => page.locator('#calc-abcd2');
  it('replaces the applied badge with the withdrawal instead of deleting it', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await page.selectOption('#input-diagnosis', 'tia');
    await page.locator('#input-age').fill('71');
    await page.waitForTimeout(400);
    await page.evaluate(() => { location.hash = '#/tools/abcd2'; });
    const sheet = card(page);
    await sheet.waitFor();
    await sheet.locator('.calc-result').waitFor();
    const answer = async (label, value) => {
      await sheet.getByRole('radiogroup', { name: label, exact: true }).getByRole('radio', { name: value, exact: true }).check();
      await page.waitForTimeout(150);
    };
    await answer('Clinical TIA diagnosis confirmed', 'Yes');
    await sheet.getByLabel('First BP after TIA: systolic (mmHg)').fill('150');
    await sheet.getByLabel('First BP after TIA: diastolic (mmHg)').fill('80');
    await sheet.getByLabel('TIA clinical features').selectOption('weakness');
    await sheet.getByLabel('TIA symptom duration').selectOption('60plus');
    await answer('History of diabetes (+1)', 'Yes');
    await page.waitForTimeout(400);
    expect(await sheet.locator('.calc-result').innerText()).toContain('7/7');
    await sheet.getByRole('checkbox', { name: 'Inputs and source limits reviewed' }).check();
    await mark();
    await sheet.getByRole('button', { name: 'Use in Encounter', exact: true }).click();
    await page.waitForTimeout(500);
    expect(await sheet.locator('.calc-applied').innerText()).toBe('In Encounter: 7');
    expect((await recorded()).inserted.map(entry => entry.text)).toContain('In Encounter: 7');
    // The edit revokes the applied score. The region stays, and states that it is no longer applied.
    await mark();
    await answer('History of diabetes (+1)', 'No');
    await page.waitForTimeout(600);
    const withdrawal = 'ABCD² no longer applied to the Encounter.';
    expect(await sheet.locator('.calc-applied').innerText()).toBe(withdrawal);
    expect(await sheet.getByText('In Encounter: 7', { exact: true }).count()).toBe(0);
    expect(await sheet.locator('.calc-applied').getAttribute('data-withdrawn')).toBe('true');
    expect(await sheet.locator('.calc-applied').getAttribute('role')).toBe('status');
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
