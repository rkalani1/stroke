// Acute and inpatient cards, evidence review of 2026-12-25. Grades come from the archived guideline transcriptions (AHA/ASA 2026
// ischemic stroke, 2023 aSAH, 2021 secondary prevention; AHA statements on CRAO 2021 and TIA 2023); trial and meta-analysis
// numbers come from the PubMed abstracts named beside them.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';
import { bottomLine, searchReference } from '../src/reference-search.js';
import { completeCases } from './fixtures/clinical-complete-cases.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const source = (record, pmid) => record.sources.find(item => item.url === pubmed(pmid));
const row = (id, situation) => topic(id).atAGlance.find(item => item.situation.startsWith(situation));

describe('early aspirin (AHA/ASA 2026)', () => {
  it('opens the inpatient card with aspirin within 48 h and its limits', () => {
    const card = topic('inpatient-care');
    // ais-2026-136 (I, A) "aspirin administration within 48 hours after stroke onset"; -151 (III: Harm, B-R) "not recommended as a substitute".
    expect(bottomLine(card.summary)).toContain('aspirin within 48 h of onset (AHA/ASA AIS 2026, COR 1 each), not instead of IVT or EVT and usually not in the first 24 h after IVT.');
    expect(row('inpatient-care', 'Ischemic stroke, first 48 h')).toMatchObject({ action: 'Aspirin within 48 h of onset; not as a substitute for IVT or EVT in eligible patients, and usually not in the first 24 h after IVT', grade: expect.stringContaining('COR 1; COR 3: Harm as a substitute') });
    expect(card.recommendations.find(rec => rec.id === 'ais-2026-136')).toMatchObject({ cor: '1', loe: 'A', source: 'AHA/ASA AIS 2026 · ais-2026-136 · p. 62' });
    // Cochrane 2022 (PMID 35028933): 160–300 mg, by nasogastric tube or rectum if needed; OR 0.95 (0.91–0.99); 13 per 1,000.
    expect(card.consider[0]).toContain('160–300 mg daily in the trials, by tube or rectum if swallowing is unsafe');
    expect(card.summary).toContain('about 13 fewer dead or dependent per 1,000 treated (OR 0.95, 95% CI 0.91–0.99; Cochrane 2022)');
    expect(source(card, '35028933')).toMatchObject({ year: 2022, type: 'Meta-analysis' });
    // ais-2026-146 (III: Harm, B-NR): AF without active CAD or a recent stent.
    expect(card.consider[0]).toContain('With AF and no active CAD or recent stent, do not add aspirin routinely to an anticoagulant (AHA 2026, COR 3: Harm)');
    expect(searchReference(data.topics, 'early aspirin')[0].id).toBe('inpatient-care');
    expect(searchReference(data.topics, 'aspirin').slice(0, 2).map(topic => topic.id)).toContain('inpatient-care');
  });

  it('agrees with the DAPT, secondary-prevention and DAPT-screen wording', () => {
    // ais-2026-147: aspirin is part of DAPT within 24 h; ais-2026-137 (IIb): antiplatelets in the first 24 h after IVT stay a case-by-case decision.
    expect(topic('minor-stroke-antiplatelets').summary).toMatch(/within 24 h without IVT: aspirin plus clopidogrel/);
    expect(topic('inpatient-care').consider[0]).toContain('Noncardioembolic minor stroke or high-risk TIA without IVT: short-course DAPT instead.');
    expect(topic('inpatient-care').consider[1]).toContain('antiplatelets in the first 24 h only when a strong indication outweighs the uncertain risk');
    expect(topic('secondary-prevention').summary).toMatch(/Noncardioembolic stroke or TIA: antiplatelet rather than anticoagulant/);
    // A moderate stroke outside every DAPT branch gets neither a DAPT regimen nor advice against aspirin alone.
    const moderate = recommendAcuteDAPT({ ...completeCases.recommendAcuteDAPT, nihss: 10, strokeType: 'ischemic', timeFromOnsetH: 12 });
    expect(moderate.regimen).toBe('individualized-review');
    expect(moderate.rationale).not.toMatch(/(?:avoid|withhold|hold|do not (?:give|start)) (?:aspirin|single antiplatelet)/i);
  });
});

describe('acute and inpatient evidence cards (2026-12-25 review)', () => {
  it('limits the oxygen advice to the populations AHA/ASA 2026 names', () => {
    const card = topic('inpatient-care');
    // ais-2026-64 (III: No Benefit, B-R): no hypoxia and ineligible for EVT; -62 (IIb, B-R): normobaric hyperoxia before EVT.
    expect(row('inpatient-care', 'Oxygen')).toMatchObject({ action: 'Hypoxia: keep SpO2 above 94%. Without hypoxia, oxygen does not help patients ineligible for EVT', grade: expect.stringContaining('COR 1; COR 3: No Benefit') });
    expect(row('inpatient-care', 'Awaiting EVT')).toMatchObject({ situation: 'Awaiting EVT, within 6 h: M1 or carotid terminus, NIHSS 10–20, ASPECTS ≥6', action: 'Normobaric hyperoxia before EVT may be reasonable', grade: expect.stringContaining('COR 2b') });
    // ais-2026-66 (III: No Benefit, B-R). ZODIAC (PMID 40465238, JAMA Neurol 2025) came out after the guideline's evidence review (to March 2025),
    // not after the guideline itself (January 2026).
    expect(card.consider[2]).toContain('ZODIAC postdates the AHA 2026 evidence review, whose COR 3: No Benefit for routine 24-h flat positioning is not specific to LVO awaiting EVT.');
  });

  it('keeps every condition of the EMS destination advice and the nitroglycerin harm', () => {
    const { summary, atAGlance, related } = topic('code-stroke-activation');
    // ais-2026-18 (III: No Benefit, B-R), -17 (IIb, B-NR), -16 (IIa, B-NR), -12 (III: Harm, A). Table rows; the 2b row
    // names both of its conditions itself, so that it cannot be read as advice to bypass a proficient local hospital.
    const noBenefit = row('code-stroke-activation', 'Suspected LVO, well-coordinated system'), unorganized = row('code-stroke-activation', 'Suspected LVO, no well-coordinated system');
    expect(noBenefit).toEqual({ situation: 'Suspected LVO, well-coordinated system, local stroke center proficient in IVT and secondary transfer', action: 'Do not bypass the local center for a distant thrombectomy center (e.g., 45–60 min away): 3-month outcome is no better', grade: 'AHA 2026 · COR 3: No Benefit · ais-2026-18' });
    expect(unorganized).toEqual({ situation: 'Suspected LVO, no well-coordinated system and no local hospital proficient in IVT and secondary transfer', action: 'Direct transport to the closest thrombectomy center may be reasonable if it does not disqualify the patient from IVT', grade: 'AHA 2026 · COR 2b · ais-2026-17' });
    expect(atAGlance.indexOf(unorganized)).toBe(atAGlance.indexOf(noBenefit) + 1);
    expect(row('code-stroke-activation', 'Suspected LVO, thrombectomy center locally accessible')).toMatchObject({ action: 'Direct transport to the local thrombectomy center can be beneficial', grade: 'AHA 2026 · COR 2a · ais-2026-16' });
    expect(row('code-stroke-activation', 'Treatment in the ambulance')).toMatchObject({ action: 'Do not start transdermal nitroglycerin', grade: 'AHA 2026 · COR 3: Harm · ais-2026-12' });
    // PMID 42333681: FAST-ED ≥4 sensitivity 0.71, specificity 0.75.
    expect(summary).toContain('FAST-ED ≥4: 71% and 75%');
    expect(related.map(link => link.href)).toEqual(expect.arrayContaining(['#/tools/race', '#/tools/lams', '#/tools/fast-ed']));
  });

  it('gives lower-risk TIA an antiplatelet and dates both follow-up targets', () => {
    const { summary, related } = topic('tia-evaluation');
    // tia-ed-2023-54 (ungraded): ABCD² <4, one agent within 12–24 h; tia-ed-2023-49: clinic preferably within 48 h; ESO 2021 (PMID 34414299): 24 h.
    // Symptomatic stenosis is excluded because ais-2026-148 counts it as high risk whatever the score.
    expect(summary).toContain('Noncardioembolic TIA with ABCD² <4 and no symptomatic stenosis: aspirin or clopidogrel alone, started within 12–24 h (AHA 2023)');
    expect(summary).toContain('preferably within 48 h (AHA 2023); ESO 2021 recommends specialist review within 24 h of onset');
    expect(related).toContainEqual({ label: 'Canadian TIA Score', href: '#/tools/canadian-tia' });
  });

  it('reverses anticoagulation in aSAH and links the grading tool', () => {
    const { atAGlance, related } = topic('sah');
    // sah-2023-14 (I, C-EO). A table row since the density pass of 2026-12-25.
    expect(atAGlance).toContainEqual({ situation: 'On an anticoagulant', action: 'Reverse the anticoagulant urgently with an appropriate agent', grade: 'AHA 2023 · COR 1' });
    expect(related.map(link => link.href)).toEqual(expect.arrayContaining(['#/tools/modified-fisher', '#/evidence/antithrombotic-reversal', '#/evidence/thunderclap-sah-evaluation']));
  });

  it('opens the dizziness card with the GRACE-3 step for each timing pattern', () => {
    const card = topic('dizziness');
    // GRACE-3 (PMID 37166022) recommendations 2, 4, 10 and 11.
    expect(bottomLine(card.summary)).toBe('Sort dizziness by timing and triggers (GRACE-3); in continuous vertigo with nystagmus and vascular risk, HINTS by a trained examiner beats early MRI for finding stroke.');
    for (const [situation, action] of [['Continuous, with nystagmus', 'HINTS by a trained examiner'], ['Continuous, without nystagmus', 'Grade gait unsteadiness; HINTS was not designed for this'], ['Spontaneous episodes', 'CTA or MRA if TIA is a concern'], ['Positional episodes', 'Dix-Hallpike test']]) expect(card.atAGlance).toContainEqual({ situation, action, grade: 'SAEM GRACE-3 2023' });
    // A negative CT or early DWI must never read as reassurance.
    expect(row('dizziness', 'CT or early DWI is negative').action).toMatch(/^Stroke is not excluded: early DWI missed 12–14% of infarcts within 48 h/);
    // Kattah 2009 (PMID 19762709): skew in 4% of peripheral lesions, so it is not absolute.
    expect(card.consider[2]).toContain('it was also seen in 4% of peripheral lesions in the 2009 cohort');
  });

  it('says what to do for suspected arteritis and carotid disease in CRAO', () => {
    const card = topic('retinal-ischemia');
    // AHA 2021 CRAO statement (PMID 33677974, ungraded); secondary-prevention-2021-128 (I, B-NR).
    expect(card.atAGlance).toEqual(expect.arrayContaining([
      { situation: 'Suspected arteritis', action: 'Start steroids immediately to protect the other eye', grade: 'AHA 2021 CRAO statement' },
      { situation: 'Stroke or TIA from giant cell arteritis', action: 'Immediate high-dose oral glucocorticoids', grade: 'AHA 2021 · COR 1' },
      { situation: 'High-grade ipsilateral carotid stenosis', action: 'Find it quickly with CTA, MRA or ultrasound; treat it as symptomatic stenosis', grade: 'AHA 2021 CRAO statement' },
      { situation: 'Ocular massage, anterior chamber paracentesis, hemodilution', action: 'No proven benefit; may be harmful', grade: 'AHA 2021 CRAO statement' }
    ]));
    expect(card.consider[1]).toMatch(/^Suspect arteritis at age >50 with jaw claudication, scalp tenderness, new headache, polymyalgia rheumatica or raised inflammatory markers/);
    // PMID 40832714 does not state the designs of its 35 studies.
    expect(card.caution).not.toContain('nonrandomized studies');
    for (const pmid of ['33677974', '34024117', '40832714']) expect(source(card, pmid), pmid).toBeTruthy();
    expect(searchReference(data.topics, 'giant cell arteritis').map(record => record.id)).toContain('retinal-ischemia');
  });
});
