import React, { useRef, useState } from 'react';
import SupplementaryCalculators, { useWideReadingPane } from './components/SupplementaryCalculators.jsx';
import { useReferenceData } from './reference-resource.js';
import { ENCOUNTER_TOOLS, matchesCalculatorSearch } from './calculator-utilities.js';
export { default as Fte } from './Fte.jsx';

export default function Tools(props) {
  const { data, failed, retry } = useReferenceData(props.version);
  if (failed) return <section className="tools-surface retirement-message" role="alert"><h1>Calculators unavailable</h1><p>The calculator download failed or is out of date, and this browser has no offline copy of this version. If offline, reconnect, then retry; Encounter entries stay in this session.</p><button className="workspace-secondary-action" onClick={retry}>Retry calculator download</button></section>;
  if (!data) return <p role="status">Loading calculators…</p>;
  return <CalculatorDirectory {...props} definitions={data.calculators} />;
}

export function CalculatorDirectory({ state, update, tool, definitions: calculatorDefinitions }) {
  const [search, setSearch] = useState({ tool, value:'' }), heading = useRef(null), input = useRef(null);
  // Reset before the new deep-link target is focused, including back navigation.
  if (search.tool !== tool) setSearch({ tool, value:'' });
  const query = search.tool === tool ? search.value : '';
  const setQuery = value => setSearch({ tool, value });
  const encounterTools = ENCOUNTER_TOOLS.filter(item => matchesCalculatorSearch(item, query));
  const resultCount = encounterTools.length + calculatorDefinitions.filter(item => matchesCalculatorSearch(item, query)).length;
  // Below the two-pane width a link to one worksheet lists only that one: it comes before the Encounter group.
  const wide = useWideReadingPane(), single = tool && !wide && !query.trim();
  const worksheets = <SupplementaryCalculators key="worksheets" state={state} update={update} tool={tool} query={query} definitions={calculatorDefinitions} />;
  return <section className="tools-surface">
    {/* All calculators and Clear search disappear when pressed, so each passes focus on. */}
    <header className="workspace-heading"><h1 ref={heading} tabIndex={-1}>Calculators</h1>
      {/* The count region is always rendered, so each change is announced. */}
      <p role="status" className="workspace-help">{query.trim() ? resultCount ? `${resultCount} calculator${resultCount === 1 ? '' : 's'} found.` : 'No calculators found.' : `${calculatorDefinitions.length} worksheets · ${ENCOUNTER_TOOLS.length} Encounter calculators`}</p>
      {tool && <a className="workspace-secondary-action" href="#/tools" onClick={() => heading.current.focus()}>All calculators</a>}
    </header>
    <div className="calculator-search"><label className="workspace-field"><span>Find a calculator</span><input ref={input} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or abbreviation" /></label>
      {query && <button type="button" className="workspace-secondary-action" onClick={() => { setQuery(''); input.current.focus(); }}>Clear search</button>}
    </div>
    {single && worksheets}
    {!resultCount && <p className="workspace-help">No match for “{query.trim()}”. Try a name or abbreviation, or clear the search.</p>}
    {query.trim() && !resultCount && <button type="button" className="workspace-secondary-action" onClick={() => window.dispatchEvent(new CustomEvent('search-everything', { detail: query }))}>Search everything</button>}
    <div hidden={!encounterTools.length}><h2>Encounter calculators</h2>
      <ul className="tool-links">{ENCOUNTER_TOOLS.map(item => <li key={item.id} hidden={!matchesCalculatorSearch(item, query)}><a href={`#/encounter/${item.id}`}>{item.name}</a></li>)}</ul>
    </div>
    {!single && worksheets}
  </section>;
}
