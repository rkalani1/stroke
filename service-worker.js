/* Service-worker updates are opt-in.
   Installation stages the new shell and modules, checks each file against the
   release's generated SHA-256 table and only then fills the release cache,
   leaving the worker waiting. A user
   must choose Reload to update before it may activate. If another in-scope
   window is open, activation is deferred until that window closes; legacy
   clients otherwise reload on controllerchange and can lose an active form.
   A tab without a worker (first visit, hard reload) is taken over only when
   its page asks for it and belongs to this release.
   Old app caches are retired only on activation. Fetch policy is independent.
*/

const APP_VERSION = '7.18.2';
const CACHE_PREFIX = 'stroke-cache-v';
const CACHE_NAME  = 'stroke-cache-v7-18-2-utility-review-20261001';

// Retired teaching figures and documents must not be served from a stale browser cache or
// a bookmarked URL after this worker takes control. Every retired file sits under one of
// these scope-relative prefixes (or under assets/, outside the retained fonts/ and splash/),
// so both the local root and the GitHub Pages /stroke/ deployment are covered.
const RETIRED_PREFIXES = ['documents/', 'content/', 'src/', 'output/'];
const isRetiredPath = url => {
  const base = new URL(self.registration.scope);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return false;
  let relative; try { relative = decodeURIComponent(url.pathname.slice(base.pathname.length)); } catch { return false; }
  return (relative.startsWith('assets/') && !relative.startsWith('assets/fonts/') && !relative.startsWith('assets/splash/')) || RETIRED_PREFIXES.some(prefix => relative.startsWith(prefix));
};

const CORE_ASSETS = [
  // Install-time complete retained shell/module graph. Agent-only data is
  // not requested by the core. Teaching assets are explicitly retired.
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './app.js',
  './tailwind.css',
  './offline.html',
  './data/clinical-reference.json',
  // Exactly the @font-face set in src/design/tokens.css (a test keeps them equal).
  './assets/fonts/bricolage-700.woff2',
  './assets/fonts/ibmplexmono-400.woff2',
  './assets/fonts/ibmplexmono-600.woff2',
  './assets/fonts/publicsans-italic-400.woff2',
  './assets/fonts/publicsans-normal-400.woff2',
  './assets/fonts/publicsans-normal-500.woff2',
  './assets/fonts/publicsans-normal-600.woff2',
  './assets/fonts/publicsans-normal-700.woff2'
  // Not the 12 iOS launch screens in assets/splash/ (368 KB): only an iOS home-screen
  // launch shows one, at most one per device. The same-origin cache-first fetch below
  // keeps each in this release's cache from its first request.
];

// The build writes content-addressed modules here. Installation must cache
// ALL of them before the worker is installed/offline-ready. Downloading does
// not execute deferred protocols, trials, calculators or reference modules.
// BEGIN GENERATED APP CHUNKS
const APP_CHUNKS = [
  "./chunks/chunk-32ZEAVOF.js",
  "./chunks/chunk-3RAA3UFA.js",
  "./chunks/chunk-63GY6ROS.js",
  "./chunks/chunk-7IPCD5FU.js",
  "./chunks/chunk-CCC5QWPU.js",
  "./chunks/chunk-DXV6LRZM.js",
  "./chunks/chunk-FT3JPWDE.js",
  "./chunks/chunk-GRWQAOXA.js",
  "./chunks/chunk-HOFJI2PN.js",
  "./chunks/chunk-IT4TLS54.js",
  "./chunks/chunk-JGMQKLI7.js",
  "./chunks/chunk-MH3DYZ72.js",
  "./chunks/chunk-PMHIL2NQ.js",
  "./chunks/chunk-QPJ3MHXX.js",
  "./chunks/chunk-RKNMGIFI.js",
  "./chunks/chunk-X2NSODMI.js",
  "./chunks/chunk-Y7M33XIX.js",
  "./chunks/chunk-ZRCCYL2N.js",
  "./chunks/InstallAppButton-LPFNMJAO.js",
  "./chunks/ProtectedProtocols-WOML43DH.js",
  "./chunks/QuickReference-ZXTEXFT6.js",
  "./chunks/QuickSearch-UFK6EQND.js",
  "./chunks/Reference-4PRROR76.js",
  "./chunks/screener-eval-VNMOGDLQ.js",
  "./chunks/screener-prefill-AGPXWFBN.js",
  "./chunks/Tools-OHGU66HR.js",
  "./chunks/Trials-MQLML6FQ.js"
];
// END GENERATED APP CHUNKS

// SHA-256 of every precached file of this release ('./' is index.html), written by
// scripts/build-browser.mjs after the final shell write. Same-name files (index.html, app.js,
// tailwind.css, data) carry no hash in their URL, so a partly propagated Pages deploy can
// pair this worker with a previous release's bytes; install refuses anything else.
// BEGIN GENERATED PRECACHE SHA256
const PRECACHE_SHA256 = {
  "./": "7e2779db9343b8e28d2b9e171f7d99781120511a477d03bc76b2aa21a453b691",
  "./index.html": "7e2779db9343b8e28d2b9e171f7d99781120511a477d03bc76b2aa21a453b691",
  "./manifest.json": "de988e2e32ae65173d8ec0bf647c17ec3d74a01decdb69c50330bdbc56aa2268",
  "./icon-192.png": "9cd667cf2a5e3c84b0e656417a59b4aac9f0453fea57c8a893e72de2b536553a",
  "./icon-512.png": "4fb24ddf6e0f1fc890c58da553079281d381d725100cfe997f5b5526f5b3c9b6",
  "./app.js": "e219071218c18fe525c06acfb3c93d3e4bae711dd32cc50adde6d631649b5349",
  "./tailwind.css": "db86c265b08a30eb9bdcbaf3c29fbe6a83373fa3a7f4ff581816039b17cb05a6",
  "./offline.html": "c6a3ece39d8c64a90a201888f255628a974b917c727eced3eefb6c3aa16a8921",
  "./data/clinical-reference.json": "4f0308b2ad8fbb04c3a296f965d08e02f8cded97a5ee390baf523219438ec514",
  "./assets/fonts/bricolage-700.woff2": "251998bb1e7eb46e1292f9120b948e8d805eb8a135044af005ec9762f4f25402",
  "./assets/fonts/ibmplexmono-400.woff2": "f2a033ab563914090b225cfeb959c8e1efa3b8e7d8816af693dcd6cd6fcc33b0",
  "./assets/fonts/ibmplexmono-600.woff2": "f874cf3f1f67e1f9b6235e1d3636a7d39d4528a0fc0350b7b3f12ca0ff1e66b9",
  "./assets/fonts/publicsans-italic-400.woff2": "5f32202544faee8b659ccdcaaab66fc8ff09c2287f80e2525186349816eeaeee",
  "./assets/fonts/publicsans-normal-400.woff2": "7f675ad95c8e0eb703acd681d2f8756be55f5200f10935225e9f4f98256db81b",
  "./assets/fonts/publicsans-normal-500.woff2": "b500e65f2675df55fb16abcfaefd7adec9a0177450f84169e0ccbc1274dbdf57",
  "./assets/fonts/publicsans-normal-600.woff2": "57ac2f7a43d0e1cac264dd3d9e30d362ace25e50334ac2e5d6a1d201c7fd2ce9",
  "./assets/fonts/publicsans-normal-700.woff2": "eb8f5195713cdfcba9fa1542feed414067f3986eb28c0ab4a3f752c29d9e2094",
  "./chunks/chunk-32ZEAVOF.js": "022bfabcbf5844174037a34b7ca6afff43efe37d5e90d5da86102cbdc63b9001",
  "./chunks/chunk-3RAA3UFA.js": "d66795d1b9c249c7254cea39f89f13f252ba37d050a1366c7fa5d6edcb4a8f4d",
  "./chunks/chunk-63GY6ROS.js": "4eba26d01539865bedb8c89c24a12a489170b076b5a62ae525ff64eda271ade9",
  "./chunks/chunk-7IPCD5FU.js": "296b4206b2be25991341687d05dc7e496a48e8fce7d0d4ddf01616ec310b49f8",
  "./chunks/chunk-CCC5QWPU.js": "6f78f53c8acbaf4dc62713d445c3b48ba61407d115596e6507a4252151ebde42",
  "./chunks/chunk-DXV6LRZM.js": "e53b76097ab7b6ad561bdc6a921075c340a55a623f41f405af1698cc971118aa",
  "./chunks/chunk-FT3JPWDE.js": "bb46e8ebf53427991b6edd5e5e4822a06dc30f976e4905c95eced1984e9d717a",
  "./chunks/chunk-GRWQAOXA.js": "e8de76deb4aa528b85392fc808ee488e7a0aa7e0bb628074a93a5e9925974f8e",
  "./chunks/chunk-HOFJI2PN.js": "9530002bc008361147c1335f1710d2ae9c74305ebb2508b243fd0e685f55b206",
  "./chunks/chunk-IT4TLS54.js": "88630fc941c2d504169f28756882f83f42d47be20bcccc68c82d42499df82ca4",
  "./chunks/chunk-JGMQKLI7.js": "1895940ee3d51ae8cc7e183d9401e1666d361d4d2e202f3dd2231f8cef232dbc",
  "./chunks/chunk-MH3DYZ72.js": "a2e89cd0414f3abbd67167777e2ec8d4c21c8b5fd27a95fbd349c9f668149757",
  "./chunks/chunk-PMHIL2NQ.js": "2419066033ac8f2d31e604ee8843549c468152f75cfe967d5e5b48eefca6cada",
  "./chunks/chunk-QPJ3MHXX.js": "2be9a4161de905d1f345d92b6f290e30c55f980326a49b293bf8906590d2fc52",
  "./chunks/chunk-RKNMGIFI.js": "f3a521614dd2de2232e60e22b48dfa0dc2027464fa2ac80d8a7717c352bf71b3",
  "./chunks/chunk-X2NSODMI.js": "06c9cba29179c6d405cfb84f4806f8a75312d2b08d3becc45be2d64adbca0299",
  "./chunks/chunk-Y7M33XIX.js": "af5760ed19b2a69a8bdbe4bc25c7938d46a1904dfdb21a27409b0eb3a9c626e2",
  "./chunks/chunk-ZRCCYL2N.js": "1be910b781bb5d2f57b30858ef1b2055bb961f4ef60b508a841e75648d743da8",
  "./chunks/InstallAppButton-LPFNMJAO.js": "4a5a81cf293937e61450a5b5b00f6feadb26ae88a6f3d6a6b159878585c05f80",
  "./chunks/ProtectedProtocols-WOML43DH.js": "6a858c570cd59afdd4b65566aea1f5049b5d676ef5337f691d4f59f9f729536f",
  "./chunks/QuickReference-ZXTEXFT6.js": "788bf6733c494723f484d3255b550318224539e2c0a324249d984c5eb59814aa",
  "./chunks/QuickSearch-UFK6EQND.js": "8d30074f79b89010ac11a9774623e0dace582521afd8ce15d00005e4b604f847",
  "./chunks/Reference-4PRROR76.js": "37baa952e716cdc4666416a78afd983addfc0b8114a7f11ab266bf4286eec881",
  "./chunks/screener-eval-VNMOGDLQ.js": "5f8f2d58f31dfd30efaf4781c258ec773676c48a456c504197de4f971dbaa72f",
  "./chunks/screener-prefill-AGPXWFBN.js": "93451ec2d52a16c426aaa6cc1c3c0d7249e1f0a662b27079a30256f3d9550fac",
  "./chunks/Tools-OHGU66HR.js": "d5ee5005868f2a16c0a45513c508da64922ba29fe80d2ffc4f086d8b05dde0f1",
  "./chunks/Trials-MQLML6FQ.js": "84d1c20eb80499d62edabbb9454e430809647273882112bef0201e6864fa7387"
};
// END GENERATED PRECACHE SHA256

// BEGIN GENERATED REFERENCE VALIDATION
var ReferenceValidation=(()=>{var l=Object.defineProperty;var h=Object.getOwnPropertyDescriptor;var g=Object.getOwnPropertyNames;var u=Object.prototype.hasOwnProperty;var d=(t,n)=>{for(var a in n)l(t,a,{get:n[a],enumerable:!0})},y=(t,n,a,s)=>{if(n&&typeof n=="object"||typeof n=="function")for(let e of g(n))!u.call(t,e)&&e!==a&&l(t,e,{get:()=>n[e],enumerable:!(s=h(n,e))||s.enumerable});return t};var x=t=>y(l({},"__esModule",{value:!0}),t);var $={};d($,{validReferenceData:()=>m});var i=t=>typeof t=="string"&&t.trim().length>0,r=t=>Array.isArray(t)&&t.every(i),c=t=>i(t)&&/^[a-z0-9-]+$/.test(t),p=t=>typeof t=="string"&&/^https:\/\/[^\s]+$/.test(t),v=t=>t===void 0||Array.isArray(t)&&t.length>0&&t.every(n=>n&&["text","cor","loe","source","id"].every(a=>i(n[a])))&&new Set(t.map(n=>n.id)).size===t.length;function f(t){return Array.isArray(t)&&t.length>0&&new Set(t.map(n=>n?.id)).size===t.length&&t.every(n=>n&&c(n.id)&&["name","category","limits","sourceLabel","reviewScope"].every(a=>i(n[a]))&&p(n.sourceUrl)&&(!n.verificationUrl||p(n.verificationUrl))&&Array.isArray(n.fields)&&n.fields.every(a=>a&&i(a.key)&&i(a.label)&&["truth","select","number"].includes(a.type)&&(a.type!=="select"?a.options===void 0:Array.isArray(a.options)&&a.options.length>0&&a.options.every(s=>Array.isArray(s)&&s.length===2&&s.every(i))))&&(!n.shared||Array.isArray(n.shared)&&n.shared.every(a=>["age","sex","bp","mrs","gcs","weight","height","mtici","sahCause"].includes(a)))&&(!n.regions||Array.isArray(n.regions)&&n.regions.every(a=>a&&i(a.key)&&i(a.label)&&[1,2].includes(a.weight))))}function m(t,n){let a=t?.data;return t?._meta?.appVersion===n&&t?._meta?.schemaVersion==="2.0.0"&&f(a?.calculators)&&["topics","studies"].every(s=>Array.isArray(a?.[s])&&a[s].length>0&&new Set(a[s].map(e=>e?.id)).size===a[s].length&&a[s].every(e=>e&&c(e.id)&&i(e.title)&&r(e.keywords)&&r(e.settings)&&e.settings.length&&e.settings.every(o=>["on-call","hospital","clinic"].includes(o))&&Array.isArray(e.sources)&&e.sources.length&&e.sources.every(o=>o&&["title","type","checkedAt","access"].every(b=>i(o[b]))&&Number.isInteger(o.year)&&typeof o.url=="string"&&/^https:\/\/[^\s]+$/.test(o.url))&&(s==="topics"?i(e.category)&&["summary","caution"].every(o=>i(e[o]))&&r(e.consider)&&e.consider.length&&v(e.recommendations)&&Array.isArray(e.related)&&e.related.every(o=>i(o.label)&&/^#\/(?:encounter|tools|protocols|evidence|trials)(?:\/[a-z0-9-]+){0,2}$/.test(o.href)):["question","population","comparison","result","limits"].every(o=>i(e[o]))&&(e.headline===void 0||i(e.headline))&&(e.later===void 0||i(e.later))&&Number.isInteger(e.year)&&(e.relatedTopic===""||c(e.relatedTopic)))))&&a.studies.every(s=>!a.topics.some(e=>e.id===s.id))&&a.studies.every(s=>s.relatedTopic===""||a.topics.some(e=>e.id===s.relatedTopic))}return x($);})();
// END GENERATED REFERENCE VALIDATION
const validReferenceEnvelope = reference => ReferenceValidation.validReferenceData(reference, APP_VERSION);

async function purgeWithdrawnCacheEntries() {
  // A waiting worker does not control requests yet. Remove only retired files
  // from this app's caches so the previous worker cannot serve those entries.
  // Scope and origin checks preserve other deployments and foreign resources.
  const names = (await caches.keys()).filter(name => name.startsWith(CACHE_PREFIX));
  for (const name of names) {
    const cache = await caches.open(name);
    const requests = await cache.keys();
    await Promise.all(requests.map(request => {
      let url;
      try { url = new URL(request.url); } catch (_) { return; }
      if (url.origin === self.location.origin && isRetiredPath(url)) return cache.delete(request);
    }));
  }
}

// Install stages into this cache first; only a verified release is copied into CACHE_NAME, so
// a failed install never overwrites entries a running worker with the same name still serves.
// Leftovers share CACHE_PREFIX, so the next activation removes them.
const STAGING_CACHE = `${CACHE_NAME}-staging`;
const PRECACHE = [...CORE_ASSETS, ...APP_CHUNKS];
const assetUrl = asset => new URL(asset, self.registration.scope).href;
const sha256Hex = async response =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', await response.arrayBuffer()))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');

// The cache's copy of a file, if it can be read and holds exactly this release's bytes.
async function releaseCopy(cache, asset) {
  try {
    const response = await cache.match(assetUrl(asset));
    if (response && await sha256Hex(response.clone()) === PRECACHE_SHA256[asset]) return response;
  } catch (_) { /* Unreadable: the file is downloaded instead. */ }
  return undefined;
}

// Many files are the same in two releases. Copies those from the installed release and
// returns the files that must be downloaded.
async function copyUnchanged(staging) {
  const needed = new Set(PRECACHE);
  for (const name of await caches.keys()) {
    if (!name.startsWith(CACHE_PREFIX) || name === STAGING_CACHE) continue;
    const installed = await caches.open(name);
    for (const asset of needed) {
      const copy = await releaseCopy(installed, asset);
      if (!copy) continue;
      await staging.put(assetUrl(asset), copy);
      needed.delete(asset);
    }
  }
  return [...needed];
}

async function stageAndVerify(staging) {
  const download = (assets, cache) => assets.map(asset => staging.add(new Request(assetUrl(asset), { cache })));
  // A recently visited deployment can still be fresh in the HTTP cache, so the server must
  // confirm every file ("no-cache"). Files the page has just loaded are not sent again.
  await Promise.allSettled(download(await copyUnchanged(staging), 'no-cache'));
  // The server confirms an HTTP cache entry by its tag, not its bytes: a damaged one would fail
  // this and every later install. Fetch each file that failed or holds other bytes once more,
  // past that cache; if it fails again, so does the install.
  const wrong = [];
  for (const asset of PRECACHE) if (!await releaseCopy(staging, asset)) wrong.push(asset);
  await Promise.all(download(wrong, 'reload'));
  const staged = async asset => {
    const response = await staging.match(assetUrl(asset));
    if (!response) throw new Error(`Staged ${asset} is missing`);
    return response;
  };
  // A partly swapped Pages deploy can pair this worker's chunk list with a stale entry or
  // shell, which would then be served cache-first as a blank app. Refuse to stage a module
  // graph that names a module this worker does not cache; the current version stays.
  const listed = new Set(APP_CHUNKS.map(asset => asset.slice(asset.lastIndexOf('/') + 1)));
  for (const asset of ['./index.html', './app.js', ...APP_CHUNKS]) {
    const text = await (await staged(asset)).text();
    // A chunk's own name can hold a hyphen ("chunk-DD6VITXC.js", "use-sync-external-store-..."), so the
    // name part has to allow one: without it those chunks were never checked against the list.
    for (const [, name] of text.matchAll(/[/"]([A-Za-z][A-Za-z0-9_-]*-[A-Z0-9]{8}\.js)\b/g)) {
      if (!listed.has(name)) throw new Error(`Staged ${asset} references unlisted module ${name}`);
    }
  }
  const reference = await (await staged('./data/clinical-reference.json')).json().catch(() => undefined);
  if (!validReferenceEnvelope(reference)) {
    throw new Error('Reference cache version or content mismatch');
  }
  // The same file names can still hold another release's bytes (an entry or stylesheet
  // edited without renaming a chunk). Every staged file must be exactly this release's.
  for (const asset of PRECACHE) {
    const expected = PRECACHE_SHA256[asset];
    if (!expected) throw new Error(`No release checksum for ${asset}`);
    if (await sha256Hex(await staged(asset)) !== expected) throw new Error(`Staged ${asset} does not match release ${APP_VERSION}`);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await caches.delete(STAGING_CACHE);
    try {
      const staging = await caches.open(STAGING_CACHE);
      await stageAndVerify(staging);
      const cache = await caches.open(CACHE_NAME);
      for (const request of await staging.keys()) await cache.put(request, await staging.match(request));
    } finally {
      // On any failure the install rejects: the current version keeps running and the
      // next update check retries once the deploy has converged.
      await caches.delete(STAGING_CACHE);
    }
    // Only a fully staged upgrade withdraws old clinical downloads.
    await purgeWithdrawnCacheEntries();
  })());
  // Do not skip waiting here: activation replaces existing controllers even
  // without clients.claim(), and older clients reload on controllerchange.
});

// A waiting worker cannot claim clients until it has activated. These IDs
// remain in memory across that transition; an already active worker may also
// receive a retry and acknowledges only the window that requested it.
const reloadRequests = new Set();

async function claimAndRequestReload() {
  await self.clients.claim();
  const ids = [...reloadRequests];
  reloadRequests.clear();
  for (const id of ids) {
    const client = await self.clients.get(id);
    if (client) client.postMessage({ type: 'sw-claimed-reload', version: APP_VERSION });
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME && k.startsWith(CACHE_PREFIX)).map(k => caches.delete(k)));
    // First install (or automatic activation after all old tabs close) is
    // silent. Only a pending explicit request can claim/reload a window.
    if (reloadRequests.size) await claimAndRequestReload();
  })());
});

// Tabs of this release that asked to be controlled. In memory only, like reloadRequests: if the
// worker stops first, a tab that is still waiting stays as it was.
const adoptable = new Set();

// A hard reload is also how a person gets past a damaged saved file. So every file is checked before
// a tab is taken over, and one that is missing or holds other bytes is fetched again. False if the
// server no longer has this release's file: the tab then stays with the network.
async function savedCopyIsWhole() {
  const cache = await caches.open(CACHE_NAME);
  for (const asset of PRECACHE) {
    if (await releaseCopy(cache, asset)) continue;
    const response = await fetch(assetUrl(asset), { cache: 'reload' });
    if (await sha256Hex(response.clone()) !== PRECACHE_SHA256[asset]) return false;
    await cache.put(assetUrl(asset), response);
  }
  return true;
}

// The browser leaves a tab without a worker on a first visit and after a hard reload. Such a tab
// loads the screens it has not opened yet from the network, so it loses them offline and when the
// next deploy removes their files, although this release is saved here. Its page asks to be
// controlled and names its release. A page of an older release (a deploy between the page and this
// worker, or an update that no controlled tab held back) is only told that an update is ready.
async function adoptTab(client, version) {
  if (!client?.id || typeof version !== 'string') return;
  if (version !== APP_VERSION) {
    if (version.localeCompare(APP_VERSION, 'en', { numeric: true }) < 0) client.postMessage({ type: 'sw-update-ready', version: APP_VERSION });
    return;
  }
  adoptable.add(client.id);
  if (!await savedCopyIsWhole().catch(() => false)) return;
  const openTabs = async includeUncontrolled => (await self.clients.matchAll({ type: 'window', includeUncontrolled }))
    .filter(tab => tab.url.startsWith(self.registration.scope)).map(tab => tab.id);
  const controlled = await openTabs(false);
  // claim() takes every open tab, so it waits while another one may belong to another release.
  if ((await openTabs(true)).every(id => controlled.includes(id) || adoptable.has(id))) await self.clients.claim();
}

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'ADOPT_TAB') { event.waitUntil(adoptTab(event.source, event.data.version)); return; }
  if (event.data.type === 'CLAIM_AND_RELOAD' || event.data.type === 'SKIP_WAITING') {
    event.waitUntil((async () => {
      const requester = event.source;
      if (!requester || !requester.id) return;
      const windows = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
        .filter(client => client.url.startsWith(self.registration.scope));
      if (!windows.some(client => client.id === requester.id)) return;
      if (windows.some(client => client.id !== requester.id)) {
        requester.postMessage({
          type: 'sw-update-ready',
          // 6.29.2 reads only version, so retain usable migration guidance.
          version: `${APP_VERSION} (close other Stroke tabs, then choose Reload again)`,
          blocked: true,
          message: 'Close other Stroke tabs, then choose Reload to update again. This encounter has not been reloaded.'
        });
        return;
      }
      reloadRequests.add(requester.id);
      await self.skipWaiting();
      try {
        await claimAndRequestReload();
      } catch (error) {
        // skipWaiting resolves before activation. The activate handler above
        // finishes this request once claim() is legal; other failures surface.
        if (error.name !== 'InvalidStateError') throw error;
      }
    })());
  }
});

const isHtmlRequest = (request, url) => {
  // Opening a PDF or image in a new tab is also a navigation. Only app/HTML
  // routes may fall back to the app shell when the network is unavailable.
  if (/\.[^/]+$/.test(url.pathname) && !/\.html?$/i.test(url.pathname)) return false;
  if (request.mode === 'navigate') return true;
  return (request.headers.get('accept') || '').includes('text/html');
};

const isVersionedShell = url => {
  const root = new URL('./', self.registration.scope);
  if (url.origin !== root.origin) return false;
  if (url.pathname === root.pathname || url.pathname === new URL('index.html', root).pathname) return true;
  return ['app.js', 'tailwind.css', 'manifest.json', 'data/clinical-reference.json', ...APP_CHUNKS.map(asset => asset.replace(/^\.\//, ''))]
    .some(asset => url.pathname === new URL(asset, root).pathname);
};

const offlineUnavailable = () => new Response(
  'This resource is not available offline. Reconnect and open the current workspace.',
  { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
);

async function persistResponse(request, response) {
  if (!response.ok) return;
  try {
    const url = new URL(request.url);
    const root = new URL('./', self.registration.scope);
    const index = new URL('./index.html', self.registration.scope);
    // A missing reference cache may reach a partially deployed or newer server.
    // Leave invalid responses uncached so the UI can retry a corrected download.
    if (url.origin === root.origin && url.pathname === new URL('data/clinical-reference.json', root).pathname &&
        !validReferenceEnvelope(await response.clone().json())) return;
    const cache = await caches.open(CACHE_NAME);
    const keys = new Set([request.url]);
    // Root and index are two names for the same app document. Keep both fresh
    // after an online navigation; unrelated HTML must not replace the shell.
    if (url.origin === root.origin &&
        (url.pathname === root.pathname || url.pathname === index.pathname) &&
        (response.headers.get('content-type') || '').includes('text/html')) {
      keys.add(root.href);
      keys.add(index.href);
    }
    const writes = await Promise.allSettled([...keys].map(key => cache.put(key, response.clone())));
    if (writes.some(write => write.status === 'rejected')) throw new Error('Offline cache write failed');
  } catch (_) {
    // Quota/private-mode failures must not discard a good network response.
    console.warn?.('Stroke offline cache could not be updated.');
  }
}

async function matchCurrentCache(request, url, navigation = false) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const exact = await cache.match(request);
    if (exact) return exact;
    if (navigation) {
      // The shell loads its modules relative to the document URL, so served at a deeper
      // path it renders blank offline. Send in-scope sub-paths to the scope root instead.
      const scope = new URL(self.registration.scope);
      if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname) && url.pathname.slice(scope.pathname.length).includes('/')) return Response.redirect(scope.href, 302);
      for (const asset of ['./index.html', './', './offline.html']) {
        const cached = await cache.match(new URL(asset, self.registration.scope).href);
        if (cached) return cached;
      }
    } else if (url.search &&
        ['app.js', 'tailwind.css', 'manifest.json', 'data/clinical-reference.json'].some(asset =>
          url.href.split('?')[0] === new URL(asset, self.registration.scope).href)) {
      // Only these intentionally precached shell files have a canonical alias.
      // Do not select an arbitrary query variant or erase other files' query identity.
      const canonical = new URL(url);
      canonical.search = '';
      return await cache.match(canonical.href);
    }
  } catch (_) { /* No working current cache: return the bounded fallback. */ }
  return undefined;
}

async function networkFirst(request, url) {
  let response;
  try {
    response = await fetch(request, { cache: 'no-cache' });
  } catch (_) {
    return await matchCurrentCache(request, url,
      request.mode === 'navigate' && isHtmlRequest(request, url)) || offlineUnavailable();
  }
  // Await persistence within respondWith's lifetime, without allowing storage
  // failure to turn a successful network response into a stale fallback.
  await persistResponse(request, response);
  return response;
}

async function cacheFirst(request, url) {
  const cached = await matchCurrentCache(request, url,
    request.mode === 'navigate' && isHtmlRequest(request, url));
  if (cached) return cached;
  let response;
  try {
    response = await fetch(request, { cache: 'no-cache' });
  } catch (_) { return offlineUnavailable(); }
  await persistResponse(request, response);
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (url.origin === self.location.origin) {
    if (isRetiredPath(url)) {
      event.respondWith(Promise.resolve(new Response(
        'This teaching resource has been withdrawn. Open the current Encounter workspace.',
        { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }
      )));
      return;
    }
    // Keep a controlled document, entry and chunks on one installed release.
    // A waiting update must never replace the running module graph before the
    // user chooses Reload. Other HTML stays network-first.
    if (isVersionedShell(url)) {
      event.respondWith(cacheFirst(event.request, url));
      return;
    }
    if (isHtmlRequest(event.request, url)) {
      event.respondWith(networkFirst(event.request, url));
      return;
    }
    // Other same-origin files, such as the iOS launch screens (not precached): a successful
    // first response is stored in this release's cache for later offline use.
    event.respondWith(cacheFirst(event.request, url));
  }
  // Cross-origin requests are left to the browser: the app makes none of its own.
});
