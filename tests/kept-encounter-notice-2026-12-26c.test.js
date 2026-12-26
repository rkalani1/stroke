// state-03: a kept Encounter that an update or the 12-hour limit clears is said to be cleared, rather than
// leaving the person to find an empty form where their entries were.
import { describe, it, expect, beforeEach } from 'vitest';
import { restoreEncounter, saveEncounter, clearSavedEncounter, KEEP_KEY, SAVED_KEY } from '../src/encounter-persistence.js';
import { newEncounter } from '../src/workspace-state.js';

// Node has no Web Storage; the same stand-in the other persistence tests use.
const memoryStorage = () => { const map = new Map(); return { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), clear: () => map.clear() }; };
const store = () => globalThis.window.sessionStorage;

const withEntries = () => ({ ...newEncounter(), note: { ...newEncounter().note, age: '71', diagnosisCategory: 'ischemic' } });

describe('a cleared kept Encounter says why (state-03)', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage() };
    globalThis.window.localStorage.setItem(KEEP_KEY, '1');
  });

  it('reports the version change when the app has been updated', () => {
    saveEncounter(withEntries(), '7.20.0', Date.now());
    const read = restoreEncounter('7.21.0');
    expect(read).toMatchObject({ discarded: 'version' });
    expect(read.state).toBeUndefined();
    expect(store().getItem(SAVED_KEY)).toBeNull();
  });

  it('reports the age when the copy is older than the 12-hour limit', () => {
    const saved = Date.now() - 13 * 60 * 60 * 1000;
    saveEncounter(withEntries(), '7.21.0', saved);
    expect(restoreEncounter('7.21.0')).toMatchObject({ discarded: 'expired', savedAt: saved });
  });

  it('says nothing for a copy that held no entries', () => {
    saveEncounter(newEncounter(), '7.20.0', Date.now());
    expect(restoreEncounter('7.21.0')).toBeNull();
  });

  it('says nothing when nothing was stored', () => {
    expect(restoreEncounter('7.21.0')).toBeNull();
  });

  it('still restores a copy of this version that is inside the limit', () => {
    const saved = Date.now() - 60 * 1000;
    saveEncounter(withEntries(), '7.21.0', saved);
    const read = restoreEncounter('7.21.0');
    expect(read.discarded).toBeUndefined();
    expect(read.savedAt).toBe(saved);
    expect(read.state.note.age).toBe('71');
  });
});
