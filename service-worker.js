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

const APP_VERSION = '7.22.1';
const CACHE_PREFIX = 'stroke-cache-v';
const CACHE_NAME  = 'stroke-cache-v7-22-1-utility-review-20261001';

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
  "./chunks/chunk-35TJM3QW.js",
  "./chunks/chunk-5SQ6GY73.js",
  "./chunks/chunk-DSZF236I.js",
  "./chunks/chunk-G7VM6WG4.js",
  "./chunks/chunk-HFEF5OWY.js",
  "./chunks/chunk-HUKNBMCL.js",
  "./chunks/chunk-HVFWQ7HV.js",
  "./chunks/chunk-I765DGPW.js",
  "./chunks/chunk-MVRHG3PI.js",
  "./chunks/chunk-NFZSVR5T.js",
  "./chunks/chunk-ODPYOOC5.js",
  "./chunks/chunk-PTBP74T2.js",
  "./chunks/chunk-RKLVLI4L.js",
  "./chunks/chunk-S362OA2P.js",
  "./chunks/chunk-WBGSEZTN.js",
  "./chunks/chunk-WK2HY2CT.js",
  "./chunks/chunk-WZJ2S52D.js",
  "./chunks/chunk-XNMRMIOZ.js",
  "./chunks/chunk-YG3B5YOS.js",
  "./chunks/InstallAppButton-4ENA5QSI.js",
  "./chunks/ProtectedProtocols-EMGNAY6K.js",
  "./chunks/QuickReference-S7IHKM37.js",
  "./chunks/QuickSearch-SM2AILWH.js",
  "./chunks/Reference-DK47NQWB.js",
  "./chunks/screener-eval-W6OESMMN.js",
  "./chunks/screener-prefill-J4ASKLFD.js",
  "./chunks/Tools-2XB7HCFN.js",
  "./chunks/Trials-7DPSXCDK.js"
];
// END GENERATED APP CHUNKS

// SHA-256 of every precached file of this release ('./' is index.html), written by
// scripts/build-browser.mjs after the final shell write. Same-name files (index.html, app.js,
// tailwind.css, data) carry no hash in their URL, so a partly propagated Pages deploy can
// pair this worker with a previous release's bytes; install refuses anything else.
// BEGIN GENERATED PRECACHE SHA256
const PRECACHE_SHA256 = {
  "./": "9fa5bd94a000cf71b38e3d4fe0767b785797f913b550f065457105c198337819",
  "./index.html": "9fa5bd94a000cf71b38e3d4fe0767b785797f913b550f065457105c198337819",
  "./manifest.json": "de988e2e32ae65173d8ec0bf647c17ec3d74a01decdb69c50330bdbc56aa2268",
  "./icon-192.png": "9cd667cf2a5e3c84b0e656417a59b4aac9f0453fea57c8a893e72de2b536553a",
  "./icon-512.png": "4fb24ddf6e0f1fc890c58da553079281d381d725100cfe997f5b5526f5b3c9b6",
  "./app.js": "c127c07854bd063ac2f2edf239fee92bb21ef34233b805aef364708d1ff2db0e",
  "./tailwind.css": "6785c3b0ee96355c07cba109426bf1e85807a6bfba3f0c2eadce26fa892bac33",
  "./offline.html": "c6a3ece39d8c64a90a201888f255628a974b917c727eced3eefb6c3aa16a8921",
  "./data/clinical-reference.json": "8715cc90c96cf7ca3ed767dc935b42b599fa72b90a3880cb7f6c1f4b5b32c56d",
  "./assets/fonts/bricolage-700.woff2": "251998bb1e7eb46e1292f9120b948e8d805eb8a135044af005ec9762f4f25402",
  "./assets/fonts/ibmplexmono-400.woff2": "f2a033ab563914090b225cfeb959c8e1efa3b8e7d8816af693dcd6cd6fcc33b0",
  "./assets/fonts/ibmplexmono-600.woff2": "f874cf3f1f67e1f9b6235e1d3636a7d39d4528a0fc0350b7b3f12ca0ff1e66b9",
  "./assets/fonts/publicsans-italic-400.woff2": "5f32202544faee8b659ccdcaaab66fc8ff09c2287f80e2525186349816eeaeee",
  "./assets/fonts/publicsans-normal-400.woff2": "7f675ad95c8e0eb703acd681d2f8756be55f5200f10935225e9f4f98256db81b",
  "./assets/fonts/publicsans-normal-500.woff2": "b500e65f2675df55fb16abcfaefd7adec9a0177450f84169e0ccbc1274dbdf57",
  "./assets/fonts/publicsans-normal-600.woff2": "57ac2f7a43d0e1cac264dd3d9e30d362ace25e50334ac2e5d6a1d201c7fd2ce9",
  "./assets/fonts/publicsans-normal-700.woff2": "eb8f5195713cdfcba9fa1542feed414067f3986eb28c0ab4a3f752c29d9e2094",
  "./chunks/chunk-35TJM3QW.js": "3d0249dc5c1f7b2ede4e546f7ddd3ffdd2c9dce5f433b10fde41a152293c19a5",
  "./chunks/chunk-5SQ6GY73.js": "fe339066bd428deabf5364a94bc3f28328288c66a00f0fc25dc872696366639a",
  "./chunks/chunk-DSZF236I.js": "cd054ee9fa3cc85678e61a8039c6b4f50c4d90a68080cab4720f4d671ad00a1f",
  "./chunks/chunk-G7VM6WG4.js": "b980c50155a268dedb678626dff2f5c1f437717f510ba228e1c3e4f9d92843ac",
  "./chunks/chunk-HFEF5OWY.js": "88a3a53f09b4c48a46bcc28141908b68eba28e61c2d212ea163cdb9f16b9460e",
  "./chunks/chunk-HUKNBMCL.js": "bc3a01ee437816cd73d0029db69d903e619bca5486b6249b757415fba138fe08",
  "./chunks/chunk-HVFWQ7HV.js": "521c4f740fde9fc326ba2b2c9c24e79ddc457a33795cbf0404cd8b014900316f",
  "./chunks/chunk-I765DGPW.js": "738f0ab0b9c0121d5566e67be9f7814789abc3ec6e99380db85935f26ddccf58",
  "./chunks/chunk-MVRHG3PI.js": "99ccaaeafc5027e00688d8849ac40cfdc376fcbd6f46bd1e364002253582b149",
  "./chunks/chunk-NFZSVR5T.js": "5331328521bbb3d976bb91ce7aa117274d1c9b0c3356b043ef6ae8df39d2418e",
  "./chunks/chunk-ODPYOOC5.js": "c6e31d33e401c3e52ebb7c4a2f03e26e1a453fa31a96f5f245f32c02387a5aba",
  "./chunks/chunk-PTBP74T2.js": "8a10caca47dec5fe5141d45d57bfb9a2adeec404d24362b22098f0660c874059",
  "./chunks/chunk-RKLVLI4L.js": "a31bbb72e3493eb994cbdb94288f07f5d5c3c056feb0fde1370c157dd6ad0eeb",
  "./chunks/chunk-S362OA2P.js": "aa0070ced24c8f952a0826a8dd59e0d62a6a3b34ad7d66011c48af819c124cdd",
  "./chunks/chunk-WBGSEZTN.js": "68a737fd0b82938017dd9e64b5972aeffbebad169cf197ca994f4719c577c2d6",
  "./chunks/chunk-WK2HY2CT.js": "ab670b8a29bc085b3507c085cb3c5c5d5ec451fafc2c2b643145406595c94cb7",
  "./chunks/chunk-WZJ2S52D.js": "2ae90178668bfb4e957b6e7d9e18b3b6b98dc73ee8f32424689bcf83f24bd328",
  "./chunks/chunk-XNMRMIOZ.js": "0d79f895d1d446c7e05dd1649835a074acfd2e22ac15b7f19306123b03f4a81b",
  "./chunks/chunk-YG3B5YOS.js": "83acf61badc026b2197d5069c98e3a03cb3f053ec4fd91d550865830d0263567",
  "./chunks/InstallAppButton-4ENA5QSI.js": "45d802c94f997e5f4f05ccde3861a80a7f9c8c739fbf0a36f75cd6c89a68e70c",
  "./chunks/ProtectedProtocols-EMGNAY6K.js": "6b212fafceecc2033dbce2e22b98924a2fd7c8f8f713a983e5aee090863be206",
  "./chunks/QuickReference-S7IHKM37.js": "703b03c795c13f66330a2967afabfa31f3554022b698b91f105838704cdbf713",
  "./chunks/QuickSearch-SM2AILWH.js": "6d4ee1809aabefd9708037968539c990648235c398320f851599ae8e819c6ee8",
  "./chunks/Reference-DK47NQWB.js": "64280a877b237d926b160ccb7650b3a09f447c757103c9c577f5d15c2c64a91b",
  "./chunks/screener-eval-W6OESMMN.js": "3f1f58333dcbe107a7a921ee2cf40891146206dc559ea42d159c0103860bd672",
  "./chunks/screener-prefill-J4ASKLFD.js": "10ffbe201e4bcb03475df5b7fff1796a5203ceb04c0b16f20d7306ea909d1217",
  "./chunks/Tools-2XB7HCFN.js": "07ad9c5307bbf07c676a46283229ad2ad7aa17251b706123584bffd4f2a5a86b",
  "./chunks/Trials-7DPSXCDK.js": "1db3bb699d8af58f69f84177743ebf6c448ac36bdf6285efdb1faeb3081f0336"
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
