// The Evidence projection, checked at its two seams (review of 2026-12-26):
// REF-01 the "What changed" feed against the committed CHANGELOG — a bullet's continuation lines
// belong to the bullet, a bold label heads its whole group, and nothing is published cut
// mid-sentence without the mark that says so;
// REF-02 the coverage/study-sources registry merged into a topic card that already lists the same
// URL — the card keeps its own note and still carries the registry's correction or notice.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeAccessNotes, readClinicalReference, readRecentChanges } from '../scripts/reference-data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = readClinicalReference(root);
const topic = id => data.topics.find(record => record.id === id);
const source = (id, pmid) => topic(id).sources.find(item => item.url === `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
const NOTICE = /\b(?:corrections?|notices?|errat(?:um|a)|retracted|retractions?|expressions? of concern)\b/i;

describe('"What changed" release notes (REF-01)', () => {
  const releases = readRecentChanges(root);
  const whole = readRecentChanges(root, Infinity);
  const items = releases.flatMap(release => release.items);

  it('publishes nothing cut mid-sentence without an ellipsis', () => {
    expect(items.length).toBeGreaterThan(0);
    // Every entry of the published window, and of the log behind it, closes a sentence or ends with
    // the mark that says it was shortened. (The synthetic log below fixes which of the two.)
    for (const item of whole.flatMap(release => release.items)) expect(item, item).toMatch(/[.!?…]$/);
    // Nothing in the window reads as cut today: each of these is a whole sentence.
    for (const item of items) expect(item, item).toMatch(/[.!?]$/);
    expect(releases).toEqual(whole.slice(0, 8));
  });

  it('reads a wrapped bullet to the end of its first sentence', () => {
    // 7.19.0: the advisory entry stopped at "all of them in" (92 characters) before this fix.
    const release = whole.find(entry => entry.version === '7.19.0');
    expect(release.items[1]).toBe('The seven npm advisories are gone (three critical, one high, three moderate), all of them in development tooling: vitest 2 → 5 and esbuild 0.24 → 0.28.');
    const log = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
    // Each entry is the opening of a bullet that the log really holds, continuation lines joined.
    const flat = log.replace(/\s+/g, ' ').replace(/\*\*/g, '').replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    for (const item of items) {
      const opening = item.replace(/…$/, '').replace(/\s+/g, ' ');
      if (/^[A-Z][^:]*:\s/.test(opening) && !flat.includes(opening)) continue; // a group label joined to its nested bullet
      expect(flat, item).toContain(opening);
    }
  });

  it('keeps a bold label on every nested bullet of its group and ends at a blank line', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stroke-changelog-'));
    try {
      fs.writeFileSync(path.join(directory, 'CHANGELOG.md'), [
        '# CHANGELOG',
        '',
        '## v9.0.0 — 2026-12-26 — A synthetic release',
        '',
        '- **A wrapped bullet** that runs past the end of its first',
        '  line and only then closes its sentence. A second sentence is dropped.',
        '- **A label with nested bullets:**',
        '  - the first nested bullet.',
        '    - a more deeply indented bullet.',
        '  - the third nested bullet.',
        '- A bullet with no closing punctuation',
        '',
        '  Prose after a blank line is not part of it.',
        '',
        '## v8.9.0 — 2026-12-25 — The release below it',
        '',
        '- Still read after the one above.',
        ''
      ].join('\n'), 'utf8');
      const [release, below] = readRecentChanges(directory);
      expect(release.items).toEqual([
        'A wrapped bullet that runs past the end of its first line and only then closes its sentence.',
        'A label with nested bullets: the first nested bullet.',
        'A label with nested bullets: a more deeply indented bullet.',
        'A label with nested bullets: the third nested bullet.',
        'A bullet with no closing punctuation…'
      ]);
      expect(below.items).toEqual(['Still read after the one above.']);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe('registry notes merged into a topic card that lists the same source (REF-02)', () => {
  it('keeps the card\'s own note and adds the correction the registry names', () => {
    expect(mergeAccessNotes('Primary abstract re-read via PubMed 2026-12-25.', 'PubMed bibliographic record checked; summarized in its study card. PubMed lists 1 correction or notice; check it before applying results.'))
      .toBe('Primary abstract re-read via PubMed 2026-12-25. PubMed lists 1 correction or notice; check it before applying results.');
    // Nothing else of the registry note joins the card: the card's own account of the source stands.
    expect(mergeAccessNotes('Primary abstract read 2026-12-25.', 'NLM title, PMID and DOI checked; full recommendations not reviewed. Interpret with newer evidence.'))
      .toBe('Primary abstract read 2026-12-25.');
    // A correction the card already names by its identifier is not repeated.
    expect(mergeAccessNotes('Correction 42507798 changes a labetalol dose that is not used here.', 'Indexed correction(s) 42507798 not reconciled.'))
      .toBe('Correction 42507798 changes a labetalol dose that is not used here.');
    // Nor is one the card already reports in its own words, where neither names an identifier.
    expect(mergeAccessNotes('Indexed correction notices not reconciled.', 'PubMed lists 2 corrections or notices; check them before applying results.'))
      .toBe('Indexed correction notices not reconciled.');
  });

  it('carries the correction notice on all ten cards that wrote their own note for the same source', () => {
    // The 2021 secondary prevention guideline (correction 34181456), the 2023 SAH guideline
    // (38011240) and OPTIMAS on the AF timing card, each previously dropped.
    const guideline = 'https://pubmed.ncbi.nlm.nih.gov/34024117/';
    for (const id of ['pfo', 'sicas', 'dissection', 'af-prevention', 'lipid-management', 'bp-prevention', 'antiphospholipid-syndrome', 'left-atrial-appendage-closure']) {
      const note = topic(id).sources.find(item => item.url === guideline).access;
      expect(note, id).toContain('Correction 34181456 concerns the PFO summary, a diagnostic figure and an acronym, not the recommendation tables.');
      expect(note, id).toContain('reconciled against the full guideline PDF (2026-09-30)');
    }
    expect(source('sah-critical-care', '37212182').access).toContain('Correction 38011240 (Stroke 2023;54:e516) is indexed; its body was not re-read.');
    expect(source('af-timing', '39491870').access).toBe('Primary abstract re-read via PubMed 2026-12-25. PubMed lists 1 correction or notice; check it before applying results.');
  });

  it('never repeats a registry sentence a card already carries', () => {
    const read = name => JSON.parse(fs.readFileSync(path.join(root, 'src/reference', `${name}.json`), 'utf8'));
    const registry = [...read('coverage'), ...read('study-sources')];
    for (const entry of registry) for (const id of entry.topicIds) {
      const note = topic(id).sources.find(item => item.url === entry.url);
      expect(note, `${id} ${entry.id}`).toBeTruthy();
      for (const sentence of (entry.access.match(/[^.!?]+[.!?]+/g) || []).filter(part => NOTICE.test(part))) {
        expect(note.access.split(sentence.trim()).length - 1, `${id} ${entry.id}`).toBeLessThan(2);
      }
      expect(note.access, `${id} ${entry.id}`).not.toMatch(/\s{2,}|^\s|\s$/);
    }
  });
});
