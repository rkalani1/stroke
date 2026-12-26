// Encounter review, 2026-12-26b (findings enc-1 to enc-4): what every surface says about a documented wake-up MRI screen
// whose patient is outside the trial population, about a platelet entry whose units cannot be read, about a glucose that
// needs treating, and about a safety review the IVT screen is still waiting for.
// Expected values come from the entered values and from the thresholds quoted here, not from the implementation.
// Synthetic data only.
// WAKE-UP (NCT01525290, doi:10.1056/NEJMoa1804355) enrolled age 18–80, NIHSS ≤25 and pre-stroke mRS 0–1, and treated
// DWI-FLAIR mismatch within 4.5 h of symptom recognition. AHA/ASA 2026 (ais-2026-100, COR 2a, LOE B-R) states none of
// those population limits. Hypoglycemia is treated below 60 mg/dL (ais-2026-81, COR 1); 50–400 mg/dL is the IVT band.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import CaseBar, { caseSummary } from '../src/components/CaseBar.jsx';
import EncounterOverview from '../src/components/EncounterOverview.jsx';
import { encounterOverview } from '../src/encounter-overview.js';
import { evaluateVideoTreatment, wakeUpPopulationGap, wakeUpPremorbidGap } from '../src/encounter-clinical-review.js';
import { formatWakeUpScreenForExport } from '../src/clinical/wake-up-documentation.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { activeNote, buildSummary, newEncounter } from '../src/workspace-state.js';

const DAY = '2026-12-26', NOW = new Date(`${DAY}T10:00:00`).getTime();
// The case bar component reads the device clock.
beforeAll(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); });
afterAll(() => { vi.useRealTimers(); });
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const page = (state, now = NOW) => plain(renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />));
const bar = state => plain(renderToStaticMarkup(<CaseBar state={state} documentLabel="note" />));
const overview = state => plain(renderToStaticMarkup(<EncounterOverview state={state} now={NOW} />));

// Acute ischemic stroke with a bedtime LKW 20 h ago (2026-12-25 14:00), symptoms recognized 2 h ago (08:00) and the whole
// MRI panel answered Yes: the WAKE-UP MRI and recognition-time criteria are documented. 80 kg, TNK, every safety item No.
const wakeUp = ({ age = '70', nihss = '12', mrs = '0', workflow = {}, ...patch } = {}) => make({ nihssSource: 'reported', reportedNihss: nihss, drug: 'TNK', ...patch,
  note: {
    diagnosisCategory: 'ischemic', age, sex: 'F', weight: '80', premorbidMRS: mrs,
    lkwDate: '2026-12-25', lkwTime: '14:00', discoveryDate: DAY, discoveryTime: '08:00',
    presentingBP: '150/85', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true,
    lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true,
    wakeUpStrokeWorkflow: { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true }, mriLesionExtentReviewed: true, dwiLesionUnderOneThirdMCA: true, ...workflow },
    ...patch.note
  } });
// The three surfaces that reported the screen as missing, plus the IVT row that always named the limit.
const screens = state => ({
  hold: caseSummary(state, NOW).dose?.title || '',
  imaging: (page(state).match(/Imaging-selected IVT: .*?(?= DAWN \/ DEFUSE-3)/)?.[0] || '').trim(),
  note: formatWakeUpScreenForExport(activeNote(state), new Date(NOW), 'evaluated at note generation, 2026-12-26 10:00').split('\n')[0],
  ivt: evaluateVideoTreatment({ note: activeNote(state), clock: { total: 20, label: 'LKW' }, now: new Date(NOW), encounter: true }).tnk.reason
});

describe('a documented WAKE-UP MRI screen outside the trial population reads the same on every surface (enc-1)', () => {
  const DOCUMENTED = 'MRI mismatch and recognition time are documented';
  const AGE = 'age 85 is above the WAKE-UP limit (80)', SEVERITY = 'NIHSS 26 is above the WAKE-UP limit (25)';
  it('names the age limit on the case bar, the imaging-selected line and the note, not a missing screen', () => {
    // Before this fix only the IVT row knew: the bar said "no imaging-selected screen met", the imaging-selected line
    // "Incomplete or outside modeled MRI/perfusion screen" and the note "incomplete or not met", so the note asserted
    // both that the MRI screen was missing and that it was met but for the age.
    const state = wakeUp({ age: '85' }), text = screens(state);
    for (const [surface, value] of Object.entries(text)) {
      expect(value, surface).toContain(AGE);
      expect(value, surface).toMatch(/AHA\/ASA 2026 \(COR 2a, LOE B-R\) sets no such limit/);
      expect(value, surface).not.toMatch(/no imaging-selected screen met|Incomplete or outside modeled|incomplete or not met/);
    }
    expect(text.hold).toContain('More than 4.5 h since LKW.');
    expect(text.hold).toContain('No dose shown unless the IVT decision is Recommended');
    expect(caseSummary(state, NOW).dose).toMatchObject({ value: 'Held', flag: 'caution', detail: 'past 4.5 h' });
    expect(text.imaging).toBe(`Imaging-selected IVT: ${DOCUMENTED}; ${AGE}. AHA/ASA 2026 (COR 2a, LOE B-R) sets no such limit: individualize with the stroke team.`);
    expect(text.note).toBe(`Wake-up / unknown-onset imaging screen — MRI (WAKE-UP): MRI and recognition-time criteria documented; ${AGE}; AHA/ASA 2026 (COR 2a, LOE B-R) sets no such limit; complete eligibility and drug-specific treatment decision require review; evaluated at note generation, 2026-12-26 10:00.`);
    // The documented MRI answers stay in the note, so the reader can see which criteria were met.
    expect(formatWakeUpScreenForExport(activeNote(state), new Date(NOW))).toContain('DWI-positive lesion: yes.');
    expect(bar(state)).toContain(AGE);
  });
  it('names the NIHSS limit the same way, and both limits together', () => {
    const severe = screens(wakeUp({ nihss: '26' }));
    for (const [surface, value] of Object.entries(severe)) {
      expect(value, surface).toContain(SEVERITY);
      expect(value, surface).not.toMatch(/no imaging-selected screen met|Incomplete or outside modeled|incomplete or not met/);
    }
    const both = screens(wakeUp({ age: '85', nihss: '26' }));
    for (const [surface, value] of Object.entries(both)) expect(value, surface).toContain(`${AGE}; ${SEVERITY}`);
  });
  it('carries the whole note: one wake-up line, no contradiction left in it', () => {
    const note = buildSummary(wakeUp({ age: '85', consultationType: 'video' }), NOW);
    expect(note).toContain(`MRI (WAKE-UP): MRI and recognition-time criteria documented; ${AGE};`);
    expect(note).not.toContain('incomplete or not met');
  });
  it('still reports a screen that is genuinely incomplete as incomplete, whatever the age', () => {
    // The lesion-extent answer is the criterion WAKE-UP itself needs: no population sentence can stand in for it.
    const incomplete = wakeUp({ age: '85', workflow: { dwiLesionUnderOneThirdMCA: undefined } });
    expect(wakeUpPopulationGap(activeNote(incomplete), new Date(NOW))).toBeNull();
    const text = screens(incomplete);
    expect(text.hold).toBe('More than 4.5 h since LKW and no imaging-selected screen met; no dose shown unless the IVT decision is Recommended');
    expect(text.imaging).toContain('Incomplete or outside modeled MRI/perfusion screen.');
    expect(text.note).toContain('MRI (WAKE-UP): incomplete or not met;');
    // Recognized more than 4.5 h ago is outside WAKE-UP on the time criterion, not on the population.
    const late = wakeUp({ age: '85', note: { discoveryTime: '05:00' } });
    expect(wakeUpPopulationGap(activeNote(late), new Date(NOW))).toBeNull();
    expect(screens(late).note).toContain('MRI (WAKE-UP): incomplete or not met;');
  });
  it('leaves a met screen and the pre-stroke mRS gap exactly as they were', () => {
    const met = screens(wakeUp());
    expect(caseSummary(wakeUp(), NOW).dose).toMatchObject({ label: 'TNK', value: '20 mg' });
    expect(met.imaging).toContain('Partial source screen met; confirm complete pathway, drug and EVT plan.');
    expect(met.note).toContain('MRI (WAKE-UP): partial source screen met;');
    const baseline = wakeUp({ mrs: '3' });
    expect(wakeUpPremorbidGap(activeNote(baseline), new Date(NOW))).toContain('pre-stroke mRS 3 is outside the WAKE-UP population (mRS 0–1)');
    const gap = screens(baseline);
    expect(gap.hold).toBe('More than 4.5 h since LKW and the WAKE-UP MRI screen also needs a pre-stroke mRS of 0–1; no dose shown unless the IVT decision is Recommended');
    expect(gap.imaging).toContain('WAKE-UP MRI, recognition-time, age and NIHSS criteria are documented, but pre-stroke mRS 3 is outside');
    expect(gap.note).toContain('MRI (WAKE-UP): MRI and recognition-time criteria documented; pre-stroke mRS 3 is outside the WAKE-UP population (0–1);');
    // An undocumented baseline still holds the dose on its own sentence.
    expect(screens(wakeUp({ mrs: '' })).hold).toContain('the WAKE-UP MRI screen also needs a pre-stroke mRS of 0–1');
  });
});

describe('a platelet entry of 1,000–1,999 prints with its units unconfirmed (enc-2)', () => {
  const MARKER = '[units unconfirmed: K/µL or per µL]';
  const ischemic = (plateletCount, patch = {}) => make({ nihssSource: 'reported', reportedNihss: '9', ...patch,
    note: { diagnosisCategory: 'ischemic', age: '68', weight: '80', lkwDate: DAY, lkwTime: '09:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, lastDOACType: 'none', tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: true, plateletCount, ...patch.note } });
  it('never asserts K/µL for the band the IVT screen refuses to read', () => {
    // Before this fix the same note read "Plt: 1500 K/µL" (marked thrombocytosis) and, two sentences later, "Platelet
    // count <100,000/µL (platelets 1500 [units unconfirmed...])" (profound thrombocytopenia).
    for (const entry of ['1000', '1500', '1999']) {
      const note = buildSummary(ischemic(entry), NOW);
      expect(note, entry).toContain(`Plt: ${entry} ${MARKER}`);
      expect(note, entry).not.toContain(`Plt: ${entry} K/µL`);
      expect(note, entry).not.toMatch(new RegExp(`${entry} K/µL`));
    }
    // The conflict sentence in the same note names the same entry the same way.
    const text = buildSummary(ischemic('1500'), NOW);
    expect(text).toContain(`Platelet count <100,000/µL (platelets 1500 ${MARKER})`);
    expect(text.match(/1500/g)).toHaveLength(2);
  });
  it('keeps the readable bands converted as the IVT screen reads them', () => {
    for (const [entry, printed] of [['2000', '2 K/µL'], ['150000', '150 K/µL'], ['85000', '85 K/µL'], ['999', '999 K/µL'], ['150', '150 K/µL'], ['99', '99 K/µL']])
      expect(buildSummary(ischemic(entry), NOW), entry).toContain(`Plt: ${printed}`);
    expect(buildSummary(ischemic('abc'), NOW)).toContain('Plt: [abc invalid; correct before interpretation]');
  });
  it('prints the same value in the video note and the team handoff', () => {
    expect(buildSummary(ischemic('1500', { consultationType: 'video' }), NOW)).toContain(`Plt 1500 ${MARKER}`);
    const handoff = buildSummary(ischemic('1500', { documentFormat: 'handoff' }), NOW);
    expect(handoff).toContain(`Platelets 1500 ${MARKER}`);
    expect(handoff).not.toContain('1500 K/µL');
  });
});

describe('every glucose below 60 mg/dL carries the treat-hypoglycemia instruction (enc-3)', () => {
  const TREAT = 'Glucose below 60 mg/dL: treat hypoglycemia', OUTSIDE = 'Glucose outside 50–400 mg/dL';
  const CLASS = `${TREAT} (AHA/ASA 2026, COR 1)`;
  const encounter = (glucose, patch = {}) => make({ ...patch, note: { diagnosisCategory: 'ischemic', age: '68', glucose, ...patch.note } });
  it('does not lose the instruction as the hypoglycemia gets worse', () => {
    // Before this fix the wider IVT band was tested first, so 45 and 20 mg/dL said only "Glucose outside 50–400 mg/dL".
    for (const glucose of ['20', '40', '45', '49']) {
      const flag = caseSummary(encounter(glucose), NOW).glucoseFlag;
      expect(flag, glucose).toBe(`${CLASS}. ${OUTSIDE}`);
    }
    for (const glucose of ['50', '55', '59']) expect(caseSummary(encounter(glucose), NOW).glucoseFlag, glucose).toBe(CLASS);
    for (const glucose of ['60', '118', '400', '']) expect(caseSummary(encounter(glucose), NOW).glucoseFlag, glucose).toBe('');
    expect(caseSummary(encounter('401'), NOW).glucoseFlag).toBe(OUTSIDE);
  });
  it('gives it in every working diagnosis, with the class only where the guideline gives one', () => {
    for (const patch of [{ note: { diagnosisCategory: 'ich' } }, { note: { diagnosisCategory: 'tia' } }, { note: { diagnosisCategory: 'sah' } }, { context: 'follow-up' }]) {
      const flag = caseSummary(encounter('45', patch), NOW).glucoseFlag;
      expect(flag, JSON.stringify(patch)).toBe(`${TREAT}. ${OUTSIDE}`);
      expect(flag, JSON.stringify(patch)).not.toContain('COR 1');
    }
  });
  it('shows it on the case bar and beside the entry, with the correction asked for once', () => {
    const low = encounter('45');
    expect(bar(low)).toContain(TREAT);
    expect(page(low)).toContain(`${CLASS}. ${OUTSIDE}: correct it and reassess the deficit before any IVT decision.`);
    expect(page(encounter('45', { note: { diagnosisCategory: 'ich' } }))).toContain(`${TREAT}. ${OUTSIDE}: correct it.`);
    expect(page(encounter('401'))).toContain(`${OUTSIDE}: correct it and reassess the deficit before any IVT decision.`);
    expect(page(encounter('55'))).toContain(`${CLASS}.`);
    expect(page(low)).toMatch(/hypoglyc/);
  });
});

describe('the at-a-glance cue waits for the contradiction review the IVT screen waits for (enc-4)', () => {
  // Every core entry of the ischemic order recorded except the safety review.
  const reviewed = (patch = {}) => make({ nihssSource: 'reported', reportedNihss: '9', aspects: '9', drug: 'TNK', ...patch,
    decisions: { ivt: 'Recommended', evt: 'Recommended', ...patch.decisions }, actions: { disposition: 'Admit to stroke unit', ...patch.actions },
    note: { diagnosisCategory: 'ischemic', age: '68', sex: 'F', weight: '80', premorbidMRS: '0', lkwDate: DAY, lkwTime: '09:00', presentingBP: '150/80', glucose: '110', ctHemorrhageStatus: 'absent', disablingDeficit: true, vesselOcclusion: ['M1'], lastDOACType: 'none', ivtContraindicationsReviewed: true, ...patch.note } });
  it('counts the safety review as missing while the checklist is unanswered', () => {
    // Before this fix the attestation checkbox alone read as a recorded safety review, so the line said "Core entries
    // recorded" beside a safety panel reporting every item unanswered and an IVT screen waiting for the review.
    const open = reviewed();
    expect(page(open)).toContain(`${SAFETY_ITEMS.length} items unanswered`);
    const { missing, next } = encounterOverview(open, NOW);
    expect(missing).toEqual([{ label: 'Safety review', target: 'safety-title' }]);
    expect(next).toEqual({ label: 'Safety review', target: 'safety-title' });
    expect(overview(open)).toContain('1 core entry missing');
    expect(overview(open)).toContain('Next: Safety review');
    // One unanswered item out of the whole list still counts.
    const one = reviewed({ note: { tnkContraindicationChecklist: { ...allNo, lowPlatelets: undefined } } });
    expect(page(one)).toContain('1 item unanswered');
    expect(encounterOverview(one, NOW).missing).toEqual([{ label: 'Safety review', target: 'safety-title' }]);
  });
  it('reads as recorded once the attestation and every item are there', () => {
    const complete = reviewed({ note: { tnkContraindicationChecklist: allNo } });
    expect(page(complete)).toContain('all items answered, no concern recorded');
    expect(encounterOverview(complete, NOW).missing).toEqual([]);
    expect(overview(complete)).toContain('Core entries recorded');
    // An answered checklist without the attestation is still a review to complete, as before.
    expect(encounterOverview(reviewed({ note: { tnkContraindicationChecklist: allNo, ivtContraindicationsReviewed: false } }), NOW).missing)
      .toEqual([{ label: 'Safety review', target: 'safety-title' }]);
  });
  it('keeps the two entries that stand in for the review: Not recommended and a recorded administration', () => {
    for (const patch of [{ decisions: { ivt: 'Not recommended' } }, { actions: { administered: true, administrationTime: `${DAY}T09:30` } }])
      expect(encounterOverview(reviewed({ ...patch, note: { ivtContraindicationsReviewed: false } }), NOW).missing, JSON.stringify(patch)).toEqual([]);
  });
});
