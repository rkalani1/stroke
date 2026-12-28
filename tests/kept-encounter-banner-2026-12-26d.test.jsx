// Sweep of 7.21.0 (sweep-02, sweep-03): what the two kept-encounter banners say. The restored banner is the only cue
// that tells the clinician whether the restored case is still the patient in front of them, and the cleared banner is
// their only account of where their entries went. Both are read in the built app, in headless Chromium, from a payload
// the app itself wrote with only savedAt or version changed. Synthetic data only.
// The suite runs in UTC with the en-US locale, so the clock strings below are the wall-clock times entered here.
import { beforeAll, afterAll, afterEach, describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { restoreEncounter, saveEncounter, KEEP_KEY, SAVED_KEY } from '../src/encounter-persistence.js';
import { newEncounter } from '../src/workspace-state.js';

const root = fileURLToPath(new URL('../', import.meta.url)), ORIGIN = 'http://stroke.test/';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const APP_VERSION = read('src/app.jsx').match(/const APP_VERSION = '([^']+)'/)[1];
const CLEARED = {
  version: 'The kept entries were cleared: the app has been updated since they were saved.',
  unreadable: "The kept entries were cleared: the time they were saved at could not be read, or this device's clock has moved backwards since. Check the device clock — event times and treatment windows are read from it.",
  expired: 'The kept entries were cleared: they reached the 12-hour limit.',
  damaged: 'The kept entries were cleared: the saved copy could not be read. Nothing from them was restored — re-enter what this encounter needs.'
};

describe('restoreEncounter reports a saved time it cannot trust (sweep-03)', () => {
  // Node has no Web Storage; the same stand-in the other persistence tests use.
  const memoryStorage = () => { const map = new Map(); return { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), clear: () => map.clear() }; };
  const withEntries = () => ({ ...newEncounter(), note: { ...newEncounter().note, age: '71', diagnosisCategory: 'ischemic' } });
  const stored = savedAt => {
    globalThis.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage() };
    globalThis.window.localStorage.setItem(KEEP_KEY, '1');
    saveEncounter(withEntries(), APP_VERSION, Date.now());
    const copy = JSON.parse(globalThis.window.sessionStorage.getItem(SAVED_KEY));
    globalThis.window.sessionStorage.setItem(SAVED_KEY, JSON.stringify({ ...copy, savedAt }));
    return restoreEncounter(APP_VERSION);
  };
  it('separates an unreadable saved time from the 12-hour limit', () => {
    // A clock moved backwards since the last edit (an NTP correction, a tablet with a stale RTC) makes now - savedAt
    // negative on entries that can be seconds old.
    expect(stored(Date.now() + 60 * 1000)).toMatchObject({ discarded: 'unreadable' });
    expect(stored(Date.now() + 1000)).toMatchObject({ discarded: 'unreadable' });
    expect(stored('yesterday')).toMatchObject({ discarded: 'unreadable', savedAt: null });
    expect(stored(null)).toMatchObject({ discarded: 'unreadable', savedAt: null });
    expect(stored(Date.now() - 13 * 3600 * 1000)).toMatchObject({ discarded: 'expired' });
  });
});

let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.kept-encounter-banner-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = read('tailwind.css');
  browser = await chromium.launch();
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(now) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await context.clock.setFixedTime(now);
  await context.addInitScript(`localStorage.setItem('${KEEP_KEY}', '1')`);
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: read(relative) });
    return files.has(relative) ? route.fulfill({ contentType: 'text/javascript', body: files.get(relative) }) : route.fulfill({ status: 404, body: '' });
  });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(`${ORIGIN}#/encounter`);
  await page.locator('#input-age').waitFor();
}
const poll = check => expect.poll(check, { timeout: 10000, interval: 50 });
const saved = () => page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), SAVED_KEY);
const rewrite = change => page.evaluate(([key, change]) => {
  const copy = JSON.parse(sessionStorage.getItem(key));
  sessionStorage.setItem(key, JSON.stringify({ ...copy, ...change }));
}, [SAVED_KEY, change]);
const reload = async () => { await page.reload(); await page.locator('#input-age').waitFor(); };
const banner = async selector => (await page.locator(`${selector} span`).count()) ? page.locator(`${selector} span`).first().innerText() : '';
const restoredBanner = () => banner('[data-restored-encounter]');
const clearedBanner = () => banner('[data-discarded-encounter]');
// Replace the stored copy outright: the payload the app wrote, changed here and written back whole, so a shape the
// app never writes can be put in front of it exactly as a hand edit or a truncated write would leave one.
const replace = value => page.evaluate(([key, written]) => sessionStorage.setItem(key, written), [SAVED_KEY, typeof value === 'string' ? value : JSON.stringify(value)]);
const damage = async change => { const copy = structuredClone(await saved()); change(copy.state); await replace(copy); };
// An encounter the app itself saved, holding one entry of the patient in front of the clinician.
async function kept(now) {
  await open(now);
  await page.fill('#input-age', '71');
  await poll(saved).not.toBeNull();
}

describe('the banners for a kept encounter (sweep-02, sweep-03)', { timeout: 90000 }, () => {
  it('dates a restore from another calendar day, and leaves today bare', async () => {
    // A night shift spans midnight inside the 12 h keep window: at 10:00 on Dec 27 a restore saved at 23:30 the evening
    // before read "as of 11:30 PM", a time that has not happened yet today.
    await kept(new Date('2026-12-27T10:00:00'));
    await rewrite({ savedAt: Date.parse('2026-12-26T23:30:00') });
    await reload();
    expect(await page.inputValue('#input-age')).toBe('71');
    expect(await restoredBanner()).toBe('Encounter restored from entries kept in this browser as of Dec 26, 11:30 PM, not necessarily in this window. Check this is the patient in front of you; use New encounter for a different patient.');
    // Saved earlier the same day: the date would be noise, so the banner stays as it was.
    await rewrite({ savedAt: Date.parse('2026-12-27T08:15:00') });
    await reload();
    expect(await restoredBanner()).toBe('Encounter restored from entries kept in this browser as of 8:15 AM, not necessarily in this window. Check this is the patient in front of you; use New encounter for a different patient.');
  });

  it('says a saved time could not be read rather than calling current entries 12 hours old', async () => {
    await kept(new Date('2026-12-27T10:00:00'));
    for (const savedAt of [Date.parse('2026-12-27T10:01:00'), Date.parse('2026-12-27T10:00:30'), 'yesterday', null]) {
      await rewrite({ savedAt });
      await reload();
      expect(await restoredBanner(), String(savedAt)).toBe('');
      expect(await clearedBanner(), String(savedAt)).toBe(CLEARED.unreadable);
      // The entries are gone either way; the account of why they went is what differs.
      expect(await page.inputValue('#input-age'), String(savedAt)).toBe('');
      await kept(new Date('2026-12-27T10:00:00'));
    }
  });

  it('keeps the two reasons the clinician can already see', async () => {
    await kept(new Date('2026-12-27T10:00:00'));
    await rewrite({ savedAt: Date.parse('2026-12-26T20:59:00') }); // 13 h 1 min old
    await reload();
    expect(await clearedBanner()).toBe(CLEARED.expired);
    await kept(new Date('2026-12-27T10:00:00'));
    await rewrite({ version: '0.0.0-test' });
    await reload();
    expect(await clearedBanner()).toBe(CLEARED.version);
  });
});

describe('a kept copy this version cannot read (saved-01 … saved-07)', { timeout: 180000 }, () => {
  // One entry per shape: what the stored copy is changed to, and what is then true of it. Every one of these restored
  // before this release — the first four by replacing the whole workspace or the Encounter form with an error page
  // that said a download had failed and that the entries were still in this session, the last three by restoring
  // under a banner that announced the encounter as restored.
  const SHAPES = [
    ['a blood pressure that is not text', state => { delete state.note.presentingBP; }],
    ['a note reduced to nothing', state => { state.note = {}; }],
    ['a wake-up screen holding null', state => { state.note.wakeUpStrokeWorkflow = null; }],
    ['details holding null', state => { state.details = null; }],
    ['occlusions that are not a list', state => { state.note.vesselOcclusion = 'M1'; }],
    ['an edit count that was removed', state => { delete state.revision; }],
    ['a past history holding a structure', state => { state.note.pmh = { a: 1 }; }]
  ];
  it('clears it, says which cause it was, and leaves the workspace and the form standing', async () => {
    for (const [name, change] of SHAPES) {
      await kept(new Date('2026-12-27T10:00:00'));
      await damage(change);
      await reload();
      // reload() waits for the Encounter form: a workspace or a form the copy took down never arrives.
      expect(await restoredBanner(), name).toBe('');
      expect(await clearedBanner(), name).toBe(CLEARED.damaged);
      expect(await page.locator('h1', { hasText: 'unavailable' }).count(), name).toBe(0);
      expect(await page.inputValue('#input-age'), name).toBe('');
      // And the copy is gone, so the next reload meets an empty tab rather than the same unreadable copy.
      expect(await saved(), name).toBeNull();
      await reload();
      expect(await clearedBanner(), name).toBe('');
      expect(await page.locator('h1', { hasText: 'unavailable' }).count(), name).toBe(0);
    }
  });
  it('reports a copy it cannot read rather than an age it cannot vouch for', async () => {
    // saved-05, saved-07: an hour-old copy that cannot be read was never "more than 12 hours old".
    await kept(new Date('2026-12-27T10:00:00'));
    const copy = await saved();
    for (const written of [JSON.stringify(copy).slice(0, -2), JSON.stringify(copy).slice(0, 600), '', '{', 'undefined']) {
      await replace(written);
      await reload();
      expect(await clearedBanner(), JSON.stringify(written).slice(0, 40)).toBe(CLEARED.damaged);
      expect(await restoredBanner(), JSON.stringify(written).slice(0, 40)).toBe('');
      await kept(new Date('2026-12-27T10:00:00'));
    }
  });
});
