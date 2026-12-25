import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';
import { atomicWriteFile } from './atomic-write.mjs';
import { runClinicalClaimCheck } from './check-clinical-claims.mjs';
import { projectClinicalClaims, projectProtocolEvidence } from './browser-evidence-projection.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Public-demo gating is decided at build time (see src/build-flags.js). The
// default build — the one committed and deployed to GitHub Pages — is always a
// synthetic public demo. Only an explicit STROKE_BUILD_TARGET=private produces a
// bundle that can leave demo mode, and it must never be committed to main.
const buildTarget = (process.env.STROKE_BUILD_TARGET || 'public').toLowerCase();
if (!['public', 'private'].includes(buildTarget)) {
  throw new Error(`STROKE_BUILD_TARGET must be "public" or "private" (got "${buildTarget}")`);
}
const publicDemoBuild = buildTarget !== 'private';
const outfile = process.env.STROKE_BUILD_OUTFILE || 'app.js';
const entryFile = path.resolve(root, outfile);
const outdir = path.dirname(entryFile);
const relativeOutput = path.relative(root, entryFile);
if (!publicDemoBuild && !relativeOutput.startsWith(`..${path.sep}`) && !path.isAbsolute(relativeOutput)) {
  throw new Error('Refusing to write a private (non-demo) build inside the deployed tree; set STROKE_BUILD_OUTFILE to a path outside the deployed tree.');
}
const clinicalReview = runClinicalClaimCheck(root);
if (!clinicalReview.ok) {
  throw new Error('Clinical claim review must pass before publishing browser modules:\n' + clinicalReview.findings
    .map(item => `[${item.severity}] ${item.code}: ${item.message}\n  ${item.affected.join('\n  ')}`).join('\n'));
}

const result = await build({
  plugins: [{ name: 'canonical-browser-evidence', setup(builder) {
    builder.onLoad({ filter: /[/\\]clinical[/\\]claims\.json$/ }, async ({ path: source }) => ({
      contents: JSON.stringify(projectClinicalClaims(JSON.parse(await fs.readFile(source, 'utf8')))), loader: 'json'
    }));
    builder.onLoad({ filter: /[/\\]evidence-encounter\.js$/ }, async () => {
      const canonicalEvidence = await import('../src/evidence/index.js');
      const browserEvidence = projectProtocolEvidence(canonicalEvidence);
      return { contents: `const data=${JSON.stringify(browserEvidence)};
        export const recommendations=data.recommendations;
        const claims=new Map(data.claims.map(record=>[record.id,record]));
        export const resolveClaimsWithCitations=(ids=[])=> (ids || []).map(id=>claims.get(id)).filter(Boolean);
        export const citationLink=${canonicalEvidence.citationLink.toString()};`,
      loader: 'js', resolveDir: path.join(root, 'src')
      };
    });
  } }],
  absWorkingDir: root,
  // Chunk hashes include input paths: a symlinked or junctioned node_modules (a git worktree,
  // another checkout) must name the same chunks as a real one.
  preserveSymlinks: true,
  entryPoints: [{ in: 'src/app.jsx', out: path.basename(entryFile, '.js') }],
  bundle: true,
  format: 'esm',
  splitting: true,
  // Native Object.hasOwn and other current browser APIs already set a newer
  // runtime floor. Preserve compact optional chaining/nullish syntax instead
  // of expanding it to ES2018 shims; this does not polyfill browser APIs.
  target: 'es2020',
  minify: true,
  jsxFactory: 'createElement',
  inject: [path.join(root, 'src/jsx-factory.js')],
  charset: 'utf8', // Preserve native clinical symbols without redundant ASCII escapes.
  outdir,
  chunkNames: 'chunks/[name]-[hash]',
  metafile: true,
  write: false,
  define: { __STROKE_BUILD_PUBLIC_DEMO__: JSON.stringify(publicDemoBuild) },
  logLevel: 'info'

});

const retiredInputs = Object.keys(result.metafile.inputs).filter(file => /(?:education|teaching|simulators|reference-loader|deferred-reference|completedTrials|activeTrials|patient-store)/i.test(file));
if (retiredInputs.length) throw new Error('Retired production dependencies: ' + retiredInputs.join(', '));
const packageJson = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const outputs = result.metafile.outputs;
const entryOutput = Object.keys(outputs).find(name => path.resolve(root, name) === entryFile);
if (!entryOutput) throw new Error('Browser entry is missing from build output');
const initial = new Set();
function visit(name) {
  if (initial.has(name)) return;
  initial.add(name);
  for (const dependency of outputs[name].imports) {
    if (!dependency.external && dependency.kind !== 'dynamic-import') visit(dependency.path);
  }
}
visit(entryOutput);
const relativeAsset = name => path.relative(outdir, path.resolve(root, name)).split(path.sep).join('/');
const manifest = {
  schemaVersion: 1,
  appVersion: packageJson.version,
  buildTarget,
  entry: relativeAsset(entryOutput),
  initial: [...initial].map(relativeAsset).sort(),
  files: result.outputFiles.map(file => ({
    path: path.relative(outdir, file.path).split(path.sep).join('/'),
    bytes: file.contents.byteLength,
    gzipBytes: gzipSync(file.contents, { level: 9 }).byteLength,
    sha256: createHash('sha256').update(file.contents).digest('hex')
  })).sort((a, b) => a.path.localeCompare(b.path))
};
const manifestPath = path.join(outdir, 'app-assets.json');
const shellPath = path.join(root, 'index.html');
let nextShell = null;
if (entryFile === path.join(root, 'app.js')) {
  const shell = await fs.readFile(shellPath, 'utf8');
  const marker = /<!-- BEGIN GENERATED INITIAL MODULE PRELOADS -->[\s\S]*?<!-- END GENERATED INITIAL MODULE PRELOADS -->/;
  if (!marker.test(shell)) throw new Error('Generated initial-module preload marker is missing from index.html');
  // Only static dependencies are needed before Encounter can render. Lazy
  // surfaces stay deferred, and each build replaces obsolete hashed URLs.
  const links = manifest.initial.filter(file => file !== manifest.entry).map(file => `  <link rel="modulepreload" href="${file}">`);
  nextShell = shell.replace(marker, ['<!-- BEGIN GENERATED INITIAL MODULE PRELOADS -->', ...links, '  <!-- END GENERATED INITIAL MODULE PRELOADS -->'].join('\n'));
}
let previous = null;
try { previous = JSON.parse(await fs.readFile(manifestPath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
// Write dependencies first, then the entry. A failed build never advertises
// missing chunks, and the worker publishes the complete new list last.
for (const file of [...result.outputFiles].sort((a, b) => Number(a.path === entryFile) - Number(b.path === entryFile))) {
  await atomicWriteFile(file.path, file.contents);
}
await atomicWriteFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
if (nextShell !== null) await atomicWriteFile(shellPath, nextShell);
if (entryFile === path.join(root, 'app.js')) {
  const workerPath = path.join(root, 'service-worker.js');
  const worker = await fs.readFile(workerPath, 'utf8');
  const marker = /\/\/ BEGIN GENERATED APP CHUNKS[\s\S]*?\/\/ END GENERATED APP CHUNKS/;
  if (!marker.test(worker)) throw new Error('Generated chunk marker is missing from service-worker.js');
  const chunks = manifest.files.filter(file => file.path !== manifest.entry).map(file => `./${file.path}`);
  const validationMarker = /\/\/ BEGIN GENERATED REFERENCE VALIDATION[\s\S]*?\/\/ END GENERATED REFERENCE VALIDATION/;
  if (!validationMarker.test(worker)) throw new Error('Generated reference-validation marker is missing from service-worker.js');
  const validation = await build({
    absWorkingDir: root, bundle: true, write: false, minify: true, target: 'es2020',
    format: 'iife', globalName: 'ReferenceValidation',
    stdin: { resolveDir: root, contents: "export { validReferenceData } from './src/reference-search.js';" },
  });
  // The worker checks every staged file against this table at install, so a partly
  // propagated deploy (same-name app.js, index.html, tailwind.css or data from another
  // release) cannot be installed. Hash the files as they now stand on disk: tailwind.css and
  // data/ come from earlier build steps and index.html was written above. The worker does
  // not precache itself, so its own bytes are never part of the table.
  const hashMarker = /\/\/ BEGIN GENERATED PRECACHE SHA256[\s\S]*?\/\/ END GENERATED PRECACHE SHA256/;
  if (!hashMarker.test(worker)) throw new Error('Generated precache-checksum marker is missing from service-worker.js');
  const coreSource = worker.match(/const CORE_ASSETS = (\[[\s\S]*?\]);/);
  if (!coreSource) throw new Error('CORE_ASSETS is missing from service-worker.js');
  const precache = [...vm.runInNewContext(`(${coreSource[1]})`), ...chunks];
  const precacheSha256 = {};
  for (const asset of precache) {
    if (!/^\.\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]*$/.test(asset)) throw new Error(`Unexpected precache path ${asset}`);
    const file = path.join(root, asset === './' ? 'index.html' : asset.slice(2));
    precacheSha256[asset] = createHash('sha256').update(await fs.readFile(file)).digest('hex');
  }
  const nextWorker = worker.replace(marker, () => '// BEGIN GENERATED APP CHUNKS\nconst APP_CHUNKS = ' + JSON.stringify(chunks, null, 2) + ';\n// END GENERATED APP CHUNKS')
    .replace(hashMarker, () => '// BEGIN GENERATED PRECACHE SHA256\nconst PRECACHE_SHA256 = ' + JSON.stringify(precacheSha256, null, 2) + ';\n// END GENERATED PRECACHE SHA256')
    .replace(validationMarker, () => '// BEGIN GENERATED REFERENCE VALIDATION\n' + validation.outputFiles[0].text.trim() + '\n// END GENERATED REFERENCE VALIDATION');
  new vm.Script(nextWorker, { filename: 'service-worker.js' });
  await atomicWriteFile(workerPath, nextWorker);
}
// Only previous generated hashed chunks may be removed. No other asset tree
// is touched, including when building an isolated/private candidate.
for (const file of previous?.files || []) {
  if (/^chunks\/[A-Za-z0-9_-]+-[A-Z0-9]+\.js$/.test(file.path) && !manifest.files.some(next => next.path === file.path)) {
    for (const suffix of ['', '.gz', '.br']) await fs.rm(path.join(outdir, file.path + suffix), { force: true });
  }
}
console.log(`Browser modules: ${manifest.initial.length} initial / ${manifest.files.length} offline; manifest ${path.relative(root, manifestPath)}`);
