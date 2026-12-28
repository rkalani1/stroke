import React, { useEffect, useId, useRef, useState } from 'react';
import { reviewedGcs } from '../encounter-clinical-review.js';
import { supplementaryResult, supplementaryReviewed, supplementarySourceKey, updateSupplementaryField, applySupplementaryScore, canApplySupplementaryScore, SUPPLEMENTARY_APPLY_IDS, MRS_DESCRIPTORS } from '../supplementary-calculators.js';
import { matchesCalculatorSearch, reviewedCalculatorText, calculatorProgress, calculatorResultParts, resultCautions, calculatorEntryIssue, sharedAgePoints } from '../calculator-utilities.js';
import { useNumericEntry } from '../clinical/numeric-entry-control.js';
import { weightEntryKg } from '../clinical/weight-entry.js';
import { displayWeight, weightLimit } from '../encounter-inputs.js';
import { usePartialEntry } from './Field.jsx';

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

// Worksheets whose result can reach the Encounter. Only these keep an explicit
// attestation; every other worksheet scores live from explicit answers.
const NOTE_IDS = ['phq2', 'stop-bang'];
// Encounter values a worksheet can ask for itself when the Encounter has none: the same entry, in the stored unit.
const SHARED_FIELDS = {
  age: { type:'number', label:'Age (years)', min:0, max:120 },
  sex: { type:'select', label:'Sex', options:[['M','Male'],['F','Female']] },
  weight: { type:'number', label:'Weight (kg)', min:0, max:350 },
  height: { type:'number', label:'Height (cm)', min:50, max:250 }
};
// The weight is the one shared field with a unit the clinician chose in the Encounter, and this is the only
// other place the app asks for the weight itself. The field follows that selection — label, range and
// conversion — so a clinician who selected pounds is not handed a kilogram field whose figure the dose then
// reads as kilograms (176 lb entered here became a 176 kg patient and a capped 25 mg tenecteplase dose).
const sharedWeightField = unit => unit === 'lb' ? { ...SHARED_FIELDS.weight, label:'Weight (lb)', max:weightLimit('lb') } : SHARED_FIELDS.weight;
const noteKey = key => key === 'height' ? 'heightCm' : key;
const APPLY_SCOPE = { abcd2:'Acute TIA Encounter only.', 'aspects-regions':'Acute ischemic Encounter only.', 'pc-aspects-regions':'Acute ischemic Encounter only.' };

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

function Field({ field, value, onChange }) {
  // An entry the score cannot use is named in the label block, which keeps the input level with its row. A number
  // the control could not read at all ("2e", "-") records nothing and fires no further change event, so the field
  // is checked on leaving it and names itself in the Encounter's own words (usePartialEntry in Field.jsx).
  const id = useId(), { setPartial, issue: unreadable } = usePartialEntry('number');
  // The same reader the Encounter's number fields use, so a decimal comma, another numeral system or a second
  // decimal point reaches the score as written or is refused here in the same words (src/clinical/numeric-entry.js).
  // The range given to it is the field's declared one; the three worksheet entries STRICTER narrows in
  // calculator-utilities.js keep their own flag, which fires on the recorded value as before.
  const { issue: refused, onChange: record, handlers } = useNumericEntry({ value, onChange, range: { min: field.min, max: field.max, integer: (field.step || 'any') !== 'any' } });
  const issue = refused || (unreadable && !String(value ?? '').trim() ? unreadable : calculatorEntryIssue(field, value)), described = issue || field.hint ? id : undefined;
  const label = <span>{field.text || field.label}{described && <small id={id} role={refused || (unreadable && issue === unreadable) ? 'alert' : undefined} className={issue ? 'field-error' : undefined}>{issue || field.hint}</small>}</span>;
  if (field.type === 'truth') return <div className="workspace-field calc-item">{label}<YesNo label={field.label} value={value} onChange={onChange} /></div>;
  return <label className="workspace-field calc-item" data-stacked={field.options?.some(([,text]) => text.length > INLINE_OPTION) || undefined}>{label}{field.options ?
    <select aria-label={field.label} aria-describedby={described} value={value ?? ''} onChange={event => onChange(event.target.value)}>
      <option value="">Select…</option>{field.options.map(([key,text]) => <option key={key} value={key}>{text}</option>)}
    </select> : <input aria-label={field.label} type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step || 'any'} value={value ?? ''} aria-invalid={issue ? true : undefined} aria-describedby={described} {...handlers} onBlur={event => setPartial(event.target.validity.badInput)} onChange={event => { setPartial(false); record(event.target.value); }} />}</label>;
}

// Where the Encounter has an address for the value itself, the link opens it there.
const SHARED_ROUTES = { gcs:'/gcs', mrs:'/mrs', sahCause:'/section/diagnosis-details' };
function SharedInputs({ state, definition, keys }) {
  const n = state.note || {}, values = { age:['Age',n.age,'y'], sex:['Sex',n.sex === 'M' ? 'Male' : n.sex === 'F' ? 'Female' : '', ''], bp:['Presenting BP',n.presentingBP,'mmHg'], mrs:['Baseline mRS',n.premorbidMRS,''], gcs:['GCS',reviewedGcs(state.gcs || {}),''], weight:['Weight',n.weight,'kg'], height:['Height',n.heightCm,'cm'], mtici:['Recorded mTICI',n.ticiScore,''], sahCause:['SAH cause',state.details?.sahCause,''] };
  if (!keys.length) return null;
  // An age-weighted score names what the shared age adds, as its own items name their points.
  const agePoints = sharedAgePoints(state, definition);
  return <p className="workspace-help calc-shared"><span>From Encounter: {keys.map((key, index) => { const [label,value,unit] = values[key], missing = value === null || value === undefined || String(value).trim() === ''; return <React.Fragment key={key}><span>{label} <b data-missing={missing || undefined}>{missing ? 'not documented' : `${value}${unit ? ` ${unit}` : ''}`}</b>{key === 'age' && !missing && agePoints ? ` (${agePoints})` : ''}{index < keys.length - 1 && ' ·'}</span> </React.Fragment>; })}</span><a href={`#/encounter${SHARED_ROUTES[keys[0]] || ''}`}>Edit in Encounter</a></p>;
}

function Result({ definition, progress, parts }) {
  const { figure, detail } = parts || { figure:'Pending', detail:progress.status };
  // Read aloud as "name: figure — detail". On screen the figure leads, and what is still missing stands alone.
  return <div className="workspace-result calc-result" role="status" data-pending={!parts || undefined} data-words={figure.length > 8 || undefined} data-long={`${figure}${detail || ''}`.length > 200 || undefined}>
    <span className={parts ? 'calc-result-name' : 'sr-only'}>{definition.name}<span className="sr-only">: </span></span><strong className={parts ? 'calc-result-figure' : 'sr-only'}>{figure}</strong>{detail && <span className="calc-result-detail"><span className="sr-only"> — </span>{detail}</span>}
  </div>;
}

function EncounterUse({ state, definition, complete, edit, update }) {
  const id = definition.id, attested = supplementaryReviewed(state,id), applied = state.supplementary?.applied?.[id];
  // Applying the score is announced, because the badge is inserted carrying its text. Withdrawing it was not: the
  // badge was deleted, and a removal is outside the default aria-relevant, so a clinician who had heard the score
  // placed in the Encounter heard nothing when a later edit took it out again — and the note then carried no score.
  // The region stays once it has something to say, and says the withdrawal as a state instead of disappearing.
  const [carried, setCarried] = useState(Boolean(applied));
  if (applied && !carried) setCarried(true);
  const appliedStatus = applied ? `In Encounter: ${applied.value}` : carried ? `${definition.name} no longer applied to the Encounter.` : '';
  const attestation = <label className="workspace-check calc-attest"><input type="checkbox" disabled={!complete} checked={attested} onChange={event => edit('reviewed',event.target.checked)} /> Inputs and source limits reviewed</label>;
  if (NOTE_IDS.includes(id)) return <div className="calc-encounter">{attestation}<p className="workspace-help">Adds the score to follow-up notes; later edits clear it.</p></div>;
  return <div className="calc-encounter">{attestation}
    <div className="calc-actions"><button type="button" className="workspace-secondary-action" disabled={!canApplySupplementaryScore(state,id)} onClick={() => update(previous => applySupplementaryScore(previous,id))}>Use in Encounter</button>
      {appliedStatus && <span className="workspace-help calc-applied" role="status" data-withdrawn={applied ? undefined : true}>{appliedStatus}</span>}</div>
    <p className="workspace-help">Replaces the Encounter score; later edits clear it. {APPLY_SCOPE[id]}</p>
  </div>;
}

function Card({ state, update, definition, selected, pinned, visible, copyContext, keepOpen }) {
  // Asked for here only when the Encounter had none on opening: a value documented there is shown, not edited, so
  // a worksheet used for someone else cannot overwrite the current patient's.
  const shared = definition.shared || [], [asked] = useState(() => shared.filter(key => SHARED_FIELDS[key] && !String(state.note?.[noteKey(key)] ?? '').trim()));
  // The typed pound text, kept only while it still represents the stored kilograms, so an entry in progress
  // ("176.") is not rewritten under the caret by the figure it converts back to. The Encounter keeps its own
  // weightEntry for the same reason.
  const [weightText, setWeightText] = useState(null);
  const data = state.supplementary?.[definition.id] || {}, progress = calculatorProgress(state,definition,asked), parts = calculatorResultParts(state,definition,progress.value);
  const weightUnit = state.weightUnit === 'lb' ? 'lb' : 'kg';
  const weightShown = typeof weightText === 'string' && weightEntryKg(weightText, weightUnit) === state.note?.weight ? weightText : displayWeight(state.note?.weight ?? '', weightUnit);
  const epoch = useRef(0), fallback = useRef(null), [copyState, setCopyState] = useState(null);
  const context = JSON.stringify([supplementarySourceKey(state,definition.id), data, visible, copyContext]);
  const previousContext = useRef(context);
  // A generation, rather than result equality, prevents edit-and-revert from
  // reattaching an old clipboard acknowledgement to a newly completed result.
  if (previousContext.current !== context) { previousContext.current = context; epoch.current += 1; }
  const currentCopy = copyState?.epoch === epoch.current ? copyState : null;
  const copyText = reviewedCalculatorText(state,definition);
  useEffect(() => () => { epoch.current += 1; }, []);
  useEffect(() => { if (currentCopy?.failed) { fallback.current?.focus(); fallback.current?.select(); } }, [currentCopy]);
  const edit = (key, next) => { epoch.current += 1; update(previous => updateSupplementaryField(previous,definition.id,key,typeof next === 'function' ? next(previous.supplementary?.[definition.id]?.[key]) : next)); };
  const editShared = (key, next) => { epoch.current += 1; update(previous => ({ ...previous, note:{ ...previous.note, [noteKey(key)]:next } })); };
  const copy = async () => {
    if (!visible || !copyText) return;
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
    if (!window.confirm(`Clear all ${definition.name} entries?${definition.shared ? ' Encounter values stay.' : ''}`)) return;
    epoch.current += 1;
    update(previous => Object.keys(data).reduce((next, key) => updateSupplementaryField(next,definition.id,key), previous));
    event.target.closest('.calc-card').querySelector('.calc-grid :is(select, input)').focus();
  };
  const answers = [...definition.fields.map(field => data[field.key]), ...(definition.regions || []).map(region => data.regions?.[region.key])];
  const encounterUse = SUPPLEMENTARY_APPLY_IDS.includes(definition.id) || NOTE_IDS.includes(definition.id);
  const rope = definition.id === 'pascal' ? supplementaryResult(state,'rope') : null;
  // The two-pane layout's worksheet is the pane title, always open: its summary neither toggles nor shows
  // a disclosure marker (shell.css), and is no tab stop; a pick in the index, and a deep link to a worksheet
  // without fields, still focus it. Shift+Tab then returns to the worksheet's own entry, not to the last one.
  return <details id={`calc-${definition.id}`} className="tool-target calc-card" open={selected || undefined} hidden={!visible}>
    <summary tabIndex={pinned ? -1 : 0} onClick={pinned ? event => event.preventDefault() : undefined} onKeyDown={pinned ? event => { if (event.key === 'Tab' && event.shiftKey) { event.preventDefault(); event.currentTarget.closest('.calc-split').querySelector('[aria-current="true"]').focus(); } } : undefined}><span className="calc-summary-name" role="heading" aria-level={pinned ? 3 : 4}>{definition.name}</span>{/* The score renders only while the card is closed (shell.css hides it when open), which is
      exactly the state in which the body's role=status Result is out of the accessibility tree: aria-hidden here
      left a finished worksheet's score in no form at all, so the list read as names alone. It joins the summary's
      name instead ("ABCD²: 5/7", with the separator inside the span the rule hides), and the heading above it
      still names the worksheet alone. */}
      {parts && <span className="calc-summary-score"><span className="sr-only">: </span>{parts.figure}</span>}</summary>
    <div className="calc-body">
      <div>
        <SharedInputs state={state} definition={definition} keys={shared.filter(key => !asked.includes(key))} />
        {definition.id === 'pascal' && <p className="workspace-help calc-shared"><span>RoPE: <b data-missing={!rope || undefined}>{rope ? `${rope.score}/10` : 'incomplete'}</b></span> <a href="#/tools/rope">RoPE worksheet</a></p>}
        {definition.id === 'mrs-descriptors' && <ol start={0} className="workspace-help calc-descriptors">{MRS_DESCRIPTORS.map((text,index) => <li key={index}>{text}</li>)}</ol>}
        {answers.length > 0 && <div className="calc-grid">{asked.map(key => key === 'weight' ? <Field key={key} field={{ ...sharedWeightField(weightUnit), hint:'Also entered in the Encounter' }} value={weightShown} onChange={next => { setWeightText(next); editShared('weight', weightEntryKg(next, weightUnit)); }} /> : <Field key={key} field={{ ...SHARED_FIELDS[key], hint:'Also entered in the Encounter' }} value={state.note?.[noteKey(key)]} onChange={next => editShared(key,next)} />)}
          {definition.fields.map(field => <Field key={field.key} field={field} value={data[field.key]} onChange={next => edit(field.key,next)} />)}
          {definition.regions && <p className="workspace-field calc-item"><b>Early ischemic change</b></p>}
          {definition.regions?.map(region => { const text = `${region.label}${region.weight === 2 ? ' (2 points)' : ''}`; return <Field key={region.key} field={{type:'truth',label:`Early ischemic change: ${text}`,text}} value={data.regions?.[region.key]} onChange={next => edit('regions',previous => ({ ...previous, [region.key]:next }))} />; })}
        </div>}
      </div>
      <div className="calc-outcome">
        <Result definition={definition} progress={progress} parts={parts} />
        {progress.value?.bang && <p className="workspace-help">BANG: BMI &gt;35 {progress.value.bang.bmi ? 'Yes' : 'No'} · age &gt;50 {progress.value.bang.age ? 'Yes' : 'No'} · neck &gt;40 cm {progress.value.bang.neck ? 'Yes' : 'No'} · male {progress.value.bang.male ? 'Yes' : 'No'} (unrounded values).</p>}
        {resultCautions(progress.value).map(text => <p key={text} className="workspace-result" data-tone="caution" role="status">{text}</p>)}
        <div className="calc-actions"><button type="button" className="workspace-secondary-action" disabled={!copyText} onClick={copy}>Copy result</button>
          {answers.length > 0 && <button type="button" className="workspace-secondary-action calc-clear" disabled={!answers.some(answer => (answer ?? '') !== '')} onClick={clear}>Clear entries</button>}</div>
        {/* Always rendered, so the copy outcome is announced (a live region inserted with its text often is not).
            A polite live region rather than a second status: the result line above is this card's status. */}
        <div aria-live="polite" className={currentCopy ? 'workspace-result' : undefined}>{currentCopy && (currentCopy.failed ? <><p>Clipboard unavailable. Select this result and copy it manually.</p><label className="workspace-field"><span>Result text</span><textarea ref={fallback} aria-label={`${definition.name} copy fallback`} readOnly rows={6} value={currentCopy.text} /></label></> : `${definition.name} copied.`)}</div>
        {encounterUse && <EncounterUse state={state} definition={definition} complete={progress.complete} edit={edit} update={update} />}
      </div>
    </div>
    <details className="source-limits" {...keepOpen(definition.id)}><summary>Source / limits</summary><p>{definition.limits}</p><p>{definition.reviewScope}{definition.reviewedAt ? ` Scoring/descriptor check: ${definition.reviewedAt}.` : ''}</p><a href={definition.sourceUrl} target="_blank" rel="noopener noreferrer">{definition.sourceLabel}</a>{definition.verificationUrl && <p><a href={definition.verificationUrl} target="_blank" rel="noopener noreferrer">Verification source</a></p>}</details>
  </details>;
}

export default function SupplementaryCalculators({ state, update, tool, query = '', definitions: calculatorDefinitions }) {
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
  const [picked, setPicked] = useState({ tool });
  // A worksheet picked in the index stays until the next link.
  if (picked.tool !== tool) setPicked({ tool });
  const current = picked.id || tool;
  const visible = item => query.trim() ? matchesCalculatorSearch(item,query) : !tool || item.id === current;
  const listed = calculatorDefinitions.filter(item => query.trim() ? matchesCalculatorSearch(item, query) : true);
  const activeId = listed.some(item => item.id === current) ? current : listed[0]?.id;
  const pane = wide && !query.trim() && (!tool || listed.some(item => item.id === tool));
  useEffect(() => {
    if (!tool) return;
    const target = [...(root.current?.querySelectorAll('details[id]') || [])].find(node => node.id === `calc-${tool}`);
    if (target) {
      const first = target.querySelector('.calc-grid :is(select, input)') || target.querySelector('summary');
      target.open = true; target.scrollIntoView?.({block:'start'});
      // In a Yes/No pair focus belongs on the chosen answer.
      (first.closest('[role="radiogroup"]')?.querySelector(':checked') || first).focus({preventScroll:true});
    }
    // The two-pane index also shows where the link landed, however far down its list that is (by now the index
    // is stuck, so only the index scrolls).
    root.current?.querySelector('.calc-index [aria-current="true"]')?.scrollIntoView?.({block:'nearest'});
  }, [tool]);
  // A worksheet picked in the index shows from its title, which takes focus: the scroll keys, the next Tab and a
  // screen reader then follow the pick. The title rather than the first question, where Page Down would change an answer.
  useEffect(() => {
    if (!picked.id) return;
    const title = root.current.querySelector('.calc-split .calc-card > summary');
    title.scrollIntoView?.({block:'nearest'}); title.focus({preventScroll:true});
  }, [picked]);
  return <div ref={root} className="supplementary-calculators" role="group" aria-label="Worksheets">
    {tool && !query.trim() && !calculatorDefinitions.some(item => item.id === tool) && <p role="status">Calculator unavailable.</p>}
    <h2 hidden={!calculatorDefinitions.some(visible) && !pane}>Scores and grading scales</h2>
    {pane ? <div className="calc-split"><nav className="calc-index" aria-label="Calculators">{[...new Set(listed.map(item => item.category))].map(category => <div key={category}><h3>{category}</h3><ul>{listed.filter(item => item.category === category).map(definition => <li key={definition.id}><button type="button" aria-current={definition.id === activeId ? 'true' : undefined} onClick={() => setPicked({ tool, id:definition.id })}>{definition.name}</button></li>)}</ul></div>)}</nav><div>{listed.filter(definition => definition.id === activeId).map(definition => <Card key={definition.id} state={state} update={update} definition={definition} selected pinned visible copyContext={`${tool || ''}\n${query}`} keepOpen={keepOpen} />)}</div></div> : [...new Set(calculatorDefinitions.map(item => item.category))].map(category => <section key={category} aria-label={category} hidden={!calculatorDefinitions.some(item => item.category === category && visible(item))}><h3>{category}</h3>{calculatorDefinitions.filter(item => item.category === category).map(definition => <Card key={definition.id} state={state} update={update} definition={definition} selected={current === definition.id} visible={visible(definition)} copyContext={`${tool || ''}\n${query}`} keepOpen={keepOpen} />)}</section>)}
  </div>;
}
