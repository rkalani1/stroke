import React from 'react';
import { getEncounterDetailGroups, worksheetCautions } from '../encounter-details.js';
import { entryIssue } from '../encounter-inputs.js';
import { Field, TextField } from './Field.jsx';

function DetailField({ field, value, onChange }) {
  const id = `encounter-detail-${field.key}`;
  if (field.type === 'worksheet') return <div className="workspace-field">
    <span id={`${id}-label`}>{field.label}</span>
    <output aria-labelledby={`${id}-label`}>{field.result ? `${field.result.score}/${field.result.max}` : 'Incomplete / review required'}</output>
    {worksheetCautions(field.result).map(text => <p key={text} className="workspace-result" data-tone="caution">{text}</p>)}
    <a href={`#/tools/${field.calculator}`}>Open {field.name} worksheet</a>
  </div>;
  const props = { id, label: field.label, value, onChange };
  if (field.type === 'textarea') return <TextField {...props} />;
  if (field.type === 'select') return <Field {...props} options={[['', 'Not documented'], ...field.options]} />;
  // The same range the note checks (formatField in encounter-details.js).
  const error = field.type === 'number' ? entryIssue(value, [field.min, field.max, , field.step !== 'any']) : undefined;
  return <Field {...props} type={field.type} min={field.min} max={field.max} step={field.step} error={error} />;
}

// `notices` renders a group-specific prompt directly after that group's fields.
export default function EncounterDetails({ state, update, section, notices }) {
  const groups = getEncounterDetailGroups(state, section);
  const updateField = (key, value) => update(previous => ({ ...previous, details: { ...previous.details, [key]: value } }));
  return groups.map(group => <details className="workspace-details encounter-details" key={group.id} id={`encounter-details-${group.id}`}>
    <summary>{group.title}</summary>
    <div className="field-grid">{group.fields.map(field => <DetailField key={field.key} field={field}
      value={state.details?.[field.key]} onChange={value => updateField(field.key, value)} />)}</div>
    {notices?.[group.id] || null}
  </details>);
}
