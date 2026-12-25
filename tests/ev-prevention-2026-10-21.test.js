// Evidence-tab prevention, antithrombotic-timing and stroke-mechanism checks from
// the 2026-10-21 review. Expected values come from the primary sources named
// beside each assertion (PubMed abstracts, PMC full text, ClinicalTrials.gov),
// or, for AHA/ASA 2021 secondary-prevention and 2026 AIS wording, the archived
// full-text transcriptions (archive/pre-encounter-first-20261001-4f8e99d).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';

const data = readClinicalReference();
const read = path => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const topic = id => data.topics.find(record => record.id === id);
const study = id => data.studies.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const SCOPE = ['af-timing', 'secondary-prevention', 'pfo', 'carotid', 'sicas', 'dissection', 'stroke-workup',
  'stroke-classification', 'cardiac-sources', 'endocarditis', 'lacunar-small-vessel', 'af-prevention',
  'lipid-management', 'bp-prevention', 'primary-prevention', 'research-adjuncts', 'antiphospholipid-syndrome',
  'fibromuscular-dysplasia', 'moyamoya', 'cns-vasculitis', 'inherited-arteriopathy', 'spinal-cord-infarction',
  'minor-stroke-antiplatelets'];

describe('prevention evidence cards (2026-10-21 review)', () => {
  it('still validates against the reference contract at the review date', () => {
    // Review cutoff 2026-12-25: the date of the latest re-read sources.
    expect(validateClinicalReference(data, { now: new Date('2026-12-25T23:59:59Z') })).toEqual([]);
  });

  it('keeps every quoted recommendation on its archived class and level of evidence', () => {
    // Archived transcriptions: secondary-prevention-2021-82 (I, B-R), -144 (I, A), -28 (I, B-R), -32 (I, A),
    // -60 (I, A), -66 (IIa, C-LD); ais-2026-154 (IIa, A), -142 (IIa, B-R), -147 (I, A), -148 (IIb, B-R), -149 (IIa, B-R).
    const expected = {
      'af-timing': { 'ais-2026-154': ['2a', 'A'], 'secondary-prevention-2021-82': ['1', 'B-R'] },
      'secondary-prevention': { 'secondary-prevention-2021-144': ['1', 'A'], 'secondary-prevention-2021-28': ['1', 'B-R'], 'secondary-prevention-2021-32': ['1', 'A'] },
      carotid: { 'secondary-prevention-2021-60': ['1', 'A'], 'secondary-prevention-2021-66': ['2a', 'C-LD'] },
      // 7.14.0 adds secondary-prevention-2021-116 (I, C-EO) and -117 (IIa, B-R).
      dissection: { 'ais-2026-142': ['2a', 'B-R'], 'secondary-prevention-2021-116': ['1', 'C-EO'], 'secondary-prevention-2021-117': ['2a', 'B-R'] },
      'minor-stroke-antiplatelets': { 'ais-2026-147': ['1', 'A'], 'ais-2026-148': ['2b', 'B-R'], 'ais-2026-149': ['2a', 'B-R'] }
    };
    for (const [id, recs] of Object.entries(expected)) {
      expect(Object.fromEntries(topic(id).recommendations.map(rec => [rec.id, [rec.cor, rec.loe]]))).toEqual(recs);
    }
  });

  it('leaves the 2021 secondary-prevention projection on its archived grades', () => {
    const recs = Object.fromEntries(read('src/guidelines/secondary-prevention-2021.json').recommendations.map(rec => [rec.id, [rec.classOfRec, rec.classNote, rec.levelOfEvidence]]));
    expect(recs).toEqual({
      'secondary-prevention-2021-51': ['IIa', null, 'B-NR'],
      'secondary-prevention-2021-145': ['I', null, 'A'],
      'secondary-prevention-2021-146': ['I', null, 'A'],
      'secondary-prevention-2021-147': ['IIb', null, 'B-R'],
      'secondary-prevention-2021-149': ['III', 'Harm', 'A']
    });
  });

  it('states early anticoagulation as the AHA 2026 2a and labels CATALYST as postdating its evidence review', () => {
    const card = topic('af-timing');
    // ais-2026-154: "a strategy of early oral anticoagulation ... is low risk and is reasonable" (IIa, A); "DOAC" and "carefully selected" keep it
    // apart from ais-2026-159 (early anticoagulation within 48 h, 3: No Benefit) (evidence-fixes 2026-10-22, BL-09).
    // r3 2026-10-22 (prev-a#4): the guideline's efficacy qualifier is kept, and "once hemorrhage is excluded" (not in
    // ais-2026-154; pre-anticoagulation imaging is secondary-prevention-2021-12, 2b, on consider[0]) is no longer inside the 2a.
    expect(card.summary).toContain('an early start is reasonable and low risk, for example after milder stroke (AHA 2026, 2a; efficacy against early recurrence not established)');
    expect(card.summary).not.toMatch(/^Start the DOAC early/);
    // AHA 2026 abstract: search Sept–Dec 2024, additions through March 2025; CATALYST published June 2025.
    expect(card.summary).toContain('CATALYST (5,441 patients from 4 trials; published after the AHA 2026 evidence-review cutoff)');
    // CATALYST (PMID 40570866): 57/2683 (2.1%) vs 83/2746 (3.0%), OR 0.70; sICH 0.4% each.
    expect(card.summary).toContain('(2.1 vs 3.0%; OR 0.70), with identical sICH (0.4%)');
    // ELAN (PMID 37222476) 2.9 vs 4.1%; OPTIMAS (PMID 39491870) 59/1814 vs 59/1807 (3.3% each).
    expect(study('elan').result).toContain('2.9% versus 4.1%');
    expect(study('optimas').headline).toContain('3.3% each');
  });

  it('labels the lateral-medullary vessel percentages with their angiography denominator', () => {
    // Kim, Brain 2003 (PMID 12805095): "Angiograms performed in 123 patients showed VA disease in 67% and PICA disease in 10%".
    expect(topic('stroke-classification').consider[2]).toContain('(n=130; angiography in 123): vertebral artery disease in 67% and PICA disease in 10%');
  });

  it('gives PASCAL-specific closure results and the ESO anticoagulation stance on the PFO card', () => {
    const card = topic('pfo');
    // Kent, JAMA 2021 (SCOPE IPD, PMID 34905030): HR 1.14 unlikely, 0.38 possible, 0.10 probable;
    // AF beyond day 45 +4.41% (unlikely) and +1.53% (possible) (r3 2026-10-22: the possible-category rise was missing).
    expect(card.summary).toContain('closure reduced stroke when PASCAL rated the PFO possible or probable (HR 0.38 and 0.10) but not unlikely (HR 1.14)');
    expect(card.summary).toContain('AF beyond day 45 rose with closure in the unlikely (+4.4%) and possible (+1.5%) categories');
    // ESO 2024 Table 12 (archived transcription): PICO 3 conditional, low certainty, possible/probable PASCAL: closure plus
    // antiplatelet instead of long-term anticoagulation alone; PICO 4 consensus: individualize if closure is refused (r3 prev-a#2).
    expect(card.atAGlance).toContainEqual({ situation: 'Closure or long-term anticoagulation, PASCAL possible or probable', action: 'Closure plus antiplatelet therapy is suggested over anticoagulation alone', grade: 'ESO 2024 · low certainty' });
    expect(card.atAGlance).toContainEqual({ situation: 'Closure declined', action: 'Individualize antiplatelet vs anticoagulant therapy', grade: 'ESO 2024 expert consensus' });
    // eso-pfo-2024 PICO 2 (weak): "we suggest against PFO closure unless there is a high probability of clinical causality".
    expect(card.atAGlance).toContainEqual({ situation: 'Age 18–60, PASCAL unlikely', action: 'Suggest against closure unless clinical causality is highly probable', grade: 'ESO 2024 · Weak, low certainty' });
    // RESPECT study card: the extended follow-up was exploratory (primary analysis of 2013 not significant).
    expect(card.summary).toContain('RESPECT 0.58 vs 1.07 per 100 patient-years (HR 0.55; exploratory extended follow-up, median 5.9 years)');
    // The class of each PFO row is that of the recommendation it comes from (secondary-prevention-2021-110, -111, -109; eso-pfo-2024 PICO 2).
    expect(card.atAGlance.slice(0, 4).map(row => row.grade)).toEqual(['AHA 2021 · COR 2a', 'AHA 2021 · COR 2b', 'ESO 2024 · Strong, moderate certainty', 'ESO 2024 · Weak, low certainty']);
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('34905030'), pubmed('38752755')]));
    expect(card.caution).toContain('Evidence over age 60');
  });

  it('separates symptomatic grades, asymptomatic guidance and CREST-2 on the carotid card', () => {
    const card = topic('carotid');
    // secondary-prevention-2021-70 is class III: No Benefit (archived transcription).
    expect(card.summary).toContain('<50%: no revascularization (COR 3: No Benefit)');
    // ESO 2021 (PMID 34414302): CEA for ≥60–99% asymptomatic stenosis at increased risk on BMT (moderate quality).
    expect(card.summary).toContain('ESO 2021 recommends endarterectomy for 60–99% stenosis at increased stroke risk on best medical therapy (moderate-quality evidence)');
    // AHA 2024 primary prevention (archived transcription): primary-prevention-2024-32 (I, C-EO) >70% shared decision-making;
    // -34 (IIb, B-R) >70% at low perioperative risk (r3 prev-a#1). CREST-2 (2025-11) postdates both guidelines.
    expect(card.summary).toContain('Asymptomatic: AHA 2024 recommends a shared decision above 70% (COR 1);');
    expect(card.atAGlance).toContainEqual({ situation: 'Asymptomatic >70%', action: 'Shared decision: revascularization or medical management; at low perioperative risk, adding revascularization may be reasonable (2b)', grade: 'AHA 2024 · COR 1; COR 2b · p. 26' });
    expect(urls(card)).toContain(pubmed('39429201'));
    // CREST-2 (PMID 41269206): 2.8 vs 6.0% stenting (P=0.02); 3.7 vs 5.3% endarterectomy (P=0.24).
    expect(card.summary).toMatch(/Postdating both, CREST-2 \(≥70%\) found fewer 4-year events with stenting.*\(2\.8 vs 6\.0%\).*\(3\.7 vs 5\.3%\)/);
    expect(urls(card)).not.toContain('https://www.nejm.org/doi/full/10.1056/NEJMoa2508800');
    expect(urls(card)).toContain(pubmed('41269206'));
    const crest = study('crest-2');
    // CREST-2 PMC13148431: no carotid-territory stroke/TIA/amaurosis fugax within 180 days; certified operators;
    // 106 (17%) and 111 (18%) medical-therapy patients later revascularized.
    expect(crest.population).toContain('without carotid-territory stroke, TIA or amaurosis fugax for 180 days');
    expect(crest.limits).toContain('Only certified high-volume operators took part, and 17–18% of medical-therapy patients later underwent revascularization');
    expect(crest.sources[0].access).toContain('PMC13148431');
  });

  it('reports BASIS as a positive trial with its population, early procedural risk and the guideline positions', () => {
    const card = topic('sicas');
    // BASIS (PMID 39235816): ages 35–80, TIA <90 days or stroke 14–90 days; composite included revascularization of the
    // qualifying artery after 30 days; 4.4 vs 13.5% (HR 0.32); 30-day stroke or death 3.2 vs 1.6%; dissection 14.5%.
    // 2026-12-25: the trial population stands on the study card, the guideline positions in the table.
    expect(study('basis').population).toContain('aged 35–80 with TIA within 90 days or stroke 14–90 days before enrollment');
    expect(card.summary).toContain('lowered a 1-year composite that included later revascularization of the qualifying artery (4.4 vs 13.5%), but 30-day stroke or death was 3.2 vs 1.6% and dissection occurred in 14.5%');
    // r3 prev-a#0: the guideline positions return, attributed rather than as an editorial verdict. AAN 2022 abstract (PMID 35314513):
    // "should not routinely recommend angioplasty alone ... outside clinical trials"; ESO 2022 abstract (PMID 36082254):
    // angioplasty and/or stenting "not recommended as a treatment of first choice".
    expect(card.atAGlance).toContainEqual({ situation: 'Angioplasty alone', action: 'Not routinely outside trials, and not first-line (both positions predate BASIS)', grade: 'AAN 2022; ESO 2022' });
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('35314513'), pubmed('36082254')]));
    // AAN 2022 recommendation 3: DAPT for those "who have low risk of hemorrhagic transformation"; the collapsed row keeps that condition.
    expect(card.summary).toContain('aspirin plus clopidogrel for up to 90 days if hemorrhagic-transformation risk is low (AHA 2021, 2a; AAN 2022), risk-factor control and no angioplasty or stenting as first treatment (COR 3: Harm). Stenting vs medical therapy: 30-day stroke or death was 14.7 vs 5.8% in SAMMPRIS;');
    expect(card.atAGlance).toContainEqual({ situation: 'Angioplasty or stenting as first treatment', action: 'Do not: harmful at 70–99% and at 50–69% stenosis', grade: 'AHA 2021 · COR 3: Harm' });
  });

  it('adds the pooled dissection trials and the AHA 2024 duration in place of an unsourced instruction', () => {
    const card = topic('dissection');
    // Kaufmann, JAMA Neurol 2024 (PMID 38739383): primary composite ischemic stroke, death or major bleeding at 90 days,
    // 3/218 (1.4%) vs 10/226 (4.4%), P=.06 "not statistically significant"; strokes OR 0.14; bleeding 2 vs 0 (r3 prev-a#5).
    expect(card.summary).toContain('Pooled CADISS/TREAT-CAD participant data (444 patients): 90-day ischemic stroke, death or major bleeding 1.4% with anticoagulation vs 4.4% with antiplatelets (P=0.06, not significant), with fewer strokes (OR 0.14) but 2 vs 0 bleeding events.');
    // AHA 2024 statement (PMID 38299330): "individualized and continued for at least 3 to 6 months".
    expect(card.summary).toContain('for 3–6 months (AHA 2024)');
    expect(card.atAGlance).toContainEqual({ situation: 'Start and duration', action: 'As soon as it is safe, for 3–6 months (at least 3 months: COR 1)', grade: 'AHA 2024 statement; AHA 2021 · COR 1' });
    expect(card.summary).not.toContain('Reassess the regimen');
    expect(urls(card)).not.toContain('https://doi.org/10.1161/STR.0000000000000457');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('38299330'), pubmed('38739383')]));
  });

  it('frames LV dysfunction and assist-device antithrombotics by source and date', () => {
    const { summary, atAGlance, consider } = topic('cardiac-sources');
    // secondary-prevention-2021-107 (IIb, B-R); AHA 2026 statement (PMID 42389837): anticoagulation "may be associated
    // with a lower risk of recurrent stroke and a net benefit when compared with antiplatelet therapy".
    expect(summary).not.toContain('not by itself an anticoagulation indication');
    // r3 prev-b#5: association wording, ungraded label, LVEF ≤40% or wall-motion definition and the evidence type from the abstract.
    // RE-ALIGN and PROACT Xa: warfarin is named, not only the drug class to avoid.
    expect(atAGlance).toContainEqual({ situation: 'Any mechanical valve', action: 'Warfarin, not a DOAC: dabigatran and apixaban caused more thromboembolism', grade: 'RE-ALIGN and PROACT Xa (trials)' });
    expect(atAGlance).toContainEqual({ situation: 'LV dysfunction without thrombus, sinus rhythm', action: 'Anticoagulant vs antiplatelet is uncertain: individualize with cardiology', grade: 'AHA 2021 · COR 2b' });
    expect(summary).toContain('LV dysfunction without thrombus (LVEF ≤40% or a wall-motion abnormality): a 2026 AHA statement (ungraded; meta-analysis of secondary trial analyses) reports anticoagulation may be associated with less recurrent stroke and net benefit vs antiplatelet therapy.');
    expect(summary).not.toContain('may lower recurrence');
    // secondary-prevention-2021-105 (IIa, C-LD) covers patients after stroke or TIA. ARIES-HM3 (PMID 37950897; NCT04069156):
    // first durable HeartMate 3 implant, investigator-mandated antiplatelet therapy excluded; 12-month survival free of
    // hemocompatibility events 74 vs 68%; nonsurgical bleeding RR 0.66; "no increase in stroke" (r3 prev-b#2).
    // 2026-12-25: + secondary-prevention-2021-108 (III: Harm, B-R), dabigatran instead of warfarin with an LVAD.
    expect(atAGlance).toContainEqual({ situation: 'Mechanical assist device (LVAD), stroke or TIA', action: 'Warfarin plus aspirin can be beneficial; dabigatran is harmful', grade: 'AHA 2021 · COR 2a; dabigatran COR 3: Harm' });
    expect(summary).toContain('LVAD (ARIES-HM3, 2023; first HeartMate 3): a VKA without aspirin was noninferior to a VKA plus aspirin for 12-month survival free of hemocompatibility events, with less nonsurgical bleeding and no more strokes.');
    expect(consider[1]).toBe('LVAD and a stroke: ARIES-HM3 did not test stopping aspirin after a stroke, and it excluded patients who needed antiplatelets for other conditions.');
    const aries = topic('cardiac-sources').sources.find(source => source.url === pubmed('37950897'));
    expect(aries).toMatchObject({ type: 'Randomized trial', checkedAt: '2026-10-22' });
    expect(aries.access).toContain('NCT04069156');
  });

  it('adds the 2026 LAAO trials after the guideline grades without changing them', () => {
    // 2026-12-25: closure has its own card; the grades and trials moved there unchanged.
    const card = topic('left-atrial-appendage-closure'), row = situation => card.atAGlance.find(item => item.situation === situation);
    expect(row('Long-term anticoagulation contraindicated, CHA₂DS₂-VASc ≥2')).toMatchObject({ action: 'Percutaneous closure is reasonable if the contraindication is nonreversible', grade: 'ACC/AHA 2023 · COR 2a' });
    expect(row('After stroke or TIA, lifelong anticoagulation contraindicated')).toMatchObject({ action: 'Closure may be reasonable if the patient can tolerate at least 45 days of anticoagulation', grade: 'AHA 2021 · COR 2b' });
    // CLOSURE-AF (PMID 41849741): not noninferior to "physician-directed best medical care (including direct oral
    // anticoagulants, if eligible)"; 16.8 vs 13.3 per 100 patient-years (r3 prev-b#3).
    expect(row('High bleeding risk on anticoagulation')).toMatchObject({ action: 'Closure may be an alternative, but noninferiority to best medical care (DOAC if eligible) was not shown: 16.8 vs 13.3 events per 100 patient-years', grade: 'ACC/AHA 2023 · COR 2b; CLOSURE-AF 2026 (high stroke and bleeding risk)' });
    // CHAMPION-AF (PMID 41910347): 3-year CV death, stroke or SE 5.7 vs 4.8%; non-procedure-related bleeding 10.9 vs 19.0%.
    // NCT04394546 excludes stroke or TIA within 30 days; its third primary endpoint (ischemic stroke + SE, 60 months) is
    // pending, primary completion 2027-12 (r3 prev-b#0). Margin 4.8 points (primary abstract); ischemic stroke HR 1.61
    // from the 2026 review PMID 42747337 (secondary; lead patch after r3 verification).
    expect(card.summary).toContain('CHAMPION-AF (anticoagulation candidates without stroke or TIA in the prior 30 days): closure was noninferior to a DOAC for 3-year cardiovascular death, stroke or embolism (5.7 vs 4.8%; margin 4.8 points), with less nonprocedural bleeding (10.9 vs 19.0%).');
    // The adverse signal follows the favorable result directly, as in the text before the split.
    expect(card.summary).toContain('with less nonprocedural bleeding (10.9 vs 19.0%). In CHAMPION-AF, reviews report numerically more ischemic strokes with closure (HR 1.61); its 5-year ischemic stroke or embolism endpoint is pending.');
    expect(card.sources.find(source => source.url === pubmed('41910347')).access).toContain('NCT04394546');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('41849741'), pubmed('41910347'), pubmed('42747337')]));
  });

  it('keeps guideline populations exact on the smaller prevention cards', () => {
    // aha-dyslipidemia-2026-4-2-6-1 and -3: LDL-C <70 (I) and a nonstatin toward <55 (IIa) are for ASCVD "not at very high risk"; -4 and -5 set <55 (I) at very high risk.
    expect(topic('lipid-management').atAGlance).toContainEqual({ situation: 'Atherosclerotic stroke or TIA, not very high risk', action: 'Statin ± ezetimibe to LDL-C <70 mg/dL; adding a nonstatin toward <55 is reasonable (2a)', grade: 'AHA 2021 and ACC/AHA 2026 · COR 1; <55 COR 2a' });
    // secondary-prevention-2021-31: no known CHD, no major cardiac embolic source, LDL-C >100 mg/dL.
    expect(topic('lipid-management').atAGlance).toContainEqual({ situation: 'Ischemic stroke, LDL >100 mg/dL, no known coronary disease or major cardiac source', action: 'Atorvastatin 80 mg daily', grade: 'AHA 2021 · COR 1' });
    expect(topic('secondary-prevention').atAGlance).toContainEqual({ situation: 'LDL >100, no known coronary disease or major cardiac source', action: 'Atorvastatin 80 mg (SPARCL)', grade: 'AHA 2021 · COR 1' });
    // secondary-prevention-2021-38 (I, B-R): glucose-lowering agents with proven cardiovascular benefit.
    expect(topic('secondary-prevention').atAGlance).toContainEqual({ situation: 'Diabetes', action: 'Glucose-lowering drugs with proven cardiovascular benefit', grade: 'AHA 2021 · COR 1' });
    // secondary-prevention-2021-98 (IIb, B-NR): "major ischemic stroke or intracranial hemorrhage", delay ≥4 weeks "if the
    // patient is hemodynamically stable"; ESC 2023 t17-2 (I, B) and t17-3 (IIa, C) from the archived transcription (r3 prev-b#1).
    // Table rows since the density pass of 2026-12-25; the summary says that the two guidelines differ.
    const endocarditis = topic('endocarditis');
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'Major ischemic stroke or ICH, hemodynamically stable', action: 'Delaying valve surgery for at least 4 weeks may be considered', grade: 'AHA 2021 · COR 2b' });
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'Valve surgery indicated after an ischemic stroke', action: 'Do not delay surgery if the patient is not comatose and CT or MRI excludes hemorrhage', grade: 'ESC 2023 · class I' });
    expect(endocarditis.atAGlance).toContainEqual({ situation: 'Valve surgery indicated after ICH', action: 'Consider delaying surgery more than 1 month if feasible, with frequent clinical and imaging reassessment', grade: 'ESC 2023 · class IIa' });
    expect(endocarditis.summary).toContain('AHA 2021 allows a wait of at least 4 weeks if hemodynamically stable, but ESC 2023 would not delay indicated valve surgery unless the patient is comatose or CT/MRI shows hemorrhage. After ICH both favor waiting, unless the patient is unstable.');
    // secondary-prevention-2021-77 (IIa, C-LD): bypass "can be beneficial". ESO 2023 (PMID 37021176, archived transcription,
    // 2026-12-25): only the hemorrhagic recommendation is graded (-9: weak, low certainty, "in case of cerebral haemodynamic
    // impairment and the presence of choroidal collaterals"); -10, -16, -17, -20 and -22 are expert consensus.
    const moyamoya = topic('moyamoya');
    expect(moyamoya.summary).toContain('can be beneficial to prevent recurrent ischemia (AHA 2021, 2a)');
    expect(moyamoya.consider[1]).toBe('Hemorrhagic presentation in adults: ESO 2023 recommends revascularization (evidence only for direct bypass) if hemodynamic impairment and choroidal collaterals are present (weak, low certainty).');
    expect(moyamoya.consider[2]).toContain('(ESO 2023, expert consensus): consider revascularization 6–12 weeks after the last event (in children, weigh the wait against further stroke), direct or combined rather than indirect in adults and combined where technically possible in children.');
    // ESO 2024 lacunar (PMID 38380638): "single antiplatelet treatment long-term, blood pressure control, and lipid lowering";
    // PMC10916806 PICO 2 consensus (12/12): antiplatelets "as soon as possible after stroke onset"; DAPT "short term according
    // to the CHANCE and POINT trials' protocols" may be reasonable (r3 prev-b#4). 2026-12-25: PICO 1 consensus (12/12), "no
    // evidence for withholding thrombolytic treatment".
    const lacunar = topic('lacunar-small-vessel');
    expect(lacunar.summary).toContain('Symptomatic lacunar stroke: do not withhold IVT from an eligible patient because the stroke looks lacunar (ESO 2024). Without IVT, start antiplatelets as soon as possible (ESO 2024 expert consensus; its text adds that short-term DAPT per CHANCE/POINT may be reasonable), then long-term single antiplatelet, BP control and lipid lowering per current guidelines (ESO 2024)');
    expect(lacunar.related).toEqual([{ label: 'Minor stroke DAPT', href: '#/evidence/minor-stroke-antiplatelets' }]);
  });

  it('matches the corrected study cards to their primary reports', () => {
    // TRIDENT (PMID 42019018): "most common adverse event leading to discontinuation was an increase of 20% or more in the serum creatinine".
    expect(study('trident').result).toContain('13.6% vs 6.0%, most often a creatinine rise ≥20%');
    expect(study('trident').result).not.toContain('mostly');
    // OCEANIC-STROKE bleeding report (PMID 42866879): lower GI bleeding 102 (1.7%) vs 59 (1.0%), csHR 1.75.
    const oceanic = study('oceanic-stroke');
    expect(oceanic.result).toContain('Ischemic stroke 6.2% vs 8.4%');
    expect(oceanic.result).toContain('lower gastrointestinal bleeding 1.7% vs 1.0% (csHR 1.75)');
    // Currency 2026-10-31 (secondary-prevention#8): + LIBREXIA-ACS (PMID 42670965) for the milvexian limits sentence.
    // 2026-12-10: + the US Sunharbo label for the regulatory sentence.
    expect(urls(oceanic)).toEqual([pubmed('41985132'), pubmed('42866879'), 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/221291Orig1s000lbl.pdf', pubmed('39225267'), pubmed('42670965'),
      // 2026-12-25: + the sponsors' LIBREXIA-STROKE announcement.
      'https://www.businesswire.com/news/home/20261213297901/en/Update-on-Phase-3-LIBREXIA-Stroke-Trial']);
  });

  it('dates only re-read sources to the review day and says what was read', () => {
    const reread = [];
    for (const id of SCOPE) for (const source of topic(id).sources) if (source.checkedAt === '2026-10-21') reread.push(source);
    for (const record of data.studies.filter(item => SCOPE.includes(item.relatedTopic))) for (const source of record.sources) if (source.checkedAt === '2026-10-21') reread.push(source);
    expect(reread.length).toBeGreaterThan(30);
    for (const source of reread) expect(source.access).toMatch(/abstract|full text|PMC/i);
    // Correction-bearing access notes were not re-checked today, so their dates stay.
    for (const id of ['optimas', 'sammpris', 'sparcl', 'ecst-2', 'cadiss', 'sps3-bp', 'progress']) {
      expect(study(id).sources[0].checkedAt).not.toBe('2026-10-21');
    }
  });
});
