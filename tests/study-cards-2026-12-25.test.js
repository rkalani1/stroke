// Completed-study cards 57 to 111 and the source notes behind them, evidence review of 2026-12-25. Numbers come from the PubMed
// abstracts and PMC full texts named beside each check. "later" holds follow-up and pooled results; the primary result stays in "result".
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';

const data = readClinicalReference();
const study = id => data.studies.find(record => record.id === id);
const source = (record, pmid) => record.sources.find(item => item.url === `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
const records = JSON.parse(fs.readFileSync(new URL('../src/reference/study-sources.json', import.meta.url), 'utf8'));
const note = id => records.find(record => record.id === `study-source-${id}`).access;

describe('completed-study cards (2026-12-25 review)', () => {
  it('cites a follow-up source, not only the primary report, for every later result', () => {
    const followed = data.studies.filter(record => record.later);
    expect(followed.length).toBeGreaterThan(30);
    for (const record of followed) {
      const years = record.sources.slice(1).map(item => item.year);
      expect(years.length, record.id).toBeGreaterThan(0);
      for (const [year] of record.later.matchAll(/(?<![\d,.:/])(?:19|20)\d{2}(?![\d,%]|\.\d)/g)) expect(years, `${record.id} ${year}`).toContain(Number(year));
    }
  });

  it('sets the extended RESTART result beside the early one', () => {
    // PMID 34477823: recurrent ICH "22 of 268 participants (8.2%)" vs "25 of 268 participants (9.3%)", adjusted HR 0.87 (0.49–1.55).
    const card = study('restart');
    expect(card.headline).toContain('4 vs 9% over 2 years, 8 vs 9% over 3 (NS)');
    expect(card.result).toContain('12/268 (4%) versus 23/268 (9%)');
    expect(card.later).toContain('recurrent ICH was 8.2% versus 9.3% (adjusted HR 0.87; 95% CI 0.49–1.55)');
    expect(source(card, '34477823')).toMatchObject({ year: 2021, type: 'Report' });
  });

  it('names the trials that did not confirm a subgroup finding or a first positive result', () => {
    // ESCAPE-NEXT, PMID 39955119: "206 (45%)" vs "181 (46%)" with mRS 0–2, OR 0.97 (0.72–1.30).
    expect(study('escape-na1').limits).toContain('was not confirmed: ESCAPE-NEXT (Lancet 2025; 850 patients having thrombectomy without prior thrombolysis) found no benefit (mRS 0–2 45% versus 46%; OR 0.97, 95% CI 0.72–1.30)');
    // EAST, PMID 40973702: "89.7% (451/503)" vs "89.6% (441/492)".
    expect(study('tapis').limits).toContain('EAST (China; NIHSS 0–5; clopidogrel plus aspirin within 6 h after IVT; 995 analyzed) found no benefit (mRS 0–1 89.7 vs 89.6%)');
    // POST-TNK, PMID 39804681: "49.1% (132/269)" vs "44.1% (119/270)". BRETIS-TNK2, PMID 42995186: "40.0%" vs "46.8%".
    expect(study('angel-tnk').limits).toMatch(/neutral: POST-TNK .*49\.1% versus 44\.1%.* BRETIS-TNK2 .*40\.0% versus 46\.8%/);
    for (const [id, pmid] of [['escape-na1', '39955119'], ['tapis', '40973702'], ['angel-tnk', '39804681'], ['angel-tnk', '42995186']]) expect(source(study(id), pmid), pmid).toBeTruthy();
  });

  it('says which results were exploratory, stopped early or unbalanced', () => {
    // RESPECT 2013, PMID 23514286: HR 0.49 (0.22–1.11), "no significant benefit" by intention to treat.
    expect(study('respect').headline).toContain('(exploratory; 2013 primary analysis NS)');
    expect(study('respect').limits).toContain('was not significant (HR 0.49; 95% CI 0.22–1.11)');
    // MOST full text (PMC11528349): futility stop, maximum 1,200 patients, NIHSS ≥6, single-blind.
    expect(study('most').population).toContain('514 patients with NIHSS ≥6');
    expect(study('most').limits).toContain('Stopped early for futility (514 of a maximum 1,200 enrolled); single-blind');
    // HOPE full text (PMC13247842): exclusions, terminal ICA 7.0 vs 13.3%, median NIHSS 15 vs 17, serious adverse events 15.8 vs 12.0%.
    const hope = study('hope-post-evt-bp');
    expect(hope.population).toContain('Excluded: congestive heart failure, arterial dissection and residual stenosis ≥50%.');
    expect(hope.result).toContain('Serious adverse events 15.8% vs 12.0% (not significant).');
    expect(hope.limits).toContain('controls had more terminal ICA occlusions (13.3 vs 7.0%) and a higher median NIHSS (17 vs 15)');
    // AHA 2021 grades both procedures.
    expect(study('basis').limits).toContain('angioplasty and stenting not first-line, COR 3: Harm');
  });

  it('reports harm found in later analyses and in neutral trials of thrombolysis', () => {
    // MOST IVT-only cohort, PMID 41071964: mortality "3.4% with placebo, 14.3% for argatroban (p = 0.03), and 11.4% for eptifibatide (p = 0.02)".
    expect(study('most').later).toContain('mortality was higher: argatroban 14.3%, eptifibatide 11.4%, placebo 3.4%');
    // TEMPO-2 over age 80, PMID 41980227: mRS 0–1 "49 [46.2%] vs 61 [59.8%]", aRR 0.83 (0.72–0.97); post hoc.
    expect(study('tempo-2').later).toContain('Post hoc (Neurology 2026), the 208 patients older than 80 did worse with tenecteplase (mRS 0–1 46.2 vs 59.8%; aRR 0.83, 0.72–0.97)');
    // TEMPO-2 near occlusion, PMID 42734928 (PMC13573578): "Mortality at 90 days (6.5% vs 0%, P = .010)"; the authors call the results exploratory.
    expect(study('tempo-2').later).toContain('with near occlusion 90-day deaths were higher with tenecteplase (6.5 vs 0%; exploratory)');
    // BRETIS-TNK2 (PMC13743779): in-hospital death "11.5% (22/192) vs. 5.3% (10/188)", P = 0.035; at 90 days 18.4 vs 14.5%, P = 0.310.
    expect(study('angel-tnk').limits).toContain('more in-hospital deaths with tenecteplase (11.5% versus 5.3%); 90-day mortality did not differ significantly (18.4% versus 14.5%)');
  });
});

describe('source notes (2026-12-25 review)', () => {
  it('flags the corrections that PubMed lists', () => {
    for (const [id, pmid] of [['tempo-2', '38768626'], ['fastest', '41653933'], ['most', '40824660'], ['charm', '39577921'], ['reduce', '28902580'], ['basis', '39235816']]) {
      expect(source(study(id), pmid).access, id).toMatch(/(?:One correction is|Two corrections are) indexed/);
    }
    for (const id of ['charm', 'reduce']) expect(note(id), id).toContain('PubMed lists 1 correction or notice; check it before applying results.');
    // Correction texts read in PMC: PMC13695811, PMC13621256 and PMC12313783.
    for (const id of ['escape-next-year-1', 'late-window-ivt-meta-2026', 'sah-lp-audit-2025']) expect(note(id), id).toMatch(/ Correction \(.+\) read 2026-12-25: /);
  });

  it('does not call a paper unreviewed when a study card reports its outcomes', () => {
    const cited = new Set(data.studies.flatMap(record => record.sources.map(item => item.url)));
    expect(records.filter(record => cited.has(record.url) && /outcomes not reviewed here/i.test(record.access)).map(record => record.id)).toEqual([]);
  });
});
