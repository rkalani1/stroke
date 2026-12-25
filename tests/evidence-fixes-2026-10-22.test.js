// Evidence-tab corrections from the 2026-10-22 evidence-fixes pass (verifier findings R1-01..67 and
// BL-01..48; decisions in docs/review-2026-10-21/evidence-fixes.md). Expected strings come from sources
// re-read on 2026-10-22 and named beside each assertion: PubMed abstracts, PMC full text, or the archived
// guideline transcription at git 4f8e99d (archive scope, secondary to full texts that are not reachable).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import { bottomLine } from '../src/reference-search.js';

const data = readClinicalReference();
const read = path => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const topic = id => data.topics.find(record => record.id === id);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const source = (record, pmid) => record.sources.find(entry => entry.url === pubmed(pmid));
const coverage = id => read('src/reference/coverage.json').find(entry => entry.id === id);
const line = id => bottomLine(topic(id).summary);

// A bottom line is one sentence: outside parentheses, no . ! or ? followed by a space and a letter or
// digit, except after the abbreviations bottomLine() itself skips ("U.S.", "e.g.", "vs.").
function innerSentenceEnds(text) {
  const ends = [];
  let depth = 0;
  for (let i = 0; i < text.length - 1; i += 1) {
    const char = text[i];
    if (char === '(' || char === '[') depth += 1;
    else if ((char === ')' || char === ']') && depth > 0) depth -= 1;
    else if (depth === 0 && '.!?'.includes(char) && /^\s+["'“(\[]?[A-Za-z0-9]/.test(text.slice(i + 1))
      && !/(?:\b(?:vs|e\.g|i\.e|etc|approx|al|Dr|No|Fig|ca|cf|min|max|mo|yr|yrs|wk|wks|h|hr|hrs|St|Mt)|\b[A-Z])$/.test(text.slice(0, i))) ends.push(i);
  }
  return ends;
}

describe('evidence-fixes 2026-10-22: structure', () => {
  it('validates against the reference contract on the review date', () => {
    // Review cutoff 2026-12-25: the date of the latest re-read sources.
    expect(validateClinicalReference(data, { now: new Date('2026-12-25T23:59:59Z') })).toEqual([]);
  });

  it('keeps every Evidence bottom line a single sentence that ends cleanly', () => {
    for (const record of data.topics) {
      const first = bottomLine(record.summary);
      expect(innerSentenceEnds(first), record.id).toEqual([]);
      expect(first, record.id).toMatch(/[.!?]$/);
      // The rest of the summary, if any, starts as a new sentence with a capital or digit.
      const rest = record.summary.slice(first.length).trim();
      if (rest) expect(rest, record.id).toMatch(/^["'“(\[]?[A-Z0-9]/);
    }
  });

  it('dates only re-read sources to 2026-10-22 and says what was read', () => {
    const reread = [...data.topics.flatMap(record => record.sources), ...read('src/reference/coverage.json')]
      .filter(entry => entry.checkedAt === '2026-10-22');
    expect(reread.length).toBeGreaterThanOrEqual(20);
    for (const entry of reread) expect(entry.access, entry.url).toMatch(/abstract|full text|body text|PMC|transcription/i);
  });
});

describe('evidence-fixes 2026-10-22: high-severity items', () => {
  it('ich-management (BL-05): the bottom line carries the 2026 BP target, the next sentence the point to stop', () => {
    // AHA/ASA ICH 2026 section 4.1 (AHA nursing slide set, read 2026-12-25): COR 1, LOE A for SBP 140–220; its notes call 130
    // the stop-treatment threshold. The slides do not repeat ich-2022-25 (3: Harm below 130), so the card states no harm grade.
    expect(line('ich-management')).toBe('Spontaneous ICH with SBP 140–220: start treatment as soon as possible, ideally within 6 h of onset, and reach 130–140 within 30–60 min of starting (AHA/ASA ICH 2026, COR 1).');
    expect(topic('ich-management').summary).toContain('Stop lowering at 130: ATACH-2, which aimed for 110–139, found no functional benefit and more renal adverse events (9.0 vs 4.0%).');
    expect(topic('ich-management').caution).toContain('do not repeat the 2022 recommendation that called lowering below 130 harmful');
    // ESO/EANS 2025 PICO 2 consensus (archive); its cautions for SBP >220, hematoma >30 mL or planned evacuation are quoted in pico2-c2.
    expect(topic('ich-management').caution).toContain('avoid SBP drops >70 mmHg or below 110 (ESO 2025 consensus); 110 is a safety limit, not a target');
    // Re-dated 2026-10-31: abstract and plain-language summary re-read for the ICH surgery card; BP consensus still from the archive.
    expect(coverage('eso-ich-2025')).toMatchObject({ checkedAt: '2026-10-31' });
    expect(coverage('eso-ich-2025').access).toContain('from the archived transcription');
  });

  it('antithrombotic-reversal (BL-36): anticoagulant reversal and antiplatelet transfusion are separate categories', () => {
    // AHA/ASA ICH 2026 section 4.2.1 (1, C-LD; within 60 min of ED arrival 2a, C-LD; AHA nursing slide set, read 2026-12-25);
    // NCS/SCCM 2026 abstract (conditional); ich-2022-40 (3: Harm, B-R; aspirin, no emergency surgery), which the slides do not cover.
    expect(line('antithrombotic-reversal')).toBe('Anticoagulant-associated ICH: stop the anticoagulant and reverse it as soon as ICH is diagnosed (AHA/ASA ICH 2026, COR 1), starting within 60 min of ED arrival (2a); antiplatelet-associated ICH: no platelet transfusion unless neurosurgery is planned (NCS/SCCM 2026, conditional; AHA/ASA 2022, COR 3: Harm for aspirin).');
    const card = topic('antithrombotic-reversal');
    expect(card.atAGlance).toContainEqual({ situation: 'Antiplatelet, no neurosurgery', action: 'No platelet transfusion', grade: 'NCS/SCCM 2026 · Conditional' });
    expect(card.atAGlance).toContainEqual({ situation: 'Aspirin, neurosurgery planned', action: 'Platelet transfusion', grade: 'NCS/SCCM 2026 · Conditional' });
    expect(card.summary).not.toContain('Antiplatelets: no platelet transfusion unless neurosurgery is planned');
    expect(card.recommendations.find(rec => rec.id === 'ncs-reversal-2026-2-1')).toMatchObject({ cor: 'Conditional', loe: 'Low' });
    expect(card.recommendations.find(rec => rec.id === 'ich-2026-4.2.1-stop-and-reverse')).toMatchObject({ cor: '1', loe: 'C-LD' });
  });

  it('ich-expansion-ivh (BL-48): the no-hemostatic-benefit statement is limited to ICH without anticoagulants', () => {
    // FASTEST abstract: "no recent use of anticoagulation medication"; TICH-2 (PMC5976950) excluded anticoagulant-related ICH.
    // The row opens with what does limit expansion: AHA/ASA ICH 2026 sections 4.1 and 4.2.1, both COR 1 (AHA nursing slide set, read 2026-12-25).
    expect(line('ich-expansion-ivh')).toBe('Limit expansion first: bring SBP from 140–220 to 130–140 within 30–60 min of starting treatment, and stop and reverse any anticoagulant at once (AHA/ASA ICH 2026, COR 1 for both).');
    const card = topic('ich-expansion-ivh');
    expect(card.summary).toContain('In ICH without anticoagulant use, no hemostatic drug has been shown to improve function.');
    expect(card.atAGlance).toContainEqual({ situation: 'No anticoagulant: recombinant factor VIIa within 2 h', action: 'No routine use: less growth (3.7 mL) but no better 180-day mRS (cOR 1.09), and more life-threatening thromboembolism (RR 3.41)', grade: 'ESO/EANS 2025 · Weak, very low certainty; FASTEST' });
    expect(card.atAGlance.find(item => item.situation === 'No anticoagulant: tranexamic acid').action).toMatch(/^No functional benefit; may be considered to limit expansion if joining a trial is not possible$/);
    expect(source(card, '29778325')).toMatchObject({ checkedAt: '2026-10-22' });
    expect(source(card, '29778325').access).toContain('excluded ICH secondary to anticoagulation, thrombolysis, trauma or a structural abnormality');
  });

  it('stroke-pneumonia (R1-32 and related): diagnosis, prevention and treatment carry ESO 2026 limits', () => {
    const card = topic('stroke-pneumonia');
    // PMC13151663 consensus: standardized criteria such as PISCES; antibiotics "ideally within a few hours" of diagnosis; cultures first where feasible.
    expect(line('stroke-pneumonia')).toBe('Suspected pneumonia after stroke: confirm it with standardized criteria (e.g., PISCES probable or definite), take cultures where feasible and start empirical antibiotics promptly, ideally within a few hours of the diagnosis (ESO 2026 consensus).');
    // ESO: early mobilisation within 48 h; ais-2026-160 (1), -163 (2b) and -181 (3: Harm, high-dose very early mobilization within 24 h).
    expect(card.summary).toContain('Prevention: swallow screening (AHA/ASA AIS 2026, COR 1), oral care (2b), positioning, and mobilization within 48 h (ESO 2026) but not at high dose in the first 24 h (AHA/ASA AIS 2026, COR 3: Harm)');
    expect(card.summary).toContain('Do not give prophylactic antibiotics (AHA/ASA AIS 2026, COR 3: No Benefit; ESO 2026)');
    // ESO expert consensus: HAP protocols beyond day 7, ≥5 days, stop if SAP is refuted.
    expect(card.summary).toContain('Treat under local protocols for aspiration-associated pathogens (onset >7 days after stroke: hospital-acquired pneumonia protocols) for at least 5 days, guided by response, and stop early if pneumonia is refuted (ESO 2026 consensus)');
    expect(card.consider).toHaveLength(2);
    expect(card.consider[1]).toContain('cultures and local microbiology for de-escalation or stopping');
    expect(source(card, '42095755')).toMatchObject({ checkedAt: '2026-12-25' });
    expect(source(card, '42095755').access).toContain('PMC13151663');
  });
});

describe('evidence-fixes 2026-10-22: medium-severity bottom lines', () => {
  it('states the population or timing qualifier in the collapsed row', () => {
    // ais-2026-98: "within 4.5 hours of symptom onset or last known well who are eligible for IVT" (adults).
    expect(line('acute-reperfusion')).toContain('within 4.5 h of onset or last known well in an otherwise IVT-eligible adult');
    // NCS/SCCM 2016 (archive): discontinue thrombolytic when ICH is present or suspected.
    expect(line('post-ivt-complications')).toBe('Neurological worsening during or after IVT: stop any running thrombolytic and get an emergent CT.');
    expect(topic('post-ivt-complications').summary).not.toContain('protocol: stop a running thrombolytic');
    // AHA/ASA ICH 2026 section 4.2.1 (1, C-LD; AHA nursing slide set): reversal as soon as possible after diagnosis.
    expect(line('anticoagulant-labels')).toContain('in anticoagulant-associated ICH, identify the drug and last dose but do not delay reversal (AHA/ASA ICH 2026, COR 1)');
    // ais-2026-154 "early oral anticoagulation" vs ais-2026-159 (3: No Benefit).
    expect(line('af-timing')).toMatch(/^In carefully selected patients with AF and ischemic stroke, start the DOAC within 48 h/);
    // secondary-prevention-2021-116; ais-2026-142; AHA 2024 dissection statement #16 (archive).
    expect(line('dissection')).toContain('Extracranial carotid or vertebral dissection with stroke or TIA');
    expect(line('dissection')).toContain('start an antiplatelet or an anticoagulant (either is reasonable; AHA 2026, 2a)');
    expect(topic('dissection').atAGlance).toContainEqual({ situation: 'Drug choice', action: 'Antiplatelet or anticoagulant, by ischemic and bleeding risk', grade: 'AHA 2026 · COR 2a' });
    expect(topic('dissection').atAGlance).toContainEqual({ situation: 'Large infarct, hemorrhagic transformation or intradural extension', action: 'Antiplatelet therapy may be favored', grade: 'AHA 2024 statement (ungraded)' });
    // AHA 2026 maternal abstract; ESO 2022 (PMC9134774) individual benefit/risk consensus.
    expect(line('maternal-stroke')).toContain('but IVT needs an individual risk–benefit review (ESO 2022 consensus)');
    // PMID 35343235 statement: no "blanket disability cutoff"; abstract: "substantial potential to retain their prestroke level of disability".
    expect(line('preexisting-disability')).toBe('A prestroke mRS cutoff alone probably should not exclude a patient from IVT or EVT; decide case by case from the patient’s real baseline and values (AHA 2022 statement, ungraded).');
    expect(topic('preexisting-disability').summary).toContain('substantial potential to keep their prestroke function, but much higher mortality than treated patients without it');
    // Transfusion comes first since 2026-12-25: two PMC reviews now give the ASH 2020 advice (tests/hospital-evidence-2026-12-25.test.js).
    expect(line('sickle-cell-stroke')).toContain('call stroke and hematology together');
    // Lecanemab AUR (PMC10313141) and donanemab AUR (PMC12180672) 5.3; ARIA Summit 2026 (PMC13695822).
    expect(line('antiamyloid-vascular-risk')).toContain('in treated patients, generally avoid IVT and take an LVO directly to thrombectomy');
    // ais-2026-116 (1, A): 6–24 h, ASPECTS 3–5, age <80, no significant mass effect.
    expect(line('evt-selection')).toContain('or ASPECTS 3–5 with age <80 and no significant mass effect (AHA 2026, COR 1)');
    // ais-2026-120 (2a) and -121 (3: No Benefit).
    expect(line('medium-distal-evt')).toBe('Routine EVT for medium or distal occlusion is not supported — AHA 2026 rates nondominant or codominant M2, distal MCA, ACA and PCA occlusion COR 3: No Benefit — but EVT is reasonable, with uncertain benefit, for a dominant proximal M2 occlusion within 6 h with NIHSS ≥6, ASPECTS ≥6 and prestroke mRS 0–1 (AHA 2026, 2a).');
    // ais-2026-111 (2b, C-LD); AHA 2021 CRAO statement (archive): immediate ED triage, arteritis screening.
    expect(line('retinal-ischemia')).toContain('although IVT within 4.5 h for non-arteritic CRAO is of uncertain usefulness (AHA 2026, COR 2b)');
    // ais-2026-72/-74 (1), -73/-76 (2a), -77 (3: Harm, anterior LVO, mTICI 2b–3, 72 h).
    expect(line('acute-bp')).toContain('Before IVT <185/110 (AHA 2026, COR 1)');
    expect(line('acute-bp')).toContain('but do not target SBP <140 for 72 h after successful (mTICI 2b–3) anterior-LVO EVT (COR 3: Harm)');
    // ICAA/WSO 2025 rec 1 (archive): suspect CAA at age ≥50. Since 2026-12-25 it follows the restart answer in the collapsed row.
    expect(topic('caa-ich-recurrence').summary).toContain('Suspect CAA at age ≥50 with lobar ICH, convexity SAH or transient focal episodes;');
    // NCS 2023 GPS 1 (PMC10959839); NCS 2026 LHI goals-of-care recommendation (PMC13249629, strong).
    expect(line('neuroprognostication')).toContain('Do not settle prognosis early: defer ICH neuroprognostication for at least the first 48–72 h of ICU admission (NCS 2023 good-practice statement)');
    expect(line('neuroprognostication')).toContain('discuss goals before deterioration in large hemispheric infarction (NCS 2026, strong)');
    // ESC 2023 t13-5/t22-4 (III, C) and t13-4 (IIb, C), archive scope.
    expect(line('endocarditis')).toContain('do not give IV thrombolysis (ESC 2023, class III; thrombectomy may be considered, IIb)');
    // ACC/AHA 2026 4.2.6-4 (archive): very high risk = ischemic stroke plus another major event or ≥2 high-risk conditions.
    expect(line('lipid-management')).toContain('but LDL-C <55 when very high risk (ischemic stroke plus another major ASCVD event or ≥2 high-risk conditions; ACC/AHA 2026, COR 1)');
    // secondary-prevention-2021-28/-30; long-term targets do not apply acutely.
    expect(line('bp-prevention')).toMatch(/^For long-term prevention after ischemic stroke, TIA or ICH \(not the acute phase\)/);
    // OCEANIC-STROKE abstract: randomized within 72 h; nonlacunar infarct or atherosclerosis required.
    // 2026-12-10: the regulatory qualifier now names the US approval and its population (Sunharbo label, NDA 221291).
    expect(line('research-adjuncts')).toContain('US-approved (November 2026) with antiplatelet therapy after noncardioembolic stroke with NIHSS ≤15 or high-risk TIA, not for AF');
    // Label dose and thrombolysis interval: first table row. Trial population: next key point.
    expect(topic('research-adjuncts').atAGlance[0]).toEqual({ situation: 'Asundexian (factor XIa inhibitor)', action: 'Approved with antiplatelets after noncardioembolic stroke (NIHSS ≤15) or high-risk TIA, not AF: 50 mg once daily, ≥24 h after thrombolysis', grade: 'US-approved November 2026 (label)' });
    expect(topic('research-adjuncts').summary).toContain('OCEANIC-STROKE started asundexian within 72 h, with a nonlacunar infarct or atherosclerosis');
  });
});

describe('evidence-fixes 2026-10-22: medium-severity card content', () => {
  it('recovery (R1-02): the SSRI No Benefit grade is scoped to recovery, not diagnosed depression', () => {
    // FOCUS/AFFINITY/EFFECTS started fluoxetine 2–15 days after stroke; FOCUS excluded current SSRI-treated depression.
    const card = topic('recovery');
    // Since the density pass of 2026-12-25 the scope and the depression grade are table rows.
    const row = situation => card.atAGlance.find(item => item.situation === situation);
    expect(card.summary).toContain('increased fractures (FOCUS, AFFINITY, EFFECTS), when started 2–15 days after stroke');
    expect(row('SSRI after ischemic stroke').action).toContain('this does not apply to treating diagnosed depression');
    expect(row('Mood')).toMatchObject({ action: expect.stringContaining('treat diagnosed depression'), grade: 'AHA/ASA AIS 2026 · COR 1' });
    expect(card.caution).toContain('Grades are from AHA/ASA AIS 2026 (acute ischemic stroke)');
  });

  it('pediatric-stroke (R1-19/20/21): the under-6 operator requirement and the 6–24 h rows are quoted', () => {
    const card = topic('pediatric-stroke');
    expect(card.summary).toContain('EVT by neurointerventionalists with pediatric experience may be reasonable from 28 days to 6 years within 24 h with salvageable tissue (2b).');
    expect(card.recommendations.find(rec => rec.id === 'ais-2026-134')).toEqual({
      text: 'In pediatric patients 6 years or older with ischemic stroke due to LVO, presenting 6-24 hours from symptom onset with potentially salvageable brain tissue, EVT can be effective to improve functional outcomes.',
      cor: '2a', loe: 'B-NR', source: 'AHA/ASA AIS 2026 · ais-2026-134 · p. 60', id: 'ais-2026-134'
    });
    expect(card.recommendations.find(rec => rec.id === 'ais-2026-135')).toEqual({
      text: 'In pediatric patients aged 28 days to 6 years with acute neurological symptoms (including first-time seizure) and AIS due to LVO within 24 hours of symptom onset with potentially salvageable brain tissue, EVT by neurointerventionalists with pediatric experience may be reasonable to improve functional outcomes.',
      cor: '2b', loe: 'B-NR', source: 'AHA/ASA AIS 2026 · ais-2026-135 · p. 60', id: 'ais-2026-135'
    });
  });

  it('inpatient-medical-complications (R1-34/35): AIS grades are labeled as AIS and kept separate', () => {
    // ais-2026-82 (2a), -83 (3: No Benefit), -78 (1), -178 (3: Harm, indwelling catheters); SHINE 80–130 vs 80–179.
    const card = topic('inpatient-medical-complications'), row = situation => card.atAGlance.find(item => item.situation === situation);
    // ais-2026-81 (1): hypoglycemia below 60 mg/dL.
    expect(row('Glucose, ischemic stroke')).toEqual({ situation: 'Glucose, ischemic stroke', action: 'Treat hypoglycemia below 60 mg/dL; bring persistent hyperglycemia to 140–180 mg/dL with close monitoring, not to 80–130 with IV insulin', grade: 'AHA 2026 · COR 1; COR 2a; COR 3: No Benefit' });
    expect(row('Bladder')).toMatchObject({ action: expect.stringContaining('No routine indwelling catheter'), grade: expect.stringContaining('AHA 2026 · COR 3: Harm') });
    // AHA/ASA ICH 2026 sections 4.3.5 (1, C-LD; 2a, C-LD) and 4.3.6 (2b, C-LD; surface cooling 3: No Benefit), from the two AHA slide sets.
    expect(row('Glucose, ICH')).toEqual({ situation: 'Glucose, ICH', action: 'Prevent and treat hypoglycemia (<40–60 mg/dL); treat above 180–200 mg/dL. Within 6 h of onset the care bundle is stricter: see the ICH card', grade: 'AHA/ASA ICH 2026 · COR 1; COR 2a' });
    expect(row('Fever')).toEqual({ situation: 'Fever', action: 'Ischemic stroke: target normothermia and treat the source. ICH: treat fever with drugs; no surface cooling to prevent it', grade: 'AHA 2026 · COR 1; AHA/ASA ICH 2026 · COR 2b, COR 3: No Benefit' });
    expect(card.caution).toContain('aphasia, delirium and neurological worsening can coexist');
    expect(card.related.map(link => link.href)).toEqual(expect.arrayContaining(['#/evidence/imaging-follow-up', '#/evidence/ich-management']));
  });

  it('maternal-stroke (R1-11/12): ESO consensus limits and the source access scope are explicit', () => {
    const card = topic('maternal-stroke');
    // Table rows since the density pass of 2026-12-25.
    const row = situation => card.atAGlance.find(item => item.situation === situation);
    expect(row('LVO').action).toBe('Thrombectomy, preferred over IVT whenever possible');
    expect(row('IVT, pregnant or postpartum')).toMatchObject({ action: expect.stringMatching(/^IVT can be given after an individual risk–benefit review; do not withhold it if thrombectomy is unavailable\./), grade: 'ESO 2022 · expert consensus (in pregnancy by majority)' });
    expect(row('SBP ≥160 or DBP ≥110, confirmed within 15 min (also postpartum)').action).toMatch(/^Emergency: /);
    expect(card.caution).toContain('Acute stroke alone is not an indication for immediate delivery; stabilize the mother first');
    const statement = source(card, '41603019');
    expect(statement).toMatchObject({ checkedAt: '2026-12-25', title: 'Prevention and Treatment of Maternal Stroke in Pregnancy and Postpartum: A Scientific Statement From the American Heart Association' });
    expect(statement.access).toContain('not verified against the full statement');
    expect(coverage('eso-stroke-in-women-2022').access).toContain('Search to 2020; interpret with newer evidence');
    expect(coverage('eso-stroke-in-women-2022').access).toContain('Erratum 37021188 not reconciled');
  });

  it('acute-bp (R1-66/67): Cochrane targets and the ENCHANTED severe-stroke signal are stated', () => {
    const card = topic('acute-bp');
    expect(card.summary).toContain('Cochrane 2026 (9 RCTs after IVT or EVT; intensive targets <160, mostly <140, vs mostly <180)');
    expect(card.consider[0]).toContain('in its prespecified severe-stroke subgroup (LVO, EVT, large-artery disease or NIHSS >10), intensive lowering raised mortality (OR 1.52; hypothesis-generating)');
    // PMID 33031175 abstract (J Hypertens 2021): mortality OR 1.52 (1.09–2.13).
    expect(source(card, '33031175')).toMatchObject({ year: 2021, type: 'Randomized trial', checkedAt: '2026-10-22' });
  });

  it('spasticity, aphasia, visual and dysphagia cards keep strength, timing and outcome limits', () => {
    // PMC13063836: 3-month working definition; botulinum toxin short-term tone effects; risk factors.
    const spasticity = topic('spasticity');
    expect(spasticity.summary).toContain('within 3 months of stroke onset (a working definition)');
    expect(spasticity.summary).toContain('(mainly short-term reduction in muscle overactivity; functional gains less consistent)');
    expect(spasticity.summary).toContain('early hyperreflexia or spasticity, hemorrhage, NIHSS ≥10, or lesions >3 cm');
    expect(source(spasticity, '41608795').access).toContain('correction 42044236 (Stroke 2026;57(5):e193) not reconciled');
    // PMC12098336: ≥20 h recommended on low-quality evidence; tailoring and delivery modes suggested.
    expect(topic('aphasia').caution).toContain('the ≥20 h recommendation rests on low-quality evidence');
    // PMC12098360: occlusion for diplopia with the monocular caveat.
    expect(topic('visual-recovery').summary).toContain('partial or total occlusion can relieve diplopia; total occlusion leaves the patient monocular');
    // FOOD (PMID 15733717): death +1.0% (P=0.9).
    const dysphagia = topic('poststroke-dysphagia');
    expect(dysphagia.caution).toContain('without a significant difference in death alone');
    expect(source(dysphagia, '15733717')).toMatchObject({ checkedAt: '2026-10-22', type: 'Randomized trial' });
    // CLOTS 3 (PMID 23727163) and ais-2026-169/-170/-171; AHA/ASA ICH 2026 section 4.3.3 (hemorrhage-expansion balance).
    const vte = topic('vte-prevention');
    expect(vte.summary).toContain('intermittent pneumatic compression (IPC) unless contraindicated (AHA/ASA AIS 2026, COR 1;');
    expect(vte.summary).toContain('is reasonable to reduce VTE (2a), although a survival benefit is not well established (2b)');
    expect(vte.summary).toContain('weighing VTE prevention against hematoma expansion');
    expect(source(vte, '23727163')).toMatchObject({ checkedAt: '2026-12-25' });
  });

  it('links the new sources and routes without changing coverage counts', () => {
    expect(coverage('tia-ed-2023').topicIds).toContain('imaging-follow-up');
    expect(coverage('secondary-prevention-2021').topicIds).toContain('sleep-brain-health');
    expect(coverage('aha-stroke-rehabilitation-2026').access).toContain('so later evidence is not reflected');
    expect(topic('preexisting-disability').related.map(link => link.href)).toContain('#/evidence/evt-selection');
    expect(source(topic('preexisting-disability'), '35343235').access).toContain('proposes principles rather than COR/LOE-graded recommendations');
    expect(topic('visual-recovery').related.map(link => link.href)).toContain('#/evidence/retinal-ischemia');
    expect(topic('cancer-stroke').keywords).toContain('cancer evaluation');
    // Currency 2026-10-31 (ivt-acute) added the ESO annual evidence update 2025 and the WSO telestroke statement;
    // (evt-acute-bp) added the CSBPR EVT interim update 2025; (hemorrhagic) added the ERA KDIGO ADPKD commentary;
    // (cardioembolic) added the AHA 2026 endocarditis statement, the 2025 SCAI/HRS LAAO guideline and the WSO 2025 AF statement;
    // (recovery-populations) added CSBPR 2025 rehabilitation Parts One and Three, the WSO 2025 sex/gender statement, IPSO pediatric
    // ICH Parts 1 and 2, the VasCog-2-WSO criteria and the AHA 2026 health literacy statement. Currency 2026-11-14 (EV-CUR-08)
    // added the SVIN 2026 ICAS-LVO brief practice update. Review 2026-12-25 added the 2026 AHA/ASA ICH and SNIS 2026 aneurysm guidelines.
    expect(read('src/reference/coverage.json')).toHaveLength(127);
  });
});
