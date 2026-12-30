# Stroke Encounter workspace

Stroke is a lean, deterministic browser workspace. Encounter opens immediately; the secondary tabs are **Protocols**, **Trials**, **Evidence**, **Calculators** and **FTE** (a faculty effort planner, not a clinical tool).

**The public build is a synthetic demo. Do not enter PHI, identifiers, real encounter details or confidential information. It is not an approved clinical tool, medical advice, or an institutional system.**

## What is in the workspace

- **Case bar (every tab).** Once anything is entered, a pinned bar shows the diagnosis, LKW/discovery elapsed time ("1 h 05 min") with the 4.5 h and 24 h references, NIHSS (plus GCS in ICH, SAH and CVT), BP, glucose, weight, thrombolytic dose arithmetic (with the doses for ±10 kg when the weight is marked estimated; withheld while the CT review, a safety item, the BP, the glucose or the time since LKW holds IVT; replaced by the recorded dose once it is given), any anticoagulant and, once ED arrival is recorded, a door clock, with contextual BP-target/reversal links and one-tap **Copy** of the current note. Each entered value links to its Encounter field; a flagged BP opens the BP targets instead. Copy regenerates the note from the current entries; the identifier guard still blocks it when flagged text is present.
- **Global search.** `Ctrl/⌘ K` (or the Search button) searches navigation, protocol sections, the bedside quick reference, calculators, Evidence topics and study summaries, trial profiles and external references. A thrombolytic drug name (tPA, TNK, alteplase, tenecteplase) also finds targets written in IVT terms, ranked below literal matches. Brand names, common abbreviations and spelling variants are read as the words the records use. When no record holds every word, the closest results are shown under the heading "No exact match".
- **Encounter.** Four steps: context/baseline/timing, examination/imaging, safety and decision review, documented actions/monitoring/handoff. The optional **Code stroke** view puts the IVT and EVT screens, the safety status, the acute-studies prompt and jump links on top and folds the detail panels away. Phone-consult entries come first (diagnosis, age, sex, weight with a kg|lb toggle, one LKW row with Now, split systolic/diastolic BP, glucose, CT review). NIHSS is tap-to-score (or keyboard 0–4/U, Delete clears) with a reported-total alternative, explicit "set unentered items to 0", and UN items excluded and counted. The bar with the section links names the next missing entry. Vessel imaging is multi-select. Results are tone-coded (value, caution, critical, complete). Embedded GCS, ICH volume/score, renal and lytic-dose calculations; unknown and invalid inputs remain unresolved, and arithmetic never establishes eligibility. One button fills the safety items that an entered value settles and shows the source of each. After a confirmation, **Mark unanswered as No** answers the rest, except items that an entered value relates to; those need their own answer.
- **Notes.** Telephone Pulsara summaries, full video Epic notes and optional follow-up, progress, discharge, transfer, team handoff and procedure formats share one pipeline. Every exported time is local wall time; a UTC offset is added for a repeated daylight-saving hour and for any time recorded on the other side of a daylight-saving change from the note. Notes carry the disabling-deficit judgment, weight, calculated dose beside a recorded administration, and the ICH score.
- **Protocols.** A bedside quick reference (dose by weight, BP targets by phase, anticoagulant reversal, post-thrombolysis sICH, angioedema, malignant edema, supportive care) sits above the protected ischemic and ICH example protocols, drug modals/PocketCards and the external Telestroke Map. The protocol IVT card is held whenever Encounter anticoagulant exposure is not explicitly "none" or entered labs exceed IVT thresholds, and the banner states why. Protected-content corrections are documented in [source limits](docs/source-limits.md).
- **Trials.** Screener, criteria tables and registry database for 24 profiles (11 screened; 13 reference-only: PICASSO, DISCOVERY and, from 2026-12-10, ESTER-DOAC, EVEREST, ORION, ReMEDy2, autologous mitochondria, BLOCK-SAH, HARNESS, REACT-AF, ROXI-INCLINE, STAR and a CADASIL cohort). A weekly GitHub Action compares each profile's registry status and last-update date with ClinicalTrials.gov and opens an issue on change. Every profile was re-read against its ClinicalTrials.gov record on 2026-12-25. CAPTIVA and CAPPRICORN-1 (active, not recruiting) were removed from the catalog on 2026-12-10. From 2026-12-11 a dated local study-team status is shown where reported, labelled "locally": INTERCEPT and TELE-REHAB-2 not yet open, DISCOVERY not enrolling; local imaging studies with no registry record are listed, not screened, at the end of Database, with criteria, visit schedule, window and target enrollment from the study team's 2026-12-15 list (ESUS Subtypes, MOCHA, NEXUS, MYELIN; 7.15.3), and their key gates appear on the Trials page and in the ischemic screener. Ages are read as completed years, as the registries state them. The screener can import Encounter facts on request (anticoagulant use at onset is not imported from a follow-up Encounter, and a recorded last dose after LKW, or with no LKW, leaves it unknown); scores that a study reads at presentation (MINUTE, TESTED) are asked for, not imported. Later Encounter changes mark the import as earlier, and a conflicting entry is never resolved in the less cautious direction. It has a key-facts strip, controls for study-specific facts, compact result cards and a copyable screening summary with a registry link per candidate. Registry summaries do not establish enrollment or local activation.
- **Evidence.** 97 topics in nine sections with on-call/hospital/clinic filters and a section index. Each collapsed topic shows its bedside bottom line in full. Topics whose decisions fit a table open with "At a glance" (situation, action, grade), and high-yield topics add 187 graded guideline recommendations and ungraded statements (AHA/ASA, ESO, ICAA/WSO, NCS and SVIN) with class/level or strength/certainty chips and, where the source has one, its page, section or question number; the record ID stays in copied text and search. The AHA/ASA items are close renderings, not quotations, and the 2026 AHA/ASA ICH items are paraphrased from AHA slide sets, so check the source before quoting. Long topics have in-card jumps, every topic shows the date its sources were last checked, and a "What changed" log lists the latest releases from the CHANGELOG. 111 study summaries carry a one-line headline, and 35 of them a "Later data" line with follow-up, pooled or secondary results; search understands clinical aliases (AFib, tPA, TNK, DOAC, LVO, MeVO, EVT/MT, IVT). Sources and provenance are collapsed by default. Content loads from one version-matched offline endpoint.
- **TIA disposition review** projects explicit findings and workup/follow-up fields; it never clears a person for discharge.
- **Privacy.** Session state survives navigation; reload or a confirmed New encounter clears it, unless keeping is turned on ("Keep for 12 h" under the Encounter heading, or "Keep this encounter after a reload" in More), which keeps it in this browser tab only (sessionStorage, up to 12 h after the last change, same app version, cleared by New encounter or turning it off; never sent anywhere). Besides the offline app files, the browser stores only preferences: theme, Encounter view and that choice. No server persistence, census, imports, patient-context URLs, AI submission, analytics or backend integration. Telestroke Map, UpToDate Expert AI and OpenEvidence links at the top of every page pass no Encounter data.
- **PWA.** Theme/install/update controls in More, local runtime dependencies and atomic opt-in updates.

Twenty-five source-linked worksheets and descriptor aids are available in Calculators and score live once every required item is answered (an explicit attestation is required only to write a score into Encounter): ABCD², Canadian TIA Score, CHA₂DS₂-VASc, CHA₂DS₂-VA, HAS-BLED, a DOAC label dose check for AF (U.S. dose tables, not a prescription), RoPE, PASCAL, PHASES, mRS, Hunt–Hess, WFNS, regional ASPECTS/pc-ASPECTS, the AHA 2026 EVT recommendation map, the RACE, LAMS and FAST-ED prehospital LVO scales, Boston criteria v2.0, PHQ-2, STOP-BANG, modified Fisher, mTICI, NASCET and the Heidelberg bleeding classification. Shared measurements come from Encounter (age, sex, weight and height can be entered in the worksheet when Encounter has none); ABCD² separately records the first blood pressure after the TIA, independently of current treatment-review BP; reviewed applications and screening exports invalidate after source edits. Optional Encounter sections support follow-up, progress, discharge, transfer, compact team handoff and procedure documentation through one generation pipeline. Discharge review includes the Joint Commission STK measures (open items are flagged in the note); the antithrombotic plan includes asundexian with its label checks; after a recorded thrombolytic administration, handoff, progress and transfer notes carry the neuro-check schedule as clock times; Decision review links to the trial screener. Discharge NIHSS and mRS are separately recorded; repeated local times require an explicit occurrence before elapsed-time or monitoring calculations, and reversed EVT events carry a review warning; explicit timestamp shortcuts preserve manual editing and never attest administration. Calculator search covers names and abbreviations; copying a complete worksheet result includes its source and limits.

The old bulk recommendation extraction, withdrawn prediction tools, teaching PDFs/graphics, simulators and their content-generation machinery remain retired. Useful guideline/statement source coverage is available in Evidence. Legacy guideline/reference root routes now open Evidence; other retired routes explain retirement. Supported calculator deep links reveal their embedded tool. No hidden archive library is shipped.

## Maintained evidence and interfaces

The curated clinical-reference dataset is maintained separately in `src/reference/*-topics.json`, `expanded-*.json` and `studies.json`. `coverage.json` maps all 110 archived guideline/statement documents, and those added from 7.10.0 on, to the current topics that use them. `study-sources.json` holds the 273 citations associated with the 264 original study records, and those added since, as searchable bibliographic links. PubMed identities and indexed notice relationships of the original records were checked on 2026-10-01; later records carry their own `checkedAt` date and access note. Source-only access notes do not claim that historical outcomes were re-reviewed. Topic recommendations match the archived guideline transcriptions (reviewed 2026-09-30) almost word for word; the transcriptions render the AHA/ASA guidelines closely, not verbatim. The 2026 AHA/ASA ICH items are the exception: they are paraphrased from AHA slide sets because the full text was not readable. Each has an ID and cites the page, section or question number where the source has one. `scripts/reference-data.mjs` produces one canonical projection for validators, tests and generation. Calculator presentation definitions share this versioned download rather than being duplicated in browser JavaScript. The 110 archived PMID/DOI pairs were checked against live NLM metadata; bibliography verification does not revalidate their prior recommendation extractions. Source-check dates identify the actual access scope (official summaries, abstracts or selected full text); they are not a complete clinical certification or an update to protected protocols. Some correction bodies remain inaccessible, including PRESTIGE-AF, SWITCH, ENCHANTED2/MT, CADISS, CLOTS 3, TEMPO-2, CHARM and BASIS; the cards disclose their individual access limits. Bibliographic coverage is distinct from complete clinical synthesis. A monthly GitHub Action reports new literature, retractions and expressions of concern on cited papers, the current versions of cited drug labels, and source pages outside PubMed and ClinicalTrials.gov that answer 404 or 410.

The active evidence closure has 10 recommendation records, 12 evidence claims and 43 citations, plus canonical shared clinical statements and the protected literal exceptions. Six selected source projections preserve original review/correction provenance. Missing review dates remain missing; builds and retirement dates are not clinical reviews.

`data/index.json`, `data/clinical-reference.json`, `data/trials.json`, `data/sources.json`, `data/calculators-index.json`, `llms.txt` and the bounded MCP tools describe the maintained scope. Former corpus endpoints return explicit schema-2 retirement envelopes with null data, replacement and archival pointers. This is an intentional compatibility change; consumers must inspect `_meta.status`. `_meta.checksum` is build integrity metadata: it is labeled `sha256:` but holds only the first 32 of the 64 hex digits of the SHA-256 of `JSON.stringify(data)`. See [content maintenance](CONTRIBUTING-content.md), [clinical trace](docs/clinical-claim-maintenance.md), [MCP](mcp/README.md) and [source limitations](docs/source-limits.md).

**Scoped clinical correction:** the owner authorized correcting the two protected ICH factor-Xa drug-removal passages on 2026-10-01 using primary drug-label evidence. That correction changed four snapshot lines; other protected content and review dates were preserved. It resolves the named release gate without claiming clinical certification. Later Protocols corrections changed the example-text snapshots in 7.7.0, 7.7.1, 7.7.3 and 7.11.1. [Source limitations](docs/source-limits.md) records each correction and its provenance.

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
# Protocols locks: source hashes, example text, and the rendered tab on desktop and phone
npm run test:protocol-source
npm run test:protocol-snapshot
npm run test:protocol-tab
npm run test:protocol-tab:phone
```

The upgrade check needs the archived 6.30.7 build. Without `--baseline-dir` it looks for `../baseline/site`, which a normal checkout does not have.

```sh
git fetch --no-tags origin refs/tags/archive/pre-encounter-first-20261001-4f8e99d:refs/tags/archive/pre-encounter-first-20261001-4f8e99d
mkdir -p output/baseline
git archive archive/pre-encounter-first-20261001-4f8e99d | tar -x -C output/baseline
node scripts/qa-upgrade.mjs --baseline-dir output/baseline
```

Use a current Chrome/Edge, Firefox or Safari browser. The bundle targets ES2020 syntax; the application already relies on newer native browser APIs such as `Object.hasOwn`. A syntax target does not provide API polyfills, and obsolete browser versions are not validated.

The production artifact is explicitly staged in `output/site`. The browser build generates preload links only for the static Encounter dependency graph; deferred surfaces remain deferred, and hashed links are refreshed with each build. Pages currently publishes the repository root via Jekyll; generated `_config.yml` exclusions limit that output to the same public roots. `check:retirement` prevents retired source/assets from returning to the module graph or public artifact. Private bundles require `STROKE_BUILD_TARGET=private` and `STROKE_BUILD_OUTFILE` outside the deployed tree; the build refuses to overwrite public artifacts. That flag does not supply clinical approval or enable persistence.

Required guards cover clinical-source tracing, bounded schemas/citations, leak prevention, public builds, retained protocols, module checksums, asset budgets, design tokens and contrast, synthetic state/summary behavior, PWA updates and rendered browser workflows. Protected snapshots are not blanket-regenerated: each change to them is deliberate and recorded in [source limitations](docs/source-limits.md) or, for the 7.9.0 change to the rendered-tab snapshots, in the [Protocols review notes](docs/protocols-review-notes-2026-10.md). Retired test consumers have explicit inventories and replacement guards; see `tests/CALCULATOR-TEST-RETIREMENTS.json` and `docs/retired-maintenance.json`.

[IMPLEMENTATION.md](IMPLEMENTATION.md) records exact before/after measurements, validation checkpoints, release context and limitations of the redesign through 7.6.5; later releases are in the [changelog](CHANGELOG.md). The release PR and its linked Actions runs establish the final deployment state. Browser viewport/offline checks simulate devices; they are not physical iPhone/Android validation or accessibility certification.

## Install and rollback

Open the site, then **More → Install app**, or use the browser's installation menu. Shortcuts open Encounter, Protocols, Trials or Calculators. Offline core use requires a successful complete online cache installation, which checks every precached file against the build's SHA-256 table before it replaces the previous version; an update downloads only the files that changed, and an uncached first visit requires network. Updates never automatically reload an active session. See [PWA behavior](docs/pwa-and-app.md). Existing optional Capacitor distributions remain in the repository; native builds were not changed or certified by this redesign.

The immediate rollback point is 7.26.0, commit `2d84882063e0792777f639cb39962b96e1c00cc6` on `main`. Earlier versions:

| Version | Last commit on `main` |
|---|---|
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
