// Left atrial appendage closure has its own card since 2026-12-25, split from the AF prevention card. The grades, the 2026 trials and
// the antithrombotic options after the implant are pinned in ev-prevention-2026-10-21, evidence-2026-11-14 and r3-ev-prevrec-2026-10-22;
// this file checks the split itself: what each card holds, how they link, which sources they carry, and what a clinician's search opens.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { bottomLine, searchReference } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const pmids = record => record.sources.map(source => source.url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)?.[1]);
const text = card => [card.summary, ...card.atAGlance.flatMap(row => Object.values(row)), ...card.consider, card.caution].join('\n');
const row = (card, situation) => card.atAGlance.find(item => item.situation === situation);
const closure = topic('left-atrial-appendage-closure'), af = topic('af-prevention');

describe('left atrial appendage closure card', () => {
  it('follows the AF card in the same section and settings, and opens with who it is for', () => {
    expect(data.topics.indexOf(closure)).toBe(data.topics.indexOf(af) + 1);
    expect([closure.title, closure.category, closure.settings]).toEqual(['Left atrial appendage closure (LAAO)', af.category, af.settings]);
    expect(bottomLine(closure.summary)).toBe('Consider left atrial appendage closure in AF with a nonreversible contraindication to long-term anticoagulation (ACC/AHA 2023, 2a); in pooled trials it had more ischemic strokes than anticoagulation.');
    // secondary-prevention-2021-81 (I, B-R); pooled RCTs (PMID 42626769): ischemic stroke 3.2 vs 2.1%, RR 1.41 (1.04–1.91); certainty from PMID 42954691.
    expect(row(closure, 'After stroke or TIA, anticoagulation possible')).toMatchObject({ action: 'Anticoagulate; pooled trials had more ischemic strokes with closure (3.2 vs 2.1%)', grade: 'AHA 2021 · COR 1; 6 RCTs pooled, 2026' });
    expect(closure.summary).toContain('more ischemic strokes (RR 1.41, 95% CI 1.04–1.91; low certainty) but less nonprocedural major bleeding (6.2 vs 10.7%); any stroke, death and total major bleeding including procedural events were not significantly different');
    // SCAI/HRS 2025 (PMC12485513): recommendation 1.1, conditional, very low certainty.
    expect(row(closure, 'Anticoagulation contraindicated, closure vs no therapy').grade).toContain('SCAI/HRS 2025 · conditional, very low certainty');
    // ich-2026 section 8.1.3 (2b); aha-af-guideline-2023-50 (IIb), "may be considered".
    expect(row(closure, 'AF after ICH')).toMatchObject({ action: 'Closure is not well established against a DOAC; it may be considered when the risk of recurrent ICH is high, as in CAA', grade: 'AHA/ASA ICH 2026 · COR 2b; ACC/AHA 2023 · COR 2b' });
    // Breakthrough stroke (PMID 42796092): eight studies, 1,091 patients, 3.1% per year, no comparator; "in five studies >70% received oral anticoagulation ... at discharge".
    // WSO 2025 (PMC11951358): "uncertainty remains and this approach is currently being investigated in RCTs".
    expect(row(closure, 'Stroke despite anticoagulation')).toMatchObject({ action: 'Closure is unproven; RCTs are ongoing', grade: 'WSO 2025; 2026 review, no comparator · not graded' });
    expect(closure.consider[3]).toContain('(1,091 patients; no comparator; moderate or serious risk of bias; in 5 studies >70% were discharged on an anticoagulant), ischemic stroke occurred at 3.1% per year');
  });

  it('leaves the AF card with one pointer to closure and no closure trial', () => {
    expect(row(af, 'Long-term anticoagulation contraindicated')).toMatchObject({ grade: 'ACC/AHA 2023 · COR 2a; AHA 2021 · COR 2b' });
    expect(text(af)).not.toMatch(/CLOSURE-AF|CHAMPION-AF|ASAP-TOO|SIMPLAAFY|SCAI\/HRS|Watchman/);
    expect(af.recommendations.map(rec => rec.id)).toEqual(['secondary-prevention-2021-80', 'secondary-prevention-2021-81', 'secondary-prevention-2021-89']);
  });

  it('keeps the limits of the ablation trials on the AF card', () => {
    // STABLED (PMID 41770549): ablation 1-6 months after the stroke, HR 1.11 (0.62-2.01), deaths 2.8 vs 1.0 per 100 person-years.
    expect(af.consider[2]).toContain('all on edoxaban, underpowered; 5.6 vs 4.9 per 100 person-years; HR 1.11, 95% CI 0.62–2.01), with numerically more deaths (2.8 vs 1.0) and major bleeding (1.9 vs 0.6), both imprecise');
    // ALONE-AF (PMID 40886309): no arrhythmia "for at least 1 year after catheter ablation"; OCEAN (PMID 41211931): ablation "at least 1 year earlier".
    expect(af.consider[3]).toMatch(/^Stopping anticoagulation ≥1 year after successful ablation is not established after a stroke;/);
    expect(af.consider[3]).toContain('0.3% after stopping the DOAC vs 2.2% on it, mainly less bleeding');
    expect(af.consider[3]).toContain('0.31 on rivaroxaban vs 0.66 on aspirin per 100 patient-years, not significant');
  });

  it('attaches each source to the card that uses it', () => {
    // CLOSURE-AF, CHAMPION-AF, its review, SCAI/HRS, two pooled analyses, ASAP-TOO, SIMPLAAFY, breakthrough stroke, LAAOS III, OPTION.
    const moved = ['41849741', '41910347', '42747337', '41040442', '42626769', '42954691', '43018511', '42970643', '42796092', '33999547', '39555822'];
    expect(pmids(closure)).toEqual(expect.arrayContaining(moved));
    expect(pmids(af).filter(pmid => moved.includes(pmid))).toEqual([]);
    // ACC/AHA 2023, AHA 2021 and WSO 2025 support statements on both cards.
    for (const shared of ['38033089', '34024117', '39719823']) for (const card of [closure, af]) expect(pmids(card), card.id).toContain(shared);
    expect(pmids(closure)).toContain('43202381');
    expect(closure.sources.find(source => source.url === pubmed('38033089')).access).toContain('Recommendations -38 and -39 (percutaneous closure) and -50');
  });

  it('links to and from the AF and ICH recurrence cards', () => {
    const link = { label: 'Left atrial appendage closure', href: '#/evidence/left-atrial-appendage-closure' };
    for (const id of ['af-prevention', 'caa-ich-recurrence']) expect(topic(id).related, id).toContainEqual(link);
    expect(closure.related.map(item => item.href)).toEqual(['#/evidence/af-prevention', '#/evidence/caa-ich-recurrence', '#/tools/chadsvasc', '#/tools/has-bled']);
  });

  it('opens from the words a clinician types, in Evidence and in the global search', () => {
    const index = buildSearchIndex(data);
    for (const query of ['Watchman', 'Amulet', 'LAA', 'LAAO', 'LAAC', 'appendage', 'left atrial appendage closure', 'contraindication to anticoagulation', 'cannot take anticoagulation']) {
      expect(searchReference(data.topics, query)[0].id, query).toBe(closure.id);
      expect(searchIndex(index, query, Infinity).find(hit => hit.group === 'Evidence').id, query).toBe(`topic:${closure.id}`);
    }
    expect(searchReference(data.topics, 'device detected AF')[0].id).toBe('af-prevention');
  });
});
