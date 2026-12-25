import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const version = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).version;
const currentCache = 'stroke-cache-v' + version.replaceAll('.', '-') + '-utility-review-20261001';
const workerSource = readFileSync(join(repoRoot, 'service-worker.js'), 'utf8');
const referenceFixture = JSON.parse(readFileSync(new URL('../data/clinical-reference.json', import.meta.url), 'utf8'));
referenceFixture._meta.appVersion = version;
const stagingCache = currentCache + '-staging';
// eslint-disable-next-line no-eval
const precacheList = [...eval(workerSource.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/)[1]), ...JSON.parse(workerSource.match(/const APP_CHUNKS = (\[[\s\S]*?\]);/)[1])];
// What a fully propagated deploy serves for a scope-relative path ('' is the scope root).
const releaseFile = relative => readFileSync(join(repoRoot, relative === '' ? 'index.html' : relative));

function loadServiceWorker(existingCacheKeys = ['stroke-cache-v6-21-0', 'stroke-cache-v6-22-0', currentCache], options = {}) {
  const handlers = new Map();
  const deletedCaches = [];
  const deletedStaging = [];
  const deletedEntries = [];
  const openedCaches = [];
  const postedMessages = [];
  const matchAllOptions = [];
  const precacheRequests = [];
  const scope = options.scope || 'https://example.test/';
  // Cache name -> URL -> stored body. Each named cache is separate, as in a browser.
  const stores = new Map();
  const store = name => { if (!stores.has(name)) stores.set(name, new Map()); return stores.get(name); };
  let claimCount = 0;
  let skipWaitingCount = 0;
  let active = false;
  let windows = [{ id: 'requester', url: 'https://example.test/', postMessage: message => postedMessages.push(message) }];

  // The body the server returns for a staged request: the release's own file unless a test
  // injects another (a stale entry, a corrupt reference). null means the response is absent.
  // `httpCache` holds bytes that the browser's HTTP cache returns once the server confirms them.
  const served = ({ url, cache }) => {
    const relative = url.slice(scope.length).split('?')[0];
    if (cache === 'no-cache' && options.httpCache && relative in options.httpCache) return options.httpCache[relative];
    if (options.bodies && relative in options.bodies) return options.bodies[relative];
    if (relative === 'data/clinical-reference.json' && options.referenceBody !== undefined) return options.referenceBody;
    return releaseFile(relative);
  };

  const openCache = name => ({
    add: async request => {
      precacheRequests.push(request);
      if (options.precacheFailure) throw Error('Precache failed');
      if (options.chunkFailure && request.url.includes('/chunks/')) throw Error('Chunk unavailable');
      if (options.dropped?.(request)) throw Error('Failed to fetch');
      if (options.delayPrecache) await options.delayPrecache;
      const body = served(request);
      if (body !== null) store(name).set(request.url, body);
    },
    put: async (request, response) => {
      store(name).set(typeof request === 'string' ? request : request.url, Buffer.from(await response.arrayBuffer()));
    },
    match: async key => {
      const body = stores.get(name)?.get(typeof key === 'string' ? key : key.url);
      if (body instanceof Error) throw body;
      return body === undefined ? undefined : new Response(body);
    },
    keys: async () => [...new Set([...(options.entries?.[name] || []), ...store(name).keys()])].map(url => ({ url })),
    delete: async request => { deletedEntries.push({ cache: name, url: request.url }); return true; }
  });

  const context = {
    Promise,
    URL,
    Request,
    Response,
    crypto: globalThis.crypto,
    console: { info: () => {}, error: () => {} },
    fetch: async (url, { cache } = {}) => {
      const request = new Request(url, { cache });
      precacheRequests.push(request);
      if (options.dropped?.(request)) throw Error('Failed to fetch');
      return new Response(served(request));
    },
    caches: {
      open: async name => {
        openedCaches.push(name);
        return openCache(name);
      },
      keys: async () => existingCacheKeys,
      delete: async (key) => {
        (key === stagingCache ? deletedStaging : deletedCaches).push(key);
        stores.delete(key);
        return true;
      },
      match: async () => null,
    },
    self: {
      location: { origin: 'https://example.test' },
      registration: { scope },
      addEventListener: (type, handler) => {
        handlers.set(type, handler);
      },
      skipWaiting: () => {
        skipWaitingCount += 1;
      },
      clients: {
        get: async id => windows.find(client => client.id === id),
        claim: async () => {
          if (!active) {
            const error = new Error('Worker has not activated');
            error.name = 'InvalidStateError';
            throw error;
          }
          claimCount += 1;
          for (const client of windows) client.controlled = true;
        },
        matchAll: async (options = {}) => {
          matchAllOptions.push(options);
          return windows.filter(client => options.includeUncontrolled || client.controlled);
        },
      },
    },
  };

  const source = options.release ? workerSource.replace(`const APP_VERSION = '${version}'`, `const APP_VERSION = '${options.release}'`) : workerSource;
  vm.runInNewContext(source, context, { filename: 'service-worker.js' });

  async function dispatch(type, data, source = windows[0]) {
    const handler = handlers.get(type);
    expect(handler, `${type} handler registered`).toBeTypeOf('function');
    let waitUntilPromise = Promise.resolve();
    if (type === 'activate') active = true;
    handler({
      data,
      source,
      request: { method: 'GET', mode: 'navigate', headers: new Map([['accept', 'text/html']]), url: 'https://example.test/' },
      waitUntil: (promise) => {
        waitUntilPromise = Promise.resolve(promise);
      },
      respondWith: () => {},
    });
    await waitUntilPromise;
  }

  return {
    dispatch,
    deletedCaches,
    deletedStaging,
    stores,
    deletedEntries,
    openedCaches,
    postedMessages,
    matchAllOptions,
    precacheRequests,
    setWindows(next) { windows = next; },
    get claimCount() {
      return claimCount;
    },
    get skipWaitingCount() {
      return skipWaitingCount;
    },
  };
}

describe('service worker update lifecycle', () => {
  it('keeps the release, cache, and shell-asset versions synchronized', () => {
    const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
    const indexSource = readFileSync(join(repoRoot, 'index.html'), 'utf8');
    const version = packageJson.version;

    expect(workerSource).toContain(`const APP_VERSION = '${version}'`);
    expect(workerSource).toContain(`const CACHE_NAME  = '${currentCache}'`);
    expect(indexSource).toContain(`app.js?v=${version}`);
    expect(indexSource).toContain(`tailwind.css?v=${version}`);
    expect(indexSource).toContain(`const APP_VERSION = '${version}'`);

    const appSource = readFileSync(join(repoRoot, 'src', 'app.jsx'), 'utf8');
    expect(appSource).toContain(`const APP_VERSION = '${version}'`);
  });

  it('leaves an installed upgrade waiting without takeover or cache deletion', async () => {
    const worker = loadServiceWorker();
    await worker.dispatch('install');
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.claimCount).toBe(0);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.postedMessages).toEqual([]);
  });

  it.each(['/', '/stroke/'])('precaches a matching reference envelope with the scoped release at %s', async scopePath => {
    const scope = `https://example.test${scopePath}`;
    const worker = loadServiceWorker([], { scope });
    await worker.dispatch('install');
    const reference = worker.precacheRequests.find(request => request.url === new URL('data/clinical-reference.json', scope).href);
    expect(reference?.cache).toBe('no-cache');
    expect(worker.skipWaitingCount).toBe(0);
  });

  it.each([
    ['another app version', JSON.stringify({ ...referenceFixture, _meta: { ...referenceFixture._meta, appVersion: 'old-release' } })],
    ['another schema version', JSON.stringify({ ...referenceFixture, _meta: { ...referenceFixture._meta, schemaVersion: '1.0.0' } })],
    ['missing reference', null],
    ['malformed calculator fields', JSON.stringify({ ...referenceFixture, data: { ...referenceFixture.data, calculators: [{ ...referenceFixture.data.calculators[0], fields: null }] } })],
    ['malformed topic source', JSON.stringify({ ...referenceFixture, data: { ...referenceFixture.data, topics: [{ ...referenceFixture.data.topics[0], sources: [] }] } })],
    ['missing calculator presentation', JSON.stringify({ ...referenceFixture, data: { topics: [{}], studies: [{}] } })],
    ['malformed JSON', '{'],
    ['missing topics', JSON.stringify({ ...referenceFixture, data: { studies: [] } })],
    ['non-array studies', JSON.stringify({ ...referenceFixture, data: { topics: [{}], studies: {} } })],
    ['empty collection', JSON.stringify({ ...referenceFixture, data: { topics: [], studies: [{}] } })],
  ])('rejects %s without retiring the previous usable cache', async (_label, referenceBody) => {
    const old = 'stroke-cache-v6-29-2';
    const worker = loadServiceWorker([old, currentCache], { referenceBody, entries: {
      [old]: ['https://example.test/assets/afib_timing_protocol.png', 'https://example.test/app.js']
    }});
    await expect(worker.dispatch('install')).rejects.toThrow();
    expect(worker.deletedEntries).toEqual([]);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.claimCount).toBe(0);
  });

  it('retries a rejected reference installation with a fresh matching response', async () => {
    const old = 'stroke-cache-v6-29-2';
    const options = { referenceBody: '{', entries: { [old]: ['https://example.test/assets/afib_timing_protocol.png'] } };
    const worker = loadServiceWorker([old, currentCache], options);
    await expect(worker.dispatch('install')).rejects.toThrow();
    expect(worker.deletedEntries).toEqual([]);
    options.referenceBody = undefined; // the release's own reference file
    await worker.dispatch('install');
    // Refused: asked for once, then once more past the HTTP cache. The next install starts again.
    expect(worker.precacheRequests.filter(request => request.url.endsWith('/data/clinical-reference.json')).map(request => request.cache)).toEqual(['no-cache', 'reload', 'no-cache']);
    expect(worker.deletedEntries).toEqual([{ cache: old, url: 'https://example.test/assets/afib_timing_protocol.png' }]);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
  });

  it.each(['/', '/stroke/'])('withdraws scoped teaching assets/documents after successful precache at %s', async scopePath => {
    // Formerly listed one by one; the prefix rule in isRetiredPath now covers each of them.
    const suffixes = ['/assets/afib_timing_protocol.png', '/assets/select_score_chart.svg', '/assets/toast_classification_infographic.png',
      '/assets/hematoma_expansion_render.svg', '/assets/aspects_10_regions_render.png', '/assets/fmd_stroke_mechanisms.png',
      '/documents/references/External%20Ventricular%20Drain.pdf', '/documents/exam/coma%20exam.pdf',
      '/documents/antiplatelet/DAPT%20After%20Ischemic%20Stroke-TIA.jpeg'];
    const base = `https://example.test${scopePath}`;
    const retired = [...suffixes, '/documents/references/AFib%20DOAC%20Start%20Timing.pdf', '/assets/brain_death_evaluation.png', '/src/education.jsx', '/content/bundle.json'].map(suffix => new URL(`.${suffix}`, base).href + '?old=1');
    const retained = [base + 'app.js', base + 'assets/fonts/inter-latin.woff2', base + 'assets/splash/startup.png',
      'https://elsewhere.test' + scopePath + 'assets/afib_timing_protocol.png',
      base + 'another-deployment/assets/afib_timing_protocol.png', base + 'assets/%malformed'];
    const old = 'stroke-cache-v6-29-2';
    const worker = loadServiceWorker([old, 'foreign-cache', currentCache], { scope: base, entries: {
      [old]: [...retired, ...retained], 'foreign-cache': retired, [currentCache]: retained
    }});
    await worker.dispatch('install');
    expect(worker.deletedEntries).toEqual(retired.map(url => ({ cache: old, url })));
    expect(worker.openedCaches).not.toContain('foreign-cache');
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
  });

  it('preserves cached entries when the replacement shell fails to precache', async () => {
    const worker = loadServiceWorker(['stroke-cache-v6-29-2'], { precacheFailure: true, entries: {
      'stroke-cache-v6-29-2': ['https://example.test/assets/afib_timing_protocol.png']
    }});
    await expect(worker.dispatch('install')).rejects.toThrow('Precache failed');
    expect(worker.deletedEntries).toEqual([]);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
  });

  it('rejects an incomplete deferred-module installation without retiring old caches or activating', async () => {
    const worker = loadServiceWorker(['stroke-cache-v6-30-5'], { chunkFailure: true });
    await expect(worker.dispatch('install')).rejects.toThrow('Chunk unavailable');
    expect(worker.deletedEntries).toEqual([]);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.postedMessages).toEqual([]);
  });

  it.each(['/', '/stroke/'])('installs a converged deploy at %s only after every staged file matches its release checksum', async scopePath => {
    const scope = `https://example.test${scopePath}`;
    const old = 'stroke-cache-v6-29-2';
    const worker = loadServiceWorker([old, currentCache], { scope });
    await worker.dispatch('install');
    const installed = worker.stores.get(currentCache);
    expect([...installed.keys()].sort()).toEqual(precacheList.map(asset => new URL(asset, scope).href).sort());
    for (const asset of precacheList) {
      expect(Buffer.compare(installed.get(new URL(asset, scope).href), releaseFile(asset === './' ? '' : asset.slice(2))), asset).toBe(0);
    }
    // Staged in a separate cache that is removed again; no other cache is touched.
    expect(worker.openedCaches.indexOf(stagingCache)).toBeLessThan(worker.openedCaches.indexOf(currentCache));
    expect(worker.stores.has(stagingCache)).toBe(false);
    expect(worker.deletedStaging.length).toBeGreaterThan(0);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
  });

  // A partly propagated Pages deploy: this worker, index.html and the reference are new, but
  // the CDN still serves the previous release's app.js. Its chunk names are unchanged, so the
  // module-graph check alone accepts it, and it would be served cache-first all release long.
  const previousRelease = text => text.replaceAll(`'${version}'`, "'0.0.0-previous'").replaceAll(`"${version}"`, '"0.0.0-previous"');
  const listedModules = new Set(precacheList.map(asset => asset.slice(asset.lastIndexOf('/') + 1)));

  it.each([
    ['app.js', /Staged \.\/app\.js does not match release/],
    ['tailwind.css', /Staged \.\/tailwind\.css does not match release/],
  ])('refuses a mixed deploy that serves a stale %s with unchanged module names', async (file, error) => {
    const stale = file === 'app.js' ? previousRelease(releaseFile('app.js').toString('utf8')) : releaseFile('tailwind.css').toString('utf8') + '\n/* previous release */';
    expect(stale).not.toBe(releaseFile(file).toString('utf8'));
    expect([...stale.matchAll(/[/"]([A-Za-z][A-Za-z0-9_]*-[A-Z0-9]{8}\.js)\b/g)].every(([, name]) => listedModules.has(name))).toBe(true);
    const old = 'stroke-cache-v6-29-2';
    const worker = loadServiceWorker([old, currentCache], { bodies: { [file]: stale }, entries: {
      [old]: ['https://example.test/assets/afib_timing_protocol.png', 'https://example.test/app.js']
    }});
    await expect(worker.dispatch('install')).rejects.toThrow(error);
    expect(worker.stores.get(currentCache)).toBeUndefined();
    expect(worker.stores.has(stagingCache)).toBe(false);
    expect(worker.deletedEntries).toEqual([]);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.skipWaitingCount).toBe(0);
  });

  describe('unchanged files', () => {
    const at = asset => new URL(asset, 'https://example.test/').href;
    const old = 'stroke-cache-v6-29-2';
    // What the release before this one left in its cache: same bytes except for the named files.
    const installed = (worker, name, changed = {}) => worker.stores.set(name, new Map(precacheList
      .filter(asset => changed[asset] !== null)
      .map(asset => [at(asset), changed[asset] ?? releaseFile(asset === './' ? '' : asset.slice(2))])));
    const requested = worker => worker.precacheRequests.map(request => `${request.cache} ${request.url}`).sort();
    const expectRelease = worker => {
      const cache = worker.stores.get(currentCache);
      expect([...cache.keys()].sort()).toEqual(precacheList.map(at).sort());
      for (const asset of precacheList) expect(Buffer.compare(cache.get(at(asset)), releaseFile(asset === './' ? '' : asset.slice(2))), asset).toBe(0);
    };

    it('are copied from the installed release; only changed, missing and unreadable ones are downloaded', async () => {
      const worker = loadServiceWorker([old, 'foreign-cache']);
      installed(worker, 'foreign-cache');
      installed(worker, old, { './app.js': 'previous entry', './offline.html': null, './icon-192.png': Error('Unexpected internal error') });
      await worker.dispatch('install');
      expect(requested(worker)).toEqual(['./app.js', './icon-192.png', './offline.html'].map(asset => `no-cache ${at(asset)}`));
      expectRelease(worker);
      // The installed release still runs until the user accepts the update.
      expect(worker.stores.get(old).get(at('./app.js'))).toBe('previous entry');
      expect(worker.openedCaches).not.toContain('foreign-cache');
      expect(worker.deletedCaches).toEqual([]);
    });

    it('are not looked for on a first visit, and nothing is taken from another app', async () => {
      const worker = loadServiceWorker(['foreign-cache']);
      installed(worker, 'foreign-cache');
      await worker.dispatch('install');
      expect(requested(worker)).toEqual(precacheList.map(asset => `no-cache ${at(asset)}`).sort());
      expectRelease(worker);
    });

    it('with damaged bytes in the HTTP cache are fetched once more past it, so they cannot block updates', async () => {
      const worker = loadServiceWorker([], { httpCache: { 'app.js': 'damaged', 'icon-512.png': '' } });
      await worker.dispatch('install');
      expect(requested(worker).filter(request => request.startsWith('reload'))).toEqual(['./app.js', './icon-512.png'].map(asset => `reload ${at(asset)}`));
      expect(worker.precacheRequests).toHaveLength(precacheList.length + 2);
      expectRelease(worker);
    });

    it('are fetched once more when a request fails, without asking for the others again', async () => {
      const worker = loadServiceWorker([], { dropped: request => request.cache === 'no-cache' && /app\.js$|Trials-/.test(request.url) });
      await worker.dispatch('install');
      expect(requested(worker).filter(request => request.startsWith('reload'))).toEqual(precacheList.filter(asset => /app\.js$|Trials-/.test(asset)).map(asset => `reload ${at(asset)}`).sort());
      expect(worker.precacheRequests).toHaveLength(precacheList.length + 2);
      expectRelease(worker);
    });

    it('are asked for only once more when a file cannot be fetched at all, and then nothing is installed', async () => {
      const worker = loadServiceWorker([old], { dropped: request => request.url.endsWith('/tailwind.css') });
      installed(worker, old, { './tailwind.css': 'previous style' });
      await expect(worker.dispatch('install')).rejects.toThrow('Failed to fetch');
      expect(requested(worker)).toEqual(['no-cache', 'reload'].map(cache => `${cache} ${at('./tailwind.css')}`));
      expect(worker.stores.has(currentCache)).toBe(false);
      expect(worker.stores.has(stagingCache)).toBe(false);
      expect(worker.stores.get(old).get(at('./tailwind.css'))).toBe('previous style');
    });

    it('are asked for only once more when the server itself sends other bytes, and then nothing is installed', async () => {
      const worker = loadServiceWorker([old], { bodies: { 'tailwind.css': 'another release' } });
      installed(worker, old, { './tailwind.css': 'previous style' });
      await expect(worker.dispatch('install')).rejects.toThrow(/tailwind\.css does not match release/);
      expect(requested(worker)).toEqual(['no-cache', 'reload'].map(cache => `${cache} ${at('./tailwind.css')}`));
      expect(worker.stores.has(currentCache)).toBe(false);
      expect(worker.stores.has(stagingCache)).toBe(false);
      expect(worker.stores.get(old).get(at('./tailwind.css'))).toBe('previous style');
    });
  });

  it('leaves a running cache of the same name untouched when a reinstall is refused, then installs once the deploy converges', async () => {
    // A worker rebuilt without a version bump reuses CACHE_NAME; a refused install must not
    // overwrite or delete the entries the running worker still serves.
    const options = { bodies: { 'app.js': previousRelease(releaseFile('app.js').toString('utf8')) } };
    const worker = loadServiceWorker([currentCache], options);
    const running = new Map([['https://example.test/app.js', 'running release entry']]);
    worker.stores.set(currentCache, running);
    await expect(worker.dispatch('install')).rejects.toThrow(/app\.js does not match/);
    expect(worker.stores.get(currentCache)).toBe(running);
    expect([...running]).toEqual([['https://example.test/app.js', 'running release entry']]);
    expect(worker.deletedCaches).toEqual([]);
    delete options.bodies;
    await worker.dispatch('install');
    expect(Buffer.compare(worker.stores.get(currentCache).get('https://example.test/app.js'), releaseFile('app.js'))).toBe(0);
  });

  it('keeps installation pending until the complete shell and module cache resolves', async () => {
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    const worker = loadServiceWorker([], { delayPrecache: pending });
    let installed = false;
    const installing = worker.dispatch('install').then(() => { installed = true; });
    await Promise.resolve();
    expect(installed).toBe(false);
    expect(worker.skipWaitingCount).toBe(0);
    finish();
    await installing;
    expect(installed).toBe(true);
  });

  it.each([['a first install', []], ['a first install with a leftover cache', ['stroke-cache-v6-29-2-staging']], ['an update', ['stroke-cache-v6-29-2']]])('stays silent when it activates after %s and does not claim or reload a page', async (_label, keys) => {
    const worker = loadServiceWorker(keys);
    await worker.dispatch('install');
    await worker.dispatch('activate');
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.claimCount).toBe(0);
    expect(worker.postedMessages).toEqual([]);
  });

  // A tab without a worker (first visit, hard reload) loses the pages it has not opened yet offline and
  // when the next deploy removes their files, so its page asks to be controlled and names its release.
  describe('a tab without a worker that asks to be adopted', () => {
    const tab = (id, extra) => ({ id, url: 'https://example.test/#/encounter', messages: [], postMessage(message) { this.messages.push(message); }, ...extra });
    const ask = (worker, client, release = version) => worker.dispatch('message', { type: 'ADOPT_TAB', version: release }, client);
    async function active(windows, keys = []) {
      const worker = loadServiceWorker(keys);
      worker.setWindows(windows);
      await worker.dispatch('install');
      await worker.dispatch('activate');
      return worker;
    }

    it.each([['a first install', []], ['an update', ['stroke-cache-v6-29-2']]])('is controlled at once after %s, without a message or a reload', async (_label, keys) => {
      const first = tab('first');
      const worker = await active([first], keys);
      await ask(worker, first);
      expect(worker.claimCount).toBe(1);
      expect(worker.skipWaitingCount).toBe(0);
      expect(first.messages).toEqual([]);
    });

    // A deploy between the page and the worker, or an update that no controlled tab held back.
    it.each([
      ['7.9.0', '7.15.3', true], ['7.15.9', '7.15.10', true], ['7.99.99', '8.0.0', true],
      ['7.15.3', '7.9.0', false], ['7.15.10', '7.15.9', false], ['8.0.0', '7.99.99', false],
    ])('is never taken over when its page is release %s and the worker is %s; update offered: %s', async (page, release, offered) => {
      const first = tab('first');
      const worker = loadServiceWorker([], { release });
      worker.setWindows([first]);
      await worker.dispatch('activate');
      await ask(worker, first, page);
      expect(worker.claimCount).toBe(0);
      expect(first.messages).toEqual(offered ? [{ type: 'sw-update-ready', version: release }] : []);
    });

    it('waits while another open tab has not named this release, because claiming takes every tab', async () => {
      const first = tab('first'), second = tab('second');
      const worker = await active([first, second, tab('other-app', { url: 'https://example.test.elsewhere/' })]);
      await ask(worker, first);
      expect(worker.claimCount).toBe(0);
      await ask(worker, second, '0.0.1');
      expect(worker.claimCount).toBe(0);
      expect([first.messages.length, second.messages.length]).toEqual([0, 1]);
      // Both tabs of a first visit ask when the worker becomes active.
      await ask(worker, second);
      expect(worker.claimCount).toBe(1);
      expect([first.controlled, second.controlled]).toEqual([true, true]);
    });

    it('is adopted next to tabs the worker already controls, and after a tab of another release has closed', async () => {
      const reloaded = tab('reloaded'), controlled = tab('controlled', { controlled: true }), stray = tab('stray');
      const worker = await active([controlled, reloaded, stray]);
      await ask(worker, reloaded);
      expect(worker.claimCount).toBe(0);
      worker.setWindows([controlled, reloaded]);
      await ask(worker, reloaded);
      expect(worker.claimCount).toBe(1);
      expect(controlled.messages).toEqual([]);
    });

    // A hard reload is the way out of a damaged saved file, so it must not lead back to it.
    it('is taken over only after a damaged, missing or unreadable saved file was fetched again', async () => {
      const first = tab('first');
      const worker = await active([first]);
      const cache = worker.stores.get(currentCache), at = asset => new URL(asset, 'https://example.test/').href;
      const trials = precacheList.find(asset => asset.includes('/Trials-'));
      cache.set(at(trials), 'cut sho'); cache.set(at('./icon-192.png'), Error('Unexpected internal error')); cache.delete(at('./offline.html'));
      worker.precacheRequests.length = 0;
      await ask(worker, first);
      expect(worker.precacheRequests.map(request => `${request.cache} ${request.url}`)).toEqual(precacheList.filter(asset => [trials, './icon-192.png', './offline.html'].includes(asset)).map(asset => `reload ${at(asset)}`));
      for (const asset of precacheList) expect(Buffer.compare(Buffer.from(cache.get(at(asset))), releaseFile(asset === './' ? '' : asset.slice(2))), asset).toBe(0);
      expect(worker.claimCount).toBe(1);
    });

    it.each([
      ['sends another release', { bodies: { 'offline.html': 'another release' } }],
      ['cannot be reached', { dropped: request => request.url.endsWith('/offline.html') }],
    ])('stays with the network when a saved file is damaged and the server %s', async (_label, later) => {
      const first = tab('first'), options = {};
      const worker = loadServiceWorker([], options);
      worker.setWindows([first]);
      await worker.dispatch('install');
      await worker.dispatch('activate');
      worker.stores.get(currentCache).set('https://example.test/offline.html', 'damaged');
      Object.assign(options, later);
      await ask(worker, first);
      expect(worker.claimCount).toBe(0);
      expect(first.messages).toEqual([]);
      expect(worker.stores.get(currentCache).get('https://example.test/offline.html')).toBe('damaged');
    });

    it('is ignored when the request names no client or no release', async () => {
      const first = tab('first');
      const worker = await active([first]);
      await worker.dispatch('message', { type: 'ADOPT_TAB', version }, null);
      await worker.dispatch('message', { type: 'ADOPT_TAB', version }, {});
      await worker.dispatch('message', { type: 'ADOPT_TAB' }, first);
      expect(worker.claimCount).toBe(0);
      expect(first.messages).toEqual([]);
    });
  });

  it('retires only old app caches on natural activation after prior tabs close', async () => {
    const worker = loadServiceWorker(['foreign-cache', 'stroke-cache-v6-29-2', currentCache]);
    await worker.dispatch('activate');
    expect(worker.deletedCaches).toEqual(['stroke-cache-v6-29-2']);
    expect(worker.claimCount).toBe(0);
    expect(worker.postedMessages).toEqual([]);
  });

  it.each(['CLAIM_AND_RELOAD', 'SKIP_WAITING'])('activates a waiting worker only after %s and acknowledges after activation', async type => {
    const worker = loadServiceWorker();
    await worker.dispatch('install');
    await worker.dispatch('message', { type });
    expect(worker.skipWaitingCount).toBe(1);
    expect(worker.claimCount).toBe(0);
    expect(worker.deletedCaches).toEqual([]);
    expect(worker.postedMessages).toEqual([]);
    await worker.dispatch('activate');
    expect(worker.claimCount).toBe(1);
    expect(worker.deletedCaches).toContain('stroke-cache-v6-21-0');
    expect(worker.deletedCaches).not.toContain(currentCache);
    expect(worker.postedMessages).toEqual([{ type: 'sw-claimed-reload', version }]);
  });

  it('blocks activation with another legacy tab open and supports retry after it closes', async () => {
    const worker = loadServiceWorker();
    const requesterMessages = [];
    const otherMessages = [];
    const requester = { id: 'requester', url: 'https://example.test/', postMessage: m => requesterMessages.push(m) };
    worker.setWindows([requester, { id: 'other', url: 'https://example.test/#/encounter', postMessage: m => otherMessages.push(m) }]);
    await worker.dispatch('install');
    await worker.dispatch('message', { type: 'CLAIM_AND_RELOAD' });
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.claimCount).toBe(0);
    expect(worker.deletedCaches).toEqual([]);
    expect(requesterMessages[0]).toMatchObject({ type: 'sw-update-ready', blocked: true });
    expect(requesterMessages[0].version).toContain('close other Stroke tabs');
    expect(otherMessages).toEqual([]);
    worker.setWindows([requester]);
    await worker.dispatch('message', { type: 'CLAIM_AND_RELOAD' });
    await worker.dispatch('activate');
    expect(worker.skipWaitingCount).toBe(1);
    expect(requesterMessages.at(-1)).toEqual({ type: 'sw-claimed-reload', version });
    expect(otherMessages).toEqual([]);
  });

  it('acknowledges an active-worker retry only to the requesting window', async () => {
    const worker = loadServiceWorker();
    await worker.dispatch('activate');
    await worker.dispatch('message', { type: 'CLAIM_AND_RELOAD' });
    expect(worker.claimCount).toBe(1);
    expect(worker.postedMessages).toEqual([{ type: 'sw-claimed-reload', version }]);
    expect(worker.matchAllOptions).toContainEqual({ type: 'window', includeUncontrolled: true });
  });

  it('ignores missing or out-of-scope requesters', async () => {
    const worker = loadServiceWorker();
    worker.setWindows([]);
    await worker.dispatch('message', { type: 'CLAIM_AND_RELOAD' });
    worker.setWindows([{ id: 'other', url: 'https://elsewhere.test/', postMessage() { throw Error('unexpected'); } }]);
    await worker.dispatch('message', { type: 'CLAIM_AND_RELOAD' });
    expect(worker.skipWaitingCount).toBe(0);
    expect(worker.claimCount).toBe(0);
  });

  it('precaches the retained shell without retired config', () => {
    for (const shell of ['./', './index.html', './app.js', './tailwind.css', './manifest.json', './offline.html', './data/clinical-reference.json']) {
      expect(workerSource).toContain(`'${shell}'`);
    }
    expect(workerSource).not.toContain("'./config.example.json'");
  });

  it('keeps the agent-API JSON and heavy infographics out of the install precache', () => {
    // The reference UI consumes one versioned JSON payload. Other data exports
    // are agent-only and must not add a duplicate corpus to the install cache.
    const match = workerSource.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/);
    expect(match).not.toBeNull();
    // eslint-disable-next-line no-eval
    const coreAssets = eval(match[1]);

    expect(coreAssets.filter((asset) => asset.startsWith('./data/'))).toEqual(['./data/clinical-reference.json']);

    const heavyInfographics = [
      './assets/toast_classification_infographic.png',
      './assets/dapt_flowchart_timeline.png',
      './assets/afib_timing_protocol.png',
      './assets/select_score_chart.png',
      './assets/ischemic_core_penumbra_render.png',
      './assets/aspects_10_regions_render.png',
      './assets/evt_lvo_occlusion_sites.png',
      './assets/hematoma_expansion_render.png',
    ];
    for (const png of heavyInfographics) {
      expect(coreAssets).not.toContain(png);
    }

    // Retired teaching figures must not be reintroduced by the install
    // precache after their source and clinical review removals.
    for (const stem of ['toast_classification_infographic', 'afib_timing_protocol', 'select_score_chart',
      'dapt_flowchart_timeline', 'hematoma_expansion_render', 'ischemic_core_penumbra_render', 'evt_lvo_occlusion_sites', 'aspects_10_regions_render']) {
      expect(coreAssets).not.toContain(`./assets/${stem}.svg`);
    }
  });

  it('keeps the install precache within its byte budget', () => {
    const match = workerSource.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/);
    // eslint-disable-next-line no-eval
    const coreAssets = eval(match[1]);
    const chunks = JSON.parse(workerSource.match(/const APP_CHUNKS = (\[[\s\S]*?\]);/)[1]);
    const total = [...coreAssets, ...chunks].reduce((sum, asset) => {
      const rel = asset === './' ? 'index.html' : asset.replace(/^\.\//, '');
      return sum + (existsSync(join(repoRoot, rel)) ? statSync(join(repoRoot, rel)).size : 0);
    }, 0);
    // 9.26 MB before the trim. The budget is what stops it drifting back.
    // Raised 6 -> 8 MB on 2026-08-29 with the guideline-library rebuild: 108
    // datasets went from placeholder scope lines to 3547 real recommendations,
    // and app.jsx guarantees the Guidelines tab works fully offline, so that
    // payload has to be precached. See the budget history in
    // scripts/check-asset-budget.mjs for why splitting does not avoid this.
    // 2.2 MB after the 2026-10-03 integrated review (see check-asset-budget.mjs).
    // 7.8.0 raised 2.2 to 2.3 MiB for verified clinical-reference and trials content (matches check-asset-budget).
    // 2026-11-14: the iOS launch screens left the precache (2.14 -> 1.79 MiB); the ceiling is unchanged.
    expect(total).toBeLessThan(2.3 * 1024 * 1024);
  });

  it('leaves the iOS launch screens out of the install, and every one index.html names exists', async () => {
    // Only an iOS home-screen launch shows one (at most one per device), so the PNGs are cached
    // on first request instead (tests/service-worker-freshness.test.js), not on every install.
    // eslint-disable-next-line no-eval
    const coreAssets = eval(workerSource.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/)[1]);
    expect(coreAssets.filter(asset => asset.includes('splash'))).toEqual([]);
    const worker = loadServiceWorker([]);
    await worker.dispatch('install');
    expect(worker.precacheRequests.length).toBeGreaterThan(0);
    expect(worker.precacheRequests.map(request => request.url).filter(url => url.includes('/assets/splash/'))).toEqual([]);
    // The precache no longer proves these files exist (a missing one used to fail the install).
    const index = readFileSync(join(repoRoot, 'index.html'), 'utf8');
    const startup = [...index.matchAll(/<link rel="apple-touch-startup-image" href="([^"]+)"/g)].map(match => match[1]);
    expect(startup.length).toBeGreaterThan(0);
    expect(new Set(startup).size).toBe(startup.length);
    for (const href of startup) {
      expect(href).toMatch(/^assets\/splash\/[a-z0-9-]+\.png$/);
      expect(existsSync(join(repoRoot, href)), `${href} should exist on disk`).toBe(true);
    }
  });

  it('verifies all files declared in CORE_ASSETS exist on disk', () => {
    const match = workerSource.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/);
    expect(match).not.toBeNull();
    // eslint-disable-next-line no-eval
    const coreAssets = eval(match[1]);
    for (const asset of coreAssets) {
      const relPath = asset.startsWith('./') ? asset.slice(2) : asset;
      const fullPath = join(repoRoot, relPath);
      expect(existsSync(fullPath), `Asset ${asset} should exist on disk`).toBe(true);
    }
  });

  it('precaches every generated module and verifies that the shell loads ESM', () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'app-assets.json'), 'utf8'));
    const chunks = JSON.parse(workerSource.match(/const APP_CHUNKS = (\[[\s\S]*?\]);/)[1]);
    expect(chunks).toEqual(manifest.files.filter(file => file.path !== manifest.entry).map(file => './' + file.path));
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) expect(existsSync(join(repoRoot, chunk.slice(2)))).toBe(true);
    const index = readFileSync(join(repoRoot, 'index.html'), 'utf8');
    expect(index).toMatch(/<script type="module" src="app\.js\?v=/);
    expect(index).toMatch(/<link rel="modulepreload" href="app\.js\?v=/);
  });
});

describe('PWA manifest configuration', () => {
  it('uses clean relative paths for start_url, scope, id, and shortcuts for GitHub Pages installation', () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'manifest.json'), 'utf8'));

    expect(manifest.id).toBe('stroke-cds-app');
    expect(manifest.start_url).toBe('./#/encounter');
    expect(manifest.scope).toBe('./');
    for (const shortcut of manifest.shortcuts) {
      expect(shortcut.url).toMatch(/^\.\//);
    }
  });

  it('does not contain missing screenshot references', () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'manifest.json'), 'utf8'));
    expect(manifest.screenshots).toBeUndefined();
    expect(existsSync(join(repoRoot, 'screenshot1.png'))).toBe(false);
  });
});
