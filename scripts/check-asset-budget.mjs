#!/usr/bin/env node
/**
 * Asset budget gate.
 *
 * The Lighthouse workflow gates Accessibility and Best Practices at 90 but
 * writes Performance as advisory, because a Lighthouse score on a hosted run
 * is CDN- and device-sensitive. That left nothing watching payload size: the
 * bundle grew from 2.5 MB / 691 KB gzip (2026-05-29 assessment) to
 * 3.79 MB / 888 KB gzip by v6.22.0 — a 52% increase in ~3 months — with no
 * check to catch it.
 *
 * Bytes are deterministic and host-independent, so they make a gate that a
 * score cannot. Budgets are set just above today's measurements: they do not
 * demand an improvement, they stop a further slide. Lower them when a real
 * reduction lands (route splitting, WebP infographics).
 *
 * Usage:  node scripts/check-asset-budget.mjs [--json]
 * Exits non-zero on breach.
 */

import { readFileSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const asJson = process.argv.includes('--json');

const KB = 1024;
const MB = 1024 * 1024;

const sizeOf = (rel) => (existsSync(join(repoRoot, rel)) ? statSync(join(repoRoot, rel)).size : null);

const gzipSizeOf = (rel) => {
  const abs = join(repoRoot, rel);
  if (!existsSync(abs)) return null;
  return gzipSync(readFileSync(abs), { level: 9 }).length;
};

const manifest = JSON.parse(readFileSync(join(repoRoot, 'app-assets.json'), 'utf8'));
const manifestProblems = [];
if (manifest.buildTarget !== 'public') manifestProblems.push('Deployed browser manifest must identify a public build');
if (manifest.appVersion !== JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).version) manifestProblems.push('Browser manifest version is stale');
for (const file of manifest.files) {
  if (!/^(app\.js|chunks\/[A-Za-z0-9_-]+\.js)$/.test(file.path)) { manifestProblems.push(`Invalid generated asset path: ${file.path}`); continue; }
  if (!existsSync(join(repoRoot, file.path))) { manifestProblems.push(`Missing generated asset: ${file.path}`); continue; }
  const bytes = readFileSync(join(repoRoot, file.path));
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) manifestProblems.push(`Generated asset checksum mismatch: ${file.path}`);
}
if (!manifest.initial.includes(manifest.entry) || manifest.initial.some(file => !manifest.files.some(entry => entry.path === file))) manifestProblems.push('Initial module graph is incomplete');
const sumSizes = (files, measure) => files.reduce((sum, rel) => sum + (measure(rel) ?? Infinity), 0);

function corePrecacheBytes() {
  const source = readFileSync(join(repoRoot, 'service-worker.js'), 'utf8');
  const match = source.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/);
  if (!match) throw new Error('CORE_ASSETS not found in service-worker.js');
  // eslint-disable-next-line no-eval
  const chunksMatch = source.match(/const APP_CHUNKS = (\[[\s\S]*?\]);/);
  if (!chunksMatch) throw new Error('APP_CHUNKS not found in service-worker.js');
  const chunks = JSON.parse(chunksMatch[1]);
  const expectedChunks = manifest.files.filter(file => file.path !== manifest.entry).map(file => './' + file.path).sort();
  if (JSON.stringify([...chunks].sort()) !== JSON.stringify(expectedChunks)) manifestProblems.push('Service-worker chunk list does not match the generated browser manifest');
  const assets = [...eval(match[1]), ...chunks];
  // The ceiling is on raw install bytes; gzipTotal is what the install actually transfers,
  // since the fonts and images in here do not compress the way the JavaScript rows do.
  let total = 0, gzipTotal = 0;
  const missing = [];
  for (const asset of assets) {
    const rel = asset === './' ? 'index.html' : asset.replace(/^\.\//, '');
    const size = sizeOf(rel);
    if (size === null) missing.push(rel);
    else { total += size; gzipTotal += gzipSizeOf(rel); }
  }
  return { total, gzipTotal, count: assets.length, missing };
}

const precache = corePrecacheBytes();

// BUDGET HISTORY
// 2026-08-28: app.js raw 4 -> 5 MB, gzip 1000 -> 1300 KB.
// The evidence atlas grew from 131 to 237 completed trials (+102 citations,
// +19 society guideline documents) in one reviewed literature refresh, which
// took app.js from 3.62 MB to 4.30 MB raw / 1.07 MB gzip. The payload is data,
// not code: src/evidence/completedTrials.js alone went 243 KB -> 744 KB and is
// imported eagerly through src/evidence/index.js.
// This was raised deliberately rather than by trimming records, because the
// per-record prose carries the caveats that make a trial card safe to read
// (stopped-early status, as-treated vs randomized, non-inferiority margins).
// The real lever remains route-level code splitting: the atlas is only needed
// by the Reference Library and education views, so lazy-loading the evidence
// layer would return roughly half a megabyte to first load. Until that lands,
// treat further growth here as a prompt to split, not to raise again.

// 2026-08-29: app.js raw 5 -> 6 MB, gzip 1300 -> 1600 KB, precache 6 -> 8 MB.
// The guideline library went from 108 placeholder datasets (1010 recommendations,
// most of them a single "scope" line quoting an abstract) to complete extracted
// recommendation sets: 3547 recommendations across the same 108 documents.
//
// Splitting preserves offline availability by precaching all modules while
// delaying parsing and execution of reference modules until requested. The
// whole install retains its separate 8 MB limit; the initial graph now has its
// own stricter limits so moving bytes to a shared eager chunk cannot hide growth.
//
// The one real saving available is de-duplication: the same content ships twice,
// bundled into app.js via src/guideline-library.js AND as static data/guidelines/
// files (~2.2 MB each). Collapsing those to a single precached source is the next
// lever, and it is a refactor worth doing deliberately rather than under a budget
// alarm. Until then, further growth here should be met by de-duplicating, not by
// raising these numbers a third time.

// 2026-09-27 (v6.29.0): app.js raw 6 -> 6.5 MB only; gzip (1600 KB) and
// precache (8 MB) are unchanged. The clinical accuracy audit and evidence
// currency pass took app.js from 5.93 MB to 6.16 MB raw (gzip 1543 KB, 96%).
// The growth is verified clinical data, not code: 12 new completed trials plus
// corrected records (+108 KB in completedTrials.js), audit corrections and the
// now-rendered disclaimer footer in app.jsx (+51 KB), and 17 new citations.
// Emitting UTF-8 instead of \u escapes would save only ~22 KB. This departs
// from the note above: the guideline de-duplication it describes remains the
// required next lever before any further raise, and this raise is flagged for
// owner review in the release report.

// 2026-10-01 Encounter-first: initial 300KB raw/100KB gzip; all JS
// 600KB raw/180KB gzip; CSS90KB; complete precache2MB. Tightened after measurement.
// v7.0.1 owner-requested Trials restoration adds 89.8KB of deferred UI/data.
// Reuse canonical table criteria and keep the initial/gzip/CSS/cache ceilings;
// reviewed whole-JS raw ceiling is now640KB (~627KB measured, no packed-data layer).
// v7.1.0 restores 13 worksheets, optional Encounter documentation and Trials UI.
// Keep initial300KB/100KB, CSS90KB and cache2MB ceilings; source/UI prose is lazy.
// Measured complete JS is about700KB raw/195KB gzip; bounded new ceilings below.
// 2026-10-03 clinical audit: IVT lab/anticoagulant safety holds, NIHSS UN totals,
// DAPT guideline tiers and dose-display rounding add ~1.5KB gzip to the initial
// graph (measured 101.2KB); the deferred bedside QuickReference adds ~5KB gzip
// once Protocols renders it. Reviewed ceilings: initial 102KB, whole-JS 208KB gzip.
// 2026-10-03 Trials registry audit (flagged for owner review): the explicit
// Encounter-to-Trials import reuses the canonical workspace-state/GCS helpers,
// so esbuild moves them out of app.js into a shared initial chunk. Initial raw
// bytes are unchanged (~0.3 MB); gzip rises ~1 KB from the chunk boundary
// (99.7% -> 100.7% of the old 100 KB). FASTEST Part 2, SISTER, PICASSO and
// CAPTIVA profiles plus the compact screener add ~8.5 KB gzip of deferred
// Trials data/UI. Ceilings: initial gzip 100 -> 101 KB; all JS gzip 196 -> 202 KB.
// 2026-10-03 deep review (integrated): pinned case bar, global quick search
// (lazy), tap-to-score NIHSS and vessel chips, bedside QuickReference (lazy),
// verified clinical-audit corrections, live calculator scoring, the Trials
// registry audit with Encounter import, and the Evidence overhaul (92 topics,
// 88 study summaries, 80 verbatim guideline recommendations). Measured after
// integration: initial 107 KB gzip / 0.31 MB raw, all JS 221 KB gzip /
// 0.74 MB raw, CSS 104 KB raw (17.6 KB gzip), precache 2.05 MB. Reviewed
// ceilings leave ~5% headroom: initial 112 KB gzip / 330 KB raw, all JS
// 232 KB gzip / 780 KB raw, CSS 110 KB, precache 2.2 MB.
// 2026-10-03 v7.7.3 on-call pass: patient-specific 4F-PCC arithmetic, ICH
// neurosurgery and post-thrombolysis prompts, open-item checks on recorded IVT,
// phase-specific case-bar BP flags and next-check display, wake-up handling with
// a known LKW, protocol-card prefill and new jump targets. Measured: initial
// 113 KB gzip / 0.32 MB raw, all JS 231 KB gzip / 0.76 MB raw. Reviewed ceilings
// keep ~3% headroom: initial 116 KB gzip / 340 KB raw, all JS 240 KB gzip / 800 KB raw.
// The round-3 visual pass (protocol disclosure markers, touch sizing, dark selected
// states, phone case-bar rules) takes tailwind.css to 111 KB raw; CSS ceiling 110 -> 114 KB.
// 2026-10-03 v7.7.4 implementation review: local-first reversal lines, symptom-
// conditional post-lytic prompts, IVT-card imaging fixes and note validation add
// 3.6 KB raw / 1.3 KB gzip to the initial graph (React is 134 KB of it). Measured:
// initial 115.4 KB gzip / 339 KB raw, all JS 234 KB gzip / 0.77 MB raw. Reviewed
// ceilings restore ~3% headroom: initial 120 KB gzip / 352 KB raw, all JS 248 KB
// gzip / 820 KB raw.
// 2026-10-03 v7.7.5: iOS launch screens are referenced again (12 images, ~370 KB, two new
// sizes for current iPhones), taking the precache to 2.18 MB; ceiling 2.2 -> 2.3 MB.
// 2026-10-22 v7.9.0 round-3 verification fixes: stale Encounter-import detection and
// conflict-safe import in Trials, a shared search normalizer and ranking, the offline
// reference fallback and Evidence recommendation counts add ~3.1 KB gzip, 2.7 KB of it
// deferred (measured at release: all JS 257.5 KB gzip / 856.3 KB raw, both over the old
// ceilings). The initial graph stays inside its 128 KB / 376 KB ceilings (127.8 KB /
// 375.9 KB). Reviewed ceilings: all JS gzip 256 -> 260 KB, raw 856 -> 864 KB.
// 2026-10-30 v7.9.0 merge with main's 7.8.1-7.8.3 (header measurement, IVT-hold cue, case-bar hold labels,
// elapsed-duration formatting): the initial graph measures 128.06 KB gzip / 376.9 KB raw, 62 B and 873 B over
// the 7.8.0 ceilings. Reviewed ceilings: initial 128 -> 130 KB gzip, 376 -> 380 KB raw.
// 2026-11-14: the 12 iOS launch screens (367,861 B) leave the precache; the worker caches each on its first
// request, since only an iOS home-screen launch shows one. Precache 2.14 -> 1.79 MB (51 -> 39 entries). The
// 2.3 MB ceiling is deliberately unchanged: the 2026-10-21 review proposed this change as precache headroom.
// At the 7.12.0 release build the precache measures 1.82 MB (41 entries).
// 2026-11-14 v7.12.0 (reviewed raise): the release adds verified behaviour outside the Protocols tab: phase-aware
// case-bar BP flags (post-EVT 180/105, pre-EVT 185/110, no-reperfusion 220/120), named out-of-range number entries,
// one elapsed-time format, follow-up and undated anticoagulant facts kept unknown in the Trials import, drug-name and
// phrasing synonyms in global search, the explicit phone Jump-to select and steady filter rows. Measured at the
// release build: initial 129.99 KB gzip / 381.7 KB raw (13 B under the gzip ceiling, 1.7 KB over raw); all JS
// 262.0 KB gzip / 867.1 KB raw (2.0 KB and 3.1 KB over). Nothing was trimmed: the additions are safety wording and
// accessibility state. 7.11.0 was not a trim either: its Evidence-search memoization saves work per keystroke, not
// bytes, and that release added 0.2 KB gzip / 1.1 KB raw to the initial graph. Reviewed ceilings keep
// ~2% headroom: initial 133 KB gzip / 390 KB raw, all JS 268 KB gzip / 884 KB raw. Route-level splitting of the
// Encounter worksheets remains the lever before another raise.
// 2026-12-10 v7.14.0 (reviewed raise, deferred code only): eight Calculators-only worksheets (moved to
// supplementary-calculators-extra.js so the initial graph stays at 130.75 KB gzip / 383.7 KB raw, under its
// ceilings), eleven Trials reference profiles, Evidence reading aids and the STK discharge checklist. Measured at
// the release build: all JS 270.2 KB gzip / 898.5 KB raw (2.2 KB and 14.5 KB over). Reviewed ceilings keep ~2%
// headroom: all JS 276 KB gzip / 916 KB raw. The initial-graph ceilings are unchanged.
// 2026-12-12 v7.15.0 (reviewed raise): the point-of-care pass adds bedside code to the Encounter itself: the
// safety review filled from entered values, the code stroke view and its jump strip, opt-in tab-only keeping of
// the Encounter, door metrics and the estimated-weight dose range in the case bar, and the acute studies prompt
// (whose screener modules stay deferred). Measured at the release build: initial 134.2 KB gzip / 393.5 KB raw
// (1.2 KB and 3.5 KB over); all JS 277.7 KB gzip / 920.0 KB raw (1.7 KB and 4.0 KB over). These run during the
// consultation, so deferring them would add a load at the moment they are needed. Reviewed ceilings keep ~2%
// headroom: initial 137 KB gzip / 400 KB raw, all JS 282 KB gzip / 936 KB raw.
// 2026-12-25 v7.16.0 (reviewed raise): the release adds safety text and checks to the Encounter itself (the IVT dose
// hold by time since LKW, BP cues for low values and beyond 24 h, the recorded-dose check, more drug names in the
// safety list, the 2026 ICH limits), search in the words clinicians use, worksheet questions that were asked elsewhere,
// and the layout and accessibility rules for them. Measured at the release build: initial 146.2 KB gzip /
// 424.8 KB raw; all JS 300.5 KB gzip / 979.3 KB raw; tailwind.css 125.6 KB. The smaller fonts
// save 45 KB, so a first visit still downloads less than 7.15.3 did. Nothing safety-related was trimmed. Reviewed ceilings
// keep 1–2% headroom: initial 148 KB gzip / 432 KB raw, all JS 306 KB gzip / 996 KB raw, CSS 128 KB.
// 2026-12-26 v7.20.0 (reviewed raise): thirteen defects an independent review found in 7.19.0 are fixed here, among
// them a wake-up MRI screen that read as unmet on three of the four surfaces that report it, a platelet entry the
// note printed in units the screen refuses to assume, and a treat-hypoglycemia instruction that disappeared below
// 50 mg/dL. The payload they add is small and none of it is deferrable without a wait at the moment of use: the two
// candidates recorded in REMAINING-WORK.md (the note builder and the Encounter worksheets) both make Copy or the
// identifier check wait on a second file. Measured at the release build: initial 147.9 KB gzip / 428.0 KB raw;
// all JS 306.2 KB gzip / 992.6 KB raw; tailwind.css 125.9 KB. Reviewed ceilings keep ~2% headroom again:
// initial 152 KB gzip, all JS 312 KB gzip and all JS 1008 KB raw; the initial-raw and CSS ceilings are unchanged,
// with 1.0% and 1.6% left.
// 2026-12-28 v7.26.0 (reviewed raise): a seventh round enumerated what two windows of the app do to each
// other and found the worst defect of the review — a duplicated tab inherited the whole kept encounter and
// dosed thrombolysis on the previous patient's weight. The fix makes a kept copy prove it belongs to the
// window reading it (a single-use claim plus a BroadcastChannel liveness check in src/encounter-persistence.js
// and src/app.jsx), and the round's other fixes add a live-region helper and honest empty-state wording, all
// in the page's first download. Measured at the release build: initial 441.5 KB raw. Ceiling raised to 456 KB,
// keeping ~3.2% headroom; every other ceiling is unchanged and inside its own. One patient's weight reaching
// another patient's dose is not a trade worth 4 KB of transfer.
// 2026-12-27 v7.25.1 (reviewed raise): every surface was printed at A4 and US Letter, both orientations and
// themes, and the extracted text checked — the Trials eligibility table printed no criteria at all, a note
// crossing a page break printed garbled, and a restored encounter printed without its entries. The fixes add
// print-only copies of text fields and a note sheet (markup, so the initial raw graph) and the print rules that
// place them (tailwind.css). Measured at the release build: initial 437.8 KB raw; tailwind.css 127.6 KB.
// Ceilings raised to 448 KB and 132 KB, keeping ~2.3% and ~3.3% headroom. A chart copy that loses the note is
// not a trade worth 10 KB of transfer; the gzip ceilings are unchanged and still have room.
// 2026-12-27 v7.25.0 (reviewed raise): driving all 44 numeric fields under ten locales found that a comma
// decimal was recorded as a ten-times-larger number everywhere — a weight typed 7,5 became 75 kg and the
// tenecteplase dose 18.75 mg instead of 1.88 — and that digits from other keypads were dropped silently. The fix
// is one shared reader in front of every numeric entry (src/clinical/numeric-entry.js and its hook), which must
// be in the initial graph because the Encounter's fields are. Measured at the release build: initial 153.3 KB
// gzip; all JS 312.6 KB gzip / 1012.3 KB raw. Ceilings raised to 156 KB, 318 KB and 1024 KB, keeping ~1.7%,
// ~1.7% and ~1.2% headroom. The other three ceilings are unchanged. A tenfold dosing error is not a trade worth
// 2 KB of transfer.
// 2026-12-27 v7.22.0 (reviewed raise): the exhaustive sweeps of 7.21.0 found 22 defects, 18 of them cautions the
// screen showed that no note carried — a hematoma volume, a dose, a blood pressure and an anticoagulant exposure
// among them. Carrying them costs bytes in the initial graph, which was 1.0% from its raw ceiling. Raised to
// 444 KB raw (measured 437.5 KB); the gzip ceilings set yesterday still hold.
const checks = [
  {
    id: 'app-js-gzip',
    label: 'Initial module graph (gzip)',
    actual: sumSizes(manifest.initial, gzipSizeOf),
    budget: 156 * KB, // 7.20.0 (measured 147.9 KB); 7.16.0 was 148 KB (measured 146.2 KB); before 7.16.0 137 KB: 7.15.0 (measured 134.2 KB); 7.12.0 was 133 KB: 7.12.0 (measured 129.99 KB); 7.9.0 was 130 KB: 7.9.0: verified safety logic plus 7.8.1-7.8.3 shell code (measured 128.06 KB; 128.33 KB at the final build); 7.8.0 was 128 KB
    unit: KB,
    unitLabel: 'KB',
    note: 'route-level code splitting is the lever that moves this',
  },
  {
    id: 'app-js-raw',
    label: 'Initial module graph (raw)',
    actual: sumSizes(manifest.initial, sizeOf),
    budget: 456 * KB, // 7.16.0 (measured 424.8 KB); before 7.16.0 400 KB: 7.15.0 (measured 393.5 KB); 7.12.0 was 390 KB: 7.12.0 (measured 381.7 KB); 7.9.0 was 380 KB: 7.9.0 (measured 376.9 KB; 377.4 KB at the final build); 7.8.0 was 376 KB (measured 366.5 KB)
    unit: MB,
    unitLabel: 'MB',
    note: 'parse/execute cost scales with this, not the gzip figure',
  },
  {
    id: 'all-js-gzip', label: 'All offline JavaScript (gzip)',
    actual: sumSizes(manifest.files.map(file => file.path), gzipSizeOf),
    budget: 318 * KB, unit: KB, unitLabel: 'KB', note: 'Deferred modules still count toward the whole payload', // 7.20.0 (measured 306.2 KB); 7.16.0 was 306 KB (measured 300.5 KB); before 7.16.0 282 KB: 7.15.0 (measured 277.7 KB); 7.14.0 was 276 KB: 7.14.0 (measured 270.2 KB); 7.12.0 was 268 KB
  },
  {
    id: 'all-js-raw', label: 'All offline JavaScript (raw)',
    actual: sumSizes(manifest.files.map(file => file.path), sizeOf),
    budget: 1024 * KB, unit: MB, unitLabel: 'MB', note: '', // 7.16.0 (measured 979.3 KB); before 7.16.0 936 KB: 7.15.0 (measured 920.0 KB); 7.14.0 was 916 KB: 7.14.0 (measured 898.5 KB); 7.12.0 was 884 KB
  },
  {
    id: 'tailwind-css',
    label: 'tailwind.css',
    actual: sizeOf('tailwind.css'),
    budget: 132 * KB, // 7.16.0 (measured 125.6 KB); before 7.16.0 120 KB: 7.8.0: design tokens, accessibility states (measured 116.9 KB)
    unit: KB,
    unitLabel: 'KB',
    note: '',
  },
  {
    id: 'sw-precache',
    label: `service-worker precache (${precache.count} entries)`,
    actual: precache.total,
    budget: 2.3 * MB,
    unit: MB,
    unitLabel: 'MB',
    // The ceiling counts raw bytes, so this row is not comparable with the gzip rows above:
    // the raw figure is about three times what a first visit transfers. `transfer` carries the
    // gzip total, printed beside the raw one, so "what a visitor downloads" is a measured number.
    transfer: precache.gzipTotal,
    note: 'raw install bytes; the gzip figure beside it is what a first-time visitor downloads before the app is offline-ready',
  },
];

const results = checks.map((check) => ({
  ...check,
  ok: check.actual !== null && check.actual <= check.budget,
  missing: check.actual === null,
}));

if (asJson) {
  console.log(JSON.stringify({
    ok: results.every((r) => r.ok) && !precache.missing.length && !manifestProblems.length,
    manifestProblems,
    precacheMissing: precache.missing,
    checks: results.map(({ id, label, actual, budget, ok, transfer }) => ({ id, label, actual, budget, ok, ...(transfer === undefined ? {} : { transfer }) })),
  }, null, 2));
} else {
  console.log('Asset budget');
  for (const r of results) {
    if (r.missing) {
      console.log(`  ✗ ${r.label} — file not found (run npm run build)`);
      continue;
    }
    const pct = Math.round((r.actual / r.budget) * 100);
    const actual = (r.actual / r.unit).toFixed(r.unit === MB ? 2 : 0);
    const budget = (r.budget / r.unit).toFixed(r.unit === MB ? 2 : 0);
    console.log(
      `  ${r.ok ? '✓' : '✗'} ${r.label.padEnd(42)} ${actual.padStart(8)} / ${budget} ${r.unitLabel} (${pct}% of budget)`
      + (r.transfer === undefined ? '' : ` — ${(r.transfer / r.unit).toFixed(r.unit === MB ? 2 : 0)} ${r.unitLabel} gzip downloaded`)
      + (r.note && !r.ok ? `\n      ${r.note}` : ''),
    );
  }
  if (precache.missing.length) {
    console.log(`\n  ! ${precache.missing.length} precache entries missing on disk: ${precache.missing.join(', ')}`);
  }
}

const breached = results.filter((r) => !r.ok);
if (breached.length) {
  console.error(`\nAsset budget exceeded by ${breached.length} check(s).`);
  console.error('Either bring the payload back under budget, or raise the budget in');
  console.error('scripts/check-asset-budget.mjs as a deliberate, reviewed decision.');
  process.exit(1);
}
if (precache.missing.length) {
  console.error('\nservice-worker.js lists precache entries that do not exist — install would fail.');
  process.exit(1);
}
if (manifestProblems.length) {
  console.error(`\nBrowser asset manifest failed: ${manifestProblems.join('; ')}`);
  process.exit(1);
}
