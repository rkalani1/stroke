import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';

// A correction or notice is a caution to act on, so a registry note never loses one because a card
// carries its own note for the same source. Each sentence of the registry note that names a
// correction joins the card's note unless the card already carries it: by the PubMed identifiers the
// sentence names, or, where it names none, by the card naming a correction or notice of its own.
const NOTICE = /\b(?:corrections?|notices?|errat(?:um|a)|retracted|retractions?|expressions? of concern)\b/i;
const sentences = text => text.match(/[^.!?]+[.!?]+/g)?.map(part => part.trim()) || (text.trim() ? [text.trim()] : []);
const identifiers = text => text.match(/\b\d{7,8}\b/g) || [];
export function mergeAccessNotes(inline = '', registry = '') {
  const carried = sentence => identifiers(sentence).length
    ? identifiers(sentence).every(id => inline.includes(id))
    : NOTICE.test(inline);
  const added = sentences(registry).filter(sentence => NOTICE.test(sentence) && !inline.includes(sentence) && !carried(sentence));
  return [inline, ...added].filter(Boolean).join(' ');
}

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
    const inline = topic.sources.find(source => source.url === entry.url);
    if (!inline) { const { id, topicIds, ...source } = entry; topic.sources.push(source); }
    // The card's own account of the source stands; the registry's correction notice joins it.
    else inline.access = mergeAccessNotes(inline.access, entry.access);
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
  // A bullet runs to the next bullet, heading or blank line: its continuation lines are part of its
  // text, so the opening sentence is read from the whole bullet and never cut at a line break. A
  // bold label ending in a colon heads a group, and every nested bullet of that group carries it.
  let pending = '', buffer = null, nested = false;
  const take = () => {
    const text = buffer;
    buffer = null;
    if (text === null) return;
    if (!nested && /:$/.test(text)) { pending = text; return; }
    const release = releases.at(-1);
    if (!release || (nested && !pending) || release.items.length >= 6) return;
    const first = /^(.+?[.!?])(?:\s|$)/.exec(text)?.[1] || text;
    const whole = `${nested ? `${pending} ` : ''}${first}`;
    const item = whole.length > 260 ? `${whole.slice(0, 257).replace(/\s+\S*$/, '')}…` : whole;
    // Nothing is published mid-sentence without the mark that says it is cut.
    release.items.push(/[.!?…]$/.test(item) ? item : `${item}…`);
  };
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const heading = /^## v(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2}) — (.+)$/.exec(line);
    if (heading) {
      take();
      if (releases.length === limit) break;
      pending = '';
      releases.push({ version: heading[1], date: heading[2], title: plain(heading[3]), items: [] });
      continue;
    }
    const bullet = /^- (.+)$/.exec(line), sub = /^ {2,}- (.+)$/.exec(line);
    if (bullet || sub) {
      take();
      nested = Boolean(sub);
      if (bullet) pending = '';
      buffer = plain((bullet || sub)[1]);
      continue;
    }
    // An indented line continues the bullet above it; a blank line or flush prose ends it.
    if (buffer !== null && /^\s+\S/.test(line)) buffer = `${buffer} ${plain(line)}`;
    else take();
  }
  take();
  return releases.filter(release => release.items.length || release.title);
}
