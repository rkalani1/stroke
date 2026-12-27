import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReferenceData } from '../reference-resource.js';
import { buildSearchIndex, searchIndex, groupResults } from '../quick-search-index.js';
import { focusEncounterTarget } from '../encounter-overview.js';
import { revealProtocolTarget } from '../protocol-navigation.js';
import { SEARCH_TRIALS } from '../evidence/search-trials.js';

// Where to start before a search, or when nothing matches. A bare id is a quick-reference card of the current
// protocol tab.
const STARTS = [
  ['Dose by weight', 'qr-dose'], ['BP targets', 'qr-bp'], ['Reversal', 'qr-reversal'], ['Post-lytic sICH', 'qr-sich'], ['Angioedema', 'qr-angioedema'],
  ['IVT contraindications', '#/protocols/ischemic/contraindications'], ['EVT eligibility', '#/protocols/ischemic/evt'],
  ['NIHSS', '#/encounter/nihss'], ['ICH score', '#/encounter/ich-score'], ['ICH volume', '#/encounter/ich-volume'], ['Trial screener', '#/trials']
];
// The Trials database profiles, as the small projection in src/evidence/search-trials.js rather than
// the registry itself: these rows are a constant, so the memoized index keeps its identity across
// renders, and the first search no longer downloads the study criteria it never reads. Status leads
// the subtitle (the database's own label) so truncation never hides it; the full study name and
// bedside summary (population, condition, intervention) are searchable as body text so they rank
// below Evidence matches.
export { SEARCH_TRIALS };
const groupId = group => `qs-group-${group.toLowerCase().replace(/[^a-z]+/g, '-')}`;
// This dialog's own controls, in document order: the field, the Esc button, and the retry offered when the
// evidence index failed. Chromium's wrap for a modal <dialog> runs through the document body, so one Shift+Tab
// from the field (or two Tabs) left focus on nothing at all while the dialog stayed open and went on showing a
// highlighted row — and the three keys the footer promises answered nothing from there. The two portalled sheets
// wrap Tab themselves (use-dialog-chrome.js); this is the same ring. The option rows are deliberately outside it:
// they carry tabIndex -1, and the cursor over them moves with the arrow keys.
const TAB_STOPS = 'input, button, [href]:not([tabindex="-1"])';

// One search across navigation, protocols, calculators, evidence and trials.
// Results are links; selecting one only changes the route.
export default function QuickSearch({ open, onClose, version, trials = SEARCH_TRIALS, protocolSub = 'ischemic', onFocusEncounter = focusEncounterTarget, onOpenPage }) {
  const dialog = useRef(null), input = useRef(null), list = useRef(null), opener = useRef(null);
  const [query, setQuery] = useState(''), [active, setActive] = useState(-1), [expanded, setExpanded] = useState([]);
  // The previous search, offered as the first starting point; a pasted paragraph is not. It lives in this state only:
  // never stored, never in a URL.
  const [last, setLast] = useState('');
  // Each opening starts empty, or with the words that "Search everything" passes as `open`. The reset
  // happens while rendering the opening, so the field is already set when showModal focuses it; reset in
  // the effect, it could land after a first key typed at once and keep the previous query in front of it.
  const [shownOpen, setShownOpen] = useState(false);
  if (open !== shownOpen) {
    setShownOpen(open);
    if (open) { if (query.trim() && query.length < 60) setLast(query.trim()); setQuery(typeof open === 'string' ? open : ''); setActive(-1); setExpanded([]); }
  }
  const { data, failed, retry } = useReferenceData(version);
  // Evidence, studies and calculator worksheets come from the reference download.
  const indexNote = failed ? 'Evidence index unavailable: evidence, studies and calculator worksheets were not searched' : data ? '' : 'Evidence index still loading';
  const index = useMemo(() => buildSearchIndex({ ...(data || {}), trials }, { protocolSub }), [data, trials, protocolSub]);
  // groupResults caps what renders, so every match stays reachable through "Show N more".
  const results = useMemo(() => searchIndex(index, query, Infinity), [index, query]);
  // No record holds every word: these results hold the words named here.
  const closest = results[0]?.closest && `No exact match. Showing results for “${results[0].closest}”:`;
  const found = results.length > 0;
  const groups = useMemo(() => found ? groupResults(results, { expanded }) : [['Jump to', [...(last && !query.trim() ? [{ id: 'start-again', title: last, again: true }] : []), ...STARTS.map(([title, target]) => ({ id: `start-${target.replace(/\W+/g, '-')}`, title, href: target.startsWith('#') ? target : `#/protocols/${protocolSub}/${target}` }))]]], [results, expanded, protocolSub, last, query]);
  // Keyboard order follows the rendered order, including each group's "more" row.
  const flat = useMemo(() => groups.flatMap(([group, items, hidden]) => hidden ? [...items, { id: `more-${group}`, more: group, title: `Show ${hidden} more`, subtitle: group }] : items), [groups]);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      opener.current = document.activeElement;
      if (typeof node.showModal === 'function') node.showModal(); else node.setAttribute('open', '');
      requestAnimationFrame(() => input.current?.focus());
    }
    if (!open && node.open) { if (typeof node.close === 'function') node.close(); else node.removeAttribute('open'); }
  }, [open]);
  // Enter opens the best match, but no starting point until one is chosen with an arrow key.
  useEffect(() => { setActive(found ? 0 : -1); setExpanded([]); }, [open, query, found]);
  useEffect(() => { list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);
  const go = record => {
    if (!record) return;
    if (record.more) { setExpanded(value => [...value, record.more]); input.current?.focus(); return; }
    if (record.again) { setQuery(record.title); input.current?.focus(); return; }
    onClose();
    if (record.external) { window.open(record.href, '_blank', 'noopener,noreferrer'); return; }
    // Re-selecting the current route fires no hashchange: reveal a protocol target directly,
    // and replay the route change for other targets (an Encounter tool scrolls and focuses).
    // Encounter targets go through the app's hand-off so focus runs after the panel is
    // visible; wait for the dialog to close first, since closing returns focus to its opener.
    if (record.focus) { requestAnimationFrame(() => requestAnimationFrame(() => onFocusEncounter(record.focus))); return; }
    const here = location.hash === record.href, target = here && record.href.match(/^#\/protocols\/[a-z]+\/([a-z-]+)$/)?.[1];
    if (target) { requestAnimationFrame(() => revealProtocolTarget(target)); return; }
    onOpenPage?.(opener.current);
    if (here) requestAnimationFrame(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
    else location.hash = record.href;
  };
  const wrapTab = event => {
    const stops = dialog.current ? [...dialog.current.querySelectorAll(TAB_STOPS)] : [];
    if (!stops.length) return;
    const first = stops[0], last = stops[stops.length - 1], here = document.activeElement;
    if (!stops.includes(here)) { event.preventDefault(); first.focus(); }
    else if (event.shiftKey && here === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && here === last) { event.preventDefault(); first.focus(); }
  };
  // Attached to the dialog rather than to the field, so the cursor the footer describes answers from every stop
  // the dialog offers. Enter stays with the control that holds it (Esc, or the evidence retry); from the field it
  // opens the highlighted row.
  const onKeyDown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); return; }
    if (event.key === 'Tab') { wrapTab(event); return; }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(value => Math.min(value + 1, flat.length - 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive(value => Math.max(value - 1, 0)); }
    if (event.key === 'Enter' && flat[active] && !event.target.closest?.('button, [href]')) { event.preventDefault(); go(flat[active]); }
  };
  // One cursor over the list. The combobox owns it (aria-activedescendant, aria-selected and the highlight all name the
  // same row), so the options are not Tab stops as well: a Tab that moved DOM focus to one row while the ARIA state and
  // the highlight stayed on another left two rows reading as current. Tab goes input -> close; the footer's arrow model
  // is the only way through the results, and a mouse or a programmatic focus still reaches each anchor.
  const option = (record, index) => <a key={record.id} id={`qs-${record.id}`} className="quick-search__option" role="option" tabIndex={-1} aria-selected={index === active} data-active={index === active} data-more={record.more ? '' : undefined} href={record.href || '#'} target={record.external ? '_blank' : undefined} rel={record.external ? 'noopener noreferrer' : undefined} onMouseMove={() => setActive(index)} onClick={event => { event.preventDefault(); go(record); }}>
    <span className="quick-search__title">{record.again && <span className="sr-only">Search again: </span>}{record.title}</span>{record.subtitle && <span className="quick-search__meta">{record.subtitle}</span>}
  </a>;
  let position = -1;
  // The native close event arrives a task after close(). If search was reopened in between (Esc,
  // then Ctrl+K straight away), that late event belongs to the old dialog and must not shut the new one.
  return <dialog ref={dialog} className="quick-search" aria-label="Search" onKeyDown={onKeyDown} onClose={() => { if (!dialog.current?.open) onClose(); }} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="quick-search__panel">
      <div className="quick-search__field">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input ref={input} type="text" inputMode="search" enterKeyHint="go" role="combobox" aria-expanded="true" aria-controls="quick-search-results" aria-activedescendant={flat[active] ? `qs-${flat[active].id}` : undefined} aria-label="Search protocols, calculators, evidence and trials" placeholder="Drug, score or topic" value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" spellCheck="false" />
        {/* The visible word starts the accessible name: "Esc" with a keyboard, "Close" on touch (shell.css). */}
        <button type="button" className="quick-search__close" onClick={onClose}><span className="quick-search__close-key">Esc<span className="sr-only">, close search</span></span><span className="quick-search__close-touch">Close<span className="sr-only"> search</span></span></button>
      </div>
      {/* tabIndex -1 declines Chromium's keyboard-focusable-scroller stop: with no tabbable child left, the results panel
          would otherwise be the one scroll container in the app that Tab lands on, carrying the browser's own 1 px ring.
          The arrow keys already scroll it — they move the cursor and bring its row into view. */}
      <div ref={list} className="quick-search__results" tabIndex={-1}>
        {closest && <p className="quick-search__hint">{closest}</p>}
        {/* A missing Evidence index is not "no matches": say what was not searched, and offer a retry. */}
        {(indexNote || query.trim() && !found) && <p className="quick-search__hint">{query.trim() && !found && 'No matches. '}{indexNote ? `${indexNote}.` : 'Try a drug, score, trial or topic.'}{failed && <> <button type="button" className="workspace-secondary-action" onClick={() => { retry(); input.current?.focus(); }}>Retry evidence download</button></>}</p>}
        <div id="quick-search-results" role="listbox" aria-label={found ? 'Search results' : 'Starting points'}>{groups.map(([group, items, hidden]) => <div key={group} className={found ? undefined : 'quick-search__chips'} role="group" aria-labelledby={groupId(group)}>
          <div id={groupId(group)} className="quick-search__group" role="presentation">{group}</div>
          {items.map(record => { position += 1; return option(record, position); })}
          {hidden > 0 && (() => { position += 1; return option(flat[position], position); })()}
        </div>)}</div>
      </div>
      {/* Always rendered, so the count is announced as it changes (a live region inserted with its text often is not). */}
      <p className="sr-only" role="status">{[query.trim() && (results.length ? `${closest ? `${closest} ` : ''}${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No matches'), (query.trim() || failed) && indexNote].filter(Boolean).join('; ')}</p>
      <p className="quick-search__footer"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p>
    </div>
  </dialog>;
}
