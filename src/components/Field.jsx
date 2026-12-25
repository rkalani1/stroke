import React from 'react';
import { localTimestamp } from '../encounter-timeline.js';
import TimestampOccurrence from './TimestampOccurrence.jsx';
import TimestampNowButton from './TimestampNowButton.jsx';

// A date or time typed only in part has no value, so nothing is stored; the field says so when it is left.
const INCOMPLETE = { date: 'Date incomplete; not recorded.', time: 'Time incomplete; not recorded. Enter hours, minutes and AM or PM.', 'datetime-local': 'Date or time incomplete; not recorded.' };

// error (number fields the Encounter range-checks, encounter-inputs.js): undefined when nothing is entered, false
// for an entry the Encounter uses, else the message shown under the input. aria-invalid is set either way because
// Chromium reports a native min/max as invalid, and some are narrower than the Encounter's own range (glucose min 1).
export function Field({ label, value, onChange, options, type = 'text', error, ...props }) {
  const hint = React.useId(), [partial, setPartial] = React.useState(false);
  const displayed = type === 'datetime-local' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value || '') && Number.isFinite(Date.parse(value)) ? localTimestamp(Date.parse(value)) : value;
  // Times show to the minute, even where "Set to now" stored seconds: beside a seconds part the browser takes the A of a
  // typed "0615AM" for seconds, and the time that stood there before keeps its PM.
  const shown = type.includes('time') ? String(displayed ?? '').replace(/(\d{2}:\d{2}):\d{2}(?:\.\d+)?$/, '$1') : displayed ?? '';
  const incomplete = partial && !value && INCOMPLETE[type], issue = incomplete || error;
  const control = <label className="workspace-field"><span>{label}</span>{options ? <select aria-label={label} value={value ?? ''} onChange={e => onChange(e.target.value)} {...props}>{options.map(([v, text]) => <option key={String(v)} value={v}>{text}</option>)}</select> : <input aria-label={label} aria-invalid={issue === undefined ? undefined : Boolean(issue)} value={shown} type={type} onChange={e => onChange(e.target.value)} onBlur={INCOMPLETE[type] && (e => setPartial(e.target.validity.badInput))} {...props} aria-describedby={[props['aria-describedby'], issue && hint].filter(Boolean).join(' ') || undefined} />}{issue && <small id={hint} role={incomplete ? 'alert' : undefined} className="field-error">{issue}</small>}</label>;
  return type === 'datetime-local' ? <div>{control}<TimestampOccurrence label={label} value={displayed} instant={value} onChange={instant => onChange(instant || displayed)} /></div> : control;
}
export function TimestampField({ label, value, onChange, shortcut }) {
  return <div><Field label={label} value={value} type="datetime-local" onChange={onChange} /><TimestampNowButton label={shortcut} hasValue={Boolean(value)} onUseNow={instant => onChange(new Date(instant).toISOString())} /></div>;
}
