// One validated path from what a clinician types to the number the app computes with.
//
// A type="number" control does not report what it could not read. Chromium drops a decimal comma ("80,5"
// records 805), drops a second decimal point ("1.2.3" records 1.23) and drops Arabic-Indic or Devanagari
// digits altogether (the field is left blank) — each of them without setting validity.badInput, so the
// field's own "Not recorded" guard never fires and a dose can be computed from a number nobody wrote.
// Every numeric entry therefore reaches this reader as the text that was typed, kept by
// numeric-entry-control.js, and this reader — never the control — decides what the entry says.
//
// The decision has to be defensible to a clinician:
//   * Digits from any numeral system are folded to ASCII and accepted, never dropped.
//   * A comma followed by one or two digits can only be a decimal comma, because no convention groups
//     thousands by one or two digits, so it is read as one ("80,5" is 80.5).
//   * A comma followed by exactly three digits reads two ways: "1,500" is 1500 where the comma groups
//     and 1.5 where it separates the decimal. The field's own plausible range decides when exactly one
//     reading falls inside it. Where both readings are plausible, or neither is, the entry is REFUSED
//     and says so — the same answer the app already gives for a local clock time that occurs twice
//     (timestamp.js returns no instant and the occurrence picker asks which was recorded) rather than
//     choosing one. With no range given nothing narrows the two readings, so such an entry is refused.
//   * Anything else no number can be read from — two decimal points, a stray letter, an internal space,
//     a lone or trailing separator — is refused in the app's existing words, never silently reshaped.
// A dot is always a decimal point: "1.500" is 1.5 in the convention every field label and every range in
// the app states, and reading it as 1500 would refuse or rewrite the ordinary entry a clinician makes.

// Refusing and asking is safer than guessing, so both messages begin as the rest of the app does.
export const UNREADABLE_ENTRY = 'Not recorded: enter a number.';

// A decimal digit's value, read from the engine's own Unicode data rather than a table that would go out of
// date: Unicode writes each decimal-digit set (General_Category Nd) as ten consecutive code points from its
// zero, so the value is the number of digits below this one in its own set. A keypad set to Arabic-Indic (٠),
// Extended Arabic-Indic (۰), Devanagari (०), Bengali, Gurmukhi, Tamil, Thai, Lao, Tibetan, Burmese, Khmer,
// Mongolian, fullwidth or any other numerals therefore records the number instead of nothing. A few sets are
// written end to end with the one before them, the mathematical sets among them, and no keypad produces any
// of those: a digit from one has no readable value here and leaves the entry unreadable, which refuses it
// rather than guessing (tests/numeric-entry-2026-12-27.test.js holds the list to that).
const DIGIT = /\p{Nd}/u;
const digitValue = code => {
  if (!DIGIT.test(String.fromCodePoint(code))) return null;
  for (let value = 0; value < 10; value += 1) if (!DIGIT.test(String.fromCodePoint(code - value - 1))) return value;
  return null;
};

// Every decimal digit as its ASCII digit; every other character unchanged.
export function foldNumericDigits(text) {
  let folded = '';
  for (const character of String(text ?? '')) {
    const value = digitValue(character.codePointAt(0));
    folded += value === null ? character : String(value);
  }
  return folded;
}

// Only the digits of an entry, used to tell a control that dropped a separator (the digits survive, in
// order) from one that recorded something else entirely.
export const entryDigits = text => foldNumericDigits(text).replace(/\D+/g, '');

// Marks and separators an Arabic, Persian or fullwidth keypad writes for the same three characters a
// number is read from. Bidirectional marks carry no value at all and are removed.
// Written as code points, and the classes built from them, because the bundler emits a literal character
// for an escape in a string or a regular expression; the font-subset check would then ask the shipped faces
// for glyphs no screen ever needs, since these are keypad separators the reader folds away, never drawn text.
const PUNCTUATION = new Map([
  [0x066B, '.'], [0xFF0E, '.'],
  [0x066C, ','], [0xFF0C, ','], [0x060C, ','],
  [0x2212, '-'], [0x2012, '-'], [0x2013, '-'], [0x2014, '-'], [0x2015, '-'], [0xFF0D, '-']
].map(([code, plain]) => [String.fromCharCode(code), plain]));
const characterClass = (...ranges) => new RegExp(`[${ranges
  .map(range => Array.isArray(range)
    ? `${String.fromCharCode(range[0])}-${String.fromCharCode(range[1])}`
    : String.fromCharCode(range)).join('')}]`, 'g');
const INVISIBLE = characterClass([0x200B, 0x200F], 0x061C, [0x2066, 0x2069], 0xFEFF);
const SEPARATORS = characterClass(0x060C, 0x066B, 0x066C, [0x2012, 0x2015], 0x2212, 0xFF0C, 0xFF0D, 0xFF0E);
// What src/reviewed-number.js, and so every calculation in the app, already reads.
const PLAIN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
// An unambiguous grouped integer: two or more three-digit groups, which no convention reads as a decimal.
const GROUPED = /^-?\d{1,3}(?:,\d{3}){2,}$/;
const ONE_COMMA = /^(-?)(\d+),(\d{1,3})$/;

const normalise = text => foldNumericDigits(String(text ?? '').replace(INVISIBLE, ''))
  .replace(SEPARATORS, character => PUNCTUATION.get(character))
  .trim()
  .replace(/^\+/, '');

// The range in which the field uses the entry, as [min, max, min excluded, whole numbers only]
// ([min, max, above, whole], as entryIssue in src/calculator-inputs.js takes it) or as { min, max, integer }. Undefined means nothing is known,
// so nothing can narrow two readings of a comma.
function rangeBounds(range) {
  if (Array.isArray(range)) return range;
  if (!range || typeof range !== 'object') return null;
  const { min, max, integer } = range;
  if (min === undefined && max === undefined && !integer) return null;
  return [min === undefined || min === null || min === '' ? -Infinity : Number(min), max === undefined || max === null || max === '' ? Infinity : Number(max), undefined, Boolean(integer)];
}

// The same test entryIssue applies to a recorded entry, so a reading this reader accepts is one the field
// would also accept, and a reading it rejects is one the field would have flagged out of range anyway.
function plausible(number, range) {
  const bounds = rangeBounds(range);
  if (!bounds) return true;
  const [min = -Infinity, max = Infinity, above, whole] = bounds;
  return (above ? number > min : number >= min) && number <= max && (!whole || Number.isInteger(number));
}

const refused = () => ({ status: 'unreadable', value: null, text: '', message: UNREADABLE_ENTRY });
const read = (value, text) => ({ status: 'ok', value, text, message: undefined });

/**
 * Read a numeric entry as written.
 * @param text the characters the clinician typed, in any numeral system
 * @param range the field's own plausible range, which decides a genuinely two-way comma
 * @returns status 'empty' (nothing entered), 'ok' (value and the canonical ASCII text to record),
 *   'ambiguous' or 'unreadable' (nothing is recorded and `message` says why)
 */
export function readNumericEntry(text, { range } = {}) {
  if (String(text ?? '').trim() === '') return { status: 'empty', value: null, text: '', message: undefined };
  const entry = normalise(text);
  if (entry === '') return { status: 'empty', value: null, text: '', message: undefined };
  // Already a number this app reads: kept character for character, so an entry still being typed ("80.",
  // "1.50") is not rewritten under the caret.
  if (PLAIN.test(entry)) {
    const value = Number(entry);
    return Number.isFinite(value) ? read(value, entry) : refused();
  }
  if (GROUPED.test(entry)) {
    const joined = entry.replace(/,/g, '');
    const value = Number(joined);
    if (Number.isFinite(value)) return read(value, joined);
  }
  const comma = ONE_COMMA.exec(entry);
  if (comma) {
    const [, sign, whole, fraction] = comma;
    const decimalText = `${sign}${whole}.${fraction}`, decimal = Number(decimalText);
    // Grouping is by three digits from a one-to-three-digit lead; anything else has no grouped reading.
    const groups = fraction.length === 3 && /^\d{1,3}$/.test(whole) ? `${sign}${whole}${fraction}` : null;
    const grouped = groups === null ? null : Number(groups);
    if (!Number.isFinite(decimal)) return refused();
    if (grouped === null) return read(decimal, decimalText);
    const readings = [[grouped, groups], [decimal, decimalText]].filter(([value]) => plausible(value, range));
    if (readings.length === 1) return read(readings[0][0], readings[0][1]);
    return {
      status: 'ambiguous',
      value: null,
      text: '',
      message: `Not recorded: "${entry}" reads as ${grouped} or as ${decimal}. Enter it with a decimal point, or with no thousands separator.`
    };
  }
  return refused();
}
