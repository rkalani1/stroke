import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LocalStudies, LocalStudiesNote } from './LocalStudies.jsx';
import { buttonClass, chipRow, longDates, pairedChipRow, shown, shownPhase } from './trial-display.js';
import { useDialogChrome } from './use-dialog-chrome.js';
import { localStudies } from '../evidence/localStudies.js';
import { screenerTrials } from '../evidence/screenerTrials.js';
import { eligibilityTables } from '../evidence/eligibilityTables.js';
import { useNumericEntry } from '../clinical/numeric-entry-control.js';
import { evaluateAll, buildScreenerParams, CLASSIFICATION_NOTE_LABELS, createInitialScreenerState, anchoredOnsetHours, onsetToHours, numericFact, ONSET_PRESETS, STUDY_FACTS, VISIBLE_FACTS, YES_NO, withClassification, NOT_MET_TEXT, enrollmentLabel, getTimeSortingScore, toConfirm, relevantNotMet, potentialMatches, insufficientInformation, registryCheckAgeText, refinerItems, conflictNote, STALE_IMPORT_NOTE, STALE_UNMODELED_NOTE } from '../evidence/screener-eval.js';
import { screenerPrefillFromEncounter, applyEncounterPrefill, applyAnticoagulant, answerFacts, importChanged } from '../evidence/screener-prefill.js';

const CLASSIFICATIONS = Object.entries(CLASSIFICATION_NOTE_LABELS);
const CLASS_SHORT = { ischemic: 'Ischemic', tia: 'TIA', ich: 'ICH', sah: 'SAH', af: 'AF (stroke not required)', other: 'Other population' };
// The database also holds populations the screener does not model.
const DATABASE_CLASSES = Object.entries({ ...CLASS_SHORT, ...CLASSIFICATION_NOTE_LABELS });
const linkClass = '-my-3 shrink-0 py-3 text-sm font-semibold text-link-600 underline';
const chipClass = 'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold';
const statusTone = label => label.startsWith('Recruiting') ? 'bg-ok-50 text-ok-800 dark:bg-ok-950 dark:text-ok-200' : label.startsWith('Before') ? 'bg-warn-50 text-warn-800 dark:bg-warn-950 dark:text-warn-200' : label.startsWith('Not yet') ? 'bg-info-50 text-info-800 dark:bg-info-950 dark:text-info-200' : 'bg-paper-2 text-ink-2';
const STATUS_FILTERS = [['all', 'All'], ['enrolling', 'Recruiting'], ['soon', 'Not yet open'], ['closed', 'Not enrolling']];
// Cards omit their own check date only when every profile shares the single date stated once for the page.
const CHECK_DATES = new Set(screenerTrials.map(trial => trial.externalMetadata?.verificationDate || null));
const SHARED_CHECK = CHECK_DATES.size === 1 ? [...CHECK_DATES][0] : null;
const screenable = trial => !trial.referenceOnly && ['enrolling', 'soon'].includes(trial.status);
// Unscreened lists run from the acute windows to the chronic ones.
const acuteRank = trial => getTimeSortingScore(trial.timeCategory, 'hyperacute');
const LISTED = [...screenerTrials].sort((a, b) => acuteRank(b) - acuteRank(a));
const SCREENED = LISTED.filter(screenable);

// Classification filters describe the stored profile, independently of recruitment
// status. An explicit databaseClassifications list wins (closed profiles whose population
// is not defined by a top-level classification rule never appear in the criteria tables);
// otherwise the classification rule, then table membership, supplies the category.
export function trialClassifications(trial) {
  if (Array.isArray(trial.databaseClassifications) && trial.databaseClassifications.length) return trial.databaseClassifications;
  const criterion = trial.eligibility?.criteria.find(item => item.field === 'classification');
  if (criterion) return Array.isArray(criterion.value) ? criterion.value : [criterion.value];
  return eligibilityTables.filter(table => table.trials.some(item => item.acronym === trial.acronym)).map(table => table.category);
}
function matchesClassification(trial, classification) {
  return classification === 'all' || trialClassifications(trial).includes(classification);
}

// "a · b · c": a line breaks after a dot, never before one, and inside an item only when the item is longer than the line.
const DotList = ({ items }) => items.map((item, i) => <React.Fragment key={i}>{i > 0 && ' '}<span className="inline-block">{item}{i < items.length - 1 && <span className="whitespace-nowrap"> ·</span>}</span></React.Fragment>);
const DateText = ({ date }) => <time dateTime={date}>{longDates(date)}</time>;
export function TrialSourceContext({ trial, now = null }) {
  const m = trial.externalMetadata || {};
  const age = registryCheckAgeText(m.verificationDate, now);
  return <div className="mt-2 text-xs leading-relaxed text-mute" data-trial-source-context={trial.acronym}><p>Registry status at recorded check: {m.registryStatus?.replace(/_/g, ' ').toLowerCase() || 'Not verified'}. Recorded registry check: {m.verificationDate ? <><DateText date={m.verificationDate} />{age && ` (${age})`}</> : 'Not recorded'}.{m.registryLastUpdatePosted && <> Last update posted, as recorded at that check: {longDates(m.registryLastUpdatePosted)}; the live record may be newer.</>}</p><p>{m.localActivationStatus === 'pending' ? <>Local activation: not yet open at the local study-team check of <DateText date={m.localCheckDate} />.</> : m.localActivationStatus === 'not_enrolling' ? <>Local enrollment: closed at the local study-team check of <DateText date={m.localCheckDate} />.</> : 'Local activation: not confirmed here.'} Confirm the current registry record and study-team availability; the recorded check does not establish complete eligibility.</p></div>;
}

// A profile is its own history entry, so Back (a swipe on a phone) closes it and keeps the place in Trials.
function useProfile(active) {
  const [profile, setProfile] = useState(null);
  useEffect(() => { if (!active) setProfile(null); }, [active]);
  useEffect(() => {
    const close = () => setProfile(null);
    addEventListener('popstate', close);
    return () => removeEventListener('popstate', close);
  }, []);
  const open = trial => { history.pushState({ profile: true }, ''); setProfile(trial); };
  const close = () => { setProfile(null); if (history.state?.profile) history.back(); };
  return [active && profile, open, close];
}

function TrialDetailsModal({ trial, onClose, now = null }) {
  const dialogRef = useRef(null), closeRef = useRef(null);
  useDialogChrome({ dialogRef, initialFocusRef: closeRef, onClose });
  return createPortal(<><div className="fixed inset-0 z-[60] bg-slate-950/50" onClick={onClose} aria-hidden="true" /><section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="trial-modal-title" className="trial-details fixed inset-2 z-[61] overflow-y-auto break-words rounded-lg border border-line bg-card px-4 pb-3 text-sm shadow-pop sm:inset-x-4 sm:inset-y-8 sm:mx-auto sm:max-w-2xl">
    <div className="trial-details__head z-10 -mx-4 flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3"><div><h2 id="trial-modal-title" className="font-display text-xl font-bold tracking-tight">{trial.acronym}</h2><p className="text-mute">{trial.exactFullStudyName}</p></div><button ref={closeRef} type="button" className={buttonClass} aria-label="Close trial details" onClick={onClose}>Close</button></div>
    <div className="mt-3"><Chips trial={trial} /></div><StudyWindow trial={trial} />
    <p className="mt-2">{trial.sourceHypothesisText}</p>
    {[['Inclusion criteria', trial.exactInclusionCriteria], ['Exclusion criteria', trial.exactExclusionCriteria], ['Source gaps / confirmation required', trial.sourceGaps]].map(([title, lines]) => <div className="mt-4" key={title}><h3 className="!my-0 text-base font-bold">{title}</h3><ul className="mt-1 list-disc space-y-1 pl-5">{lines?.length ? lines.map((line, index) => <li key={index}>{shown(line)}</li>) : <li>Not specified in the stored source profile.</li>}</ul></div>)}
    <p className="mt-4">Referral pathway: {trial.pathway}</p><RegistryLink trial={trial} /><TrialSourceContext trial={trial} now={now} />
  </section></>, document.body);
}
function RegistryLink({ trial, compact = false }) {
  const m = trial.externalMetadata || {};
  if (!m.registryUrl) return <span className="text-xs text-mute">No verified registry record</span>;
  return <a className={`inline-flex min-h-[44px] items-center text-sm text-link-600 underline ${compact ? 'relative -my-3 ml-auto py-3' : ''}`} href={m.registryUrl} target="_blank" rel="noopener noreferrer" aria-label={`${m.nct} registry record for ${trial.acronym} (opens in a new tab)`}>{m.nct}{compact ? '' : ' · registry record'}</a>;
}

export function Chips({ trial, result, className = 'flex flex-wrap gap-1' }) {
  const status = enrollmentLabel(trial, result), phase = shownPhase(trial.externalMetadata);
  const statuses = result?.beforeWindow && result.notYetEnrolling ? [status, 'Before study window'] : [status];
  return <span className={className}>{statuses.map(label => <span key={label} className={`${chipClass} border-transparent ${statusTone(label)}`}>{label}</span>)}{[phase, trial.referenceOnly && 'Not screened'].filter(Boolean).map(label => <span key={label} className={`${chipClass} border-line text-ink-2`}>{label}</span>)}</span>;
}

export function StudyWindow({ trial, population }) {
  const checked = trial.externalMetadata?.verificationDate;
  return <p className="mt-1 first:mt-0">{population && `${population} · `}<span className="font-semibold">Window:</span> {shown(trial.enrollmentWindowText)}{checked !== SHARED_CHECK && <span className="text-mute"> · {checked ? `registry checked ${longDates(checked)}` : 'registry check not recorded'}</span>}</p>;
}

export function ExclusionRefiner({ items, checked, onToggle, onClear, summaryRef }) {
  const documented = Object.values(checked || {}).some(value => typeof value === 'boolean');
  const positives = items.filter(item => checked?.[item.id] === true).length;
  return <details className="rounded-lg border border-line bg-card px-3 open:pb-3"><summary ref={summaryRef} className="text-sm font-semibold">Optional exclusion review {positives > 0 && <span className="rounded bg-crit-600 px-2 text-white">{positives} present</span>}</summary><p className="mb-2 text-sm text-mute">Unanswered is unknown. Record present or absent only after assessment.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{items.map(item => <label key={item.id} className="workspace-field !my-0 justify-between"><span>{item.label}</span><select aria-label={item.label} value={typeof checked?.[item.id] === 'boolean' ? String(checked[item.id]) : ''} onChange={e => onToggle(item.id, e.target.value === '' ? undefined : e.target.value === 'true')}><option value="">Not assessed</option><option value="true">Present</option><option value="false">Absent</option></select></label>)}</div>{documented && <button type="button" className={`mt-3 ${buttonClass}`} onClick={onClear}>Reset exclusions to unknown</button>}</details>;
}

// The mark repeats on every card of its group, so the group reads without colour and after its heading has scrolled away.
const Mark = ({ mark }) => <span className="trial-mark" data-mark={mark} aria-hidden="true" />;

// The opener is the heading's only child, so its name is the heading's name: an aria-label here used to
// make every study heading read "Full criteria for X", so heading navigation over a dozen-to-24 studies
// announced the same four words first and sorted the rotor list under "Full". The acronym is the name
// (of the button and so of the heading) and the action is its description instead.
const CRITERIA_ACTION = 'Opens full criteria';

// What a study is, everywhere it is listed. The name opens the stored profile; its status sits under the name on a phone, beside it on wider screens.
// The links are positioned so that the row below does not cover the lower part of their 44 px.
function StudyEntry({ trial, result, mark, heading: Heading = 'h3', chips = chipRow, onDetails }) {
  // Outside the heading: text inside it would join the heading's name.
  const action = useId();
  return <>
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">{mark && <Mark mark={mark} />}<Heading className="!my-0 text-base"><button type="button" className="relative -my-3 py-3 text-left font-bold text-link-600 underline" aria-describedby={action} onClick={() => onDetails(trial)}>{trial.acronym}</button></Heading><span id={action} className="sr-only">{CRITERIA_ACTION}</span><Chips trial={trial} result={result} className={chips} /><RegistryLink trial={trial} compact /></div>
    <StudyWindow trial={trial} population={!result && trialClassifications(trial).map(c => CLASS_SHORT[c] || c).join(' · ')} />
    <p className="mt-1">{shown(trial.conciseBedsideSummary)}</p>
  </>;
}

// A screened study adds what remains to confirm and what is already met.
function TrialCard({ trial, result, mark, heading, onDetails }) {
  const confirm = toConfirm(result), met = result.matchedCriteria || [], unknown = result.unknownModeledCount;
  return <article className="min-w-0 rounded-lg border border-line bg-card px-3 pt-3 text-sm shadow-card" data-trial={trial.acronym} data-completeness={result.status === 'pending' ? result.completeness : undefined}>
    <StudyEntry trial={trial} result={result} mark={mark} heading={heading} onDetails={onDetails} />
    {confirm.length + met.length > 0 && <details className="open:pb-3"><summary className="py-1.5 font-semibold"><span>{confirm.length} to confirm{met.length ? ` · ${met.length} met` : ''}{mark === '?' && unknown > 0 && <span className="font-normal text-mute"> · {unknown} modeled fact{unknown === 1 ? '' : 's'} unknown</span>}</span></summary>
      {[['Met', met], ['To confirm', confirm]].map(([label, lines]) => lines.length > 0 && <React.Fragment key={label}><p className="mt-2 font-semibold">{label}</p><ul className="list-disc space-y-1 pl-5">{lines.map((line, i) => <li key={i}>{shown(line)}</li>)}</ul></React.Fragment>)}
      <p className="mt-2 text-xs text-mute">Pathway: {trial.pathway}</p>
    </details>}
  </article>;
}

// Candidates are never definitive: a potential match has every modeled criterion
// met; insufficient information means at least one modeled fact is unknown.
function ResultGroup({ title, mark, note, items, heading: Heading, onDetails }) {
  return <section className="space-y-2" aria-label={title}><div>{items.length > 0 && <Heading className="trial-group flex items-center gap-2"><Mark mark={mark} />{title} ({items.length})</Heading>}<p className="text-sm text-mute">{note}</p></div>{items.map(item => <TrialCard key={item.trial.acronym} trial={item.trial} result={item} mark={mark} heading={Heading === 'h2' ? 'h3' : 'h4'} onDetails={onDetails} />)}</section>;
}

// A stale import (the Encounter changed after its facts were applied; stale is its caution) is never shown as applied or live.
// The status line is always rendered, so a screen reader announces each change of its text.
// On phones the buttons come before it, so the next step (children) stays on the first screen.
function EncounterBanner({ prefill, onUse, applied, stale, conflict, bannerRef, children }) {
  if (!prefill?.available && !stale) return null;
  const caution = [stale, conflict].filter(Boolean).join(' ');
  return <section ref={bannerRef} aria-label="Encounter facts" className="flex scroll-mt-4 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-cobalt-300/60 bg-cobalt-50 p-3 dark:bg-cobalt-900">
    <div className="contents sm:block sm:flex-1 sm:basis-96"><p className="basis-full text-sm"><span className="font-semibold">From Encounter:</span> {prefill.summary.length ? <DotList items={prefill.summary} /> : 'no screening facts recorded'}{!prefill.supported && <> — <span className="font-semibold">{prefill.message}</span></>}</p>
      <p role="status" className={applied || caution ? 'order-last basis-full text-xs text-ink-2' : 'sr-only'}>{applied}{applied && caution && ' '}{caution && <span className="text-sm font-semibold text-caution">{caution}</span>}</p></div>
    {(prefill.patch || children) && <div className="flex flex-wrap gap-2">{prefill.patch && <button type="button" className={applied ? buttonClass : 'workspace-primary'} onClick={onUse}>{stale ? 'Reapply Encounter facts' : applied ? 'Applied ✓ · reapply' : 'Use these facts'}</button>}{children}</div>}
  </section>;
}

// A study-specific fact names the studies that read it (note); its id joins the control's description.
const noteId = field => `trial-${field}-note`;
const Note = ({ field, note }) => note ? <small id={noteId(field)} className="block text-xs font-normal text-mute"><DotList items={note} /></small> : null;
// An entry the criteria cannot read (out of range, fractional score) stays on screen, flagged as unknown.
// An entry the control itself could not read is refused by the shared reader before that, in the Encounter's
// own words: until this the screener had no unreadable-entry guard at all, so "2e" was dropped in silence and
// a decimal comma became a ten-times-larger fact ("2,5" hours from last known well recorded as 25).
function NumberFact({ label, field, rule, value, onChange, min, max, step = 1, unit, note, span = '' }) {
  const shown = value === 'unselected' || value === null || value === undefined ? '' : value;
  const { issue: refused, onChange: record, handlers } = useNumericEntry({ value: shown, onChange: next => onChange(next === '' ? 'unselected' : next), range: { min, max, integer: step === 1 } });
  const invalid = refused !== undefined || (shown !== '' && numericFact(field, shown) === null), hint = `trial-${field}-invalid`;
  // The hint sits in the label block so the input stays bottom-aligned with its grid neighbour.
  return <label className={`workspace-field !my-0 justify-between ${span}`}><span>{label}{unit && <span className="font-normal text-mute"> ({unit})</span>}<Note field={field} note={note} />{invalid && <small id={hint} role={refused ? 'alert' : undefined} className="block text-xs font-normal text-crit-700 dark:text-crit-300">{refused || <>Treated as unknown: enter <span className="whitespace-nowrap">{rule}</span>.</>}</small>}</span><input type="number" inputMode="decimal" aria-label={unit ? `${label} (${unit})` : label} aria-invalid={invalid || undefined} aria-describedby={[note && noteId(field), invalid && hint].filter(Boolean).join(' ') || undefined} min={min} max={max} step={step} placeholder="Unknown" value={shown} {...handlers} onChange={e => record(e.target.value)} /></label>;
}
// A fact the engine reads from another answer says so under its label (hint), as an unreadable number does.
function SelectFact({ label, field, note, hint, value, onChange, options, span = '' }) {
  const current = value === 'unselected' || value === null || value === undefined ? '' : String(value);
  const hintId = `trial-${field}-hint`;
  return <label className={`workspace-field !my-0 justify-between ${span}`}><span>{label}<Note field={field} note={note} />{hint && <small id={hintId} className="block text-xs font-normal text-mute">{hint}</small>}</span><select aria-label={label} aria-describedby={[note && noteId(field), hint && hintId].filter(Boolean).join(' ') || undefined} value={current} onChange={e => onChange(e.target.value === '' ? 'unselected' : e.target.value)}><option value="">Unknown</option>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>;
}
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => [String(lo + i), String(lo + i)]);
const asNumber = v => v === 'unselected' ? v : Number(v);
const asBoolean = v => v === 'unselected' ? v : v === 'true';

// Three to a row from 390 px; narrower columns would cut the word "Unknown".
const THIRD = 'col-span-3 min-[390px]:col-span-2', TWO_THIRDS = 'col-span-full min-[390px]:col-span-4';
function KeyFacts({ state, change, replace }) {
  const cls = state.classification;
  const set = key => v => change({ [key]: v });
  const setNumber = key => v => change({ [key]: asNumber(v) });
  const setBoolean = key => v => change({ [key]: asBoolean(v) });
  return <section aria-labelledby="trial-key-facts"><div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2"><h2 id="trial-key-facts">3. Key facts</h2><p className="text-sm text-mute">Optional. Unknown stays unknown.</p></div><div className="grid grid-cols-6 gap-x-3 gap-y-2">
    <NumberFact span={THIRD} label="Age" unit="y" field="age" rule="0–120" min={0} max={120} value={state.age} onChange={set('age')} />
    {VISIBLE_FACTS[cls]?.includes('nihss') && <NumberFact span={THIRD} label="NIHSS" field="nihss" rule="a whole number 0–42" min={0} max={42} value={state.nihss} onChange={v => change({ nihss: v, nihssUntestable: 0, nihssBulkZero: 0 })} />}
    {cls !== 'tia' && <SelectFact span={THIRD} label="Pre-stroke mRS" value={state.preMrs} onChange={setNumber('preMrs')} options={range(0, 5)} />}
    {cls === 'ischemic' && <>
      <SelectFact span={THIRD} label="ASPECTS" value={state.aspects} onChange={setNumber('aspects')} options={range(0, 10).reverse()} />
      <SelectFact span={TWO_THIRDS} label="Occlusion site" value={state.vessel} onChange={set('vessel')} options={[['ica_m1', 'Intracranial ICA or M1'], ['dominant_m2', 'Dominant M2'], ['m2_m3_nd', 'Non-dominant/co-dominant M2 or M3'], ['other', 'Other (basilar, ACA, PCA…)'], ['none', 'No occlusion']]} />
    </>}
    {cls === 'ich' && <>
      {VISIBLE_FACTS[cls]?.includes('gcs') && <SelectFact span={THIRD} label="GCS" value={state.gcs} onChange={setNumber('gcs')} options={range(3, 15).reverse()} />}
      <NumberFact span={THIRD} label="Volume" unit="mL" field="ichVolume" rule="0–300 mL" min={0} max={300} step={0.1} value={state.ichVolume} onChange={set('ichVolume')} />
      <SelectFact span={THIRD} label="Statin at onset" value={state.statin} onChange={setBoolean('statin')} options={YES_NO} />
      <SelectFact span={TWO_THIRDS} label="Anticoagulant at onset" value={state.anticoagulant} onChange={v => replace(prev => applyAnticoagulant(prev, v))} options={[['none', 'None'], ['doac', 'DOAC (apixaban, rivaroxaban, dabigatran, edoxaban)'], ['lmwh', 'LMWH'], ['vka', 'Warfarin / VKA']]} />
      <SelectFact span="col-span-3" label="ICH location" value={state.ichLocation} onChange={set('ichLocation')} options={[['bg', 'Basal ganglia'], ['lobar', 'Lobar'], ['thalamic', 'Thalamic'], ['infratentorial', 'Infratentorial'], ['other', 'Other']]} />
    </>}
    <SelectFact span={cls === 'tia' ? 'col-span-3 min-[390px]:col-span-4' : 'col-span-3'} label="Atrial fibrillation documented" value={state.afibHistory} onChange={setBoolean('afibHistory')} options={YES_NO} />
    {cls !== 'ich' && <SelectFact span={cls === 'tia' ? 'col-span-full' : 'col-span-3'} label="On oral anticoagulant at index stroke" value={state.takingOac} onChange={setBoolean('takingOac')} options={YES_NO} />}
  </div></section>;
}

// Facts only some studies test, collapsed after the key facts so the screen stays scannable.
function StudyFacts({ state, change }) {
  const facts = STUDY_FACTS[state.classification] || [];
  if (!facts.length) return null;
  // The engine reads some of these from the key facts (documented AF establishes ASPIRE's
  // non-valvular AF or flutter), so the count and each control show the value it was given:
  // the panel never reports a fact as unanswered while a result already treats it as met.
  const engine = buildScreenerParams(state);
  const read = key => { const derived = engine[key === 'ueWeakness' ? 'exUeWeakness' : key]; return derived === undefined ? state[key] : derived; };
  const unknown = value => ['unselected', '', null, undefined].includes(value);
  // Answered means readable: an invalid number is flagged at its field and not counted.
  const answered = facts.filter(([key, , spec]) => !unknown(read(key)) && (typeof spec !== 'number' || numericFact(key, read(key)) !== null)).length;
  return <details className="rounded-lg border border-line bg-card px-3 open:pb-3"><summary className="text-sm font-semibold"><span>Study-specific facts <span className="font-normal text-mute">({answered} of {facts.length} answered)</span></span></summary><p className="mb-2 text-sm text-mute">Each is read only by the studies named under it. Unknown stays unknown.{state.classification === 'ich' && ' MINUTE needs NIHSS and GCS at presentation; current Encounter scores do not supply these assessments.'}{state.classification === 'ischemic' && ' TESTED needs the NIHSS at presentation; the current Encounter NIHSS does not supply it.'}</p><div className="grid grid-cols-2 gap-x-3 gap-y-2">{facts.map(([key, label, spec, studies]) => typeof spec === 'number'
    ? <NumberFact key={key} label={label} field={key} note={studies} rule={`a whole number ${key === 'minutePresentationGcs' ? 3 : 0}–${spec}`} min={key === 'minutePresentationGcs' ? 3 : 0} max={spec} value={read(key)} onChange={v => change({ [key]: v })} />
    : <SelectFact key={key} label={label} field={key} note={studies} options={spec} value={read(key)} hint={read(key) !== state[key] && !unknown(read(key)) ? 'Answered by the key facts above.' : undefined} onChange={v => change({ [key]: spec === YES_NO ? asBoolean(v) : v })} />)}</div></details>;
}

// Manual timing entries replace an Encounter LKW anchor (onsetAnchorMs: null).
// An anchor the Encounter no longer holds (lkwChanged) is not described as live.
const NO_ONSET = { onsetVal: null, onsetRangeHours: null, onsetUnit: 'hours', onsetAnchorMs: null };
function TimingSection({ state, change, nowMs, lkwChanged }) {
  const live = anchoredOnsetHours(state, nowMs);
  const exact = state.onsetVal !== null && !Array.isArray(state.onsetRangeHours) && state.onsetUnit === 'hours';
  // A negative or unreadable interval is not used; say so instead of "entered".
  const invalid = live === null && exact && onsetToHours(state.onsetVal, 'hours') === null;
  const pressed = preset => Array.isArray(state.onsetRangeHours) && state.onsetRangeHours[0] === preset.rangeHours[0] && state.onsetRangeHours[1] === preset.rangeHours[1];
  const shown = live !== null ? Math.round(live * 100) / 100 : exact ? state.onsetVal : '';
  // Time from last known well gates every window-based filter here, so this entry goes through the same reader
  // as every other number in the app: "2,5" is two and a half hours, not twenty-five, and an entry it refuses
  // records no onset at all, so the line below never confirms an interval the app could not read as written.
  const onsetEntry = useNumericEntry({ value: String(shown ?? ''), onChange: next => change({ ...NO_ONSET, onsetVal: next || null }), range: { min: 0 } });
  return <section><h2 className="mb-3">2. Time since last known well</h2><div className="flex flex-wrap gap-2">{ONSET_PRESETS.map(preset => <button key={preset.name} type="button" className={`${buttonClass} !min-w-min flex-1 basis-[30%] !px-1.5 sm:basis-[14%] lg:basis-[30%]`} aria-pressed={pressed(preset)} onClick={() => change({ onsetVal: preset.val, onsetUnit: preset.unit, onsetRangeHours: preset.rangeHours, onsetAnchorMs: null })}>{preset.name}{' '}<span className="block text-xs text-mute">{preset.desc}</span></button>)}</div>
    <label htmlFor="trial-exact-onset" className="mt-2 block text-sm font-semibold text-ink-2">Exact hours from LKW</label><div className="workspace-field !my-1"><div className="flex flex-wrap items-center gap-2"><input id="trial-exact-onset" className="!w-auto min-w-0 flex-1 basis-24 sm:max-w-44" type="number" inputMode="decimal" aria-label="Exact hours from LKW" aria-describedby={['trial-onset-note', onsetEntry.issue && 'trial-onset-entry'].filter(Boolean).join(' ')} aria-invalid={invalid || Boolean(onsetEntry.issue) || undefined} min={0} step={0.1} placeholder="Optional" value={shown} {...onsetEntry.handlers} onChange={e => onsetEntry.onChange(e.target.value)} /><button type="button" className={buttonClass} onClick={() => change(NO_ONSET)}>Clear onset to unknown</button></div></div>
    {onsetEntry.issue && <p id="trial-onset-entry" role="alert" className="mt-2 text-sm text-crit-700 dark:text-crit-300">{onsetEntry.issue}</p>}
    <p id="trial-onset-note" className={`mt-2 text-sm ${invalid ? 'text-crit-700 dark:text-crit-300' : 'text-mute'}`}>{live !== null ? (lkwChanged ? 'Counting from the earlier imported LKW; the Encounter LKW has since changed.' : 'Live from the Encounter LKW time; updates as time passes. Editing replaces it.') : state.onsetVal === null ? 'Onset not recorded; timing remains unknown.' : invalid ? 'Not a valid interval; timing remains unknown.' : exact ? 'Exact interval entered.' : 'Selected range only; confirm the exact interval required by each study.'}</p></section>;
}

// Before a classification is chosen, list what the screener covers so the
// results column is useful immediately.
function StudyOverview({ onDetails }) {
  const reference = LISTED.filter(trial => trial.referenceOnly && trial.status !== 'closed');
  const closed = LISTED.filter(trial => trial.status === 'closed');
  // Each closed study is listed under its own enrollment label, the one its card and the copied note
  // carry. A bare "Not enrolling" would be read as the registry status, and DISCOVERY is closed at the
  // local study-team check while its registry record still reads recruiting.
  const closedByLabel = [...closed.reduce((groups, trial) => {
    const label = enrollmentLabel(trial);
    return groups.set(label, [...(groups.get(label) || []), trial.acronym]);
  }, new Map())];
  return <section aria-label="Studies in this screener" className="space-y-2">
    <ul className="divide-y divide-line rounded-lg border border-line bg-card">{SCREENED.map(trial => <li key={trial.acronym} className="p-3 text-sm"><StudyEntry trial={trial} onDetails={onDetails} /></li>)}</ul>
    <p className="text-sm text-mute">{reference.length > 0 && <>Reference only (not screened): {reference.map(t => t.acronym).join(', ')}. </>}{closedByLabel.map(([label, acronyms]) => <React.Fragment key={label}>{label}: {acronyms.join(', ')}. </React.Fragment>)}Full criteria for every profile are in Database.</p>
  </section>;
}

export function TrialScreener({ copyToClipboard, copied, initialState, onStateChange, active = true, encounter = null, now = null }) {
  const [state, setState] = useState(() => initialState || createInitialScreenerState());
  const [profile, openProfile, closeProfile] = useProfile(active);
  const refinerRef = useRef(null), classificationsRef = useRef(null), bannerRef = useRef(null);
  // One description for every opener in the "not met" list: each button is named by its study.
  const notMetAction = useId();
  const [tick, setTick] = useState(() => Date.now());
  const anchored = typeof state.onsetAnchorMs === 'number';
  useEffect(() => {
    if (!active || (!encounter && !anchored)) return undefined;
    setTick(Date.now());
    const timer = setInterval(() => setTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [active, encounter, anchored]);
  const nowMs = Math.max(typeof now === 'number' ? now : 0, tick);
  const prefill = useMemo(() => encounter ? screenerPrefillFromEncounter(encounter, nowMs) : null, [encounter, nowMs]);
  // With no patch (a diagnosis the screener does not model) there is nothing to reapply; the Encounter LKW is still compared.
  const stale = importChanged(state, prefill) && (prefill.patch ? STALE_IMPORT_NOTE : STALE_UNMODELED_NOTE);
  const lkwChanged = stale && anchored && prefill.lkwAnchorMs !== state.onsetAnchorMs;
  // An import stands through edits of single facts; its timing is called live only while it is.
  const timing = anchored ? ' (timing live from the Encounter LKW)' : typeof prefill?.patch?.onsetAnchorMs === 'number' ? '' : ' (no LKW time recorded in Encounter)';
  const applied = !stale && state.imported?.source && `Encounter facts applied${timing}. Every field can still be changed; anything not recorded stays unknown.`;
  // Coming back to an outdated import opens at its caution: the app has just restored the place last read, often far below it.
  useEffect(() => {
    if (!active || !stale) return undefined;
    const frame = requestAnimationFrame(() => bannerRef.current?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [active, stale]);
  const replace = updater => { onStateChange?.(); setState(updater); };
  // Every edit goes through answerFacts, which records the keys it writes as the user's answers.
  const change = patch => replace(prev => answerFacts(prev, patch));
  const importEncounter = () => {
    const at = Date.now();
    const fresh = screenerPrefillFromEncounter(encounter, at);
    onStateChange?.();
    setTick(at);
    setState(prev => applyEncounterPrefill(prev, fresh, createInitialScreenerState()));
  };
  // The clock only matters for an Encounter-anchored onset; otherwise results stay put.
  const evalNow = anchored ? nowMs : null;
  const results = useMemo(() => evaluateAll(state, screenerTrials, evalNow, { staleImport: stale }), [state, evalNow, stale]);
  const exclusions = useMemo(() => refinerItems(state, evalNow), [state, evalNow]);
  const matches = potentialMatches(results), insufficient = insufficientInformation(results);
  const candidates = [...matches, ...insufficient];
  const later = results.soon;
  const notMet = relevantNotMet(results.excluded);
  // Every catalog study this screener does not screen for the chosen classification, so the list is the
  // data's own answer rather than one name kept by hand. Closed studies are left out, as in the overview.
  const unscreened = LISTED.filter(trial => trial.status !== 'closed' && !screenable(trial)
    && trialClassifications(trial).includes(state.classification));
  // An in-page jump below 1024 px: a "#trial-results" href would be read as a route by the hash router.
  const showResults = () => { document.getElementById('trial-results')?.scrollIntoView({ block: 'start' }); document.getElementById('trial-results-status')?.focus({ preventScroll: true }); };
  // With every study ruled out the jump read "View 0 possible candidates ↓" and still offered to show them: a live,
  // enabled call to action that scrolls to a results area holding no study card at all. The screen result is still
  // worth reaching on a phone — it says what was not met — so the jump names that instead of candidates it has none of.
  const jump = style => results.ready && <button type="button" className={`${style} lg:!hidden`} onClick={showResults}>{candidates.length > 0 ? `View ${candidates.length} possible candidate${candidates.length === 1 ? '' : 's'} ↓` : 'View the screen result ↓'}</button>;
  return <div className="space-y-4">
    <EncounterBanner bannerRef={bannerRef} prefill={prefill} onUse={importEncounter} applied={applied} stale={stale} conflict={conflictNote(state, evalNow)}>
      {applied ? jump('workspace-primary') : encounter?.note?.diagnosisCategory === 'sah' && <a className="text-sm font-semibold text-link-600 underline" href="#/trials/database?q=SAH">SAH studies in Database</a>}
    </EncounterBanner>
    <div className="trial-screening-workspace space-y-6 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      {/* The padding (taken back by the margins) is room for focus rings, which a scrolling column clips. */}
      <div className="trial-screening-filters min-w-0 space-y-5 lg:sticky lg:top-[calc(var(--header-h,0px)+var(--case-bar-h,0px))] lg:-mx-2 lg:-my-4 lg:max-h-[calc(100dvh-var(--header-h,0px)-var(--case-bar-h,0px))] lg:overflow-y-auto lg:overscroll-contain lg:px-2 lg:py-4">
        <section><div className="mb-3 flex flex-wrap items-center justify-between gap-x-2"><h2 id="trial-classification">1. Stroke classification</h2>{results.ready && <button type="button" className={linkClass} onClick={() => { replace(createInitialScreenerState); classificationsRef.current.firstChild.focus(); }}>Reset screen</button>}</div>
          <div ref={classificationsRef} role="group" aria-labelledby="trial-classification" className="flex flex-wrap gap-2">{CLASSIFICATIONS.map(([id, label]) => <button key={id} type="button" className={buttonClass} aria-pressed={state.classification === id} onClick={() => replace(prev => withClassification(prev, id))}>{label}</button>)}</div>
          {!applied && jump('-mb-3 py-3 text-sm font-semibold text-link-600 underline')}</section>
        {results.ready && <><TimingSection state={state} change={change} nowMs={nowMs} lkwChanged={lkwChanged} /><KeyFacts state={state} change={change} replace={replace} /><div className="space-y-2"><StudyFacts state={state} change={change} /><ExclusionRefiner summaryRef={refinerRef} items={exclusions} checked={state.exclusions} onToggle={(id, value) => change({ exclusions: { [id]: value } })} onClear={() => { replace(prev => answerFacts(prev, { exclusions: Object.fromEntries(Object.keys(prev.exclusions).map(id => [id])) })); requestAnimationFrame(() => refinerRef.current?.focus()); }} /></div></>}
      </div>
      <div id="trial-results" className="min-w-0 scroll-mt-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2"><div className="min-w-0 flex-1 basis-72"><h2>{results.ready ? 'Possible candidates (not definitive)' : `Studies in this screener (${SCREENED.length})`}</h2><p id="trial-results-status" role="status" tabIndex={-1} className="text-sm text-mute">{results.ready ? <DotList items={[`${matches.length} potential match${matches.length === 1 ? '' : 'es'}`, `${insufficient.length} insufficient information`, `${later.length} later`, `${notMet.length} not met`, ...stale ? ['based on an earlier Encounter import'] : []]} /> : 'Choose a classification to see possible study profiles.'}</p></div>{results.ready && <button type="button" className={buttonClass} onClick={() => copyToClipboard?.(results.briefingNote, 'Screening summary')}>{copied ? 'Copied ✓' : 'Copy screening summary'}</button>}</div>
        {!results.ready && <StudyOverview onDetails={openProfile} />}
        {results.ready && <>
          <section aria-label="Possible candidates" className="space-y-4">
            <ResultGroup title="Potential match" mark="✓" note={matches.length ? 'Every modeled criterion is met. Not a definitive match: confirm the remaining registry items, protocol, local activation and consent.' : candidates.length ? 'No study has every modeled criterion met.' : 'No possible candidate under the entered facts.'} items={matches} heading="h3" onDetails={openProfile} />
            {insufficient.length > 0 && <ResultGroup title="Insufficient information" mark="?" note="Not ruled out: at least one modeled fact is unknown; confirm and enter it before treating the study as a potential match." items={insufficient} heading="h3" onDetails={openProfile} />}
          </section>
          {/* Later is a sibling result group of Potential match and Insufficient information, with the same
              .trial-group treatment, so it takes their level; ResultGroup then gives its studies h4 as they do. */}
          {later.length > 0 && <ResultGroup title="Later" mark="→" note="Before window or not yet open." items={later} heading="h3" onDetails={openProfile} />}
          {notMet.length > 0 && <details className="rounded-lg border border-line bg-paper-2 px-3"><summary className="trial-group"><Mark mark="×" /><span className="min-w-0 py-2">{NOT_MET_TEXT} ({notMet.length})<span className="block text-sm font-normal text-mute">{notMet.map(item => item.trial.acronym).join(', ')}</span></span></summary><span id={notMetAction} className="sr-only">{CRITERIA_ACTION}</span><ul className="divide-y divide-line border-t border-line">{notMet.map(item => <li key={item.trial.acronym} className="flex items-baseline gap-x-3 pb-2 text-sm"><button type="button" className="shrink-0 text-left font-bold text-link-600 underline" aria-describedby={notMetAction} onClick={() => openProfile(item.trial)}>{item.trial.acronym}</button><span className="min-w-0">{item.exclusionReasons.join('; ')}</span></li>)}</ul></details>}
        </>}
        <p className="text-sm text-mute">{unscreened.length > 0 && `Not screened here: ${unscreened.map(trial => trial.acronym).join(', ')} — criteria in Tables and Database. `}Screening does not determine treatment eligibility.</p>
        <div className="divide-y divide-line border-b border-t border-line"><LocalStudiesNote />{results.ready && <details><summary className="text-sm text-ink-2">Preview screening summary</summary><pre role="region" aria-label="Screening summary preview" tabIndex={0} className="mb-3 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-paper-2 p-3 font-mono text-xs leading-relaxed">{results.briefingNote}</pre></details>}</div>
      </div>
    </div>
    {profile && <TrialDetailsModal trial={profile} now={nowMs} onClose={closeProfile} />}
  </div>;
}

const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Acronyms and NCT numbers (e.g. TR-2, SCOUTS3, MRPICS) match with or without punctuation.
const found = (query, ids, texts) => {
  const q = query.trim().toLowerCase(), qn = normalize(query);
  return !q || [...ids, ...texts].join(' ').toLowerCase().includes(q) || Boolean(qn) && ids.some(id => normalize(id).includes(qn));
};

export function StudyDatabase({ active = true, now = null }) {
  const [query, setQuery] = useState(''), [filter, setFilter] = useState('all'), [classification, setClassification] = useState('all');
  const [profile, openProfile, closeProfile] = useProfile(active);
  const searchRef = useRef(null), countRef = useRef(null);
  // A study picked in global search arrives as #/trials/database?q=ACRONYM and is shown on its own, with focus on the count above it.
  useEffect(() => {
    // Only the database route's query is read; a malformed one (e.g. a truncated "%") is ignored rather than thrown.
    const pick = () => { const q = /^#\/?trials\/database\?(?:.*&)?q=([^&]*)/.exec(location.hash)?.[1]; if (q) try { setQuery(decodeURIComponent(q)); setFilter('all'); setClassification('all'); requestAnimationFrame(() => countRef.current?.focus({ preventScroll: true })); } catch {} };
    pick();
    addEventListener('hashchange', pick);
    return () => removeEventListener('hashchange', pick);
  }, []);
  const categoryTrials = LISTED.filter(trial => matchesClassification(trial, classification));
  const trials = categoryTrials.filter(trial => (filter === 'all' || trial.status === filter) && found(query, [trial.acronym, trial.externalMetadata?.registryAcronym, trial.externalMetadata?.nct], [trial.exactFullStudyName, trial.conciseBedsideSummary]));
  // Local studies are all recruiting (their status is the study team's, not a registry's).
  const local = localStudies.filter(study => ['all', 'enrolling'].includes(filter) && ['all', study.classification].includes(classification) && found(query, [study.name], [study.fullName, study.summary]));
  return <div className="space-y-4"><div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-x-3 gap-y-2 sm:grid-cols-4"><label className="workspace-field !my-0 col-span-full sm:col-span-2"><span>Search acronym, name or NCT</span><input ref={searchRef} type="search" aria-label="Search acronym, name or NCT number in the study database" placeholder="e.g. TESTED, NCT05911568" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label className="workspace-field !my-0"><span>Classification</span><select value={classification} onChange={e => setClassification(e.target.value)}><option value="all">All</option>{DATABASE_CLASSES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label className="workspace-field !my-0"><span>Status</span><select value={filter} onChange={e => setFilter(e.target.value)}>{STATUS_FILTERS.map(([id, label]) => <option key={id} value={id}>{label} ({categoryTrials.filter(trial => id === 'all' || trial.status === id).length})</option>)}</select></label></div>
    <div className="flex flex-wrap items-center justify-between gap-x-3"><p ref={countRef} role="status" tabIndex={-1} className="text-sm text-mute">{`${trials.length} of ${screenerTrials.length} studies${trials.length > 1 ? ', acute first' : ''}${query && local.length ? ` · ${local.length} local ${local.length === 1 ? 'study' : 'studies'}` : ''}`}</p>{(query || filter !== 'all' || classification !== 'all') && <button type="button" className={linkClass} onClick={() => { setQuery(''); setFilter('all'); setClassification('all'); searchRef.current?.focus(); }}>Clear search and filters</button>}</div>
    {trials.length > 0 ? <div className="grid gap-3 lg:grid-cols-2">{trials.map(trial => <article key={trial.acronym} className="min-w-0 rounded-lg border border-line bg-card p-3 text-sm shadow-card" data-trial={trial.acronym}><StudyEntry trial={trial} chips={pairedChipRow} onDetails={openProfile} /></article>)}</div> : local.length === 0 && <p className="text-sm text-mute">No studies match these filters.</p>}
    <LocalStudies studies={local} />{profile && <TrialDetailsModal trial={profile} now={now} onClose={closeProfile} />}</div>;
}
export default TrialScreener;
