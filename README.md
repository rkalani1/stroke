# Stroke

A small website for stroke clinicians. Its tabs are **Calculators**, **Map** (the separate telestroke map, in a new browser tab), **Trials** and **Evidence**. The **FTE calculator** is under **More**. It opens on Calculators, runs in the browser and works offline once it is installed.

**The public build is a synthetic demo. Do not enter PHI, identifiers, real encounter details or confidential information. It is not an approved clinical tool, medical advice, or an institutional system.**

## What is on the site

### Calculators

35 worksheets, each with its source and limits. A result appears once every required item has a valid answer. A partial score is never shown as a total.

- **Examination:** NIHSS (tap, or keys 0–4 and U; Delete clears an item) and GCS. Untestable items are counted and never scored.
- **Dosing and renal function:** tenecteplase and alteplase dose, creatinine clearance, and a DOAC label dose check for atrial fibrillation. The dose names the weight it was calculated for. Weight can be entered in kg or lb.
- **Hemorrhage:** ICH volume (ABC/2), ICH score, Boston criteria v2.0 and the Heidelberg bleeding classification.
- **Treatment screens:** DAWN, DEFUSE 3 and large-core trial criteria, an acute dual antiplatelet screen and the AHA/ASA 2026 thrombectomy recommendation map. A screen compares entries with published criteria. It does not decide treatment.
- **Other scales:** ABCD², Canadian TIA Score, CHA₂DS₂-VASc, CHA₂DS₂-VA, HAS-BLED, RoPE, PASCAL, PHASES, mRS, Hunt–Hess, WFNS, modified Fisher, mTICI, NASCET, ASPECTS, pc-ASPECTS, RACE, LAMS, FAST-ED, PHQ-2 and STOP-BANG.

Age, sex, weight and height are entered once and shared by every worksheet that asks for them. **New patient** clears everything. A caution appears two hours after the first entry. **Copy result** copies the result with its source and limits.

### Trials

24 study profiles in three views: Screener, Tables and Database. The screener checks 11 of them against the facts entered; the other 13 are for reference only. An unknown fact stays unknown. A screen does not establish eligibility, enrollment or local activation. Where the study team has reported a local status, it is shown with its date and the word "locally". A weekly GitHub Action compares every profile with ClinicalTrials.gov and opens an issue when a record changes.

### Evidence

97 topics in nine sections and 111 study summaries. Topics can be filtered by section and by care setting (on call, hospital, clinic). Each topic opens with its bottom line. Many have an "At a glance" table and graded guideline recommendations, 187 in all. The recommendations are close renderings, not quotations. The 2026 AHA/ASA ICH items are paraphrased from AHA slide sets. Check the source before quoting. Every topic shows its sources and the date they were last checked.

### FTE

A planner that adds up faculty effort for one year from example departmental weights. It is not a clinical tool and not official staffing guidance.

### On every page

- **Search** (`Ctrl/⌘ K`) covers calculators, evidence, studies and trials. It understands common abbreviations and brand names.
- **Privacy.** Entries are held in memory only. A reload clears them. Nothing is stored or sent. The browser keeps the offline files and the theme choice. The links to the Map (telestroke sites) and OpenEvidence carry no entries.
- **OpenEvidence** has its own button in the top bar and opens in a new browser tab.
- **More** holds the FTE calculator, the theme, the install option, the version and the offline status.

The Encounter and Protocols tabs were removed on 2026-12-30 (8.0.0). An old link to an Encounter calculator opens the same calculator here, and the old Encounter address opens Calculators. Links to an Encounter section or a protocol open a page that says it was retired.

## Maintained evidence and interfaces

Evidence is maintained in `src/reference/*-topics.json`, `expanded-*.json` and `studies.json`. `coverage.json` maps every guideline document to the topics that use it. `study-sources.json` holds the citations of the original study records and those added since. `scripts/reference-data.mjs` builds one dataset for the site, the validators and the tests. Source-check dates say what was read (an abstract, an official summary or the full text). They are not a clinical certification. Some published corrections could not be opened; the cards say so.

A monthly GitHub Action reports new literature, retractions and expressions of concern on cited papers, current versions of cited drug labels, and linked pages that no longer exist.

`data/index.json`, `data/clinical-reference.json`, `data/trials.json`, `data/sources.json`, `data/calculators-index.json`, `llms.txt` and the MCP tools describe the maintained content. Retired endpoints return an envelope with null data, a replacement and an archive pointer, so read `_meta.status`. `_meta.checksum` is build integrity metadata: it is labeled `sha256:` but holds only the first 32 of the 64 hex digits of the SHA-256 of `JSON.stringify(data)`.

See [content maintenance](CONTRIBUTING-content.md), [clinical trace](docs/clinical-claim-maintenance.md), [MCP](mcp/README.md), [source limitations](docs/source-limits.md) and [remaining work](REMAINING-WORK.md).

## Development and verification

Node 22 or later is required (CI uses Node 24; see `.nvmrc`).

```sh
npm ci
npm ci --prefix mcp
npx playwright install chromium
npm run build
npm run test:unit
npm test
npm run test:mcp
```

`npm test` runs the guards, lints and validators, then `scripts/qa-smoke.mjs`, which drives the built site in Chromium. `npm run build` stages the public files in `output/site`; the smoke test reads them from there.

The upgrade check needs the archived 6.30.7 build. Without `--baseline-dir` it looks for `../baseline/site`, which a normal checkout does not have.

```sh
git fetch --no-tags origin refs/tags/archive/pre-encounter-first-20261001-4f8e99d:refs/tags/archive/pre-encounter-first-20261001-4f8e99d
mkdir -p output/baseline
git archive archive/pre-encounter-first-20261001-4f8e99d | tar -x -C output/baseline
node scripts/qa-upgrade.mjs --baseline-dir output/baseline
```

Use a current Chrome/Edge, Firefox or Safari browser. The bundle targets ES2020 syntax; the application already relies on newer native browser APIs such as `Object.hasOwn`. A syntax target does not provide API polyfills, and obsolete browser versions are not validated.

GitHub Pages publishes the repository root through Jekyll; the generated `_config.yml` exclusions limit the output to the public files. `check:retirement` keeps retired source and assets out of the build. Private bundles require `STROKE_BUILD_TARGET=private` and a `STROKE_BUILD_OUTFILE` outside the deployed tree. That flag is not a clinical approval.

[IMPLEMENTATION.md](IMPLEMENTATION.md) records the 7.0.0 redesign through 7.6.5. Later releases are in the [changelog](CHANGELOG.md). Browser checks simulate devices; they are not physical iPhone or Android validation, or an accessibility certification.

## Install and rollback

Open the site, then **More → Install app**, or use the browser's installation menu. Shortcuts open Calculators, NIHSS, Trials or Evidence. Offline use requires a successful complete online cache installation, which checks every precached file against the build's SHA-256 table before it replaces the previous version; an update downloads only the files that changed, and an uncached first visit requires network. Updates never automatically reload an active session. See [PWA behavior](docs/pwa-and-app.md). Existing optional Capacitor distributions remain in the repository; native builds are not certified.

The immediate rollback point is 7.27.0, commit `e330558e0943ba571a2662dee9707776fd9f1d73` on `main`. It is the last release with the Encounter and Protocols tabs. Earlier versions:

| Version | Last commit on `main` |
|---|---|
| 7.26.0 | `2d84882063e0792777f639cb39962b96e1c00cc6` |
| 7.16.1 | `d4744ac8cb7275018911aa098fae519daf3bd8dc` |
| 7.16.0 | `ade90c3c718e8b50a2677a4a820773367ed0fd11` |
| 7.15.4 | `d7ae8dced52db5b516d124e140d870fed88435b0` |
| 7.15.3 | `7ba855252c9efddafd178955fec0edb025193b08` |
| 7.15.2 | `7deb5fe8884f8135f4180fc22aa9e788e255a014` |
| 7.15.1 | `4fa73644d383bf368e6a259c2e9a32ec6bc8c583` |
| 7.15.0 | `ec594dffda95af047e45504ba64faf27443e4b7e` |
| 7.14.3 | `56358ec58478692f8b4fb1b6d84ce2173bed4856` |
| 7.14.2 | `08b1918f49dea769761ea5b75279c8426e8650e4` |
| 7.14.1 | `3e6cadc83a1d9729e0e772290cd0c9258b6b1d0d` |
| 7.14.0 | `f68fbd3e0841aa2a851a04c9f496e80795b201ef` |
| 7.13.0 | `4994ead6b24f28f8bfb516b003c7bc2a29ce767d` |
| 7.12.1 | `1f6acd5ab387330e2fd8473d034f3ee54ef1afbc` |
| 7.12.0 | `36c7eb0bb2431913b2d1f324add9806d65ece364` |
| 7.11.1 | `79a54571f435ed026f192ad1780f89b67c33834e` (with the Ubuntu 24.04 CI pin; the 7.11.1 release itself is `28e7d51030708361f2bdd7332ce3e09746e1822d`) |
| 7.11.0 | `ab863f88cd940b24783133299dc5a92ea020d0aa` |
| 7.10.4 | `c54e142e60f7764ddd0e2304feec21e384277ab8` |
| 7.10.3 | `eef8a8ec57dc28088d9f68beed3e18442cd04a29` |
| 7.10.2 | `9f099b767d386cdfcf2e7e9668a248f39047aff4` |
| 7.10.1 | `0dde1f96c65ed5c21a99326036036c3e59c29199` |
| 7.10.0 | `0ba15529f38f884d1484eded2f73921271ab2059` |
| 7.9.0 | `9b3464f4844ab1c93e978aa128afa622a647ab96` |
| 7.8.3 | `88f53b927e268219f572a43254bb8f3c29e08dfd` |
| 7.8.2 | `2c42f8de4234936e35a85505add5a9e97e49653f` |
| 7.8.1 | `4769803de32ebb2f7cfe0443d8a4c2084514219d` |
| 7.8.0 | `af21b0777067f9683c9612472777e1c4f173230f` |
| 7.7.13 | `dc9b87fa741d4867d5812a0914a3663314427ed1` |
| 7.7.12 | `c15b80714c1b7cbfdbc1c21709fb50949f851087` |
| 7.7.11 | `17076aad3ac61c0222c55d9e17a72b23fe5cec77` |
| 7.7.10 | `43fb1a5021d9d7b7763d28ec21a3da22baa8eec3` |
| 7.7.9 | `07e270f3a701c551cb09093e462b10d197fb21c7` |
| 7.7.8 | `1b261e7931e371640a8150b64e9ddeccefaf2323` |
| 7.7.7 | `741658276aa86fe957882e05202cfd8dbe917576` |
| 7.7.6 | `6a1774f8bce14e1612472df4830800b7bd3b34de` |
| 7.7.5 | `f2fac1cc5e1bdfe6e7c54e67ee409e46c7b14422` |
| 7.7.4 | `36febd79aeea1af6f097e913f3ef7d766a62c3ab` |
| 7.7.3 | `fa475f6908d7c8a342556caed8eb09485308287b` |
| 7.7.2 | `d04df878c5cb3b7bd833e5be4a9325dd8f260c64` |
| 7.7.1 | `509d012f7eb2c088ed5ba86dc796a87604ed3a00` |
| 7.7.0 | `6472d236d3910ae8b6caf4dbf8097122171a9dd5` |
| 7.6.5 | `c48733186f3f81f690dee3c582bf4d8f5d5da899` |
| 7.6.4 | `adb81c25b70c645cfb2bd3a2644042e805fc6900` (tag `archive/pre-timing-review-20261002-adb81c2`) |

The complete committed prior application is preserved at **`archive/pre-encounter-first-20261001-4f8e99d`**, commit `4f8e99de9f605327bb901d0585f279cc7ebcd12e` (6.30.7). Rollback requires a reviewed forward commit restoring that tree, then a *new* coherent app/cache version, production build and normal checks/release. Reusing an old worker version is insufficient for clients already running 7.x. This deployment rollback has not been executed; the baseline-to-new-version update/failure path is tested separately. An already-open old page or permanently offline device cannot be remotely guaranteed to update.
