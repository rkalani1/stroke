// What was typed into a date or time field, read as a whole. The browser fills the field part by part and misreads what
// clinicians type, without a message: in a 12-hour field "2359" over an evening time becomes 14:35, "0005" 12:05 PM and
// "1:02 AM" 10:02, "1/5/2026" becomes 12/20/0026, and Tab after "06" skips the minutes. The rule here: list every way to
// read the text as parts of the field in turn. The browser's value stays if it is one of them. Else the only complete
// reading counts. Else nothing is recorded, and the field says so.
const two = n => String(n).padStart(2, '0');
const FORM = { month: /^(?:0?[1-9]|1[0-2])$/, day: /^(?:0?[1-9]|[12]\d|3[01])$/, year: /^(?:(?:19|2[01])\d\d|\d\d)$/, hour: /^(?:[01]?\d|2[0-3])$/, minute: /^[0-5]?\d$/, half: /^[ap]$/ };

// How the field writes dates and times: the order of day, month and year, and whether an hour needs AM or PM. The field can
// follow the region of the system where Intl follows the language of the browser, and a day read as a month is a wrong date
// without a message. So an unseen field is measured once: the parts float in one row, 100 px high for the day and 200 for
// the year; the month (400) and AM or PM (1000) start a new row. Where a browser has no such parts, Intl decides.
let local;
function measure() {
  const probe = globalThis.document?.createElement('div'), part = (...names) => names.map(name => `.typed-probe::-webkit-datetime-edit-${name}`).join();
  if (probe) {
    probe.innerHTML = `<style>${part('text', 'hour-field', 'minute-field')}{display:none}${part('day-field', 'year-field', 'month-field', 'ampm-field')}{float:left;height:100px}${part('year-field')}{height:200px}${part('month-field')}{height:400px;clear:left}${part('ampm-field')}{height:1000px;clear:left}</style><input class="typed-probe" type="datetime-local" tabindex="-1" aria-hidden="true" style="position:absolute;visibility:hidden;width:600px;height:auto">`;
    document.body.append(probe);
    const height = probe.lastChild.offsetHeight, order = { 4: ['month', 'day', 'year'], 5: ['day', 'month', 'year'], 6: ['year', 'month', 'day'] }[Math.floor(height % 1000 / 100)];
    probe.remove();
    if (order) return { order, hour12: height >= 1000 };
  }
  return {
    order: new Intl.DateTimeFormat().formatToParts(0).map(({ type }) => type).filter(type => ['day', 'month', 'year'].includes(type)),
    hour12: new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 !== false
  };
}

// Every way to read the text from part `at` on. A separator or a Tab ends a part; a colon stands before minutes, a slash or
// hyphen in a date. A Tab may also pass over parts, because the browser has moved on by itself after a full part. Digits in
// a row fill parts of two digits (a year has two or four); an odd number of them leaves one part, not the minutes, with a
// single digit. Loose: a digit that cannot begin a longer part ("9" as the month) ends it too, as in the browser, and "125"
// may be 12 and 5.
function readings(text, field, at, last) {
  const { parts, hour12 } = field, joined = last !== undefined;
  const [gap] = text.match(/^[^\dap]*/), rest = text.slice(gap.length), [run] = rest.match(/^\d*/), found = [];
  if (!rest) return [{}];
  for (let i = at; i < (joined && gap.includes('\t') ? parts.length : Math.min(at + 1, parts.length)); i++) {
    const part = parts[i];
    if (gap.includes(':') && part !== 'minute' || /[/-]/.test(gap) && joined && parts.includes('day') && /minute|half/.test(part)) continue;
    for (const width of part === 'year' ? [4, 2] : part === 'half' ? [1] : [2, 1]) {
      const piece = rest.slice(0, width), after = rest.slice(width), next = { [part]: piece };
      if (piece.length < width || !FORM[part].test(piece)) continue;
      if (width === 1 && part === 'minute' && (run.length > 1 || joined && !gap)) {
        if (run.length > 1 || last < 10 || hour12 && last > 12 || /[\dap]/.test(after)) continue;
        next.loose = true;
      }
      if (width === 1 && /^\d/.test(after) && (run.length % 2 === 0 || piece === '0')) {
        if (!(part === 'month' && piece > 1 || part === 'day' && piece > 3)) continue;
        next.loose = true;
      }
      // Beside a time, such a year is this one or the next to it: "9", Tab, "11", Tab, "30" is no date, and "2130" no year.
      if (part === 'year' && (width === 2 || gap.includes('\t'))) next.near = true;
      // "6 PM" is six o'clock.
      if (part === 'hour' && piece > 0 && piece < 13 && /^[ .]?[ap]/.test(after)) found.push(...readings(after, field, parts.indexOf('half'), piece).map(more => ({ ...next, minute: '00', oclock: true, ...more })));
      found.push(...readings(after, field, i + 1, piece).map(more => ({ ...next, ...more })));
    }
  }
  return found;
}

// The value of a reading, with the parts not typed as they were before: undefined if it cannot be, '' if a part is missing.
function valueOf(typed, before, { dated, timed, hour12 }) {
  const [, ...date] = before.match(/^(\d+)-(\d\d)-(\d\d)/) || [], [, ...time] = before.match(/(\d\d):(\d\d)/) || [];
  const was = { year: date[0], month: date[1], day: date[2], hour: time[0], minute: time[1] }, { year, month, day, hour, minute } = { ...was, ...typed };
  let meant = '';
  if (dated) {
    const full = year?.length === 2 ? `20${year}` : year;
    if (timed && typed.near && was.year > 1900 && Math.abs(full - was.year) > 1) return undefined;
    if (!full || !month || !day) return '';
    meant = `${full}-${two(Number(month))}-${two(Number(day))}`;
    if (new Date(`${meant}T12:00`).getDate() !== Number(day)) return undefined;
  }
  if (timed) {
    const clock = typed.hour && (Number(hour) === 0 || hour > 12), pm = typed.half ? typed.half === 'p' : was.hour > 11;
    if (clock && typed.half && pm !== hour > 12) return undefined;
    // Without AM or PM the one shown stays.
    if (!hour || !minute || typed.hour && !clock && !typed.half && hour12 && !was.hour) return '';
    meant += `${dated ? 'T' : ''}${two(clock || typed.hour && !typed.half && !hour12 ? Number(hour) : hour % 12 + (pm ? 12 : 0))}:${two(minute)}`;
  }
  return meant;
}

// `before`: the field's last value when typing began. `now`: what the browser made of the keys. Returns { value, final }.
// value: undefined, keep the browser's; '', do not record; else what was meant. final: no key can change it, so the entry is
// finished and shown at once ('date': a time may follow).
export function readTyped(type, typed, before = '', now = '', { order, hour12 } = local ??= measure()) {
  // Seconds are not kept; the T of "2026-01-05T06:15" is a space.
  const text = typed.toLowerCase().replace(/(\d:\d\d):\d\d?(?!\d)/, '$1').replace(/(\d)t(\d)/, '$1 $2');
  // Words that the browser skips change the meaning: "Dec 24", "06:15 PST", "12 noon". "1815 hrs" is read.
  if (/[\dap]/.test(text) && /[b-gi-lnqtv-z]/.test(text)) return { value: now && '' };
  const dated = type !== 'time', timed = type !== 'date', hours = ['hour', 'minute'];
  // A year such as 0026 or 202606 is never meant.
  const misread = dated && now && !/^(?:19|2[01])\d\d-/.test(now);
  if (!/\d/.test(text)) return { value: misread ? '' : undefined };
  // "2026-01-05" names its own order.
  const dates = /^(?:19|2[01])\d\d[-/.]\d/.test(text) ? ['year', 'month', 'day'] : order;
  const parts = [...(dated ? dates : []), ...(timed ? [...hours, 'half'] : [])], field = { dated, timed, hour12, parts };
  const clock = ({ hour }) => hour?.length === 2 && (Number(hour) === 0 || hour > 12), sure = typed => !typed.oclock && (typed.half || clock(typed));
  const all = (typed, unit) => unit.every(part => typed[part]), none = (typed, unit) => !unit.some(part => typed[part]);
  // Each Tab before the first number leaves a part behind, unless a date with its full year or a sure time follows.
  const [{ length: from }] = text.match(/^\t*/), found = parts.flatMap((_, at) => readings(text, field, at).map(typed => ({ at, typed, value: valueOf(typed, before, field) })))
    .filter(({ at, typed, value }) => value !== undefined && (at >= from || (all(typed, order) ? typed.year.length === 4 : none(typed, order) && all(typed, hours)) && (none(typed, hours) || sure(typed))));
  const values = list => [...new Set(list.map(({ value }) => value))];
  // Nothing can follow. In a date-and-time field, "1420" and "14", Tab, "15" may go on to be the 14th.
  const final = ({ typed }) => {
    const open = dated && !typed.year && (/^[^:]*(?:19|2[01])$/.test(text) || /\d\t+\d/.test(text));
    return values(found).length === 1 && (typed.hour ? all(typed, hours) && typed.minute.length === 2 && Boolean(typed.half || clock(typed)) && !open : all(typed, order) && typed.year.length === 4 && (parts[0] !== 'year' || typed.day.length === 2) && (timed ? 'date' : true));
  };

  const [shown, was] = [now, before].map(value => { const [year, month, day] = value.slice(0, 10).split('-').map(Number); return { year, month, day }; });
  // Readings that a person could mean, without half a time.
  const sound = found.filter(({ typed, value }) => value && !typed.loose && typed.minute?.length !== 1 && (all(typed, hours) || none(typed, hours)));
  // Another one, with a year near the one before, and with a time where the browser wrote into the time.
  const wrote = !misread && now.slice(-5) !== before.slice(-5), rival = (value, unit) => sound.some(({ typed, value: other }) => other !== value && !none(typed, unit) && !(typed.year && was.year && Math.abs(other.slice(0, 4) - was.year) > 1) && !(dated && timed && now && wrote && none(typed, hours)));
  // 1. The browser's value is one of the readings. Parts not typed are as before, or, where nothing was complete before, as
  // shown. "105" may be January 5 or October 5, and "24" on the month February 4 or the 24th: then nothing is recorded.
  const held = now && !misread && found.find(({ typed, value }) => value === now || !before && valueOf(typed, now, field) === now);
  if (held) return values(found.filter(({ at }) => at === held.at && !/\t/.test(text))).length < 2 && !(held.typed.loose && rival(now, parts)) ? { final: final(held) } : { value: '' };
  // 2. Else the only reading with a whole date, a whole time or both. A day or month alone counts beside a whole time where
  // the browser has it too and changed nothing else of the date.
  const whole = sound.filter(({ typed }) => all(typed, order) || none(typed, order) || all(typed, hours) && !misread && order.every(part => typed[part] ? shown[part] % 100 === typed[part] % 100 : shown[part] === was[part]));
  // "130" typed into a date and time may be January 30. Where the browser has no value either, "6", Tab, "2025" may be a
  // date without its day; "1/5/26" is not.
  if (values(whole).length === 1 && (!dated || all(whole[0].typed, order) || !rival(whole[0].value, order))
    && (before || now || /[-/.]/.test(text) || !found.some(({ typed, value }) => typed.year?.length === 4 && !value))) return { value: whole[0].value, final: final(whole[0]) };
  // Only the year was typed, with two digits.
  return now ? { value: misread && /^\D*\d\d\D*$/.test(text) && /^00/.test(now) ? `20${now.slice(2)}` : '' } : {};
}
