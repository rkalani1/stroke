import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
describe('browser module graph', () => {
  it('keeps reference code/data out of the initial graph and shares one React runtime', async () => {
    const result = await build({
      absWorkingDir: root,
      entryPoints: ['src/app.jsx'],
      outdir: 'unused-module-graph-test',
      bundle: true, splitting: true, format: 'esm', target: 'es2020',
      write: false, metafile: true, minify: true, charset: 'utf8',
      jsxFactory: 'createElement', inject: ['src/jsx-factory.js'],
      define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }
    });
    const outputs = result.metafile.outputs;
    const initial = new Set();
    const visit = name => {
      if (initial.has(name)) return;
      initial.add(name);
      for (const dependency of outputs[name].imports) if (!dependency.external && dependency.kind !== 'dynamic-import') visit(dependency.path);
    };
    visit(Object.keys(outputs).find(name => outputs[name].entryPoint === 'src/app.jsx'));
    const initialInputs = new Set([...initial].flatMap(name => Object.keys(outputs[name].inputs)));
    for (const deferred of ['src/education.jsx', 'src/evidence/completedTrials.js', 'src/guideline-library.js', 'content/search-index.json']) {
      expect(initialInputs.has(deferred), `${deferred} must load only on request`).toBe(false);
      expect(Object.keys(result.metafile.inputs), `${deferred} must be absent from the entire shipped graph`).not.toContain(deferred);
    }
    for (const deferred of ['src/Tools.jsx','src/Fte.jsx','src/bedside-calculators.js','src/components/QuickSearch.jsx','src/Reference.jsx','src/reference-search.js','src/components/InstallAppButton.jsx','src/Trials.jsx','src/components/TrialScreener.jsx','src/components/EligibilityTables.jsx','src/evidence/screenerTrials.json']) {
      expect(initialInputs.has(deferred)).toBe(false);
      expect(Object.keys(result.metafile.inputs)).toContain(deferred);
    }
    expect([...initialInputs].filter(name => name.startsWith('src/guidelines/'))).toEqual([]);
    const reactCopies = Object.values(outputs).filter(output => Object.keys(output.inputs).some(input => /node_modules\/react\/cjs\/react\.production\.min\.js$/.test(input)));
    expect(reactCopies).toHaveLength(1);
    expect(Object.keys(result.metafile.inputs)).toContain('src/design/sw-controller.js');
  });
});
