import React, { useEffect, useReducer, useRef, useState } from 'react';
import SupplementaryCalculators from './components/SupplementaryCalculators.jsx';
import { calculatorDefinitions } from './supplementary-calculator-definitions.js';
import { matchesCalculatorSearch } from './calculator-utilities.js';
import { newCalculatorState, hasCalculatorEntries, STALE_ENTRIES_MS } from './calculator-state.js';
export { default as Fte } from './Fte.jsx';

// Outlives this surface, which unmounts when another tab opens (calculator-state.js): the entries, when the first of
// them was made, and the worksheet left open.
let kept = { state: newCalculatorState(), at: 0 };
let opened;

export default function Tools({ tool, request, onNewPatient }) {
  const [held, setHeld] = useState(kept);
  const hold = next => setHeld(previous => (kept = next(previous)));
  // Dated from the first entry, not the last: a new entry says nothing about whose weight is already there.
  const update = updater => hold(previous => { const state = updater(previous.state); return { state, at: hasCalculatorEntries(state) ? previous.at || Date.now() : 0 }; });
  const reset = () => { hold(() => ({ state: newCalculatorState(), at: 0 })); onNewPatient?.(); };
  return <CalculatorDirectory state={held.state} update={update} onReset={reset} onSamePatient={() => hold(previous => ({ ...previous, at: Date.now() }))} enteredAt={held.at} opened={opened} onOpen={id => { opened = id; }} tool={tool} request={request} definitions={calculatorDefinitions} />;
}

// How long ago the first entry was made: read at every render, and at least once a minute or when the page is used again.
function useIdle(enteredAt) {
  const [, tick] = useReducer(count => count + 1, 0);
  useEffect(() => {
    const timer = setInterval(tick, 60000), events = ['focus', 'pageshow'];
    document.addEventListener('visibilitychange', tick); events.forEach(type => window.addEventListener(type, tick));
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); events.forEach(type => window.removeEventListener(type, tick)); };
  }, []);
  return Math.max(0, Date.now() - enteredAt);
}

export function CalculatorDirectory({ state, update, onReset, onSamePatient, enteredAt = 0, opened, onOpen, tool, request, definitions = calculatorDefinitions }) {
  const [search, setSearch] = useState({ tool, request, value:'' }), heading = useRef(null), input = useRef(null);
  // Reset before the new deep-link target is focused, including back navigation.
  if (search.tool !== tool || search.request !== request) setSearch({ tool, request, value:'' });
  const query = search.tool === tool && search.request === request ? search.value : '';
  const setQuery = value => setSearch({ tool, request, value });
  const resultCount = definitions.filter(item => matchesCalculatorSearch(item, query)).length;
  const idle = useIdle(enteredAt), stale = enteredAt > 0 && hasCalculatorEntries(state) && idle >= STALE_ENTRIES_MS;
  // A new patient remounts the worksheets, so a number no field could read goes with the rest.
  const [patient, setPatient] = useState(0);
  const startOver = () => { if (!window.confirm('Start a new patient? Every calculator and trial screener entry is cleared.')) return; onReset(); setQuery(''); setPatient(count => count + 1); heading.current.focus(); };
  // Shown at the top of the page and again beside each open result, where a dose is read. Whole hours, so it is
  // announced when it appears and not every minute.
  const warning = stale && `Entries from more than ${Math.floor(idle / 3600000)} hours ago are still here. Different patient?`;
  const samePatient = event => {
    const title = event.target.closest('.calc-card')?.querySelector('summary');
    if (title) title.focus({ preventScroll: true }); else heading.current.focus();
    onSamePatient();
  };
  const caution = stale && <div className="workspace-result calc-stale" data-tone="caution"><p>{warning}</p>
    <div className="calc-actions"><button type="button" className="workspace-secondary-action" onClick={startOver}>New patient</button><button type="button" className="workspace-secondary-action" onClick={samePatient}>Same patient</button></div></div>;
  return <section className="tools-surface">
    {/* All calculators and Clear search disappear when pressed, so each passes focus on. */}
    <header className="workspace-heading"><h1 ref={heading} tabIndex={-1}>Calculators</h1>
      {/* The count region is always rendered, so each change is announced. */}
      <p role="status" className="workspace-help">{query.trim() ? resultCount ? `${resultCount} calculator${resultCount === 1 ? '' : 's'} found.` : 'No calculators found.' : `${definitions.length} calculators`}</p>
      {tool && <a className="workspace-secondary-action" href="#/tools" onClick={() => heading.current.focus()}>All calculators</a>}
    </header>
    <p role="status" className="sr-only">{warning}</p>
    {caution}
    <div className="calc-patient"><p className="workspace-help">Age, sex, weight and height are shared by every calculator that asks for them. A reload clears all entries.</p>
      <button type="button" className="workspace-secondary-action" onClick={startOver}>New patient</button></div>
    <div className="calculator-search"><label className="workspace-field"><span>Find a calculator</span><input ref={input} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or abbreviation" /></label>
      {query && <button type="button" className="workspace-secondary-action" onClick={() => { setQuery(''); input.current.focus(); }}>Clear search</button>}
    </div>
    {!resultCount && <p className="workspace-help">No match for “{query.trim()}”. Try a name or abbreviation, or clear the search.</p>}
    {query.trim() && !resultCount && <button type="button" className="workspace-secondary-action" onClick={() => window.dispatchEvent(new CustomEvent('search-everything', { detail: query }))}>Search everything</button>}
    <SupplementaryCalculators key={patient} state={state} update={update} caution={caution} opened={opened} onOpen={onOpen} tool={tool} request={request} query={query} definitions={definitions} />
  </section>;
}
