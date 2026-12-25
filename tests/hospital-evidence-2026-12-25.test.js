// On-call and ward cards for specific populations, nursing and complications, evidence review of 2026-12-25. Expected values come from the
// sources named beside each assertion, read on that date: PMC full text, PubMed abstracts, or archived guideline transcriptions
// (git 4f8e99d:data/guidelines), which are secondary to full texts that could not be opened.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine, searchReference } from '../src/reference-search.js';
import { INSTITUTIONAL_BP_PROTOCOLS } from '../src/institutional-protocols.js';
import { SAFETY_TIERS } from '../src/clinical/safety-items.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const line = id => bottomLine(topic(id).summary);
const row = (id, situation) => topic(id).atAGlance.find(item => item.situation === situation);
const urls = id => topic(id).sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const first = query => searchReference(data.topics, query)[0]?.id;
const CARDS = ['sickle-cell-stroke', 'antiamyloid-vascular-risk', 'perioperative-stroke', 'cancer-stroke', 'hyperperfusion-syndrome', 'in-hospital-stroke', 'stroke-unit-nursing',
  'preexisting-disability', 'rural-telestroke', 'maternal-stroke', 'stroke-pneumonia', 'poststroke-dysphagia', 'pediatric-stroke', 'vte-prevention', 'inpatient-medical-complications'];

describe('on-call and ward cards', () => {
  it('put statements, not questions, at the bedside', () => {
    for (const id of CARDS) for (const item of topic(id).consider) expect(item, id).not.toMatch(/\?/);
  });
});

describe('stroke-unit nursing', () => {
  it('gives the standard schedule after IVT as the guideline sources and the Protocols tab have it', () => {
    // AHA 2021 nursing statement, EVT/ICU (PMID 33691467, archived): "every 15 minutes for 2 hours, every 30 minutes for 6 hours, and every hour for 16 hours".
    // ais-2026-74 (1, B-R): below 180/105 for at least the first 24 h.
    expect(line('stroke-unit-nursing')).toBe('After IVT, check neurological status and vital signs every 15 min for 2 h, every 30 min for 6 h, then every hour for 16 h, and keep BP below 180/105 mmHg for at least the first 24 h (AHA 2021 nursing statement; BP target AHA 2026, COR 1).');
    expect(row('stroke-unit-nursing', 'After IVT, first 24 h').action).toBe('Neurological and vital-sign checks every 15 min for 2 h, every 30 min for 6 h, then every hour for 16 h; BP below 180/105');
    expect(INSTITUTIONAL_BP_PROTOCOLS.afterIVT24h).toMatchObject({ target: 'BP <180/105', protocol: expect.stringContaining('Monitor q15 min × 2h → q30 min × 6h → q1h × 16h') });
    // Same statement: restart the schedule after thrombectomy even without a thrombolytic; extremity "every 15 minutes for 1 hour, every 30 minutes for 1 hour, and every hour for 4 hours". ais-2026-76 (2a);
    // ais-2026-77 (3: Harm): intensive SBP reduction below 140 for 72 h after successful EVT of an anterior circulation LVO.
    expect(row('stroke-unit-nursing', 'After EVT')).toEqual({ situation: 'After EVT', action: 'Restart the same schedule, even without IVT; BP at or below 180/105. After successful EVT for an anterior LVO, do not lower SBP below 140 in the first 72 h', grade: 'AHA 2021 nursing statement; BP AHA 2026 · COR 2a; COR 3: Harm' });
    expect(row('stroke-unit-nursing', 'After EVT, access site and limb').action).toBe('Every 15 min for 1 h, every 30 min for 1 h, then hourly for 4 h');
  });
  it('gives the fever, glucose and swallowing thresholds and keeps the reduced schedule apart', () => {
    // AHA 2021 nursing statement, posthyperacute (PMID 33691469, archived): at least 4 times a day for 3 days; >37.5 °C; >180 mg/dL.
    expect(row('stroke-unit-nursing', 'Fever, days 1–3').action).toBe('Temperature at least 4 times a day; acetaminophen above 37.5 °C');
    expect(row('stroke-unit-nursing', 'Glucose, days 1–3').action).toBe('Finger-prick at least 4 times a day; insulin above 180 mg/dL');
    // ais-2026-160 (1): swallow screen before any oral intake.
    expect(row('stroke-unit-nursing', 'Before any food, fluid or tablets').action).toBe('Swallow screen; nothing by mouth until the patient passes it');
    // OPTIMISTmain abstract (PMID 40412428): 31.7 vs 30.9%, RR 1.03 (0.92–1.15), margin 1.15, p for noninferiority 0.057, "weak evidence".
    const reduced = topic('stroke-unit-nursing').summary.split('. ').at(-1);
    expect(reduced).toMatch(/^Fewer checks \(every 15 min for 2 h, every 2 h for 8 h, then every 4 h to 24 h\) in patients stable with NIHSS <10 within 2 h of starting IVT/);
    expect(reduced).toContain('weak evidence of noninferiority');
  });
});

describe('acute stroke in specific populations', () => {
  it('sickle cell: transfusion leads, IVT follows, children are excluded', () => {
    // Ferro 2021 (PMC8357668): "started immediately ... (ideally within 2 h of acute neurological symptom onset)"; Hb >8.5 g/dL, "exchange transfusion is suggested".
    expect(line('sickle-cell-stroke')).toBe('New neurological deficit in sickle cell disease: call stroke and hematology together, get CT and CTA, and start red cell transfusion at once (ideally within 2 h of onset), preferably by exchange (ASH 2020).');
    // Light 2023 (PMC10112470): "initial simple transfusion using C, E, and Kell-matched blood, targeting a hemoglobin concentration of 10–11 g/dl".
    expect(topic('sickle-cell-stroke').summary).toContain('first give a simple transfusion (C-, E- and K-matched, to hemoglobin 10–11 g/dL)');
    // Creary 2024 (PMC11455693): guidelines "recommend against intravenous tissue plasminogen activator in children with SCA".
    expect(topic('sickle-cell-stroke').summary).toContain('IVT does not replace transfusion; guidelines advise against IVT in children with sickle cell anemia');
    expect(topic('sickle-cell-stroke').caution).toContain('not from the guideline text');
    // primary-prevention-2024-42 and -43 (COR 1, B-R).
    expect(topic('sickle-cell-stroke').consider[1]).toContain('scheduled transfusion to keep Hb S <30% (AHA 2024, COR 1 each)');
    expect(urls('sickle-cell-stroke')).toEqual(expect.arrayContaining(['33586004', '37082003', '39304580', '43171219', '39429201'].map(pubmed)));
    expect(topic('pediatric-stroke').consider[0]).toContain('do not give IVT');
  });
  it('pregnancy: a target, a time and drugs for severe hypertension', () => {
    // AHA/ACC 2025 5-5-3 (1, B-R) and 5-5-5 (3: Harm, C-LD); ACOG 767 abstract: IV labetalol, hydralazine, immediate-release oral nifedipine, within 30–60 min.
    // Threshold, limit, drugs to use and drugs to avoid are table rows since the density pass of the same day.
    expect(row('maternal-stroke', 'SBP ≥160 or DBP ≥110, confirmed within 15 min (also postpartum)')).toMatchObject({ action: 'Emergency: lower BP to <160/110 mmHg within 30–60 min', grade: 'AHA/ACC 2025 · COR 1 in pregnancy' });
    expect(row('maternal-stroke', 'Drugs for severe hypertension')).toMatchObject({ action: 'IV labetalol, IV hydralazine or immediate-release oral nifedipine', grade: 'ACOG 2019 committee opinion' });
    // ais-2026-69 (1, C-EO) names preeclampsia/eclampsia.
    expect(row('maternal-stroke', 'Preeclampsia or eclampsia')).toMatchObject({ action: 'Give magnesium, and treat BP early even in ischemic stroke', grade: 'AHA 2026 maternal statement; BP AHA/ASA AIS 2026 · COR 1' });
    expect(row('maternal-stroke', 'BP drugs to avoid in pregnancy')).toMatchObject({ action: 'No ACE inhibitor, ARB, direct renin inhibitor, nitroprusside, atenolol or mineralocorticoid receptor antagonist', grade: 'AHA/ACC 2025 · COR 3: Harm' });
    // AHA 2026 maternal statement (archived): "avoiding sympathomimetics, serotonergic medications, and ergot derivatives (eg, methylergonovine) in these patients if possible".
    expect(row('maternal-stroke', 'Postpartum with preeclampsia, RCVS, recent SAH or thrombectomy').action).toBe('Avoid sympathomimetics, serotonergic drugs and ergots such as methylergonovine if possible');
    expect(urls('maternal-stroke')).toEqual(expect.arrayContaining(['40811516', '30575639', '41582814'].map(pubmed)));
  });
  it('cancer and antiamyloid therapy agree with the Encounter IVT checklist', () => {
    // AHA 2026 statement (PMID 41623113, archived): standard criteria; blood count and coagulation first; no IVT with brain metastases.
    expect(line('cancer-stroke')).toContain('use the standard IVT criteria, but first check blood count, coagulation and imaging for metastases (generally no IVT with brain metastases)');
    const contraindicated = SAFETY_TIERS.find(([tier]) => tier === 'absolute')[1].map(item => item.id);
    expect(contraindicated).toEqual(expect.arrayContaining(['giMalignancy', 'intracranialTumor', 'lecanemab']));
    expect(topic('cancer-stroke').caution).toContain('lists GI malignancy and intra-axial brain tumor as generally contraindicated');
  });
  it('surgery: response goals after it, and the waiting time before it', () => {
    // AHA 2021 statement (PMID 33827230, archived): CT/MRI <25 min, needle <60 min, puncture <75 min from symptom discovery.
    expect(topic('perioperative-stroke').summary).toContain('CT or MRI within 25 min, IVT within 60 min, arterial puncture within 75 min');
    // Glance 2022 abstract (PMID 35767247): AOR 5.01 at 61–90 days and 4.76 at 181–360 days against no prior stroke.
    expect(topic('perioperative-stroke').summary).toContain('AHA/ACC 2024 considers a delay of at least 3 months reasonable; the AHA 2021 statement suggested at least 6 months, possibly 9. In US Medicare patients aged ≥66, the odds of perioperative stroke leveled off after about 90 days but stayed about 5 times those of patients without prior stroke (adjusted OR 4.76 at 6–12 months)');
    expect(topic('perioperative-stroke').caution).toContain('as reported in a review; the 2026 edition has not been reviewed here');
  });
  it('in hospital, after carotid procedures and without stroke expertise: the first sentence is an order', () => {
    // AHA 2022 statement (PMID 35137601, archived full text).
    expect(line('in-hospital-stroke')).toMatch(/^Suspected stroke in an inpatient: activate the stroke alert at once, establish last known well, get CT and CTA/);
    // Ogasawara 2007 abstract (PMID 18077950): poor postoperative BP control and intracranial hemorrhage after CEA (p=0.0164), not after CAS.
    expect(line('hyperperfusion-syndrome')).toContain('control blood pressure strictly to that team’s target');
    expect(topic('hyperperfusion-syndrome').settings).toContain('on-call');
    expect(topic('hyperperfusion-syndrome').summary).toContain('with a wide interval (RR 5.18, 95% CI 1.0–26.8)');
    // ais-2026-31 (1), -33 (2a), -38 (1), -42 (2a); Stamm 2023 abstract (PMID 37581671): ≤120 min recommended, median 174 min;
    // 2021 destination-plan consensus (PMID 33691507, archived): door-in-door-out "with a goal of ≤60 min".
    expect(line('rural-telestroke')).toBe('No stroke expertise on site: use telestroke for the IVT decision (AHA 2026, COR 1), or telephone a stroke specialist if there is none (2a), with teleradiology for rapid image review (COR 1).');
    expect(topic('rural-telestroke').summary).toContain('published door-in-door-out goals range from ≤60 to ≤120 min, but the median was 174 min in a US registry (2019–2021)');
  });
});

describe('ward complications', () => {
  it('dysphagia: tablets count as intake', () => {
    // ESO/ESSD 2021 recommendation 2 (strong): no food, liquid "including oral medication" before screening. ais-2026-160 (1), -167 (1).
    expect(line('poststroke-dysphagia')).toBe('Give nothing by mouth, including tablets, until the patient passes a bedside swallow screen (AHA 2026, COR 1; ESO/ESSD 2021).');
    expect(topic('poststroke-dysphagia').summary).toContain('Screen nutrition early, preferably within 48 h of admission (COR 1)');
  });
  it('VTE: compression improves survival, not disability', () => {
    // CLOTS 3 final report abstract (PMID 26418530): survival to 6 months HR 0.86 (0.73–0.99; p = 0.042), "no improvement in disability". The 30-day deaths alone (p=0.057) read as no benefit.
    expect(topic('vte-prevention').caution).toBe('IPC did not reduce disability in CLOTS 3, although survival to 6 months was better (HR 0.86, 95% CI 0.73–0.99).');
    expect(urls('vte-prevention')).toContain(pubmed('26418530'));
  });
  it('points from the pneumonia card, which covers non-ventilated patients, to the ceftriaxone advice for ventilated ICH', () => {
    // ESO 2026 (PMID 42095755): non-ventilated adults. AHA/ASA ICH 2026 section 4.3.2 (2b): one ceftriaxone dose if ventilation is expected beyond 48 h.
    expect(topic('stroke-pneumonia').caution).toContain('non-ventilated adults within 7 days of stroke (ventilated patients with ICH: see Systemic complications)');
    expect(topic('stroke-pneumonia').related).toContainEqual({ label: 'Systemic complications', href: '#/evidence/inpatient-medical-complications' });
    expect(row('inpatient-medical-complications', 'Ventilated after ICH').action).toContain('ceftriaxone');
  });
  it('stay searchable by the words of their tables', () => {
    expect(first('ceftriaxone')).toBe('inpatient-medical-complications');
    expect(searchReference(data.topics, 'tracheostomy').slice(0, 2).map(card => card.id)).toContain('inpatient-medical-complications');
    expect(searchReference(data.topics, 'urinary retention').map(card => card.id)).toContain('inpatient-medical-complications');
    for (const query of ['neuro checks', 'vital signs']) expect(first(query), query).toBe('stroke-unit-nursing');
    expect(searchReference(data.topics, 'glucose').map(card => card.id)).toContain('inpatient-medical-complications');
    // Words a caller would type: drug and symptom names rather than the card's own terms.
    for (const [query, id] of [['exchange transfusion', 'sickle-cell-stroke'], ['lecanemab tpa', 'antiamyloid-vascular-risk'], ['vital signs after tpa', 'stroke-unit-nursing'],
      ['monitoring after TNK', 'stroke-unit-nursing'], ['stroke after surgery', 'perioperative-stroke'], ['rectal aspirin', 'poststroke-dysphagia'], ['GI bleed', 'inpatient-medical-complications']]) expect(first(query), query).toBe(id);
    expect(first('moyamoya')).toBe('moyamoya');
  });
});
