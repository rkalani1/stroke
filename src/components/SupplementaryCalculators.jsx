import React, { useEffect, useId, useRef, useState } from 'react';
import { supplementaryResult, updateSupplementaryField, MRS_DESCRIPTORS } from '../supplementary-calculators.js';
import { matchesCalculatorSearch, reviewedCalculatorText, calculatorProgress, calculatorResultParts, resultCautions, calculatorEntryIssue, sharedAgePoints, fieldShown, SHARED_RANGES } from '../calculator-utilities.js';
import { useNumericEntry } from '../clinical/numeric-entry-control.js';
import { weightEntryKg } from '../clinical/weight-entry.js';
import { displayWeight, weightLimit, entryIssue } from '../calculator-inputs.js';
import { usePartialEntry } from './Field.jsx';

const choiceForKey = (field, key) => { const score = key.toLowerCase() === 'u' ? 'UN' : /^\d$/.test(key) ? key : null; return field.options.find(([option]) => option === score)?.[0]; };

export function useWideReadingPane() {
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

// The values every worksheet that needs them asks for, entered once and shown in each, in the stored unit.
const SHARED_FIELDS = {
  age: { type:'number', label:'Age (years)', min:0, max:120 },
  sex: { type:'select', label:'Sex', options:[['M','Male'],['F','Female']] },
  weight: { type:'number', label:'Weight', min:0, max:350 },
  height: { type:'number', label:'Height (cm)', min:50, max:250 }
};
const noteKey = key => key === 'height' ? 'heightCm' : key;

// Option text longer than this gets a full-width control under its label; everything else shares one control column.
const INLINE_OPTION = 18;

// Yes or No in one tap, or by the Y and N keys. A second tap on the chosen answer (not a double tap), or Delete,
// leaves it unanswered again.
function YesNo({ label, value, onChange }) {
  const name = useId();
  const press = event => {
    const key = event.ctrlKey || event.metaKey || event.altKey ? '' : event.key.toLowerCase();
    if (key === 'delete' || key === 'backspace') onChange();
    if (key === 'y' || key === 'n') { const chosen = event.currentTarget.querySelectorAll('input')[key === 'y' ? 0 : 1]; chosen.focus(); chosen.click(); }
  };
  return <div role="radiogroup" aria-label={label} className="segmented" onKeyDown={press}>{[[true,'Yes'],[false,'No']].map(([answer,text]) => <label key={text}><input type="radio" name={name} checked={value === answer} onChange={() => onChange(answer)} onClick={event => { if (value === answer && event.detail === 1) onChange(); }} /><span>{text}</span></label>)}</div>;
}

// One tap per answer, or its digit (U for untestable), which moves on to the next item; Delete clears the item.
function Choice({ field, value, onChange, filled }) {
  const name = useId(), note = useId();
  const press = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onChange(); return; }
    const answer = choiceForKey(field, event.key);
    if (answer === undefined) return;
    event.preventDefault(); onChange(answer);
    const row = event.currentTarget.nextElementSibling;
    if (row?.matches('.nihss-row')) { (row.querySelector(':checked') || row.querySelector('input')).focus({ preventScroll:true }); requestAnimationFrame(() => row.scrollIntoView?.({ block:'nearest' })); }
  };
  return <fieldset className="nihss-row" onKeyDown={press}><legend>{field.label}</legend>
    <div className="nihss-options" role="radiogroup" aria-label={field.label}>{field.options.map(([score, text]) => <label key={score} className="nihss-option" title={text}>
      <input type="radio" name={name} checked={value === score} aria-describedby={filled && value === score ? note : undefined} onChange={() => onChange(score)} onClick={() => { if (filled && value === score) onChange(score); }} /><span><b>{score}</b><small>{text.replace(/\//g, '/\u200b')}</small></span></label>)}</div>
    {value !== undefined && <p className="nihss-choice" aria-hidden="true">{value} · {field.options.find(([score]) => score === value)?.[1]}{filled && ' · set with the rest'}</p>}
    {filled && <span id={note} className="sr-only">Set to 0 with the rest, not scored individually.</span>}
  </fieldset>;
}

function Field({ field, value, onChange, after, filled, flag }) {
  // An entry the score cannot use is named in the label block, which keeps the input level with its row. A number
  // the control could not read at all ("2e", "-") records nothing and fires no further change event, so the field
  // is checked on leaving it and names itself (usePartialEntry in Field.jsx).
  const id = useId(), { setPartial, issue: unreadable } = usePartialEntry('number');
  // The shared reader, so a decimal comma, another numeral system or a second
  // decimal point reaches the score as written or is refused here in the same words (src/clinical/numeric-entry.js).
  // The range given to it is the field's declared one; the worksheet entries STRICTER narrows in
  // calculator-utilities.js keep their own flag, which fires on the recorded value as before.
  const { issue: refused, onChange: record, handlers } = useNumericEntry({ value, onChange, range: { min: field.min, max: field.max, integer: (field.step || 'any') !== 'any' } });
  const issue = refused || (unreadable && !String(value ?? '').trim() ? unreadable : flag === undefined ? calculatorEntryIssue(field, value) : flag), described = issue || field.hint ? id : undefined;
  const label = <span>{field.text || field.label}{described && <small id={id} role={refused || (unreadable && issue === unreadable) ? 'alert' : undefined} className={issue ? 'field-error' : undefined}>{issue || field.hint}</small>}</span>;
  if (field.type === 'choice') return <Choice field={field} value={value} onChange={onChange} filled={filled} />;
  if (field.type === 'truth') return <div className="workspace-field calc-item">{label}<YesNo label={field.label} value={value} onChange={onChange} /></div>;
  const control = <label className="workspace-field calc-item" data-stacked={field.options?.some(([,text]) => text.length > INLINE_OPTION) || undefined}>{label}{field.options ?
    <select aria-label={field.label} aria-describedby={described} value={value ?? ''} onChange={event => onChange(event.target.value)}>
      <option value="">Select…</option>{field.options.map(([key,text]) => <option key={key} value={key}>{text}</option>)}
    </select> : <input aria-label={field.label} type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step || 'any'} value={value ?? ''} aria-invalid={issue ? true : undefined} aria-describedby={described} {...handlers} onBlur={event => setPartial(event.target.validity.badInput)} onChange={event => { setPartial(false); record(event.target.value); }} />}</label>;
  return after ? <div className="calc-unit">{control}{after}</div> : control;
}

const UNITS = ['kg', 'lb'];
function SharedField({ name, optional, state, definition, update }) {
  const n = state.note || {}, key = noteKey(name), unitName = useId(), unit = state.weightUnit === 'lb' ? 'lb' : 'kg';
  // The typed pound text, kept only while it still represents the stored kilograms, so an entry in progress
  // ("176.") is not rewritten under the caret by the figure it converts back to.
  const [weightText, setWeightText] = useState(null);
  const set = value => update(previous => ({ ...previous, note:{ ...previous.note, [key]:value } }));
  if (name !== 'weight') {
    const points = name === 'age' ? sharedAgePoints(state, definition) : '';
    return <Field field={{ ...SHARED_FIELDS[name], text:optional ? `${SHARED_FIELDS[name].label}, optional` : undefined, hint:points ? `Scores ${points}` : undefined }} value={n[key]} onChange={set} />;
  }
  const shown = typeof weightText === 'string' && weightEntryKg(weightText, unit) === n.weight ? weightText : displayWeight(n.weight ?? '', unit);
  // Judged in kilograms, as the scores read it: 350 kg shows as 771.62 lb, a hundredth over the limit in pounds.
  return <Field field={{ ...SHARED_FIELDS.weight, label:`Weight (${unit})`, max:weightLimit(unit) }} flag={entryIssue(n.weight, SHARED_RANGES.weight, [0, weightLimit(unit), 1])} value={shown} onChange={next => { setWeightText(next); set(weightEntryKg(next, unit)); }}
    after={<fieldset className="segmented unit-toggle"><legend className="sr-only">Weight unit</legend>{UNITS.map(option => <label key={option}><input type="radio" name={unitName} checked={unit === option} onChange={() => { setWeightText(null); update(previous => ({ ...previous, weightUnit:option })); }} /><span>{option}</span></label>)}</fieldset>} />;
}

function Result({ definition, progress, parts, stale }) {
  const { figure, detail } = parts || { figure:'Pending', detail:progress.status };
  // Read aloud as "name: figure — detail". On screen the figure leads, and what is still missing stands alone.
  return <div className="workspace-result calc-result" role="status" data-pending={!parts || undefined} data-words={figure.length > 8 || undefined} data-long={`${figure}${detail || ''}`.length > 200 || undefined}>
    <span className={parts ? 'calc-result-name' : 'sr-only'}>{definition.name}<span className="sr-only">: </span></span><strong className={parts ? 'calc-result-figure' : 'sr-only'}>{figure}</strong>{detail && <span className="calc-result-detail"><span className="sr-only"> — </span>{detail}</span>}
    {parts && stale && <span className="calc-result-stale">Old entries: different patient?</span>}
  </div>;
}

// A number being typed passes through others: 80 kg starts as 8. No result shows until a pause, Enter or leaving the
// field. A press that leaves the field finishes first: the result it brings back must not move the button under it.
const TYPING_MS = 1000, PRESS_MS = 100;
function useTyping() {
  const [typing, setTyping] = useState(false), timer = useRef(0), pressed = useRef(false);
  const settle = () => { clearTimeout(timer.current); setTyping(false); };
  const settleIn = delay => { clearTimeout(timer.current); timer.current = setTimeout(() => pressed.current ? settleIn(PRESS_MS) : settle(), delay); };
  useEffect(() => {
    const down = () => { pressed.current = true; }, up = () => { pressed.current = false; };
    window.addEventListener('pointerdown', down, true); ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, up, true));
    return () => { clearTimeout(timer.current); window.removeEventListener('pointerdown', down, true); ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, up, true)); };
  }, []);
  return [typing, settle, {
    onKeyDown: event => {
      if (event.target.type !== 'number' || event.ctrlKey || event.metaKey || event.altKey || /^(?:Tab|Shift|Escape|Arrow)/.test(event.key)) return;
      if (event.key === 'Enter') { settle(); return; }
      setTyping(true); settleIn(TYPING_MS);
    },
    onBlur: () => settleIn(PRESS_MS)
  }];
}

function Card({ state, update, definition, selected, pinned, visible, copyContext, keepOpen, caution, onToggle, typing, settle, copied, onCopied }) {
  const data = state.supplementary?.[definition.id] || {}, settled = calculatorProgress(state,definition);
  const progress = typing && settled.value ? { ...settled, value:null, status:'Waiting for the full number' } : settled, parts = calculatorResultParts(state,definition,progress.value);
  const epoch = useRef(0), fallback = useRef(null), [copyState, setCopyState] = useState(null);
  const copyText = reviewedCalculatorText(state,definition);
  const context = JSON.stringify([state.note, data, copyText, visible, copyContext]);
  const previousContext = useRef(context);
  // A generation, rather than result equality, prevents edit-and-revert from
  // reattaching an old clipboard acknowledgement to a newly completed result.
  if (previousContext.current !== context) { previousContext.current = context; epoch.current += 1; }
  // The clipboard holds one result, so only the card copied last says so.
  const currentCopy = copied === definition.id && copyState?.epoch === epoch.current ? copyState : null;
  // Clearing remounts the fields, so a number none of them could read goes too.
  const [cleared, setCleared] = useState(0);
  useEffect(() => () => { epoch.current += 1; }, []);
  useEffect(() => { if (currentCopy?.failed) { fallback.current?.focus(); fallback.current?.select(); } }, [currentCopy]);
  const edit = (key, next) => { epoch.current += 1; update(previous => updateSupplementaryField(previous,definition.id,key,typeof next === 'function' ? next(previous.supplementary?.[definition.id]?.[key]) : next)); };
  // NIHSS: `filled` names the items the button set, so the result can say they were not scored one by one.
  const score = (key, next) => { edit(key, next); if (data.filled?.includes(key)) edit('filled', ids => ids.filter(id => id !== key)); };
  const fillZeros = event => {
    const blank = definition.fields.filter(field => data[field.key] === undefined).map(field => field.key);
    if (!window.confirm(`Set ${blank.length} unanswered item${blank.length === 1 ? '' : 's'} to 0? Only do this after examining each one.`)) return;
    blank.forEach(key => edit(key, '0')); edit('filled', (ids = []) => [...ids, ...blank]);
    event.target.closest('.calc-card').querySelector('.nihss-row input:checked').focus({ preventScroll:true });
  };
  const copy = async () => {
    if (!visible || !copyText) return;
    settle(); onCopied(definition.id);
    const request = ++epoch.current;
    setCopyState(null);
    try {
      await navigator.clipboard.writeText(copyText);
      if (request === epoch.current) setCopyState({ epoch:request, failed:false });
    } catch {
      if (request === epoch.current) setCopyState({ epoch:request, failed:true, text:copyText });
    }
  };
  const clear = event => {
    if (!window.confirm(`Clear all ${definition.name} entries?${definition.shared ? ' Shared age, sex, weight and height stay.' : ''}`)) return;
    epoch.current += 1;
    update(previous => ({ ...previous, supplementary:{ ...previous.supplementary, [definition.id]:{} } }));
    setCleared(count => count + 1);
    const card = event.target.closest('.calc-card');
    requestAnimationFrame(() => card.querySelector('.calc-grid :is(select, input), .nihss-row input')?.focus());
  };
  const answers = [...definition.fields.map(field => data[field.key]), ...(definition.regions || []).map(region => data.regions?.[region.key])];
  const rope = definition.id === 'pascal' ? supplementaryResult(state,'rope') : null;
  // The two-pane layout's worksheet is the pane title, always open: its summary neither toggles nor shows
  // a disclosure marker (shell.css), and is no tab stop; a pick in the index, and a deep link to a worksheet
  // without fields, still focus it. Shift+Tab then returns to the worksheet's own entry, not to the last one.
  return <details id={`calc-${definition.id}`} className="tool-target calc-card" open={selected || undefined} hidden={!visible} onToggle={onToggle && (event => { if (event.target === event.currentTarget) onToggle(definition.id, event.currentTarget.open); })}>
    <summary tabIndex={pinned ? -1 : 0} onClick={pinned ? event => event.preventDefault() : undefined} onKeyDown={pinned ? event => { if (event.key === 'Tab' && event.shiftKey) { event.preventDefault(); event.currentTarget.closest('.calc-split').querySelector('[aria-current="true"]').focus(); } } : undefined}><span className="calc-summary-name" role="heading" aria-level={pinned ? 3 : 4}>{definition.name}</span>{/* The score renders only while the card is closed (shell.css hides it when open), which is
      exactly the state in which the body's role=status Result is out of the accessibility tree: aria-hidden here
      left a finished worksheet's score in no form at all, so the list read as names alone. It joins the summary's
      name instead ("ABCD²: 5/7", with the separator inside the span the rule hides), and the heading above it
      still names the worksheet alone. */}
      {parts && <span className="calc-summary-score"><span className="sr-only">: </span>{parts.figure}</span>}</summary>
    <div className="calc-body">
      <div key={cleared}>
        {definition.id === 'pascal' && <p className="workspace-help calc-shared"><span>RoPE: <b data-missing={!rope || undefined}>{rope ? `${rope.score}/10` : 'incomplete'}</b></span> <a href="#/tools/rope">RoPE worksheet</a></p>}
        {definition.id === 'mrs-descriptors' && <ol start={0} className="workspace-help calc-descriptors">{MRS_DESCRIPTORS.map((text,index) => <li key={index}>{text}</li>)}</ol>}
        {definition.fields[0]?.type === 'choice' ? <><div className="nihss-grid">{definition.fields.map(field => <Field key={field.key} field={field} value={data[field.key]} filled={data.filled?.includes(field.key) && data[field.key] === '0'} onChange={next => score(field.key,next)} />)}</div>
          {progress.unanswered > 0 && progress.unanswered < progress.total && <button type="button" className="workspace-secondary-action" onClick={fillZeros}>Set the rest to 0</button>}</> : answers.length > 0 && <div className="calc-grid">
          {['shared', 'sharedOptional'].map(kind => (definition[kind] || []).map(key => <SharedField key={key} name={key} optional={kind === 'sharedOptional'} state={state} definition={definition} update={update} />))}
          {definition.fields.filter(field => fieldShown(field, data)).map(field => <Field key={field.key} field={field} value={data[field.key]} onChange={next => edit(field.key,next)} />)}
          {definition.regions && <p className="workspace-field calc-item"><b>Early ischemic change</b></p>}
          {definition.regions?.map(region => { const text = `${region.label}${region.weight === 2 ? ' (2 points)' : ''}`; return <Field key={region.key} field={{type:'truth',label:`Early ischemic change: ${text}`,text}} value={data.regions?.[region.key]} onChange={next => edit('regions',previous => ({ ...previous, [region.key]:next }))} />; })}
        </div>}
      </div>
      <div className="calc-outcome">
        {caution}
        <Result definition={definition} progress={progress} parts={parts} stale={Boolean(caution)} />
        {parts && definition.note && <p className="workspace-help">{definition.note}</p>}
        {progress.value?.bang && <p className="workspace-help">BANG: BMI &gt;35 {progress.value.bang.bmi ? 'Yes' : 'No'} · age &gt;50 {progress.value.bang.age ? 'Yes' : 'No'} · neck &gt;40 cm {progress.value.bang.neck ? 'Yes' : 'No'} · male {progress.value.bang.male ? 'Yes' : 'No'} (unrounded values).</p>}
        {/* Always rendered, so a caution is announced when it appears. */}
        <div role="status">{resultCautions(progress.value).map(text => <p key={text} className="workspace-result" data-tone="caution">{text}</p>)}</div>
        <div className="calc-actions"><button type="button" className="workspace-secondary-action" disabled={!copyText} onClick={copy}>Copy result</button>
          {answers.length > 0 && <button type="button" className="workspace-secondary-action calc-clear" disabled={!answers.some(answer => (answer ?? '') !== '')} onClick={clear}>Clear entries</button>}</div>
        {/* Always rendered, so the copy outcome is announced (a live region inserted with its text often is not).
            A polite live region rather than a second status: the result line above is this card's status. */}
        <div aria-live="polite" className={currentCopy ? 'workspace-result' : undefined}>{currentCopy && (currentCopy.failed ? <><p>Clipboard unavailable. Select this result and copy it manually.</p><label className="workspace-field"><span>Result text</span><textarea ref={fallback} aria-label={`${definition.name} copy fallback`} readOnly rows={6} value={currentCopy.text} /></label></> : `${definition.name} copied.`)}</div>
      </div>
    </div>
    <details className="source-limits" {...keepOpen(definition.id)}><summary>Source / limits</summary><p>{definition.limits}</p><p>{definition.reviewScope}{definition.reviewedAt ? ` Scoring/descriptor check: ${definition.reviewedAt}.` : ''}</p><a href={definition.sourceUrl} target="_blank" rel="noopener noreferrer">{definition.sourceLabel}</a>{definition.verificationUrl && <p><a href={definition.verificationUrl} target="_blank" rel="noopener noreferrer">Verification source</a></p>}</details>
  </details>;
}

export default function SupplementaryCalculators({ state, update, tool, request, query = '', caution, opened, onOpen, definitions: calculatorDefinitions }) {
  const root = useRef(null);
  const wide = useWideReadingPane();
  // Which worksheets have "Source / limits" open, held here and not in the <details> itself: the two-pane branch below
  // is chosen by viewport width, Chrome lays print out at the paper width, and that crosses the breakpoint — so every
  // print, and every ordinary resize across it, remounted the cards and closed where a worksheet does not apply.
  const [openLimits, setOpenLimits] = useState({});
  const keepOpen = id => ({
    open: Boolean(openLimits[id]),
    onToggle: event => {
      if (event.target !== event.currentTarget) return;
      const open = event.currentTarget.open;
      setOpenLimits(previous => previous[id] === open ? previous : { ...previous, [id]: open });
    }
  });
  // The worksheets left open, the one in use last. The list and the two-pane layout share them, so turning the device,
  // printing or coming back to this page keeps the worksheet; a link opens its own.
  const [typing, settle, typingHandlers] = useTyping(), [copied, setCopied] = useState();
  const linked = () => { const id = tool || opened; return { tool, request, id, open: id ? [id] : [] }; };
  const [picked, setPicked] = useState(linked), chosen = useRef(false);
  if (picked.tool !== tool || picked.request !== request) setPicked({ tool, request, ...(tool
    ? { id: tool, open: [...picked.open.filter(id => id !== tool), tool], from: picked.tool ? picked.from : picked.id }
    : { id: picked.from || picked.id, open: picked.open }) });
  const current = picked.id;
  const visible = item => query.trim() ? matchesCalculatorSearch(item,query) : !tool || item.id === current;
  const listed = calculatorDefinitions.filter(item => query.trim() ? matchesCalculatorSearch(item, query) : true);
  const activeId = listed.some(item => item.id === current) ? current : listed[0]?.id;
  const choose = id => setPicked({ tool, request, id, open: [id] });
  const toggled = (id, open) => setPicked(previous => {
    if (previous.open.includes(id) === open) return previous;
    const next = open ? [...previous.open, id] : previous.open.filter(item => item !== id);
    // A linked worksheet is the page, closed or not.
    return { ...previous, id: tool ? previous.id : next.at(-1), open: next };
  });
  const pane = wide && !query.trim() && (!tool || listed.some(item => item.id === tool));
  const shownId = pane ? activeId : current;
  useEffect(() => { onOpen?.(shownId); if (pane && !current && shownId) choose(shownId); }, [shownId, pane, current]);
  // Back from a worksheet another one linked to (PASCAL to RoPE): the first is shown again.
  const lastTool = useRef(tool);
  useEffect(() => {
    if (!tool && lastTool.current && current !== lastTool.current) { const title = root.current.querySelector(`[id="calc-${current}"] > summary`); title?.scrollIntoView?.({block:'nearest'}); title?.focus({preventScroll:true}); }
    lastTool.current = tool;
  }, [tool]);
  useEffect(() => {
    if (!tool) return;
    const target = [...(root.current?.querySelectorAll('details[id]') || [])].find(node => node.id === `calc-${tool}`);
    if (target) {
      const first = target.querySelector('.calc-grid :is(select, input), .nihss-row input') || target.querySelector('summary');
      target.open = true; target.scrollIntoView?.({block:'start'});
      // In a Yes/No pair focus belongs on the chosen answer.
      (first.closest('[role="radiogroup"]')?.querySelector(':checked') || first).focus({preventScroll:true});
    }
    // The two-pane index also shows where the link landed, however far down its list that is (by now the index
    // is stuck, so only the index scrolls).
    root.current?.querySelector('.calc-index [aria-current="true"]')?.scrollIntoView?.({block:'nearest'});
  }, [tool, request]);
  // A worksheet picked in the index shows from its title, which takes focus: the scroll keys, the next Tab and a
  // screen reader then follow the pick. The title rather than the first question, where Page Down would change an answer.
  useEffect(() => {
    if (!chosen.current) return;
    chosen.current = false;
    const title = root.current.querySelector('.calc-split .calc-card > summary');
    title?.scrollIntoView?.({block:'nearest'}); title?.focus({preventScroll:true});
  }, [picked]);
  return <div ref={root} className="supplementary-calculators" role="group" aria-label="Worksheets" {...typingHandlers}>
    {tool && !query.trim() && !calculatorDefinitions.some(item => item.id === tool) && <p role="status">Calculator unavailable.</p>}
    <h2 hidden={!calculatorDefinitions.some(visible) && !pane}>Scores and grading scales</h2>
    {pane ? <div className="calc-split"><nav className="calc-index" aria-label="Calculators">{[...new Set(listed.map(item => item.category))].map(category => <div key={category}><h3>{category}</h3><ul>{listed.filter(item => item.category === category).map(definition => <li key={definition.id}><button type="button" aria-current={definition.id === activeId ? 'true' : undefined} onClick={() => { chosen.current = true; choose(definition.id); }}>{definition.name}</button></li>)}</ul></div>)}</nav><div>{listed.filter(definition => definition.id === activeId).map(definition => <Card key={definition.id} state={state} update={update} definition={definition} selected pinned visible caution={caution} copyContext={`${tool || ''}\n${query}`} keepOpen={keepOpen} typing={typing} settle={settle} copied={copied} onCopied={setCopied} />)}</div></div> : [...new Set(calculatorDefinitions.map(item => item.category))].map(category => <section key={category} aria-label={category} hidden={!calculatorDefinitions.some(item => item.category === category && visible(item))}><h3>{category}</h3>{calculatorDefinitions.filter(item => item.category === category).map(definition => <Card key={definition.id} state={state} update={update} definition={definition} selected={picked.open.includes(definition.id)} visible={visible(definition)} caution={caution} onToggle={query.trim() ? undefined : toggled} copyContext={`${tool || ''}\n${query}`} keepOpen={keepOpen} typing={typing} settle={settle} copied={copied} onCopied={setCopied} />)}</section>)}
  </div>;
}
