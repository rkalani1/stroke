// Seventh round, two windows of one app (TAB-01, TAB-02, TAB-03). What one window of this app does to another.
//
//  * TAB-01 (safety)   A browser hands a duplicated tab a copy of the whole sessionStorage namespace — "Duplicate
//                      tab", "Reopen closed tab", session restore and any window.open() without noopener all do it —
//                      so the kept Encounter mounted in a second window and announced itself there as "Encounter
//                      restored from this tab": one patient's weight, BP, glucose, LKW and CT review in a window that
//                      took none of them, with the tenecteplase dose then drawn on that weight (20.5 mg, 4.1 mL for a
//                      patient the app never weighed). "New encounter" in the originating window did not clear it and
//                      it survived the second window's own reloads for twelve hours.
//  * TAB-02 (safety)   The copy confirmation outlived the clipboard: after the other window copied, the first still
//                      read "Copied ✓" beside its own patient while the clipboard held the other patient's note.
//  * TAB-03            The theme is shared in localStorage but was not followed between windows, and the second
//                      window's own Theme control reported a setting the app no longer held.
//
// The proof a copy now has to give is in src/encounter-persistence.js: a single-use claim per window name, so of
// several windows holding the same bytes only one may adopt them, and the name itself, answered for on a
// BroadcastChannel, so a window whose original is still open learns what it is. Neither can settle the one case
// nothing can — a lone clone, its original closed, its claim unspent — so the banner no longer claims the entries
// were made in the window showing them.
//
// The browser cases are driven in the built app in headless Chromium, two real windows in one browsing context, the
// second created the way a duplicated tab is created. The suite runs in UTC with the en-US locale. Synthetic data only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import {
  restoreEncounter, saveEncounter, reclaimEncounter, clearSavedEncounter, setKeepEncounterPref,
  encounterTabName, renameEncounterTab, KEEP_KEY, SAVED_KEY, TAB_KEY, CLAIM_KEY, KEEP_TTL_MS
} from '../src/encounter-persistence.js';
import { newEncounter } from '../src/workspace-state.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const APP_VERSION = read('src/app.jsx').match(/const APP_VERSION = '([^']+)'/)[1];

// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// TAB-01, the rule itself: which copies may be adopted, read straight from the module.
// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('a kept copy has to prove it belongs to the window reading it (TAB-01)', () => {
  // Node has no Web Storage; the stand-in the other persistence tests use, with the index a browser store also has,
  // so the housekeeping sweep over abandoned claim keys runs here as it does in a browser.
  const memoryStorage = () => {
    const map = new Map();
    return {
      getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k),
      clear: () => map.clear(), keys: () => [...map.keys()], key: index => [...map.keys()][index] ?? null,
      get length() { return map.size; }
    };
  };
  const SAVED = Date.parse('2026-12-27T10:00:00');
  const withEntries = () => { const base = newEncounter(); return { ...base, note: { ...base.note, age: '71', sex: 'F', weight: '82', diagnosisCategory: 'ischemic' } }; };
  // One window's whole sessionStorage namespace, copied the way a browser copies it into a duplicated tab, and then
  // read as a second window: every key the first window had, the saved copy and the window name among them.
  const duplicateWindow = () => {
    const session = globalThis.window.sessionStorage, copy = memoryStorage();
    for (const key of session.keys()) copy.setItem(key, session.getItem(key));
    return copy;
  };
  const inWindow = (session, read) => { const held = globalThis.window.sessionStorage; globalThis.window.sessionStorage = session; try { return read(); } finally { globalThis.window.sessionStorage = held; } };

  beforeEach(() => {
    globalThis.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage() };
    globalThis.window.localStorage.setItem(KEEP_KEY, '1');
  });

  it('restores the copy this window kept, and spends its claim on the read', () => {
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const key = `${CLAIM_KEY}.${encounterTabName()}`;
    expect(globalThis.window.localStorage.getItem(key)).toBeTruthy();
    const restored = restoreEncounter(APP_VERSION, SAVED + 60000);
    expect(restored.state.note.weight).toBe('82');
    expect(restored.savedAt).toBe(SAVED);
    // Spent on the read, so the same bytes read a second time are no longer anyone's to take.
    expect(globalThis.window.localStorage.getItem(key)).toBeNull();
  });

  it('tells a duplicated window the entries are not its own, once the original has read them', () => {
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const second = duplicateWindow();
    // The window that kept them reads them (its own reload).
    expect(restoreEncounter(APP_VERSION, SAVED + 1000).state.note.weight).toBe('82');
    // The duplicate holds the same bytes and the same window name, and gets none of them.
    const read = inWindow(second, () => restoreEncounter(APP_VERSION, SAVED + 2000));
    expect(read).toMatchObject({ discarded: 'claimed', savedAt: SAVED });
    expect(read.state).toBeUndefined();
    expect(second.getItem(SAVED_KEY)).toBeNull();
  });

  it('adopts no copy whose claim is absent, stale or another window name\u2019s', () => {
    const rewrite = change => {
      saveEncounter(withEntries(), APP_VERSION, SAVED);
      const record = JSON.parse(globalThis.window.sessionStorage.getItem(SAVED_KEY));
      change(record);
      globalThis.window.sessionStorage.setItem(SAVED_KEY, JSON.stringify(record));
      return restoreEncounter(APP_VERSION, SAVED + 1000);
    };
    // A record written before this release, or by hand: no claim at all, and nothing to check it against.
    expect(rewrite(record => { delete record.claim; })).toMatchObject({ discarded: 'claimed' });
    expect(rewrite(record => { record.claim = 'not-the-one-issued'; })).toMatchObject({ discarded: 'claimed' });
    // The claim belongs to a window name, so a copy that names another window cannot present it.
    expect(rewrite(record => { record.tab = 'another-window'; })).toMatchObject({ discarded: 'claimed' });
    expect(rewrite(record => { delete record.tab; })).toMatchObject({ discarded: 'claimed' });
    // And a claim that is not the record this module writes speaks for nothing.
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    globalThis.window.localStorage.setItem(`${CLAIM_KEY}.${encounterTabName()}`, '{"broken"');
    expect(restoreEncounter(APP_VERSION, SAVED + 1000)).toMatchObject({ discarded: 'claimed' });
  });

  it('keeps the reasons a clinician can already see ahead of this one', () => {
    // A copy that is expired, from another version or unreadable is still reported as the thing it is, even though
    // its claim was spent by the window that read it first.
    const stale = change => {
      saveEncounter(withEntries(), APP_VERSION, SAVED);
      const record = JSON.parse(globalThis.window.sessionStorage.getItem(SAVED_KEY));
      change(record);
      globalThis.window.sessionStorage.setItem(SAVED_KEY, JSON.stringify(record));
      globalThis.window.localStorage.removeItem(`${CLAIM_KEY}.${encounterTabName()}`);
      return restoreEncounter(APP_VERSION, SAVED + 1000);
    };
    expect(stale(record => { record.version = '0.0.0-test'; })).toMatchObject({ discarded: 'version' });
    expect(stale(record => { record.savedAt = SAVED - KEEP_TTL_MS; })).toMatchObject({ discarded: 'expired' });
    expect(stale(record => { record.savedAt = 'yesterday'; })).toMatchObject({ discarded: 'unreadable' });
    expect(stale(record => { record.state.note = {}; })).toMatchObject({ discarded: 'damaged' });
  });

  it('gives the window still holding the encounter its claim back, without re-dating the copy', () => {
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const second = duplicateWindow();
    // The duplicate reads first and spends the claim; the window that kept the entries would lose them next reload.
    expect(inWindow(second, () => restoreEncounter(APP_VERSION, SAVED + 1000)).state.note.weight).toBe('82');
    expect(reclaimEncounter()).toBe(true);
    const restored = restoreEncounter(APP_VERSION, SAVED + 2000);
    expect(restored.state.note.weight).toBe('82');
    // Only the claim changed: the saved time is what the restored banner dates itself from, and the 12 h runs from it.
    expect(restored.savedAt).toBe(SAVED);
  });

  it('never spends one window\u2019s claim on another window\u2019s copy', () => {
    // Two windows opened independently, each keeping its own patient: neither holds the other's name, so neither
    // read may cost the other its entries.
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const first = duplicateWindow();
    globalThis.window.sessionStorage = memoryStorage();
    const other = { ...newEncounter(), note: { ...newEncounter().note, age: '58', weight: '61', diagnosisCategory: 'ich' } };
    saveEncounter(other, APP_VERSION, SAVED);
    expect(JSON.parse(first.getItem(SAVED_KEY)).tab).not.toBe(JSON.parse(globalThis.window.sessionStorage.getItem(SAVED_KEY)).tab);
    expect(restoreEncounter(APP_VERSION, SAVED + 1000).state.note.weight).toBe('61');
    expect(inWindow(first, () => restoreEncounter(APP_VERSION, SAVED + 1000)).state.note.weight).toBe('82');
  });

  it('restores through reload after reload, as the shell re-saves each time', () => {
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    for (let reload = 1; reload <= 4; reload += 1) {
      const restored = restoreEncounter(APP_VERSION, SAVED + reload * 60000);
      expect(restored.state?.note.weight, `reload ${reload}`).toBe('82');
      expect(restored.savedAt, `reload ${reload}`).toBe(SAVED);
      // What src/app.jsx does on mount: re-save, keeping the saved time of an unedited restore.
      saveEncounter(restored.state, APP_VERSION, restored.savedAt);
    }
  });

  it('names this window on the first save and never on a read', () => {
    // The public build's privacy check reads every storage write, so a page that keeps nothing writes nothing.
    expect(encounterTabName()).toBeNull();
    expect(restoreEncounter(APP_VERSION, SAVED)).toBeNull();
    expect(globalThis.window.sessionStorage.keys()).toEqual([]);
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const name = encounterTabName();
    expect(name).toBeTruthy();
    expect(globalThis.window.sessionStorage.getItem(TAB_KEY)).toBe(name);
    expect(JSON.parse(globalThis.window.sessionStorage.getItem(SAVED_KEY)).tab).toBe(name);
    // A window told its name was cloned stops answering to it.
    const renamed = renameEncounterTab();
    expect(renamed).not.toBe(name);
    expect(encounterTabName()).toBe(renamed);
  });

  it('puts the choice and the claims in localStorage and no clinical value at all', () => {
    setKeepEncounterPref(true);
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    // A window name and a minted claim under a key of that name, and nothing else: there is nowhere in this for a
    // clinical value to be. (A substring check cannot say this — a random name holds '82' often enough.)
    expect(globalThis.window.localStorage.keys().sort()).toEqual([KEEP_KEY, `${CLAIM_KEY}.${encounterTabName()}`].sort());
    expect(encounterTabName()).toMatch(/^[0-9a-z-]+$/);
    const held = JSON.parse(globalThis.window.localStorage.getItem(`${CLAIM_KEY}.${encounterTabName()}`));
    expect(Object.keys(held).sort().join()).toBe('at,claim');
    expect(held.claim).toMatch(/^[0-9a-z-]+$/);
    expect(typeof held.at).toBe('number');
    // Turning keeping off is for every window at once, so every outstanding claim goes with the choice.
    setKeepEncounterPref(false);
    expect(globalThis.window.localStorage.keys()).toEqual([]);
  });

  it('leaves a claim standing when a window clears only its own copy', () => {
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const key = `${CLAIM_KEY}.${encounterTabName()}`, held = globalThis.window.localStorage.getItem(key);
    clearSavedEncounter();
    expect(globalThis.window.sessionStorage.getItem(SAVED_KEY)).toBeNull();
    expect(globalThis.window.localStorage.getItem(key)).toBe(held);
  });

  it('writes only this window’s claim, and reads no other window’s', () => {
    // One shared record would have had two windows saving at the same moment read it and write it back in turn, the
    // second write dropping the first window's claim — and discarding, on that window's next reload, an encounter it
    // never left. A key per window is what rules that out, so this reads which keys a save touches at all.
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const other = `${CLAIM_KEY}.${encounterTabName()}`;
    globalThis.window.sessionStorage = memoryStorage();
    const local = globalThis.window.localStorage, { setItem, removeItem } = local, written = [];
    const before = local.getItem(other);
    Object.assign(local, {
      setItem: (key, value) => { written.push(key); return setItem.call(local, key, value); },
      removeItem: key => { written.push(key); return removeItem.call(local, key); }
    });
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    Object.assign(local, { setItem, removeItem });
    // The housekeeping sweep reads every claim key to find the ones past the limit; what it must never do is write one
    // that is still good, which is the whole of the hazard.
    expect(written).not.toContain(other);
    expect(local.getItem(other)).toBe(before);
  });

  it('sweeps a claim once the copy it speaks for could not be restored anyway', () => {
    // A window that saved and was then closed leaves its claim behind; past the 12-hour limit it speaks for a copy no
    // window could restore, and the next window to take a name clears it.
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    const abandoned = `${CLAIM_KEY}.${encounterTabName()}`;
    globalThis.window.localStorage.setItem(abandoned, JSON.stringify({ claim: 'old', at: Date.now() - KEEP_TTL_MS - 1000 }));
    globalThis.window.sessionStorage = memoryStorage();
    saveEncounter(withEntries(), APP_VERSION, SAVED);
    expect(globalThis.window.localStorage.getItem(abandoned)).toBeNull();
    expect(globalThis.window.localStorage.keys().sort()).toEqual([KEEP_KEY, `${CLAIM_KEY}.${encounterTabName()}`].sort());
  });
});

// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Two real windows of the built app in one browsing context.
// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// https, so the page is a secure context and navigator.clipboard is the real one: TAB-02 is about what the
// clipboard actually holds, which a stub cannot say. Every request is fulfilled from the build below, so no
// certificate is involved.
const ORIGIN = 'https://stroke.test/';
const SHELL = '<!doctype html><html lang="en"><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>';
const NOTICE = {
  cloned: 'The kept entries were cleared: they belong to another window of this app, which is still open, and this window only inherited a copy of them. Nothing from them is on this screen.',
  inherited: 'Check every entry on this screen against the patient in front of you: this window started from entries that belong to another window of this app, which is still open. Use New encounter for a different patient.'
};
const CLIPBOARD = away => `Pulsara summary was copied here, but ${away ? 'this window has been away' : 'another window of this app has copied'} since, so the clipboard may now hold something else. Copy again before pasting.`;

let browser, files, css, context;
beforeAll(async () => {
  const outdir = path.join(root, '.two-windows-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir,
    chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = [read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n');
  browser = await chromium.launch();
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

// One browsing context, so the windows below share localStorage exactly as two tabs of one browser do.
async function openContext(at) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 950 }, locale: 'en-US', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  if (at) await context.clock.setFixedTime(at);
  // "Keep this encounter after a reload", as the More panel sets it.
  await context.addInitScript(`localStorage.setItem('${KEEP_KEY}', '1')`);
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: SHELL });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/') && relative.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: read(relative) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
}
async function newWindow() {
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('dialog', dialog => dialog.accept());
  await page.goto(`${ORIGIN}#/encounter`);
  await page.locator('#input-age').waitFor();
  return page;
}
// The second window as a browser makes one: the whole sessionStorage namespace of the first, copied into an auxiliary
// browsing context. This is the clone "Duplicate tab", "Reopen closed tab" and session restore each perform.
async function duplicateWindowOf(page) {
  const [opened] = await Promise.all([context.waitForEvent('page'), page.evaluate(() => window.open(location.href))]);
  opened.setDefaultTimeout(20000);
  opened.on('dialog', dialog => dialog.accept());
  await opened.locator('#input-age').waitFor();
  return opened;
}
const poll = check => expect.poll(check, { timeout: 15000, interval: 50 });
const kept = page => page.evaluate(key => sessionStorage.getItem(key), SAVED_KEY);
const windowName = page => page.evaluate(key => sessionStorage.getItem(key), TAB_KEY);
const bannerText = (page, selector) => page.evaluate(selector => (document.querySelector(`${selector} span`)?.innerText || '').replace(/\s+/g, ' ').trim(), selector);
const restoredBanner = page => bannerText(page, '[data-restored-encounter]');
const clearedBanner = page => bannerText(page, '[data-discarded-encounter]');
const caseBar = page => page.evaluate(() => (document.querySelector('.case-bar')?.innerText || '').replace(/\s+/g, ' '));
const copyButton = page => page.locator('.case-bar__copy').innerText();
const handoffStatus = page => page.locator('.handoff-status').innerText();
const clipboard = page => page.evaluate(() => navigator.clipboard.readText());
const reload = async page => { await page.reload(); await page.locator('#input-age').waitFor(); };
// PATIENT-A and PATIENT-B are synthetic markers; nothing here is a real person.
async function enter(page, { dx = 'ischemic', age, sex, weight, bp, glucose, complaint }) {
  await page.selectOption('#input-diagnosis', dx);
  if (age) await page.fill('#input-age', age);
  if (sex) await page.selectOption('#input-sex', sex);
  if (weight) await page.fill('#input-weight', weight);
  if (bp) { await page.locator('#input-sbp').first().fill(bp[0]); await page.locator('#input-dbp').first().fill(bp[1]); }
  if (glucose) await page.locator('#input-glucose').first().fill(glucose);
  if (complaint) await page.locator('#input-chiefComplaint').evaluate((field, value) => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, complaint);
  await poll(() => kept(page)).not.toBeNull();
}
const PATIENT_A = { age: '71', sex: 'F', weight: '82', bp: ['150', '85'], glucose: '110', complaint: 'PATIENT-A arm weakness' };
const PATIENT_B = { age: '46', sex: 'M', weight: '61', bp: ['128', '74'], glucose: '96', complaint: 'PATIENT-B sudden aphasia' };

describe('a window that inherited another window\u2019s entries (TAB-01)', { timeout: 180000 }, () => {
  it('restores none of them, says which window they were entered in, and keeps no copy', async () => {
    await openContext();
    const first = await newWindow();
    await enter(first, PATIENT_A);
    expect(await caseBar(first)).toContain('82 kg');
    const second = await duplicateWindowOf(first);
    await poll(() => clearedBanner(second)).toBe(NOTICE.cloned);
    expect(await restoredBanner(second)).toBe('');
    // Nothing of the first window's patient is on this screen, and nothing can put it back.
    for (const field of ['#input-age', '#input-weight', '#input-sbp', '#input-glucose']) expect(await second.locator(field).first().inputValue(), field).toBe('');
    expect(await second.inputValue('#input-diagnosis')).toBe('');
    expect(await caseBar(second)).not.toContain('82 kg');
    expect(await kept(second)).toBeNull();
    // And it stops answering to the name it inherited, so its own later entries are its own.
    expect(await windowName(second)).not.toBe(await windowName(first));
    // The window that took the entries is untouched, and still restores them across its own reload.
    expect(await first.inputValue('#input-weight')).toBe('82');
    await reload(first);
    expect(await first.inputValue('#input-weight')).toBe('82');
    expect(await clearedBanner(first)).toBe('');
    expect(await restoredBanner(first)).toMatch(/^Encounter restored from entries kept in this browser as of /);
  });

  it('keeps nothing once the window it was copied from has been closed', async () => {
    await openContext();
    const first = await newWindow();
    await enter(first, PATIENT_A);
    const second = await duplicateWindowOf(first);
    await poll(() => clearedBanner(second)).toBe(NOTICE.cloned);
    await first.close();
    // Session restore of the duplicate: its own reload, with nothing left to answer for the name it had.
    await reload(second);
    expect(await restoredBanner(second)).toBe('');
    expect(await clearedBanner(second)).toBe('');
    expect(await second.inputValue('#input-weight')).toBe('');
    expect(await kept(second)).toBeNull();
    // Its own entries from here are its own, and come back across its own reloads.
    await enter(second, PATIENT_B);
    await reload(second);
    expect(await second.inputValue('#input-weight')).toBe('61');
  });

  it('is not what an ordinary reload looks like', async () => {
    await openContext();
    const page = await newWindow();
    await enter(page, PATIENT_A);
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await reload(page);
      expect(await page.inputValue('#input-weight'), `reload ${attempt}`).toBe('82');
      expect(await page.inputValue('#input-age'), `reload ${attempt}`).toBe('71');
      expect(await clearedBanner(page), `reload ${attempt}`).toBe('');
      expect(await restoredBanner(page), `reload ${attempt}`).toMatch(/^Encounter restored from entries kept in this browser as of /);
    }
  });

  it('leaves an encounter already worked in standing, and asks for every entry to be checked', async () => {
    // The same answer arriving late, after this window has entries of its own in it: taking the screen away would
    // take this window's own work with it, so the notice is what changes.
    await openContext();
    const page = await newWindow();
    await enter(page, PATIENT_A);
    await reload(page);
    expect(await restoredBanner(page)).toMatch(/^Encounter restored from entries kept in this browser as of /);
    await page.locator('#input-glucose').first().fill('112');
    const name = await windowName(page);
    const other = await newWindow();
    await other.evaluate(([channel, tab]) => { new BroadcastChannel(channel).postMessage({ type: 'held', tab }); }, ['stroke.v7.tabs', name]);
    await poll(() => clearedBanner(page)).toBe(NOTICE.inherited);
    expect(await page.inputValue('#input-weight')).toBe('82');
    expect(await restoredBanner(page)).toBe('');
    // The copy is gone even so: a reload starts a new encounter rather than restoring entries this window cannot vouch for.
    await reload(page);
    expect(await page.inputValue('#input-weight')).toBe('');
  });

  it('never says the entries were made in the window showing them', async () => {
    await openContext(new Date('2026-12-27T20:15:00'));
    const page = await newWindow();
    await enter(page, PATIENT_A);
    await reload(page);
    expect(await restoredBanner(page)).toBe('Encounter restored from entries kept in this browser as of 8:15 PM, not necessarily in this window. Check this is the patient in front of you; use New encounter for a different patient.');
    for (const notice of [await restoredBanner(page), NOTICE.cloned, NOTICE.inherited]) expect(notice).not.toContain('this tab');
  });
});

describe('a copy confirmation and the clipboard it speaks for (TAB-02)', { timeout: 180000 }, () => {
  const copied = /copied\.$/;
  it('is dropped the moment another window of this app copies', async () => {
    await openContext();
    const first = await newWindow(), second = await newWindow();
    await enter(first, PATIENT_A);
    await enter(second, PATIENT_B);
    await first.locator('.case-bar__copy').click();
    await poll(() => handoffStatus(first)).toMatch(copied);
    expect(await copyButton(first)).toBe('Copied \u2713');
    expect(await clipboard(first)).toContain('71 year old female (Wt: 82 kg)');
    await second.locator('.case-bar__copy').click();
    await poll(() => handoffStatus(second)).toMatch(copied);
    // The clipboard is the second window's now, and the first window says so instead of still reading "Copied".
    expect(await clipboard(second)).toContain('46 year old male (Wt: 61 kg)');
    await poll(() => handoffStatus(first)).toBe(CLIPBOARD(false));
    expect(await copyButton(first)).not.toBe('Copied \u2713');
    // Only a confirmation is replaced: the window that holds the clipboard keeps its own.
    expect(await handoffStatus(second)).toMatch(copied);
  });

  // Headless Chromium keeps every page of a context visible whichever one is in front, so the two helpers below put the
  // page in the state the browser puts a backgrounded tab in and deliver the same event: document.visibilityState and
  // visibilitychange are the whole of what the shell reads.
  const away = page => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  const back = page => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });

  it('is replaced the moment this window loses sight of the clipboard, and is still replaced when it comes back', async () => {
    await openContext();
    const first = await newWindow();
    await enter(first, PATIENT_A);
    await first.locator('.case-bar__copy').click();
    await poll(() => handoffStatus(first)).toMatch(copied);
    expect(await copyButton(first)).toBe('Copied \u2713');
    // Away: anything at all may replace the clipboard while this window cannot see it, and nothing tells it when.
    await away(first);
    await poll(() => handoffStatus(first)).toBe(CLIPBOARD(true));
    expect(await copyButton(first)).not.toBe('Copied \u2713');
    // Back again: the sentence the clinician returns to is the one that says the copy has to be taken again.
    await back(first);
    await first.waitForTimeout(250);
    expect(await handoffStatus(first)).toBe(CLIPBOARD(true));
    expect(await copyButton(first)).not.toBe('Copied \u2713');
    // Copying again is a confirmation this window can make.
    await first.locator('.case-bar__copy').click();
    await poll(() => handoffStatus(first)).toMatch(copied);
    expect(await copyButton(first)).toBe('Copied \u2713');
    // An edit speaks for itself (the preview goes stale), so nothing of the clipboard is said over it.
    await away(first);
    await poll(() => handoffStatus(first)).toBe(CLIPBOARD(true));
    await first.locator('#input-glucose').first().fill('118');
    await back(first);
    await first.waitForTimeout(250);
    expect(await handoffStatus(first)).toBe('');
  });
});

describe('the theme every window of this app shows (TAB-03)', { timeout: 180000 }, () => {
  const themeSelect = page => page.locator('.utility-theme select');
  const appliedTheme = page => page.evaluate(() => document.documentElement.dataset.theme);
  const openMore = page => page.locator('.workspace-utilities > summary').click();

  it('follows a change made in another window, and reports the setting that is stored', async () => {
    await openContext();
    const first = await newWindow(), second = await newWindow();
    await openMore(second);
    expect(await appliedTheme(second)).toBe('light');
    expect(await themeSelect(second).inputValue()).toBe('auto');
    await openMore(first);
    await themeSelect(first).selectOption('dark');
    await poll(() => appliedTheme(first)).toBe('dark');
    // The second window, untouched: the appearance and its own Theme control both follow the stored choice.
    await poll(() => appliedTheme(second)).toBe('dark');
    expect(await themeSelect(second).inputValue()).toBe('dark');
    expect(await second.evaluate(() => localStorage.getItem('stroke.v7.theme'))).toBe('dark');
    // And back the other way, so neither window is the one that decides.
    await themeSelect(second).selectOption('light');
    await poll(() => appliedTheme(first)).toBe('light');
    expect(await themeSelect(first).inputValue()).toBe('light');
  });

  it('follows the keep-encounter choice as before', async () => {
    await openContext();
    const first = await newWindow(), second = await newWindow();
    const keepBox = page => page.locator('.utility-check input[type=checkbox]');
    await openMore(first); await openMore(second);
    expect(await keepBox(second).isChecked()).toBe(true);
    await keepBox(first).uncheck();
    await poll(() => keepBox(second).isChecked()).toBe(false);
  });
});
