import React from 'react';
import { localTimestamp } from '../encounter-timeline.js';
import { readTyped } from '../typed-date-time.js';
import TimestampOccurrence from './TimestampOccurrence.jsx';
import TimestampNowButton from './TimestampNowButton.jsx';

// While a number is typed, results and cautions keep their last settled content, on screen and in their live regions: the
// 7 of 71 is not a child and the 1 of 142 not a low glucose.
export const Typing = React.createContext(false);
function useSettled(value) {
  const typing = React.useContext(Typing), settled = React.useRef(value);
  if (!typing) settled.current = value;
  return settled.current;
}
export const Settled = ({ children }) => useSettled(children);

// An entry typed only in part ("06:15" without AM or PM, "82kg") has no value and fires no change event, so the field is
// checked on leaving it.
const EXPECTED = { number: 'a number', date: 'month, day and year', time: 'hours, minutes and AM or PM', 'datetime-local': 'the full date, and the time with AM or PM' };
// Shared with the worksheet fields (SupplementaryCalculators.jsx), so a number no control can read ("2e", "-")
// names itself there in the same words, rather than being dropped in silence. `issue` is the message, which an
// entry that did record a value never shows.
export function usePartialEntry(type) {
  const [partial, setPartial] = React.useState(false);
  return { partial, setPartial, issue: partial ? `Not recorded: enter ${EXPECTED[type]}.` : undefined };
}

// error (number fields the Encounter range-checks, encounter-inputs.js): undefined when nothing is entered, false
// for an entry the Encounter uses, else the message shown under the input. It is announced because the element
// carries role="alert" from its FIRST render: a role attached to a node that already holds its text produces no
// announcement at all, so an entry rejected while the clinician was still typing (the shared reader names a
// number it cannot read as soon as the control reports it, src/clinical/numeric-entry-control.js) and a number
// outside the field's range were both refused in complete silence. aria-invalid is set either way because
// Chromium reports a native min/max as invalid, and some are narrower than the Encounter's own range (glucose min 1).
// A one-line text field also carries a copy of its value for paper. A text input clips at its own box, so a chief
// complaint longer than the box reached the printer cut off mid-word, with nothing to say the rest had been dropped —
// the same loss a text area makes across a page break. Only `text`: a date, time or number control renders its value
// in the browser's own formatting, which a copy of the stored value would not match.
//
// `data-filled` marks a control that holds something. Nothing on screen reads it: it is there so that paper can.
// A collapsed Encounter section prints as its heading and nothing else, which is the page a blank encounter prints —
// and a reload closes every section again while the values stay in state and still reach the generated note, so a
// restored encounter printed its entries away in silence. The print block in design/shell.css opens a collapsed
// section that holds one of these, and leaves a section that holds nothing collapsed, so the paper grows only by
// what was actually entered.
export function Field({ label, value, onChange, options, type = 'text', error, ...props }) {
  const hint = React.useId(), { setPartial, issue: unreadable } = usePartialEntry(type), typed = React.useRef({ text: '', before: '' });
  const dated = /date|time/.test(type), read = ({ value: now }) => {
    if (!dated) return {};
    const { text, before, unread, next } = typed.current, result = readTyped(type, text, before, next ? '' : now);
    // An entry that could not be read stays unrecorded until the field changes.
    return result.value === undefined && now && unread === now ? { value: '' } : result;
  };
  // What was typed so far takes effect before a correction, a step back, the browser's picker or the next entry.
  const restart = ({ target }) => {
    const { value: meant } = read(target);
    if (meant && meant !== target.value) onChange(meant);
    // A part that was cleared leaves no value: the last one still tells which parts change.
    typed.current = { text: '', before: meant || target.value || typed.current.before, unread: meant === '' ? target.value : undefined };
  };
  const leave = ({ target }) => {
    const { value: meant } = read(target);
    setPartial(meant === '' || target.validity.badInput);
    if (meant !== undefined && meant !== target.value) onChange(meant);
    typed.current = { text: '', before: meant ?? target.value };
  };
  const press = e => {
    const { key, target } = e, { text, done } = typed.current, digit = /\d/.test(key);
    if (key === 'Enter') leave(e);
    // Inside an entry a space separates; elsewhere it opens the browser's picker, which would swallow the A of "06:15 AM".
    else if (/^(?:Backspace|Delete|Home|End|Page|F4|Arrow(?:Left|Up|Down))/.test(key) || key === 'Tab' && e.shiftKey || key === ' ' && !/[^\t]$/.test(text)) restart(e);
    else if (e.altKey || e.ctrlKey || e.metaKey) return;
    else if (key === 'Tab' || key === 'ArrowRight') typed.current.text += '\t';
    else if (key.length === 1) {
      // Digits after a finished entry are its seconds or the next entry. The browser would write them into a part of the
      // finished one ("13300" as 13:00), so it no longer gets them; they count once they are a whole entry.
      if (done && digit && !/:\d?$/.test(text)) { restart(e); typed.current.next = true; } else if (done && /[ap]/i.test(key) && /[ap]/i.test(text)) restart(e);
      typed.current.text += key;
      if (key === ' ' || done && digit || typed.current.next) e.preventDefault();
      const { value: meant, final } = read(target);
      if (!final) return;
      e.preventDefault(); typed.current.done = final === true; setPartial(false);
      if (meant !== undefined) onChange(meant);
    }
  };
  const displayed = type === 'datetime-local' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value || '') && Number.isFinite(Date.parse(value)) ? localTimestamp(Date.parse(value)) : value;
  // Times show to the minute even where "Now" stored seconds: beside a seconds part the browser takes the A of a typed
  // "0615AM" for seconds, so the time stays incomplete or keeps its PM.
  const shown = type.includes('time') ? String(displayed ?? '').replace(/(\d{2}:\d{2}):\d{2}(?:\.\d+)?$/, '$1') : displayed ?? '';
  const issue = useSettled(unreadable && !value ? unreadable : error);
  const control = <label className="workspace-field"><span>{label}</span>{options ? <select aria-label={label} data-filled={(value ?? '') !== '' || undefined} value={value ?? ''} onChange={e => onChange(e.target.value)} {...props}>{options.map(([v, text]) => <option key={String(v)} value={v}>{text}</option>)}</select> : <input aria-label={label} aria-invalid={issue === undefined ? undefined : Boolean(issue)} data-filled={shown !== '' || undefined} value={shown} type={type} data-empty={!shown && ['date', 'time', 'datetime-local'].includes(type) || undefined} onChange={({ target }) => { if (target.value && !/\d/.test(typed.current.text)) typed.current.before = target.value; setPartial(false); onChange(target.value); }} onBlur={EXPECTED[type] && leave} {...(dated && { onFocus: ({ target }) => { typed.current = { text: '', before: target.value }; }, onPointerDown: restart, onKeyDown: press })} {...props} aria-describedby={[props['aria-describedby'], issue && hint].filter(Boolean).join(' ') || undefined} />}{!options && type === 'text' && <span className="print-copy" aria-hidden="true">{shown}</span>}{issue && <small id={hint} role="alert" className="field-error">{issue}</small>}</label>;
  return type === 'datetime-local' ? <div>{control}<TimestampOccurrence label={label} value={displayed} instant={value} onChange={instant => onChange(instant || displayed)} /></div> : control;
}
// A narrative field, and beside it a copy of what it holds for paper alone. Chrome fragments a text area's inner box
// without honouring its line boxes: a text area that crosses a page break prints a band of cut glyph tops at the foot
// of the page and draws the same line again above the next page's top margin, so a history or a monitoring record
// long enough to cross one came out of the printer garbled. The copy is an ordinary block, fragments between lines,
// and is display:none on screen (shell.css), where the text area is read instead — hence aria-hidden, so the text is
// announced once. shell.css hides the text area in print exactly where this copy follows it.
export const TextField = ({ label, value, onChange, id }) => <label className="workspace-field"><span>{label}</span><textarea id={id} aria-label={label} data-filled={(value || '') !== '' || undefined} rows={2} value={value || ''} onChange={e => onChange(e.target.value)} /><span className="print-copy" aria-hidden="true">{value || ''}</span></label>;
export function TimestampField({ label, value, onChange, shortcut }) {
  return <div className="timestamp-field"><Field label={label} value={value} type="datetime-local" onChange={onChange} /><TimestampNowButton label={shortcut} hasValue={Boolean(value)} onUseNow={instant => onChange(new Date(instant).toISOString())} /></div>;
}
