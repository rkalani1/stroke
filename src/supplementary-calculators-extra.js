// Worksheets added in 7.14.0 (CHA₂DS₂-VA, Canadian TIA, prehospital LVO scales, Boston v2.0, the AHA 2026 EVT
// map and the DOAC label check), and the bedside calculators moved from the retired Encounter tab
// (bedside-calculators.js). They load with the Calculators surface only, outside the initial module graph.
import { numericInput } from './calculator-inputs.js';
import { EXTRA_SUPPLEMENTARY_IDS } from './supplementary-extra-ids.js';
import { BEDSIDE_ENGINES } from './bedside-calculators.js';

const ageValue = value => numericInput(value, { min: 18, max: 120, integer: true });
const inputObject = input => input && typeof input === 'object' && !Array.isArray(input) ? input : {};
const complete = (input, keys) => keys.every(key => typeof input[key] === 'boolean');
const sum = (input, keys) => keys.reduce((total, key) => total + Number(input[key]), 0);
const result = (score, max) => ({ score, max });

// CHA₂DS₂-VA (ESC 2024 AF guideline): CHA₂DS₂-VASc without the sex category; maximum 8.
export function calculateReviewedCHA2DS2VA(input = {}) {
  input = inputObject(input);
  const age = ageValue(input.age), keys = ['chf', 'hypertension', 'diabetes', 'strokeTia', 'vascular'];
  if (age === null || input.afConfirmed !== true || !complete(input, keys)) return null;
  return result(sum(input, keys) + Number(input.strokeTia) + (age >= 75 ? 2 : age >= 65 ? 1 : 0), 8);
}

// Canadian TIA Score (Perry et al., BMJ 2021, Table 1; total −3 to 23; bands from Table 4).
export const CANADIAN_TIA_ITEMS = [
  ['ctFirstTia', 'First TIA (in lifetime)', 2], ['ctDuration', 'Symptoms ≥10 minutes', 2], ['ctCarotid', 'Past history of carotid stenosis', 2],
  ['ctAntiplatelet', 'Already on antiplatelet therapy', 3], ['ctGait', 'History of gait disturbance', 1], ['ctWeakness', 'History of unilateral weakness', 1],
  ['ctVertigo', 'History of vertigo', -3], ['ctDiastolic', 'Initial triage diastolic BP ≥110 mmHg', 3], ['ctSpeech', 'Dysarthria or aphasia (history or examination)', 1],
  ['ctAf', 'Atrial fibrillation on ECG', 2], ['ctInfarct', 'Infarction (new or old) on CT', 1], ['ctPlatelets', 'Platelet count ≥400 × 10⁹/L', 2], ['ctGlucose', 'Glucose ≥15 mmol/L (≥270 mg/dL)', 3]
];
export function calculateReviewedCanadianTIA(input = {}) {
  input = inputObject(input);
  const keys = CANADIAN_TIA_ITEMS.map(([key]) => key);
  if (input.tiaConfirmed !== true || !complete(input, keys)) return null;
  const score = CANADIAN_TIA_ITEMS.reduce((total, [key, , points]) => total + (input[key] ? points : 0), 0);
  const band = score >= 9 ? 'High' : score >= 4 ? 'Medium' : 'Low';
  // The published total runs −3 to 23, so the figure is the score alone: "−3/23" would read as a 0–23 scale.
  return { ...result(score, 23), unit: '', detail: `${band} source band (low −3 to 3; medium 4–8; high ≥9)` };
}

const optionScore = (value, allowed) => allowed.includes(value) ? Number(value) : null;
const scaleResult = (scores, max, cut, label) => scores.some(value => value === null) ? null : (score => ({ ...result(score, max), detail: `${score >= cut ? 'At or above' : 'Below'} the source LVO cut-point (${label} ≥${cut})` }))(scores.reduce((a, b) => a + b, 0));
// RACE (Pérez de la Ossa et al., Stroke 2014): 0–9; ≥5 was the source LVO cut-point.
export function calculateReviewedRACE(input = {}) {
  input = inputObject(input);
  return scaleResult([optionScore(input.raceFace, ['0','1','2']), optionScore(input.raceArm, ['0','1','2']), optionScore(input.raceLeg, ['0','1','2']), optionScore(input.raceGaze, ['0','1']), optionScore(input.raceCortical, ['0','1','2'])], 9, 5, 'RACE');
}
// LAMS (Llanes et al., 2004; LVO threshold ≥4 from Nazliel et al., Stroke 2008): 0–5.
export function calculateReviewedLAMS(input = {}) {
  input = inputObject(input);
  return scaleResult([optionScore(input.lamsFace, ['0','1']), optionScore(input.lamsArm, ['0','1','2']), optionScore(input.lamsGrip, ['0','1','2'])], 5, 4, 'LAMS');
}
// FAST-ED (Lima et al., Stroke 2016): 0–9; ≥4 was the source LVO cut-point.
export function calculateReviewedFASTED(input = {}) {
  input = inputObject(input);
  return scaleResult([optionScore(input.fastedFace, ['0','1']), optionScore(input.fastedArm, ['0','1','2']), optionScore(input.fastedSpeech, ['0','1','2']), optionScore(input.fastedEye, ['0','1','2']), optionScore(input.fastedNeglect, ['0','1','2'])], 9, 4, 'FAST-ED');
}

// Boston criteria v2.0 for CAA in living patients (Charidimou et al., Lancet Neurol 2022).
export function classifyReviewedBostonV2(input = {}) {
  input = inputObject(input);
  const age = ageValue(input.age), lobar = numericInput(input.lobarLesions, { min: 0, max: 999, integer: true });
  if (age === null || lobar === null || !complete(input, ['bostonPresentation', 'whiteMatterFeature', 'deepHemorrhage', 'otherCause'])) return null;
  if (age < 50 || !input.bostonPresentation) return { category: 'Not applicable', detail: 'Requires age ≥50 with spontaneous ICH, transient focal neurological episodes, or cognitive impairment or dementia' };
  if (input.deepHemorrhage || input.otherCause) return { category: 'Criteria not met', detail: 'A deep hemorrhagic lesion or another cause of hemorrhage excludes probable and possible CAA' };
  if (lobar >= 2 || (lobar >= 1 && input.whiteMatterFeature)) return { category: 'Probable CAA', detail: lobar >= 2 ? '≥2 strictly lobar hemorrhagic lesions' : '1 strictly lobar hemorrhagic lesion plus a white matter feature' };
  if (lobar === 1 || input.whiteMatterFeature) return { category: 'Possible CAA', detail: lobar === 1 ? '1 strictly lobar hemorrhagic lesion' : 'A white matter feature without a lobar hemorrhagic lesion' };
  return { category: 'Criteria not met', detail: 'No strictly lobar hemorrhagic lesion or white matter feature' };
}

// AHA/ASA 2026 AIS guideline EVT recommendations (ais-2026-114 to -123), matched on their stated criteria only.
export const EVT_2026_RECOMMENDATIONS = [
  { id: 'ais-2026-114', cor: '1', loe: 'A', site: 'proximal', time: 'early', mrs: ['0-1'], nihss: [6, 42], aspects: [3, 10] },
  { id: 'ais-2026-115', cor: '1', loe: 'A', site: 'proximal', time: 'late', mrs: ['0-1'], nihss: [6, 42], aspects: [6, 10] },
  { id: 'ais-2026-116', cor: '1', loe: 'A', site: 'proximal', time: 'late', mrs: ['0-1'], nihss: [6, 42], aspects: [3, 5], under80: true, noMassEffect: true },
  { id: 'ais-2026-117', cor: '2a', loe: 'B-R', site: 'proximal', time: 'early', mrs: ['0-1'], nihss: [6, 42], aspects: [0, 2], under80: true, noMassEffect: true },
  { id: 'ais-2026-118', cor: '2a', loe: 'B-NR', site: 'proximal', time: 'early', mrs: ['2'], nihss: [6, 42], aspects: [6, 10] },
  { id: 'ais-2026-119', cor: '2b', loe: 'B-NR', site: 'proximal', time: 'early', mrs: ['3-4'], nihss: [6, 42], aspects: [6, 10] },
  { id: 'ais-2026-120', cor: '2a', loe: 'B-NR', site: 'dominantM2', time: 'early', mrs: ['0-1'], nihss: [6, 42], aspects: [6, 10] },
  { id: 'ais-2026-121', cor: '3: No Benefit', loe: 'A', site: 'medium' },
  { id: 'ais-2026-122', cor: '1', loe: 'A', site: 'basilar', time: 'basilar', mrs: ['0-1'], nihss: [10, 42], aspects: [6, 10] },
  { id: 'ais-2026-123', cor: '2b', loe: 'B-R', site: 'basilar', time: 'basilar', mrs: ['0-1'], nihss: [6, 9], aspects: [6, 10] }
];
// The guideline numbers its recommendations per table: ais-2026-114 to -121 are Table 25, 1–8; -122 and -123 are Table 26, 1–2.
const printedNumber = id => { const number = Number(id.slice(-3)); return number < 122 ? `Table 25, recommendation ${number - 113}` : `Table 26, recommendation ${number - 121}`; };
const EVT_WINDOWS = { early: '≤6 h', late: '>6–24 h', basilar: '≤24 h' };
const within = (value, [low, high]) => value >= low && value <= high;
const rangeText = ([low, high], top) => high === top ? `≥${low}` : `${low}–${high}`;
export function mapReviewedEVT2026(input = {}) {
  input = inputObject(input);
  const site = input.evtSite, time = input.evtTime, mrs = input.evtMrs;
  const nihss = numericInput(input.evtNihss, { min: 0, max: 42, integer: true }), aspects = numericInput(input.evtAspects, { min: 0, max: 10, integer: true });
  if (!['proximal', 'dominantM2', 'medium', 'basilar'].includes(site) || !['early', 'late', 'beyond'].includes(time) || !['0-1', '2', '3-4', '5'].includes(mrs) ||
    nihss === null || aspects === null) return null;
  const rated = EVT_2026_RECOMMENDATIONS.filter(rec => rec.site === site).map(rec => {
    // Each criterion's wording beside whether the entry meets it.
    const criteria = rec.site === 'medium' ? [] : [
      [EVT_WINDOWS[rec.time], rec.time === 'basilar' ? time !== 'beyond' : rec.time === time],
      [`NIHSS ${rangeText(rec.nihss, 42)}`, within(nihss, rec.nihss)],
      [`mRS ${rec.mrs[0].replace('-', '–')}`, rec.mrs.includes(mrs)],
      [`${rec.site === 'basilar' ? 'pc-' : ''}ASPECTS ${rangeText(rec.aspects, 10)}`, within(aspects, rec.aspects)]
    ];
    return { ...rec, unmet: criteria.filter(([, met]) => !met).length,
      stated: [...criteria.map(([text]) => text), rec.under80 && 'age <80', rec.noMassEffect && 'no significant mass effect'].filter(Boolean).join(', ') };
  });
  const fewest = Math.min(...rated.map(rec => rec.unmet)), closest = rated.filter(rec => rec.unmet === fewest);
  const matches = closest.filter(rec => !rec.unmet && !(rec.under80 && input.evtUnder80 === false) && !(rec.noMassEffect && input.evtMassEffect === true));
  if (!matches.length) return { category: 'No 2026 EVT recommendation matches', detail: `Closest criteria: ${closest.map(rec => `${rec.stated} (COR ${rec.cor})`).join('; ')}. No match is not a contraindication`, matches: [] };
  // Only low-ASPECTS recommendations state age and mass effect, so the two answers are needed only when one of those otherwise matches.
  if (matches.some(rec => rec.under80) && !complete(input, ['evtUnder80', 'evtMassEffect'])) return null;
  return { category: matches.map(rec => `COR ${rec.cor}`).join(' / '), detail: matches.map(rec => `${printedNumber(rec.id)} (COR ${rec.cor}, LOE ${rec.loe})`).join('; '), matches: matches.map(rec => rec.id) };
}

// U.S. label AF dose tables (Eliquis 08/2026, Xarelto 03/2026, Pradaxa capsules 06/2025, Savaysa 10/2023). Label lookup only.
export function checkReviewedDOACLabel(input = {}) {
  input = inputObject(input);
  const age = ageValue(input.age), weight = numericInput(input.weight, { min: Number.MIN_VALUE, max: 350 });
  const crcl = numericInput(input.crcl, { min: 0, max: 400 }), creatinine = numericInput(input.creatinine, { min: 0.1, max: 30 });
  if (input.afConfirmed !== true || age === null || weight === null || crcl === null || creatinine === null || !complete(input, ['dialysis', 'labelInteraction'])) return null;
  const out = (category, detail) => ({ category, detail });
  if (input.doac === 'apixaban') {
    const criteria = [age >= 80 && 'age ≥80', weight <= 60 && 'weight ≤60 kg', creatinine >= 1.5 && 'creatinine ≥1.5 mg/dL'].filter(Boolean);
    const reduced = criteria.length >= 2, base = reduced ? '2.5 mg twice daily' : '5 mg twice daily';
    const met = `${criteria.length} of 3 reduction criteria${criteria.length ? ` (${criteria.join(', ')})` : ''}`;
    if (input.labelInteraction) return reduced ? out('Avoid coadministration', `${met}; already 2.5 mg with a combined P-gp and strong CYP3A4 inhibitor (label 2.6); does not apply to clarithromycin`) : out('2.5 mg twice daily', `${met}; 50% reduction for a combined P-gp and strong CYP3A4 inhibitor (label 2.6); does not apply to clarithromycin`);
    return out(base, `${met}${input.dialysis ? '; dialysis: label 8.6 gives pharmacokinetics only, outcomes unknown' : ''}`);
  }
  if (input.doac === 'rivaroxaban') {
    const interaction = input.labelInteraction ? `; interaction not applied to this dose: avoid with combined P-gp and strong CYP3A4 inhibitors (e.g. ketoconazole, ritonavir)${crcl >= 15 && crcl < 80 ? ', and at this CrCl with moderate ones (e.g. erythromycin)' : ''}` : '';
    if (input.dialysis) return out('15 mg once daily with the evening meal', `Dialysis: label 8.6 reports ROCKET AF–like concentrations; outcomes unknown${interaction}`);
    return crcl > 50 ? out('20 mg once daily with the evening meal', `CrCl >50 mL/min (label Table 1)${interaction}`) : out('15 mg once daily with the evening meal', `CrCl ≤50 mL/min (label Table 1)${crcl < 30 ? '; CrCl <30 was not studied in ROCKET AF (label 8.6)' : ''}${crcl < 15 ? '; CrCl <15: review label 8.6 before use' : ''}${interaction}`);
  }
  if (input.doac === 'dabigatran') {
    if (input.dialysis || crcl < 15) return out('No label dosing recommendation', 'CrCl <15 mL/min or dialysis');
    if (input.labelInteraction && crcl < 30) return out('Avoid coadministration', 'CrCl <30 mL/min with a P-gp inhibitor');
    if (input.labelInteraction && crcl <= 50) return out('75 mg twice daily', 'CrCl 30–50 mL/min with dronedarone or systemic ketoconazole');
    if (crcl <= 30) return out('75 mg twice daily', 'CrCl 15–30 mL/min; avoid with any P-gp inhibitor (label 2.2, 7)');
    return out('150 mg twice daily', 'CrCl >30 mL/min');
  }
  if (input.doac === 'edoxaban') {
    if (input.dialysis || crcl < 15) return out('Not recommended', 'CrCl <15 mL/min or dialysis (label 8.6)');
    if (crcl > 95) return out('Do not use', 'CrCl >95 mL/min: increased ischemic stroke risk (label 1.1)');
    const interaction = input.labelInteraction ? '; no AF dose change for P-gp inhibitors' : '';
    return crcl > 50 ? out('60 mg once daily', `CrCl >50 to ≤95 mL/min${interaction}`) : out('30 mg once daily', `CrCl 15–50 mL/min${interaction}`);
  }
  return null;
}


// Heidelberg Bleeding Classification (von Kummer et al., Stroke 2015;46:2981–6): anatomic class, and symptomatic
// when the hemorrhage comes with NIHSS worsening of ≥4 points (or ≥2 in one category) or a major intervention, and
// nothing else explains the deterioration. SITS-MOST sICH (Wahlgren et al., Lancet 2007): local or remote
// parenchymal hematoma type 2 on the 22–36 h scan, or earlier if clinically indicated, with NIHSS worse by ≥4 from baseline or
// the lowest score to 24 h, or death.
export const HEIDELBERG_CLASSES = {
  '1a': ['Class 1a (HI1)', 'Hemorrhagic transformation of infarcted tissue: scattered small petechiae, no mass effect'],
  '1b': ['Class 1b (HI2)', 'Hemorrhagic transformation of infarcted tissue: confluent petechiae, no mass effect'],
  '1c': ['Class 1c (PH1)', 'Hematoma within infarcted tissue, occupying <30%, no substantive mass effect'],
  '2': ['Class 2 (PH2)', 'Hematoma occupying ≥30% of the infarcted tissue, with obvious mass effect'],
  '3a': ['Class 3a', 'Parenchymal hematoma remote from infarcted brain tissue'],
  '3b': ['Class 3b', 'Intraventricular hemorrhage'],
  '3c': ['Class 3c', 'Subarachnoid hemorrhage'],
  '3d': ['Class 3d', 'Subdural hemorrhage']
};
export function classifyReviewedHeidelberg(input = {}) {
  input = inputObject(input);
  const cls = HEIDELBERG_CLASSES[input.hbcClass];
  if (!cls || !complete(input, ['hbcNihss4', 'hbcItem2', 'hbcIntervention', 'hbcOtherCause'])) return null;
  const worsened = input.hbcNihss4 || input.hbcItem2 || input.hbcIntervention;
  const symptomatic = worsened && !input.hbcOtherCause;
  const sitsMost = input.hbcClass === '2' && input.hbcNihss4;
  const why = !worsened ? 'no qualifying clinical deterioration' : input.hbcOtherCause ? 'another cause explains the deterioration' : [input.hbcNihss4 && 'NIHSS worse by ≥4', input.hbcItem2 && '≥2 points in one NIHSS category', input.hbcIntervention && 'major intervention'].filter(Boolean).join(', ');
  return { category: `${cls[0]} · ${symptomatic ? 'symptomatic' : 'asymptomatic'} (Heidelberg)`, detail: `${cls[1]}. ${symptomatic ? 'Symptomatic' : 'Not symptomatic'}: ${why}.${sitsMost ? ' Also meets SITS-MOST sICH if on the 22–36 h scan (or earlier if clinically indicated) and NIHSS is worse by ≥4 from baseline or the lowest score to 24 h.' : ''}` };
}

const extraEngines = { ...BEDSIDE_ENGINES, chadsva:calculateReviewedCHA2DS2VA, 'canadian-tia':calculateReviewedCanadianTIA, race:calculateReviewedRACE, lams:calculateReviewedLAMS, 'fast-ed':calculateReviewedFASTED, 'boston-v2':classifyReviewedBostonV2, 'evt-2026':mapReviewedEVT2026, 'doac-label':checkReviewedDOACLabel, 'heidelberg-bleeding':classifyReviewedHeidelberg };
export { EXTRA_SUPPLEMENTARY_IDS };
// Live result from the worksheet answers and the shared age, sex and weight.
export function extraSupplementaryResult(state, id) {
  if (!Object.hasOwn(extraEngines, id)) return null;
  const n = state.note || {};
  return extraEngines[id]({ ...(state.supplementary?.[id] || {}), age: n.age, sex: n.sex, weight: n.weight, heightCm: n.heightCm });
}
