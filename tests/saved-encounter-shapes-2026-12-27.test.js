// Fifth round (saved-01 … saved-08): what the app does with a stored copy of the Encounter it cannot fully stand
// behind — written by an older version, truncated, hand-edited, or holding values this version does not read.
// One rule, one table: a copy is restored only when it is shaped the way this version writes one, and otherwise it is
// cleared and reported with the single cause that is true of it. The table is the contract; the two generated tables
// below it hold for every key a saved copy has, so a field added to the Encounter later is covered without being named.
// Synthetic data only.
import { describe, it, expect, beforeEach } from 'vitest';
import { restoreEncounter, saveEncounter, KEEP_KEY, SAVED_KEY, TAB_KEY, CLAIM_KEY, KEEP_TTL_MS } from '../src/encounter-persistence.js';
import { newEncounter, updateEncounter, setEncounterContext, setNihssItem, buildSummary } from '../src/workspace-state.js';
import { updateSupplementaryField, applySupplementaryScore } from '../src/supplementary-calculators.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { ENCOUNTER_DETAIL_GROUPS } from '../src/encounter-details.js';

const VERSION = '7.23.0';
const NOW = Date.parse('2026-12-27T10:00:00');
const HOUR_OLD = NOW - 3600 * 1000;
// Node has no Web Storage; the same stand-in the other persistence tests use.
const memoryStorage = () => { const map = new Map(); return { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) }; };
const store = () => globalThis.window.sessionStorage;
// One entry of the patient in front of the clinician, in a copy this version wrote.
const withEntries = () => { const base = newEncounter(); return { ...base, note: { ...base.note, age: '71', diagnosisCategory: 'ischemic', medications: 'apixaban 5 mg b.i.d.' } }; };
// Whose copy it is, as the app writes it: the window name it is held under and the claim localStorage still has
// unspent (TAB-01). That a copy must present both is a separate rule from the shape checked here, and the window and
// claim seeded below are this test's, so every row reads as the copy of a window that kept it.
const TAB = 'saved-shapes-window', CLAIM = 'saved-shapes-claim';
const copyOf = (state = withEntries(), savedAt = HOUR_OLD) => JSON.parse(JSON.stringify({ version: VERSION, savedAt, tab: TAB, claim: CLAIM, state }));
// The copy as the browser holds it: a record this module wrote, or any raw string someone or something else left there.
const stored = raw => { store().setItem(SAVED_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw)); return restoreEncounter(VERSION, NOW); };
const edit = (copy, change) => { const next = copyOf(); change(next); return next; };

beforeEach(() => {
  globalThis.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage() };
  globalThis.window.localStorage.setItem(KEEP_KEY, '1');
  globalThis.window.localStorage.setItem(`${CLAIM_KEY}.${TAB}`, JSON.stringify({ claim: CLAIM, at: Date.now() }));
  globalThis.window.sessionStorage.setItem(TAB_KEY, TAB);
});

// Each row: what is in sessionStorage, and what the clinician gets back. 'restored' means the entries come back;
// a reason means they are gone and that sentence is the one shown (app.jsx DISCARDED_NOTICE); null means the app says
// nothing, which only a copy that held nothing may do.
const SHAPES = [
  // The copy the app itself wrote, and the edges of the 12-hour limit it is kept for (saved-08).
  ['the app\'s own copy, an hour old', copyOf(), 'restored'],
  ['one millisecond inside the limit', copyOf(withEntries(), NOW - KEEP_TTL_MS + 1), 'restored'],
  ['exactly at the 12-hour limit', copyOf(withEntries(), NOW - KEEP_TTL_MS), 'expired'],
  ['past the limit', copyOf(withEntries(), NOW - 13 * 3600 * 1000), 'expired'],
  ['written by another version', { ...copyOf(), version: '7.22.0' }, 'version'],
  ['a saved time this clock cannot be behind', copyOf(withEntries(), NOW + 60000), 'unreadable'],
  ['a saved time that is not a time', { ...copyOf(), savedAt: 'yesterday' }, 'unreadable'],
  ['no saved time at all', (() => { const copy = copyOf(); delete copy.savedAt; return copy; })(), 'unreadable'],
  ['a copy that held nothing', copyOf(newEncounter()), null],

  // saved-07: a copy that cannot be parsed was still there, so its loss is reported rather than left as an empty form.
  ['truncated by two bytes', JSON.stringify(copyOf()).slice(0, -2), 'damaged'],
  ['truncated to 600 bytes', JSON.stringify(copyOf()).slice(0, 600), 'damaged'],
  ['an empty value', '', 'damaged'],
  ['an opening brace', '{', 'damaged'],
  ['the word undefined', 'undefined', 'damaged'],
  ['a bare scalar', '7', 'damaged'],
  ['a trailing comma', '{"version":"7.23.0","savedAt":1,}', 'damaged'],
  ['the JSON literal null', 'null', 'damaged'],
  ['an array where the record belongs', '[{"version":"7.23.0"}]', 'damaged'],

  // saved-05: a copy an hour old whose state cannot be read is not a copy that aged out.
  ['a state holding a string', edit(null, copy => { copy.state = 'x'; }), 'damaged'],
  ['a state holding an array', edit(null, copy => { copy.state = []; }), 'damaged'],
  ['a state wrapped in an array', edit(null, copy => { copy.state = [copy.state]; }), 'damaged'],
  ['a state with no note', edit(null, copy => { delete copy.state.note; }), 'damaged'],
  ['a note holding null', edit(null, copy => { copy.state.note = null; }), 'damaged'],
  ['a note holding a number', edit(null, copy => { copy.state.note = 0; }), 'damaged'],
  ['a note holding a string', edit(null, copy => { copy.state.note = 'ischemic'; }), 'damaged'],
  ['a note holding true', edit(null, copy => { copy.state.note = true; }), 'damaged'],
  ['a note holding an array', edit(null, copy => { copy.state.note = []; }), 'damaged'],
  ['a note reduced to nothing', edit(null, copy => { copy.state.note = {}; }), 'damaged'],
  ['a note reduced to one field', edit(null, copy => { copy.state.note = { diagnosisCategory: 'ischemic' }; }), 'damaged'],

  // saved-01: the shapes that took the workspace or the Encounter surface down when they were read through.
  ['a blood pressure that is not text', edit(null, copy => { copy.state.note.presentingBP = null; }), 'damaged'],
  ['a blood pressure holding a number', edit(null, copy => { copy.state.note.presentingBP = 160; }), 'damaged'],
  ['a blood pressure that was removed', edit(null, copy => { delete copy.state.note.presentingBP; }), 'damaged'],
  ['occlusions that are not a list', edit(null, copy => { copy.state.note.vesselOcclusion = 'M1'; }), 'damaged'],
  ['occlusions holding something other than a vessel', edit(null, copy => { copy.state.note.vesselOcclusion = ['M1', 3]; }), 'damaged'],
  ['a safety checklist holding null', edit(null, copy => { copy.state.note.tnkContraindicationChecklist = null; }), 'damaged'],
  ['a wake-up screen holding null', edit(null, copy => { copy.state.note.wakeUpStrokeWorkflow = null; }), 'damaged'],
  ['details holding null', edit(null, copy => { copy.state.details = null; }), 'damaged'],
  ['an NIHSS item holding a structure', edit(null, copy => { copy.state.nihss = { visual: { score: 1 } }; }), 'damaged'],
  ['a bulk-zero record that is not a list', edit(null, copy => { copy.state.nihssBulkZero = 'consciousness'; }), 'damaged'],
  ['a generated note holding a structure', edit(null, copy => { copy.state.draft = { text: { body: 'x' }, revision: 0, stale: false }; }), 'damaged'],
  ['a generated note that is not a record', edit(null, copy => { copy.state.draft = 'Acute stroke evaluation'; }), 'damaged'],

  // saved-02: a copy with no edit count is not an edited copy whose saved time may be re-stamped.
  ['an edit count that was removed', edit(null, copy => { delete copy.state.revision; }), 'damaged'],
  ['an edit count that is not a number', edit(null, copy => { copy.state.revision = '3'; }), 'damaged'],

  // saved-06: a free-text field holding a structure, which the chart note printed as "[object Object]".
  ['a past history holding a structure', edit(null, copy => { copy.state.note.pmh = { a: 1 }; }), 'damaged'],
  ['a medication list holding a structure', edit(null, copy => { copy.state.note.medications = {}; }), 'damaged'],
  ['an assessment holding a structure', edit(null, copy => { copy.state.assessment = { a: 1 }; }), 'damaged'],
  ['a rationale holding a list', edit(null, copy => { copy.state.rationale = ['x']; }), 'damaged'],
  ['an mTICI grade holding a structure', edit(null, copy => { copy.state.note.ticiScore = { grade: '2b' }; }), 'damaged'],
  ['a clinician name holding a structure', edit(null, copy => { copy.state.note.clinicianName = { name: 'x' }; }), 'damaged'],

  // What this version does write, and must go on restoring: the questions it leaves out when they are cleared back to
  // unknown, a worksheet score applied as a number, a recorded clock instant, and keys it does not read at all.
  ['a Yes/No question answered', edit(null, copy => { copy.state.note.disablingDeficit = true; }), 'restored'],
  ['a Yes/No question cleared back to unknown', edit(null, copy => { delete copy.state.note.disablingDeficit; }), 'restored'],
  ['mass effect cleared back to unknown', edit(null, copy => { delete copy.state.evtMassEffect; }), 'restored'],
  ['an ICH answer cleared back to unknown', edit(null, copy => { delete copy.state.ich.ivh; }), 'restored'],
  ['a stale safety attestation', edit(null, copy => { copy.state.safetyReviewStale = true; }), 'restored'],
  ['a reviewed worksheet score applied as a number', edit(null, copy => { copy.state.aspects = 9; }), 'restored'],
  ['a recorded clock instant beside the time it was entered from', edit(null, copy => { copy.state.note.lkwClock = { value: '2026-12-27T06:30', instant: '2026-12-27T14:30:00.000Z' }; }), 'restored'],
  ['a key this version does not read', edit(null, copy => { copy.state.futureField = { a: 1 }; copy.state.note.futureNoteField = { a: 1 }; }), 'restored'],
  ['a generated note', edit(null, copy => { copy.state.draft = { text: 'Acute stroke evaluation', revision: 0, stale: true }; }), 'restored'],

  // Two causes at once: the one the clinician can see comes first, and the copy is gone either way.
  ['another version and a shape this one cannot read', edit(null, copy => { copy.version = '7.22.0'; copy.state.note = {}; }), 'version'],
  ['past the limit and a shape this version cannot read', edit(null, copy => { copy.savedAt = NOW - 13 * 3600 * 1000; copy.state.note = {}; }), 'expired']
];

describe('the shapes a stored Encounter can take (saved-01 … saved-08)', () => {
  it.each(SHAPES)('%s', (name, raw, expected) => {
    const read = stored(raw);
    if (expected === null) expect(read, name).toBeNull();
    else if (expected === 'restored') {
      expect(read?.discarded, name).toBeUndefined();
      expect(read?.state?.note?.age, name).toBe('71');
      // A restored copy is the one the next reload finds again; only a discarded one is removed.
      expect(store().getItem(SAVED_KEY), name).not.toBeNull();
    } else expect(read, name).toMatchObject({ discarded: expected });
    if (expected !== 'restored') expect(store().getItem(SAVED_KEY), name).toBeNull();
  });

  it('never reports an unreadable copy as one that aged out', () => {
    // saved-05: every shape above that this version cannot read is an hour old, so 'expired' would be false of it.
    const unreadable = SHAPES.filter(([, , expected]) => expected === 'damaged');
    expect(unreadable.length).toBeGreaterThan(20);
    for (const [name, raw] of unreadable) expect(stored(raw)?.discarded, name).not.toBe('expired');
  });
});

// A copy with something recorded in every part of the Encounter, built through the app's own writers: the guard
// against a check so strict that it throws away copies the app itself wrote.
function richEncounter() {
  let state = setEncounterContext(newEncounter(), 'acute');
  const change = updater => { state = updateEncounter(state, updater); };
  change(prev => ({ ...prev, note: { ...prev.note, diagnosisCategory: 'ischemic', age: '72', sex: 'male', weight: '81', creatinine: '1.1', heightCm: '175', premorbidMRS: '0',
    lkwDate: '2026-12-27', lkwTime: '06:30', lkwClock: { value: '2026-12-27T06:30', instant: '2026-12-27T14:30:00.000Z' },
    discoveryDate: '2026-12-27', discoveryTime: '07:00', presentingBP: '168/92', glucose: '140', ctHemorrhageStatus: 'absent', disablingDeficit: true,
    vesselOcclusion: ['M1'], m2Segment: '', lastDOACType: 'apixaban', lastDOACDose: '2026-12-26T20:00', inr: '1.1', ptt: '30',
    anticoagulantDoseIntent: 'therapeutic', medications: 'apixaban 5 mg b.i.d.', coreVolume: '20', penumbraVolume: '90', mismatchRatio: '4.5',
    chiefComplaint: 'right weakness', symptoms: 'right hemiparesis and aphasia', pmh: 'HTN, CKD',
    heartRate: '88', spO2: '97', temperature: '98.6', plateletCount: '220', pt: '13',
    ctDate: '2026-12-27', ctTime: '07:20', ctClock: { value: '2026-12-27T07:20', instant: '2026-12-27T15:20:00.000Z' }, ctResults: 'no hemorrhage on NCCT', ctpResults: 'core 20 mL',
    ctaDate: '2026-12-27', ctaTime: '07:25', ctaResults: 'left M1 occlusion', ekgResults: 'sinus rhythm',
    nihssDetails: 'examined with the bedside team', clinicianName: 'Dr Synthetic', ticiScore: '2b' } }));
  change(prev => ({ ...prev, note: { ...prev.note, wakeUpStrokeWorkflow: { mriAvailable: true, sleepMidpoint: '2026-12-27T03:00', dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true }, mriLesionExtentReviewed: true, dwiLesionUnderOneThirdMCA: true } } }));
  change(prev => ({ ...prev, note: { ...prev.note, tnkContraindicationChecklist: Object.fromEntries(SAFETY_ITEMS.map((item, index) => [item.id, index % 3 === 0])) } }));
  for (const item of NIHSS_ITEMS) change(prev => setNihssItem(prev, item.id, item.options[0]));
  change(prev => ({ ...prev, nihssBulkZero: NIHSS_ITEMS.slice(0, 3).map(item => item.id) }));
  change(prev => ({ ...prev, nihssSource: 'reported', reportedNihss: '12' }));
  change(prev => ({ ...prev, nihssSource: 'itemized' }));
  change(prev => ({ ...prev, gcs: { eye: '4', verbal: '4', motor: '6', notTestableReason: 'intubated' } }));
  change(prev => ({ ...prev, volume: { a: '4', b: '3', thicknessMm: '5', numSlices: '6' }, ich: { ivh: true, infratentorial: false } }));
  change(prev => ({ ...prev, aspects: '9', pcAspects: '8', evtMassEffect: false }));
  change(prev => ({ ...prev, drug: 'TNK', doseAuthority: 'guideline', decisions: { ivt: 'Recommended', evt: 'Recommended' } }));
  change(prev => ({ ...prev, actions: { administered: true, administrationTime: '2026-12-27T07:40', administeredDose: '18', punctureTime: '2026-12-27T08:10', reperfusionTime: '2026-12-27T08:40', discussion: 'Completed', discussionDetails: 'risks and benefits reviewed', consent: 'Obtained', consentTime: '2026-12-27T07:35', evtDiscussion: 'Completed', evtConsent: 'Obtained', evtConsentTime: '2026-12-27T08:00', monitoring: 'neurochecks q15 min', disposition: 'Neuro ICU', handoff: 'handed over to the ICU team' } }));
  change(prev => ({ ...prev, rationale: 'IVT then EVT', assessment: 'left MCA syndrome', dapt: { anticoagulationReview: 'none', reperfusionExcluded: false, abcd2: 5, noncardioembolicConfirmed: true, ichRisk: 'reviewed' } }));
  change(prev => ({ ...prev, timeline: { arrival: '2026-12-27T07:05' } }));
  const detailValue = field => field.type === 'select' ? (field.options?.[1]?.[0] ?? field.options?.[0]?.[0] ?? 'yes') : field.type === 'date' ? '2026-12-27' : 'recorded';
  for (const group of ENCOUNTER_DETAIL_GROUPS) for (const field of group.fields || []) if (field.type !== 'worksheet') change(prev => ({ ...prev, details: { ...prev.details, [field.key]: detailValue(field) } }));
  state = updateSupplementaryField(state, 'aspects-regions', 'caudate', true);
  state = updateSupplementaryField(state, 'aspects-regions', 'reviewed', true);
  state = applySupplementaryScore(state, 'aspects-regions');
  change(prev => ({ ...prev, draft: { text: buildSummary(prev, NOW), revision: prev.revision, stale: false } }));
  return state;
}

describe('a copy of everything the Encounter records (saved-01)', () => {
  const rich = () => copyOf(richEncounter());
  it('comes back exactly as it was written', () => {
    const copy = rich();
    const read = stored(copy);
    expect(read.discarded).toBeUndefined();
    expect(read.savedAt).toBe(HOUR_OLD);
    expect(read.state).toEqual(copy.state);
  });
  it('comes back with every question that was cleared back to unknown', () => {
    const copy = rich();
    for (const [container, key] of [['note', 'disablingDeficit'], [null, 'evtMassEffect'], ['ich', 'ivh'], ['ich', 'infratentorial']]) {
      delete (container ? copy.state[container] : copy.state)[key];
    }
    const read = stored(copy);
    expect(read.discarded).toBeUndefined();
    // The unknown a new encounter starts with, which is what an unanswered question is.
    expect([read.state.note.disablingDeficit, read.state.evtMassEffect, read.state.ich.ivh]).toEqual(['', '', '']);
  });

  // Every key a stored copy has, named by the copy itself rather than by this test, so a field added to the Encounter
  // later is covered the day it is added.
  const CONTAINERS = ['note', 'volume', 'ich', 'decisions', 'actions'];
  const paths = state => [...Object.keys(state).map(key => [key]), ...CONTAINERS.flatMap(container => Object.keys(state[container]).map(key => [container, key]))];
  const at = (state, path) => path.length === 1 ? state : state[path[0]];
  // The only keys the app itself leaves out: a Yes/No question cleared back to unknown (JSON drops `undefined`).
  const OMITTED = ['note.disablingDeficit', 'evtMassEffect', 'ich.ivh', 'ich.infratentorial', 'safetyReviewStale'];
  const rows = paths(richEncounter()).map(path => [path.join('.'), path]);

  it.each(rows)('discards a copy that lost %s', (name, path) => {
    const copy = rich();
    delete at(copy.state, path)[path[path.length - 1]];
    const read = stored(copy);
    if (OMITTED.includes(name)) expect(read?.discarded, name).toBeUndefined();
    // Not harmless: a field the Encounter holds nothing in reads as "not documented" in the chart note, so a copy
    // that quietly lost `medications` would have the note state that no anticoagulant history was recorded.
    else expect(read, name).toMatchObject({ discarded: 'damaged' });
  });

  it.each(rows)('discards a copy holding the wrong kind of thing at %s', (name, path) => {
    const copy = rich();
    const key = path[path.length - 1], held = at(copy.state, path)[key];
    // A structure where the app reads a value, and a value where it reads a structure.
    at(copy.state, path)[key] = held !== null && typeof held === 'object' ? 'poison' : { poison: {} };
    expect(stored(copy), name).toMatchObject({ discarded: 'damaged' });
  });
});

describe('the generated note never presents a structure as an entry (saved-06)', () => {
  it('reads a free-text field holding one as nothing documented', () => {
    const state = richEncounter();
    const damaged = { ...state, note: { ...state.note, pmh: { a: 1 }, medications: { a: 1 }, symptoms: ['x'], ctResults: { a: 1 }, clinicianName: { a: 1 } }, assessment: { a: 1 } };
    for (const format of ['consultation', 'handoff']) {
      const text = buildSummary({ ...damaged, documentFormat: format }, NOW);
      expect(text, format).not.toContain('[object Object]');
      expect(text, format).not.toContain('"a"');
    }
    const phone = buildSummary({ ...damaged, consultationType: 'phone' }, NOW);
    expect(phone).toContain('[symptoms not documented]');
    expect(phone).not.toMatch(/Medications:/);
  });
});
