// Number entries, weight units and the small shared scores behind the Calculators worksheets.
import { reviewedNumber } from './reviewed-number.js';

export function numericInput(value, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = reviewedNumber(value);
  return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

const LB_KG = 0.45359237;
export function weightInKg(value, unit) {
  if (value === '') return '';
  const number = Number(value);
  // Unit conversion precision is one milligram. Avoid floating-point tails in
  // the field, copied note and numeric-identifier scan.
  return Number.isFinite(number) ? String(unit === 'lb' ? Number((number * LB_KG).toFixed(6)) : number) : '';
}
export function displayWeight(value, unit) {
  if (value === '' || unit !== 'lb') return value;
  return Number.isFinite(Number(value)) ? String(Number((Number(value) / LB_KG).toFixed(2))) : '';
}
// The dose arithmetic reads weights up to 350 kg. In pounds the field's maximum is the largest
// 0.01 lb entry within that (771.61 lb = 349.996 kg; 771.62 lb is 350.0009 kg, which no dose reads).
export const weightLimit = unit => unit === 'lb' ? Math.floor(350 / LB_KG * 100) / 100 : 350;
// undefined: nothing entered (or no range to check); false: the entry is in range; otherwise the message, which
// states `shown` (the weight's range in the selected unit).
export function entryIssue(value, range, shown = range) {
  if (!range || String(value ?? '').trim() === '') return undefined;
  const [min = -Infinity, max = Infinity, above, whole] = range, number = reviewedNumber(value);
  if (number !== null && (above ? number > min : number >= min) && number <= max && (!whole || Number.isInteger(number))) return false;
  const [low, high = Infinity, over, integer] = shown;
  // One shape per bound. An inclusive two-sided bound prints as `low–high`, the form the Trials
  // screener ("enter a whole number 0–42") and this tab's own field labels ("Reported NIHSS total
  // (0–42)") already use; an excluded lower bound cannot be written as a range, so it keeps its words.
  return `Out of range: enter ${integer ? 'a whole number ' : ''}${high < Infinity ? (over ? `above ${low}, up to ${high}` : `${low}–${high}`) : over ? `above ${low}` : `${integer ? 'of ' : ''}${low} or more`}.`;
}
export const GCS_RESPONSES = {
  eye: ['None', 'To pressure', 'To sound', 'Spontaneous'],
  verbal: ['None', 'Sounds', 'Words', 'Confused', 'Oriented'],
  motor: ['None', 'Extension', 'Abnormal flexion', 'Normal flexion', 'Localizing', 'Obeys commands']
};
// Do not total an untestable component or impute one.
export function reviewedGcs(items = {}) {
  const eye = numericInput(items.eye, { min: 1, max: 4, integer: true });
  const verbal = numericInput(items.verbal, { min: 1, max: 5, integer: true });
  const motor = numericInput(items.motor, { min: 1, max: 6, integer: true });
  return [eye, verbal, motor].some(v => v === null) ? null : eye + verbal + motor;
}

export function reviewedPhq2(screen = {}) {
  const first = numericInput(screen.phq2_q1, { min: 0, max: 3, integer: true });
  const second = numericInput(screen.phq2_q2, { min: 0, max: 3, integer: true });
  return first === null || second === null ? null : first + second;
}
export function reviewedStopBang(screen = {}) {
  const keys = ['sb_snoring', 'sb_tired', 'sb_observed', 'sb_pressure', 'sb_bmi', 'sb_age', 'sb_neck', 'sb_gender'];
  if (screen.stopBangAssessed !== true || keys.some(key => screen[key] !== undefined && typeof screen[key] !== 'boolean')) return null;
  return keys.filter(key => screen[key] === true).length;
}
