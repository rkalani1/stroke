// Vascular and mechanism cards, evidence review of 2026-12-25. Grades come from the archived guideline transcriptions
// (AHA/ASA 2021 and 2024, ACC/AHA 2023, ESC 2023, ESO 2022–2024) or, where only an abstract is readable, from PubMed (SNIS 2026,
// PMID 43212077). The 2026 AHA/ASA ICH guideline (PMID 43202381) is quoted from the AHA slide sets; its full text was not read.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const grades = id => Object.fromEntries(topic(id).recommendations.map(rec => [rec.id, [rec.cor, rec.loe]]));

describe('vascular evidence cards (2026-12-25 review)', () => {
  it('quotes the added AHA/ASA 2021 recommendations with their archived grades', () => {
    // secondary-prevention-2021-121 (IIa, B-R, p. 54); -138 (I, C-LD), -139 (IIa, C-EO), -140 (IIb, C-LD), p. 62.
    expect(grades('antiphospholipid-syndrome')).toEqual({ 'secondary-prevention-2021-120': ['1', 'B-NR'], 'secondary-prevention-2021-122': ['2a', 'C-LD'],
      'secondary-prevention-2021-121': ['2a', 'B-R'], 'secondary-prevention-2021-123': ['3: Harm', 'B-R'] });
    expect(grades('fibromuscular-dysplasia')).toEqual({ 'secondary-prevention-2021-138': ['1', 'C-LD'], 'secondary-prevention-2021-139': ['2a', 'C-EO'],
      'secondary-prevention-2021-140': ['2b', 'C-LD'] });
    expect(bottomLine(topic('fibromuscular-dysplasia').summary)).toContain('antiplatelet therapy, BP control and lifestyle modification (AHA 2021, COR 1)');
  });

  it('answers the antithrombotic question first where omission could harm', () => {
    // aha-af-guideline-2023-29 (III: Harm, B-R).
    expect(topic('af-prevention').atAGlance).toContainEqual({ situation: 'Antiplatelets, when the patient can be anticoagulated', action: 'Do not routinely add an antiplatelet without active coronary disease or a recent stent; no aspirin ± clopidogrel in place of anticoagulation', grade: 'AHA 2026 · COR 3: Harm; ACC/AHA 2023 · COR 3: Harm' });
    // ESC 2023 section 12.11 and Table 22 (I, C; IIa, C); Table 13 (I, B; IIa, B; I, C); Table 17 (IIa, C) for the unstable patient with ICH.
    const endocarditis = topic('endocarditis');
    // Table rows since the density pass of the same day.
    expect(endocarditis.consider[0]).toBe('Do not start an antiplatelet or anticoagulant for endocarditis itself.');
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'ICH on an antiplatelet or anticoagulant', action: 'Interrupt the drug; with a mechanical valve, consider restarting unfractionated heparin as soon as possible after multidisciplinary discussion', grade: 'ESC 2023 · class I; restart class IIa' });
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'Suspected infective aneurysm', action: 'CTA or MRA, then catheter angiography if these are negative but suspicion persists', grade: 'ESC 2023 · class I; angiography class IIa' });
    expect(endocarditis.consider[1]).toContain('large, ruptured or growing despite optimal antibiotics: endovascular or neurosurgical treatment (ESC 2023, class I)');
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'ICH, unstable: heart failure, uncontrolled infection or persistent high embolic risk', action: 'Consider urgent or emergency surgery after weighing the prospect of meaningful neurologic recovery', grade: 'ESC 2023 · class IIa' });
    // SPS3 antiplatelet arm (PMID 22931315): 2.5 vs 2.7% per year; major hemorrhage 2.1 vs 1.1% per year; deaths HR 1.52 (1.14–2.04).
    expect(topic('lacunar-small-vessel').caution).toContain('raised major hemorrhage (2.1 vs 1.1% per year) and death (HR 1.52, 95% CI 1.14–2.04)');
    // SPS3 reports its BP and antiplatelet arms in separate papers (PMID 23726159 and 22931315); the card uses both.
    expect(urls(topic('lacunar-small-vessel'))).toEqual(expect.arrayContaining([pubmed('23726159'), pubmed('22931315')]));
    // The collapsed antiphospholipid row names the drug, the target and the drug to avoid (secondary-prevention-2021-121, -122 and -123).
    expect(bottomLine(topic('antiphospholipid-syndrome').summary)).toBe('After ischemic stroke or TIA with confirmed antiphospholipid syndrome (APS), warfarin at INR 2–3 is reasonable (AHA 2021, 2a); rivaroxaban is harmful in triple-positive APS with prior thrombosis (COR 3: Harm).');
    // Meta-analysis of 4 RCTs (PMID 36328154, PMC9812926): 24/234 vs 3/238 arterial events.
    expect(topic('antiphospholipid-syndrome').consider[2]).toContain('(10.3 vs 1.3%; OR 5.43, 95% CI 1.87–15.75)');
    // primary-prevention-2024-79 and -80 (III: No Benefit), -77 (IIb, A), -52 (I, B-NR), -15 (I, A).
    const primary = topic('primary-prevention');
    expect(primary.atAGlance).toContainEqual({ situation: 'Age ≥70 with another cardiovascular risk factor, or CKD', action: 'Aspirin is not beneficial to prevent a first stroke', grade: 'AHA/ASA 2024 · COR 3: No Benefit' });
    expect(primary.atAGlance).toContainEqual({ situation: 'Diabetes or other common risk factors', action: 'Aspirin to prevent a first stroke: benefit not well established', grade: 'AHA/ASA 2024 · COR 2b' });
    // primary-prevention-2024-73 (III: Harm, A) and -41 (I, C-LD): the bold action names the drug.
    expect(primary.atAGlance).toContainEqual({ situation: 'Menopausal therapy at age ≥60, >10 years after menopause, or at raised CVD or stroke risk', action: 'Oral estrogen carries excess stroke risk', grade: 'AHA/ASA 2024 · COR 3: Harm' });
    expect(primary.atAGlance).toContainEqual({ situation: 'Migraine with aura, contraception wanted', action: 'Progestin-only or nonhormonal contraception', grade: 'AHA/ASA 2024 · COR 1' });
    expect(primary.atAGlance).toContainEqual({ situation: 'High-risk antiphospholipid profile, no stroke, no anticoagulation indication', action: 'Aspirin 75–100 mg daily', grade: 'AHA/ASA 2024 · COR 1' });
    // primary-prevention-2024-18 (I, A): <130/80. aha-hypertension-guideline-2025-5-2-7-1 (I, A): encourage SBP <120 at PREVENT 10-year CVD risk ≥7.5%.
    expect(primary.atAGlance[0]).toEqual({ situation: 'Blood pressure', action: 'Treat to <130/80 mmHg; if 10-year PREVENT CVD risk is ≥7.5%, SBP <120 is encouraged', grade: 'AHA/ASA 2024; SBP <120: AHA/ACC 2025 · COR 1' });
    expect(urls(primary)).toContain(pubmed('40811516'));
  });

  it('keeps the valve targets apart and dates the restart after ICH to the 2026 guideline', () => {
    // secondary-prevention-2021-95 (IIa, C-EO) aortic; -91 (I, C-LD) mitral, event before replacement. ICH 2026 §8.1: 6–14 days (2a, C-LD).
    const cardiac = topic('cardiac-sources');
    expect(cardiac.atAGlance).toContainEqual({ situation: 'Mechanical aortic valve, stroke or TIA', action: 'Warfarin at INR 3.0 (2.5–3.5), or aspirin 75–100 mg daily added to warfarin, can be beneficial', grade: 'AHA 2021 · COR 2a' });
    expect(cardiac.atAGlance).toContainEqual({ situation: 'Mechanical mitral valve, stroke or TIA before the replacement', action: 'Warfarin at INR 3.0 (2.5–3.5) plus aspirin 75–100 mg daily', grade: 'AHA 2021 · COR 1' });
    expect(cardiac.atAGlance).toContainEqual({ situation: 'After ICH with a mechanical valve or LVAD', action: 'Restarting anticoagulation at 6–14 days is reasonable', grade: 'AHA/ASA ICH 2026 · COR 2a' });
    expect(urls(cardiac)).toContain(pubmed('43202381'));
    expect(urls(cardiac)).not.toContain(pubmed('35579034'));
  });

  it('says how often an abnormal thrombophilia screen persists', () => {
    // SECRETO (PMID 41834722): 206/556 (37.1%) abnormal at baseline, 45 (8.1%) persistent, 120 (21.6%) retested by 3 months.
    const card = topic('young-stroke-testing');
    expect(card.caution).toContain('37% had an abnormality at admission and 8% a persistent one (22% retested by 3 months)');
    expect(card.related.map(link => link.label)).toEqual(expect.arrayContaining(['Antiphospholipid syndrome', 'Inherited arteriopathies', 'Carotid web']));
  });

  it('labels the AVM angiography grade as the 2022 ICH edition', () => {
    // ich-2022-16 (I, C-LD); the slide sets for the 2026 edition do not cover it.
    const avm = topic('brain-avm');
    expect(avm.summary).toContain('catheter angiography as soon as possible to confirm and manage it (AHA/ASA 2022, COR 1)');
    expect(avm.caution).toContain('Points marked 2022 come from the edition replaced on December 17, 2026; we have not yet compared them with the 2026 full text.');
    expect(urls(avm)).toEqual(expect.arrayContaining([pubmed('35579034'), pubmed('23198804')]));
  });

  it('shows who to screen for an aneurysm, and where SNIS 2026 and KDIGO 2025 differ', () => {
    const card = topic('unruptured-aneurysms');
    const row = situation => card.atAGlance.find(item => item.situation === situation);
    expect(row('Screening: ≥2 affected first-degree relatives, or ADPKD')).toMatchObject({ action: 'Screen with noninvasive imaging', grade: 'SNIS 2026 · Class 1, B-NR' });
    expect(row('Screening: one affected first-degree relative')).toMatchObject({ action: 'Only case by case, when vascular risk factors are also present', grade: 'SNIS 2026 · Class 2b, C-LD' });
    // KDIGO recommendation 6.1.2 (1D), as quoted in the ERA commentary (PMID 42065712, PMC13719708).
    expect(row('Screening in ADPKD: KDIGO is more selective than SNIS')).toMatchObject({ action: 'Screen with prior SAH or a family history of aneurysm, SAH or unexplained sudden death, if eligible for treatment with reasonable life expectancy', grade: 'KDIGO 2025 · 1D (per an ERA commentary)' });
    // ChATIA-1 (PMID 43217416): 10.7 vs 11.7%, HR 0.91 (0.56–1.48); symptomatic hypotension 5.9 vs 2.1%.
    expect(card.consider[0]).toContain('did not significantly reduce rupture, growth or aneurysm symptoms at 24 months (10.7 vs 11.7%; HR 0.91, 95% CI 0.56–1.48) and caused more symptomatic hypotension (5.9 vs 2.1%)');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('43212077'), pubmed('43217416')]));
  });

  it('gives natural-history risks by presentation', () => {
    // PMID 26654287: 5-year ICH risk 3.8/8.0% without and 18.4/30.8% with ICH or focal deficit at presentation.
    expect(topic('cavernous-malformation').consider[0]).toContain('presenting without ICH or new focal deficit, 3.8% (non-brainstem) and 8.0% (brainstem); presenting with either, 18.4% and 30.8%');
    // PMID 23198804: 4.5% per year ruptured, 2.2% unruptured.
    expect(topic('brain-avm').consider[0]).toContain('4.5% per year after a previous bleed and 2.2% per year if unruptured');
  });
});
