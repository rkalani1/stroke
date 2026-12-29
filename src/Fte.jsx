import React, { useRef, useState } from 'react';
import { Field } from './components/Field.jsx';
import { useNumericEntry } from './clinical/numeric-entry-control.js';
import { FTE_FIELDS, fteEntryError, fteTotal } from './fte.js';

// Held in memory only, so moving to another tab and back keeps the entries and a reload clears them.
let kept = {};

function EffortField({ field, value, onChange }) {
  const { issue, onChange: record, handlers } = useNumericEntry({ value, onChange, range: [0, field.max] });
  return <Field label={field.label} type="number" min="0" max={field.max} step="any" inputMode="decimal" value={value} onChange={record} error={issue ?? fteEntryError(field, value)} {...handlers} {...(issue ? { 'aria-invalid': true } : null)} />;
}

export default function Fte() {
  const [entries, setEntries] = useState(kept), heading = useRef(null);
  const save = next => { kept = next; setEntries(next); };
  const total = fteTotal(entries), begun = Object.values(entries).some(value => value !== '');
  return <section className="tools-surface fte-surface">
    <header className="workspace-heading"><h1 ref={heading} tabIndex={-1}>FTE calculator</h1></header>
    <p className="workspace-help">Faculty effort for one year, using example departmental weights. For planning only; not official staffing or finance guidance.</p>
    <div className="field-grid">{FTE_FIELDS.map(field => <EffortField key={field.id} field={field} value={entries[field.id] ?? ''} onChange={value => save({ ...entries, [field.id]: value })} />)}</div>
    <p role="status" className="workspace-result" data-tone={total === null ? 'neutral' : 'value'}>{total !== null ? `Total FTE: ${total}%` : begun ? 'Total not shown: correct the marked entry.' : 'Enter effort to see the total.'}</p>
    {/* The button goes when pressed, so it passes focus on. */}
    {begun && <button type="button" className="workspace-secondary-action" onClick={() => { save({}); heading.current.focus(); }}>Clear entries</button>}
  </section>;
}
