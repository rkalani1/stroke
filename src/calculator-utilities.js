import { supplementaryResult as baseResult } from './supplementary-calculators.js';
import { extraSupplementaryResult, EXTRA_SUPPLEMENTARY_IDS } from './supplementary-calculators-extra.js';

// One result lookup for every worksheet: Encounter-linked ones and the Calculators-only 7.14.0 set.
export const supplementaryResult = (state, id) => EXTRA_SUPPLEMENTARY_IDS.includes(id) ? extraSupplementaryResult(state, id) : baseResult(state, id);
import { numericInput, reviewedGcs } from './encounter-clinical-review.js';
import { normalizeSearch } from './reference-search.js';
import { entryIssue } from './encounter-inputs.js';

export const ENCOUNTER_TOOLS = [
  { id:'nihss', name:'NIHSS', aliases:'National Institutes of Health stroke scale neurologic exam' },
  { id:'crcl', name:'Creatinine clearance (Cockcroft–Gault)', aliases:'CrCl renal function calculation' },
  { id:'tnk', name:'TNK / alteplase dose', aliases:'lytic dose thrombolytic tPA thrombolysis' },
  { id:'ich-volume', name:'ICH volume', aliases:'intracerebral hemorrhage ABC 2 ABC/2 hematoma volume' },
  { id:'ich-score', name:'ICH score', aliases:'intracerebral hemorrhage severity score' },
  { id:'gcs', name:'GCS', aliases:'Glasgow coma scale' },
  { id:'dawn', name:'Historical source screens', aliases:'DAWN DEFUSE 3 thrombectomy EVT large core SELECT2 ANGEL ASPECT RESCUE Japan LIMIT TENSION TESLA LASTE' },
  { id:'dapt', name:'Acute DAPT source screen', aliases:'dual antiplatelet therapy aspirin clopidogrel CHANCE POINT' }
];
// Worksheet aliases live on their definitions, so the global quick search reads the same synonyms.
// Both searches share one normalizer and alias table (afib, OSA, ABC/2…), applied to the whole
// query and to the text; the raw text is kept too, so a partial abbreviation ("tn") still matches.
const searchable = text => String(text || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
export function matchesCalculatorSearch(item, query) {
  // "Score" or "calculator" and the patient's number never hide a tool ("ABCD2 score", "GCS 7"); "ICH score" still leaves out ICH volume.
  const text = [item.name, item.id, item.aliases, item.category, item.id !== 'ich-volume' && 'score scale', 'calculator'].filter(Boolean).join(' ');
  const haystack = `${searchable(text)} ${normalizeSearch(text).replace(/ /g, '')}`;
  return normalizeSearch(query).split(' ').every((word, i) => haystack.includes(word) || i > 0 && /^(?:[\d.]+|k?g|m[gl])$/.test(word));
}
// Non-blocking unit-plausibility cautions a result carries; shown beside it and copied with it.
export const resultCautions = value => [value?.heightWarning, value?.neckWarning].filter(Boolean);
// One decimal hides which side of the STOP-BANG >35 kg/m² item a BMI fell on, so a rounded 35.0 that did not
// score the item reads "<35.0" and one that did reads ">35.0". A BMI of exactly 35 scores 0 and needs no marker.
const bmiFigure = bmi => bmi.toFixed(1) !== '35.0' || bmi === 35 ? bmi.toFixed(1) : bmi > 35 ? '>35.0' : '<35.0';

// Display and copy share one formatter so the copied figure always matches the
// figure on screen. No interpretation band is added beyond the definitions.
export function calculatorResultParts(state, definition, value = supplementaryResult(state, definition.id)) {
  if (!value) return null;
  const data = state.supplementary?.[definition.id] || {};
  if (definition.id === 'mrs-descriptors') return { figure:`mRS ${value.score}`, detail:value.description, text:`Baseline mRS descriptor ${value.score}: ${value.description}` };
  if (value.category && value.ropeScore !== undefined) return { figure:value.category, detail:`Source classification · RoPE ${value.ropeScore}/10`, text:`${definition.name} category: ${value.category} (source classification; RoPE ${value.ropeScore}/10).` };
  if (value.category) return { figure:value.category, detail:value.detail || '', text:`${definition.name}: ${value.category}${value.detail ? ` — ${value.detail.replace(/\.$/, '')}` : ''}.` };
  if (value.grade !== undefined) return { figure:String(value.grade), detail:value.description || `GCS ${value.gcs}`,
    text:`${definition.name}: ${value.grade}${value.description ? ` — ${value.description}` : ` (GCS ${value.gcs}).`}` };
  // A worksheet that carries its own unit shows the figure alone rather than a fraction: a percentage, or a score
  // on a scale that starts below zero (Canadian TIA runs −3 to 23, which "−3/23" would read as 0–23). Negative
  // scores take the same minus sign as the band text beside them.
  const figure = value.unit === undefined ? `${value.score}/${value.max}` : `${String(value.score).replace('-', '−')}${value.unit}`;
  const qualifier = definition.id === 'aspects-regions' ? `${data.hemisphere} hemisphere` : definition.id === 'nascet' ? `${data.side} ICA` : '';
  const detail = qualifier ? qualifier.replace(/^./, letter => letter.toUpperCase()) : value.bmi === undefined ? '' : `BMI ${bmiFigure(value.bmi)} kg/m²`;
  if (value.detail) return { figure, detail:value.detail, text:`${definition.name}: ${figure} — ${value.detail}.` };
  // A detail computed here (the BMI behind the STOP-BANG item) is copied too, so the copy carries what the screen shows.
  return { figure, detail, text:`${definition.name}: ${figure}${qualifier ? ` (${qualifier})` : detail ? ` — ${detail}` : ''}.` };
}

// Export only the complete instrument result and its source context, never an
// Encounter note or the unrelated data used by other worksheets. The name is
// retained for importers; copying needs a complete score, not an attestation.
export function reviewedCalculatorText(state, definition) {
  const value = supplementaryResult(state, definition.id), parts = calculatorResultParts(state, definition, value);
  if (!parts) return '';
  return [parts.text, ...resultCautions(value).map(text => `Caution: ${text}`), `Limits: ${definition.limits}`, `Source: ${definition.sourceLabel} — ${definition.sourceUrl}`, definition.reviewScope, definition.verificationUrl ? `Verification: ${definition.verificationUrl}` : ''].filter(Boolean).join('\n');
}

const SHARED_LABELS = { age:'age', sex:'sex', bp:'presenting BP', mrs:'baseline mRS', gcs:'complete GCS', weight:'weight', height:'height', mtici:'mTICI grade', sahCause:'SAH cause' };
const filled = value => value !== undefined && value !== null && String(value).trim() !== '';
function sharedDocumented(state, key) {
  const n = state.note || {};
  if (key === 'gcs') return reviewedGcs(state.gcs || {}) !== null;
  if (key === 'sex') return ['M','F'].includes(n.sex);
  return filled(({ age:n.age, bp:n.presentingBP, mrs:n.premorbidMRS, weight:n.weight, height:n.heightCm, mtici:n.ticiScore, sahCause:state.details?.sahCause })[key]);
}
function itemAnswered(field, value) {
  if (field.type === 'truth') return typeof value === 'boolean';
  if (field.options) return field.options.some(([key]) => String(key) === value);
  return filled(value);
}
// Worksheet number ranges as the scoring functions read them (supplementary-calculators.js): the field's min and
// max, except where a function is stricter (a diameter or aneurysm size must be above 0; PHASES reads up to 200 mm).
const STRICTER = { sizeMm: [0, 200, 1], minimumDiameterMm: [0, , 1], distalDiameterMm: [0, , 1] };
// A field counts whole numbers only where it declares the step the control gets (SupplementaryCalculators.jsx reads
// `field.step || 'any'`): the three counts and scores whose engines call numericInput with integer: true. The other
// number fields leave the step unset, and their engines read a decimal (a creatinine of 1.5, a BP of 140.5), so the
// Encounter's own `field.step !== 'any'` test cannot be used here — it would reject entries the score accepts.
const wholeNumbersOnly = field => (field.step || 'any') !== 'any';
export const calculatorEntryIssue = (field, value) => field.type === 'number' ? entryIssue(value, STRICTER[field.key] || [field.min, field.max, undefined, wholeNumbersOnly(field)]) : undefined;
// Applicability items whose answer, when contrary, leaves the source population.
const APPLICABILITY = { tiaConfirmed:true, afConfirmed:true, cryptogenicStrokeWithPfo:true, unrupturedSaccular:true, sahConfirmed:true, patentExtracranialICA:true, nearOcclusion:false };
// Items a result needs only when the other answers leave it open (mapReviewedEVT2026).
const CONDITIONAL = ['evtUnder80', 'evtMassEffect'];
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// What the shared Encounter age adds to an age-weighted score, so the shared line names the points it contributes
// as the worksheet's own items do. The bands repeat the scoring functions, which no shared value can reach from
// here; tests/calculator-points-2026-12-26.test.jsx holds each one to its own engine.
const AGE_POINTS = {
  abcd2: age => Number(age >= 60),
  chadsvasc: age => age >= 75 ? 2 : age >= 65 ? 1 : 0,
  chadsva: age => age >= 75 ? 2 : age >= 65 ? 1 : 0,
  'has-bled': age => Number(age > 65),
  rope: age => age < 30 ? 5 : age < 40 ? 4 : age < 50 ? 3 : age < 60 ? 2 : age < 70 ? 1 : 0,
  phases: age => Number(age >= 70),
  'stop-bang': age => Number(age > 50)
};
export function sharedAgePoints(state, definition) {
  const age = numericInput(state?.note?.age, { min:18, max:120, integer:true });
  return age === null || !AGE_POINTS[definition.id] ? '' : `+${plural(AGE_POINTS[definition.id](age), 'point')}`;
}

function blockedReason(state, definition, data) {
  const n = state.note || {};
  const contrary = (definition.fields || []).find(field => Object.hasOwn(APPLICABILITY, field.key) && data[field.key] !== APPLICABILITY[field.key]);
  if (contrary) return `Not scored: ${contrary.label} — ${data[contrary.key] ? 'Yes' : 'No'}.`;
  if (definition.shared?.includes('age') && numericInput(n.age, { min:18, max:120, integer:true }) === null) return 'Not scored: Encounter age must be a whole number from 18 to 120.';
  if (definition.id === 'mtici' && !(state.context === 'acute' && n.diagnosisCategory === 'ischemic')) return 'Acute ischemic Encounter only.';
  if (definition.id === 'modified-fisher' && !(n.diagnosisCategory === 'sah' && state.details?.sahCause === 'Aneurysmal')) return 'Aneurysmal SAH only: set diagnosis and SAH cause in Encounter.';
  if (definition.id === 'pascal' && numericInput(n.age, { min:18, max:120, integer:true }) > 60) return 'Not scored: source population is aged 18–60.';
  if (definition.id === 'wfns' && reviewedGcs(state.gcs || {}) === 15 && data.motorDeficit === true) return 'GCS 15 with motor deficit has no WFNS category in the original table; grade clinically.';
  if (definition.id === 'nascet' && Number(data.minimumDiameterMm) > Number(data.distalDiameterMm)) return 'Not scored: residual lumen exceeds the distal diameter.';
  // Name what the score could not use: in-range entries in the wrong order, or a shared Encounter value outside its range.
  if (definition.id === 'abcd2' && Number(data.initialSystolic) <= Number(data.initialDiastolic)) return 'Not scored: the first systolic BP must exceed the diastolic.';
  if (definition.id === 'stop-bang' && numericInput(n.weight, { min:Number.MIN_VALUE, max:350 }) === null) return 'Not scored: Encounter weight must be above 0 and at most 350 kg.';
  if (definition.id === 'stop-bang' && numericInput(n.heightCm, { min:50, max:250 }) === null) return 'Not scored: Encounter height must be 50 to 250 cm.';
  return 'Not scored: check the entered values.';
}

// Progress for the live result. Pending states name what is outstanding; they
// never show a partial sum as if it were the final score. An Encounter value the
// worksheet asks for itself (inWorksheet) counts as one of its items.
export function calculatorProgress(state, definition, inWorksheet = []) {
  const data = state.supplementary?.[definition.id] || {};
  const value = supplementaryResult(state, definition.id);
  // Conditional items count only once every other entry is usable: if there is still no result then, it waits for them.
  const asked = (definition.fields || []).filter(({ key }, _, fields) => !CONDITIONAL.includes(key) || fields.every(field => CONDITIONAL.includes(field.key) || itemAnswered(field, data[field.key]) && !calculatorEntryIssue(field, data[field.key])));
  const items = [...asked.map(field => itemAnswered(field, data[field.key])),
    ...(definition.regions || []).map(region => typeof data.regions?.[region.key] === 'boolean')];
  const absent = (definition.shared || []).filter(key => !sharedDocumented(state, key));
  items.push(...inWorksheet.map(key => !absent.includes(key)));
  const unanswered = items.filter(answered => !answered).length;
  const missing = absent.filter(key => !inWorksheet.includes(key)).map(key => SHARED_LABELS[key] || key);
  const prerequisite = definition.id === 'pascal' && !supplementaryResult(state, 'rope') ? 'RoPE worksheet incomplete' : '';
  // An out-of-range entry counts as answered, so it is named rather than left behind the unanswered count.
  const outOfRange = (definition.fields || []).filter(field => calculatorEntryIssue(field, data[field.key])).map(field => field.label);
  if (value) return { complete:true, value, unanswered:0, total:items.length, status:'' };
  const pending = [outOfRange.length ? `${outOfRange.join('; ')} out of range` : '', unanswered ? `${plural(unanswered, 'item')} unanswered` : '', missing.length ? `Encounter ${missing.join(', ')} missing` : '', prerequisite].filter(Boolean);
  return { complete:false, value:null, unanswered, total:items.length, missing, status:pending.length ? pending.join(' · ') : blockedReason(state, definition, data), blocked:!pending.length };
}
