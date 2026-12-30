// The calculators that lived in the retired Encounter tab, as worksheets: NIHSS, GCS, ICH volume and score,
// creatinine clearance, thrombolytic dose, the DAWN / DEFUSE 3 / large-core trial screens and the acute DAPT
// screen. Each takes its own explicit entries; nothing is read from another worksheet except the age, sex and
// weight every worksheet shares. The arithmetic is in calculators.js and calculators-extended.js, which the MCP
// tools use too. An unanswered or invalid entry gives null, never a partial total.
import { calculateICHScore, calculateICHVolumeReviewed, calculateCrClReviewed, calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed, abc2ThicknessCaution } from './calculators.js';
import { evaluateDAWN, evaluateDEFUSE3, evaluateLargeCoreEVT, recommendAcuteDAPT, daptReviewComplete } from './calculators-extended.js';
import { NIHSS_ITEMS } from './clinical/nihss-items.js';
import { GCS_RESPONSES, numericInput, reviewedGcs } from './calculator-inputs.js';

const inputObject = input => input && typeof input === 'object' && !Array.isArray(input) ? input : {};
const blank = value => value === undefined || value === null || String(value).trim() === '';
const number = (value, min, max, integer = false) => numericInput(value, { min, max, integer });
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// [score, label] pairs from "Label (2)" / "Label (UN)"; the stored answer is the score.
export const nihssOptions = item => item.options.map(option => { const [, label, score] = option.match(/^(.*) \((\d|UN)\)$/); return [score, label]; });
const NIHSS_VALUES = NIHSS_ITEMS.map(item => [item, nihssOptions(item).map(([score]) => score)]);
export function scoreNIHSS(input = {}) {
  input = inputObject(input);
  if (!NIHSS_VALUES.every(([item, values]) => values.includes(input[item.id]))) return null;
  const answers = NIHSS_VALUES.map(([item]) => input[item.id]), untestable = answers.filter(answer => answer === 'UN').length;
  // Items filled by "Set the rest to 0" were not scored one by one, and the result says so.
  const filled = Array.isArray(input.filled) ? input.filled.filter(id => input[id] === '0').length : 0;
  return { score: answers.reduce((total, answer) => total + (answer === 'UN' ? 0 : Number(answer)), 0), max: 42,
    detail: [untestable && `${plural(untestable, 'item')} untestable (UN), not counted`, filled && `${plural(filled, 'item')} set to 0 together, not scored individually`].filter(Boolean).join('; ') };
}

export function scoreGCS(input = {}) {
  input = inputObject(input);
  const parts = Object.entries(GCS_RESPONSES).map(([key, responses]) => ({ letter: key[0].toUpperCase(), value: input[key] === 'UN' ? 'NT' : number(input[key], 1, responses.length, true) }));
  if (parts.some(part => part.value === null)) return null;
  const components = parts.map(part => `${part.letter}${part.value === 'NT' ? ' NT' : part.value}`).join(parts.some(part => part.value === 'NT') ? ', ' : ' ');
  // An untestable component is recorded, never imputed, so there is no total.
  if (parts.some(part => part.value === 'NT')) return { category: components, detail: 'No total: a component is not testable (NT)' };
  return { score: reviewedGcs(input), max: 15, detail: components };
}

// ABC/2 with C from the slice count and thickness. A dimension of exactly 15 cm is what a tenfold slip of 1.5 cm
// gives, so the unit caution includes it (calculateICHVolumeReviewed names only values above 15 cm).
export function measureICHVolume(input = {}) {
  input = inputObject(input);
  const thickness = number(input.thicknessMm, Number.MIN_VALUE), slices = number(input.numSlices, 1, Infinity, true);
  if (thickness === null || slices === null) return null;
  const c = thickness * slices / 10, result = calculateICHVolumeReviewed({ lengthCm: input.a, widthCm: input.b, slicesCm: c });
  if (!result) return null;
  const implausible = result.unitWarning || [input.a, input.b, c].some(value => number(value, 15) !== null);
  const caution = implausible ? 'Check units: A and B in centimeters, slice thickness in millimeters. A, B or C (slices × thickness) of 15 cm or more, or a volume above 500 mL, is implausible; millimeters entered for A or B inflate the volume tenfold each.' : abc2ThicknessCaution(input)?.text;
  return { score: result.volume, unit: ' mL', detail: `ABC/2 with C = ${Math.round(c * 100) / 100} cm`, cautions: caution ? [caution] : [] };
}

export function scoreICH(input = {}) {
  input = inputObject(input);
  const age = number(input.age, 18, 120, true), gcs = number(input.gcsTotal, 3, 15, true), volume = number(input.volumeMl, Number.MIN_VALUE, 500);
  if (age === null || gcs === null || volume === null) return null;
  const score = calculateICHScore({ gcs: gcs <= 4 ? 'gcs34' : gcs <= 12 ? 'gcs512' : 'gcs1315', age80: age >= 80, volume30: volume >= 30, ivh: input.ivh, infratentorial: input.infratentorial, criteriaReviewed: true });
  return score === null ? null : { score, max: 6, detail: 'Severity grade, not an individual prognosis' };
}

// A whole displayed value that rounding moved says which side it came from, because labels switch dose at 15, 30, 50 and 95.
const roundingNote = (value, raw) => Number.isInteger(value) && raw !== value ? ` (${raw < value ? 'below' : 'above'} ${value} before rounding)` : '';
export function estimateCrCl(input = {}) {
  input = inputObject(input);
  if (!blank(input.heightCm) && number(input.heightCm, 50, 250) === null) return null;
  const result = calculateCrClReviewed(input.age, input.weight, input.sex, input.creatinine, input.heightCm);
  if (!result) return null;
  if (result.unitWarning) return { category: 'Confirm the creatinine unit', detail: result.unitWarning };
  const adjusted = result.adjBwValue !== null && !result.heightWarning;
  return { score: result.value, unit: ' mL/min', detail: [`Cockcroft–Gault, actual weight${roundingNote(result.value, result.rawValue)}`, adjusted && `adjusted weight ${result.adjBwValue} mL/min${roundingNote(result.adjBwValue, result.rawAdjBwValue)} (DOAC labels use actual weight)`].filter(Boolean).join('; '),
    cautions: result.heightWarning ? [`${result.heightWarning} No adjusted-weight estimate is shown.`] : [] };
}

export function doseThrombolytic(input = {}) {
  input = inputObject(input);
  const weight = number(input.weight, Number.MIN_VALUE, 350), age = number(input.age, 0, 120);
  if (weight === null || !['tnk', 'tnk-label', 'alteplase'].includes(input.lytic)) return null;
  const cautions = [weight < 30 && 'Weight below 30 kg is implausible for adult dosing; confirm kilograms and decimal placement.', age !== null && age < 18 && 'Age under 18: these are adult dose references; pediatric thrombolysis needs the specialist pathway.'];
  const kg = `${weight} kg`;
  if (input.lytic === 'alteplase') {
    const dose = calculateAlteplaseDoseReviewed(weight);
    return { score: dose.totalDose, unit: ' mg total', detail: `Alteplase for ${kg}: ${dose.bolus} mg bolus over 1 min, then ${dose.infusion} mg over 60 min${dose.capped ? ' (maximum dose)' : ''}`, cautions: cautions.filter(Boolean) };
  }
  const label = input.lytic === 'tnk-label', dose = calculateTNKDoseReviewed(weight, label ? 'fda-label' : 'guideline');
  if (label && dose.deliveredMgPerKg > 0.3) cautions.push(`This label band delivers ${dose.deliveredMgPerKg.toFixed(3)} mg/kg, above 0.30 mg/kg; confirm the weight and consider weight-based dosing.`);
  return { score: Number(dose.calculatedDose), unit: ' mg', detail: `Tenecteplase single bolus for ${kg}: ${dose.volume} at 5 mg/mL${dose.isMaxDose ? ' (maximum dose)' : ''}; ${label ? 'US label weight band, labeled within 3 h of onset' : '0.25 mg/kg, maximum 25 mg'}`, cautions: cautions.filter(Boolean) };
}

const NOT_MET = 'Screen not met';
// A volume its field marks out of range is not used.
const volume = value => number(value, 0, 1000);
export function screenDAWN(input = {}) {
  input = inputObject(input);
  if (volume(input.coreMl) === null) return null;
  const result = evaluateDAWN({ age: input.age, nihss: input.nihss, coreMl: input.coreMl, timeFromLKWh: input.hours });
  return result && { category: result.eligible ? `Group ${result.tier} screen met` : NOT_MET, detail: result.reason };
}
export function screenDEFUSE3(input = {}) {
  input = inputObject(input);
  if (!['ct', 'mri'].includes(input.perfusionModality)) return null;
  const core = volume(input.coreMl), total = volume(input.hypoperfusedMl);
  if (core === null || total === null) return null;
  if (total < core) return { category: 'Check the volumes', detail: 'The total hypoperfused volume (Tmax >6 s) includes the core, so it cannot be smaller. Check whether the mismatch volume was entered instead.' };
  const result = evaluateDEFUSE3({ age: input.age, nihss: input.nihss, coreMl: input.coreMl, hypoperfusedMl: input.hypoperfusedMl, timeFromLKWh: input.hours, aspects: input.aspects, perfusionModality: input.perfusionModality });
  return result && { category: result.eligible ? 'Screen met' : NOT_MET, detail: result.reason };
}
export function screenLargeCore(input = {}) {
  input = inputObject(input);
  if (!blank(input.coreMl) && volume(input.coreMl) === null) return null;
  const result = evaluateLargeCoreEVT({ age: input.age, nihss: input.nihss, aspects: input.aspects, coreMl: input.coreMl, timeFromLKWh: input.hours, premorbidMRS: input.premorbidMRS, lvoLocation: input.vessel });
  if (result.status === 'incomplete') return null;
  return { category: result.eligible ? 'Partial screen met' : result.status === 'outside-modeled-anatomy' ? 'Vessel not modeled' : NOT_MET, detail: result.rationale };
}

const REGIMENS = { 'ticagrelor+ASA': 'Ticagrelor + aspirin', 'ticagrelor+ASA (CHANCE-2)': 'Ticagrelor + aspirin (CHANCE-2)', 'clopidogrel+ASA': 'Clopidogrel + aspirin', 'individualized-review': 'Individualized review' };
// Current anticoagulation or a continuing indication excludes the source trials; prior exposure that stopped does not.
const ANTICOAGULATION = { none: true, stopped: true, ongoing: false, prophylaxis: false };
export function screenDAPT(input = {}) {
  input = inputObject(input);
  const age = number(input.age, 18, 120, true), tia = input.strokeType === 'tia';
  const explicit = ['noncardioembolicConfirmed', 'hemorrhageExcluded', 'reperfusionExcluded', 'antiplateletContraindicationsReviewed'].every(key => typeof input[key] === 'boolean');
  if (age === null || !['ischemic', 'tia'].includes(input.strokeType) || number(input.hours, 0) === null || !Object.hasOwn(ANTICOAGULATION, input.anticoagulation ?? '') || !explicit || !daptReviewComplete(input)) return null;
  if (tia ? number(input.abcd2, 0, 7, true) === null : number(input.nihss, 0, 42, true) === null) return null;
  const result = recommendAcuteDAPT({ ...input, age, nihss: tia ? undefined : input.nihss, abcd2: tia ? input.abcd2 : undefined, timeFromOnsetH: input.hours, anticoagulationExcluded: ANTICOAGULATION[input.anticoagulation] });
  // Every sentence ends once: the source strings end with or without a full stop.
  const sentence = text => text && `${String(text).replace(/\.$/, '')}.`;
  return { category: REGIMENS[result.regimen] || 'No regimen selected', detail: [result.rationale, result.duration && `Duration: ${result.duration}`, result.dosing && `Trial dosing: ${result.dosing}`, result.duration && result.class].map(sentence).filter(Boolean).join(' '),
    cautions: input.lvdSymptomatic === true ? ['Symptomatic stenosis ≥50%: when carotid revascularization is indicated for TIA or nondisabling stroke, it is reasonable to perform it within 2 weeks (AHA/ASA 2021, COR 2a). POINT excluded endarterectomy candidates.'] : [] };
}

export const BEDSIDE_ENGINES = { nihss: scoreNIHSS, gcs: scoreGCS, 'ich-volume': measureICHVolume, 'ich-score': scoreICH, crcl: estimateCrCl, tnk: doseThrombolytic, dawn: screenDAWN, defuse3: screenDEFUSE3, 'large-core': screenLargeCore, dapt: screenDAPT };
