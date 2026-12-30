# PWA, installation and updates

The public site is synthetic only. Do not enter PHI or real encounter data. Scripts, styles and fonts are bundled locally under `/stroke/`; there is no required CDN or external API.

## Installation

Use **More → Install app**. Chromium browsers use an available native prompt; iOS Safari shows Share → Add to Home Screen instructions. Other browsers show their own menu instructions. Manifest shortcuts open Calculators, NIHSS, Trials and Evidence. Existing Capacitor wrappers are preserved; see `pwa-native-distribution.md`. No native release has been made.

## Atomic updates

`build-browser.mjs` emits the complete module manifest with hashes, synchronizes the worker module list and writes a SHA-256 table (`PRECACHE_SHA256`) of every precached file: the shell, entry, stylesheet, manifest, offline page, reference data, icons, fonts and every module, each as finally written by the build (`./` is `index.html`). Installation stages that set in a temporary app-owned cache. Files that the installed release already holds with the same SHA-256 are copied. The others are requested with `no-cache`, so the server confirms the copy in the browser's HTTP cache or sends the file; a file that fails or has other bytes is fetched once more past that cache. Installation then rejects a module graph that names an unlisted module, an invalid reference envelope or any file whose SHA-256 differs from the table, and only then copies the set into the release cache. A partly propagated Pages deploy (for example the new worker with the previous release's `app.js` or `tailwind.css` under the same names), an interrupted download or a corrupt file therefore fails the install: the current version keeps running and a later update check retries. The table can only detect bytes that differ from this build; it is not a signature and does not protect against a compromised origin. `scripts/check-committed-bundle.mjs` and `tests/committed-bundle-coherence.test.js` check that the committed table matches the committed files. Worker activation waits for an explicit user action; no automatic active-encounter reload occurs.

**Reload to update** activates the waiting worker and reloads, which clears the entries. **Later** leaves the page as it is. A page whose download fails says so in its own place; the other pages stay usable. Its Reload button first warns that calculator and screener entries will be cleared.

No entry is stored. Calculator, screener and FTE entries are held in memory and a reload clears them. Versions through 7.27.0 could keep an encounter in the browser; the first start of 8.0.0 or later deletes it (`src/retired-storage.js`).

Activation removes obsolete app-owned version caches and retired teaching assets. It does not remove unrelated origin caches/storage. Once per browser, the shell clears only known obsolete app-owned clinical storage keys, without reading or migrating their values. The theme choice stays. An already-open old page or permanently offline device cannot be forced remotely to update.

## Offline limits

After a complete online installation, Calculators, Trials, Evidence and FTE work offline, in the tab that installed them too. External references require internet. An uncached first visit needs network.

The browser leaves a tab without a worker on a first visit and after a hard reload. Such a tab loads the pages it has not opened yet from the network, so it would lose them offline and as soon as the next release renames their files, although its own release is saved on the device. Its page therefore asks the active worker to control it and names its release (`ADOPT_TAB`). The worker agrees only for its own release, and only when every other open Stroke tab is already controlled or has named that release too. First it compares every saved file with its checksum and downloads a missing or damaged one again, so a hard reload also repairs a damaged copy; if the server no longer has that file, the tab stays with the network. Nothing reloads and no entry is lost. A page of an older release is never taken over: it is told that an update is ready. `scripts/qa-smoke.mjs` and `scripts/qa-upgrade.mjs` check a first visit, a hard reload and a release deployed between a page and its worker.

iOS launch screens (`assets/splash/`) are not part of the installation, because only an iOS home-screen launch shows one: the worker stores each in the current release's cache on its first request, so an offline launch before then, including the first after an update, may show no launch image. Whether iOS requests that image through the worker is unverified on a device.

Run `node scripts/qa-upgrade.mjs --baseline-dir output/baseline` for baseline upgrade, defer/accept, interrupted install, chunk failure, a mixed deploy with a stale entry, a second open window, recovery and retired-cache cleanup. The folder holds the archived 6.30.7 build; the [README](../README.md#development-and-verification) has the commands that extract it. `npm test` runs the published-artifact synthetic workflow, offline reload and viewports/themes. Both offline reloads drop every connection at the local server as well as setting the browser context offline, because in Chromium `setOffline` alone does not keep the worker's own fetches off the network after a reload; qa-smoke then requires a non-precached probe (`llms.txt?offline-probe`) to get the worker's 503 offline response. These are simulated browser checks, not physical iPhone/Android validation. Use manual physical testing before claiming native device behavior.

Changes to cached assets require a new coherent app/cache version and complete build. Private builds must write outside the published tree. Deploy through the ordinary protected process.
