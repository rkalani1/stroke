// The page's side of the service-worker lifecycle (src/app.jsx), with a scripted worker in Chromium: what a tab
// without a worker asks for, what More says, and when an update is offered. The worker's side is in
// tests/service-worker.test.js; scripts/qa-smoke.mjs and scripts/qa-upgrade.mjs run both on the built site.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const version = fs.readFileSync(path.join(root, 'src/app.jsx'), 'utf8').match(/const APP_VERSION = '([^']+)'/)[1];
const ORIGIN = 'http://localhost:4316/';
const READY = 'Available offline · links need internet', WAITING = 'Available offline · update ready';
const UNCONTROLLED = 'Saved for offline use · this tab needs internet until reopened';

let browser, files, context, page;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.first-tab-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.first-tab-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch();
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

// window.sw plays the browser: enter(worker, state) moves a worker to a state as the browser would.
const scripted = ({ states, controlled }) => {
  const worker = (name, state) => Object.assign(new EventTarget(), { name, state, posted: [], postMessage(message) { this.posted.push(message); } });
  const registration = Object.assign(new EventTarget(), { installing: null, waiting: null, active: null, update: async () => {} });
  const container = Object.assign(new EventTarget(), { controller: null, register: async () => registration, getRegistration: async () => registration });
  const slot = { installing: 'installing', installed: 'waiting', activating: 'active', activated: 'active' };
  const workers = {};
  const enter = (name, state) => {
    const known = workers[name], current = known || (workers[name] = worker(name, state));
    for (const key of ['installing', 'waiting', 'active']) if (registration[key] === current) registration[key] = null;
    const replaced = slot[state] && registration[slot[state]];
    if (slot[state]) registration[slot[state]] = current;
    if (replaced && replaced !== current) { replaced.state = 'redundant'; replaced.dispatchEvent(new Event('statechange')); }
    current.state = state;
    if (known) current.dispatchEvent(new Event('statechange')); else if (state === 'installing') registration.dispatchEvent(new Event('updatefound'));
  };
  const control = name => { container.controller = workers[name]; container.dispatchEvent(new Event('controllerchange')); };
  for (const [name, state] of Object.entries(states)) enter(name, state);
  if (controlled) container.controller = workers[controlled];
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
  window.sw = { enter, control, posted: name => workers[name].posted };
};
async function open(states, controlled) {
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(scripted, { states, controlled });
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    return files.has(relative) ? route.fulfill({ contentType: 'text/javascript', body: files.get(relative) }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto(ORIGIN);
  await page.locator('#tabpanel-encounter').waitFor();
}
const enter = (name, state) => page.evaluate(([n, s]) => window.sw.enter(n, s), [name, state]);
const control = name => page.evaluate(n => window.sw.control(n), name);
const posted = name => page.evaluate(n => window.sw.posted(n), name);
const status = () => page.locator('.utility-panel p[role="status"]').textContent();
const poll = check => expect.poll(check, { timeout: 10000, interval: 50 });
const notice = () => page.locator('aside.workspace-update');
// The page checks again when it becomes visible, at most every 30 minutes.
const wake = minutes => page.evaluate(m => { const now = Date.now.bind(Date); Date.now = () => now() + m * 60000; document.dispatchEvent(new Event('visibilitychange')); }, minutes);
const ask = { type: 'ADOPT_TAB', version };

describe('offline status and updates in an open tab', { timeout: 60000 }, () => {
  it('asks to be controlled once the first download is active, and says it is offline-ready only then', async () => {
    await open({ first: 'installing' });
    expect(await status()).toBe('Checking offline availability…');
    await enter('first', 'installed');
    await poll(status).toBe(UNCONTROLLED);
    expect(await posted('first')).toEqual([]);
    await enter('first', 'activated');
    // The browser reports the same new worker twice on a first visit, so the request may be repeated.
    await poll(() => posted('first')).toContainEqual(ask);
    expect(await status()).toBe(UNCONTROLLED);
    await control('first');
    await poll(status).toBe(READY);
    expect(await notice().count()).toBe(0);
  });

  it('asks again after a hard reload, and at each later check while it is still without a worker', async () => {
    await open({ saved: 'activated' });
    await poll(() => posted('saved')).toEqual([ask]);
    expect(await status()).toBe(UNCONTROLLED);
    await wake(5);
    expect(await posted('saved')).toEqual([ask]);
    await wake(30);
    expect(await posted('saved')).toEqual([ask, ask]);
    await control('saved');
    await wake(31);
    expect(await posted('saved')).toEqual([ask, ask]);
  });

  it('offers no update in a hard-reloaded tab while the newer worker waits for another tab', async () => {
    // The hard reload fetched the new page itself; the other tab still holds the older worker.
    await open({ older: 'activated', newer: 'installed' });
    await poll(() => posted('older')).toEqual([ask]);
    expect(await notice().count()).toBe(0);
    // The other tab closes: the new worker becomes active and is asked in turn.
    await enter('newer', 'activated');
    await poll(() => posted('newer')).toEqual([ask]);
    await control('newer');
    await poll(status).toBe(READY);
    expect(await notice().count()).toBe(0);
  });

  it('keeps the status true when a second update replaces a waiting one, and offers it again', async () => {
    await open({ running: 'activated' }, 'running');
    await poll(status).toBe(READY);
    expect(await posted('running')).toEqual([]);
    await enter('second', 'installing');
    await enter('second', 'installed');
    await notice().getByRole('button', { name: 'Later' }).click();
    await poll(status).toBe(WAITING);
    await enter('third', 'installing');
    await enter('third', 'installed');
    await notice().waitFor();
    expect(await status()).toBe(WAITING);
    // A replaced worker had been saved: this is not a failed download.
    await notice().getByRole('button', { name: 'Later' }).click();
    await enter('second', 'redundant');
    expect(await status()).toBe(WAITING);
  });

  it('reports a download that really failed', async () => {
    await open({ running: 'activated' }, 'running');
    await enter('second', 'installing');
    await enter('second', 'redundant');
    await poll(status).toBe('Update download failed; current version kept');
    expect(await notice().count()).toBe(0);
    await context.close();
    await open({ first: 'installing' });
    await enter('first', 'redundant');
    await poll(status).toBe('Offline download failed; this tab needs internet');
    // Nothing is saved, so a later check must not say that it is.
    await wake(31);
    expect(await status()).toBe('Offline download failed; this tab needs internet');
  });
});
