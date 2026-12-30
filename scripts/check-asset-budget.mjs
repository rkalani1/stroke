#!/usr/bin/env node
/**
 * Asset budget gate.
 *
 * The Lighthouse workflow gates Accessibility and Best Practices at 90 but
 * writes Performance as advisory, because a Lighthouse score on a hosted run
 * is CDN- and device-sensitive. That left nothing watching payload size, and the
 * bundle once grew 52% in three months unnoticed (2026-05 to 2026-08).
 *
 * Bytes are deterministic and host-independent, so they make a gate that a
 * score cannot. Budgets sit just above the last measurements: they do not demand
 * an improvement, they stop a further slide. Lower them when a real reduction
 * lands.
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
// 2026-12-30 (8.0.0): every ceiling lowered. The Encounter and Protocols tabs were removed at the owner's request, and
// with them the case bar, note generation, drug and quick-reference cards and the evidence records only they read.
// Measured, against 7.27.0's ceilings: initial graph 57 KB gzip / 172 KB raw (156 / 456), all JavaScript 167 KB gzip /
// 522 KB raw (318 / 1024), tailwind.css 71 KB (132), precache 1.69 MB (2.3). The JavaScript includes the calculator
// definitions, so the home page does not wait for the 945 KB Evidence download. Each ceiling is 3-5% above its
// measurement. Lower them again when a real reduction lands.
// The raises before 8.0.0, each with its measurement and reason, are in this file's git history.
const checks = [
  {
    id: 'app-js-gzip',
    label: 'Initial module graph (gzip)',
    actual: sumSizes(manifest.initial, gzipSizeOf),
    budget: 60 * KB,
    unit: KB,
    unitLabel: 'KB',
    note: 'route-level code splitting is the lever that moves this',
  },
  {
    id: 'app-js-raw',
    label: 'Initial module graph (raw)',
    actual: sumSizes(manifest.initial, sizeOf),
    budget: 180 * KB,
    unit: KB,
    unitLabel: 'KB',
    note: 'parse/execute cost scales with this, not the gzip figure',
  },
  {
    id: 'all-js-gzip', label: 'All offline JavaScript (gzip)',
    actual: sumSizes(manifest.files.map(file => file.path), gzipSizeOf),
    budget: 173 * KB, unit: KB, unitLabel: 'KB', note: 'Deferred modules still count toward the whole payload',
  },
  {
    id: 'all-js-raw', label: 'All offline JavaScript (raw)',
    actual: sumSizes(manifest.files.map(file => file.path), sizeOf),
    budget: 545 * KB, unit: KB, unitLabel: 'KB', note: '',
  },
  {
    id: 'tailwind-css',
    label: 'tailwind.css',
    actual: sizeOf('tailwind.css'),
    budget: 75 * KB,
    unit: KB,
    unitLabel: 'KB',
    note: '',
  },
  {
    id: 'sw-precache',
    label: `service-worker precache (${precache.count} entries)`,
    actual: precache.total,
    budget: 1.77 * MB,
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
