// Encounter guidance and state, 2026-12-25: the order in which the Next cue names missing entries (task-flow audit 10
// and 23), the ways out of the DAPT, dose and LKW dead ends (05, 12, 21), the clinic note (08), keeping the Encounter
// (06, 07), the gate's button (16) and a tap on the open tab (17). Synthetic encounters only. The orders are written out
// from the clinical review of each pathway; note text, times and targets come from the stated rules, not from the code.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import Encounter, { bulkNoPatch } from '../src/Encounter.jsx';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { safetyChecklistSignals } from '../src/encounter-clinical-review.js';
import { TIA_RISK_FIELDS } from '../src/encounter-details.js';
import { encounterHoldCue, encounterOverview } from '../src/encounter-overview.js';
import { hasEntries, KEEP_KEY, SAVED_KEY, TAB_KEY, CLAIM_KEY, KEEP_TTL_MS } from '../src/encounter-persistence.js';
import { DOCUMENT_FORMATS } from '../src/documentation-output.js';
import { buildSummary, newEncounter, setEncounterContext, updateEncounter } from '../src/workspace-state.js';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const NOW = new Date('2026-12-25T12:00:00').getTime();
const make = (patch = {}) => {
  const base = newEncounter();
  return { ...base, ...patch, note: { ...base.note, ...patch.note }, actions: { ...base.actions, ...patch.actions }, decisions: { ...base.decisions, ...patch.decisions }, details: { ...patch.details } };
};
const render = state => renderToStaticMarkup(<Encounter state={state} update={() => {}} now={NOW} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />);
const text = html => html.replace(/<[^>]+>/g, '');
const cue = state => encounterOverview(state, NOW).next?.label;
// Every contraindication item answered: the bulk "No" for the items no entered value bears on, and for each item that
// one does, the answer the entry implies ("Yes" where the value would contradict a "No").
const answered = state => {
  const signals = safetyChecklistSignals(state.note, NOW, state.details);
  return { ...bulkNoPatch({}, signals), ...Object.fromEntries(Object.keys(signals).map(id => [id, Boolean(signals[id].conflict)])) };
};

// What a clinician enters when a cue names it: [part of the state, fields].
const ENTRY = {
  'Working diagnosis': dx => ({ note: { diagnosisCategory: dx } }),
  'LKW date and time': () => ({ note: { lkwDate: '2026-12-25', lkwTime: '10:15' } }),
  'Discovery time': () => ({ note: { discoveryDate: '2026-12-25', discoveryTime: '11:00' } }),
  'NIHSS examination': () => ({ nihss: Object.fromEntries(NIHSS_ITEMS.map(item => [item.id, item.options[0]])) }),
  'Disabling deficit': () => ({ note: { disablingDeficit: true } }),
  GCS: () => ({ gcs: { eye: '4', verbal: '4', motor: '6' } }),
  'CT hemorrhage review': dx => ({ note: { ctHemorrhageStatus: ['ich', 'sah'].includes(dx) ? 'present' : 'absent' } }),
  'Anticoagulant exposure': () => ({ note: { lastDOACType: 'none' } }),
  'Blood pressure': () => ({ note: { presentingBP: '172/94' } }),
  Glucose: () => ({ note: { glucose: '131' } }),
  'ICH volume': () => ({ volume: { a: '4', b: '3', thicknessMm: '5', numSlices: '8' } }),
  'ICH location': () => ({ details: { ichLocation: 'Lobar' } }),
  'IVH and infratentorial origin': () => ({ ich: { ivh: false, infratentorial: false } }),
  Age: () => ({ note: { age: '71' } }),
  Weight: () => ({ note: { weight: '82' } }),
  'Baseline mRS': () => ({ note: { premorbidMRS: '0' } }),
  // Reviewed, with "No" for every item that no entered value bears on (the form's own bulk answer) and an individual
  // answer for each item an entered value relates to, which the bulk answer leaves open: "Yes" where the value would
  // contradict a "No". The screen and this cue both wait for every item (Encounter.jsx, encounter-overview.js).
  'Safety review': (dx, state) => ({ note: { ivtContraindicationsReviewed: true, tnkContraindicationChecklist: answered(state) } }),
  'IVT clinician decision': () => ({ decisions: { ivt: 'Recommended' } }),
  'Vessel imaging': () => ({ note: { vesselOcclusion: ['M1'] } }),
  ASPECTS: () => ({ aspects: '8' }),
  'pc-ASPECTS': () => ({ pcAspects: '8' }),
  'EVT clinician decision': () => ({ decisions: { evt: 'Recommended' } }),
  'ABCD²': () => ({ dapt: { abcd2: '4' } }),
  'TIA risk features': () => ({ details: Object.fromEntries(TIA_RISK_FIELDS.map(([key]) => [key, 'no'])) }),
  Disposition: () => ({ actions: { disposition: 'Transfer' } }),
  'Recurrent events': () => ({ details: { recurrentEvents: 'no' } }),
  'Current mRS': () => ({ details: { followupMrs: '1' } }),
  'Antithrombotic plan': () => ({ details: { antithromboticPlanType: 'Single antiplatelet' } })
};
const enter = (state, patch) => ({ ...state, ...patch, ...Object.fromEntries(['note', 'decisions', 'details', 'actions'].map(key => [key, { ...state[key], ...patch[key] }])) });
// Follows the cue from `state`, entering what it names, to the end or until it names `stop`.
function follow(dx, state, stop) {
  const steps = [];
  for (let label = cue(state); label && label !== stop && steps.length < 30; label = cue(state)) { steps.push(label); state = enter(state, ENTRY[label](dx, state)); }
  return { steps, state };
}

const ORDER = {
  // IVT first (window, deficit, hemorrhage, anticoagulant, BP, glucose, dose weight, contraindications), then EVT.
  ischemic: ['Working diagnosis', 'LKW date and time', 'NIHSS examination', 'Disabling deficit', 'CT hemorrhage review', 'Anticoagulant exposure', 'Blood pressure', 'Glucose', 'Age', 'Weight', 'Baseline mRS', 'Safety review', 'IVT clinician decision', 'Vessel imaging', 'ASPECTS', 'EVT clinician decision', 'Disposition'],
  // Severity, reversal and BP lowering are due first; then what the ICH score and the surgical triggers need.
  ich: ['Working diagnosis', 'LKW date and time', 'GCS', 'Anticoagulant exposure', 'Blood pressure', 'CT hemorrhage review', 'ICH volume', 'ICH location', 'IVH and infratentorial origin', 'Glucose', 'Age', 'Weight', 'Baseline mRS', 'NIHSS examination', 'Disposition'],
  sah: ['Working diagnosis', 'LKW date and time', 'GCS', 'Anticoagulant exposure', 'Blood pressure', 'CT hemorrhage review', 'Glucose', 'Age', 'Weight', 'Baseline mRS', 'NIHSS examination', 'Disposition'],
  // Dual antiplatelet therapy waits for ABCD², and the disposition for the five risk features of the TIA review.
  tia: ['Working diagnosis', 'LKW date and time', 'NIHSS examination', 'CT hemorrhage review', 'Anticoagulant exposure', 'Blood pressure', 'Glucose', 'Age', 'Weight', 'Baseline mRS', 'ABCD²', 'TIA risk features', 'Disposition'],
  mimic: ['Working diagnosis', 'LKW date and time', 'NIHSS examination', 'CT hemorrhage review', 'Blood pressure', 'Glucose', 'Age', 'Weight', 'Baseline mRS', 'Disposition']
};
const CLINIC = ['Working diagnosis', 'Age', 'Recurrent events', 'Current mRS', 'Blood pressure', 'Antithrombotic plan'];

describe('the Next cue names what the decision waits for, in order (10, 23)', () => {
  it.each(Object.keys(ORDER))('acute %s', dx => {
    const { steps, state } = follow(dx, newEncounter());
    expect(steps).toEqual(ORDER[dx]);
    expect(encounterOverview(state, NOW)).toMatchObject({ missing: [], hold: null });
  });
  it.each(['ischemic', 'tia', 'ich', 'sah', 'cvt'])('clinic follow-up, %s: events, function, BP and the antithrombotic plan, no acute entry', dx => {
    expect(follow(dx, { ...newEncounter(), context: 'follow-up' }).steps).toEqual(CLINIC);
  });
  it('asks a mimic seen in clinic for no antithrombotic plan, which that form does not offer', () => {
    expect(follow('mimic', { ...newEncounter(), context: 'follow-up' }).steps).toEqual(CLINIC.slice(0, -1));
  });
  // Every fact the Encounter's own IVT and EVT screens ask for is named, so neither still asks when the cues end.
  const asked = state => text(render(state)).match(/Document (?:age|a complete NIHSS|valid current BP|a valid known-onset|vessel imaging)|Complete (?:onset, examination|the IVT contraindication)|Confirm (?:that reviewed imaging|ischemic diagnosis)|Adult EVT assessment incomplete|document assessed (?:pc-)?ASPECTS/i)?.[0];
  it.each([['M1', 'ASPECTS'], ['ICA', 'ASPECTS'], ['M2', 'ASPECTS'], ['Basilar', 'pc-ASPECTS'], ['M3 / distal', null], ['None', null]])('occlusion %s: %s before the EVT decision', (vessel, score) => {
    const started = make({ note: { diagnosisCategory: 'ischemic', vesselOcclusion: [vessel], m2Segment: vessel === 'M2' ? 'dominant-proximal' : '' }, nihssSource: 'reported', reportedNihss: '14' });
    expect(asked(started)).toBe('Document age');
    const { steps, state } = follow('ischemic', started);
    expect(steps.filter(label => /ASPECTS/.test(label))).toEqual(score ? [score] : []);
    expect(steps.indexOf('EVT clinician decision')).toBe(steps.indexOf(score || 'IVT clinician decision') + 1);
    expect(asked(state)).toBeUndefined();
    if (score) expect(asked({ ...state, aspects: '', pcAspects: '' })).toMatch(new RegExp(`^document assessed ${score}$`, 'i'));
  });
  it('asks for the discovery time right after an unknown LKW', () => {
    expect(follow('ischemic', make({ note: { diagnosisCategory: 'ischemic', lkwUnknown: true } })).steps.slice(0, 2)).toEqual(['Discovery time', 'NIHSS examination']);
  });

  it('keeps naming missing entries while IVT is held, and names the hold once nothing is missing', () => {
    // Right after "Ischemic" the dose is held for the unassessed anticoagulant; a DOAC then holds it to the end.
    const started = make({ note: { diagnosisCategory: 'ischemic' } });
    expect(encounterOverview(started, NOW)).toMatchObject({ hold: { cause: 'anticoagulant' }, next: { label: 'LKW date and time' } });
    const onDoac = enter(started, { note: { lastDOACType: 'apixaban' } });
    expect(encounterOverview(onDoac, NOW)).toMatchObject({ hold: { cause: 'review' }, next: { label: 'LKW date and time' } });
    const { steps, state } = follow('ischemic', onDoac);
    expect(steps.slice(0, 16)).toEqual(ORDER.ischemic.filter(label => !['Working diagnosis', 'Anticoagulant exposure'].includes(label)).concat('Safety review'));
    expect(encounterOverview(state, NOW)).toMatchObject({ missing: [], next: { label: 'Safety review', target: 'safety-title' } });
  });
  // An uncertain CT, and after a completed safety review a BP outside the IVT limits, hold the dose, not the guide.
  it.each([
    [{ ctHemorrhageStatus: 'uncertain' }, { label: 'CT hemorrhage review', target: 'input-ct-review' }],
    [{ presentingBP: '185/80' }, { label: 'BP not below 185/110', target: 'input-sbp' }], [{ presentingBP: '170/110' }, { label: 'BP not below 185/110', target: 'input-sbp' }]
  ])('names %j just before the IVT decision, and again once nothing is missing', (note, named) => {
    const { steps, state } = follow('ischemic', make({ note: { diagnosisCategory: 'ischemic', ...note } }), named.label);
    expect([steps[0], steps.at(-1)]).toEqual(['LKW date and time', 'Safety review']);
    expect(encounterOverview(state, NOW).next).toEqual(named);
    // The case bar's link to the held dose opens the same field.
    expect(encounterHoldCue(state, NOW)).toEqual(named);
    const decided = enter(state, { decisions: { ivt: 'Specialist review' } });
    expect(cue(decided)).toBe('Vessel imaging');
    expect(encounterOverview(enter(decided, { note: { vesselOcclusion: ['None'] }, decisions: { evt: 'Not recommended' }, actions: { disposition: 'Admission' } }), NOW)).toMatchObject({ missing: [], next: named });
  });
  // A glucose outside the IVT limits is a contraindication item too (low/high glucose), which the bulk "No" leaves for an
  // individual answer. Until it is answered the review is not complete, so the cue names the review, as the IVT screen
  // does, and the case bar keeps naming the entry to correct; answering it records the concern, which holds in its place.
  it.each([[{ glucose: '45' }, 'lowGlucose'], [{ glucose: '401' }, 'highGlucose']])('names the open review for %j, and the case bar the entry', (note, id) => {
    const named = { label: 'Glucose outside 50–400 mg/dL', target: 'input-glucose' }, review = { label: 'Safety review', target: 'safety-title' };
    // Answered, the item is a recorded concern, which holds in place of the entry.
    const { state } = follow('ischemic', make({ note: { diagnosisCategory: 'ischemic', ...note } }));
    expect(state.note.tnkContraindicationChecklist[id]).toBe(true);
    expect(encounterOverview(state, NOW)).toMatchObject({ missing: [], next: review, hold: { cause: 'review' } });
    // With the form's bulk "No" alone that item is still open, so the review is not complete.
    const bulk = enter(state, { note: { tnkContraindicationChecklist: bulkNoPatch({}, safetyChecklistSignals(state.note, NOW, state.details)) } });
    expect(bulk.note.tnkContraindicationChecklist[id]).toBeUndefined();
    expect(encounterOverview(bulk, NOW)).toMatchObject({ missing: [review], next: review });
    expect(text(render(bulk))).toContain('Complete the IVT contraindication review');
    // The case bar's link to the held dose still opens the entry to correct.
    expect(encounterHoldCue(bulk, NOW)).toEqual(named);
  });
  it('puts a correction first: hemorrhage on CT, or a "No" that an entered value contradicts', () => {
    const started = make({ note: { diagnosisCategory: 'ischemic' } });
    expect(cue(enter(started, { note: { ctHemorrhageStatus: 'present' } }))).toBe('CT hemorrhage recorded');
    expect(cue(enter(started, { note: { glucose: '450', tnkContraindicationChecklist: { highGlucose: false } } }))).toBe('Contradicted safety answer');
  });
  it('counts a GCS component that cannot be tested as recorded', () => {
    const state = make({ note: { diagnosisCategory: 'ich', lkwDate: '2026-12-25', lkwTime: '10:15' }, gcs: { eye: '1', verbal: 'UN' } });
    expect(encounterOverview(state, NOW).next).toEqual({ label: 'GCS', target: 'input-gcs-motor' });
    expect(cue(enter(state, { gcs: { ...state.gcs, motor: '4' } }))).toBe('Anticoagulant exposure');
  });
  it('waits for no fact behind a decision already recorded; only the safety review stays due before a recommended IVT', () => {
    const facts = ['Disabling deficit', 'Safety review', 'Vessel imaging', 'ASPECTS', 'pc-ASPECTS'];
    const waiting = (vesselOcclusion, decisions) => encounterOverview(make({ note: { diagnosisCategory: 'ischemic', vesselOcclusion }, decisions }), NOW).missing.map(entry => entry.label).filter(label => facts.includes(label));
    expect(waiting([])).toEqual(['Disabling deficit', 'Safety review', 'Vessel imaging']);
    expect(waiting(['Basilar'])).toEqual(['Disabling deficit', 'Safety review', 'pc-ASPECTS']);
    for (const vessel of ['M1', 'Basilar']) expect(waiting([vessel], { ivt: 'Not recommended', evt: 'Not recommended' })).toEqual([]);
    expect(waiting([], { ivt: 'Not recommended', evt: 'Not recommended' })).toEqual([]);
    expect(waiting(['M1'], { ivt: 'Recommended', evt: 'Recommended' })).toEqual(['Safety review']);
  });
  it('leads to the missing half of a timestamp', () => {
    const target = note => encounterOverview(make({ note: { diagnosisCategory: 'ischemic', ...note } }), NOW).next.target;
    expect(target({ lkwDate: '2026-12-25' })).toBe('input-lkwTime');
    expect(target({ lkwTime: '10:15' })).toBe('input-lkw-date');
    expect(target({ lkwUnknown: true, discoveryDate: '2026-12-25' })).toBe('input-discoveryTime');
  });

  it('names only fields the Encounter shows, each with one element', () => {
    const states = Object.keys(ORDER).flatMap(dx => [make({ note: { diagnosisCategory: dx } }), make({ note: { diagnosisCategory: dx, lkwDate: '2026-12-25', presentingBP: '170/' } }), make({ note: { diagnosisCategory: dx, lkwUnknown: true, discoveryDate: '2026-12-25', vesselOcclusion: ['M1'] }, nihssSource: 'reported' }), make({ note: { diagnosisCategory: dx, vesselOcclusion: ['Basilar'] } }), { ...make({ note: { diagnosisCategory: dx } }), context: 'follow-up' }]);
    for (const state of states) {
      const html = render(state), ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
      expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
      for (const { label, target } of encounterOverview(state, NOW).missing) expect(ids, `${state.context} ${state.note.diagnosisCategory}: ${label}`).toContain(target);
    }
  });
});

describe('dead ends name the way out (05, 12, 21)', () => {
  const clock = note => text(render(make({ note }))).match(/(?:LKW|Discovery)(?: timestamp not documented|: add the (?:date|time) to start the clock\.)/)?.[0];
  it('LKW: names the half that is missing, for LKW and for discovery', () => {
    expect(clock({})).toBe('LKW timestamp not documented');
    expect(clock({ lkwTime: '05:33' })).toBe('LKW: add the date to start the clock.');
    expect(clock({ lkwDate: '2026-12-25' })).toBe('LKW: add the time to start the clock.');
    expect(clock({ lkwUnknown: true, lkwTime: '05:33' })).toBe('Discovery timestamp not documented');
    expect(clock({ lkwUnknown: true, discoveryTime: '07:10' })).toBe('Discovery: add the date to start the clock.');
  });
  it('dose: links to the weight while a drug is selected without a usable one', () => {
    const dose = patch => text(render(make({ note: { diagnosisCategory: 'ischemic', ...patch }, drug: 'TNK' }))).match(/(?:Enter|Correct) the weight to see the dose\./)?.[0];
    expect(dose({})).toBe('Enter the weight to see the dose.');
    expect(dose({ weight: '800' })).toBe('Correct the weight to see the dose.');
    expect(dose({ weight: '82' })).toBeUndefined();
    expect(render(make({ note: { diagnosisCategory: 'ischemic' } }))).not.toContain('to see the dose.');
    expect(render(make({ note: { diagnosisCategory: 'ischemic' }, drug: 'TNK' }))).toContain('<a href="#input-weight">Enter the weight</a>');
  });
  it('DAPT: "no reperfusion treatment" also needs both decisions, and says so until they are recorded', () => {
    const hint = 'A regimen shows only when the <a href="#input-ivt-decision">IVT and EVT clinician decisions</a> are recorded as Not recommended.';
    const screen = patch => render(make({ note: { diagnosisCategory: 'ischemic' }, dapt: { reperfusionExcluded: true }, ...patch }));
    expect(screen()).toContain(hint);
    // It stands directly under the regimen result, where the answers already given are asked for again.
    const answered = screen({ dapt: { reperfusionExcluded: true, noncardioembolicConfirmed: true, antiplateletContraindicationsReviewed: true, atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false, ichRisk: 'reviewed', anticoagulationReview: 'none' }, nihssSource: 'reported', reportedNihss: '2', note: { diagnosisCategory: 'ischemic', age: '66', lkwDate: '2026-12-25', lkwTime: '06:00', ctHemorrhageStatus: 'absent', lastDOACType: 'none' } });
    expect(answered).toContain(`before selecting a modeled DAPT regimen.</p><div role="status"><p class="workspace-help">${hint}`);
    expect(screen({ decisions: { ivt: 'Not recommended' } })).toContain(hint);
    expect(screen({ decisions: { ivt: 'Not recommended', evt: 'Not recommended' } })).not.toContain(hint);
    expect(screen({ dapt: {} })).not.toContain(hint);
    // A TIA has neither decision, and a recorded treatment is reconciled instead.
    expect(screen({ note: { diagnosisCategory: 'tia' } })).not.toContain(hint);
    expect(screen({ actions: { punctureTime: '2026-12-25T11:00' } })).not.toContain(hint);
  });
});

describe('a clinic note without acute gaps (08)', () => {
  const clinic = (patch = {}) => make({ context: 'follow-up', documentFormat: 'follow-up', ...patch, note: { diagnosisCategory: 'tia', age: '68', sex: 'M', premorbidMRS: '0', symptoms: 'Transient right hand weakness 3 weeks ago; none since', medications: 'Clopidogrel 75, atorvastatin 80', presentingBP: '134/78', ...patch.note } });
  const note = state => buildSummary(state, NOW).replace(/local to the documenting device \([^)]*\)/, 'local');
  it('prints what was entered and no acute "not documented" statement', () => {
    expect(note(clinic({ details: { followupMrs: '0' } }))).toBe([
      'Follow-up note', '',
      'Clinical context:',
      '68 year old male with [PMH not documented] seen in follow-up for Transient right hand weakness 3 weeks ago; none since. Pre-mRS: 0. Working diagnosis: TIA. BP (mmHg): 134/78. Medications: Clopidogrel 75, atorvastatin 80. Times: local.', '',
      'Follow-up: events, function & screening:',
      'Current follow-up mRS: 0 — No symptoms'
    ].join('\n'));
  });
  it.each([
    [{ note: { lkwTime: '08:00' } }, 'Last known well (date/time): 08:00; date not documented (incomplete date/time; correct before interpretation).'],
    [{ note: { lkwUnknown: true } }, 'Last known well: UNKNOWN. Discovery: not documented; discovery does not establish onset.'],
    [{ note: { discoveryDate: '2026-12-04', discoveryTime: '07:00' } }, 'Last known well (date/time): not documented; symptom discovery: 2026-12-04 07:00.'],
    [{ nihss: { consciousness: 'Alert (0)' } }, 'NIHSS score: incomplete: 1/15 items; partial sum 0; no completed score.'],
    [{ nihssSource: 'reported', reportedNihss: '2' }, 'NIHSS score: 2/42 (reported total).'],
    [{ note: { nihssDetails: 'Mild pronator drift' } }, 'NIHSS score: incomplete: 0/15 items scored; no completed score — Mild pronator drift.'],
    [{ note: { ctTime: '09:30' } }, 'Head CT (09:30; date not documented (incomplete date/time; correct before interpretation)): not documented; CT hemorrhage review: not documented.'],
    [{ note: { ctHemorrhageStatus: 'absent' } }, 'Head CT (time not documented): not documented; CT hemorrhage review: absent.'],
    [{ note: { ctaResults: 'No stenosis' } }, 'CTA Head/Neck (time not documented): No stenosis.'],
    [{ note: { ctaDate: '2026-12-04', ctaTime: '10:00' } }, 'CTA Head/Neck (2026-12-04 10:00): not documented.'],
    [{ note: { ctpResults: 'No deficit' } }, 'CTP: No deficit.'],
    [{ actions: { disposition: 'Follow-up' } }, 'Disposition: Follow-up.']
  ])('keeps an acute statement once anything is entered for it: %j', (patch, statement) => {
    expect(note(clinic())).not.toContain(statement.slice(0, statement.search(/[:(]/)));
    expect(note(clinic(patch))).toContain(` ${statement}`);
  });
  it('omits only an empty disposition from the other follow-up formats, and leaves the Epic note headings', () => {
    for (const [documentFormat] of DOCUMENT_FORMATS) for (const consultationType of ['phone', 'video']) {
      const text = note(clinic({ documentFormat, consultationType }));
      expect(text).not.toContain('Disposition');
      if (consultationType === 'video' && documentFormat !== 'handoff') for (const heading of ['Objective:', 'Imaging findings:', 'Assessment and Plan:', 'Recommendations:']) expect(text).toContain(`\n${heading}\n`);
    }
  });
  it('an acute note still states every gap, word for word', () => {
    expect(note(make({ note: { diagnosisCategory: 'tia', age: '68', sex: 'M' } }))).toBe('68 year old male with [PMH not documented] who presents with [symptoms not documented]. Last known well (date/time): not documented. NIHSS score: incomplete: 0/15 items scored; no completed score. Working diagnosis: TIA. Head CT (time not documented): not documented; CT hemorrhage review: not documented. CTA Head/Neck (time not documented): not documented. CTP: not documented. BP (mmHg): not documented; Glucose (mg/dL): not documented. ABCD²: not documented. TIA disposition review: Disposition assessment incomplete. Unchecked criteria do not establish low risk; no outpatient clearance is generated. High-risk features reviewed: 0/5 explicitly reviewed; not yet reviewed: TIA presentation with DWI lesion; Crescendo or recurrent episodes; Persistent deficit at reassessment; Presumed symptomatic extracranial or intracranial stenosis >50%; Suspected cardioembolic source. TIA workup / follow-up gaps: MRI / DWI: completion or a clinician-reviewed alternative remains to be documented. Head / neck vascular imaging: completion or a clinician-reviewed alternative remains to be documented. ECG / rhythm workup: completion or a clinician-reviewed alternative remains to be documented. Same-day workup: confirmation not documented. Rapid follow-up (ideally ≤48 h): confirmation not documented. Disposition: not documented. Times: local.');
  });
  it('one choice of context sets the default format; a format picked for another purpose stays', () => {
    const format = (documentFormat, context) => setEncounterContext({ ...newEncounter(), documentFormat }, context);
    expect(format('consultation', 'follow-up')).toMatchObject({ context: 'follow-up', documentFormat: 'follow-up' });
    expect(format('follow-up', 'acute')).toMatchObject({ context: 'acute', documentFormat: 'consultation' });
    for (const [other] of DOCUMENT_FORMATS.filter(([id]) => !['consultation', 'follow-up'].includes(id))) for (const context of ['acute', 'follow-up']) expect(format(other, context)).toMatchObject({ context, documentFormat: other });
  });
});

describe('what counts as an entry (06, 07)', () => {
  const change = (...patches) => patches.reduce((state, patch) => updateEncounter(state, prev => ({ ...prev, ...patch, note: { ...prev.note, ...patch.note } })), newEncounter());
  it('nothing entered, a set-up choice, or an entry deleted again is a blank Encounter', () => {
    expect(hasEntries(newEncounter())).toBe(false);
    expect(hasEntries(change({ consultationType: 'video', context: 'follow-up', documentFormat: 'handoff', weightUnit: 'lb', nihssSource: 'reported' }))).toBe(false);
    expect(hasEntries(change({ note: { age: '71', weight: '82' }, weightEntry: '82' }, { note: { age: '', weight: '' }, weightEntry: '' }))).toBe(false);
  });
  it.each([
    ['free text', { note: { symptoms: 'aphasia' } }], ['a "No"', { note: { tnkContraindicationChecklist: { priorICH: false } } }], ['an unknown LKW', { note: { lkwUnknown: true } }],
    ['a detail', { details: { swallowScreen: 'Passed' } }], ['a worksheet', { supplementary: { nascet: { residual: '2' } } }], ['a time', { timeline: { arrival: '2026-12-25T09:00' } }], ['a decision', { decisions: { ivt: 'Recommended', evt: '' } }]
  ])('%s is an entry', (_, patch) => { expect(hasEntries(change(patch))).toBe(true); });
});

// ── The app in Chromium ──
const root = fileURLToPath(new URL('../', import.meta.url)), ORIGIN = 'http://stroke.test/';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
let browser, files, css, context, page;
beforeAll(async () => {
  const outdir = path.join(root, '.encounter-guidance-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = withShippedFonts([read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n'));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function newPage(hash = '#/encounter') {
  const tab = await context.newPage(); tab.setDefaultTimeout(15000);
  await tab.goto(`${ORIGIN}${hash}`); await tab.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
  await fontsApplied(tab);
  return tab;
}
// init: a script run before the app; now: a fixed clock.
async function open(hash, { viewport = { width: 390, height: 844 }, init, now } = {}) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport });
  if (now) await context.clock.setFixedTime(now);
  await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }));
  // Every scroll the page makes, so a position that never moved can say whether anything tried to move it.
  await context.addInitScript(() => { window.__scrolls = []; const real = window.scrollTo.bind(window); window.scrollTo = (...args) => { window.__scrolls.push(args.join(',')); return real(...args); }; });
  if (init) await context.addInitScript(init);
  await context.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: read(relative) });
    return files.has(relative) ? route.fulfill({ contentType: 'text/javascript', body: files.get(relative) }) : route.fulfill({ status: 404, body: '' });
  });
  page = await newPage(hash);
}
const poll = check => expect.poll(check, { timeout: 10000, interval: 50 });
const field = label => page.getByLabel(label, { exact: true }).first();
const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className);
const reload = async (tab = page) => { await tab.reload(); await tab.locator('#input-age').waitFor(); };
const notSaved = (tab = page) => tab.getByText('Not saved: a reload clears these entries.').count();
const restored = async (tab = page) => (await tab.locator('[data-restored-encounter]').count()) ? tab.locator('[data-restored-encounter]').innerText() : '';
const saved = (tab = page) => tab.evaluate(key => JSON.parse(sessionStorage.getItem(key)), SAVED_KEY);
const backdate = ms => page.evaluate(([key, ms]) => { const copy = JSON.parse(sessionStorage.getItem(key)); copy.savedAt = Date.now() - ms; sessionStorage.setItem(key, JSON.stringify(copy)); return copy.savedAt; }, [SAVED_KEY, ms]);
const newPatient = async () => { page.once('dialog', dialog => dialog.accept()); await page.getByRole('button', { name: 'New encounter', exact: true }).click(); await poll(() => page.inputValue('#input-age')).toBe(''); };

const KEEP = `localStorage.setItem('${KEEP_KEY}', '1')`;
// A copy put in front of the page the way the app leaves one, whose window name and unspent claim say it is this
// window's to adopt (encounter-persistence.js, TAB-01); without them it is another window's and is discarded.
const SEEDED_TAB = 'guidance-window';
const seeded = copy => `${KEEP}; localStorage.setItem('${CLAIM_KEY}.${SEEDED_TAB}', JSON.stringify({ claim: 'guidance-claim', at: Date.now() })); sessionStorage.setItem('${TAB_KEY}', '${SEEDED_TAB}'); sessionStorage.setItem('${SAVED_KEY}', ${JSON.stringify(copy)})`;

describe('keeping the Encounter (06, 07)', { timeout: 60000 }, () => {
  it('says that entries are not saved, and one tap keeps them through a reload', async () => {
    await open();
    expect(await notSaved()).toBe(0);
    await page.fill('#input-age', '71');
    expect(await notSaved()).toBe(1);
    expect(await page.evaluate(key => localStorage.getItem(key), KEEP_KEY)).toBeNull();
    const keep = page.getByRole('button', { name: 'Keep for 12 h', exact: true }), box = await keep.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    // The line takes no more room than its button.
    const top = () => page.locator('.encounter-next-entry').evaluate(node => node.getBoundingClientRect().top + scrollY), shown = await top();
    await keep.press('Enter');
    await poll(() => notSaved()).toBe(0);
    expect(shown - await top()).toBeLessThanOrEqual(45);
    // The pressed button is gone: focus goes to the heading above it, and the same choice shows in More.
    expect(await focused()).toBe('encounter-title');
    expect(await page.getByText('Kept for 12 h.', { exact: true }).evaluate(node => Boolean(node.closest('[role="status"]')))).toBe(true);
    expect(await page.locator('.utility-check input').isChecked()).toBe(true);
    await reload();
    expect(await page.inputValue('#input-age')).toBe('71');
    expect(await restored()).toMatch(/^Encounter restored from entries kept in this browser as of \d{1,2}:\d{2} [AP]M, not necessarily in this window\. Check this is the patient in front of you; use New encounter for a different patient\.$/);
    // Turned off again in More: the copy goes at once and the line is back.
    await page.locator('.workspace-utilities > summary').click(); await page.locator('.utility-check input').uncheck();
    expect([await notSaved(), await restored(), await saved()]).toEqual([1, '', null]);
  });
  it('neither saves nor announces a blank Encounter: at the start, after New encounter, or after the only entry is deleted', async () => {
    await open('#/encounter', { init: KEEP });
    await reload(); await reload();
    expect([await restored(), await saved()]).toEqual(['', null]);
    await page.locator('input[name="consultation"][value="video"]').check({ force: true }); await reload();
    expect(await restored()).toBe('');
    await page.fill('#input-age', '71'); await poll(() => saved()).not.toBeNull();
    await newPatient(); await reload();
    expect([await restored(), await saved()]).toEqual(['', null]);
    await page.fill('#input-age', '71'); await page.fill('#input-age', ''); await reload();
    expect([await restored(), await saved()]).toEqual(['', null]);
  });
  it('counts the 12 h from the last change: a reload or a copied note extends nothing, an edit starts them again', async () => {
    await open('#/encounter', { init: KEEP });
    await page.fill('#input-age', '71'); await poll(() => saved()).not.toBeNull();
    const at = await backdate(11 * 3600000);
    await reload(); await reload();
    expect((await saved()).savedAt).toBe(at);
    // 2026-12-27 (sweep-02): the banner names the date as well as the time, so a copy kept overnight cannot be
    // read as this morning's.
    // The banner reads the same clock the case bar does: the date only when the save is not today, so the
    // expectation follows that rule rather than always asking for a date (which held only before midnight).
    const clock = await page.evaluate(at => {
      const saved = new Date(at), today = saved.toDateString() === new Date().toDateString();
      const time = saved.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return today ? time : `${saved.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
    }, at);
    expect(await restored()).toContain(`as of ${clock}, not necessarily in this window.`);
    await page.locator('.case-bar__copy').click(); await poll(() => page.locator('.case-bar__copy').innerText()).toBe('Copied ✓');
    expect((await saved()).savedAt).toBe(at);
    await page.fill('#input-weight', '82');
    await poll(async () => (await saved()).savedAt > at + 10 * 3600000).toBe(true);
    expect((await saved()).state.note).toMatchObject({ age: '71', weight: '82' });
    // The banner keeps naming what was restored, not the edit.
    expect(await restored()).toContain(`as of ${clock}, not necessarily in this window.`);
    await reload();
    expect([await page.inputValue('#input-age'), await page.inputValue('#input-weight')]).toEqual(['71', '82']);
    await backdate(KEEP_TTL_MS); await reload();
    expect([await page.inputValue('#input-age'), await restored(), await saved()]).toEqual(['', '', null]);
  });
  it('turning it on late counts from that moment, and each tab keeps its own Encounter under one choice', async () => {
    await open(); const other = await newPage();
    await page.fill('#input-age', '71'); await other.fill('#input-age', '48');
    const before = Date.now();
    await page.getByRole('button', { name: 'Keep for 12 h', exact: true }).click();
    await poll(() => notSaved(other)).toBe(0);
    expect((await saved()).savedAt).toBeGreaterThanOrEqual(before);
    expect([(await saved()).state.note.age, (await saved(other)).state.note.age]).toEqual(['71', '48']);
    await reload(other); expect(await other.inputValue('#input-age')).toBe('48');
    // Turned off in one tab: the other no longer reads as kept, and its copy is gone too.
    await page.locator('.workspace-utilities > summary').click(); await page.locator('.utility-check input').uncheck();
    await poll(() => notSaved(other)).toBe(1);
    expect(await saved(other)).toBeNull();
  });
  it.each(['sessionStorage', 'localStorage'])('never reads as kept when the browser cannot write to %s', async store => {
    await open('#/encounter', { init: `const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (this === ${store}) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, key, value); };` });
    await page.fill('#input-age', '71');
    await page.getByRole('button', { name: 'Keep for 12 h', exact: true }).click();
    await page.waitForTimeout(100);
    expect([await notSaved(), await page.locator('.utility-check input').isChecked(), await saved()]).toEqual([1, false, null]);
  });
});

describe('the gate states what its button changes, and waits for a deliberate press (16)', { timeout: 60000 }, () => {
  const gate = () => page.locator('.workspace-inline-action button').first();
  const setUp = async (dx, visit) => { await open(); if (dx) await page.selectOption('#input-diagnosis', dx); await field('Context').selectOption(visit); };
  it.each([
    ['', 'acute', 'ich-volume', 'Set ICH', 'ich', 'acute'],
    ['', 'follow-up', 'tnk', 'Set acute ischemic stroke', 'ischemic', 'acute'],
    ['ischemic', 'acute', 'ich-volume', 'Change diagnosis to ICH', 'ich', 'acute'],
    ['ischemic', 'follow-up', 'ich-score', 'Change diagnosis to ICH', 'ich', 'follow-up'],
    ['ich', 'acute', 'aspects', 'Change diagnosis to acute ischemic stroke', 'ischemic', 'acute'],
    ['ischemic', 'follow-up', 'tnk', 'Change context to acute consultation', 'ischemic', 'acute'],
    ['tia', 'follow-up', 'dapt', 'Change context to acute consultation', 'tia', 'acute']
  ])('"%s" in %s, tool %s: %s', async (dx, visit, tool, label, nextDx, nextVisit) => {
    await setUp(dx, visit);
    await page.evaluate(tool => { location.hash = `#/encounter/${tool}`; }, tool);
    expect(await gate().innerText()).toBe(label);
    const set = async () => [await page.inputValue('#input-diagnosis'), await field('Context').inputValue()];
    // The notice has the focus, so the second Enter of a search result changes nothing; its button is the next stop.
    await poll(() => page.evaluate(() => document.activeElement.hasAttribute('data-tool-gate'))).toBe(true);
    await page.keyboard.press('Enter'); expect(await set()).toEqual([dx, visit]);
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); expect(await set()).toEqual([nextDx, nextVisit]);
    // The tool asked for is revealed, and the note format goes with the context.
    await poll(() => page.evaluate(tool => Boolean(document.activeElement.closest(`#calc-${tool}`)), tool)).toBe(true);
    expect(await field('Documentation format').inputValue()).toBe(nextVisit === 'acute' ? 'consultation' : 'follow-up');
  });
});

describe('a tap on the open tab returns to the top (17)', { timeout: 60000 }, () => {
  // The page must be long enough to scroll before the scroll itself can be measured.
  const down = async () => {
    await poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(300);
    await poll(() => page.evaluate(() => { window.scrollTo(0, 900); return scrollY; })).toBeGreaterThan(300);
    return page.evaluate(() => scrollY);
  };
  // By the mouse alone: the driver's own click may first scroll the page to a pinned element.
  const press = async (selector, key) => {
    const box = await page.locator(selector).boundingBox();
    if (key) await page.keyboard.down(key);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (key) await page.keyboard.up(key);
  };
  const tab = surface => `.workspace-secondary a[href^="#/${surface}"]`;
  it.each([[390, 844], [1280, 800]])('Encounter, Trials, Evidence and Calculators at %i px, at once, with focus on the link', async (width, height) => {
    await open('#/encounter', { viewport: { width, height } });
    for (const surface of ['encounter', 'trials', 'evidence', 'tools']) {
      if (surface !== 'encounter') await press(tab(surface));
      await down(); await press(tab(surface));
      // There is no motion to wait for, but a slow machine may still be painting the surface.
      await poll(() => page.evaluate(() => scrollY), surface).toBe(0);
      expect(await page.evaluate(() => { const link = document.activeElement, box = link.getBoundingClientRect(); return link.getAttribute('aria-current') === 'page' && box.top >= 0 && box.bottom <= innerHeight; }), surface).toBe(true);
    }
    // Another tab still opens where it was left. A loaded machine can take seconds to render
    // the surface again, and the position is restored only once it is there, so wait longer here.
    const left = await down(); await press(tab('encounter')); await press(tab('tools'));
    // Both taps have to have landed before the position means anything: a tap that misses leaves the page where it
    // was, which reads as a restore that never happened.
    await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000, interval: 50 }).toBe('#/tools');
    // Calculators unmounts when it is left, so coming back re-mounts it through Suspense. Until its own content is
    // on the page there is nothing to scroll, and on a loaded machine the chunk can take seconds to arrive: wait for
    // the surface, then for the position. Without this the assertion below reads a page that has not been built yet.
    await page.locator('.calc-split, .calc-card').first().waitFor({ state: 'visible', timeout: 30000 });
    // On the rare runner failure this has shown, say what the page looked like: the position alone cannot tell a
    // restore that never ran from one that ran against a page with nothing to scroll.
    const seen = async () => page.evaluate(() => ({ y: scrollY, page: document.documentElement.scrollHeight, view: innerHeight, hash: location.hash, surface: !!document.querySelector('.calc-split, .calc-card'), scrolls: (window.__scrolls || []).slice(-6), tried: (window.__scrolls || []).length }));
    try {
      await expect.poll(() => page.evaluate(() => scrollY), { timeout: 25000, interval: 50 }).toBe(left);
    } catch (error) {
      throw new Error(`restoring ${left} on ${width}x${height}: ${JSON.stringify(await seen())}`, { cause: error });
    }
  });
  it('two taps in one task open the second tab and keep its place, rather than reading as a tap on the open one', async () => {
    await open('#/encounter', { viewport: { width: 1280, height: 800 } });
    await press(tab('tools'));
    // Calculators arrives through Suspense, so wait for it before measuring: a page that is not there yet cannot
    // be scrolled, and this setup is not what the test is about.
    await page.locator('.calc-split, .calc-card').first().waitFor({ state: 'visible', timeout: 30000 });
    const left = await down();
    expect(left).toBeGreaterThan(300);
    // Both taps in a single task, so no render happens between them: this is what a loaded machine produces, and
    // what made the second tap scroll to the top of a surface it was opening (the rendered route still held the
    // surface the first tap left). The page is answered from the address bar now, so the second tap is a move.
    await page.evaluate(() => {
      document.querySelector('.workspace-secondary a[href^="#/encounter"]').click();
      document.querySelector('.workspace-secondary a[href^="#/tools"]').click();
    });
    await expect.poll(() => page.evaluate(() => location.hash), { timeout: 10000, interval: 50 }).toBe('#/tools');
    await page.locator('.calc-split, .calc-card').first().waitFor({ state: 'visible', timeout: 30000 });
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 25000, interval: 50 }).toBe(left);
  });

  it('the brand and the case bar\'s diagnosis do the same, also from a tool link and with a field focused', async () => {
    // Safari does not focus a link that is clicked: the field scrolled away must not keep the focus there either.
    await open('#/encounter/gcs', { init: `addEventListener('mousedown', event => event.preventDefault())` });
    await page.selectOption('#input-diagnosis', 'ich');
    for (const selector of ['.workspace-brand', '.case-bar__dx']) {
      await page.locator('#input-disposition').focus(); await down(); await press(selector);
      expect([await page.evaluate(() => scrollY), await page.evaluate(selector => document.activeElement === document.querySelector(selector), selector), await page.evaluate(() => location.hash)]).toEqual([0, true, '#/encounter']);
    }
  });
  it('leaves a click that opens another tab or window, and the Protocols tab, as they were', async () => {
    await open();
    context.on('page', popup => popup.close().catch(() => {}));
    const at = await down();
    for (const key of ['Control', 'Shift', 'Meta']) { await press(tab('encounter'), key); await page.bringToFront(); expect(await page.evaluate(() => scrollY), key).toBe(at); }
    await press(tab('protocols')); await page.locator('#tabpanel-protocols').waitFor();
    const reading = await down(); await press(tab('protocols')); await page.waitForTimeout(150);
    expect(await page.evaluate(() => scrollY)).toBe(reading);
  });
});

describe('the way out works by tap (05, 08, 10, 12, 23)', { timeout: 60000 }, () => {
  // The field is focused and starts between the pinned bars and the docked tabs.
  const landed = async id => {
    expect(await focused()).toBe(id);
    expect(await page.evaluate(() => { const top = document.activeElement.getBoundingClientRect().top; return top >= document.querySelector('.case-bar').getBoundingClientRect().bottom && top + 44 <= document.querySelector('.workspace-secondary').getBoundingClientRect().top; }), id).toBe(true);
  };
  it('the dose links to the weight, and the DAPT screen to the decisions', async () => {
    await open();
    await page.selectOption('#input-diagnosis', 'ischemic');
    await field('Selected IV thrombolytic').selectOption('TNK');
    await page.getByRole('link', { name: 'Enter the weight' }).click(); await landed('input-weight');
    await page.locator('#calc-dapt > summary').click(); await field('No reperfusion treatment after review').selectOption('true');
    await page.getByRole('link', { name: 'IVT and EVT clinician decisions' }).click(); await landed('input-ivt-decision');
  });
  it.each([
    ['GCS', 'ich', 'acute', 'input-gcs-eye'], ['ICH volume', 'ich', 'acute', 'calc-ich-volume'], ['Vessel imaging', 'ischemic', 'acute', 'input-vessels'],
    ['ABCD²', 'tia', 'acute', 'input-abcd2'], ['TIA risk features', 'tia', 'acute', 'encounter-detail-tiaDwiPositive'], ['Current mRS', 'tia', 'follow-up', 'encounter-detail-followupMrs']
  ])('the cue for %s opens its group and lands on the field', async (label, dx, visit, id) => {
    const { state } = follow(dx, { ...newEncounter(), context: visit, revision: 1 }, label);
    const copy = JSON.stringify({ version: JSON.parse(read('package.json')).version, savedAt: NOW - 60000, tab: SEEDED_TAB, claim: 'guidance-claim', state });
    await open('#/encounter', { init: seeded(copy), now: NOW });
    await page.locator('.encounter-next-entry button', { hasText: `Next: ${label}` }).click();
    await landed(id);
  });
  it('choosing Follow-up turns the copy button to the follow-up note, and back', async () => {
    await open();
    await page.selectOption('#input-diagnosis', 'tia');
    const copy = page.locator('.handoff-actions .workspace-primary');
    expect(await copy.innerText()).toBe('Copy Pulsara summary');
    await field('Context').selectOption('follow-up'); expect(await copy.innerText()).toBe('Copy Follow-up note');
    await field('Context').selectOption('acute'); expect(await copy.innerText()).toBe('Copy Pulsara summary');
    await field('Documentation format').selectOption('discharge'); await field('Context').selectOption('follow-up');
    expect(await copy.innerText()).toBe('Copy Discharge summary');
  });
});
