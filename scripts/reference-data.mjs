import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';

// One projection for generation, validation and tests. The historical source
// crosswalk carries bibliographic/access context, never old recommendations.
export function readClinicalReference(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  const directory = path.join(root, 'src/reference');
  const read = name => JSON.parse(fs.readFileSync(path.join(directory, `${name}.json`), 'utf8'));
  const topics = ['acute-topics', 'clinic-topics', ...fs.readdirSync(directory).filter(name => /^expanded-.*\.json$/.test(name)).sort().map(name => name.slice(0, -5))].flatMap(read);
  const coverage = ['coverage', 'study-sources'].flatMap(name => fs.existsSync(path.join(directory, `${name}.json`)) ? read(name) : []);
  for (const entry of coverage) for (const topicId of entry.topicIds) {
    const topic = topics.find(record => record.id === topicId);
    if (!topic) throw Error(`Unknown coverage topic ${topicId} for ${entry.id}`);
    if (!topic.sources.some(source => source.url === entry.url)) {
      const { id, topicIds, ...source } = entry;
      topic.sources.push(source);
    }
  }
  return { topics, studies: read('studies'), calculators: calculatorDefinitions, changes: readRecentChanges(root) };
}

// "What changed" for the Evidence view: the newest CHANGELOG releases (version, date, title) and each top-level
// bullet's bold label and opening sentence, generated at build time so the list never drifts from the log.
export function readRecentChanges(root, limit = 8) {
  const file = path.join(root, 'CHANGELOG.md');
  if (!fs.existsSync(file)) return [];
  const plain = text => text.replace(/\*\*/g, '').replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
  const releases = [];
  let pending = '';
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const heading = /^## v(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2}) — (.+)$/.exec(line);
    if (heading) { if (releases.length === limit) break; pending = ''; releases.push({ version: heading[1], date: heading[2], title: plain(heading[3]), items: [] }); continue; }
    const bullet = /^- (.+)$/.exec(line), sub = /^ {2}- (.+)$/.exec(line);
    if (!releases.length || !(bullet || (sub && pending))) continue;
    const text = plain((bullet || sub)[1]);
    // A bold label with nested bullets takes its first nested bullet.
    if (bullet && /:$/.test(text)) { pending = text; continue; }
    const first = /^(.+?[.!?])(?:\s|$)/.exec(text)?.[1] || text, item = `${sub ? `${pending} ` : ''}${first}`;
    pending = '';
    if (releases.at(-1).items.length < 6) releases.at(-1).items.push(item.length > 260 ? `${item.slice(0, 257).replace(/\s+\S*$/, '')}…` : item);
  }
  return releases.filter(release => release.items.length || release.title);
}
