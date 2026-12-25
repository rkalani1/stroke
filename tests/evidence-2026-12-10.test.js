// Evidence-tab currency and clarity update, 2026-12-10 (release 7.13.0). Numbers are quoted from primary
// records read on 2026-12-10: PubMed abstracts (PMIDs below), the US Sunharbo (asundexian) label
// (NDA 221291, revised 11/2026), the ClinicalTrials.gov API for NCT05702034 and the NINDS CAPTIVA release.
// New items postdate the guidelines they sit beside and carry no grade; no guideline class or level changes.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import { bottomLine, summarySentences } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const study = id => data.studies.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const LABEL = 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/221291Orig1s000lbl.pdf';

describe('evidence currency 2026-12-10', () => {
  it('validates on the review date', () => {
    expect(validateClinicalReference(data, { now: new Date('2026-12-25T23:59:59Z') })).toEqual([]);
  });

  it('states the asundexian US approval as labeled, and the LIBREXIA-STROKE result as a sponsor announcement', () => {
    // Label §1: "in combination with antiplatelet therapy ... recent noncardioembolic ischemic stroke (NIH Stroke Scale ≤15)
    // or high-risk transient ischemic attack"; §2.1 50 mg once daily; §2.5 not studied within 48 h before thrombolysis,
    // withheld ≥24 h after; §2.4 ≥24 h before elective procedures; §8.6 not recommended Child-Pugh B/C; §7.2 avoid
    // combined P-gp and strong CYP3A4 inducers. LIBREXIA-STROKE: topline miss announced December 2026, no event rates.
    const oceanic = study('oceanic-stroke');
    for (const phrase of ['US approval (November 2026, Sunharbo)', '50 mg once daily with antiplatelet therapy', 'NIHSS ≤15', 'withheld for at least 24 h after it',
      'not recommended in Child-Pugh B or C', 'combined P-gp and strong CYP3A4 inducers', 'Not approved for AF', 'LIBREXIA-STROKE; 12,523 participants) missed its primary end point', 'superiority not established (sponsor announcement, December 2026; no figures published)']) {
      expect(oceanic.limits).toContain(phrase);
    }
    expect(urls(oceanic)).toContain(LABEL);
    expect(oceanic.sources.find(source => source.title.startsWith('LIBREXIA-STROKE topline'))).toMatchObject({ type: 'Report', access: expect.stringMatching(/press release.*Not peer reviewed; no event rates given\./) });
    expect(oceanic.sources.find(source => source.url === LABEL)).toMatchObject({ type: 'Drug label', checkedAt: '2026-12-10' });
    expect(topic('research-adjuncts').summary).toContain('US-approved (November 2026) with antiplatelet therapy');
    expect(urls(topic('research-adjuncts'))).toContain(LABEL);
  });

  it('adds the ESUS individual-participant meta-analysis to the workup card', () => {
    // PMID 43063957 (Lancet Neurol 2026): 4 RCTs, 13,970 participants; recurrent stroke 4.6 vs 4.8 per 100 patient-years,
    // adjusted HR 0.94 (95% CI 0.78–1.14); left atrial enlargement subgroup "hypothesis-generating".
    const card = topic('stroke-workup');
    expect(card.summary).toContain('4.6 vs 4.8 per 100 patient-years with a DOAC vs aspirin (HR 0.94; 95% CI 0.78–1.14)');
    expect(urls(card)).toContain('https://pubmed.ncbi.nlm.nih.gov/43063957/');
  });

  it('adds PIPERS and the CAPTIVA rivaroxaban-arm stop to the sICAS card', () => {
    // PMID 43147541 (JAMA Neurol 2026): 1,460 patients; 1-month recurrence 3.2% vs 10.3%, HR 0.37 (0.23–0.59).
    const card = topic('sicas');
    expect(card.consider[1]).toContain('(3.2 vs 10.3%; HR 0.37, 95% CI 0.23–0.59); follow-up was 1 month');
    expect(card.consider[1]).toContain('(not graded)');
    expect(card.consider[2]).toContain('NINDS stopped the low-dose rivaroxaban-plus-aspirin arm in early 2026 (more safety events, futility)');
    expect(urls(card)).toEqual(expect.arrayContaining(['https://pubmed.ncbi.nlm.nih.gov/43147541/', 'https://www.ninds.nih.gov/news-events/news/press-releases/nih-halts-arm-clinical-trial-evaluating-potential-stroke-treatment']));
  });
});

describe('summary sentences (7.13.0 list rendering)', () => {
  it('splits every topic summary verbatim and rejoins it exactly', () => {
    for (const record of data.topics) {
      const parts = summarySentences(record.summary);
      expect(parts.length, record.id).toBeGreaterThan(0);
      expect(parts.join(' '), record.id).toBe(record.summary.trim().replace(/\s+/g, ' '));
      expect(parts[0], record.id).toBe(bottomLine(record.summary));
      for (const part of parts) expect(part.length, `${record.id}: ${part}`).toBeGreaterThan(24);
    }
  });
  it('keeps abbreviations, decimals and parenthetical sentences intact', () => {
    expect(summarySentences('Give 0.25 mg/kg (max 25 mg). Then reassess vs. baseline (e.g. NIHSS. Not here). Done now.'))
      .toEqual(['Give 0.25 mg/kg (max 25 mg).', 'Then reassess vs. baseline (e.g. NIHSS. Not here).', 'Done now.']);
    expect(summarySentences('')).toEqual([]);
  });
});
