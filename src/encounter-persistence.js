// Opt-in keeping of the current Encounter through a reload or a discarded tab.
//
// Off by default. When the clinician turns it on (More panel), the Encounter is written to
// sessionStorage for this browser tab only: it is never synced or sent anywhere, it is not
// shared with other tabs, it expires 12 hours after the last change, and "New encounter" or
// turning the option off removes it at once. The on/off choice itself (no clinical data) is
// kept in localStorage so it survives the tab. A saved Encounter from another app version is
// discarded rather than migrated. An Encounter with nothing entered is not saved.
import { newEncounter } from './workspace-state.js';

export const KEEP_KEY = 'stroke.v7.keepEncounter';
export const SAVED_KEY = 'stroke.v7.encounter';
export const KEEP_TTL_MS = 12 * 3600 * 1000;

const storage = kind => { try { return window[kind]; } catch { return null; } };

export function keepEncounterPref() {
  try { return storage('localStorage')?.getItem(KEEP_KEY) === '1'; } catch { return false; }
}
export function setKeepEncounterPref(on) {
  try {
    const local = storage('localStorage');
    if (on) local?.setItem(KEEP_KEY, '1'); else local?.removeItem(KEEP_KEY);
  } catch { /* storage unavailable */ }
  if (!on) clearSavedEncounter();
}
export function clearSavedEncounter() {
  try { storage('sessionStorage')?.removeItem(SAVED_KEY); } catch { /* storage unavailable */ }
}
// True only when a reload will find the Encounter again: the copy and the choice are both stored.
export function saveEncounter(state, version, nowMs = Date.now()) {
  try { storage('sessionStorage').setItem(SAVED_KEY, JSON.stringify({ version, savedAt: nowMs, state })); return keepEncounterPref(); } catch { return false; }
}
// Whether anything is entered: the Encounter differs from a new one beyond its set-up (context, visit type, formats, units),
// the generated preview and the edit count.
const SET_UP = /^(?:context|consultationType|documentFormat|weightUnit|nihssSource|doseAuthority|draft|revision)$/;
const entries = state => JSON.stringify(state, (key, value) => value === '' || SET_UP.test(key) ? undefined : value);
const BLANK = entries(newEncounter());
export const hasEntries = state => entries(state) !== BLANK;

// The shape a stored copy must have before it is adopted. One rule, stated once: a copy is restored only when every
// value it holds is of a kind this version reads at that key. A value of another kind is not repaired, coerced or read
// past — the whole copy is discarded and the person is told which cause it was (app.jsx DISCARDED_NOTICE), because a
// copy the app cannot stand behind either takes the surface holding it down (an object read through where none is) or
// reaches the chart note beside the entries that are real, as "[object Object]" in place of an anticoagulant history.
// Kinds, not values: ranges, enumerations, dates and clocks are reviewed where they are used, on screen and in the
// note, for a restored entry exactly as for one just typed (numericInput, documentedMeasurement, validTimestamp), and
// a limit checked here as well would be a second statement of the same rule, to fall out of step with the first.
// A key this version writes must be there. An absent one is not harmless: every clinical field of the Encounter reads
// as "not documented" in the generated note when it holds nothing, so a copy that quietly lost `medications` has the
// note state that no anticoagulant history was recorded. The two keys the app itself omits are the exception, because
// JSON drops `undefined`: a Yes/No question cleared back to unknown, and `safetyReviewStale` while no attestation is
// stale. A key this version does not read is left as it is: it reaches no screen and no note, and discarding a copy
// over it would throw away entries that are sound.
const plain = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const primitive = value => value === null || ['string', 'number', 'boolean'].includes(typeof value);
const text = value => typeof value === 'string';
const truth = value => typeof value === 'boolean';
// Cleared back to unknown, or never recorded: the app writes `undefined` and JSON drops the key.
const unanswered = value => value === undefined;
// A Yes/No question: answered, or answered and cleared back to the unknown a new encounter starts with.
const answered = value => typeof value === 'boolean' || value === '' || unanswered(value);
// Typed into a field, or a reviewed worksheet score applied to it (applySupplementaryScore writes the number).
const typedIn = value => typeof value === 'string' || typeof value === 'number';
const counted = value => typeof value === 'number' && Number.isFinite(value);
const words = value => Array.isArray(value) && value.every(text);
// A record of recorded answers: one entry per field, each a single value.
const answers = value => plain(value) && Object.values(value).every(primitive);
// A record of worksheets or screens: each holds its own answers (supplementary, the MRI/DWI screen).
const sheets = value => plain(value) && Object.values(value).every(item => primitive(item) || answers(item));
const either = (...checks) => value => checks.some(check => check(value));
const absent = value => value === null;
// Every declared key is checked, present or not; keys that are not declared are left alone.
const fields = shape => value => plain(value) && Object.entries(shape).every(([key, check]) => check(value[key]));
// A recorded instant kept beside the date and time it was entered from (updateEncounter clears it on an edit).
const clock = either(absent, answers);
const SAVED_SHAPE = {
  context: text, consultationType: text, documentFormat: text, weightUnit: text,
  details: answers, timeline: answers, supplementary: sheets,
  note: fields({
    diagnosisCategory: text, age: typedIn, weight: typedIn, sex: text, creatinine: typedIn, heightCm: typedIn, premorbidMRS: typedIn,
    lkwDate: text, lkwTime: text, lkwClock: clock, lkwUnknown: truth,
    discoveryDate: text, discoveryTime: text, discoveryClock: clock,
    presentingBP: text, glucose: typedIn, ctHemorrhageStatus: text, disablingDeficit: answered,
    vesselOcclusion: words, m2Segment: text,
    lastDOACType: text, lastDOACDose: text, inr: typedIn, ptt: typedIn, anticoagulantDoseIntent: text, medications: text,
    tnkContraindicationChecklist: answers, ivtContraindicationsReviewed: truth, wakeUpStrokeWorkflow: sheets,
    coreVolume: typedIn, penumbraVolume: typedIn, mismatchRatio: typedIn, pregnancyStroke: truth,
    chiefComplaint: text, symptoms: text, pmh: text,
    heartRate: typedIn, spO2: typedIn, temperature: typedIn, plateletCount: typedIn, pt: typedIn,
    ctDate: text, ctTime: text, ctClock: clock, ctResults: text, ctpResults: text,
    ctaDate: text, ctaTime: text, ctaClock: clock, ctaResults: text,
    ekgResults: text, nihssDetails: text, clinicianName: text, ticiScore: text
  }),
  nihssSource: text, reportedNihss: typedIn, nihss: answers, nihssBulkZero: words, gcs: answers,
  aspects: typedIn, pcAspects: typedIn,
  volume: fields({ a: typedIn, b: typedIn, thicknessMm: typedIn, numSlices: typedIn }),
  ich: fields({ ivh: answered, infratentorial: answered }),
  drug: text, doseAuthority: text,
  decisions: fields({ ivt: text, evt: text }),
  actions: fields({
    administered: truth, administrationTime: text, administeredDose: typedIn, punctureTime: text, reperfusionTime: text,
    discussion: text, discussionDetails: text, consent: text, consentTime: text,
    evtDiscussion: text, evtConsent: text, evtConsentTime: text, monitoring: text, disposition: text, handoff: text
  }),
  rationale: text, assessment: text, dapt: answers, evtMassEffect: answered,
  draft: either(absent, fields({ text, revision: counted, stale: truth })),
  revision: counted, safetyReviewStale: either(unanswered, truth)
};
// The stored copy as this version's Encounter, or null when it is not shaped the way this version writes one.
// A question cleared back to unknown comes back as the unknown a new encounter starts with.
function restoredState(saved) {
  if (!fields(SAVED_SHAPE)(saved)) return null;
  const blank = newEncounter();
  const merge = key => ({ [key]: { ...blank[key], ...saved[key] } });
  return { ...blank, ...saved, ...merge('note'), ...merge('volume'), ...merge('ich'), ...merge('decisions'), ...merge('actions') };
}
// The saved Encounter when keeping is on, the version matches, it is under 12 hours old and its shape is one this
// version reads. Anything else is removed, and a copy that was there and had entries comes back as { discarded }
// instead of null, so the person can be told why their entries are gone rather than finding an empty form: an update
// to a new version and a copy the app cannot read are the causes they cannot see coming, the 12-hour limit and a
// device clock that moved are the ones they can. Nothing stored at all stays null.
export function restoreEncounter(version, nowMs = Date.now()) {
  if (!keepEncounterPref()) { clearSavedEncounter(); return null; }
  let raw = null;
  try { raw = storage('sessionStorage')?.getItem(SAVED_KEY); } catch { raw = null; }
  // A stored value that is not JSON, or not a record this module wrote, says nothing about what it held — and a copy
  // truncated by the browser is the likeliest damage of all. That it was there is enough to report it.
  let parsed = null, readable = true;
  try { parsed = JSON.parse(raw ?? 'null'); } catch { readable = false; }
  const saved = readable && plain(parsed) ? parsed : null;
  const savedAt = typeof saved?.savedAt === 'number' ? saved.savedAt : null;
  const age = savedAt === null ? null : nowMs - savedAt;
  const state = saved ? restoredState(saved.state) : null;
  const why = typeof raw !== 'string' ? null
    : !saved ? 'damaged'
    : saved.version !== version ? 'version'
    : age === null || age < 0 ? 'unreadable'
    : age >= KEEP_TTL_MS ? 'expired'
    : !state ? 'damaged'
    : null;
  if (!why && state && hasEntries(state)) return { state, savedAt };
  // A copy this version can read that holds nothing is nothing to tell the person about, as before. A copy it cannot
  // read is reported whatever it held, because what it held cannot be known.
  const held = typeof raw === 'string' && (!state || hasEntries(state));
  clearSavedEncounter();
  return held ? { discarded: why || 'damaged', savedAt } : null;
}
