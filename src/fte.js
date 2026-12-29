import { reviewedNumber } from './reviewed-number.js';

// Example departmental effort weights, in % FTE per unit entered. Services are named by their weight, never by site:
// this public build stays institution-neutral (scripts/check-no-institutional-leak.mjs). `max` is a plausibility limit.
export const FTE_FIELDS = Object.freeze([
  { id: 'shifts', label: 'Stroke/telestroke shifts, 12-hour (0.5% each)', weight: 0.5, max: 366 },
  { id: 'clinic', label: 'Clinic half-day sessions per year (44 = 10%)', weight: 10 / 44, max: 440 },
  { id: 'inpatient3', label: 'Inpatient weeks at 3% each', weight: 3, max: 52 },
  { id: 'inpatient25', label: 'Inpatient weeks at 2.5% each', weight: 2.5, max: 52 },
  { id: 'inpatient4', label: 'Inpatient weeks at 4% each', weight: 4, max: 52 },
  { id: 'consult', label: 'Consult weeks, 5-day (1.5% each)', weight: 1.5, max: 52 },
  { id: 'protected', label: 'Protected or administrative time (%)', weight: 1, max: 100 },
  { id: 'research', label: 'Research (%)', weight: 1, max: 100 }
]);

const blank = value => String(value ?? '').trim() === '';
export const fteEntryError = ({ max }, value) => {
  if (blank(value)) return undefined;
  const number = reviewedNumber(value);
  return number !== null && number >= 0 && number <= max ? false : `Enter 0 to ${max}.`;
};
// null until something is entered, and while any entry is out of range: a total never leaves an entry out in silence.
export function fteTotal(entries) {
  const used = FTE_FIELDS.filter(field => !blank(entries[field.id]));
  if (!used.length || used.some(field => fteEntryError(field, entries[field.id]))) return null;
  return Number(used.reduce((sum, field) => sum + reviewedNumber(entries[field.id]) * field.weight, 0).toFixed(2));
}
