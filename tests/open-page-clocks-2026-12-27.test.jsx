// What a page that stays open says about time, 2026-12-27 (shift-02). A workstation tab left open across a night
// shift crosses midnight without a single interaction. The Trials registry-freshness age ("registry checked
// December 25, 2026 (N days ago)", and the same figure on every Database profile) froze at the value computed when
// the clinician arrived on Trials, understating how stale the trial snapshot is by a day for every midnight crossed.
//
// Read in the built app in headless Chromium, with the page clock pinned and then advanced and nothing else
// touched. The suite runs in UTC with the en-US locale. Expected values come from the stated rule (the age is whole
// days between the recorded check and the viewer's local calendar day), not from the implementation's output.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { screenerTrials } from '../src/evidence/screenerTrials.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ORIGIN = 'http://stroke.test/';
const DESKTOP = { width: 1280, height: 900 };
// The oldest recorded registry check is what the page's age refers to.
const OLDEST_CHECK = [...screenerTrials.map(trial => trial.externalMetadata?.verificationDate).filter(Boolean)].sort()[0];
// Whole days from that check to a local calendar day, computed here from the rule rather than from the app.
const ageDays = (year, month, day) => (Date.UTC(year, month - 1, day) - Date.parse(`${OLDEST_CHECK}T00:00:00Z`)) / 86400000;

let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.open-page-clocks-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = [read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n');
  browser = await chromium.launch();
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

// The clock is pinned, not merely set: nothing advances until this test advances it, so every line below is read
// at an instant this test chose.
async function open(hash, at, ready) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: DESKTOP, reducedMotion: 'reduce' });
  await context.clock.install({ time: new Date(at) });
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
  await settle();
  await page.locator(ready).first().waitFor();
}
// Let the page's own frames and timers run, without moving the wall clock far.
const settle = async (ms = 1500) => { await page.clock.runFor(ms); await page.waitForTimeout(60); };
// Leave the page alone and let time pass, as an unattended tab does.
const waitOut = async hours => {
  let remaining = hours * 3600000;
  while (remaining > 0) { const chunk = Math.min(remaining, 3600000); await page.clock.fastForward(chunk); remaining -= chunk; }
  await settle(2000);
};
const poll = check => expect.poll(check, { timeout: 10000, interval: 100 });
const localClock = () => page.evaluate(() => new Date().toISOString().slice(0, 16));

describe('the Trials registry-check age on a page left open (shift-02)', { timeout: 180000 }, () => {
  // The page-level statement, not the count line beside the heading.
  const caveat = () => page.evaluate(() => {
    const line = [...document.querySelectorAll('.trials-surface .workspace-help')].find(node => node.innerText.startsWith('First-pass screen'));
    return (line?.innerText || '').replace(/\s+/g, ' ').trim();
  });
  const age = async () => (/\((today|1 day ago|\d+ days ago)\)/.exec(await caveat()) || [])[1] || null;
  const profileAge = async acronym => {
    await page.getByRole('button', { name: acronym, exact: true }).first().click();
    await settle(600);
    const text = await page.evaluate(() => (document.querySelector('[data-trial-source-context]')?.innerText || '').replace(/\s+/g, ' ').trim());
    await page.keyboard.press('Escape');
    await settle(400);
    return (/Recorded registry check:[^(]*\((today|1 day ago|\d+ days ago)\)/.exec(text) || [])[1] || null;
  };

  it('advances the page age as the open page crosses midnight', async () => {
    await open('#/trials', Date.UTC(2027, 0, 14, 20, 0), '.trials-surface');
    expect(await caveat()).toContain(`registry checked ${new Date(`${OLDEST_CHECK}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`);
    expect(await age()).toBe(`${ageDays(2027, 1, 14)} days ago`);
    // Four hours on, the same calendar day: the figure has not changed.
    await waitOut(4);
    expect(await localClock()).toBe('2027-01-15T00:00');
    await poll(age).toBe(`${ageDays(2027, 1, 15)} days ago`);
    // A week of an unattended tab.
    await waitOut(24 * 7);
    expect(await localClock()).toBe('2027-01-22T00:00');
    await poll(age).toBe(`${ageDays(2027, 1, 22)} days ago`);
  });

  it('advances the same figure on a Database profile', async () => {
    await open('#/trials/database', Date.UTC(2027, 0, 14, 20, 0), '.trials-surface');
    expect(await profileAge('STEP')).toBe(`${ageDays(2027, 1, 14)} days ago`);
    await waitOut(24);
    expect(await localClock()).toBe('2027-01-15T20:00');
    expect(await profileAge('STEP')).toBe(`${ageDays(2027, 1, 15)} days ago`);
  });
});
