// IVT safety-review answers that values already entered in the Encounter settle.
//
// Only items an entered value decides are returned, each with the value that
// decides it, so the clinician can apply them in one tap and still see where
// every answer came from. Nothing here answers an item from a blank field:
// "unknown is not a negative finding". Thresholds match safetyChecklistSignals
// (encounter-clinical-review.js) and the checklist labels.

import { numericInput, hoursSince, uncoveredAnticoagulant, ANTICOAGULANT_ITEMS } from '../encounter-clinical-review.js';

const DOACS = ['apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'];
const ASSESSED_DRUGS = ['none', ...DOACS, 'warfarin', 'heparin', 'lmwh'];

export function safetyAnswersFromEntries(note = {}, now = new Date()) {
  const answers = {};
  const set = (id, value, source) => { answers[id] = { value, source }; };

  if (note.ctHemorrhageStatus === 'absent') set('currentICH', false, 'CT hemorrhage review: absent');
  if (note.ctHemorrhageStatus === 'present') set('currentICH', true, 'CT hemorrhage review: present');

  // High BP is left to the clinician: the item asks about BP that does not respond to treatment.
  const [sbp, dbp] = String(note.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
  if (sbp !== null && dbp !== null && sbp < 185 && dbp < 110) set('severeUncontrolledHTN', false, `BP ${sbp}/${dbp}`);

  const platelets = numericInput(note.plateletCount, { min: 0 });
  const plateletsK = platelets === null ? null : platelets >= 2000 ? platelets / 1000 : platelets;
  // 1,000–1,999 is ambiguous between units, so the item is left for the clinician.
  if (plateletsK !== null && !(platelets >= 1000 && platelets < 2000)) set('lowPlatelets', plateletsK < 100, `platelets ${Number(plateletsK.toPrecision(6))} K/µL`);

  const glucose = numericInput(note.glucose, { min: 1 });
  if (glucose !== null) {
    set('lowGlucose', glucose < 50, `glucose ${glucose} mg/dL`);
    set('highGlucose', glucose > 400, `glucose ${glucose} mg/dL`);
  }

  const ptt = numericInput(note.ptt, { min: 1 }), inr = numericInput(note.inr, { min: 0.1 }), pt = numericInput(note.pt, { min: 1 });
  if (ptt !== null) set('elevatedAPTT', ptt > 40, `aPTT ${ptt} s`);

  const drug = note.lastDOACType;
  if (ASSESSED_DRUGS.includes(drug)) {
    const exposure = drug === 'none' ? 'anticoagulant exposure: none documented' : `anticoagulant exposure: ${drug}`;
    // Warfarin item: settled as No when warfarin is not the exposure, or when warfarin labs are all within limits.
    if (drug !== 'warfarin') set('warfarinElevatedINR', false, exposure);
    else if (inr !== null && pt !== null && ptt !== null) {
      const high = inr > 1.7 || pt > 15 || ptt > 40;
      set('warfarinElevatedINR', high, `warfarin with INR ${inr}, PT ${pt} s, aPTT ${ptt} s`);
    }
    if (!DOACS.includes(drug)) set('recentDOAC', false, exposure);
    else {
      const since = hoursSince(note.lastDOACDose, now);
      if (since !== null && since >= 0) set('recentDOAC', since < 48, `${drug} last dose ${Math.floor(since)} h ago`);
      else set('recentDOAC', true, `${drug} with no valid last-dose time`);
    }
    if (drug === 'none' || DOACS.includes(drug) || drug === 'warfarin') set('recentHeparin', false, exposure);
    else if (drug === 'lmwh' && note.anticoagulantDoseIntent === 'prophylactic') set('recentHeparin', false, 'LMWH at prophylactic dose');
    else if (drug === 'lmwh' && note.anticoagulantDoseIntent === 'therapeutic') {
      const since = hoursSince(note.lastDOACDose, now);
      if (since !== null && since >= 0) set('recentHeparin', since < 24, `therapeutic LMWH ${Math.floor(since)} h ago`);
    }
  }
  // The exposure entry holds one agent. An anticoagulant that the medication record names beside it leaves these to the clinician.
  if (uncoveredAnticoagulant(note)) for (const id of ANTICOAGULANT_ITEMS) if (answers[id]?.value === false) delete answers[id];
  return answers;
}

// The answers still open in the checklist that entered values settle.
export function pendingEntryAnswers(note = {}, now = new Date()) {
  const checklist = note.tnkContraindicationChecklist || {};
  return Object.fromEntries(Object.entries(safetyAnswersFromEntries(note, now)).filter(([id]) => typeof checklist[id] !== 'boolean'));
}
