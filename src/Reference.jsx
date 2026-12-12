import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CARE_SETTINGS, searchReference, referenceText, recommendationLabels, recommendationGroups, bottomLine, summarySentences, sectionId } from './reference-search.js';
import { useReferenceData } from './reference-resource.js';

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
  const [pickedId, setPickedId] = useState(null);
  const seenFocus = useRef(focusId);
  if (seenFocus.current !== focusId) { seenFocus.current = focusId; if (pickedId !== null) setPickedId(null); }
  const wide = useWideReadingPane();
  const [focusRequest, requestFocus] = useState(0);
  const [copy, setCopy] = useState(null), epoch = useRef(0), fallback = useRef(null), container = useRef(null), searchInput = useRef(null), resultTargets = useRef(new Set());
  const clearCopy = () => { epoch.current++; setCopy(null); };
  const changeFilters = () => { clearCopy(); resultTargets.current.clear(); };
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
      container.current?.querySelector('.reading-index [aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId, active, data, focusRequest]);
  useEffect(() => { if (copy?.failed) { fallback.current?.focus(); fallback.current?.select(); } }, [copy]);
  const copyRecord = async record => {
    const request = ++epoch.current, text = referenceText(record); setCopy(null);
    try { await navigator.clipboard.writeText(text); if (epoch.current === request) setCopy({ id: record.id, failed: false }); }
    catch { if (epoch.current === request) setCopy({ id: record.id, text, failed: true }); }
  };
  if (failed) return <section className="reference-surface retirement-message" role="alert"><h1>Evidence unavailable</h1><p>The reference download failed or is out of date, and this browser has no offline copy of this version. If offline, reconnect, then retry; Encounter entries stay in this session.</p><button className="workspace-secondary-action" onClick={retry}>Retry reference download</button></section>;
  if (!data) return <p role="status">Loading evidence…</p>;
  const categories = [...new Set(data.topics.map(record => record.category))];
  const matchingStudies = searchReference(data.studies, query, setting);
  const matchingTopics = new Set([...searchReference(data.topics, query, setting).map(record => record.id), ...matchingStudies.map(record => record.relatedTopic)]);
  const results = data.topics.filter(record => matchingTopics.has(record.id) && (category === 'all' || record.category === category));
  const groups = categories.map(name => [name, results.filter(record => record.category === name)]).filter(([, entries]) => entries.length);
  const ungrouped = category === 'all' ? matchingStudies.filter(record => !record.relatedTopic) : [];
  const studyResults = query.trim() ? matchingStudies.filter(record => category === 'all' || results.some(topic => topic.id === record.relatedTopic)) : [];
  if (ungrouped.length) groups.push(['Other study summaries', ungrouped]);
  const flatTopics = groups.flatMap(([, entries]) => entries);
  const focusTopicId = !focusId ? null : data.topics.some(record => record.id === focusId) ? focusId : data.studies.find(record => record.id === focusId)?.relatedTopic || null;
  const chosen = flatTopics.find(record => record.id === (pickedId || focusTopicId)) || flatTopics[0] || null;
  const widePane = wide && !query.trim() && setting === 'all' && category === 'all' && flatTopics.length > 0;
  // Three or more sentences read as a list of verbatim sentences; shorter summaries stay a paragraph.
  // Acute topics lead with an at-a-glance table: each row is a number or action taken from the topic's own
  // recommendations or summary, with its grade, so the bedside answer is readable without the prose.
  const renderGlance = record => record.atAGlance?.length > 0 && <section className="reference-glance" aria-label={`At a glance: ${record.title}`}><h3>At a glance</h3><table><thead><tr><th scope="col">Situation</th><th scope="col">Target or action</th><th scope="col">Source and grade</th></tr></thead><tbody>{record.atAGlance.map(row => <tr key={row.situation}><th scope="row">{row.situation}</th><td>{row.action}</td><td>{row.grade}</td></tr>)}</tbody></table></section>;
  const renderSummary = text => { const sentences = summarySentences(text); return sentences.length >= 3
    ? <ul className="reference-summary reference-summary-list">{sentences.map((sentence, index) => <li key={index}>{sentence}</li>)}</ul>
    : <p className="reference-summary">{text}</p>; };
  const renderRecommendations = (record, { heading } = recommendationGroups(record.recommendations)) => <section className="reference-recs" aria-label={`${heading} for ${record.title}`}><h3 tabIndex={-1}>{heading}</h3><ul>{record.recommendations.map(rec => {
    const label = recommendationLabels(rec);
    return <li key={rec.id}><span className="reference-chips"><span className={`reference-chip ${label.tone}`}>{label.cor}</span>{label.loe && <span className="reference-chip reference-chip-loe">{label.loe}</span>}</span><span className="reference-rec-text">{rec.text}</span><span className="reference-rec-source">{rec.source}</span></li>;
  })}</ul></section>;
  const renderSources = record => <details className="reference-sources"><summary>Sources ({record.sources.length})</summary><ul>{record.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> <span>· {source.year} · {source.type}</span></li>)}</ul>
    <details className="reference-provenance"><summary>Source provenance</summary><ul>{record.sources.map(source => <li key={source.url}><span>{source.title}</span> — checked {source.checkedAt}. {source.access}</li>)}</ul></details></details>;
  // Keyboard focus centres a collapsed row taller than the space between the case bar and the bottom
  // chrome, which can leave its title under the case bar; such a row starts below the case bar instead.
  const revealSummary = event => {
    const summary = event.currentTarget, root = getComputedStyle(document.documentElement);
    if (summary.matches(':focus-visible') && summary.offsetHeight > innerHeight - (parseFloat(root.scrollPaddingTop) || 0) - (parseFloat(root.scrollPaddingBottom) || 0)) summary.scrollIntoView({ block: 'start' });
  };
  const lastChecked = record => record.sources.map(source => source.checkedAt).sort().at(-1);
  // Long topics get in-card jumps (buttons, not #fragments: the hash is the app's route); each focuses its heading.
  const renderJumps = (record, relatedStudies) => {
    const targets = [[record.recommendations?.length > 0, '.reference-recs', 'Recommendations'], [record.consider?.length > 0, '.reference-consider', 'At the bedside'], [relatedStudies.length > 0, '.reference-studies', 'Study summaries']].filter(([present]) => present);
    if (targets.length < 2 || summarySentences(record.summary).length + (record.recommendations?.length || 0) + relatedStudies.length < 6) return null;
    return <nav className="reference-jumps" aria-label={`Jump within ${record.title}`}><span>Jump to</span>{targets.map(([, selector, label]) => <button key={label} type="button" onClick={event => { const heading = event.currentTarget.closest('.reference-body')?.querySelector(`${selector} > h3`); heading?.scrollIntoView({ block: 'start' }); heading?.focus({ preventScroll: true }); }}>{label}</button>)}</nav>;
  };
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
      <summary onFocus={revealSummary} tabIndex={pinned ? -1 : undefined} onClick={pinned ? event => event.preventDefault() : undefined}><span>{record.title}</span>{study && <span className="reference-year">{record.year}</span>}{study && record.headline && <span className="reference-headline">{record.headline}</span>}{!study && <span className="reference-bottom-line">{bottomLine(record.summary)}</span>}{contents && <span className="reference-contents">{contents}</span>}</summary>
      {shown && <div className="reference-body">{study ? <><p>{record.question}</p><dl>{[['Population', record.population], ['Comparison', record.comparison], ['Result', record.result]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></> : <>{renderGlance(record)}{renderSummary(record.summary)}{renderJumps(record, relatedStudies)}{record.recommendations?.length > 0 && renderRecommendations(record)}{record.consider?.length > 0 && <section className="reference-consider" aria-label={`Bedside questions for ${record.title}`}><h3 tabIndex={-1}>At the bedside</h3><ul>{record.consider.map(item => <li key={item}>{item}</li>)}</ul></section>}</>}
        <p className="reference-limits"><strong>Limits:</strong> {record.caution || record.limits}</p>
        {(record.related || []).length > 0 && <div className="reference-links">{record.related.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>}
        {relatedStudies.length > 0 && <section className="reference-studies" aria-label={`Study summaries for ${record.title}`}><h3 tabIndex={-1}>Study summaries</h3>{relatedStudies.map(renderCard)}</section>}
        <p className="workspace-help reference-checked">Sources checked through {lastChecked(record)}</p>
        {renderSources(record)}
        <button className="workspace-secondary-action" onClick={() => copyRecord(record)}>{`Copy ${record.title} evidence`}</button>
        {/* Always rendered while the card is open, so the copy outcome is announced (a live region inserted with its text often is not). */}
        <div role="status">{copy?.id === record.id && (copy.failed ? <><p>Clipboard unavailable. Select and copy the text below.</p><textarea ref={fallback} aria-label="Evidence copy fallback" readOnly rows={8} value={copy.text} /></> : 'Copied with sources and limits.')}</div>
      </div>}
    </details>;
  };
  return <section ref={container} className="reference-surface" aria-label="Evidence">
    <h1>Evidence</h1>
    {data.changes?.length > 0 && <details className="reference-changes"><summary>What changed</summary><ol>{data.changes.map(release => <li key={release.version}><h2><span>{release.date}</span> v{release.version} — {release.title}</h2>{release.items.length > 0 && <ul>{release.items.map(item => <li key={item}>{item}</li>)}</ul>}</li>)}</ol><a href="https://github.com/rkalani1/stroke/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">Full changelog</a></details>}
    <div className="reference-filters"><label className="workspace-field"><span>Find a clinical question</span><input ref={searchInput} type="search" value={query} onChange={event => { changeFilters(); setQuery(event.target.value); }} placeholder="e.g. anticoagulation timing, ELAN, PFO" /></label><label className="workspace-field"><span>Care setting</span><select aria-label="Care setting" value={setting} onChange={event => { changeFilters(); setSetting(event.target.value); }}>{CARE_SETTINGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label className="workspace-field"><span>Clinical section</span><select aria-label="Clinical section" value={category} onChange={event => { changeFilters(); setCategory(event.target.value); }}>{[['all', 'All sections'], ...categories.map(name => [name, name])].map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label></div>
    {/* The count and Clear filters share a row of fixed height, so the first keystroke never moves the results. */}
    <div className="workspace-status-row"><p role="status" className="workspace-help">{results.length === 0 && ungrouped.length === 0 ? 'No topics found. Try a drug, trial or condition, or clear the filters.' : <>{results.length} {results.length === 1 ? 'topic' : 'topics'} found.{ungrouped.length > 0 && ` ${ungrouped.length} additional study summaries.`}</>}</p>{(query || setting !== 'all' || category !== 'all') && <button className="workspace-secondary-action" onClick={() => { changeFilters(); setQuery(''); setSetting('all'); setCategory('all'); searchInput.current?.focus(); }}>Clear filters</button>}</div>
    {studyResults.length > 0 && <nav className="reference-study-results" aria-label="Matching study summaries"><h2>Matching study summaries <span>({studyResults.length})</span></h2><ul>{studyResults.map(record => <li key={record.id}><a href={`#/evidence/${record.id}`} onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { resultTargets.current.add(record.id); if (focusId === record.id) requestFocus(value => value + 1); } }}>{record.title}<span className="reference-year">{record.year}</span>{record.headline && <span className="reference-headline">{record.headline}</span>}</a></li>)}</ul></nav>}
    {focusId && ![...data.topics, ...data.studies].some(record => record.id === focusId) && <p role="status">Reference not found. Browse below.</p>}
    {/* Buttons, not #fragment links: the hash is the app's route. Each moves focus to its section heading.
        Below 1024 px the index scrolls sideways, and Chrome leaves a focused button that is barely in view
        where it is, so keyboard focus brings the whole button into view (a click does not, so it never
        moves under the pointer). */}
    {widePane ? <div className="reading-split"><nav className="reading-index" aria-label="Evidence topics">{groups.map(([name, entries]) => <div key={name}><h2>{name}<span><span className="sr-only">, </span>{entries.length}<span className="sr-only"> topics</span></span></h2><ul>{entries.map(record => <li key={record.id}><button type="button" data-index-id={record.id} aria-current={chosen?.id === record.id ? 'true' : undefined} onClick={() => setPickedId(record.id)}>{record.title}</button></li>)}</ul></div>)}</nav><div className="reading-pane">{chosen && renderCard(chosen)}</div></div> : <>
    {groups.length > 1 && <nav className="reference-index" aria-label="Evidence sections"><ul>{groups.map(([name, entries]) => <li key={name}><button type="button" onFocus={event => { if (event.currentTarget.matches(':focus-visible')) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }} onClick={() => { const heading = container.current?.querySelector(`#${sectionId(name)}`); heading?.scrollIntoView({ block: 'start' }); heading?.focus({ preventScroll: true }); }}>{name}<span>{entries.length}</span></button></li>)}</ul></nav>}
    {groups.map(([name, entries]) => <section key={name} className="reference-group" aria-label={name}><h2 id={sectionId(name)} tabIndex={-1}>{name}<span>{entries.length}</span></h2>{entries.map(renderCard)}</section>)}</>}
    <p className="workspace-help">Summaries work offline; source links need internet.</p>
    <div className="reference-links"><a href="https://professional.heart.org/en/guidelines-statements" target="_blank" rel="noopener noreferrer">AHA guidelines and statements</a><a href="https://eso-stroke.org/guidelines/eso-guideline-directory/" target="_blank" rel="noopener noreferrer">ESO guideline directory</a></div>
  </section>;
}
