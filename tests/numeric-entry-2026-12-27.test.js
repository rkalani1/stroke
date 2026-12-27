// The one reader every numeric field goes through (NUM-01, NUM-02, NUM-05, NUM-08), synthetic data only.
//
// The reader decides what a typed entry says; the control no longer has the last word on it. What is held
// here is the decision itself: a decimal comma that can only be read one way is read, a comma that reads two
// ways is refused unless the field's own range leaves one reading, other numeral systems are accepted, and a
// malformed entry is refused in the app's existing words. Each expectation is the number a clinician wrote.
import { describe, expect, it } from 'vitest';
import { UNREADABLE_ENTRY, entryDigits, foldNumericDigits, readNumericEntry } from '../src/clinical/numeric-entry.js';
import { entrySource } from '../src/clinical/numeric-entry-control.js';
import { reviewedNumber } from '../src/reviewed-number.js';
import { ENTRY_RANGES, entryIssue } from '../src/encounter-inputs.js';
import { buildSummary, newEncounter, updateEncounter } from '../src/workspace-state.js';
import { weightEntryKg } from '../src/clinical/weight-entry.js';

const read = (text, range) => readNumericEntry(text, { range });

describe('an entry already written as a number is kept exactly as written', () => {
  it.each(['0', '7', '80', '80.5', '1.2', '0.25', '.5', '-3', '80.', '1.50', '176.37', '1e3'])('%s', text => {
    const reading = read(text, ENTRY_RANGES.glucose);
    expect(reading.status).toBe('ok');
    expect(reading.text).toBe(text.replace(/^\+/, ''));
    expect(reading.value).toBe(Number(text));
    // The canonical text is what the rest of the app parses, unchanged.
    expect(reviewedNumber(reading.text)).toBe(Number(text));
  });

  it('leaves an entry still being typed alone, so it is not rewritten under the caret', () => {
    expect(read('80.').text).toBe('80.');
    expect(read('1.50').text).toBe('1.50');
  });

  it('records nothing for an empty entry', () => {
    for (const text of ['', '   ', null, undefined]) expect(read(text).status).toBe('empty');
  });
});

describe('a comma a clinician can only have meant as a decimal point is read as one', () => {
  // One comma with one or two digits after it: no convention groups thousands by one or two digits, so there
  // is no second reading to weigh, whatever the field.
  it.each([
    ['80,5', 80.5], ['7,5', 7.5], ['25,5', 25.5], ['1,2', 1.2], ['9,5', 9.5], ['6,5', 6.5], ['0,25', 0.25], ['1,5', 1.5], ['2,5', 2.5]
  ])('%s is %s in every field', (text, value) => {
    for (const range of [undefined, ENTRY_RANGES.glucose, ENTRY_RANGES.inr, ENTRY_RANGES.creatinine, [0, 350, 1], ENTRY_RANGES.plateletCount]) {
      const reading = read(text, range);
      expect(reading.status, `${text} in ${JSON.stringify(range)}`).toBe('ok');
      expect(reading.value).toBe(value);
      expect(reviewedNumber(reading.text)).toBe(value);
    }
  });

  it('is the entry that used to defeat the note\'s own decimal-placement guard', () => {
    // 7,5 kg recorded as 75 kg is a tenfold tenecteplase overdose, and 75 kg is exactly the figure the note's
    // "below 30 kg" caution cannot see. Read as 7.5 the caution fires again.
    expect(read('7,5', [0, 350, 1]).value).toBe(7.5);
    expect(read('80,5', [0, 350, 1]).value).toBe(80.5);
  });

  it('is also read when it arrives in another numeral system', () => {
    expect(read('\u0668\u0660,\u0665', [0, 350, 1]).value).toBe(80.5);
    expect(read('\u096f\u0966,\u096b', [0, 350, 1]).value).toBe(90.5);
    // The Arabic decimal and thousands separators stand for the same two characters.
    expect(read('\u0668\u0660\u066b\u0665', [0, 350, 1]).value).toBe(80.5);
  });
});

describe('a comma that reads two ways is refused, never guessed', () => {
  // "1,500" is 1500 where the comma groups and 1.5 where it separates the decimal. Only the field's own
  // plausible range can leave one reading standing, and where it leaves both or neither the app says so,
  // as it does for a local clock time that occurs twice.
  it('refuses it where both readings are plausible', () => {
    for (const range of [undefined, ENTRY_RANGES.glucose, ENTRY_RANGES.plateletCount, ENTRY_RANGES.coreVolume]) {
      const reading = read('1,500', range);
      expect(reading.status, JSON.stringify(range)).toBe('ambiguous');
      expect(reading.value).toBeNull();
      expect(reading.text).toBe('');
      expect(reading.message).toBe('Not recorded: "1,500" reads as 1500 or as 1.5. Enter it with a decimal point, or with no thousands separator.');
    }
  });

  it('reads it where the field leaves exactly one reading', () => {
    // A weight of 1500 kg is outside the range the dose arithmetic and the note read, so 1.5 kg is the only
    // reading left; it is then flagged as implausibly low by the note's own guard rather than dosed from.
    expect(read('1,500', [0, 350, 1])).toMatchObject({ status: 'ok', value: 1.5 });
    // A whole-number score has no fractional reading, so only the grouped one survives — and that one is then
    // named out of range by the field, which is the message the clinician needs.
    expect(read('1,500', ENTRY_RANGES.aspects).status).toBe('ambiguous');
    expect(read('1,200', [0, 2000, 0, 1])).toMatchObject({ status: 'ok', value: 1200 });
  });

  it('refuses it where neither reading is plausible', () => {
    // A temperature of 1.5 °F and one of 1500 °F are both outside the range the note reads, so neither
    // reading stands and the entry is refused rather than recorded as either.
    expect(read('1,500', ENTRY_RANGES.temperature).status).toBe('ambiguous');
  });

  it('reads it where only one reading is plausible, and says which readings it weighed', () => {
    // PT in seconds tops out at 300, so 1500 cannot be meant and 1.5 s is the reading left; it is then named
    // out of range by the field's own check rather than used.
    expect(read('1,500', ENTRY_RANGES.pt)).toMatchObject({ status: 'ok', value: 1.5 });
    // A whole-number score has no fractional reading, so 9,000 can only be the grouped 9000 — out of range.
    expect(read('9,000', [0, 10, 0, 1])).toMatchObject({ status: 'ok', value: 9 });
  });

  it('reads two or more groups, which no convention writes as a decimal', () => {
    expect(read('1,234,567')).toMatchObject({ status: 'ok', value: 1234567, text: '1234567' });
  });
});

describe('a malformed entry is refused with a message, never silently reshaped', () => {
  it.each([
    ['1.2.3', 'a second decimal point, which the control swallowed into 1.23'],
    ['2e', 'an exponent with no digits'],
    ['-', 'a lone sign'],
    ['.', 'a lone decimal point'],
    [',', 'a lone comma'],
    ['80,', 'a trailing comma'],
    [',5', 'a leading comma'],
    ['1,5000', 'four digits after a comma, which no convention writes'],
    ['1,23,456', 'groups no convention writes'],
    ['80 5', 'an internal space'],
    ['12kg', 'a unit'],
    ['abc', 'letters']
  ])('%s (%s)', text => {
    const reading = read(text, ENTRY_RANGES.creatinine);
    expect(reading.status).toBe('unreadable');
    expect(reading.value).toBeNull();
    expect(reading.text).toBe('');
    expect(reading.message).toBe(UNREADABLE_ENTRY);
  });

  it('uses the words the app already uses for an entry no control could read', () => {
    expect(UNREADABLE_ENTRY).toBe('Not recorded: enter a number.');
  });
});

describe('digits from any numeral system are folded, never dropped', () => {
  it.each([
    ['\u0669\u0660', 90, 'Arabic-Indic'],
    ['\u0661\u0662\u0660', 120, 'Arabic-Indic'],
    ['\u096f\u0966', 90, 'Devanagari'],
    ['\u06f8\u06f0', 80, 'Extended Arabic-Indic'],
    ['\u09ea\u09eb', 45, 'Bengali'],
    ['\u0e55\u0e50', 50, 'Thai'],
    ['\uff18\uff10', 80, 'Fullwidth']
  ])('%s is %i (%s)', (text, value) => {
    expect(read(text, ENTRY_RANGES.glucose)).toMatchObject({ status: 'ok', value });
  });

  it('folds every decimal digit set this engine knows, and refuses the few it cannot read', () => {
    // Each decimal-digit set is ten consecutive Nd code points from its zero. Where a set starts a run, its zero
    // can be told from the set before it and every digit folds. Where sets are written end to end — the five
    // mathematical sets, and one more block in this engine's Unicode data — only the first can; the rest are
    // refused, never misread. No numeral system a keypad produces is among those.
    const runs = [];
    for (let code = 0; code <= 0x1FFFF; code += 1) {
      if (!/\p{Nd}/u.test(String.fromCodePoint(code))) continue;
      if (code === 0 || !/\p{Nd}/u.test(String.fromCodePoint(code - 1))) runs.push(code);
    }
    expect(runs.length).toBeGreaterThan(60);
    const refused = [];
    for (const start of runs) {
      for (let zero = start; /\p{Nd}/u.test(String.fromCodePoint(zero)); zero += 10) {
        const digits = Array.from({ length: 10 }, (_, offset) => String.fromCodePoint(zero + offset)).join('');
        if (zero === start) expect(foldNumericDigits(digits), `U+${zero.toString(16)}`).toBe('0123456789');
        else { refused.push(zero); expect(readNumericEntry(digits).status, `U+${zero.toString(16)}`).toBe('unreadable'); }
      }
    }
    // Only sets that follow another with no gap, and only in the mathematical and one further block.
    expect(refused.every(zero => zero >= 0x10000)).toBe(true);
    expect(refused.length).toBeLessThan(8);
    // The numeral systems a keypad actually produces all start their own run, so none of them is refused.
    for (const zero of [0x0030, 0x0660, 0x06F0, 0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66, 0x0E50, 0x0ED0, 0x0F20, 0x1040, 0x17E0, 0x1810, 0xFF10]) {
      expect(refused).not.toContain(zero);
      expect(foldNumericDigits(String.fromCodePoint(zero + 9)), `U+${zero.toString(16)}`).toBe('9');
    }
  });

  it('removes the bidirectional marks an Arabic keypad writes beside them', () => {
    expect(read('\u200f\u0669\u0660\u200e', ENTRY_RANGES.glucose)).toMatchObject({ status: 'ok', value: 90 });
  });

  it('reads only the digits of an entry, for comparing it with what a control recorded', () => {
    expect(entryDigits('80,5')).toBe('805');
    expect(entryDigits('\u0669\u0660')).toBe('90');
    expect(entryDigits('')).toBe('');
  });
});

describe('a reading the field would refuse is still named by the field, not hidden by the reader', () => {
  // The reader decides what the entry says; the range check decides whether the field can use it. A comma
  // entry outside the range therefore reaches the clinician as an out-of-range message, which names the range.
  it('leaves an out-of-range decimal to the range message', () => {
    expect(read('0,5', ENTRY_RANGES.aspects)).toMatchObject({ status: 'ok', value: 0.5 });
    expect(entryIssue('0.5', ENTRY_RANGES.aspects)).toBe('Out of range: enter a whole number 0–10.');
  });
});

describe('what the entry is read from, when the control and the keystrokes disagree', () => {
  const source = (base, typed, control, stale = false) => entrySource({ base, typed, stale }, control);

  it('trusts the typed entry when the control kept its digits and dropped a separator', () => {
    expect(source('', '80,5', '805')).toBe('80,5');
    expect(source('80', ',5', '805')).toBe('80,5');
    expect(source('', '1.2.3', '1.23')).toBe('1.2.3');
  });

  it('trusts the typed entry when the control recorded nothing at all', () => {
    expect(source('', '\u0669\u0660', '')).toBe('\u0669\u0660');
    expect(source('', '2e', '')).toBe('2e');
    // A selection replaced: only what was typed over it describes the entry.
    expect(source('80.5', '\u0669\u0660', '')).toBe('\u0669\u0660');
  });

  it('trusts what was typed over a replaced selection', () => {
    expect(source('80', '7,5', '75')).toBe('7,5');
  });

  it('falls back to the control where neither reading of the keystrokes matches it', () => {
    // The caret moved inside the field, so an append-only record of the keystrokes is no longer the entry.
    expect(source('805', ',', '805')).toBe('805,');
    expect(source('80', '9', '890')).toBe('890');
  });

  it('falls back to the control where the control holds a separator the keystrokes cannot see', () => {
    // After backspacing "80.5" to "80." the control reports "80", so the next digit records as base "80" plus
    // "3" — the same digits as the control's "80.3", and the wrong number. The control knows about the point.
    expect(source('80', '3', '80.3')).toBe('80.3');
    expect(source('1', '5', '1.5')).toBe('1.5');
  });

  it('still trusts the typed entry while the field shows the point it read a comma as', () => {
    // After "1,5" the field shows 1.5. The next digits must still be read against the comma that was typed,
    // or the entry stops looking like the two-way "1,500" and is recorded as 1.5 without a word.
    expect(source('', '1,50', '1.50')).toBe('1,50');
    expect(source('', '1,500', '1.500')).toBe('1,500');
  });

  it('uses the control alone once an edit has started the reading again', () => {
    expect(source('80', ',5', '805', true)).toBe('805');
  });
});

describe('the reading reaches the note, so its own guards see the number that was written', () => {
  const WEIGHT_RANGE = [0, 350, 1];
  const noteFor = text => {
    const reading = readNumericEntry(text, { range: WEIGHT_RANGE });
    const state = updateEncounter(newEncounter(), previous => ({ ...previous, note: { ...previous.note, diagnosisCategory: 'ischemic', age: '70', sex: 'M', weight: reading.text }, drug: 'TNK' }));
    return buildSummary(state, new Date('2026-12-27T14:00:00').getTime());
  };

  it('lets the note\'s decimal-placement guard fire on the weight 7,5 was meant to be', () => {
    // 7,5 recorded as 75 kg is the one entry the guard could not see, because 75 kg is a plausible adult weight.
    expect(noteFor('7,5')).toContain('7.5 kg [below 30 kg; implausible for adult dosing, confirm kilograms and decimal placement]');
    expect(noteFor('75')).not.toContain('below 30 kg');
  });

  it('records no weight at all for an entry it refused, rather than one nobody wrote', () => {
    expect(noteFor('1.2.3')).not.toMatch(/Wt: \d/);
  });
});

describe('the kilogram and pound paths round-trip', () => {
  it('records the kilograms a pound figure the app itself displays converts back to', () => {
    // 80 kg is displayed as 176.37 lb; accepting that figure used to record 80.000086 kg, which the worksheets
    // printed verbatim while the field said 176.37 and the note said 80.
    expect(weightEntryKg('176.37', 'lb')).toBe('80');
    expect(weightEntryKg('150', 'lb')).toBe('68.039');
    expect(weightEntryKg('1', 'lb')).toBe('0.454');
    expect(weightEntryKg('', 'lb')).toBe('');
    expect(weightEntryKg('2e', 'lb')).toBe('');
  });

  it('leaves a kilogram entry exactly as the clinician wrote it', () => {
    expect(weightEntryKg('80.0005', 'kg')).toBe('80.0005');
    expect(weightEntryKg('80', 'kg')).toBe('80');
  });
});
