import { weightInKg } from '../calculator-inputs.js';

// The kilogram value every surface records, whichever unit the clinician selected.
//
// The pound field offers two decimals (0.01 lb is 4.5 mg), so the kilograms it converts to are recorded to
// three — more precision than the entry carries, and well inside the one-milligram precision the dose
// arithmetic needs. weightInKg's own toFixed(6) does not remove the tail the conversion leaves: the 176.37 lb
// the app itself displays for 80 kg converted back to 80.0000862969 kg, which already has six significant
// decimals, so a worksheet reading the shared weight printed "80.000086 kg" while the field showed 176.37 and
// the note showed 80. A kilogram entry is not rounded: it is what the clinician wrote.
export const weightEntryKg = (value, unit) => {
  const kilograms = weightInKg(value, unit);
  if (unit !== 'lb' || kilograms === '') return kilograms;
  const number = Number(kilograms);
  return Number.isFinite(number) ? String(Number(number.toFixed(3))) : '';
};
