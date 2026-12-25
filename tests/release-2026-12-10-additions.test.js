// 7.14.0 additions (2026-12-10): calculators, Evidence content, Trials references and Encounter features.
// Each expected value below was checked against the named primary source; see docs/evidence-ledger-2026-12-10.md.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  calculateReviewedCHA2DS2VA, calculateReviewedCanadianTIA, CANADIAN_TIA_ITEMS, calculateReviewedRACE, calculateReviewedLAMS,
  calculateReviewedFASTED, classifyReviewedBostonV2, mapReviewedEVT2026, EVT_2026_RECOMMENDATIONS, checkReviewedDOACLabel
} from '../src/supplementary-calculators-extra.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorResultParts } from '../src/calculator-utilities.js';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { recommendationLabels } from '../src/reference-search.js';
import { getEncounterDetailGroups, formatEncounterDetails } from '../src/encounter-details.js';
import { neurocheckScheduleLine } from '../src/workspace-state.js';
import { formatDocumentation } from '../src/documentation-output.js';
import { screenerTrials } from '../src/evidence/screenerTrials.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const study = id => data.studies.find(record => record.id === id);

describe('CHA₂DS₂-VA (ESC 2024)', () => {
  const none = { afConfirmed: true, chf: false, hypertension: false, diabetes: false, strokeTia: false, vascular: false };
  it('drops the sex category and doubles age ≥75 and stroke', () => {
    expect(calculateReviewedCHA2DS2VA({ ...none, age: '64' })).toEqual({ score: 0, max: 8 });
    expect(calculateReviewedCHA2DS2VA({ ...none, age: '65' }).score).toBe(1);
    expect(calculateReviewedCHA2DS2VA({ ...none, age: '75' }).score).toBe(2);
    expect(calculateReviewedCHA2DS2VA({ afConfirmed: true, chf: true, hypertension: true, diabetes: true, strokeTia: true, vascular: true, age: '80' }).score).toBe(8);
    expect(calculateReviewedCHA2DS2VA({ ...none, afConfirmed: false, age: '70' })).toBeNull();
  });
});

describe('Canadian TIA Score (BMJ 2021, Tables 1 and 4)', () => {
  const all = value => Object.fromEntries(CANADIAN_TIA_ITEMS.map(([key]) => [key, value]));
  it('uses the published weights, range and bands', () => {
    expect(CANADIAN_TIA_ITEMS.map(([, , points]) => points)).toEqual([2, 2, 2, 3, 1, 1, -3, 3, 1, 2, 1, 2, 3]);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false) })).toMatchObject({ score: 0, max: 23, detail: expect.stringMatching(/^Low source band/) });
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(true), ctVertigo: false }).score).toBe(23);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false), ctVertigo: true }).score).toBe(-3);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false), ctAntiplatelet: true }).detail).toMatch(/^Low/);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false), ctAntiplatelet: true, ctGait: true }).detail).toMatch(/^Medium/);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false), ctGlucose: true, ctDiastolic: true, ctAntiplatelet: true }).detail).toMatch(/^High/);
    expect(calculateReviewedCanadianTIA({ tiaConfirmed: true, ...all(false), ctGlucose: undefined })).toBeNull();
  });
});

describe('prehospital LVO scales', () => {
  it('scores RACE 0–9 with the ≥5 source cut-point', () => {
    expect(calculateReviewedRACE({ raceFace: '2', raceArm: '2', raceLeg: '2', raceGaze: '1', raceCortical: '2' })).toMatchObject({ score: 9, max: 9 });
    expect(calculateReviewedRACE({ raceFace: '1', raceArm: '1', raceLeg: '1', raceGaze: '1', raceCortical: '1' }).detail).toMatch(/^At or above.*RACE ≥5/);
    expect(calculateReviewedRACE({ raceFace: '1', raceArm: '1', raceLeg: '1', raceGaze: '1', raceCortical: '0' }).detail).toMatch(/^Below/);
    expect(calculateReviewedRACE({ raceFace: '1', raceArm: '1', raceLeg: '1', raceGaze: '2', raceCortical: '0' })).toBeNull();
  });
  it('scores LAMS 0–5 with the ≥4 threshold (Nazliel 2008)', () => {
    expect(calculateReviewedLAMS({ lamsFace: '1', lamsArm: '2', lamsGrip: '2' })).toMatchObject({ score: 5, max: 5 });
    expect(calculateReviewedLAMS({ lamsFace: '0', lamsArm: '2', lamsGrip: '2' }).detail).toMatch(/^At or above.*LAMS ≥4/);
    expect(calculateReviewedLAMS({ lamsFace: '1', lamsArm: '1', lamsGrip: '1' }).detail).toMatch(/^Below/);
  });
  it('scores FAST-ED 0–9 with the ≥4 source cut-point', () => {
    expect(calculateReviewedFASTED({ fastedFace: '1', fastedArm: '2', fastedSpeech: '2', fastedEye: '2', fastedNeglect: '2' })).toMatchObject({ score: 9, max: 9 });
    expect(calculateReviewedFASTED({ fastedFace: '0', fastedArm: '2', fastedSpeech: '2', fastedEye: '0', fastedNeglect: '0' }).detail).toMatch(/^At or above/);
    expect(calculateReviewedFASTED({ fastedFace: '1', fastedArm: '1', fastedSpeech: '1', fastedEye: '0', fastedNeglect: '0' }).detail).toMatch(/^Below/);
  });
});

describe('Boston criteria v2.0', () => {
  const base = { age: '70', bostonPresentation: true, whiteMatterFeature: false, deepHemorrhage: false, otherCause: false };
  it('classifies probable, possible and not met', () => {
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '2' }).category).toBe('Probable CAA');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '1', whiteMatterFeature: true }).category).toBe('Probable CAA');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '1' }).category).toBe('Possible CAA');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '0', whiteMatterFeature: true }).category).toBe('Possible CAA');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '0' }).category).toBe('Criteria not met');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '5', deepHemorrhage: true }).category).toBe('Criteria not met');
    expect(classifyReviewedBostonV2({ ...base, age: '49', lobarLesions: '5' }).category).toBe('Not applicable');
    expect(classifyReviewedBostonV2({ ...base, lobarLesions: '1.5' })).toBeNull();
  });
});

describe('AHA 2026 EVT recommendation map', () => {
  const stored = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../src/guidelines/ais-2026.json', import.meta.url), 'utf8')).recommendations.map(rec => [rec.id, rec]));
  const AHA = { I: '1', IIa: '2a', IIb: '2b' };
  it('mirrors the stored class and level of ais-2026-114 to -123', () => {
    for (const rec of EVT_2026_RECOMMENDATIONS) {
      const source = stored[rec.id];
      expect(source, rec.id).toBeTruthy();
      expect(rec.cor, rec.id).toBe(AHA[source.classOfRec] || '3: No Benefit');
      expect(rec.loe, rec.id).toBe(source.levelOfEvidence);
    }
    expect(stored['ais-2026-116'].text).toMatch(/age under 80.*ASPECTS 3-5, and without significant mass effect/);
    expect(stored['ais-2026-122'].text).toMatch(/NIHSS 10 or greater, and PC-ASPECTS 6 or greater/);
  });
  const input = extra => ({ evtSite: 'proximal', evtTime: 'early', evtNihss: '10', evtMrs: '0-1', evtAspects: '8', evtUnder80: true, evtMassEffect: false, ...extra });
  it('matches on the stated criteria only', () => {
    expect(mapReviewedEVT2026(input()).matches).toEqual(['ais-2026-114']);
    expect(mapReviewedEVT2026(input({ evtTime: 'late' })).matches).toEqual(['ais-2026-115']);
    expect(mapReviewedEVT2026(input({ evtTime: 'late', evtAspects: '4' })).matches).toEqual(['ais-2026-116']);
    expect(mapReviewedEVT2026(input({ evtTime: 'late', evtAspects: '4', evtUnder80: false })).matches).toEqual([]);
    expect(mapReviewedEVT2026(input({ evtAspects: '4' })).matches).toEqual(['ais-2026-114']);
    expect(mapReviewedEVT2026(input({ evtAspects: '1' })).matches).toEqual(['ais-2026-117']);
    expect(mapReviewedEVT2026(input({ evtMrs: '2' })).matches).toEqual(['ais-2026-118']);
    expect(mapReviewedEVT2026(input({ evtMrs: '3-4' })).matches).toEqual(['ais-2026-119']);
    expect(mapReviewedEVT2026(input({ evtSite: 'dominantM2' })).matches).toEqual(['ais-2026-120']);
    expect(mapReviewedEVT2026(input({ evtSite: 'medium' })).category).toBe('COR 3: No Benefit');
    expect(mapReviewedEVT2026(input({ evtSite: 'basilar', evtTime: 'late', evtNihss: '12', evtAspects: '7' })).matches).toEqual(['ais-2026-122']);
    expect(mapReviewedEVT2026(input({ evtSite: 'basilar', evtNihss: '7', evtAspects: '7' })).matches).toEqual(['ais-2026-123']);
    expect(mapReviewedEVT2026(input({ evtSite: 'basilar', evtTime: 'beyond' })).category).toBe('No 2026 EVT recommendation matches');
    expect(mapReviewedEVT2026(input({ evtNihss: '5' })).detail).toMatch(/not a contraindication/);
  });
});

describe('DOAC label dose check (U.S. AF dose tables)', () => {
  const base = { afConfirmed: true, age: '70', weight: '80', crcl: '70', creatinine: '1.0', dialysis: false, labelInteraction: false };
  const check = extra => checkReviewedDOACLabel({ ...base, ...extra }).category;
  it('apixaban: 2.5 mg with ≥2 of age ≥80, weight ≤60 kg, creatinine ≥1.5 (Eliquis 2.1, 2.6)', () => {
    expect(check({ doac: 'apixaban' })).toBe('5 mg twice daily');
    expect(check({ doac: 'apixaban', age: '80' })).toBe('5 mg twice daily');
    expect(check({ doac: 'apixaban', age: '80', weight: '60' })).toBe('2.5 mg twice daily');
    expect(check({ doac: 'apixaban', creatinine: '1.5', weight: '59' })).toBe('2.5 mg twice daily');
    expect(check({ doac: 'apixaban', labelInteraction: true })).toBe('2.5 mg twice daily');
    expect(check({ doac: 'apixaban', age: '85', weight: '55', labelInteraction: true })).toBe('Avoid coadministration');
  });
  it('rivaroxaban: 20 mg above CrCl 50, 15 mg at or below (Xarelto Table 1)', () => {
    expect(check({ doac: 'rivaroxaban', crcl: '51' })).toBe('20 mg once daily with the evening meal');
    expect(check({ doac: 'rivaroxaban', crcl: '50' })).toBe('15 mg once daily with the evening meal');
  });
  it('dabigatran: 150 mg above CrCl 30, 75 mg at 15–30, none below 15 (Pradaxa)', () => {
    expect(check({ doac: 'dabigatran', crcl: '31' })).toBe('150 mg twice daily');
    expect(check({ doac: 'dabigatran', crcl: '30' })).toBe('75 mg twice daily');
    expect(check({ doac: 'dabigatran', crcl: '45', labelInteraction: true })).toBe('75 mg twice daily');
    expect(check({ doac: 'dabigatran', crcl: '25', labelInteraction: true })).toBe('Avoid coadministration');
    expect(check({ doac: 'dabigatran', crcl: '14' })).toBe('No label dosing recommendation');
  });
  it('edoxaban: 60 mg at CrCl >50–95, 30 mg at 15–50, not above 95 (Savaysa 1.1, 2.1)', () => {
    expect(check({ doac: 'edoxaban', crcl: '95' })).toBe('60 mg once daily');
    expect(check({ doac: 'edoxaban', crcl: '96' })).toBe('Do not use');
    expect(check({ doac: 'edoxaban', crcl: '50' })).toBe('30 mg once daily');
    expect(check({ doac: 'edoxaban', crcl: '10' })).toBe('Not recommended');
  });
  it('shows the label category with its criteria and carries a non-prescription scope', () => {
    const definition = calculatorDefinitions.find(item => item.id === 'doac-label');
    expect(definition.scope).toMatch(/not a prescription/);
    const state = { note: { age: '70', weight: '80' }, supplementary: { 'doac-label': { doac: 'edoxaban', afConfirmed: true, crcl: '96', creatinine: '0.8', dialysis: false, labelInteraction: false } } };
    expect(calculatorResultParts(state, definition)).toMatchObject({ figure: 'Do not use', detail: expect.stringMatching(/CrCl >95/) });
  });
});

describe('Evidence content added 2026-12-10', () => {
  it('adds the four topics with sources, and files every new study card under an existing topic', () => {
    for (const id of ['chronic-subdural-hematoma', 'hyperperfusion-syndrome', 'carotid-web', 'young-stroke-testing']) expect(topic(id), id).toBeTruthy();
    for (const id of ['choice-2', 'angel-tnk', 'pearl', 'prisms', 'escape-na1', 'convince', 'chance-3', 'sps3-antiplatelet', 'reduce', 'focus', 'affinity', 'effects', 'charm', 'basis', 'embolise', 'magic-mt', 'stem', 'single-af']) {
      expect(topic(study(id).relatedTopic), id).toBeTruthy();
    }
  });
  it('keeps abstract numbers in the new study cards', () => {
    expect(study('choice-2').result).toContain('57.5% (123/214) versus 42.5% (93/219)');
    expect(study('choice-2').result).toContain('12.1% versus 6.4%');
    // PMID 42096239: "Of 6 secondary outcomes, 4 showed no significant between-group differences"; PMID 7477192, part 1: "no significant difference" at 24 hours.
    expect(study('choice-2').limits).toContain('4 of 6 secondary outcomes showed no significant difference');
    expect(study('ninds-tpa').result).toContain('Part 1 showed no significant difference in 24-hour neurological improvement.');
    expect(study('embolise').result).toContain('4.1% versus 11.3% (RR 0.36, 95% CI 0.11–0.80)');
    expect(study('magic-mt').result).toContain('P=0.10');
    expect(study('stem').result).toContain('16% (19/120) versus 36% (47/129)');
    expect(study('sps3-antiplatelet').result).toContain('HR 1.52, 95% CI 1.14–2.04');
    expect(study('single-af').result).toContain('HR 0.31, 0.10–0.94');
    expect(study('basis').result).toContain('4.4% versus 13.5% (HR 0.32, 95% CI 0.16–0.63)');
  });
  it('grades ESO and ICAA/WSO items in their own systems and labels consensus statements as ungraded', () => {
    const recs = data.topics.flatMap(record => record.recommendations || []);
    const byId = id => recs.find(rec => rec.id === id);
    expect(byId('eso-ich-2025-pico1.1-r1')).toMatchObject({ cor: 'Strong', loe: 'Moderate' });
    // ESO prints GRADE strength as Weak (ESO/EANS ICH 2025 Table 2; ESO PFO 2024 Table 12), re-read 2026-12-10.
    expect(byId('eso-ich-2025-pico4.1.3-r1')).toMatchObject({ cor: 'Weak', loe: 'Low' });
    expect(byId('eso-pfo-2024-pico2-r3')).toMatchObject({ cor: 'Weak', loe: 'Low' });
    expect(recs.filter(rec => rec.id.startsWith('eso-')).every(rec => ['Strong', 'Weak', 'Statement'].includes(rec.cor))).toBe(true);
    expect(byId('eso-ich-2025-pico2-c1')).toMatchObject({ cor: 'Statement', loe: 'Expert consensus' });
    expect(recommendationLabels(byId('eso-ich-2025-pico2-c1'))).toMatchObject({ cor: 'Ungraded statement', loe: 'Expert consensus' });
    expect(byId('caa-icaa-wso-2025-16')).toMatchObject({ cor: 'Weak', loe: 'Ungraded' });
    expect(recommendationLabels(byId('caa-icaa-wso-2025-16'))).toMatchObject({ cor: 'Weak', loe: '' });
    expect(byId('secondary-prevention-2021-57')).toMatchObject({ cor: '3: Harm', loe: 'A' });
    expect(byId('secondary-prevention-2021-59')).toMatchObject({ cor: '3: No Benefit', loe: 'B-R' });
    expect(byId('sah-2023-61')).toMatchObject({ cor: '3: Harm', loe: 'B-R' });
    expect(byId('sah-2023-60')).toMatchObject({ cor: '3: No Benefit', loe: 'A' });
    expect(byId('eso-pfo-2024-pico2-r2')).toMatchObject({ cor: 'Strong', loe: 'Moderate' });
    // Archive grading notes are never presented as guideline text.
    expect(recs.some(rec => /Quality of evidence|Strength of recommendation|Source note/.test(rec.text))).toBe(false);
  });
  it('generates the "What changed" log from the CHANGELOG', () => {
    expect(data.changes[0]).toMatchObject({ version: expect.stringMatching(/^\d+\.\d+\.\d+$/), date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(data.changes.length).toBeLessThanOrEqual(8);
    for (const release of data.changes) expect(release.items.length).toBeLessThanOrEqual(6);
  });
});

describe('Trials registry references added 2026-12-10', () => {
  const added = ['ESTER-DOAC', 'EVEREST', 'Autologous mitochondria', 'ORION', 'ReMEDy2', 'BLOCK-SAH', 'HARNESS', 'REACT-AF', 'ROXI-INCLINE', 'STAR', 'CADASIL cohort'];
  it('adds them as reference-only, institution-clean profiles', () => {
    for (const acronym of added) {
      const t = screenerTrials.find(item => item.acronym === acronym);
      expect(t, acronym).toBeTruthy();
      expect(t.referenceOnly, acronym).toBe(true);
      expect(t.noContactInfo, acronym).toBe(true);
      expect(t.externalMetadata.localActivationStatus, acronym).toBe('not_assessed');
      expect(t.pathway, acronym).toMatch(/^Consult (Stroke|Rehab) Research Coordinator/);
    }
    expect(screenerTrials.find(item => item.acronym === 'ESTER-DOAC').status).toBe('soon');
    expect(screenerTrials.find(item => item.acronym === 'REACT-AF').sourceGaps.join(' ')).toMatch(/Excludes prior stroke or TIA/);
  });
});

describe('Encounter additions', () => {
  const discharge = diagnosisCategory => ({ context: 'acute', note: { diagnosisCategory }, details: { dischargeReview: 'Completed', stkStatin: 'Open', stkVte: 'Met' } });
  it('offers Joint Commission STK items at discharge by stroke type and flags open items in the note', () => {
    const keys = state => getEncounterDetailGroups(state, 'handoff').flatMap(group => group.fields.map(field => field.key)).filter(key => key.startsWith('stk'));
    expect(keys(discharge('ischemic'))).toEqual(['stkVte', 'stkAntithromboticDischarge', 'stkAfAnticoagulation', 'stkAntithromboticDay2', 'stkStatin', 'stkEducation', 'stkRehab']);
    expect(keys(discharge('ich'))).toEqual(['stkVte', 'stkEducation', 'stkRehab']);
    expect(keys({ ...discharge('ischemic'), details: {} })).toEqual([]);
    const lines = formatEncounterDetails(discharge('ischemic'), Date.now()).flatMap(group => group.lines);
    expect(lines).toContain('Quality measure: STK-6 Discharged on statin medication: Open — not yet met or documented [open quality-measure item]');
    expect(lines).toContain('Quality measure: STK-1 Venous thromboembolism (VTE) prophylaxis: Met');
  });
  it('adds asundexian as a plan with its label checks', () => {
    const state = { context: 'acute', note: { diagnosisCategory: 'ischemic' }, details: { antithromboticPlanType: 'Asundexian with antiplatelet therapy' } };
    const fields = getEncounterDetailGroups(state, 'safety').flatMap(group => group.fields);
    expect(fields.find(field => field.key === 'antithromboticPlanType').options.map(([value]) => value)).toContain('Asundexian with antiplatelet therapy');
    // The label limits use to noncardioembolic stroke; it states no separate AF restriction (re-read 2026-12-10).
    const label = fields.find(field => field.key === 'asundexianLabelReview').label;
    expect(label).toMatch(/with antiplatelet therapy after recent noncardioembolic stroke NIHSS ≤15 or high-risk TIA; withheld ≥24 h after thrombolysis; not Child-Pugh B\/C/);
    expect(label).not.toMatch(/not for AF/);
  });
  it('carries the post-thrombolysis neuro-check schedule into handoff, progress and transfer notes only', () => {
    const line = neurocheckScheduleLine('2026-12-10T08:00', Date.parse('2026-12-10T09:00'));
    expect(line).toBe('Post-thrombolysis neuro-check schedule (from recorded administration 2026-12-10 08:00): every 15 min to 2026-12-10 10:00, every 30 min to 2026-12-10 16:00, hourly to 2026-12-11 08:00.');
    const note = format => formatDocumentation({ documentFormat: format }, 'Context', [], '', line);
    for (const format of ['handoff', 'progress', 'transfer']) expect(note(format), format).toContain(line);
    for (const format of ['discharge', 'follow-up', 'consultation']) expect(note(format), format).not.toContain(line);
  });
  it('keeps each neuro-check time unambiguous across a daylight-saving fall-back (Copilot, #275)', () => {
    const prior = process.env.TZ; process.env.TZ = 'America/Los_Angeles';
    try {
      // Administration at 00:00 PDT on 2026-11-01: 2 h later is 01:00 PST, the second 01:00 of the night.
      const line = neurocheckScheduleLine('2026-11-01T00:00', Date.parse('2026-11-01T00:30:00-07:00'));
      expect(line).toContain('every 15 min to 2026-11-01 01:00 (UTC−08:00)');
      expect(line).toContain('(from recorded administration 2026-11-01 00:00)');
      expect(line).toContain('every 30 min to 2026-11-01 07:00 (UTC−08:00)');
    } finally { if (prior === undefined) delete process.env.TZ; else process.env.TZ = prior; }
  });
  it('keeps an unmet asundexian label check in the team handoff (Copilot, #275)', () => {
    const groups = [{ id: 'prevention', title: 'Secondary prevention & medication review', lines: ['Antithrombotic plan: Asundexian with antiplatelet therapy', 'Asundexian label checks (with antiplatelet therapy after recent noncardioembolic stroke NIHSS ≤15 or high-risk TIA; withheld ≥24 h after thrombolysis; not Child-Pugh B/C; no combined P-gp and strong CYP3A4 inducer): A label check is not met — plan under review', 'Lipid results / clinician target / medication plan: x'] }];
    const handoff = formatDocumentation({ documentFormat: 'handoff' }, 'Context', groups, '');
    expect(handoff).toContain('A label check is not met — plan under review');
    expect(handoff).not.toContain('Lipid results');
  });
});
