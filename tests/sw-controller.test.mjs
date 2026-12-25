import test from 'node:test';
import assert from 'node:assert/strict';
let moduleId = 0;
async function fixture(controller = {}) {
  const handlers = {};
  let reloads = 0;
  const posted = [];
  const worker = { postMessage: message => posted.push(message) };
  const sw = { controller, addEventListener: (type, handler) => { handlers[type] = handler; }, getRegistration: async () => sw.registration, registration: { waiting: worker } };
  Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker: sw }, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: { location: { reload() { reloads++; } } }, configurable: true });
  const api = await import(`../src/design/sw-controller.js?test=${++moduleId}`);
  api.bindSWController();
  return { api, handlers, sw, posted, get reloads() { return reloads; } };
}

test('unsolicited reload messages and controller changes never reload an active encounter', async () => {
  const f = await fixture();
  const notices = [];
  f.api.onUpdateReady(message => notices.push(message));
  f.handlers.message({ data: { type: 'sw-claimed-reload' } });
  f.handlers.controllerchange();
  assert.equal(f.reloads, 0);
  assert.equal(notices.length, 1);
});

test('first install without a controller stays silent', async () => {
  const f = await fixture();
  f.sw.controller = null;
  const notices = [];
  f.api.onUpdateReady(message => notices.push(message));
  f.handlers.controllerchange();
  assert.equal(f.reloads, 0);
  assert.deepEqual(notices, []);
});

test('a tab without a worker names its release to the active one; a controlled tab does not ask', async () => {
  const f = await fixture(null);
  const active = { postMessage: message => f.posted.push(message) };
  f.api.requestControl({ active: null }, '7.0.0');
  assert.deepEqual(f.posted, []);
  f.api.requestControl({ active }, '7.0.0');
  assert.deepEqual(f.posted, [{ type: 'ADOPT_TAB', version: '7.0.0' }]);
  f.sw.controller = {};
  f.api.requestControl({ active }, '7.0.0');
  assert.equal(f.posted.length, 1);
});

test('adoption by the own release is not announced as an update and does not reload; a later change is announced', async () => {
  const f = await fixture(null);
  const notices = [];
  f.api.onUpdateReady(message => notices.push(message));
  f.sw.controller = {};
  f.handlers.controllerchange();
  assert.deepEqual(notices, []);
  assert.equal(f.reloads, 0);
  f.handlers.controllerchange();
  assert.equal(notices.length, 1);
  assert.equal(f.reloads, 0);
});

test('a tab without a worker reloads once when the user accepts the offered update', async () => {
  const f = await fixture(null);
  const notices = [];
  f.api.onUpdateReady(message => notices.push(message));
  f.handlers.message({ data: { type: 'sw-update-ready', version: '7.0.1' } });
  assert.equal(notices.length, 1);
  assert.equal(f.reloads, 0);
  f.sw.registration = { active: { postMessage: message => f.posted.push(message) } };
  await f.api.acceptUpdate();
  assert.deepEqual(f.posted, [{ type: 'CLAIM_AND_RELOAD' }]);
  f.sw.controller = {};
  f.handlers.controllerchange();
  f.handlers.message({ data: { type: 'sw-claimed-reload' } });
  assert.equal(f.reloads, 1);
});

test('explicit acceptance posts the message and duplicate acknowledgments reload only once', async () => {
  const f = await fixture();
  await f.api.acceptUpdate();
  assert.deepEqual(f.posted, [{ type: 'CLAIM_AND_RELOAD' }]);
  f.handlers.controllerchange();
  f.handlers.message({ data: { type: 'sw-claimed-reload' } });
  f.handlers.controllerchange();
  assert.equal(f.reloads, 1);
});

test('a blocked multi-tab request resets consent, presents guidance, and can be retried', async () => {
  const f = await fixture();
  const notices = [];
  f.api.onUpdateReady(message => notices.push(message));
  await f.api.acceptUpdate();
  f.handlers.message({ data: { type: 'sw-update-ready', blocked: true, message: 'Close other Stroke tabs' } });
  f.handlers.controllerchange();
  f.handlers.message({ data: { type: 'sw-claimed-reload' } });
  assert.equal(f.reloads, 0);
  assert.equal(notices[0].message, 'Close other Stroke tabs');
  await f.api.acceptUpdate();
  f.handlers.message({ data: { type: 'sw-claimed-reload' } });
  assert.equal(f.reloads, 1);
});

test('uses the current waiting worker before a stale reference, then active fallback', async () => {
  const f = await fixture();
  const stale = { postMessage() { throw Error('stale worker used'); } };
  await f.api.acceptUpdate(stale);
  assert.equal(f.posted.length, 1);
  f.sw.registration = { active: { postMessage: message => f.posted.push(message) } };
  await f.api.acceptUpdate();
  assert.equal(f.posted.length, 2);
  f.sw.registration = {};
  await f.api.acceptUpdate();
  assert.equal(f.posted.length, 2);
});

test('posting failure does not leave reload consent armed', async () => {
  const f = await fixture();
  f.sw.registration = { waiting: { postMessage() { throw Error('worker unavailable'); } } };
  await assert.rejects(f.api.acceptUpdate(), /worker unavailable/);
  f.handlers.controllerchange();
  assert.equal(f.reloads, 0);
});

test('notification listeners can unsubscribe and cannot suppress later listeners', async () => {
  const f = await fixture();
  const notices = [];
  f.api.onUpdateReady(() => { throw Error('listener failure'); });
  const off = f.api.onUpdateReady(data => notices.push(data));
  f.handlers.message({ data: { type: 'sw-update-ready', version: 'next' } });
  assert.equal(notices.length, 1);
  off();
  f.handlers.message({ data: { type: 'sw-update-ready', version: 'next' } });
  f.handlers.message({});
  assert.equal(notices.length, 1);
});

test('environments without service workers are safe', async () => {
  const f = await fixture();
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  await f.api.acceptUpdate();
  assert.equal(f.reloads, 0);
});

test('offline status is claimed only for a tab the worker controls', async () => {
  const f = await fixture();
  const uncontrolled = 'Saved for offline use · this tab needs internet until reopened';
  // First visit or hard reload until the tab is adopted: lazily loaded surfaces still need the network.
  f.sw.controller = null;
  assert.deepEqual(f.api.offlineState({ active: {}, waiting: null }), { waiting: false, status: uncontrolled });
  assert.deepEqual(f.api.offlineState({ active: {}, waiting: {} }), { waiting: false, status: uncontrolled });
  f.sw.controller = {};
  assert.deepEqual(f.api.offlineState({ active: {}, waiting: null }), { waiting: false, status: 'Available offline · links need internet' });
  // An installed update a controlled tab can switch to; re-offered after Later at each re-check.
  assert.deepEqual(f.api.offlineState({ active: {}, waiting: {} }), { waiting: true, status: 'Available offline · update ready' });
  assert.deepEqual(f.api.offlineState(null), { waiting: false, status: 'Available offline · links need internet' });
});
