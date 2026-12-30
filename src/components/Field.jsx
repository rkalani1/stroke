import React from 'react';

// An entry typed only in part ("82kg", "2e") has no value and fires no change event, so the field is checked on leaving it.
const EXPECTED = { number: 'a number' };
// `issue` is the message, which an entry that did record a value never shows.
export function usePartialEntry(type) {
  const [partial, setPartial] = React.useState(false);
  return { partial, setPartial, issue: partial ? `Not recorded: enter ${EXPECTED[type]}.` : undefined };
}

// error: undefined when nothing is entered, false for a usable entry, else the message shown under the input. It is
// announced because the element carries role="alert" from its first render: a role attached to a node that already
// holds its text produces no announcement.
export function Field({ label, value, onChange, type = 'text', error, ...props }) {
  const hint = React.useId(), { setPartial, issue: unreadable } = usePartialEntry(type), shown = value ?? '';
  const issue = unreadable && !value ? unreadable : error;
  return <label className="workspace-field"><span>{label}</span><input aria-label={label} aria-invalid={issue === undefined ? undefined : Boolean(issue)} value={shown} type={type}
    onChange={({ target }) => { setPartial(false); onChange(target.value); }} onBlur={EXPECTED[type] && (({ target }) => setPartial(target.validity.badInput))} {...props}
    aria-describedby={[props['aria-describedby'], issue && hint].filter(Boolean).join(' ') || undefined} />{issue && <small id={hint} role="alert" className="field-error">{issue}</small>}</label>;
}
