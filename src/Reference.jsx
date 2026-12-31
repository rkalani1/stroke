import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CARE_SETTINGS, searchReference, namesStudy, namesTopic, alternativeQueries, referenceText, unbroken, displaySource, recommendationLabels, recommendationGroups, bottomLine, summarySentences, sectionId } from './reference-search.js';
import { useReferenceData } from './reference-resource.js';

// A checked date reads as prose here exactly as it does on Trials, with the stored ISO value left in the time
// element for machines; the copied note, the table exports and the data keep the ISO form (reference-search.js).
// This is the rule longDates applies in components/trial-display.js. Importing that module instead would hoist it
// into a chunk both routes share and pull the whole trials registry (~137 kB) into Evidence, so the rule is
// written out here; tests/evidence-consistency-2026-12-27.test.jsx pins this output to that module's.
const checkedDateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
// A date that is not on the calendar (a typing error in the data) stays as written instead of throwing or shifting.
const longDate = iso => { const date = new Date(iso); return date.toJSON()?.startsWith(iso) ? checkedDateFormat.format(date) : iso; };
const longDates = text => String(text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, longDate);
const CheckedDate = ({ date }) => <time dateTime={date}>{longDates(date)}</time>;
// Three record titles already end in the word "evidence"; the Copy button names its record once, not twice.
const copyName = title => (/\bevidence$/i.test(title) ? title : `${title} evidence`);

function useWideReadingPane() {
  const query = '(min-width: 1100px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(query);
    const sync = () => setWide(media.matches);
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, []);
  return wide;
}

export default function Reference({ version, focusId, active = true }) {
  const { data, failed, retry } = useReferenceData(version);
  const [query, setQuery] = useState(''), [setting, setSetting] = useState('all'), [category, setCategory] = useState('all'), [opened, setOpened] = useState({});
  // Which sources and provenance lists are open, held here rather than in the <details> elements themselves. They are
  // rendered inside the pane branch below, and that branch is chosen by viewport width: Chrome lays print out at the
  // paper width, which crosses the 1100 px pane breakpoint, so every print — and every ordinary resize across it —
  // swapped the branch, remounted the cards and closed what the clinician had opened. The sections lost were exactly
  // the provenance ones: what a recommendation rests on. Keyed by record id, so a card keeps its own answer.
  const [openSources, setOpenSources] = useState({});
  const keepOpen = key => ({
    open: Boolean(openSources[key]),
    onToggle: event => {
      if (event.target !== event.currentTarget) return;
      const open = event.currentTarget.open;
      setOpenSources(previous => previous[key] === open ? previous : { ...previous, [key]: open });
    }
  });
  const [pickedId, setPickedId] = useState(null);
  const seenFocus = useRef(focusId);
  if (seenFocus.current !== focusId) { seenFocus.current = focusId; if (pickedId !== null) setPickedId(null); }
  const wide = useWideReadingPane();
  const [focusRequest, requestFocus] = useState(0);
  const [copy, setCopy] = useState(null), epoch = useRef(0), fallback = useRef(null), container = useRef(null), searchInput = useRef(null), resultTargets = useRef(new Set());
  const currentEntry = () => container.current?.querySelector('.reading-index [aria-current="true"]');
  const clearCopy = () => { epoch.current++; setCopy(null); };
  const changeFilters = () => { clearCopy(); resultTargets.current.clear(); setPickedId(null); };
  useEffect(() => () => { epoch.current++; }, []);
  useEffect(() => { clearCopy(); }, [active, focusId, focusRequest]);
  useLayoutEffect(() => {
    if (!active) { resultTargets.current.clear(); return; }
    if (!focusId || !data) return;
    const parentId = data.studies.find(study => study.id === focusId)?.relatedTopic;
    // In-panel result navigation and Back retain the current search; incoming deep links reveal their target.
    if (!resultTargets.current.has(focusId)) { resultTargets.current.clear(); setQuery(''); setSetting('all'); setCategory('all'); }
    setOpened(previous => ({ ...previous, [focusId]: true, ...(parentId ? { [parentId]: true } : {}) }));
    const frame = requestAnimationFrame(() => {
      const target = container.current?.querySelector(`[data-reference-id="${focusId}"]`);
      target?.scrollIntoView({ block: 'start' }); target?.querySelector('summary')?.focus({ preventScroll: true });
      // The wide index also shows where the link landed, however far down its list that is (by now the index
      // is stuck, so only the index scrolls).
      currentEntry()?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId, active, data, focusRequest]);
  // After a filter change the wide index shows the open topic again; only the index scrolls, never the page.
  useLayoutEffect(() => {
    const entry = currentEntry(), index = entry?.closest('.reading-index');
    if (entry) index.scrollTop = entry.offsetTop - index.clientHeight / 3;
  }, [query, setting, category, wide]);
  useEffect(() => { if (copy?.failed) { fallback.current?.focus(); fallback.current?.select(); } }, [copy]);
  const copyRecord = async record => {
    const request = ++epoch.current, text = referenceText(record); setCopy(null);
    try { await navigator.clipboard.writeText(text); if (epoch.current === request) setCopy({ id: record.id, failed: false }); }
    catch { if (epoch.current === request) setCopy({ id: record.id, text, failed: true }); }
  };
  if (failed) return <section className="reference-surface retirement-message" role="alert"><h1>Evidence unavailable</h1><p>The reference download failed or is out of date, and this browser has no offline copy of this version. If offline, reconnect, then retry.</p><button className="workspace-secondary-action" onClick={retry}>Retry reference download</button></section>;
  if (!data) return <p role="status">Loading evidence…</p>;
  const categories = [...new Set(data.topics.map(record => record.category))];
  const searching = Boolean(query.trim()), filtered = searching || setting !== 'all' || category !== 'all';
  const matchingStudies = searchReference(data.studies, query, setting);
  // A study's own name as the query is answered by that study, so it and its topic lead.
  const named = searching ? matchingStudies.find(record => namesStudy(record, query)) : undefined;
  const matching = [...new Set([named?.relatedTopic, ...searchReference(data.topics, query, setting).map(record => record.id), ...matchingStudies.map(record => record.relatedTopic)])];
  const results = data.topics.filter(record => matching.includes(record.id) && (category === 'all' || record.category === category));
  // Browsing keeps the library's order by section; a search lists its best match first.
  if (searching) results.sort((a, b) => matching.indexOf(a.id) - matching.indexOf(b.id));
  const groups = (!searching ? categories.map(name => [name, results.filter(record => record.category === name)]) : named || !results.length || !namesTopic(results[0], query) ? [['Topics', results]] : [['Best match', results.slice(0, 1)], ['Other topics', results.slice(1)]]).filter(([, entries]) => entries.length);
  const ungrouped = category === 'all' ? matchingStudies.filter(record => !record.relatedTopic) : [];
  const studyResults = searching ? matchingStudies.filter(record => category === 'all' || results.some(topic => topic.id === record.relatedTopic)) : [];
  if (ungrouped.length) groups.push(['Other study summaries', ungrouped]);
  const flatTopics = groups.flatMap(([, entries]) => entries);
  const focusTopicId = !focusId ? null : data.topics.some(record => record.id === focusId) ? focusId : data.studies.find(record => record.id === focusId)?.relatedTopic || null;
  // The wide pane shows the picked topic, else the linked one (during a search only a followed result), else the first.
  const wantedId = pickedId || (!searching || resultTargets.current.has(focusId) ? focusTopicId : null);
  const chosen = flatTopics.find(record => record.id === wantedId) || flatTopics[0] || null;
  const widePane = wide && flatTopics.length > 0;
  // In the pane a topic title follows the h1; in the list it follows its section's h2. Its own sections nest under it.
  const sectionLevel = widePane ? 3 : 4;
  // Acute topics lead with an at-a-glance table: each row is a number or action taken from the topic's own
  // recommendations or summary, with its grade, so the bedside answer is readable without the prose.
  const renderGlance = record => record.atAGlance?.length > 0 && <section className="reference-glance" aria-label={`At a glance: ${record.title}`}><h3 aria-level={sectionLevel}>At a glance</h3><table><thead><tr><th scope="col">Situation</th><th scope="col">Target or action</th><th scope="col">Source and grade</th></tr></thead><tbody>{record.atAGlance.map(row => <tr key={row.situation}><th scope="row">{unbroken(row.situation)}</th><td>{unbroken(row.action)}</td><td>{displaySource(row.grade)}</td></tr>)}</tbody></table></section>;
  // A device or drug alert leads the card: it says what to stop or check today, ahead of what the evidence says.
  const renderAlerts = record => record.alerts && <section className="reference-alerts" aria-label={`Safety alerts: ${record.title}`}><h3 aria-level={sectionLevel}>Safety alert{record.alerts.length > 1 ? 's' : ''}</h3><ul>{record.alerts.map(alert => <li key={alert.url}><p>{unbroken(alert.text)}</p><a href={alert.url} target="_blank" rel="noopener noreferrer">{alert.label}</a></li>)}</ul></section>;
  // Each dose sits with its limits and links to its own source; the note above says what the doses rest on.
  // A range never breaks across lines: "every 10–" at a line's end reads as a different dose.
  const ranged = value => unbroken(value).split(/(\d[\d.,]*–[\d.,]*\d(?:\u00a0\S+)?)/).map((part, index) => index % 2 ? <span key={index} className="whitespace-nowrap">{part}</span> : part);
  const renderDoses = record => record.doses && <section className="reference-glance reference-doses" aria-label={`Doses: ${record.title}`}><h3 aria-level={sectionLevel} tabIndex={-1}>Doses</h3><p>{record.doses.basis}</p><table><thead><tr><th scope="col">Drug</th><th scope="col">Dose and limits</th><th scope="col">Source and grade</th></tr></thead><tbody>{record.doses.rows.map(row => <tr key={`${row.drug} ${row.use}`}><th scope="row">{unbroken(row.drug)} <span>{unbroken(row.use)}</span></th><td><b>{ranged(row.dose)}</b> <span>{ranged(row.limits)}</span></td><td>{row.cites.map(cite => <a key={cite.label} href={cite.url} target="_blank" rel="noopener noreferrer">{displaySource(cite.label)}</a>)}</td></tr>)}</tbody></table></section>;
  // Three or more sentences read as a list of verbatim sentences; shorter summaries stay a paragraph.
  const renderSummary = text => { const sentences = summarySentences(text); return <section className="reference-points"><h3 aria-level={sectionLevel}>Key points</h3>{sentences.length >= 3
    ? <ul className="reference-summary reference-summary-list">{sentences.map((sentence, index) => <li key={index}>{sentence}</li>)}</ul>
    : <p className="reference-summary">{text}</p>}</section>; };
  const renderRecommendations = (record, { heading } = recommendationGroups(record.recommendations)) => <section className="reference-recs" aria-label={`${heading} for ${record.title}`}><h3 aria-level={sectionLevel} tabIndex={-1}>{heading}</h3><ul>{record.recommendations.map(rec => {
    const label = recommendationLabels(rec);
    return <li key={rec.id}><span className="reference-chips"><span className={`reference-chip ${label.tone}`}>{label.cor}</span>{label.loe && <span className="reference-chip reference-chip-loe">{label.loe}</span>}</span><p className="reference-rec-text">{rec.text}</p><p className="reference-rec-source">{displaySource(rec.source)}</p></li>;
  })}</ul></section>;
  const renderSources = record => <details className="reference-sources" {...keepOpen(record.id)}><summary>Sources ({record.sources.length})</summary><ul>{record.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><span>{source.year} · {source.type}</span></li>)}</ul>
    {/* The published title keeps its own wording, including any date in it; the app's own words carry long dates. */}
    <details className="reference-provenance" {...keepOpen(`${record.id}/provenance`)}><summary>Source provenance</summary><ul>{record.sources.map(source => <li key={source.url}><span>{source.title}</span> — checked <CheckedDate date={source.checkedAt} />. {longDates(source.access)}</li>)}</ul></details></details>;
  // Keyboard focus centres a collapsed row taller than the space between the case bar and the bottom
  // chrome, which can leave its title under the case bar; such a row starts below the case bar instead.
  const revealSummary = event => {
    const summary = event.currentTarget, root = getComputedStyle(document.documentElement);
    if (summary.matches(':focus-visible') && summary.offsetHeight > innerHeight - (parseFloat(root.scrollPaddingTop) || 0) - (parseFloat(root.scrollPaddingBottom) || 0)) summary.scrollIntoView({ block: 'start' });
  };
  // The section and jump rows scroll sideways, and Chrome leaves a focused button that is barely in view where it
  // is: keyboard focus brings the whole button into view (a click does not, so it never moves under the pointer).
  const showWhole = event => { if (event.currentTarget.matches(':focus-visible')) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const lastChecked = record => record.sources.map(source => source.checkedAt).sort().at(-1);
  // Long topics get in-card jumps (buttons, not #fragments: the hash is the app's route) that stay in view while
  // the topic scrolls; each focuses its target, and Sources opens.
  const renderJumps = (record, relatedStudies) => {
    const parts = [[Boolean(record.doses), 'Doses', '.reference-doses > h3'], [record.recommendations?.length > 0, recommendationGroups(record.recommendations).graded ? 'Guidelines' : 'Statements', '.reference-recs > h3'], [record.consider?.length > 0, 'Bedside', '.reference-consider > h3'], [relatedStudies.length > 0, 'Studies', '.reference-studies > h3']].filter(([present]) => present);
    if (parts.length < 2 || summarySentences(record.summary).length + (record.recommendations?.length || 0) + relatedStudies.length < 6) return null;
    return <nav className="reference-jumps" aria-label={`Jump within ${record.title}`}>{[[true, 'Summary'], ...parts, [true, 'Sources', '.reference-sources > summary']].map(([, label, selector]) => <button key={label} type="button" onFocus={showWhole} onClick={event => {
      const body = event.currentTarget.closest('.reference-body'), target = selector ? body.querySelector(`:scope > ${selector}`) : body.previousElementSibling;
      if (label === 'Sources') target.parentElement.open = true;
      target.scrollIntoView({ block: 'start' }); target.focus({ preventScroll: true });
    }}>{label}</button>)}</nav>;
  };
  // A study reads result first: its name, question and year share one quiet line above the headline.
  const renderStudyLine = record => { const [name, ...rest] = record.title.split(' — '); return <><span className="reference-study"><b>{name}</b>{rest.map(part => ` — ${part}`)}</span><span className="reference-year">{record.year}</span>{record.headline && <span className="reference-headline">{record.headline}</span>}</>; };
  const renderCard = record => {
    const study = !record.summary;
    const relatedStudies = study ? [] : data.studies.filter(item => item.relatedTopic === record.id);
    // A collapsed topic shows its bottom line (the summary's first sentence, verbatim) and what it holds.
    const { graded, ungraded } = recommendationGroups(record.recommendations);
    const contents = study ? '' : [graded && `${graded} guideline recommendation${graded === 1 ? '' : 's'}`, ungraded && `${ungraded} ungraded statement${ungraded === 1 ? '' : 's'}`, relatedStudies.length && `${relatedStudies.length} study ${relatedStudies.length === 1 ? 'summary' : 'summaries'}`].filter(Boolean).join(' · ');
    const pinned = widePane && chosen?.id === record.id;
    const shown = Boolean(opened[record.id]) || pinned;
    // The wide pane's record is its title, always open: its summary neither toggles nor shows a disclosure
    // marker (shell.css), and is no tab stop; a deep link still focuses it.
    return <details className="reference-card" data-reference-id={record.id} key={record.id} open={shown || undefined} onToggle={event => {
      if (event.target !== event.currentTarget) return;
      // The open pane forces this card open. Recording that as a user choice would leave the nested studies mounted after the pane closes, so a section filter would count those studies as topics.
      if (pinned) { if (!event.currentTarget.open) event.currentTarget.open = true; return; }
      const open = event.currentTarget.open; if (!open) clearCopy();
      setOpened(previous => previous[record.id] === open ? previous : { ...previous, [record.id]: open });
    }}>
      <summary onFocus={revealSummary} tabIndex={pinned ? -1 : undefined} onClick={pinned ? event => event.preventDefault() : undefined} onKeyDown={pinned ? backToEntry : undefined}>{study ? renderStudyLine(record) : <><span role="heading" aria-level={sectionLevel - 1}>{record.title}</span><span className="reference-bottom-line">{bottomLine(record.summary)}</span></>}{contents && <span className="reference-contents">{contents}</span>}</summary>
      {shown && <div className="reference-body">{study ? <dl>{[['Question', record.question], ['Population', record.population], ['Comparison', record.comparison], ['Result', record.result], ...(record.later ? [['Later data', record.later]] : [])].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <>{renderJumps(record, relatedStudies)}{renderAlerts(record)}{renderGlance(record)}{renderDoses(record)}{renderSummary(record.summary)}{record.recommendations?.length > 0 && renderRecommendations(record)}{record.consider?.length > 0 && <section className="reference-consider" aria-label={`Bedside questions for ${record.title}`}><h3 aria-level={sectionLevel} tabIndex={-1}>At the bedside</h3><ul>{record.consider.map(item => <li key={item}>{item}</li>)}</ul></section>}</>}
        <p className="reference-limits"><strong>Limits</strong> {record.caution || record.limits}</p>
        {(record.related || []).length > 0 && <div className="reference-links"><strong>Related</strong><span>{record.related.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</span></div>}
        {relatedStudies.length > 0 && <section className="reference-studies" aria-label={`Study summaries for ${record.title}`}><h3 aria-level={sectionLevel} tabIndex={-1}>Study summaries</h3>{relatedStudies.map(renderCard)}</section>}
        {renderSources(record)}
        <button className="workspace-secondary-action" onClick={() => copyRecord(record)}>Copy<span className="sr-only"> {copyName(record.title)}</span></button>
        <p className="workspace-help reference-checked">Sources checked through <CheckedDate date={lastChecked(record)} /></p>
        {/* Always rendered while the card is open, so the copy outcome is announced (a live region inserted with its text often is not). */}
        <div role="status">{copy?.id === record.id && (copy.failed ? <><p>Clipboard unavailable. Select and copy the text below.</p><textarea ref={fallback} aria-label="Evidence copy fallback" readOnly rows={8} value={copy.text} /></> : 'Copied with sources and limits.')}</div>
      </div>}
    </details>;
  };
  // A topic picked in the index shows from its title, which takes focus: the scroll keys, the next Tab and a screen
  // reader then follow the pick. The index stays where it is.
  const pickTopic = id => { setPickedId(id); requestAnimationFrame(() => { const title = container.current?.querySelector('.reading-pane summary'); title?.scrollIntoView({ block: 'nearest' }); title?.focus({ preventScroll: true }); }); };
  // Shift+Tab from the title goes back to the topic's own entry, not to the last of the long index.
  const backToEntry = event => { if (event.key === 'Tab' && event.shiftKey) { event.preventDefault(); currentEntry().focus(); } };
  const searchFor = value => { changeFilters(); setQuery(value); searchInput.current?.focus(); };
  const showAll = () => { setSetting('all'); setCategory('all'); };
  const studyNav = studyResults.length > 0 && <nav className={`${widePane ? '' : 'reference-group '}reference-study-results`} aria-label="Matching study summaries"><h2>Matching study summaries<span>{studyResults.length}</span></h2><ul>{studyResults.map(record => <li key={record.id}><a href={`#/evidence/${record.id}`} onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { resultTargets.current.add(record.id); setPickedId(null); if (focusId === record.id) requestFocus(value => value + 1); } }}>{renderStudyLine(record)}</a></li>)}</ul></nav>;
  const elsewhere = !flatTopics.length && searching && [data.topics, data.studies].some(records => searchReference(records, query).length > 0);
  const alternatives = flatTopics.length || !searching || elsewhere ? [] : alternativeQueries(data, query);
  return <section ref={container} className="reference-surface" aria-label="Evidence">
    <header className="workspace-heading"><h1>Evidence</h1><p role="status" className="workspace-help">{results.length} {results.length === 1 ? 'topic' : 'topics'}{!named && studyResults.length > 0 && `, ${studyResults.length} ${studyResults.length === 1 ? 'study' : 'studies'}`} found.{ungrouped.length > 0 && ` ${ungrouped.length} additional study summaries.`}{alternatives.length > 0 && <span className="sr-only"> Try instead {alternatives.join(' or ')}.</span>}</p>{filtered && <button className="workspace-secondary-action" onClick={() => { searchFor(''); showAll(); setPickedId(chosen?.id || null); }}>Clear filters</button>}</header>
    <div className="reference-filters"><label className="workspace-field"><span>Find a clinical question</span><input ref={searchInput} type="search" value={query} onChange={event => { changeFilters(); setQuery(event.target.value); }} placeholder="e.g. anticoagulation timing, ELAN, PFO" /></label><label className="workspace-field"><span>Care setting</span><select aria-label="Care setting" value={setting} onChange={event => { changeFilters(); setSetting(event.target.value); }}>{CARE_SETTINGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label className="workspace-field"><span>Clinical section</span><select aria-label="Clinical section" value={category} onChange={event => { changeFilters(); setCategory(event.target.value); }}>{[['all', 'All sections'], ...categories.map(name => [name, name])].map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label></div>
    {!filtered && data.changes?.length > 0 && <details className="reference-changes"><summary>What changed <span>{data.changes[0].date}</span></summary><ol>{data.changes.map(release => <li key={release.version}><h2><span>{release.date}</span> v{release.version} — {release.title}</h2>{release.items.length > 0 && <ul>{release.items.map(item => <li key={item}>{item}</li>)}</ul>}</li>)}</ol><a href="https://github.com/rkalani1/stroke/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">Full changelog</a></details>}
    {focusId && ![...data.topics, ...data.studies].some(record => record.id === focusId) && <p role="status">Reference not found. Browse below.</p>}
    {!flatTopics.length && <div className="reference-empty workspace-help"><p>No topics found. Try a drug, trial or condition, or clear the filters.</p>
      {elsewhere && <button className="workspace-secondary-action" onClick={() => { searchFor(query); showAll(); }}>Search all settings and sections</button>}
      {alternatives.length > 0 && <p>Try instead {alternatives.map(value => <button key={value} className="workspace-secondary-action" onClick={() => searchFor(value)}><span className="sr-only">Search for </span>{value}</button>)}</p>}
      {searching && <button type="button" className="workspace-secondary-action" onClick={() => window.dispatchEvent(new CustomEvent('search-everything', { detail: query }))}>Search everything</button>}</div>}
    {/* Buttons, not #fragment links: the hash is the app's route. Each moves focus to its section heading. */}
    {widePane ? <div className="reading-split"><div className="reading-index">{named && studyNav}<nav aria-label="Evidence topics">{groups.map(([name, entries]) => <div key={name}><h2>{name}{!searching && <span><span className="sr-only">, </span>{entries.length}<span className="sr-only"> topics</span></span>}</h2><ul>{entries.map(record => <li key={record.id}><button type="button" data-index-id={record.id} aria-current={chosen?.id === record.id ? 'true' : undefined} onClick={() => pickTopic(record.id)}>{record.title}</button></li>)}</ul></div>)}</nav>{!named && studyNav}</div><div className="reading-pane">{chosen && renderCard(chosen)}</div></div> : <>
    {!searching && groups.length > 1 && <nav className="reference-index" aria-label="Evidence sections"><ul>{groups.map(([name, entries]) => <li key={name}><button type="button" onFocus={showWhole} onClick={() => { const heading = container.current?.querySelector(`#${sectionId(name)}`); heading?.scrollIntoView({ block: 'start' }); heading?.focus({ preventScroll: true }); }}>{name}<span>{entries.length}</span></button></li>)}</ul></nav>}
    {named && studyNav}
    {groups.map(([name, entries]) => <section key={name} className="reference-group" aria-label={name}><h2 id={sectionId(name)} tabIndex={-1}>{name}{!searching && <span>{entries.length}</span>}</h2>{entries.map(renderCard)}</section>)}
    {!named && studyNav}</>}
    <p className="workspace-help">Summaries work offline; source links need internet.</p>
    <div className="reference-links"><a href="https://professional.heart.org/en/guidelines-statements" target="_blank" rel="noopener noreferrer">AHA guidelines and statements</a><a href="https://eso-stroke.org/guidelines/eso-guideline-directory/" target="_blank" rel="noopener noreferrer">ESO guideline directory</a></div>
  </section>;
}
