// The cards outside acute ICH care after the 2026 AHA/ASA ICH guideline (PMID 43202381) replaced the 2022 edition: reversal, CAA and
// recurrence, seizures, prognosis, goals of care, lipids, BP, and the care, systems and recovery cards. Classes and levels were read on
// 2026-12-25 in AHA's two slide sets (the nursing set gives class and level, the clinical set and the figures the class only); the
// full text was not read. ICAA/WSO, ESO, NCS, ACC/AHA 2023 and AHA/ACC 2025 grades come from the archived or PMC full texts.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { bottomLine, searchReference, summarySentences } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const grades = id => (topic(id).recommendations || []).filter(rec => rec.id.startsWith('ich-2026-')).map(rec => [rec.id, rec.cor, rec.loe]);
const row = (id, situation) => topic(id).atAGlance.find(item => item.situation === situation);
const text = card => [card.summary, ...(card.atAGlance || []).flatMap(item => Object.values(item)), ...card.consider, card.caution].join('\n');

const CARDS = ['antithrombotic-reversal', 'caa-ich-recurrence', 'poststroke-seizures', 'neuroprognostication', 'goals-of-care', 'lipid-management',
  'bp-prevention', 'vte-prevention', 'inpatient-medical-complications', 'stroke-program-quality', 'rural-telestroke', 'stroke-unit-nursing', 'recovery'];

describe('ICH outside the first hours: 2026 AHA/ASA recommendations', () => {
  it('gives the class and level read in the slide sets', () => {
    // Section 4.2.1 table and Figure 3 (classes only).
    expect(grades('antithrombotic-reversal')).toEqual([
      ['ich-2026-4.2.1-stop-and-reverse', '1', 'C-LD'], ['ich-2026-4.2.1-reversal-60-min', '2a', 'C-LD'], ['ich-2026-4.2.1-factor-xa-pcc', '2b', 'Not stated'],
      ['ich-2026-4.2.1-vka-inr-2', '1', 'Not stated'], ['ich-2026-4.2.1-vka-inr-1.3-1.9', '2b', 'Not stated'], ['ich-2026-4.2.1-dabigatran', '2a', 'Not stated']]);
    // Sections 8.1.3 and 8.1.4.
    expect(grades('caa-ich-recurrence')).toEqual([
      ['ich-2026-8.1.3-valve-lvad', '2a', 'C-LD'], ['ich-2026-8.1.3-af-doac', '2b', 'B-R'], ['ich-2026-8.1.3-laa-closure', '2b', 'C-LD'],
      ['ich-2026-8.1.3-antiplatelet', '2b', 'B-R'], ['ich-2026-8.1.4-statin', '2b', 'B-NR'], ['ich-2026-8.1.4-nsaids', '3: Harm', 'B-R']]);
    // Section 4.4 is in the clinical set only.
    expect(grades('poststroke-seizures')).toEqual([
      ['ich-2026-4.4-treat-seizures', '1', 'Not stated'], ['ich-2026-4.4-continuous-eeg', '2a', 'Not stated'],
      ['ich-2026-4.4-selected-prophylaxis', '2b', 'Not stated'], ['ich-2026-4.4-no-routine-prophylaxis', '3: No Benefit', 'Not stated']]);
    // Section 6.1 is in the clinical set only; section 6.2 is in both.
    expect(grades('neuroprognostication')).toEqual([
      ['ich-2026-6.1-beyond-severity', '2a', 'Not stated'], ['ich-2026-6.2-postpone-48h', '2a', 'B-NR'],
      ['ich-2026-6.2-until-agreement', '2b', 'B-NR'], ['ich-2026-6.2-dnar-scope', '3: Harm', 'B-NR']]);
    // Section 8.1.2.
    expect(grades('bp-prevention')).toEqual([
      ['ich-2026-8.1.2-intensive-control', '1', 'A'], ['ich-2026-8.1.2-below-130-80', '2a', 'B-NR'], ['ich-2026-8.1.2-triple-pill', '1', 'B-R']]);
    for (const card of data.topics) for (const rec of (card.recommendations || []).filter(item => item.id.startsWith('ich-2026-'))) {
      expect(rec.source, rec.id).toMatch(/^AHA\/ASA ICH 2026 · §/);
      expect(rec.source, rec.id).toContain(`§${rec.id.split('-')[2]}`);
    }
  });

  it('lists the 2026 guideline on every card that states it, and the 2022 edition only where a 2022 point remains', () => {
    for (const id of CARDS) {
      expect(text(topic(id)), id).toContain('AHA/ASA ICH 2026');
      expect(urls(topic(id)).filter(url => url === pubmed('43202381')), id).toHaveLength(1);
      expect(text(topic(id)), id).not.toMatch(/AHA 2022|ich-2022-/);
    }
    expect(CARDS.filter(id => text(topic(id)).includes('AHA/ASA 2022'))).toEqual(['antithrombotic-reversal']);
    expect(CARDS.filter(id => urls(topic(id)).includes(pubmed('35579034')))).toEqual(['antithrombotic-reversal']);
  });

  it('keeps each collapsed row to its first sentence, which still answers the card on its own', () => {
    for (const id of CARDS) expect(bottomLine(topic(id).summary), id).toBe(summarySentences(topic(id).summary)[0]);
    expect(bottomLine(topic('goals-of-care').summary)).toBe('Offer palliative support alongside restorative stroke care.');
  });
});

describe('reversal, recurrence and prevention after ICH: where the societies differ', () => {
  it('reversal: doses by INR, the unavailable andexanet and both INR goals', () => {
    // Figure 3: 25–50 and 10–20 IU/kg. ESO/EANS 2025 PICO 3.3.1.1 consensus: 30–50 and 10 IU/kg with vitamin K 10 mg.
    expect(row('antithrombotic-reversal', 'Warfarin, INR ≥2.0')).toEqual({ situation: 'Warfarin, INR ≥2.0', action: '4F-PCC 25–50 IU/kg plus IV vitamin K (ESO/EANS 2025: 30–50 IU/kg plus 10 mg)', grade: 'AHA/ASA ICH 2026 · COR 1' });
    expect(row('antithrombotic-reversal', 'Warfarin, INR 1.3–1.9').action).toBe('4F-PCC 10–20 IU/kg may be considered, plus IV vitamin K (ESO/EANS 2025: 10 IU/kg plus 10 mg)');
    expect(row('antithrombotic-reversal', 'Factor Xa inhibitor')).toMatchObject({ action: '4F-PCC rather than andexanet, which is not available in the US', grade: expect.stringContaining('AHA/ASA ICH 2026 · COR 2b') });
    // Nursing slide set, bundle slide: INR <1.5 within 1 h of ED arrival. ESO/EANS 2025 PICO 5.2: INR <1.3 within 1 h of treatment.
    expect(topic('antithrombotic-reversal').consider[1]).toContain('aim for <1.5 within 1 h of ED arrival (AHA/ASA ICH 2026 bundle) or <1.3 within 1 h of treatment (ESO/EANS 2025)');
    expect(topic('antithrombotic-reversal').summary).toContain('Small ICH: NCS/SCCM 2026 makes no recommendation on anticoagulant reversal; the AHA/ASA ICH 2026 recommendation names no size limit.');
  });

  it('CAA and recurrence: one table for restarting, with the CAA exception next to the AF row', () => {
    const card = topic('caa-ich-recurrence');
    expect(card.atAGlance.map(item => [item.situation, item.grade])).toEqual([
      ['Mechanical valve or LVAD', 'AHA/ASA ICH 2026 · COR 2a'], ['Nonvalvular AF', 'AHA/ASA ICH 2026 · COR 2b'],
      ['AF with CAA-related ICH', 'ICAA/WSO 2025 · Weak; ACC/AHA 2023 · COR 2b'], ['Indication for an antiplatelet', 'AHA/ASA ICH 2026 · COR 2b'],
      ['Long-term BP', 'AHA/ASA ICH 2026'], ['Indication for a statin', 'AHA/ASA ICH 2026 · COR 2b'], ['NSAIDs', 'AHA/ASA ICH 2026 · COR 3: Harm'],
      ['Acute ischemic stroke with probable CAA', 'ICAA/WSO 2025 · Weak']]);
    expect(row('caa-ich-recurrence', 'Mechanical valve or LVAD').action).toBe('High thromboembolic risk: restarting anticoagulation 6–14 days after ICH is reasonable');
    // The links and searches for restarting after ICH open this card, so its collapsed row gives that answer with the CAA exception.
    expect(bottomLine(card.summary)).toBe('After ICH, restarting anticoagulation at 6–14 days is reasonable with a mechanical valve or LVAD (AHA/ASA ICH 2026, 2a); in AF a DOAC might be considered (2b), but after CAA-related ICH it may be avoided (ICAA/WSO 2025, weak).');
    // ACC/AHA 2023 section 6.6.1: delayed (4–8 weeks) resumption "may be considered" (2b, C-LD).
    expect(row('caa-ich-recurrence', 'Nonvalvular AF').action).toBe('A DOAC might be considered; net effect and best timing uncertain. ACC/AHA 2023: restarting at 4–8 weeks may be considered (2b)');
    // ICAA/WSO 2025 recommendations 21 and 22 (acute ischemic stroke with probable CAA), 30 (convexity SAH) and 39–43 (inflammation).
    expect(row('caa-ich-recurrence', 'Acute ischemic stroke with probable CAA').action).toBe('Probable CAA with LVO: EVT without thrombolysis is preferred. Not EVT-eligible and no prior ICH: consider IVT');
    expect(card.consider[0]).toContain('no antithrombotics for 24–48 h, then reassess');
    expect(card.consider[1]).toContain('Suspect CAA-related inflammation');
    expect(card.consider[1]).toContain('methylprednisolone 1 g/day for 5 days');
    // ENRICH-AF (ESC press release, August 2026): the result is stated in words, not left to the confidence interval.
    expect(card.consider[2]).toContain('did not significantly reduce stroke or embolism vs no anticoagulation, antiplatelet allowed (11.8 vs 12.8%; HR 0.88, 95% CI 0.61–1.26), and raised major bleeding (11.6 vs 5.2%; HR 2.23, 1.39–3.59)');
    expect(urls(card)).toEqual(expect.arrayContaining([pubmed('38033089'), pubmed('42312355'), pubmed('40721902')]));
    for (const id of ['af-prevention', 'af-timing']) expect(topic(id).related).toContainEqual({ label: 'Anticoagulation after ICH', href: '#/evidence/caa-ich-recurrence' });
    expect(topic('antithrombotic-reversal').related).toContainEqual({ label: 'Restarting antithrombotics after ICH', href: '#/evidence/caa-ich-recurrence' });
  });

  it('search for reversal by drug, or for restarting after ICH, opens the card that answers it', () => {
    // Global search opened the ischemic-stroke timing card for "restart anticoagulation after ICH" and nothing for "resume".
    const index = buildSearchIndex(data);
    for (const [query, id] of [['warfarin reversal', 'antithrombotic-reversal'], ['DOAC reversal', 'antithrombotic-reversal'], ['restart anticoagulation after ICH', 'caa-ich-recurrence'],
      ['resume anticoagulation after ICH', 'caa-ich-recurrence'], ['antiplatelet after ICH', 'caa-ich-recurrence'], ['lobar hemorrhage', 'caa-ich-recurrence']]) {
      expect(searchReference(data.topics, query)[0].id, query).toBe(id);
      expect(searchIndex(index, query, Infinity).find(hit => hit.group === 'Evidence').id, query).toBe(`topic:${id}`);
    }
    expect(searchReference(data.topics, 'restart anticoagulation').slice(0, 2).map(card => card.id)).toEqual(['af-timing', 'caa-ich-recurrence']);
  });

  it('BP: the 2026 class for <130/80 beside the AHA/ACC 2025 one, and what the triple pill costs', () => {
    const { summary } = topic('bp-prevention');
    // Both rows name the long term, the first also in its bold text: below 130 in acute ICH is a different question.
    expect(row('bp-prevention', 'Long term after ICH')).toEqual({ situation: 'Long term after ICH', action: 'Control long-term BP intensively (COR 1); <130/80 is reasonable (2a; COR 1 with hypertension in AHA/ACC 2025)', grade: 'AHA/ASA ICH 2026 · COR 1 and 2a' });
    expect(row('bp-prevention', 'Long term after ICH, SBP 130–160')).toEqual({ situation: 'Long term after ICH, SBP 130–160', action: 'Add a pill of three low-dose drugs (in TRIDENT: telmisartan 20 mg, amlodipine 2.5 mg, indapamide 1.25 mg; a pill of the same drugs, Widaplik, is FDA-approved for hypertension); monitor renal function, potassium and sodium', grade: 'AHA/ASA ICH 2026 · COR 1; monitoring not graded' });
    // TRIDENT abstract (PMID 42019018): "Early discontinuation of the trial regimen due to an adverse event occurred in 13.6% and 6.0%".
    expect(summary).toContain('it reduced recurrent stroke (4.6 vs 7.4%; HR 0.61), but more patients stopped it early for adverse events (13.6 vs 6.0%), most often a creatinine rise ≥20%.');
    expect(row('lipid-management', 'After ICH, with a statin indication')).toEqual({ situation: 'After ICH, with a statin indication', action: 'Decide individually: benefit vs recurrent ICH is uncertain. ESO/EANS suggests a statin when cardiovascular risk is high', grade: 'AHA/ASA ICH 2026 · COR 2b; ESO/EANS 2025 consensus' });
  });

  it('seizures: AHA/ASA allows selected prophylaxis after ICH, NCS 2024 suggests none; early and late seizures are kept apart', () => {
    const card = topic('poststroke-seizures');
    expect(row('poststroke-seizures', 'ICH with a high-risk EEG or a medium-to-high risk score')).toMatchObject({ action: 'Prophylaxis may be considered; if used, levetiracetam for ≤7 days', grade: 'AHA/ASA ICH 2026 · COR 2b; drug NCS 2024 · weak' });
    expect(row('poststroke-seizures', 'ICH without seizures or high-risk EEG patterns')).toMatchObject({ action: 'No prophylactic antiseizure drug', grade: 'AHA/ASA ICH 2026 · COR 3: No Benefit' });
    expect(card.summary).toContain('After ICH, NCS 2024 suggests no prophylaxis (weak, very low certainty), though its panel may consider it at 2HELPS2B ≥1.');
    // ESO 2017 (archived): "acute seizure recurrence after one ASS is low (10–20%)"; "high seizure recurrence risk (70%) after one post-stroke US".
    expect(row('poststroke-seizures', 'Early (acute symptomatic) seizure, within 7 days of stroke')).toMatchObject({ action: 'Treat the seizure, but no routine ongoing prophylaxis (recurrence 10–20%)', grade: 'ESO 2017 · weak' });
    // ais-2026-194 (COR 1): drug by patient characteristics.
    expect(row('poststroke-seizures', 'One unprovoked seizure, after 7 days')).toMatchObject({ action: 'Consider ongoing treatment (recurrence about 70%), with the drug chosen by patient factors', grade: 'ESO 2017 · weak, very low certainty; drug choice AHA 2026 · COR 1' });
    // Eslicarbazepine phase 2a trial (PMID 41722592, abstract): 17 of 61 vs 23 of 62; five deaths, all on the drug, "deemed unrelated or unlikely to be related".
    expect(card.consider[1]).toBe('Preventing later epilepsy remains unproven even at high risk (SeLECT ≥5 after ischemic stroke or CAVE ≥2 after ICH).');
    expect(card.consider[2]).toContain('started within 96–120 h of the stroke, did not significantly reduce first unprovoked seizure, death or discontinuation at 6 months (phase 2a, 125 patients, underpowered; 28 vs 37%; OR 0.66, 95% CI 0.31–1.40). All 5 deaths were in the drug arm (judged unrelated or unlikely to be related).');
  });

  it('goals of care: when emergency IVT or EVT may go ahead without consent', () => {
    // AAN 2022 consent statement (archived) and ais-2026-87 (COR 1).
    expect(topic('goals-of-care').caution).toContain('emergency IVT or EVT may proceed on presumed consent when established criteria are met (AAN 2022)');
    expect(topic('goals-of-care').summary).toContain('postpone new DNAR orders or withdrawal for at least 48 h unless limits were already documented (2a)');
  });
});

describe('inpatient care, systems and recovery after ICH', () => {
  it('program quality: Code ICH clocks beside the older 90-minute reversal measure', () => {
    // Section 2.2 (2a, C-EO). Performance measure PM-3 (2024): reversal agent "within 90 min of ED arrival".
    expect(row('stroke-program-quality', 'Code ICH, from ED arrival')).toEqual({ situation: 'Code ICH, from ED arrival', action: 'Brain imaging ≤25 min; first antihypertensive, anticoagulant reversal and neurosurgical consultation each ≤60 min', grade: 'AHA/ASA ICH 2026 · COR 2a' });
    expect(row('stroke-program-quality', 'Code ICH, from start of BP treatment').action).toBe('SBP 130–140 within 30 min');
    expect(topic('stroke-program-quality').summary).toContain('The 2024 AHA performance measure for reversal still allows 90 min.');
    const measures = topic('stroke-program-quality').sources.find(source => source.url === pubmed('38695183')).access;
    expect(measures).toContain('PM-3 (reversal within 90 min)');
    expect(measures).toContain('Built on the 2022 ICH guideline, which the 2026 AHA/ASA guideline (PMID 43202381) has replaced.');
  });

  it('transport, nursing checks, ventilation, anemia and rehabilitation', () => {
    // Section 2.1 (3: No Benefit, B-R and B-NR; mobile stroke units 2a, B-NR); ais-2026-20 (COR 1).
    expect(row('rural-telestroke', 'Nonurban area, severe symptoms, stroke type unknown')).toMatchObject({ action: 'Direct transport to a thrombectomy center does not improve 90-day outcome over the closest hospital', grade: 'AHA/ASA ICH 2026 · COR 3: No Benefit' });
    expect(row('rural-telestroke', 'Nonurban area, diagnosed ICH')).toMatchObject({ action: 'Do not bypass a nearby hospital proficient in secondary transfer: no benefit, possibly worse function and more transfer complications', grade: 'AHA/ASA ICH 2026 · COR 3: No Benefit' });
    expect(row('rural-telestroke', 'Mobile stroke unit available')).toMatchObject({ action: 'Recommended for IVT-eligible ischemic stroke; reasonable for suspected stroke, including ICH', grade: 'AHA 2026 · COR 1; AHA/ASA ICH 2026 · COR 2a' });
    // Section 4.3.4 (1, C-LD; 2a, C-LD).
    expect(row('stroke-unit-nursing', 'After ICH')).toEqual({ situation: 'After ICH', action: 'Frequent checks with GCS in the ED; over the first 72 h, as often as the risk of deterioration requires, weighed against the harm of checking too often', grade: 'AHA/ASA ICH 2026 · COR 1 in the ED; COR 2a over 72 h' });
    // Section 4.3.2 (2b; 3: No Benefit; 2b), clinical slide set.
    expect(row('inpatient-medical-complications', 'Ventilated after ICH')).toEqual({ situation: 'Ventilated after ICH', action: 'Ventilation expected beyond 48 h: one IV dose of ceftriaxone within 12 h of intubation may be reasonable against early pneumonia. Tracheostomy within 5 days does not improve survival or function', grade: 'AHA/ASA ICH 2026 · COR 2b; COR 3: No Benefit' });
    expect(row('inpatient-medical-complications', 'Anemia after ICH, no active bleeding')).toMatchObject({ action: 'Transfusing to hemoglobin ≥9 g/dL may be reasonable', grade: 'AHA/ASA ICH 2026 · COR 2b' });
    // Section 7.1 (1, A twice; 2b, B-R; 3: Harm, B-R).
    expect(row('recovery', 'ICH')).toMatchObject({ action: 'Multidisciplinary rehabilitation with team meetings and discharge planning; early supported discharge if mild to moderate', grade: 'AHA/ASA ICH 2026 · COR 1' });
    expect(row('recovery', 'Moderate ICH, 24–48 h after onset')).toMatchObject({ action: 'Starting rehabilitation may help', grade: 'AHA/ASA ICH 2026 · COR 2b' });
    expect(row('recovery', 'ICH, first 24 h')).toMatchObject({ action: 'No intensive rehabilitation: linked to a lower chance of good recovery', grade: 'AHA/ASA ICH 2026 · COR 3: Harm' });
    expect(topic('recovery').caution).toContain('unless labeled CSBPR 2025 or AHA/ASA ICH 2026');
  });
});
