// The acute ICH cards after the 2026 AHA/ASA ICH guideline (Stroke, published online December 17, 2026; PMID 43202381) replaced
// the 2022 edition. Classes and levels below were read on 2026-12-25 from AHA's two slide sets for the guideline: the nursing set
// gives class and level, the clinical set the class only ("Not stated"). The full text was not read.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine, recommendationLabels, referenceText, searchReference, summarySentences } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const coverage = JSON.parse(fs.readFileSync(new URL('../src/reference/coverage.json', import.meta.url), 'utf8'));
const guideline = id => coverage.find(record => record.id === id);
const cardText = card => [card.summary, ...(card.atAGlance || []).flatMap(row => Object.values(row)), ...card.consider, card.caution].join('\n');
const row = (id, situation) => topic(id).atAGlance.find(item => item.situation === situation);

const GRADES = {
  'ich-management': [
    ['ich-2026-4.1-sbp-140-220', '1', 'A'], ['ich-2026-4.1-sbp-over-220', '2a', 'B-NR'], ['ich-2026-4.1-large-severe-surgical', '2a', 'C-LD'],
    ['ich-2026-4.1-smooth-sustained', '2a', 'B-NR'], ['ich-2026-2.2-bundle', '1', 'B-R'], ['ich-2026-2.2-code-ich', '2a', 'C-EO'],
    ['ich-2026-4.2.1-stop-and-reverse', '1', 'C-LD'], ['ich-2026-4.2.1-reversal-60-min', '2a', 'C-LD'], ['ich-2026-6.2-postpone-48h', '2a', 'B-NR']],
  'ich-surgery': [
    ['ich-2026-5.1.1-lobar-mis', '1', 'Not stated'], ['ich-2026-5.1.3-lobar-craniotomy', '1', 'Not stated'], ['ich-2026-5.1.4-cerebellar', '1', 'Not stated'],
    ['ich-2026-4.3-transfer-hydrocephalus', '1', 'B-NR'], ['ich-2026-4.3-transfer-volume-ivh-infratentorial', '2a', 'B-NR'],
    ['ich-2026-5.1.2-evd-large-ivh', '1', 'B-NR'], ['ich-2026-5.1.1-deep-mis', '2b', 'Not stated'], ['ich-2026-5.2-deep-decompression', '2b', 'Not stated']],
  'ich-expansion-ivh': [
    ['ich-2026-5.1.2-evd-large-ivh', '1', 'B-NR'], ['ich-2026-5.1.2-evd-function', '2b', 'B-NR'], ['ich-2026-5.1.2-evd-lytic-72-h', '2a', 'B-R'],
    ['ich-2026-5.1.2-evd-lytic-48-h', '2b', 'B-R'], ['ich-2026-5.1.2-neuroendoscopy', '2b', 'C-LD'], ['ich-2026-5.1.2-active-lavage', '2b', 'C-LD']]
};
const ACUTE_CARDS = [...Object.keys(GRADES), 'imaging-follow-up', 'anticoagulant-labels', 'post-ivt-complications', 'acute-bp'];
const REPLACED = 'Points marked 2022 come from the edition replaced on December 17, 2026; we have not yet compared them with the 2026 full text.';

describe('acute ICH cards: 2026 AHA/ASA recommendations', () => {
  it.each(Object.entries(GRADES))('gives the class and level read in the slide sets, before the ESO/EANS items: %s', (id, grades) => {
    const recs = topic(id).recommendations;
    expect(recs.slice(0, grades.length).map(rec => [rec.id, rec.cor, rec.loe])).toEqual(grades);
    for (const rec of recs.slice(0, grades.length)) {
      expect(rec.source, rec.id).toMatch(/^AHA\/ASA ICH 2026 · §\d(?:\.\d)+(?:, §\d(?:\.\d)+)? · AHA slide set$/);
      expect(rec.source, rec.id).toContain(`§${rec.id.split('-')[2]}`);
    }
    // Each item can be copied or found alone, so it names its own patients.
    for (const rec of recs) expect(rec.text, rec.id).not.toMatch(/same patients/);
    expect(recs.slice(grades.length).every(rec => rec.id.startsWith('eso-ich-2025-'))).toBe(true);
  });

  it('uses one id, wording and grade for a 2026 recommendation wherever it appears', () => {
    const seen = new Map();
    for (const rec of data.topics.flatMap(card => card.recommendations || []).filter(item => item.id.startsWith('ich-2026-'))) {
      if (seen.has(rec.id)) expect(rec).toEqual(seen.get(rec.id));
      seen.set(rec.id, rec);
    }
    expect(seen.size).toBeGreaterThan(20);
    expect(new Set([...seen.values()].map(rec => rec.text)).size).toBe(seen.size);
  });

  it('shows no level of evidence, on screen or in copied text, when the slides give only the class', () => {
    expect(recommendationLabels({ cor: '1', loe: 'Not stated' })).toEqual({ cor: 'COR 1', loe: '', tone: 'cor-1' });
    expect(recommendationLabels({ cor: '3: No Benefit', loe: 'Not stated' })).toEqual({ cor: 'COR 3: No Benefit', loe: '', tone: 'cor-neutral' });
    expect(recommendationLabels({ cor: '1', loe: 'B-NR' }).loe).toBe('LOE B-NR');
    const copied = referenceText(topic('ich-surgery'));
    expect(copied).toContain('to improve function. (COR 1; AHA/ASA ICH 2026 · §5.1.1, §5.1.3 · AHA slide set)');
    expect(copied).not.toContain('Not stated');
    expect(topic('ich-surgery').caution).toContain('The AHA slides show no level of evidence for the lobar, deep, cerebellar and craniectomy recommendations.');
  });
});

describe('acute ICH cards: what a clinician reads first', () => {
  it('opens the first-hour card with the BP target and keeps the table to the first-hour decisions', () => {
    const card = topic('ich-management');
    expect(summarySentences(card.summary)).toHaveLength(6);
    expect(card.atAGlance.map(item => item.situation)).toEqual(['SBP 140–220', 'SBP >220 (mild to moderate ICH)', 'Reasons to lower more slowly: SBP >220, onset >6 h ago, volume >30 mL or chronic kidney disease',
      'BP floor', 'On an anticoagulant', 'Neurosurgery call and Code ICH goals, from ED arrival', 'Glucose and temperature', 'Limits on care']);
    // Section 4.1: 130–140 for SBP 140–220 (1, A); the same target is 2a, with no time given, for ≥30 mL, NIHSS ≥20 or surgery. Figure 2: any one criterion, more than 1 h.
    expect(row('ich-management', 'SBP 140–220')).toMatchObject({ action: '130–140 within 30–60 min of starting treatment; start as soon as possible, ideally within 6 h of onset', grade: 'AHA/ASA ICH 2026 · COR 1 (≥30 mL, NIHSS ≥20 or surgery: same target, 2a)' });
    expect(row('ich-management', 'SBP >220 (mild to moderate ICH)').action).toBe('Titrate to 130–140 more slowly, or keep the first drop under 30% (to about 160–180)');
    expect(card.atAGlance[2].action).toBe('Any one: take more than 1 h to reach 130–140. None: less than 1 h');
    // Section 2.2 Code ICH goals (2a, C-EO); section 6.2 (2a, B-NR).
    expect(row('ich-management', 'Neurosurgery call and Code ICH goals, from ED arrival').action).toBe('Imaging within 25 min; neurosurgical consultation, first BP drug and reversal within 60 min; SBP 130–140 within 30 min of the first drug');
    expect(row('ich-management', 'Limits on care')).toMatchObject({ action: expect.stringContaining('at least 48 h'), grade: 'AHA/ASA ICH 2026 · COR 2a' });
  });

  it('opens the surgery card with whom to call or transfer for, then the lobar criteria', () => {
    const card = topic('ich-surgery'), [first, second] = summarySentences(card.summary);
    expect(first).toBe(bottomLine(card.summary));
    expect(first).toBe('Call neurosurgery within 60 min of arrival, a Code ICH time goal (AHA/ASA ICH 2026, 2a for such a protocol); if your hospital has none, transfer patients with hydrocephalus (COR 1), IVH, infratentorial ICH or a supratentorial hematoma ≥20 mL (2a).');
    expect(second).toBe('Lobar ICH of 30–80 mL with a moderate to severe deficit, GCS 5–14, age <80 and baseline mRS 0–1: evacuate to improve function, by a minimally invasive approach within 24–48 h of onset or a stereotactically guided craniotomy within 24 h (both COR 1).');
    // The 2022 selection (2a, >20–30 mL and GCS 5–12, to lower mortality) is gone.
    expect(cardText(card)).not.toMatch(/GCS 5–12|MISTIE.*2a/);
  });

  it.each([['ICH BP', 'ich-management'], ['ICH blood pressure', 'ich-management'], ['BP target ICH', 'ich-management'], ['ICH glucose', 'ich-management'], ['code ICH', 'ich-management'], ['care bundle', 'ich-management'],
    ['ICH surgery', 'ich-surgery'], ['ICH transfer', 'ich-surgery'], ['IVH', 'ich-expansion-ivh'], ['hematoma expansion', 'ich-expansion-ivh']])('finds the right card first for "%s"', (query, id) => {
    expect(searchReference(data.topics, query)[0].id).toBe(id);
  });

  it('gives the ICH target on the pathway BP card and says that it was not set for post-thrombolysis bleeding', () => {
    expect(topic('acute-bp').atAGlance.at(-1)).toEqual({ situation: 'Spontaneous ICH, SBP 140–220', action: '130–140 within 30–60 min of starting treatment; details on the ICH card', grade: 'AHA/ASA ICH 2026 · COR 1' });
    expect(topic('post-ivt-complications').consider[2]).toContain('were set for spontaneous ICH, not for bleeding after thrombolysis');
    expect(topic('post-ivt-complications').related).toContainEqual({ label: 'ICH first-hour targets', href: '#/evidence/ich-management' });
  });

  it('keeps the complete 2022 vascular imaging sequence on the follow-up card (ich-2022-14 to -18 and -20)', () => {
    // Consecutive table rows; ich-2022-14 (CTA) and -17 (DSA after negative CTA and MRI/MRA) name the same age and location groups.
    const { atAGlance } = topic('imaging-follow-up'), start = atAGlance.findIndex(item => item.grade.startsWith('AHA/ASA 2022'));
    expect(atAGlance.slice(start, start + 4)).toEqual([
      { situation: 'Lobar ICH <70 y; deep or posterior fossa ICH <45 y, or 45–70 y without hypertension', action: 'CTA ± venography to look for a vascular cause', grade: 'AHA/ASA 2022 · COR 1' },
      { situation: 'ICH with a macrovascular cause suspected on CTA or MRA, or IVH without a parenchymal clot', action: 'DSA (catheter angiography)', grade: 'AHA/ASA 2022 · COR 1' },
      { situation: 'ICH with a negative CTA', action: 'MRI/MRA; if also negative, DSA for lobar ICH <70 y; deep or posterior fossa ICH <45 y, or 45–70 y without hypertension', grade: 'AHA/ASA 2022 · COR 2a' },
      { situation: 'ICH with a negative first DSA and no other cause found', action: 'Repeat DSA at 3–6 months may be reasonable', grade: 'AHA/ASA 2022 · COR 2b' }
    ]);
  });
});

describe('acute ICH cards: what still comes from the replaced 2022 edition', () => {
  it('states no 2022 BP, reversal, bundle or limits-on-care grade and no currency claim', () => {
    for (const id of ACUTE_CARDS) expect(cardText(topic(id)), id).not.toMatch(/AHA 2022|ich-2022-|postdates AHA|grades unchanged|not yet (?:been )?checked against it/i);
    // The only 2022 grades left on these cards: vascular imaging and lifesaving craniotomy.
    // One mark in the prose of each ICH card; on the follow-up card, the grades of its four vascular imaging rows.
    const marked = ACUTE_CARDS.flatMap(id => cardText(topic(id)).match(/[^.;:]*\(AHA\/ASA 2022[^)]*\)|^AHA\/ASA 2022 · COR .+$/gm)?.map(text => [id, text.trim()]) || []);
    expect(marked.map(([id]) => id)).toEqual(['ich-management', 'ich-surgery', 'ich-expansion-ivh', ...Array(4).fill('imaging-follow-up')]);
  });

  it('says once on each such card that the point has not been compared with the 2026 full text', () => {
    for (const id of ACUTE_CARDS) expect(topic(id).caution.split(REPLACED).length - 1, id).toBe(cardText(topic(id)).includes('AHA/ASA 2022') ? 1 : 0);
  });

  it('says only on the first-hour card that the example protocol still shows the 2022 range', () => {
    const sentence = 'The example ICH protocol on this site still shows the 2022 range (target 140, keeping 130–150).';
    expect(data.topics.filter(card => cardText(card).includes(sentence)).map(card => card.id)).toEqual(['ich-management']);
  });

  it('files each edition under the cards that use it and says how each was read', () => {
    const uses = pattern => data.topics.filter(card => pattern.test(`${cardText(card)}\n${(card.recommendations || []).map(rec => `${rec.id} ${rec.source}`).join('\n')}`)).map(card => card.id).sort();
    // "AHA 2022 statement" (in-hospital stroke) and "AHA 2022, 2026" (LV thrombus) are other AHA documents.
    const states2022 = uses(/AHA\/ASA (?:ICH )?2022|AHA 2022(?! statement|, 2026)/);
    expect([...guideline('ich-2022').topicIds].sort()).toEqual(states2022);
    for (const id of states2022) expect(topic(id).caution.split(REPLACED), id).toHaveLength(2);
    for (const id of uses(/AHA\/ASA ICH 2026/)) expect(guideline('ich-2026').topicIds, id).toContain(id);
    for (const id of ACUTE_CARDS) expect(guideline('ich-2026').topicIds, id).toContain(id);
    expect(guideline('ich-2022').access).toMatch(/^Replaced on December 17, 2026 by the 2026 edition \(PMID 43202381\)\./);
    expect(guideline('ich-2026')).toMatchObject({ url: 'https://pubmed.ncbi.nlm.nih.gov/43202381/', year: 2026, type: 'Guideline', checkedAt: '2026-12-25' });
    expect(guideline('ich-2026').access).toContain('the full text was not read');
    // The slide sets themselves are listed only on the first-hour card.
    const slides = card => card.sources.filter(source => source.url.startsWith('https://professional.heart.org/') && source.url.endsWith('.pptx'));
    expect(data.topics.filter(card => slides(card).length).map(card => [card.id, slides(card).length])).toEqual([['ich-management', 2]]);
  });
});
