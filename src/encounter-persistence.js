// Opt-in keeping of the current Encounter through a reload or a discarded tab.
//
// Off by default. When the clinician turns it on (More panel), the Encounter is written to
// sessionStorage for one window of this app: it is never synced or sent anywhere, it expires
// 12 hours after the last change, and "New encounter" or turning the option off removes it at
// once. The on/off choice itself (no clinical data) is kept in localStorage so it survives the
// tab. A saved Encounter from another app version is discarded rather than migrated. An
// Encounter with nothing entered is not saved.
//
// A sessionStorage namespace is not proof of the window reading it. A browser hands a duplicated
// tab a copy of the whole namespace — "Duplicate tab", "Reopen closed tab", session restore and
// any window.open() without noopener all do it — so the bytes of a kept Encounter can be read in
// a window where nothing was entered, and the thrombolytic dose is then computed on a weight that
// window never took. So a copy has to prove it belongs to the window reading it, and it is never
// adopted on the strength of being in reach:
//   * every copy carries a single-use `claim`, and the same claim is written to localStorage under
//     a key of its own window's name, where every window of this browser can see whether it is still
//     unspent. The first read spends it, so of several windows holding the same bytes only one can
//     adopt them; the rest are told whose they are. A key per window, not one shared record: two
//     windows opened independently hold two unrelated encounters and neither may spend the other's
//     (only a clone, which inherits the name, shares a claim), and two windows saving at the same
//     moment would otherwise read one record and write it back in turn, the second write dropping
//     the first window's claim — which would discard, on its next reload, a kept encounter that
//     window never left.
//   * every copy carries the `tab` name its window answers to on TAB_CHANNEL, so a window whose
//     own name is answered by another live window learns its namespace was cloned and drops what
//     it restored (src/app.jsx). The window that answered takes its claim back (reclaimEncounter).
// Where neither can settle it — one clone, its original closed, its claim unspent — the copy is
// indistinguishable from the same window reloading, and is adopted; the restored banner no longer
// says the entries were made in the window showing them.
import { newEncounter } from './workspace-state.js';

export const KEEP_KEY = 'stroke.v7.keepEncounter';
export const SAVED_KEY = 'stroke.v7.encounter';
// The name one window answers to (sessionStorage, so a clone inherits it), the prefix of the keys
// holding the single-use right to adopt each window's copy (localStorage, so every window can see
// which are spent), and the channel the two halves of the proof are settled on.
export const TAB_KEY = 'stroke.v7.tab';
export const CLAIM_KEY = 'stroke.v7.encounterClaim';
export const TAB_CHANNEL = 'stroke.v7.tabs';
export const KEEP_TTL_MS = 12 * 3600 * 1000;

const storage = kind => { try { return window[kind]; } catch { return null; } };
// A name no other window mints. It has only to be unlikely to collide, never unguessable: nothing
// is authorised with it and it names no patient.
// randomUUID is only exposed in a secure context, so the fallback is for a page served over plain http.
const mintName = () => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`; } };
// The name this window answers to, minted on the first save and never before: a page that keeps
// nothing writes nothing (the public build's privacy check reads every storage write), and a window
// with no name has no kept copy to defend.
export function encounterTabName(mint = false) {
  try {
    const session = storage('sessionStorage');
    const held = session?.getItem(TAB_KEY);
    if (held || !mint) return held || null;
    const next = mintName();
    session?.setItem(TAB_KEY, next);
    sweepClaims(false);
    return next;
  } catch { return null; }
}
// A window that has heard another live window answer to its name stops answering to it, so the two
// never contend again and this window's own later saves are its own.
export function renameEncounterTab() {
  try { const next = mintName(); storage('sessionStorage')?.setItem(TAB_KEY, next); return next; } catch { return null; }
}
const claimKey = tab => `${CLAIM_KEY}.${tab}`;
// The unspent claim for one window name. A value that is not the record this module writes says nothing about
// whether the right is outstanding, so it is read as none: the copy it would have spoken for is then discarded and
// reported, which is the safe direction.
const claimFor = tab => {
  try { return JSON.parse(storage('localStorage')?.getItem(claimKey(tab)) ?? 'null')?.claim ?? null; } catch { return null; }
};
// The right to adopt the next copy this window writes, recorded where every window can see it. This window's own key
// and nothing else: no window ever rewrites another's.
const issueClaim = (tab, nowMs) => {
  const claim = mintName();
  if (typeof tab !== 'string') return claim;
  try { storage('localStorage')?.setItem(claimKey(tab), JSON.stringify({ claim, at: nowMs })); } catch { /* storage unavailable */ }
  return claim;
};
const dropClaim = tab => { try { if (typeof tab === 'string') storage('localStorage')?.removeItem(claimKey(tab)); } catch { /* storage unavailable */ } };
// Housekeeping, where the store can be enumerated at all (the browser's, not a test stand-in): a claim older than the
// limit a copy could be restored within speaks for nothing, and `all` is the clinician turning keeping off, which is
// for every window at once. Swept when a window takes its name, so once per window rather than once per entry.
const sweepClaims = all => {
  try {
    const local = storage('localStorage');
    // Backwards, so removing one does not move the keys still to be read.
    for (let index = (local?.length ?? 0) - 1; index >= 0; index -= 1) {
      const key = local.key(index);
      if (!key?.startsWith(`${CLAIM_KEY}.`)) continue;
      const at = JSON.parse(local.getItem(key) || 'null')?.at;
      if (all || !(Date.now() - at < KEEP_TTL_MS)) local.removeItem(key);
    }
  } catch { /* storage unavailable, or a store with no index to walk */ }
};

export function keepEncounterPref() {
  try { return storage('localStorage')?.getItem(KEEP_KEY) === '1'; } catch { return false; }
}
export function setKeepEncounterPref(on) {
  try {
    const local = storage('localStorage');
    if (on) local?.setItem(KEEP_KEY, '1'); else local?.removeItem(KEEP_KEY);
  } catch { /* storage unavailable */ }
  // Turning it off is for every window at once (they all follow this choice and clear their own copy), so every
  // outstanding claim goes with it, and this window's copy goes now.
  if (!on) { dropClaim(encounterTabName()); sweepClaims(true); clearSavedEncounter(); }
}
// This window's copy only. The claims are shared, and a window that clears its own copy — because it has learned the
// copy was never its own, or because nothing is entered in it — must not strip the claim of a window that is still
// holding an encounter under the same name.
export function clearSavedEncounter() {
  try { storage('sessionStorage')?.removeItem(SAVED_KEY); } catch { /* storage unavailable */ }
}
// True only when a reload will find the Encounter again: the copy and the choice are both stored.
export function saveEncounter(state, version, nowMs = Date.now()) {
  try {
    const tab = encounterTabName(true);
    // The claim before the copy: a copy whose claim never reached localStorage is discarded on the next read, which
    // is the safe direction. The other order would leave a claim that adopts a copy this window could not finish.
    const claim = issueClaim(tab, Date.now());
    storage('sessionStorage').setItem(SAVED_KEY, JSON.stringify({ version, savedAt: nowMs, tab, claim, state }));
    return keepEncounterPref();
  } catch { return false; }
}
// The window that is still holding the encounter takes its claim back, after a window whose namespace was cloned from
// this one spent it on the way to finding out that is what it was. Only the claim changes: the saved time stands, so
// nothing here restarts the 12 hours or re-dates the restored banner.
export function reclaimEncounter() {
  try {
    const session = storage('sessionStorage');
    const saved = JSON.parse(session?.getItem(SAVED_KEY) ?? 'null');
    if (!plain(saved)) return false;
    const claim = issueClaim(encounterTabName(), Date.now());
    session.setItem(SAVED_KEY, JSON.stringify({ ...saved, claim }));
    return true;
  } catch { return false; }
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
// The saved Encounter when keeping is on, the version matches, it is under 12 hours old, its shape is one this
// version reads and it still holds the claim localStorage says is unspent. Anything else is removed, and a copy that
// was there and had entries comes back as { discarded } instead of null, so the person can be told why their entries
// are gone rather than finding an empty form: an update to a new version, a copy the app cannot read and a copy
// another window has already taken are the causes they cannot see coming, the 12-hour limit and a device clock that
// moved are the ones they can. Nothing stored at all stays null.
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
  // The right to adopt this copy, as every window of this browser sees it. Absent on both sides is not a match: a
  // record with no claim is one no window of this version wrote, and adopting it would be adopting bytes on trust.
  const unspent = typeof saved?.tab === 'string' ? claimFor(saved.tab) : null;
  const why = typeof raw !== 'string' ? null
    : !saved ? 'damaged'
    : saved.version !== version ? 'version'
    : age === null || age < 0 ? 'unreadable'
    : age >= KEEP_TTL_MS ? 'expired'
    : !state ? 'damaged'
    // Last, so a copy that is damaged, expired or from another version is still reported as the thing it is: this
    // reason is for a sound copy that is simply not this window's to take.
    : typeof saved.claim !== 'string' || saved.claim !== unspent ? 'claimed'
    : null;
  if (!why && state && hasEntries(state)) {
    // Spent here, on the read, not on the next save: of two windows holding the same bytes only the first to reach
    // them may have them, and the window that is still holding the encounter writes itself a new one.
    dropClaim(saved.tab);
    return { state, savedAt, tab: saved.tab };
  }
  // A copy this version can read that holds nothing is nothing to tell the person about, as before. A copy it cannot
  // read is reported whatever it held, because what it held cannot be known.
  const held = typeof raw === 'string' && (!state || hasEntries(state));
  clearSavedEncounter();
  return held ? { discarded: why || 'damaged', savedAt } : null;
}
