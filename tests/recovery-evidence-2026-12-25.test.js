// Recovery, cognition and access cards, evidence review of 2026-12-25. Expected values come from the sources named beside each
// assertion, read on that date: PMC full text, PubMed abstracts, archived guideline transcriptions (git 4f8e99d:data/guidelines) or
// AHA's own three-page summary of the 2026 AHA/ASA rehabilitation guideline for physical therapists. The guideline itself
// (PMID 42657476) could not be read, so no card gives a class or level from it.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine, searchReference } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const line = id => bottomLine(topic(id).summary);
const row = (id, situation) => topic(id).atAGlance.find(item => item.situation === situation);
const text = card => [card.summary, ...card.consider, card.caution].join('\n');
const PT_SUMMARY = 'https://professional.heart.org/en/-/media/PHD-Files-2/Science-News/2/2026/Top-Take-Home-Messages-Stroke-Rehab-Physical-Therapists.pdf';

describe('driving and work', () => {
  const card = topic('driving-work');
  it('opens with the interval for the many patients without seizures', () => {
    // CSBPR 2025 Part Three (PMC12928792) 4.5.1: "advised to stop driving for at least 1 mo after a stroke"; after TIA "until a comprehensive
    // neurological assessment is completed, and findings indicate no residual loss of functional ability and discloses no obvious risk of sudden recurrence".
    expect(line('driving-work')).toBe('Advise no driving for at least 1 month after a stroke and, after a TIA, until a full neurological assessment shows no residual functional loss and no obvious risk of sudden recurrence (CSBPR 2025, Canada, strong; US rules vary by state).');
    // 4.5.2: "a full comprehensive driving evaluation, including a government-sanctioned on-road assessment, should be considered".
    expect(card.consider[0]).toContain('consider a comprehensive driving evaluation with an on-road test (CSBPR 2025, strong)');
    expect(card.caution).toContain('Canadian guidance and a position statement are not state law or individual clearance');
    expect(card.settings).toEqual(['hospital', 'clinic']);
  });
  it('reports the vocational rehabilitation trial beside the recommendation to refer', () => {
    // RETAKE (PMID 42117778): 165/257 (64.2%) vs 117/197 (59.4%), adjusted OR 1.12 (0.8–1.87), P=0.36.
    expect(card.consider[2]).toContain('did not significantly raise return to work at 12 months (64.2 vs 59.4%)');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('41258868'), pubmed('42117778')]));
  });
});

describe('mood, suicide risk and fatigue', () => {
  const card = topic('psychosocial-recovery');
  it('names suicide risk in the bottom line and says what to do with the answer', () => {
    expect(line('psychosocial-recovery')).toContain('ask about suicidal thoughts');
    // NEJM 2020 review (PMC7116087): "the suicidal person, family members, and those who provide care should all take part in ensuring a safe
    // environment, with removal of the means of suicide such as guns" (for everyone at risk); "if the risk of suicide is considered to be high or
    // uncertain, the person should be referred immediately to mental health services". 988 by telephone or text: PMID 42084871 abstract.
    // Density pass of the same day: the question and the answer are table rows.
    expect(row('psychosocial-recovery', 'Every patient').action).toBe('Screen for depression with a structured inventory, and ask directly about suicidal thoughts (the PHQ-2 does not)');
    expect(row('psychosocial-recovery', 'Suicidal thoughts')).toMatchObject({ action: 'Assess the risk at that visit and plan removal of firearms and other lethal means. High or uncertain risk: immediate mental health referral. US crisis line: call or text 988', grade: 'NEJM 2020 review (not stroke-specific)' });
    expect(card.consider[0]).toBe('Ask about suicidal thoughts beyond the first year too, and when no depression is known. If the answer is yes, plan with the patient and family how to remove firearms and other lethal means (NEJM 2020 review).');
    // Ontario cohort (PMC13009222): 64,719 pairs, prior major depression and self-harm excluded; 11.1 vs 3.2 per 10,000 person-years;
    // HR 2.87 (2.35–3.51); 203 of 301 events (67.4%) after the first year; "up to 80% of those who had an episode of self-harm or died by suicide
    // after a stroke did not have major depression"; major depression HR 12.26, age 18–40 vs ≥80 HR 4.34.
    expect(card.summary).toContain('64,719 matched pairs (earlier major depression or self-harm excluded): 11.1 vs 3.2 per 10,000 person-years (HR 2.87, 95% CI 2.35–3.51). Two-thirds of these events came after the first year, and most of those patients had no diagnosis of major depression, although risk was highest with it and at younger ages.');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('40913243'), pubmed('31940700'), pubmed('42084871'), pubmed('41724587')]));
    expect(searchReference(data.topics, 'suicide').map(record => record.id)[0]).toBe('psychosocial-recovery');
  });
  it('gives the antidepressant checkpoints and the later modafinil evidence', () => {
    // CSBPR 2025 section 1.4 (strong): mood not improved "2–4 wks after initiating treatment"; good response, "a minimum of 6–12 mos".
    expect(row('psychosocial-recovery', 'On an antidepressant')).toMatchObject({ action: 'No better at 2–4 weeks: check adherence, then raise the dose, add or switch. Good response: continue for at least 6–12 months', grade: 'CSBPR 2025 · strong' });
    // PMID 41724587: "Modafinil did not significantly improve overall fatigue severity on the MFI or FSS."
    expect(card.consider[1]).toContain('a 2026 meta-analysis (2 RCTs, 2 observational studies) found no significant effect on overall fatigue');
    expect(row('psychosocial-recovery', 'Fatigue: treatment')).toMatchObject({ action: expect.stringContaining('no antidepressant without depression or anxiety'), grade: 'CSBPR 2025 · strong (low quality; antidepressant moderate)' });
  });
});

describe('follow-up, falls and rehabilitation access', () => {
  it('sets the first visit, the yearly fall check and the FAST result', () => {
    const card = topic('poststroke-primary-care');
    // AHA/ASA 2021 statement (archived transcription): first visit "generally within 1–3 weeks"; confirm mechanism, workup and DAPT stop date.
    expect(line('poststroke-primary-care')).toContain('within 1–3 weeks of discharge');
    expect(line('poststroke-primary-care')).toContain('the stop date for dual antiplatelet therapy');
    // AHA summary, message 2: evaluation "as soon as possible after stroke with annual follow-ups".
    expect(card.summary).toContain('Assess fall risk as soon as possible after stroke and then every year');
    // FAST (PMC13010266): IRR 0.67 (0.48–0.94); fallers 56 vs 59%, P=0.52.
    expect(card.summary).toContain('IRR 0.67, 95% CI 0.48–0.94), although the proportion who fell did not differ significantly');
    expect(urls(card)).toContain(PT_SUMMARY);
  });
  it('states the preferred facility with the edition behind it', () => {
    const card = topic('rehab-access');
    // AHA/ASA 2025 policy statement (archived transcription): facility care is "at least 3 hours a day 5 days per week"; it is preferred to a
    // skilled nursing facility (2016 Class 1); skilled nursing when "unable to tolerate 15 hours of therapy per week and with barriers to home discharge".
    expect(line('rehab-access')).toBe('Refer patients who can take part in about 3 h of therapy a day, 5 days a week, to an inpatient rehabilitation facility rather than a skilled nursing facility (AHA/ASA 2025 policy statement, restating a 2016 Class 1 recommendation).');
    expect(card.caution).toContain('The 2016 guideline was replaced in August 2026; what the new one says about the choice of facility was not reviewed.');
    // AHA summary, message 8: home health and telerehabilitation "are reasonable alternatives" when clinic access is limited or absent.
    expect(card.summary).toContain('home health rehabilitation or telerehabilitation is a reasonable alternative');
    for (const query of ['SNF', 'IRF']) expect(searchReference(data.topics, query).map(record => record.id), query).toContain('rehab-access');
  });
});

describe('handoffs and stroke programs', () => {
  it('names what the handoff must carry and when to ask about the care partner', () => {
    const card = topic('transitions-care');
    // AHA/ASA 2021 (archived transcription): first visit "generally within 1–3 weeks"; "Confirm the stroke mechanism"; "Prioritize deferred carotid
    // imaging and rhythm monitoring"; "Review DAPT eligibility and its intended stop date".
    expect(card.consider[0]).toContain('the stroke cause, pending carotid imaging or rhythm monitoring, and the stop date for dual antiplatelet therapy (AHA/ASA 2021)');
    // AHA 2024 (archived transcription): caregiver burden most prevalent "after a period of 6 to 12 months"; caregiver needs "must also be assessed".
    expect(card.consider[1]).toContain('again at 6–12 months, when caregiver burden is reported most often (AHA 2024 statement)');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('38557155'), pubmed('34261351')]));
    // The 2024 statement analyzes how trials reported seven person-centered domains; it lists no discharge steps, so the steps are labeled practice points.
    expect(line('transitions-care')).toContain('(practice points; the AHA 2024 transitions statement supports coordination, information and family involvement in general)');
  });
  it('gives the program card facts from its linked studies instead of restating the summary', () => {
    const card = topic('stroke-program-quality');
    // PMC12616356, direct arrivals: "alerting the neurointerventional team based on ... pre-notification of LVO stroke" −21.9 (−42.5 to −1.3) and
    // "a brain CT and CTA in all patients presenting ≤24 hours from time last known well" −6.6 (−11.8 to −1.5) minutes; retrospective registry cohort.
    expect(card.consider[0]).toContain('alert the neurointerventional team on EMS prenotification of a possible LVO (−21.9 min, 95% CI −42.5 to −1.3) and do CT plus CTA in every patient within 24 h of last known well (−6.6 min, −11.8 to −1.5)');
    expect(card.consider[0]).toContain('not proof of effect');
    // PMID 42028301 abstract: sensitivity 0.87, specificity 0.95; "poor performance was observed in ICA Type I and posterior circulation occlusion".
    expect(card.consider[1]).toContain('pooled sensitivity 0.87, specificity 0.95 (11 studies), poor in the posterior circulation; a negative result does not rule out an occlusion');
    // PMID 41862204 abstract: "No significant differences were found in disability and all cause mortality."
    expect(card.summary).toContain('without a significant difference in disability or mortality');
    expect(card.related.map(link => link.href)).toEqual(['#/evidence/code-stroke-activation', '#/evidence/rural-telestroke']);
  });
});

describe('2026 AHA/ASA rehabilitation guideline', () => {
  it('is used only through AHA\'s summary for physical therapists, never with a class or level', () => {
    const motor = topic('motor-recovery');
    // Messages 4–7 of the summary.
    expect(line('motor-recovery')).toContain('walking training started early in the subacute phase and kept up in the chronic phase improves walking without more serious adverse events');
    expect(motor.consider[0]).toBe('Body-weight-supported treadmill and robot-assisted training have not improved walking more than task-specific practice (same AHA summary).');
    expect(motor.consider[1]).toBe('Foot drop: functional electrical stimulation and an ankle-foot orthosis give similar gains (same AHA summary).');
    expect(row('motor-recovery', 'After discharge').action).toContain('At least 150 min a week of moderate aerobic activity plus strength and balance training 2–3 days a week');
    // Table rows taken from the summary say that it gives no class.
    for (const item of motor.atAGlance.filter(entry => entry.grade.startsWith('AHA'))) expect(item.grade).toBe('AHA summary of the 2026 guideline · no class given');
    // Cochrane 2026 (PMID 42954433) abstract: "we did not find evidence that the use of levodopa or dopamine agonists improves motor function"; very low
    // certainty for motor scores, low for dichotomous motor outcomes.
    expect(motor.summary).toContain('There is no evidence that levodopa or dopamine agonists improve motor function (Cochrane 2026, 12 RCTs, 1,860 participants, low to very low certainty');
    for (const id of ['motor-recovery', 'poststroke-primary-care', 'rehab-access']) {
      const card = topic(id);
      expect(card.summary, id).toContain('(AHA summary of the 2026 AHA/ASA rehabilitation guideline)');
      expect(card.sources.find(source => source.url === PT_SUMMARY), id).toMatchObject({ type: 'Educational resource', checkedAt: '2026-12-25', access: expect.stringContaining('no classes or levels') });
      expect(text(card), id).not.toMatch(/rehabilitation guideline[^.;)]*(?:COR|LOE)/);
    }
  });
  it('is disclosed as not reviewed on the recovery cards that do not use it', () => {
    for (const id of ['aphasia', 'visual-recovery', 'psychosocial-recovery']) {
      expect(topic(id).caution, id).toContain('The August 2026 AHA/ASA rehabilitation guideline was not reviewed.');
      expect(urls(topic(id)), id).toContain(pubmed('42657476'));
    }
  });
});

describe('language, vision and spasticity', () => {
  it('offers digital speech-language therapy as an option, not only an add-on', () => {
    // ESO 2025 (PMC12098336) Table 4: "either in-person or digitally-delivered SLT"; in-person plus digital "rather than usual in-person SLT".
    expect(topic('aphasia').summary).toContain('in person (ideally with added digital practice) or digitally, one-to-one or in groups (all suggested)');
    // CSBPR 2025 section 1.1 (strong; low quality): screening strategies "that do not rely on verbal communication".
    expect(topic('aphasia').consider[1]).toBe('Screen for depression with a method that does not rely on speech (CSBPR 2025, strong; low-quality evidence).');
  });
  it('covers glasses and driving advice after visual impairment', () => {
    // ESO 2025 (PMC12098360): "should wear their prescribed spectacles and these should be updated promptly if lost/broken or old".
    expect(topic('visual-recovery').consider[0]).toContain('replace lost, broken or outdated ones promptly (ESO 2025 expert consensus)');
    expect(topic('visual-recovery').related.map(link => link.href)).toContain('#/evidence/driving-work');
  });
  it('opens spasticity with the referral and rates stretching and oral agents as the AHA 2026 table does', () => {
    const card = topic('spasticity');
    // PMC13063836: "promote timely referral to spasticity specialists"; early intervention is treatment within the first 3 months.
    expect(line('spasticity')).toBe('Refer for rehabilitation assessment as soon as raised tone or restricted movement causes pain or affects hygiene, positioning, mobility or care, before contracture and secondary impairment set in (AHA 2026 statement).');
    // Table: stretching "Not effective as standalone treatment"; oral agents "Modest tone reduction; often limited by sedation".
    expect(card.consider[1]).toContain('Passive stretching alone is not effective; combine it with other rehabilitation. Oral baclofen or tizanidine lowers tone modestly and is often limited by sedation');
    expect(card.consider[0]).toContain('Generalized spasticity: intrathecal baclofen is effective but needs monitoring');
    expect(card.sources.find(source => source.url === pubmed('41608795')).access).toContain('treatment table read 2026-12-25');
  });
});

describe('cognition, sleep and brain health', () => {
  it('names a cognitive screen and separates delirium and reversible contributors', () => {
    const card = topic('poststroke-cognition');
    // AHA 2023 (PMC12723706): "no gold standard"; "MoCA generally being recommended over the MMSE"; delirium "in about 25% of admitted patients".
    expect(line('poststroke-cognition')).toContain('no brief test is the gold standard, but MoCA is generally recommended over MMSE (AHA 2023)');
    expect(card.consider[0]).toContain('exclude delirium first (about 25% of admitted patients)');
    expect(card.consider[1]).toContain('check TSH and vitamin B12');
  });
  it('shows both sides of the evidence on PAP and vascular events', () => {
    const card = topic('sleep-brain-health');
    // secondary-prevention-2021-49 (2b, evaluation) and -48 (2a, PAP); AHA/ASA ICH 2026 section 7.1 (2b, C-LD) from the AHA nursing slide set.
    // Each guideline keeps its own verb: 2021 "evaluation"; ICH 2026 "screening", and its slide names no test.
    expect(line('sleep-brain-health')).toBe('After ischemic stroke or TIA, consider evaluating for obstructive sleep apnea (AHA 2021, 2b); after ICH, screening for it may be useful (AHA/ASA ICH 2026, 2b).');
    expect(card.summary).toContain('PAP can be beneficial for the apnea, blood pressure and daytime sleepiness (AHA 2021, 2a); prevention of vascular events is not established');
    // JAMA 2023 (PMID 37787793): 4,186 patients, HR 1.01 (0.87–1.17); ≥4 h a day, HR 0.69 (0.52–0.92), on-treatment.
    expect(card.consider[0]).toContain('showed no reduction (HR 1.01, 95% CI 0.87–1.17); patients using it at least 4 h a day had fewer events (HR 0.69, 0.52–0.92), a nonrandomized comparison');
    // PMID 41297370: OR 0.45 (0.28–0.78). ClinicalTrials.gov NCT03812653: completed 2026-07-08, no results posted.
    expect(card.consider[0]).toContain('fewer recurrent events (OR 0.45, 0.28–0.78) but no significant gain in functional independence');
    expect(card.caution).toContain('no results had been posted or published as of December 25, 2026, so early CPAP is not proven to improve recovery or prevent recurrence');
    expect(urls(card)).toContain('https://clinicaltrials.gov/study/NCT03812653');
    // The trial is named in the limits, which search does not read, so it is a keyword.
    for (const query of ['CPAP', 'Sleep SMART']) expect(searchReference(data.topics, query).map(record => record.id), query).toContain('sleep-brain-health');
  });
  it('leads brain health with blood pressure and keeps the limits for people after stroke', () => {
    const card = topic('lifelong-brain-health');
    // aha-hypertension-guideline-2025-5-3-9-4-1 (I, A). SPRINT MIND (PMID 30688979); US POINTER (PMID 40720610).
    expect(line('lifelong-brain-health')).toBe('In adults with hypertension, treat to SBP <130 mmHg to prevent mild cognitive impairment and dementia (AHA/ACC 2025, COR 1).');
    expect(card.summary).toContain('lowered mild cognitive impairment (HR 0.81, 95% CI 0.69–0.95) but not significantly dementia (HR 0.83, 0.67–1.04)');
    expect(card.consider[0]).toContain('0.029 SD per year, 95% CI 0.008–0.050');
    // AHA 2023 (PMC12723706): blood pressure treatment after stroke has "so far failed to show positive impacts on cognitive function".
    expect(card.caution).toContain('has not been shown to improve cognition (AHA 2023)');
    for (const query of ['cannabis', 'marijuana']) expect(searchReference(data.topics, query).map(record => record.id), query).toContain('lifelong-brain-health');
    expect(card.consider[1]).toContain('OR 1.37, 95% CI 1.14–1.65');
  });
  it('gives contraception advice on the sex and gender card without repeating the first-stroke card', () => {
    const card = topic('sex-gender-stroke');
    // WSO 2025 abstract: "comparable efficacy"; "less likely to receive timely acute treatment". AHA 2022 (archived transcription): thrombectomy
    // effect on the modified Rankin Scale "does not differ between men and women"; thrombectomy "may be underused in women".
    expect(line('sex-gender-stroke')).toContain('women are less likely to receive timely acute treatment (WSO 2025 statement; for thrombectomy also the AHA 2022 statement)');
    // primary-prevention-2024-70 (IIa, C-LD) and -41 (I, C-LD); Danish cohorts PMID 39938934 and 42624314.
    expect(card.consider[0]).toContain('a progestin-only or nonhormonal method is reasonable instead of one containing estrogen (AHA/ASA 2024, 2a; COR 1 with migraine with aura)');
    expect(card.consider[0]).toContain('the levonorgestrel intrauterine device was not linked to ischemic stroke; they disagree about progestin-only pills and implants');
    expect(card.related.map(link => link.href)).toEqual(['#/evidence/primary-prevention', '#/evidence/maternal-stroke']);
  });
});
