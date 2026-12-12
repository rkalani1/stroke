// Opt-in keeping of the current Encounter through a reload or a discarded tab.
//
// Off by default. When the clinician turns it on (More panel), the Encounter is written to
// sessionStorage for this browser tab only: it is never synced or sent anywhere, it is not
// shared with other tabs, it expires 12 hours after the last change, and "New encounter" or
// turning the option off removes it at once. The on/off choice itself (no clinical data) is
// kept in localStorage so it survives the tab. A saved Encounter from another app version is
// discarded rather than migrated.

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
export function saveEncounter(state, version, nowMs = Date.now()) {
  try { storage('sessionStorage')?.setItem(SAVED_KEY, JSON.stringify({ version, savedAt: nowMs, state })); return true; } catch { return false; }
}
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
