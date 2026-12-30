// Three engineering findings from the 2026-12-26 review (ENGQ-6, ENGQ-8, ENGQ-9).
//
// ENGQ-6: global search shows 24 study rows — acronym, NCT, status, name, bedside summary — and reads
// no eligibility criteria. It used to get them by importing src/evidence/screenerTrials.js and the
// eligibility engine, which put the whole registry in the chunk the first Ctrl+K downloads on a visit
// the service worker has not taken over yet. These specs hold the search chunk to the projection and
// keep the projection honest against the registry it is taken from.
//
// ENGQ-8: the precache row of the asset-budget gate is raw bytes while the JavaScript rows are gzip,
// and it was labelled as what a first-time visitor downloads. The raw ceiling stays; the row now also
// reports the gzip figure, and this spec recomputes that figure from the service worker.
//
// ENGQ-9: benchmark_config.mjs was a standalone micro-benchmark at the repository root that nothing
// referenced, and a fifth unused script against REMAINING-WORK.md's recorded four.
import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEARCH_TRIALS } from '../src/evidence/search-trials.js';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { enrollmentLabel } from '../src/evidence/screener-eval.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KB = 1024, MB = 1024 * 1024;

describe('the Trials rows of global search are a projection, not the registry (ENGQ-6)', () => {
  it('reproduces every row the registry would have produced', () => {
    // The projection is maintained by hand, so this is the check that a registry edit — a new profile,
    // a renamed study, a status or local-activation change — was copied into it.
    expect(SEARCH_TRIALS).toHaveLength(screenerTrials.length);
    const expected = screenerTrials.map(trial => ({
      acronym: trial.acronym, nct: trial.externalMetadata?.nct, keywords: trial.externalMetadata?.registryAcronym,
      subtitle: [enrollmentLabel(trial), trial.exactFullStudyName].filter(Boolean).join(' · '),
      body: `${trial.exactFullStudyName} ${trial.conciseBedsideSummary}`
    }));
    expect(SEARCH_TRIALS.map(row => ({ ...row, keywords: row.keywords ?? undefined }))).toEqual(expected);
    // DISCOVERY's row carries the local label, so a search result never reads as the registry status.
    expect(SEARCH_TRIALS.find(row => row.acronym === 'DISCOVERY').subtitle)
      .toBe('Not enrolling locally (registry: recruiting) · Determinants of Incident Stroke Cognitive Outcomes and Vascular Effects on RecoverY');
  });

  it('keeps the registry and the eligibility engine out of the chunks the first search downloads', async () => {
    const result = await build({
      absWorkingDir: root,
      entryPoints: ['src/app.jsx'],
      outdir: 'unused-search-weight-test',
      bundle: true, splitting: true, format: 'esm', target: 'es2020',
      write: false, metafile: true, minify: true, charset: 'utf8',
      jsxFactory: 'createElement', inject: ['src/jsx-factory.js'],
      define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }
    });
    const outputs = result.metafile.outputs;
    const closure = (start) => {
      const seen = new Set();
      const visit = name => {
        if (seen.has(name)) return;
        seen.add(name);
        for (const dependency of outputs[name].imports) if (!dependency.external && dependency.kind !== 'dynamic-import') visit(dependency.path);
      };
      visit(start);
      return seen;
    };
    const chunkWith = input => Object.keys(outputs).find(name => Object.keys(outputs[name].inputs).includes(input));
    const initial = closure(Object.keys(outputs).find(name => outputs[name].entryPoint === 'src/app.jsx'));

    // What opening search costs: its own chunk plus every chunk it imports that the initial graph did
    // not already load. Before this change that was 177.7 KB raw (131.5 KB of it the registry chunk).
    const downloaded = [...closure(chunkWith('src/components/QuickSearch.jsx'))].filter(name => !initial.has(name));
    const inputs = new Set(downloaded.flatMap(name => Object.keys(outputs[name].inputs)));
    expect(inputs.has('src/evidence/search-trials.js')).toBe(true);
    for (const registry of ['src/evidence/screenerTrials.json', 'src/evidence/screenerTrials.js', 'src/evidence/screener-eval.js']) {
      expect(inputs.has(registry), `${registry} must not load with global search`).toBe(false);
    }
    const bytes = downloaded.reduce((sum, name) => sum + outputs[name].bytes, 0);
    expect(bytes).toBeLessThan(80 * KB);

    // The registry still ships: Trials reads the profiles themselves, and the criteria tables with them.
    expect(Object.keys(result.metafile.inputs)).toContain('src/evidence/screenerTrials.json');
    expect([...closure(chunkWith('src/components/TrialScreener.jsx'))].flatMap(name => Object.keys(outputs[name].inputs)))
      .toContain('src/evidence/screenerTrials.json');
  }, 120000);
});

describe('the precache row reports what a first visit transfers (ENGQ-8)', () => {
  it('prints a gzip figure beside the raw install size and keeps the 1.77 MB ceiling', () => {
    const report = JSON.parse(execFileSync(process.execPath, ['scripts/check-asset-budget.mjs', '--json'], { cwd: root, encoding: 'utf8' }));
    const precache = report.checks.find(check => check.id === 'sw-precache');
    expect(precache.budget).toBe(1.77 * MB);
    expect(precache.actual).toBeLessThanOrEqual(precache.budget);

    // Recomputed here from the worker itself: the install transfers about a third of its raw bytes,
    // because the JavaScript and JSON in it compress and the fonts and images do not.
    const source = readFileSync(path.join(root, 'service-worker.js'), 'utf8');
    // eslint-disable-next-line no-eval
    const assets = [...eval(source.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/)[1]), ...JSON.parse(source.match(/const APP_CHUNKS = (\[[\s\S]*?\]);/)[1])];
    let raw = 0, gzip = 0;
    for (const asset of assets) {
      const file = path.join(root, asset === './' ? 'index.html' : asset.replace(/^\.\//, ''));
      if (!existsSync(file)) continue;
      raw += statSync(file).size;
      gzip += gzipSync(readFileSync(file), { level: 9 }).length;
    }
    expect(precache.actual).toBe(raw);
    expect(precache.transfer).toBe(gzip);
    expect(raw / gzip).toBeGreaterThan(2.5);

    const printed = execFileSync(process.execPath, ['scripts/check-asset-budget.mjs'], { cwd: root, encoding: 'utf8' });
    expect(printed).toContain(`${(gzip / MB).toFixed(2)} MB gzip downloaded`);
    // The claim about a first visit now sits on the gzip figure, not on the raw one.
    expect(readFileSync(path.join(root, 'scripts/check-asset-budget.mjs'), 'utf8'))
      .toContain("note: 'raw install bytes; the gzip figure beside it is what a first-time visitor downloads before the app is offline-ready'");
  }, 60000);
});

describe('no unreferenced script sits at the repository root (ENGQ-9)', () => {
  it('keeps runnable scripts in scripts/ and the recorded unused list accurate', () => {
    // benchmark_config.mjs compared sequential and parallel loading of a config.local.json the app no
    // longer fetches; nothing imported or ran it.
    expect(readdirSync(root).filter(name => name.endsWith('.mjs'))).toEqual([]);
    expect(existsSync(path.join(root, 'benchmark_config.mjs'))).toBe(false);
    const recorded = readFileSync(path.join(root, 'REMAINING-WORK.md'), 'utf8')
      .split('\n').find(line => line.includes('Unused code (ENG-7, ENG-8)'));
    expect(recorded).toContain('four scripts (`codemod-v7.mjs`, `crop-assets.mjs`, `lighthouse-pwa.sh`, `review-responsive.mjs`)');
    expect(recorded).not.toContain('benchmark_config');
  });
});
