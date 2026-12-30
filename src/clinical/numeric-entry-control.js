import React from 'react';
import { entryDigits, foldNumericDigits, readNumericEntry } from './numeric-entry.js';

// What a clinician typed into a number field, kept so readNumericEntry — not the control — decides what
// the entry says. The control is left as type="number" (the field grid, the phone keypad and the native
// step behaviour all read that type); it simply no longer has the last word on the value.
//
// src/typed-date-time.js already does this for dates and times, because "the browser ... misreads what
// clinicians type, without a message". The same reading is applied here, with the same shape: the typed
// characters are collected as they arrive, an edit that moves the caret or deletes starts the reading
// again, and the control's own value is used whenever it is the better record of the entry.
//
// Collected on beforeinput rather than keydown: a keypad set to another numeral system, a paste and an
// IME all deliver their characters there, and none of them is a key press.
const RESTART_KEY = /^(?:Backspace|Delete|Home|End|Page|Arrow|Escape|Undo|Redo|Cut|Clear)/;
const FRESH = { base: '', typed: '', stale: true };

// A control only ever drops characters from what was typed, and the field only ever shows a comma this reader
// read as a decimal point back as that point. So a control value that is what the typed record would be with
// characters taken out is that record, mangled — and one that holds a point the typed record cannot account
// for (the caret moved inside the entry, or a selection was replaced) is the better record of the entry.
const mangles = (control, candidate) => {
  const folded = foldNumericDigits(candidate).replace(/,/g, '.');
  let at = 0;
  for (const character of control) {
    at = folded.indexOf(character, at) + 1;
    if (at === 0) return false;
  }
  return true;
};

// The text the entry is read from. Chromium drops the characters a number cannot hold but keeps every
// digit, in order, so a typed entry whose digits the control kept, and from which the control's value is a
// deletion, is the entry the control mangled. Where the control holds nothing at all, the characters typed
// since the last restart are the only record of the entry; where neither candidate explains the control's
// value, the control is the better record and what was typed is not trusted.
export function entrySource({ base, typed, stale }, control) {
  if (stale) return control;
  for (const candidate of [base + typed, typed]) {
    if (entryDigits(candidate) === entryDigits(control) && mangles(control, candidate)) return candidate;
  }
  return control === '' ? typed || base + typed : control;
}

/**
 * Route one numeric field through the shared reader.
 * @param value the recorded entry, as the surface stores and shows it
 * @param onChange called with the canonical text to record, or '' for an entry that is refused
 * @param range the field's plausible range, which decides a genuinely two-way comma (numeric-entry.js)
 * @returns `issue` (the refusal message, or undefined), `onChange` for the control, and the handlers the
 *   control needs. onBlurCapture rather than onBlur, so a surface's own blur guard still runs.
 */
export function useNumericEntry({ value, onChange, range }) {
  const typed = React.useRef(FRESH);
  // The control itself, so the value a refusal keeps can be written back over the characters it could not read.
  const field = React.useRef(null);
  const [entry, setEntry] = React.useState({ issue: undefined, value });
  // A value the surface replaced by itself (a cleared form, a unit switch) is a new
  // entry: nothing typed before it still describes the field, and no refusal of it still stands.
  if (entry.value !== value) {
    typed.current = FRESH;
    setEntry({ issue: undefined, value });
  }
  const resolve = control => {
    // Leaving the field after a refusal, or returning to it and leaving again, reports the value the refusal
    // kept. That is not an entry made or cleared on purpose: the message, and the value under it, stand until
    // something is typed into the field again.
    if (entry.issue !== undefined && typed.current.stale && control === String(entry.value ?? '')) return;
    const reading = readNumericEntry(entrySource(typed.current, control), { range });
    const refusal = reading.status !== 'ok' && reading.status !== 'empty';
    // RECORDING NOTHING IS NOT RECORDING AN EMPTY FIELD. A refused entry used to write '' over whatever the
    // field already held, so "16e" typed over a recorded 150 left the systolic blank, the pre-IVT 185/110
    // check with no value to check and the case bar reading "BP - not entered". A type="number" control
    // reports an entry it could not read as an empty value, which is exactly the entry this reader exists to
    // refuse, so the field goes back to what it held when this entry began and the message says the new entry
    // was not taken. An entry genuinely cleared (Delete over the value) reads as 'empty', not as a refusal.
    const held = String((typed.current.stale ? value : typed.current.recorded) ?? '');
    const next = reading.status === 'ok' ? reading.text : refusal ? held : '';
    // The control is left holding the characters it could not read, and reports them as '' (badInput): the kept
    // value is written back, so the screen, the control and the record all say the same thing.
    if (refusal && field.current && field.current.value !== next) field.current.value = next;
    // The next character typed starts a fresh reading rather than extending a refusal.
    typed.current = reading.status === 'ok' ? typed.current : FRESH;
    if (entry.issue !== reading.message || entry.value !== next) setEntry({ issue: reading.message, value: next });
    if (next !== value) onChange(next);
  };
  return {
    issue: entry.issue,
    onChange: resolve,
    handlers: {
      onFocus: event => { field.current = event.target; typed.current = FRESH; },
      onPointerDown: event => { field.current = event.target; typed.current = FRESH; },
      onKeyDown: event => { if (RESTART_KEY.test(event.key) || event.ctrlKey || event.metaKey) typed.current = FRESH; },
      // An on-screen keyboard names no key, so a deletion is known by what it does. React calls this before onChange.
      onInput: event => { if (/^delete/.test(event.nativeEvent.inputType || '')) typed.current = FRESH; },
      // Scrolling over a focused number field would change the number, and with it a dose.
      onWheel: event => event.currentTarget.blur(),
      onBeforeInput: event => {
        field.current = event.target;
        // `recorded` is what the field held when this entry began: what a refusal of it leaves standing.
        if (typed.current.stale) typed.current = { base: event.target.value ?? '', typed: '', stale: false, recorded: value };
        typed.current = { ...typed.current, typed: typed.current.typed + (event.data ?? '') };
      },
      onBlurCapture: event => { field.current = event.target; resolve(event.target.value); }
    }
  };
}
