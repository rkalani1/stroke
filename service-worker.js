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

const APP_VERSION = '7.27.0';
const CACHE_PREFIX = 'stroke-cache-v';
const CACHE_NAME  = 'stroke-cache-v7-27-0-utility-review-20261001';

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
  "./chunks/chunk-ANJOMKQV.js",
  "./chunks/chunk-DSZF236I.js",
  "./chunks/chunk-GLO5M74X.js",
  "./chunks/chunk-GOL3RIXQ.js",
  "./chunks/chunk-HFEF5OWY.js",
  "./chunks/chunk-HUKNBMCL.js",
  "./chunks/chunk-HVFWQ7HV.js",
  "./chunks/chunk-I765DGPW.js",
  "./chunks/chunk-KY3EY5VL.js",
  "./chunks/chunk-LRPWQXTL.js",
  "./chunks/chunk-NFZSVR5T.js",
  "./chunks/chunk-NNIF7KQW.js",
  "./chunks/chunk-RKLVLI4L.js",
  "./chunks/chunk-S4IS4OZD.js",
  "./chunks/chunk-SESWMSPC.js",
  "./chunks/chunk-WK2HY2CT.js",
  "./chunks/chunk-WZJ2S52D.js",
  "./chunks/chunk-XBPGMMPT.js",
  "./chunks/chunk-YG3B5YOS.js",
  "./chunks/chunk-YYOEY2GS.js",
  "./chunks/InstallAppButton-TY2GNAJC.js",
  "./chunks/ProtectedProtocols-EMGNAY6K.js",
  "./chunks/QuickReference-S7IHKM37.js",
  "./chunks/QuickSearch-IE25FDUS.js",
  "./chunks/Reference-VNZG5MOX.js",
  "./chunks/screener-eval-KLRWP24J.js",
  "./chunks/screener-prefill-MZ3PDPO5.js",
  "./chunks/Tools-P6QBTUFB.js",
  "./chunks/Trials-ZG5TW6ZM.js"
];
// END GENERATED APP CHUNKS

// SHA-256 of every precached file of this release ('./' is index.html), written by
// scripts/build-browser.mjs after the final shell write. Same-name files (index.html, app.js,
// tailwind.css, data) carry no hash in their URL, so a partly propagated Pages deploy can
// pair this worker with a previous release's bytes; install refuses anything else.
// BEGIN GENERATED PRECACHE SHA256
const PRECACHE_SHA256 = {
  "./": "7add2bb1abab2dd0a6fe63b7204f0a1f6527296293ba44ec267028de5a277f89",
  "./index.html": "7add2bb1abab2dd0a6fe63b7204f0a1f6527296293ba44ec267028de5a277f89",
  "./manifest.json": "de988e2e32ae65173d8ec0bf647c17ec3d74a01decdb69c50330bdbc56aa2268",
  "./icon-192.png": "9cd667cf2a5e3c84b0e656417a59b4aac9f0453fea57c8a893e72de2b536553a",
  "./icon-512.png": "4fb24ddf6e0f1fc890c58da553079281d381d725100cfe997f5b5526f5b3c9b6",
  "./app.js": "555a2011848c2862b31da1a9d3fd91ac673525ae46bf5b319b709c632d7bcdf9",
  "./tailwind.css": "7dd83442ef6f59935dcc9ecfb935a1f515e0e0fb34a20fe14d619f05870d2227",
  "./offline.html": "c6a3ece39d8c64a90a201888f255628a974b917c727eced3eefb6c3aa16a8921",
  "./data/clinical-reference.json": "1646de92358115d237df1da6a7bf51ce16423cfab882420fe5983650c8d5c1f2",
  "./assets/fonts/bricolage-700.woff2": "251998bb1e7eb46e1292f9120b948e8d805eb8a135044af005ec9762f4f25402",
  "./assets/fonts/ibmplexmono-400.woff2": "f2a033ab563914090b225cfeb959c8e1efa3b8e7d8816af693dcd6cd6fcc33b0",
  "./assets/fonts/ibmplexmono-600.woff2": "f874cf3f1f67e1f9b6235e1d3636a7d39d4528a0fc0350b7b3f12ca0ff1e66b9",
  "./assets/fonts/publicsans-italic-400.woff2": "5f32202544faee8b659ccdcaaab66fc8ff09c2287f80e2525186349816eeaeee",
  "./assets/fonts/publicsans-normal-400.woff2": "7f675ad95c8e0eb703acd681d2f8756be55f5200f10935225e9f4f98256db81b",
  "./assets/fonts/publicsans-normal-500.woff2": "b500e65f2675df55fb16abcfaefd7adec9a0177450f84169e0ccbc1274dbdf57",
  "./assets/fonts/publicsans-normal-600.woff2": "57ac2f7a43d0e1cac264dd3d9e30d362ace25e50334ac2e5d6a1d201c7fd2ce9",
  "./assets/fonts/publicsans-normal-700.woff2": "eb8f5195713cdfcba9fa1542feed414067f3986eb28c0ab4a3f752c29d9e2094",
  "./chunks/chunk-ANJOMKQV.js": "45697d13bf6f8e91d15b45c673c08060a70736793eaf5b959222fd7e09910383",
  "./chunks/chunk-DSZF236I.js": "cd054ee9fa3cc85678e61a8039c6b4f50c4d90a68080cab4720f4d671ad00a1f",
  "./chunks/chunk-GLO5M74X.js": "a282e205de64c2bab1603a5e8c504a020819d38bc0286f73ef15317ca6e165c0",
  "./chunks/chunk-GOL3RIXQ.js": "84b2e9788e8f88ce219863b910807a316ada8e1036259e8123a52e45751e52c9",
  "./chunks/chunk-HFEF5OWY.js": "88a3a53f09b4c48a46bcc28141908b68eba28e61c2d212ea163cdb9f16b9460e",
  "./chunks/chunk-HUKNBMCL.js": "bc3a01ee437816cd73d0029db69d903e619bca5486b6249b757415fba138fe08",
  "./chunks/chunk-HVFWQ7HV.js": "521c4f740fde9fc326ba2b2c9c24e79ddc457a33795cbf0404cd8b014900316f",
  "./chunks/chunk-I765DGPW.js": "738f0ab0b9c0121d5566e67be9f7814789abc3ec6e99380db85935f26ddccf58",
  "./chunks/chunk-KY3EY5VL.js": "8f389576d6c862be533c7311b5e38739ebfcb9089b65e377f5acef9d9e0e4a05",
  "./chunks/chunk-LRPWQXTL.js": "13c45955018230c2d5fc0a9e3708bc471625f3788021b0d9c6308504e724be3a",
  "./chunks/chunk-NFZSVR5T.js": "5331328521bbb3d976bb91ce7aa117274d1c9b0c3356b043ef6ae8df39d2418e",
  "./chunks/chunk-NNIF7KQW.js": "b38eb5b2e26b8e64ecdea69fe27debaad12bdca11a94192803a812802e5e6242",
  "./chunks/chunk-RKLVLI4L.js": "a31bbb72e3493eb994cbdb94288f07f5d5c3c056feb0fde1370c157dd6ad0eeb",
  "./chunks/chunk-S4IS4OZD.js": "d4214cbdbc8e29897bd01408a7c530e50a4895b8d938fe42530826ba4808c5f5",
  "./chunks/chunk-SESWMSPC.js": "38941da106790fca2bb916561854b62a582fcbf30ac67117f660ce56b67f3e0d",
  "./chunks/chunk-WK2HY2CT.js": "ab670b8a29bc085b3507c085cb3c5c5d5ec451fafc2c2b643145406595c94cb7",
  "./chunks/chunk-WZJ2S52D.js": "2ae90178668bfb4e957b6e7d9e18b3b6b98dc73ee8f32424689bcf83f24bd328",
  "./chunks/chunk-XBPGMMPT.js": "1ad61a319c194f9b7a97d8f9ead8a94f65c7e6c568787eb6b49a1b6d27c4df01",
  "./chunks/chunk-YG3B5YOS.js": "83acf61badc026b2197d5069c98e3a03cb3f053ec4fd91d550865830d0263567",
  "./chunks/chunk-YYOEY2GS.js": "0e3c6b16402e523ce7103ee1845833c9a0bd8959989904bcab0dbc916fe0f0c6",
  "./chunks/InstallAppButton-TY2GNAJC.js": "f5108fee7241e909ac4e57bff69013233b5af350e15dc928e9b0730c691fa493",
  "./chunks/ProtectedProtocols-EMGNAY6K.js": "6b212fafceecc2033dbce2e22b98924a2fd7c8f8f713a983e5aee090863be206",
  "./chunks/QuickReference-S7IHKM37.js": "703b03c795c13f66330a2967afabfa31f3554022b698b91f105838704cdbf713",
  "./chunks/QuickSearch-IE25FDUS.js": "63feee422ca4845dd6ddb12e54fc9af5def6cd536993dde8b699e81007b63d24",
  "./chunks/Reference-VNZG5MOX.js": "d20d100df0cca2a02b31eaf7cd3025073e955ba933cfd6a04019b794664f6129",
  "./chunks/screener-eval-KLRWP24J.js": "859bbe8f923630911e36bb6630aa9cbccd3347949f98e0dc0e8353e82dfd8b47",
  "./chunks/screener-prefill-MZ3PDPO5.js": "19f9c64f97a9f05a952aee5d45cffdd44bcf47772dcccca03936c0513f23c52b",
  "./chunks/Tools-P6QBTUFB.js": "1b68d449ff84a1ed52641dfe4c4cf5d673e72095f3c0c5637285616f38b48ab1",
  "./chunks/Trials-ZG5TW6ZM.js": "3919ffab90bd795fca580d3b0743b30d710184af2479346a9103f6b09c8b8d1e"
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
