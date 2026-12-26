// A clinician types the word form that comes to mind: "statins", "screening", "thrombectomies",
// "anticoagulation". Each has to reach the same cards as the form the records use. Measured against
// the shipped reference data, so a card that is renamed or reworded shows up here.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeSearch, searchReference } from '../src/reference-search.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).data;
const reference = read('data/clinical-reference.json');
const trials = read('data/trials.json').studies;
const index = buildSearchIndex({ ...reference, trials });
const ids = query => searchIndex(index, query, 8).map(record => String(record.id).replace(/^topic:/, ''));
const topicIds = query => searchReference(reference.topics, query).map(topic => topic.id);

describe('one word form for the words a clinician types', () => {
  it.each([
    ['statins', 'statin'],
    ['thrombectomies', 'thrombectomy'],
    ['screening', 'screen'],
    ['screened', 'screen'],
    ['bleeding', 'bleed'],
    ['seizures', 'seizure'],
    ['aneurysms', 'aneurysm']
  ])('reads "%s" as "%s"', (typed, used) => {
    expect(normalizeSearch(typed)).toBe(used);
  });

  it('leaves words that only look like plurals or verb forms alone', () => {
    for (const word of ['nondisabling', 'imaging', 'analysis', 'status', 'class', 'needed', 'bless'])
      expect(normalizeSearch(word)).toBe(word);
  });

  it('finds the same cards whichever form is typed', () => {
    expect(topicIds('statins hemorrhage')).toEqual(topicIds('statin hemorrhage'));
    expect(topicIds('thrombectomies large core')).toEqual(topicIds('thrombectomy large core'));
    expect(topicIds('dysphagia screening')).toEqual(topicIds('dysphagia screen'));
  });
});

describe('the cards a question is about', () => {
  it('offers the dysphagia card for "dysphagia screening"', () => {
    expect(ids('dysphagia screening')).toContain('poststroke-dysphagia');
  });

  it('offers the CAA and ICH recurrence card for "statins hemorrhage"', () => {
    expect(ids('statins hemorrhage')).toContain('caa-ich-recurrence');
  });

  it('offers the endocarditis card for "endocarditis anticoagulation"', () => {
    expect(ids('endocarditis anticoagulation')).toContain('endocarditis');
  });

  it('reads "resumption" and "resume" as restarting', () => {
    for (const query of ['anticoagulation resumption after bleed', 'resume anticoagulation after bleed'])
      expect(ids(query).length).toBeGreaterThan(0);
  });

  it('still leads "restart ac" with the AF timing card', () => {
    expect(ids('restart ac')[0]).toBe('af-timing');
  });
});
