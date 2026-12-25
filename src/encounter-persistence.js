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
// The saved Encounter when keeping is on, the version matches and it is under 12 hours old; otherwise null
// (and anything stale or unreadable is removed).
export function restoreEncounter(version, nowMs = Date.now()) {
  if (!keepEncounterPref()) { clearSavedEncounter(); return null; }
  let saved = null;
  try { saved = JSON.parse(storage('sessionStorage')?.getItem(SAVED_KEY) || 'null'); } catch { saved = null; }
  const fresh = saved && saved.version === version && typeof saved.savedAt === 'number' && nowMs - saved.savedAt >= 0 && nowMs - saved.savedAt < KEEP_TTL_MS && saved.state && typeof saved.state === 'object' && saved.state.note;
  if (!fresh) { clearSavedEncounter(); return null; }
  return { state: saved.state, savedAt: saved.savedAt };
}
