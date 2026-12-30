import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The Encounter and Protocols tabs, removed on 2026-12-30 (8.0.0).
const retiredTabs = ['src/Encounter.jsx','src/ProtectedProtocols.jsx','src/workspace-state.js','src/documentation-output.js','src/documentation-prompts.js',
  'src/encounter-clinical-review.js','src/encounter-details.js','src/encounter-inputs.js','src/encounter-overview.js','src/encounter-persistence.js','src/encounter-timeline.js','src/evidence-encounter.js',
  'src/institutional-protocols.js','src/institutional-protocols.local.example.js','src/ivt-hold.js','src/lucide-subset.js','src/management-guidance.js','src/pocket-cards.jsx','src/protocol-navigation.js','src/public-demo-guardrails.js','src/typed-date-time.js','src/use-current-time.js',
  ...['administered-dose','bp-cues','encounter-time','perfusion-documentation','reversal-dose','safety-items','safety-prefill','tia-readiness-documentation','timestamp','wake-up-documentation'].map(name => `src/clinical/${name}.js`),
  ...['AcuteTrialPrompt','CaseBar','EncounterDetails','EncounterOverview','EncounterTimeline','QuickReference','TiaReadiness','TimestampNowButton','TimestampOccurrence'].map(name => `src/components/${name}.jsx`), 'src/components/live-region.js',
  ...['citations','claims','guidelines','index','recommendations','schema','screener-prefill','topics'].map(name => `src/evidence/${name}.js`), 'src/guidelines/ich-2022.json'];
const retired = [...retiredTabs,'documents','src/education.jsx','src/teaching.jsx','src/teaching.js','src/simulators','src/views','src/reference-loader.js','src/deferred-reference-data.js','scripts/generate-pdfs.mjs','scripts/build-content-bundle.mjs'];
const failures = retired.filter(file => fs.existsSync(path.join(root,file))).map(file => `Retired module/asset remains: ${file}`);
const manifest = JSON.parse(fs.readFileSync(path.join(root,'app-assets.json')));
const graph = manifest.files.map(file => fs.readFileSync(path.join(root,file.path),'utf8')).join('\n');
for (const text of ['Education Gallery','EvdIcpSimulator','PupillometrySimulator','Generate teaching PDF','OpenAI API','API Key','afib_timing_protocol.png','tabpanel-encounter','mgmt-tabpanel-','Generate Pulsara summary','case-bar__item']) if (graph.includes(text)) failures.push(`Retired interface shipped: ${text}`);
for (const dir of ['chunks', 'assets']) {
  const walk = folder => fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(path.join(folder,entry.name)) : [path.relative(root,path.join(folder,entry.name)).split(path.sep).join('/')]);
  for (const file of walk(path.join(root,dir))) {
    if (dir === 'chunks' && !manifest.files.some(record => file === record.path || file === record.path+'.gz' || file === record.path+'.br')) failures.push(`Stale generated module: ${file}`);
    if (dir === 'assets' && !/^assets\/(fonts|splash)\//.test(file)) failures.push(`Teaching asset outside allowlist: ${file}`);
  }
}
for (const name of ['index.html','service-worker.js','manifest.json','llms.txt','llms-full.txt']) {
  const text = fs.readFileSync(path.join(root,name),'utf8');
  if (/documents\//.test(text) && name !== 'service-worker.js' && name !== 'llms.txt' && name !== 'llms-full.txt') failures.push(`Retired route/download advertised in ${name}`);
}
for (const file of fs.readdirSync(path.join(root,'data/guidelines'))) {
  const item = JSON.parse(fs.readFileSync(path.join(root,'data/guidelines',file)));
  if (item.data !== null || item._meta?.status !== 'retired') failures.push(`Old guideline endpoint is not explicitly retired: ${file}`);
}
if (failures.length) { failures.forEach(f => console.error(f)); process.exitCode=1; }
else console.log('Retirement guard PASS: modules/assets absent; complete generated graph and old JSON routes checked.');
