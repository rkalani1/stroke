// Reperfusion, thrombectomy, DAPT and edema Evidence cards, 2026-12-25. The bedside tables must state the doses, windows,
// thresholds and classes that the Encounter screens and the worksheets use; new figures are quoted from the PubMed abstracts
// or PMC full texts read that day.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { evaluateDAWN, evaluateDEFUSE3, recommendAcuteDAPT } from '../src/calculators-extended.js';
import { EXTEND_PERFUSION_SOURCE } from '../src/encounter-clinical-review.js';
import { INSTITUTIONAL_CTP_THRESHOLD_TEXT } from '../src/institutional-protocols.js';
import { EVT_2026_RECOMMENDATIONS } from '../src/supplementary-calculators-extra.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const source = (record, pmid) => record.sources.find(entry => entry.url === pubmed(pmid));
const glance = (id, situation) => topic(id).atAGlance.find(row => row.situation.startsWith(situation));
const studySource = id => JSON.parse(fs.readFileSync(new URL('../src/reference/study-sources.json', import.meta.url), 'utf8')).find(entry => entry.id === `study-source-${id}`);

describe('minor-stroke antiplatelet table', () => {
  const reviewed = { age: 65, strokeType: 'ischemic', anticoagulationExcluded: true, atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false, ichRisk: 'reviewed', noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true };
  it.each([
    ['NIHSS ≤3 or ABCD² ≥4', { nihss: 2, timeFromOnsetH: 6 }, 'Clopidogrel + aspirin', 'clopidogrel+ASA', '1'],
    ['NIHSS ≤3 or ABCD² ≥4', { strokeType: 'tia', abcd2: 4, timeFromOnsetH: 23 }, 'Clopidogrel + aspirin', 'clopidogrel+ASA', '1'],
    ['Presumed atherosclerotic cause', { nihss: 2, timeFromOnsetH: 60, atherosclerotic: true }, 'Clopidogrel + aspirin', 'clopidogrel+ASA', '2a'],
    ['Presumed atherosclerotic cause', { nihss: 5, timeFromOnsetH: 20, atherosclerotic: true }, 'Clopidogrel + aspirin', 'clopidogrel+ASA', '2a'],
    ['NIHSS ≤5, or TIA', { nihss: 5, timeFromOnsetH: 20 }, 'Ticagrelor + aspirin', 'ticagrelor+ASA', '2b'],
    ['NIHSS ≤5, or TIA', { strokeType: 'tia', abcd2: 3, lvdSymptomatic: true, timeFromOnsetH: 20 }, 'Ticagrelor + aspirin', 'ticagrelor+ASA', '2b'],
    ['Known CYP2C19', { nihss: 2, timeFromOnsetH: 6, cyp2c19LOF: true }, 'Ticagrelor + aspirin', 'ticagrelor+ASA (CHANCE-2)', '2b']
  ])('%s: pair, duration, class and every dose agree with the Encounter screen', (situation, patient, pair, regimen, cor) => {
    const row = glance('minor-stroke-antiplatelets', situation), screen = recommendAcuteDAPT({ ...reviewed, ...patient });
    expect(screen.regimen).toBe(regimen);
    expect(row.action).toMatch(new RegExp(`^${pair.replace('+', '\\+')} for ${screen.duration}`));
    expect(row.grade).toContain(`COR ${cor} ·`);
    expect(screen.class).toMatch(new RegExp(`(?:COR|Class) ${cor}\\b`));
    // The Encounter writes ranges with a hyphen or an en dash; compare the milligram figures only.
    const doses = [...row.action.matchAll(/(\d+(?:–\d+)?) mg/g)].map(match => match[1]);
    expect(doses.length).toBeGreaterThan(1);
    for (const dose of doses) expect(screen.dosing.replace(/-(?=\d)/g, '–')).toContain(`${dose} mg`);
  });

  it('names the trial that gave each loading dose and cites its abstract', () => {
    // CHANCE "clopidogrel at an initial dose of 300 mg"; POINT "clopidogrel at a loading dose of 600 mg on day 1"; THALES
    // "ticagrelor (180-mg loading dose followed by 90 mg twice daily) plus aspirin (300 to 325 mg on the first day followed by 75 to
    // 100 mg daily)"; INSPIRES "clopidogrel (300 mg on day 1 and 75 mg daily on days 2 to 90)"; CHANCE-2 "ticagrelor (180 mg on day
    // 1 followed by 90 mg twice daily on days 2 through 90)".
    const card = topic('minor-stroke-antiplatelets');
    expect(card.summary).toContain('(clopidogrel 300 mg in CHANCE, 600 mg in POINT) for 21 days, then one agent (AHA 2026, COR 1).');
    for (const pmid of ['23803136', '29766750', '32668111', '38157499', '34708996']) expect(source(card, pmid), pmid).toMatchObject({ type: 'Randomized trial', checkedAt: '2026-12-25', access: expect.stringContaining('dosing included') });
    // ESO 2021 (PMC8370083): "We suggest giving a single loading dose of 300 mg of clopidogrel in patients not already taking the relevant
    // medication"; "People with high grade carotid stenosis and planned revascularisation were excluded from POINT, CHANCE and THALES. In
    // addition, people with a clear indication for anticoagulation ... or recognised increased risk of bleeding were excluded."
    expect(card.consider[1]).toContain('ESO 2021 suggests a single 300 mg clopidogrel load for patients not already taking it.');
    expect(card.caution).toContain('CHANCE, POINT and THALES excluded patients with an indication for anticoagulation, a recognized increased bleeding risk or planned carotid revascularization (ESO 2021).');
  });

  it('gives each trial its own first-day aspirin dose, as the Encounter does', () => {
    // CHANCE "75 to 300 mg on day 1"; INSPIRES "100 to 300 mg on day 1 and 100 mg daily on days 2 to 21"; THALES "300 to 325 mg on the first day".
    expect(topic('minor-stroke-antiplatelets').consider[1]).toMatch(/^Aspirin on day 1: 75–300 mg with clopidogrel \(CHANCE; INSPIRES 100–300 mg\) or 300–325 mg with ticagrelor \(THALES\), then 75–100 mg daily\./);
    expect(recommendAcuteDAPT({ ...reviewed, nihss: 2, timeFromOnsetH: 6 }).dosing).toContain('CHANCE 75-300 mg on day 1');
    expect(recommendAcuteDAPT({ ...reviewed, nihss: 2, timeFromOnsetH: 60, atherosclerotic: true }).dosing).toContain('aspirin 100–300 mg on day 1 then 100 mg daily for 21 days');
    expect(recommendAcuteDAPT({ ...reviewed, nihss: 5, timeFromOnsetH: 20 }).dosing).toContain('ASA 300-325 mg load then 75-100 mg daily');
  });

  it('gives the wider AHA 2021 start window that the Encounter mentions, with its source', () => {
    // secondary-prevention-2021-146 (1, A): "ideally within 12-24 hours, at least within 7 days of onset".
    expect(topic('minor-stroke-antiplatelets').consider[3]).toContain('AHA 2021 recommends starting clopidogrel plus aspirin within 7 days of onset, ideally within 12–24 h (COR 1, LOE A)');
    expect(source(topic('minor-stroke-antiplatelets'), '34024117')).toBeTruthy();
    expect(recommendAcuteDAPT({ ...reviewed, nihss: 2, timeFromOnsetH: 30 }).rationale).toMatch(/at least within 7 days \(COR 1, LOE A\)/);
  });
});

describe('thrombectomy tables and the EVT recommendation map', () => {
  const CARDS = ['evt-selection', 'large-core-evt', 'basilar-occlusion', 'medium-distal-evt'];
  it('shows each AHA 2026 row with the class the worksheet uses', () => {
    const classes = Object.fromEntries(EVT_2026_RECOMMENDATIONS.map(rec => [rec.id, rec.cor]));
    const rows = CARDS.flatMap(id => topic(id).atAGlance).filter(row => classes[row.grade.match(/ais-2026-\d+/)?.[0]]);
    expect(rows.length).toBeGreaterThanOrEqual(12);
    for (const row of rows) expect(row.grade, row.situation).toContain(`COR ${classes[row.grade.match(/ais-2026-\d+/)[0]]} ·`);
  });

  it('leads each EVT card with a link to the map, and the technique card to the reperfusion grade', () => {
    const name = id => calculatorDefinitions.find(record => record.id === id).name;
    for (const id of CARDS) expect(topic(id).related[0], id).toEqual({ label: name('evt-2026'), href: '#/tools/evt-2026' });
    expect(topic('neurointerventional-care').related).toContainEqual({ label: name('mtici'), href: '#/tools/mtici' });
  });

  it('covers large cores in both windows', () => {
    expect(glance('evt-selection', 'ICA or M1, 6–24 h, ASPECTS 3–5')).toMatchObject({ action: expect.stringContaining('age under 80'), grade: 'AHA 2026 · COR 1 · ais-2026-116' });
    // SVIN 2025 (PMC12671639), 6–24 h table: "ASPECTS of 0–2 on noncontrast CT or MRI, the benefit of EVT is uncertain. 2b B-R".
    expect(glance('large-core-evt', 'ASPECTS 0–2, 6–24 h')).toEqual({ situation: 'ASPECTS 0–2, 6–24 h', action: 'Benefit of EVT uncertain; no AHA 2026 recommendation', grade: 'SVIN 2025 · COR 2b' });
  });

  it('states AHA 2026 without softening it and adds the SVIN 2026 ratings by site', () => {
    // ais-2026-121: "EVT is not recommended as it does not improve functional outcomes."
    expect(glance('medium-distal-evt', 'Nondominant or codominant M2')).toMatchObject({ action: 'EVT not recommended' });
    expect(topic('medium-distal-evt').atAGlance.filter(row => row.grade.startsWith('SVIN 2026'))).toHaveLength(4);
  });
});

describe('perfusion criteria', () => {
  it('lists the DEFUSE 3 and DAWN limits that the Encounter screens apply', () => {
    expect(glance('ct-perfusion', 'DEFUSE 3').action).toBe('Core <70 mL, ratio ≥1.8 and mismatch volume ≥15 mL');
    const defuse = (coreMl, hypoperfusedMl) => evaluateDEFUSE3({ coreMl, hypoperfusedMl, timeFromLKWh: 8, nihss: 10, age: 70 });
    expect([defuse(69, 124.2).eligible, defuse(70, 140).eligible, defuse(50, 89.5).eligible, defuse(10, 24.9).eligible]).toEqual([true, false, false, false]);
    expect(glance('ct-perfusion', 'DAWN, 6–24 h, age ≥80').action).toBe('NIHSS ≥10 with core <21 mL');
    expect(glance('ct-perfusion', 'DAWN, 6–24 h, age <80').action).toBe('NIHSS ≥10 with core <31 mL, or NIHSS ≥20 with core <51 mL');
    const dawn = (age, nihss, coreMl) => evaluateDAWN({ age, nihss, coreMl, timeFromLKWh: 10 }).eligible;
    expect([dawn(80, 10, 20.9), dawn(80, 10, 21), dawn(79, 10, 30.9), dawn(79, 10, 31), dawn(79, 20, 50.9), dawn(79, 20, 51)]).toEqual([true, false, true, false, true, false]);
  });

  it('does not present the imaging grade after unknown onset as a treatment grade', () => {
    // ais-2026-53 (2a, B-R) rates CTP or DWI-PWI selection; IVT itself is graded by ais-2026-100 to -102.
    expect(glance('ct-perfusion', 'Wake-up or unknown onset')).toMatchObject({ action: expect.stringContaining('this grades the imaging, not IVT'), grade: 'AHA 2026 · COR 2a · ais-2026-53' });
  });

  it('gives the EXTEND thresholds of the Encounter screen on the late-window card', () => {
    // PMC8673699: "an ischemic core volume of <70 ml, penumbral volume >10 ml and a mismatch (perfusion lesion/core) ratio of >1.2".
    // TRACE-III design (PMC10956103): "ischaemic core volume <70 mL, mismatch ratio ≥1.8 and mismatch volume ≥15 mL".
    expect(EXTEND_PERFUSION_SOURCE).toContain('core <70 mL, mismatch ratio >1.2, mismatch volume >10 mL');
    const card = topic('extended-window-ivt');
    expect(card.consider[2]).toContain('The example ischemic protocol on this site requires core <50 mL, stricter than the <70 mL of EXTEND and TRACE-III.');
    expect(INSTITUTIONAL_CTP_THRESHOLD_TEXT).toContain('core <50 mL');
    expect(glance('extended-window-ivt', '4.5–9 h from LKW').action).toContain('(EXTEND: core <70 mL, ratio >1.2, mismatch >10 mL)');
    expect(glance('extended-window-ivt', 'LVO 4.5–24 h').action).toContain('(TRACE-III: core <70 mL, ratio ≥1.8, mismatch ≥15 mL)');
    for (const pmid of ['34786868', '37247876']) expect(source(card, pmid), pmid).toBeTruthy();
    expect(glance('extended-window-ivt', 'EVT planned').action).toBe('Proceed to EVT; adding tenecteplase did not improve outcome');
  });
});

describe('new evidence and its limits', () => {
  it('reports hemorrhage after large-core EVT by definition, not from one trial', () => {
    // ANGEL-ASPECT (36762852): "any intracranial hemorrhage occurred in 113 (49.1%) and 39 (17.3%)". 2024 meta-analysis (41585380): "5.5% versus
    // 3.2%, RR, 1.73 [95% CI, 1.01-2.95]". ATLAS (42107392): "ten [1·1%] of 944 vs nine [1·0%] of 942 patients".
    const { summary } = topic('large-core-evt');
    expect(summary).toContain("(ANGEL-ASPECT any ICH 49.1 vs 17.3%). sICH across the six RCTs was 5.5 vs 3.2% by each trial's definition (2024 meta-analysis; RR 1.73, 95% CI 1.01–2.95) but 1.1 vs 1.0% within 36 h in ATLAS.");
    expect(summary).not.toContain('Expect more hemorrhage (ANGEL-ASPECT sICH');
    for (const pmid of ['36762852', '41585380', '42107392']) expect(source(topic('large-core-evt'), pmid), pmid).toBeTruthy();
  });

  it('gives the harm and the neutral trial behind basilar EVT', () => {
    // VERITAS (39674187): mortality "198 [36%] of 556 patients vs 196 [45%] of 432", sICH "30 [5%] of 548 vs two [<1%] of 413". BASICS (34010530):
    // "68 of 154 patients (44.2%) ... 55 of 146 patients (37.7%) ... (risk ratio, 1.18; 95% confidence interval [CI], 0.92 to 1.50)".
    expect(topic('basilar-occlusion').caution).toMatch(/^In VERITAS \(IPD of 4 RCTs\), EVT raised sICH \(5 vs <1%\) but lowered 90-day mortality \(36 vs 45%\)\. BASICS, one of the four .*was neutral on its own \(mRS 0–3 44 vs 38%; RR 1\.18, 95% CI 0\.92–1\.50\)\./);
    // ais-2026-113 (I, A): IVT "without waiting to observe clinical response or delaying EVT initiation"; ESO/ESMINT 2024 PICO 7: weak.
    expect(glance('basilar-occlusion', 'IVT-eligible')).toEqual({ situation: 'IVT-eligible', action: 'Give IVT without delaying EVT (ESO suggests IVT plus EVT over direct EVT)', grade: 'AHA 2026 · COR 1 · ais-2026-113; ESO/ESMINT 2024 · weak' });
  });

  it('limits the medium-vessel claim to functional outcomes and adds the December 2026 pooling', () => {
    const card = topic('medium-distal-evt');
    expect(card.summary).toContain('is the only trial positive on a functional primary outcome');
    // 42946475: "mRS 0-2 (RR 1.05, 95% CI 0.92 to 1.20)"; "EVT increased risk of sICH (RR 1.98, 95% CI 1.25 to 3.13)"; "Benefit on mRS 0-1
    // was confined to cohorts with median ... (NIHSS)≥10".
    expect(card.caution).toContain('found no significant gain in mRS 0–2 (RR 1.05, 95% CI 0.92–1.20) and more sICH (RR 1.98, 1.25–3.13); mRS 0–1 improved only in cohorts with a median NIHSS ≥10 (trial-level subgroup).');
    expect(source(card, '42946475')).toMatchObject({ type: 'Meta-analysis', checkedAt: '2026-12-25' });
  });

  it('keeps the anesthesia and balloon-guide evidence beside their AHA classes', () => {
    const card = topic('neurointerventional-care');
    // 42462185: "OR 1.24, 95% CrI 0.94-1.66", "OR 1.73", "hypotension (OR 4.28". 39579782: "adjusted common odds ratio 0·66 [95% CI 0·45-0·98]".
    expect(card.summary).toContain('general anesthesia or procedural sedation are both acceptable (COR 1). In a 2026 Bayesian meta-analysis (10 RCTs)');
    expect(card.summary).toContain('for mRS 0–2 the OR was 1.24 (95% CrI 0.94–1.66; 94% probability of benefit)');
    expect(card.atAGlance).toContainEqual({ situation: 'Balloon guide catheter', action: 'Benefit uncertain; 90-day mRS was worse in PROTECT-MT (China; stopped early for safety; acOR 0.66, 95% CI 0.45–0.98)', grade: 'AHA 2026 · COR 2b · ais-2026-127' });
    expect(card.atAGlance).toContainEqual({ situation: 'BP during the procedure', action: 'Avoid SBP drops; no study defines a safe drop', grade: 'ESO 2025 · strong, very low certainty' });
  });

  it('separates surgery within 48 h from later surgery for malignant infarction', () => {
    const card = topic('malignant-edema');
    expect(card.atAGlance.map(row => row.grade).slice(0, 3)).toEqual(['AHA 2026 · COR 1 · ais-2026-189', 'AHA 2026 · COR 2b · ais-2026-190', 'ESO 2021 · expert consensus']);
    expect(card.caution).toContain('Benefit of hemicraniectomy after 48 h is unproven (HAMLET; ESO 2021), but ESO consensus would still consider it when death from herniation appears likely.');
  });

  it('keeps IVT for disabling deficits beside the minor-stroke meta-analyses', () => {
    // 43111812: "odds ratio [OR], 0.89; 95% credible interval [CrI], 0.75-1.04"; sICH "OR, 5.48; 95% CrI, 1.93-13.38"; death "OR, 1.74; 95% CrI, 1.08-2.68".
    const line = topic('acute-reperfusion').consider[2];
    expect(line).toContain('mRS 0–1 OR 0.89 (95% CrI 0.75–1.04), sICH OR 5.48 (1.93–13.38), death OR 1.74 (1.08–2.68)');
    // 40674672: "disabling symptoms (OR 0.84, 95% CI 0.38-1.88)"; ais-2026-84 (I, A): disabling deficits "regardless of NIHSS score".
    expect(line).toMatch(/For disabling deficits the 2025 estimate is imprecise \(OR 0\.84, 0\.38–1\.88\), and AHA 2026 recommends IVT at any NIHSS \(COR 1\)\.$/);
  });
});

describe('study source records', () => {
  it('cites every trial the reperfusion, perfusion and basilar cards name', () => {
    const named = { 'ct-perfusion': ['29129157', '36762865', '38884324'], 'acute-reperfusion': ['35779553', '39424558', '36774935', '39264623', '43111812'], 'basilar-occlusion': ['38914085'] };
    for (const [id, pmids] of Object.entries(named)) for (const pmid of pmids) expect(source(topic(id), pmid), `${id} cites ${pmid}`).toBeTruthy();
  });

  it('labels randomized trials as such', () => {
    for (const id of ['hamlet', 'identify-post-evt-bp', 'sahara', 'optimas', 'arcadia', 'sostart', 'apache-af', 'loop-study', 'strategy', 'y6-phase2', 'rocatis-1', 'pass-preventive-antibiotics', 'option-laao', 'oceanic-af']) expect(studySource(id).type, id).toBe('Randomized trial');
    expect(studySource('anti-inflammatory-cv-meta-2026').type).toBe('Meta-analysis');
  });
});
