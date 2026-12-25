// Evidence-tab content checks from the 2026-10-17 ICH/SAH/CVT review.
// Expected strings come from the primary sources named beside each assertion
// (PubMed abstracts, PMC full text, ClinicalTrials.gov) or, for AHA/ASA 2022 ICH
// and 2023 aSAH wording, the maintained/archived guideline transcriptions. Since 2026-12-25 the ICH cards state the 2026 edition,
// read in two AHA slide sets (nursing and clinical); its full text was not read.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';

const data = readClinicalReference();
const read = path => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const topic = id => data.topics.find(record => record.id === id);
const study = id => data.studies.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const ich2022 = read('src/guidelines/ich-2022.json').recommendations;

describe('ICH evidence cards (2026-10-17 review)', () => {
  it('still validates against the reference contract at the review date', () => {
    // Review cutoff 2026-12-25: the date of the latest re-read sources.
    expect(validateClinicalReference(data, { now: new Date('2026-12-25T23:59:59Z') })).toEqual([]);
  });

  it('defers ICH neuroprognostication 48–72 h and states the 2026 limits on early DNAR orders (NCS 2023 GPS 1; AHA/ASA ICH 2026 section 6.2)', () => {
    const card = topic('neuroprognostication');
    expect(card.summary).toContain('at least the first 48–72 h of ICU admission');
    // Nursing slide set, section 6.2: postpone new DNAR orders or withdrawal "for a minimum of 48 hours" (2a, B-NR); DNAR status "applies solely
    // to resuscitative efforts" (3: Harm, B-NR). This replaced the second-hospital-day wording of ich-2022-95.
    // Table rows since the density pass of 2026-12-25.
    expect(card.atAGlance).toContainEqual({ situation: 'ICH without documented limits on care', action: 'Full treatment, with no new DNAR order or withdrawal for at least 48 h', grade: 'AHA/ASA ICH 2026 · COR 2a' });
    expect(card.atAGlance).toContainEqual({ situation: 'DNAR order after ICH', action: 'Covers resuscitation only; do not use it to limit other care unless the patient or surrogate says so', grade: 'AHA/ASA ICH 2026 · COR 3: Harm' });
    expect(card.atAGlance).toContainEqual({ situation: 'ICH, limits on care under discussion', action: 'Continuing full treatment until clinicians and the family or surrogate agree on limits may be reasonable', grade: 'AHA/ASA ICH 2026 · COR 2b' });
    // The class covers weighing other factors; "should not be used as the sole basis" is a take-home message of the slides, without a class.
    expect(card.atAGlance).toContainEqual({ situation: 'ICH score or another severity score', action: 'Weigh other factors too; a score should not be the sole basis for a forecast or for limiting treatment', grade: 'AHA/ASA ICH 2026 · COR 2a (weighing other factors)' });
    expect(card.atAGlance[0].action).toBe('Defer prognosis, except in the most clinically devastated patients');
    expect(card.summary).not.toContain('second full hospital day');
    expect(card.summary).not.toContain('day 1');
    // NCS 2023: original ICH score and max-ICH score alone are not reliable predictors.
    expect(card.summary).toMatch(/original ICH score or the max-ICH score alone is not a reliable predictor of poor function at ≥3 months, nor the original score of 30-day mortality/);
    expect(card.sources.find(source => source.url.includes('37923968')).access).toContain('PMC10959839');
    expect(card.sources.find(source => source.url.includes('41942818')).access).toContain('PMC13249629');
  });

  it('keeps UFH (2a) and LMWH (2b) protamine recommendations distinct (AHA/ASA ICH 2026 Figure 3; ich-2022-36/37)', () => {
    expect(ich2022.find(rec => rec.id === 'ich-2022-36')).toMatchObject({ classOfRec: 'IIa', levelOfEvidence: 'C-LD' });
    expect(ich2022.find(rec => rec.id === 'ich-2022-37')).toMatchObject({ classOfRec: 'IIb', levelOfEvidence: 'C-LD' });
    const summary = topic('antithrombotic-reversal').summary;
    // The 2026 figure gives the same classes; "partially" is still the 2022 wording.
    expect(summary).toContain('Unfractionated heparin: protamine (AHA/ASA ICH 2026, 2a); LMWH: protamine may be considered (2b) but reverses it only partially (AHA/ASA 2022).');
    expect(summary).not.toMatch(/(?<!fractionated )Heparin: protamine/);
    expect(summary).toMatch(/4F-PCC rather than andexanet.*Andexanet is not available in the US: sales ended by December 22, 2025, and the FDA revoked the license/);
    // 2026-12-25: strengths and certainty compared with the PMC full text; the note keeps the one place where the paper contradicts itself.
    expect(topic('antithrombotic-reversal').sources[0].access).toMatch(/PMC13820244\) read 2026-12-25: strengths and certainty confirmed; for Rec 2-1 the text says low certainty and Table 1 says very low/);
    // The abstract summarizes four conditional recommendations and three no-recommendation areas, not all eight.
    expect(topic('antithrombotic-reversal').sources[0].access).toContain('the recommendations it summarizes');
  });

  it('states the CLEAR III and AHA IVH populations separately with the split grades (PMID 28081952; NCT00784134; AHA/ASA ICH 2026 section 5.1.2)', () => {
    const { summary, atAGlance } = topic('ich-expansion-ivh');
    // CLEAR III registry: ICH <=30 cc or primary IVH; IVH obstructing 3rd/4th ventricle; EVD per standard care; infratentorial hemorrhage excluded.
    expect(summary).toContain('CLEAR III (stable supratentorial ICH <30 mL or primary IVH; IVH obstructing the third or fourth ventricle; routine EVD)');
    expect(summary).toContain('increased mRS 5 (17 vs 9%; post hoc)');
    // AHA nursing slide set for the 2026 guideline, section 5.1.2 (read 2026-12-25): EVD plus thrombolytic within 72 h (2a, B-R, mortality)
    // and within 48 h (2b, B-R, function), for GCS >3 and primary IVH or IVH from a supratentorial ICH <30 mL that needs an EVD.
    expect(atAGlance).toContainEqual({ situation: 'IVH that needs an EVD, GCS >3, and either primary IVH or a supratentorial ICH <30 mL', action: 'Thrombolytic through the EVD: within 72 h of onset to lower mortality (2a); within 48 h it might improve function (2b)', grade: 'AHA/ASA ICH 2026 · COR 2a; COR 2b' });
    expect(summary).not.toMatch(/stable ICH <30 mL with IVH/);
    // EVD for large IVH with impaired consciousness (1, B-NR; function 2b, B-NR), and Figure 4 for IVH with obstructive hydrocephalus (1; function 2b).
    const evd = atAGlance.find(item => item.situation === 'Large IVH with impaired consciousness, or IVH with obstructive hydrocephalus');
    expect(evd).toMatchObject({ action: 'EVD to lower mortality; functional benefit not established', grade: 'AHA/ASA ICH 2026 · COR 1 (function 2b)' });
    // The surgery card gives the same advice and grade.
    expect(topic('ich-surgery').atAGlance.find(item => item.situation === 'Large IVH with impaired consciousness')).toMatchObject({ action: evd.action, grade: evd.grade });
  });

  it('gives the 2026 recurrence factors and both positions on AF-restart timing (AHA/ASA ICH 2026 sections 8.1.1 and 8.1.3; ACC/AHA 2023 section 6.6.1)', () => {
    const summary = topic('caa-ich-recurrence').summary;
    expect(summary).toContain('Recurrence risk rises with lobar ICH, older age, hypertension, more numerous or lobar microbleeds, disseminated superficial siderosis, finger-like projections with convexity SAH, Asian or Black race and APOE ε2/ε4 (AHA/ASA ICH 2026, 2a).');
    // Nursing slide set, section 8.1.3: "Optimal timing to initiate antithrombotic therapy remains uncertain." The 7–8 weeks of ich-2022-115 are not repeated.
    const row = topic('caa-ich-recurrence').atAGlance.find(item => item.situation === 'Nonvalvular AF');
    expect(row).toMatchObject({ action: expect.stringContaining('best timing uncertain. ACC/AHA 2023: restarting at 4–8 weeks may be considered (2b)'), grade: 'AHA/ASA ICH 2026 · COR 2b' });
    expect(summary + row.action).not.toContain('7–8 weeks');
  });

  it('states the BP floor with its populations and gives glucose in mg/dL on the first-hour card', () => {
    const card = topic('ich-management'), row = situation => card.atAGlance.find(item => item.situation === situation);
    // 2025 AHA/ACC BP guideline 5.3.9.1 (archived transcription, p. 52): stop BP drugs if SBP falls below 130 (2a, A; SBP 150–220);
    // SBP >220 at presentation: avoid going below 130 (3: Harm, B-NR).
    expect(row('BP floor')).toEqual({ situation: 'BP floor', action: 'Stop BP drugs if SBP falls below 130', grade: 'AHA/ACC 2025 · COR 2a; COR 3: Harm if the first SBP was >220' });
    // INTERACT3 targets 6.1–7.8 and 7.8–10.0 mmol/L × 18.0 mg/dL per mmol/L.
    expect(Math.round(6.1 * 18)).toBe(110); expect(Math.round(7.8 * 18)).toBe(140); expect(Math.round(10 * 18)).toBe(180);
    expect(row('Glucose and temperature').action).toContain('Glucose about 110–140 mg/dL (140–180 with diabetes)');
    // INTERACT4 (undifferentiated prehospital stroke) stays on the acute BP card; no unsourced imaging directive here.
    expect(card.caution).not.toContain('INTERACT4');
    expect(card.caution).not.toContain('Lower BP once imaging confirms ICH');
    // AF-restart and antiplatelet-restart records belong to the AF, secondary-prevention and study cards, not the first-hours card.
    for (const pmid of ['40023176', '31128924', '37839434']) expect(urls(card)).not.toContain(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
    expect(urls(topic('af-prevention'))).toContain('https://pubmed.ncbi.nlm.nih.gov/40023176/');
    expect(urls(topic('secondary-prevention'))).toContain('https://pubmed.ncbi.nlm.nih.gov/31128924/');
  });

  it('restates the disjunctive craniectomy population and adds Cochrane 2025 surgery evidence', () => {
    const card = topic('ich-surgery');
    // AHA/ASA ICH 2026 section 5.2 (AHA clinical slide set): coma, OR large hematoma with significant midline shift, OR refractory ICP.
    expect(card.consider.join(' ')).toContain('Decompressive craniectomy (AHA/ASA ICH 2026, 2b)');
    expect(card.consider.join(' ')).toContain('uncertain effect on function in coma, a large hematoma with significant midline shift, or refractory ICP.');
    expect(card.consider.join(' ')).toMatch(/Cochrane 2025.*RR 1\.36, low certainty.*RR 0\.71, moderate certainty.*high risk of bias/);
    expect(card.consider.length).toBeLessThanOrEqual(4);
    expect(urls(card)).toContain('https://pubmed.ncbi.nlm.nih.gov/40673401/');
  });
});

describe('ICH and aSAH study records (2026-10-17 review)', () => {
  it('states registry eligibility limits for ANNEXA-I, ENRICH and SWITCH (NCT03661528, NCT02880878, NCT02258919)', () => {
    expect(study('annexa-i').population).toContain('0.5–60 mL; GCS ≥7; NIHSS ≤35; baseline scan within 6 h of onset; no surgery planned within 12 h');
    expect(study('enrich').population).toContain('aged 18–80 (GCS 5–14, NIHSS ≥5, premorbid mRS 0–1)');
    expect(study('enrich').population).toContain('within 24 hours of last known well');
    // SWITCH registry: GCS <14 and >7 → 8–13; NIHSS 10–30; 30–100 mL; within 66 h.
    expect(study('switch').population).toContain('GCS 8–13, NIHSS 10–30, stable volume 30–100 mL) randomized within 66 hours');
  });

  it('files ICH BP trials under the ICH card and PRESTIGE-AF under the recurrence card that discusses it', () => {
    expect(study('interact2').relatedTopic).toBe('ich-management');
    expect(study('atach-2').relatedTopic).toBe('ich-management');
    expect(study('prestige-af').relatedTopic).toBe('caa-ich-recurrence');
    expect(topic('caa-ich-recurrence').related.some(link => link.href === '#/evidence/prestige-af')).toBe(true);
  });

  it('reports EARLYDRAIN drain complications as described in the full report (PMC10277935)', () => {
    expect(study('earlydrain').result).toContain('a torn-off drain needing surgical removal');
    expect(study('earlydrain').result).not.toContain('retained');
  });
});

describe('SAH, CVT and other vascular cards (2026-10-17 review)', () => {
  it('discloses both AHA 2023 and NCS 2026 aSAH seizure-prophylaxis positions (PMC13642444; sah-2023-67)', () => {
    const seizures = topic('poststroke-seizures');
    expect(seizures.summary).toContain('NCS 2026 suggests ASM or no ASM (conditional, low certainty)');
    // NCS 2026 formal recommendations allow either agent and either duration; the ≤3-day levetiracetam course is expert guidance with an EEG/clinical-risk exception.
    expect(seizures.summary).toContain('allows either agent and duration; its expert guidance prefers levetiracetam, stopped by 3 days unless seizures or EEG features suggest ongoing risk');
    // Clinical slide set, section 4.4 (class only).
    expect(seizures.atAGlance).toContainEqual({ situation: 'ICH with suspected seizures, or unexplained abnormal or fluctuating mental status', action: 'Continuous EEG is reasonable', grade: 'AHA/ASA ICH 2026 · COR 2a' });
    // sah-2023-67 (IIb), -68 (III: No Benefit without those features), seizures-4 (III: Harm, phenytoin), seizures-5 (IIa) and -6 (III: No Benefit).
    expect(seizures.atAGlance).toContainEqual({ situation: 'aSAH, only with high-risk features (listed on the aSAH card)', action: 'Prophylaxis may be reasonable, but not phenytoin (harmful)', grade: 'AHA 2023 · COR 2b; COR 3: Harm' });
    expect(seizures.atAGlance).toContainEqual({ situation: 'aSAH presenting with a seizure', action: 'Antiseizure drug for 7 days or less; without prior epilepsy, longer courses do not reduce later seizures', grade: 'AHA 2023 · COR 2a; COR 3: No Benefit' });
    expect(seizures.summary).not.toContain('brief prophylaxis');
    expect(seizures.sources[1].access).toContain('PMC13642444');
    const sah = topic('sah');
    expect(sah.consider[1]).toContain('AHA 2023 allows it only with high-risk features (MCA aneurysm, high grade, ICH, hydrocephalus, cortical infarct; 2b)');
    expect(sah.consider[1]).toContain('NCS 2026 is conditional (ASM or no ASM; either agent and duration)');
    expect(sah.consider[1]).toContain('unless seizures or EEG features suggest ongoing risk');
    expect(sah.consider[1]).toContain('lists phenytoin as harmful');
    expect(sah.summary).toContain('After a seizure at onset, antiseizure treatment for no more than 7 days is reasonable (AHA 2023, 2a).');
    expect(urls(sah)).toContain('https://pubmed.ncbi.nlm.nih.gov/42552475/');
  });

  it('labels the ESO BP target as consensus and states AHA CSF diversion and ESO ETRA recommendations (PMID 42095754; sah-2023-62)', () => {
    // Table rows since the density pass of 2026-12-25.
    const table = topic('sah').atAGlance;
    expect(table).toContainEqual({ situation: 'Unsecured, SBP still >160–180 after analgesia and nimodipine', action: 'Until the aneurysm is secured, consider lowering SBP to about 160 mmHg', grade: 'ESO 2026 · expert consensus' });
    expect(table).toContainEqual({ situation: 'Other drugs', action: 'No routine antifibrinolytics, statins, magnesium or endothelin-receptor antagonists', grade: 'AHA 2023 · COR 3: No Benefit; endothelin drugs ESO 2026' });
    // ESO 2026 (PMC13151661): lumbar drainage or puncture with obstructive hydrocephalus or marked edema risks herniation; EVD if obstructive is consensus (pico7-c2).
    expect(table).toContainEqual({ situation: 'Acute symptomatic hydrocephalus', action: 'Urgent CSF diversion: EVD, lumbar drain or both; EVD if obstructive', grade: 'AHA 2023 · COR 1; if obstructive, ESO 2026 consensus' });
    // sah-2023-24 (I, A).
    expect(table).toContainEqual({ situation: 'Good grade, anterior circulation aneurysm', action: 'Coil rather than clip if equally suitable for both', grade: 'AHA 2023 · COR 1' });
  });

  it('separates symptomatic from severe vasospasm and COR 1 from 2a monitoring (sah-2023-45/50/56/57/58)', () => {
    const card = topic('sah-critical-care');
    // Table rows since the density pass of 2026-12-25.
    const row = situation => card.atAGlance.find(item => item.situation === situation);
    expect(row('Preventing DCI')).toMatchObject({ action: expect.stringContaining('induced hypervolemia and prophylactic hemodynamic augmentation are harmful'), grade: 'AHA 2023 · COR 1; COR 2a; COR 3: Harm' });
    expect(row('Watching for DCI')).toMatchObject({ action: expect.stringMatching(/^Frequent neurological exams; TCD is reasonable, and CTA or CT perfusion if vasospasm is suspected/), grade: 'AHA 2023 · COR 1; tests COR 2a' });
    // ESO 2026 plain-language summary (PMC13151661): "only after the aneurysm is secured and fluid administration has failed".
    expect(row('Symptomatic vasospasm')).toMatchObject({ action: 'Raising SBP may be reasonable; ESO: only after the aneurysm is secured and fluids have failed', grade: 'AHA 2023 · COR 2b; ESO 2026 consensus' });
    expect(row('Severe vasospasm')).toMatchObject({ action: 'Intra-arterial vasodilators or angioplasty may be reasonable; ESO: angioplasty only as last-line rescue', grade: 'AHA 2023 · COR 2b; ESO 2026 consensus' });
    // sah-2023-41 (I, C-LD): only in patients whose aneurysm has been secured.
    expect(row('VTE prophylaxis')).toMatchObject({ action: 'Pharmacological or mechanical, once the aneurysm is secured', grade: 'AHA 2023 · COR 1, C-LD' });
  });

  it('adds the glucocorticoid caution and the exact RCVS2 performance (PMIDs 27940651, 30635475)', () => {
    const card = topic('rcvs-pres');
    expect(card.consider[0]).toContain('avoid empirical glucocorticoids');
    expect(card.consider.length).toBeLessThanOrEqual(4);
    expect(card.summary).toContain('100% specific (85% sensitive)');
    expect(card.summary).not.toContain('including against PACNS');
    expect(urls(card)).toContain('https://pubmed.ncbi.nlm.nih.gov/27940651/');
  });

  it('cites the published CM guideline with its graded stroke-relevant recommendations (PMC12680281)', () => {
    const card = topic('cavernous-malformation');
    expect(card.sources[0].url).toBe('https://pubmed.ncbi.nlm.nih.gov/40396744/');
    expect(card.summary).toContain('should not preclude needed antithrombotics (Class 2a, B-NR)');
    // Recommendation 11: risk not well established; "may be considered if indicated for acute ischemic stroke". Class 2B, C-LD.
    expect(card.summary).toContain('IV alteplase may be considered if otherwise indicated for AIS; its risk is not well established (Class 2b, C-LD)');
    // One guideline record; the 2026 Scottish CCM cohort title also names cavernous malformations.
    expect(card.sources.filter(source => /guidelines for cavernous malformations/i.test(source.title))).toHaveLength(1);
  });

  it('adds the ARUBA final result (PMID 32562682)', () => {
    expect(topic('brain-avm').summary).toContain('3.39 vs 12.32 per 100 patient-years; HR 0.31');
    expect(urls(topic('brain-avm'))).toContain('https://pubmed.ncbi.nlm.nih.gov/32562682/');
  });

  it('keeps guideline populations and strengths exact on smaller cards', () => {
    // Nursing slide set, section 6.2 (2a, C-LD): patients "unable to fully participate in medical decision-making".
    expect(topic('goals-of-care').summary).toContain('after ICH, structured shared decision-making between surrogate and physician is reasonable for patients who cannot fully participate (AHA/ASA ICH 2026, 2a)');
    // AAN 2025: should not prescribe; should taper; refer for psychological treatment.
    expect(topic('functional-seizures').summary).toMatch(/Do not prescribe.*taper.*psychological treatment/);
    // ESO 2022 UIA abstract: "All recommendations were based on very low evidence."
    expect(topic('unruptured-aneurysms').summary).toContain('All ESO recommendations');
    // Zalewski 2019: "mild inflammation in 7 of 89 patients (8%)".
    expect(topic('spinal-cord-infarction').summary).toContain('mildly inflammatory in only 8%');
  });

  it('no longer asserts the content of the unread AHA aSAH correction', () => {
    const sah = read('src/reference/coverage.json').find(entry => entry.id === 'sah-2023');
    expect(sah.access).not.toContain('renumbers seizure-section references only');
    expect(sah.access).toContain('not re-read');
  });
});
