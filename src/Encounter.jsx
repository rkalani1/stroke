import React from 'react';
import EncounterTimeline from './components/EncounterTimeline.jsx';
import TimestampNowButton from './components/TimestampNowButton.jsx';
import TimestampOccurrence from './components/TimestampOccurrence.jsx';
import { Field, Settled, TextField, TimestampField, Typing } from './components/Field.jsx';
import { liveOnArrival, useLiveAfterMount } from './components/live-region.js';
import { localTimestamp, encounterClockTimestamp, evtReperfusionIssue, treatmentRecorded, reversalIssue } from './encounter-timeline.js';
import TiaReadiness from './components/TiaReadiness.jsx';
import AcuteTrialPrompt from './components/AcuteTrialPrompt.jsx';
import EncounterDetails from './components/EncounterDetails.jsx';
import { caseSummary } from './components/CaseBar.jsx';
import { MRS_OPTIONS, displayWeight, nihssKeyboardOption, weightLimit, ENTRY_RANGES, entryIssue } from './encounter-inputs.js';
import { formatElapsed } from './clinical/encounter-time.js';
import { useNumericEntry } from './clinical/numeric-entry-control.js';
import { weightEntryKg } from './clinical/weight-entry.js';
import { DOCUMENT_FORMATS, documentationLabel } from './documentation-output.js';
import { focusEncounterTarget } from './encounter-overview.js';
import { hasEntries } from './encounter-persistence.js';
import EncounterOverview from './components/EncounterOverview.jsx';
import { DOCUMENTATION_PROMPTS, appendDocumentationPrompt } from './documentation-prompts.js';
import { NIHSS_ITEMS } from './clinical/nihss-items.js';
import { SAFETY_ITEMS, SAFETY_TIERS, BENEFIT_ITEM_IDS } from './clinical/safety-items.js';
import { safetyAnswersFromEntries } from './clinical/safety-prefill.js';
import { reversalDoseLine } from './clinical/reversal-dose.js';
import { getClinicalClaim } from './clinical/claim-registry.js';
import { MTICI_DESCRIPTORS } from './supplementary-calculators.js';
import { calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed, calculateCrClReviewed, calculateICHVolumeReviewed, calculateICHScore, abc2ThicknessCaution } from './calculators.js';
import { evaluateVideoTreatment, evaluateWakeUpScreen, assessAnticoagulantExposure, documentedIvtContext, uncoveredAnticoagulant, sleepMidpointIssue, safetyChecklistSignals, postpartumCue, contradictedAsYes, numericInput, reviewedGcs, GCS_RESPONSES, wakeUpPopulationGap, wakeUpPremorbidGap } from './encounter-clinical-review.js';
import { evaluateDAWN, evaluateDEFUSE3, evaluateLargeCoreEVT, recommendAcuteDAPT, computeNeurocheckSchedule, daptReviewComplete } from './calculators-extended.js';
import { setEncounterContext, setEncounterReviewedScore, activeNote, DIAGNOSES, encounterVolume, encounterTiming, encounterNihss, validTimestamp, outputWarnings, buildSummary, daptReperfusionReview, daptAnticoagulationReview, parsePreIvtBp, nihssUnenteredItems, nihssBulkZeroItems, nihssWithBulkZero, setNihssItem, unfilledPromptCount, treatmentContext, ivtImagingSelectionRecorded } from './workspace-state.js';
import { encounterDetailWarningSources, treatmentGaps } from './encounter-details.js';
import { getPublicDemoPhiWarnings } from './public-demo-guardrails.js';

const UNKNOWN = [['', 'Not assessed'], ['true', 'Yes'], ['false', 'No']];
export { Field } from './components/Field.jsx';
// Every number field asks a phone for the digit keyboard; the ones that take whole numbers only
// (age, NIHSS, platelets) pass inputMode="numeric" themselves and keep it.
//
// Every one of them reads its entry through the shared reader (src/clinical/numeric-entry.js), because the
// control alone cannot be trusted with it: a decimal comma, a second decimal point and a non-ASCII digit
// are each dropped without the control reporting anything, which is how a 7.5 kg weight became 75 kg and a
// 1.2 INR became 12. `range` is the field's own plausible range, which is what decides a comma that reads
// two ways; a refusal takes the field's message and its aria-invalid, over any range message. A field given
// no range refuses such a comma instead of weighing it, which is the safe answer, and is why the ABC/2
// dimensions below pass none: their line is inventoried in docs/clinical-claim-occurrences.json.
function NumberField({ value, onChange, error, range, ...props }) {
  const { issue, onChange: record, handlers } = useNumericEntry({ value, onChange, range });
  return <Field type="number" step="any" inputMode="decimal" value={value} onChange={record} error={issue ?? error} {...handlers} {...props} {...(issue ? { 'aria-invalid': true } : null)} />;
}
const Truth = ({ label, value, onChange, ...rest }) => <Field label={label} value={typeof value === 'boolean' ? String(value) : ''} options={UNKNOWN} onChange={v => onChange(v === '' ? undefined : v === 'true')} {...rest} />;
const HISTORY_FIELDS = [
  [Field, 'chiefComplaint', 'Chief complaint'],
  [TextField, 'symptoms', 'Presenting symptoms / HPI'],
  [TextField, 'pmh', 'Relevant past medical history'],
  [TextField, 'medications', 'Medication reconciliation notes'],
  [Field, 'clinicianName', 'Clinician name', { autoComplete: 'name' }],
];
const EXAM_FIELDS = [
  [TextField, 'nihssDetails', 'NIHSS examination details'],
  [Field, 'ctDate', 'Head CT date (local)', { type: 'date' }],
  [Field, 'ctTime', 'Head CT time (local)', { type: 'time' }],
  [TextField, 'ctResults', 'Head CT findings'],
  [Field, 'ctaDate', 'CTA date (local)', { type: 'date' }],
  [Field, 'ctaTime', 'CTA time (local)', { type: 'time' }],
  [TextField, 'ctaResults', 'CTA head / neck findings'],
  [TextField, 'ctpResults', 'CT perfusion findings'],
  [TextField, 'ekgResults', 'Telemetry / EKG findings'],
  [NumberField, 'heartRate', 'Heart rate (beats/min)', { min: '0' }],
  [NumberField, 'spO2', 'SpO₂ (%)', { min: '0', max: '100' }],
  [NumberField, 'temperature', 'Temperature (°F)'],
  [NumberField, 'plateletCount', 'Platelets (K/µL)', { min: '0' }],
  [NumberField, 'pt', 'PT (seconds)', { min: '0' }],
];
// Free-text fields outside the note: their labels also name the field behind a copy-blocking flag.
const TEXT_LABELS = { assessment: 'Entered examination / imaging assessment', rationale: 'Manual rationale / recommendations', discussionDetails: 'Discussion details', monitoring: 'Monitoring actions explicitly documented', handoff: 'Handoff record' };
const CONSENT_OPTIONS = [['', 'Not documented'], ['Informed consent', 'Informed consent recorded'], ['Surrogate consent', 'Surrogate consent recorded'], ['Presumed basis', 'Presumed basis recorded'], ['Declined', 'Declined']];
// Shown in place of calculateICHVolumeReviewed's unitWarning, which the Protocols ABC/2 card (three cm dimensions) keeps:
// here A and B are entered in cm and C comes from the slice count × thickness in mm. The warning fires for A, B or C
// of 15 cm or more (encounterVolume, inclusive so a tenfold slip of 1.5 cm is named) or a volume above 500 mL.
const ABC2_UNIT_WARNING = 'Check units: A and B in centimeters, slice thickness in millimeters. A, B or C (slices × thickness) of 15 cm or more, or a volume above 500 mL, is implausible; millimeters entered for A or B inflate the volume tenfold each.';
const ACTION_TIMESTAMPS = [
  ['administrationTime', 'IVT administration timestamp (local)', 'IVT timestamp'],
  ['punctureTime', 'EVT puncture timestamp (local)', 'EVT puncture'],
  ['reperfusionTime', 'EVT reperfusion timestamp (local)', 'EVT reperfusion'],
];
export function SourceLimits({ claim, url, label, title = 'Source / limits', children }) {
  const record = claim ? getClinicalClaim(claim) : null;
  return <details className="source-limits"><summary>{title}</summary>{record ? <><p>{record.population}</p><p>{record.limits}</p><p>{record.reviewScope} Recorded review: {record.reviewedAt}.</p><a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">{record.sourceLabel}</a>{record.sources?.filter(s => s.url !== record.sourceUrl).map(s => <p key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></p>)}</> : <><p>{children}</p><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></>}</details>;
}
function Section({ step, title, id, children }) {
  return <section className="workflow-section" aria-labelledby={`${id}-title`} id={id}><h2 id={`${id}-title`} tabIndex={-1}><span aria-hidden="true">{String(step).padStart(2, '0')}</span> {title}</h2>{children}</section>;
}
function Help({ children }) { return <p className="workspace-help">{children}</p>; }
function FieldGrid({ children }) { return <div className="field-grid">{children}</div>; }
function Disclosure({ title, children, ...props }) { return <details {...props}><summary>{title}</summary>{children}</details>; }
function Result({ children, tone, role = 'status' }) { const live = useLiveAfterMount(); return <Settled><p className="workspace-result" data-tone={tone} aria-live={liveOnArrival(live, role)} role={role}>{children}</p></Settled>; }
function StatusRow({ label, tone, role, children }) { const live = useLiveAfterMount(); return <li data-tone={tone}><p aria-live={liveOnArrival(live, role)} role={role}><b>{label}</b> <span>{children}</span></p></li>; }
function Switch({ legend, name, value, options, onChange }) { return <fieldset className="segmented"><legend className="sr-only">{legend}</legend>{options.map(([key, label, fullName]) => <label key={key}><input type="radio" name={name} value={key} aria-label={fullName} checked={value === key} onChange={() => onChange(key)} /><span>{label}</span></label>)}</fieldset>; }
const VESSELS = ['None', 'ICA', 'M1', 'M2', 'M3 / distal', 'ACA', 'PCA', 'Vertebral', 'Basilar', 'Other'];
const nihssScore = option => option?.match(/\((\d|UN)\)$/)?.[1] ?? '';
const nihssLabel = option => option?.replace(/\s*\((?:\d|UN)\)$/, '') ?? '';
// bulk: the item was set to 0 by bulk entry. Tapping its already-checked option fires no change
// event, so a click on the checked option confirms it as individually scored.
function NihssRow({ item, value, bulk, onChange, onKeyDown }) {
  // .nihss-choice repeats the checked option for the eye (the tiles are small), so it stays aria-hidden;
  // but its " · set by bulk entry" was the only per-item marker of an unexamined item, which left a screen
  // reader with the total ("14 items set to 0 by bulk entry") and no way to tell which. The provenance is
  // the checked option's description instead, so the row says it where the marker shows it.
  const bulkNote = `nihss-${item.id}-bulk`;
  return <fieldset id={`nihss-${item.id}`} tabIndex={-1} className="nihss-row" onKeyDown={onKeyDown}>
    <legend>{item.name}</legend>
    <div className="nihss-options" role="radiogroup" aria-label={item.name}>{item.options.map(option => <label key={option} className="nihss-option" title={option}>
      <input type="radio" name={`nihss-${item.id}`} value={option} checked={value === option} aria-describedby={bulk && value === option ? bulkNote : undefined} onChange={() => onChange(option)} onClick={() => { if (bulk && value === option) onChange(option); }} />
      <span><b>{nihssScore(option)}</b><small>{nihssLabel(option).replace(/\//g, '/\u200b')}</small></span>
    </label>)}</div>
    {value && <p className="nihss-choice" aria-hidden="true">{nihssScore(value)} · {nihssLabel(value)}{bulk ? ' · set by bulk entry' : ''}</p>}
    {bulk && <p id={bulkNote} className="sr-only">Set to 0 by bulk entry; not individually scored.</p>}
  </fieldset>;
}
const DAPT_BLEEDING_ITEMS = ['currentICH', 'activeInternalBleeding', 'lowPlatelets', 'knownBleedingDiathesis', 'recentGIGUBleeding'];
const SAFETY_TIER_LABELS = { absolute: 'Generally contraindicated', correctable: 'Correct, then reassess', relative: 'Relative · weigh risk and benefit', benefit: 'Benefit generally outweighs risk' };
// "Mark unanswered as No" answers only unanswered items with no related entered value.
export const bulkNoPatch = (checklist = {}, signals = {}) => Object.fromEntries(SAFETY_ITEMS.filter(item => typeof checklist[item.id] !== 'boolean' && !signals[item.id]).map(item => [item.id, false]));
const DAPT_REGIMEN_LABELS = { 'ticagrelor+ASA': 'Ticagrelor + aspirin', 'ticagrelor+ASA (CHANCE-2)': 'Ticagrelor + aspirin (CHANCE-2)', 'clopidogrel+ASA': 'Clopidogrel + aspirin', 'individualized-review': 'Individualized review' };
const screenTone = result => result?.reviewRequired || result?.caution ? 'caution' : result?.eligible ? 'value' : 'neutral';
const renalRoundingNote = (value, raw) => Number.isInteger(value) && Number.isFinite(raw) && raw !== value ? ` · ${raw < value ? 'below' : 'above'} ${value} mL/min before rounding` : '';
function EncounterCalculators({ state }) {
  const diagnosis = state.note.diagnosisCategory, followUp = state.context === 'follow-up';
  const contextual = diagnosis === 'sah' ? [['hunt-hess','Hunt–Hess'],['wfns','WFNS'],['modified-fisher','Modified Fisher'],['phases','PHASES']]
    : diagnosis === 'ich' ? [['ich-volume','ICH volume'],['ich-score','ICH score']]
    : diagnosis === 'tia' ? [['abcd2','ABCD²'],['canadian-tia','Canadian TIA Score','tools'],['nascet','NASCET'],['chadsvasc','CHA₂DS₂-VASc'],['has-bled','HAS-BLED']]
    : diagnosis === 'ischemic' ? followUp ? [['rope','RoPE'],['pascal','PASCAL'],['nascet','NASCET'],['chadsvasc','CHA₂DS₂-VASc'],['has-bled','HAS-BLED']]
      : [['aspects-regions','ASPECTS'],['pc-aspects-regions','pc-ASPECTS'],['evt-2026','EVT recommendation map','tools'],['mtici','mTICI'],['nascet','NASCET']] : [];
  const links = [['gcs','GCS'],['crcl','Creatinine clearance'],['mrs-descriptors','mRS descriptors'],...contextual,...(followUp ? [['phq2','PHQ-2'],['stop-bang','STOP-BANG']] : [])];
  return <Disclosure title="Calculators for this encounter"><nav aria-label="Encounter calculators"><ul className="tool-links">{links.map(([id,label,surface = 'encounter']) => <li key={id}><a href={`#/${surface}/${id}`}>{label}</a></li>)}<li><a href="#/tools">All calculators</a></li></ul></nav></Disclosure>;
}

// Code stroke view: the decision strip at the top and only the decision-driving fields (detail panels fold away).
// It is a presentation of the same Encounter, so every entry stays in one place; the choice lasts for this tab.
const VIEW_KEY = 'stroke.v7.encounterView';
const readView = () => { try { return sessionStorage.getItem(VIEW_KEY) === 'code' ? 'code' : 'full'; } catch { return 'full'; } };
export default function Encounter({ state: s, update, now, onGenerate, onCopy, onGenerateAndCopy, copyStatus, onReset, kept, onKeep }) {
  const [view, setViewState] = React.useState(readView);
  const setView = value => { setViewState(value); try { sessionStorage.setItem(VIEW_KEY, value); } catch { /* storage unavailable */ } };
  // A typed number, date or time settles after a one-second pause, on Enter or when its field is left; an emptied field at
  // once, so the dose of a deleted weight is gone with it.
  const [keyed, setTyping] = React.useState(false), typing = keyed && document.activeElement.value !== '';
  React.useEffect(() => { if (typing) { const id = setTimeout(() => setTyping(false), 1000); return () => clearTimeout(id); } }, [typing, s]);
  const n = s.note, active = activeNote(s), exam = encounterNihss(s), timing = encounterTiming(n, now);
  const documentLabel = documentationLabel(s);
  const note = (key, value) => update(prev => ({ ...prev, note: { ...prev.note, [key]: value } }));
  const group = (name, key, value) => update(prev => ({ ...prev, [name]: { ...prev[name], [key]: value } }));
  const nihssItem = (id, value) => update(prev => setNihssItem(prev, id, value));
  const nihssUnentered = nihssUnenteredItems(s.nihss), nihssBulk = nihssBulkZeroItems(s);
  const clockOccurrence = (prefix, label) => <TimestampOccurrence label={label} value={n[`${prefix}Date`] && n[`${prefix}Time`] ? `${n[`${prefix}Date`]}T${n[`${prefix}Time`]}` : ''} instant={encounterClockTimestamp(n, prefix)} onChange={instant => note(`${prefix}Clock`, instant ? { value: `${n[`${prefix}Date`]}T${n[`${prefix}Time`]}`, instant } : null)} />;
  // A number entry outside the range the note reads is named under its field (ENTRY_RANGES; other keys are not checked).
  const noteControl = (Control, key, label, props) => <Control id={`input-${key}`} label={label} value={n[key]} onChange={v => note(key, v)} error={entryIssue(n[key], ENTRY_RANGES[key])} {...(Control === NumberField ? { range: ENTRY_RANGES[key] } : null)} {...props} />;
  const groupControl = (name, Control, key, label, props) => <Control label={label} value={s[name][key]} onChange={v => group(name, key, v)} {...props} />;
  // A head CT or CTA timed before the event is named under its time, as in the note, and beside the CT review, because the
  // time fields sit in a closed section.
  const studyOrder = prefix => { const at = clockAt(prefix), event = at && (lkwAt && at < lkwAt ? 'LKW' : discoveryAt && at < discoveryAt && 'symptom discovery'); return event ? `${prefix === 'ct' ? 'Head CT' : 'CTA'} time is before ${event}: confirm this study is for the current event.` : undefined; };
  const noteFields = fields => fields.map(([Control, key, label, props]) => <React.Fragment key={key}>{noteControl(Control, key, label, /^cta?Time$/.test(key) ? { ...props, error: studyOrder(key.slice(0, -4)) } : props)}{key === 'ctTime' && clockOccurrence('ct', 'Head CT')}{key === 'ctaTime' && clockOccurrence('cta', 'CTA')}</React.Fragment>);
  const actionRecord = evt => {
    const prefix = evt ? 'EVT' : 'IVT', keys = evt ? ['evtDiscussion', 'evtConsent', 'evtConsentTime'] : ['discussion', 'consent', 'consentTime'];
    const options = [['', 'Not documented'], ...['Discussed', 'Not discussed'].map(value => [value, evt ? value : `${value} (explicitly recorded)`])];
    return <FieldGrid>{[['discussion record', { options }], ['consent status', { options: CONSENT_OPTIONS }], ['consent record time (local)', { type: 'datetime-local' }]].map(([label, props], index) => <Field key={keys[index]} label={`${prefix} ${label}`} value={evt ? s.actions[keys[index]] || '' : s.actions[keys[index]]} onChange={v => group('actions', keys[index], v)} {...props} />)}</FieldGrid>;
  };
  const nested = (key, value) => note('wakeUpStrokeWorkflow', { ...n.wakeUpStrokeWorkflow, [key]: value });
  const setClockNow = (prefix, instant) => {
    const value = localTimestamp(instant), [date, time] = value.split('T');
    update(prev => ({ ...prev, note: { ...prev.note, [`${prefix}Date`]: date, [`${prefix}Time`]: time, [`${prefix}Clock`]: { value, instant: new Date(instant).toISOString() } } }));
  };
  const acuteIschemic = s.context === 'acute' && n.diagnosisCategory === 'ischemic';
  // Section 4 treatment controls stay reachable while a recorded treatment exists, whatever the diagnosis or context.
  const treated = acuteIschemic || treatmentRecorded(s), gaps = treatmentGaps(s);
  const gcs = reviewedGcs(s.gcs);
  const volume = encounterVolume(s.volume);
  // Encounter-only unit check; the shared volume estimate and its Protocols projection are unchanged.
  const thicknessCaution = volume && !volume.unitWarning ? abc2ThicknessCaution(s.volume) : null;
  const age = numericInput(n.age, { min: 0, max: 120 });
  // ICH neurosurgery triggers, most urgent first (cerebellar: urgent evacuation). Classes: AHA/ASA 2026 ICH guideline (doi
  // 10.1161/STR.0000000000000541) sections 3.1, 4.3 and 5.1.1–5.1.4, paraphrased from the two AHA slide sets read December
  // 25, 2026 (full text not read); where the slides give a class without a level, so does the line. "(local)" is protocol wording.
  const ichDetails = s.details || {};
  const premorbidMrs = numericInput(n.premorbidMRS, { min: 0, max: 6, integer: true });
  const ichMl = volume && !volume.unitWarning ? volume.rawVolume : null;
  // The lobar evacuation and EVD-thrombolytic recommendations are for spontaneous ICH, so neither shows after a recorded
  // IVT. A recorded value outside their criteria hides them; a missing one is left for the clinician to confirm.
  // Lobar (COR 1): 30–80 mL, GCS 5–14, age <80, pre-ICH mRS 0–1, moderate–severe deficit; minimally invasive evacuation
  // within <24–48 h or stereotactically guided craniotomy within 24 h. So past 24 h only the first stays, and it ends at
  // 48 h. The slides give no NIHSS for the deficit: ≥5 is the ENRICH entry limit. ENRICH also enrolled to age 80 and within
  // 24 h (NCT02880878, read December 25, 2026), so at age 80 or past 24 h the line stays and names both limits.
  const lobarPast24 = timing.hours > 24;
  const lobarIch = ichDetails.ichLocation === 'Lobar' && !s.actions.administered && ichMl !== null && ichMl >= 30 && ichMl <= 80 && gcs !== null && gcs >= 5 && gcs <= 14 && timing.hours !== null && timing.hours < 48
    && (age === null || age >= 18 && age <= 80) && (premorbidMrs === null || premorbidMrs <= 1) && (!exam.complete || exam.total >= 5);
  const lobarTrial = [age === 80 && 'to age 80', lobarPast24 && 'within 24 h'].filter(Boolean).join(' and ');
  const lobarConfirm = [age === null && 'age <80', premorbidMrs === null && 'pre-ICH mRS 0–1', !exam.complete && 'moderate–severe deficit (NIHSS ≥5 in ENRICH)'].filter(Boolean).join(', ');
  // EVD plus thrombolytic (COR 2a): GCS >3, primary IVH or supratentorial ICH <30 mL, within 72 h of onset.
  const ivhThrombolytic = !s.actions.administered && (ichMl === null || ichMl < 30) && (gcs === null || gcs > 3) && s.ich.infratentorial !== true && !['Cerebellar', 'Brainstem'].includes(ichDetails.ichLocation) && !(timing.clock?.elapsedMinutes > 72 * 60);
  const ichNeurosurgeryTriggers = s.context === 'acute' && n.diagnosisCategory === 'ich' ? [
    (s.ich.infratentorial === true && ichDetails.ichLocation !== 'Brainstem' || ichDetails.ichLocation === 'Cerebellar') && ['Infratentorial', `${ichDetails.ichLocation === 'Cerebellar' ? 'cerebellar ICH' : 'if cerebellar'} with any of volume ≥15 mL, deterioration, brainstem compression or hydrocephalus → urgent evacuation ± EVD (AHA/ASA 2026, COR 1)`],
    ichDetails.ichLocation === 'Brainstem' && ['Brainstem', 'transfer to a center with neurosurgical capability can be useful (infratentorial ICH: AHA/ASA 2026, COR 2a, B-NR)'],
    ichDetails.ichHydrocephalus === 'yes' && ['Hydrocephalus', 'neurosurgery at any size and urgent EVD evaluation (local); if no neurosurgery on site, transfer for EVD (AHA/ASA 2026, COR 1, B-NR)'],
    ichDetails.ichDeterioration === 'yes' && ['Neurologic decline', 'neurosurgery at any size (local); repeat CT (AHA/ASA 2026, COR 2a, C-LD)'],
    volume?.meetsNonTraumaticIphDualConsultVolume && !volume.unitWarning && ['≥15 mL', 'early neurosurgery and stroke-service evaluation (local)'],
    ichDetails.ichMassEffect === 'yes' && ['Mass effect', 'neurosurgery at any size (local)'],
    lobarIch && ['Lobar 30–80 mL', `minimally invasive evacuation within ${lobarPast24 ? '48 h of onset' : '24–48 h of onset, or stereotactically guided craniotomy within 24 h'} (AHA/ASA 2026, COR 1${age === 80 ? ' for age <80' : ''}${lobarTrial ? `; ENRICH enrolled ${lobarTrial}` : ''})${lobarPast24 ? '; the 24 h craniotomy window has passed' : ''}${lobarConfirm ? `; confirm ${lobarConfirm}` : ''}; discuss with neurosurgery`],
    s.ich.ivh === true && ['IVH', `neurosurgery consult at any size (local); EVD for large IVH with impaired consciousness (AHA/ASA 2026, COR 1, B-NR)${ivhThrombolytic ? '; if GCS >3 and either primary IVH or supratentorial ICH <30 mL, thrombolytic through the EVD within 72 h of onset is reasonable to lower mortality (COR 2a, B-R)' : ''}`]
  ].filter(Boolean) : [];
  // Triggers recorded in Section 3 point back to the Neurosurgery list beside the ICH score.
  const ichDetailTriggerNotice = ichNeurosurgeryTriggers.some(([label]) => ['Hydrocephalus', 'Neurologic decline', 'Mass effect', 'Infratentorial', 'Brainstem'].includes(label)) ? <p className="workspace-result workspace-inline-action" data-tone="caution"><span>Neurosurgery trigger recorded: see the Neurosurgery list under ICH score.</span><a href="#/encounter/ich-score">ICH score</a></p> : null;
  // An ICH location that contradicts the infratentorial answer, either way, withholds the score.
  const ichLocationConflict = n.diagnosisCategory === 'ich' && typeof s.ich.infratentorial === 'boolean' && (s.ich.infratentorial ? ['Lobar', 'Deep'] : ['Cerebellar', 'Brainstem']).includes(s.details?.ichLocation);
  const ich = n.diagnosisCategory === 'ich' && age !== null && gcs !== null && volume && !volume.unitWarning && !ichLocationConflict && typeof s.ich.ivh === 'boolean' && typeof s.ich.infratentorial === 'boolean' ? calculateICHScore({ gcs: gcs <= 4 ? 'gcs34' : gcs <= 12 ? 'gcs512' : 'gcs1315', age80: age >= 80, volume30: volume.isLarge, ivh: s.ich.ivh, infratentorial: s.ich.infratentorial, criteriaReviewed: true }) : null;
  const renal = calculateCrClReviewed(n.age, n.weight, n.sex, n.creatinine, n.heightCm);
  const dose = acuteIschemic && s.drug ? s.drug === 'TNK' ? calculateTNKDoseReviewed(n.weight, s.doseAuthority) : calculateAlteplaseDoseReviewed(n.weight) : null;
  // Encounter-only plausibility cautions; the locked dose arithmetic is unchanged (the MCP dose tools use the same 30 kg prompt).
  const doseCautions = dose ? [dose.weightKg < 30 && 'Weight below 30 kg is implausible for adult AIS dosing; confirm kilograms and decimal placement.', age !== null && age < 18 && 'Age under 18: these are adult AIS dose references; pediatric thrombolysis needs the specialist pathway.'].filter(Boolean) : [];
  const safetyMissing = SAFETY_ITEMS.filter(item => typeof n.tnkContraindicationChecklist[item.id] !== 'boolean');
  const concerns = SAFETY_ITEMS.filter(item => n.tnkContraindicationChecklist[item.id] === true && !BENEFIT_ITEM_IDS.has(item.id));
  const benefitFactors = SAFETY_ITEMS.filter(item => n.tnkContraindicationChecklist[item.id] === true && BENEFIT_ITEM_IDS.has(item.id));
  const signals = safetyChecklistSignals(n, now, s.details, s.aspects);
  const conflicts = SAFETY_ITEMS.filter(item => signals[item.id]?.conflict && n.tnkContraindicationChecklist[item.id] === false);
  const safetyTone = concerns.length || conflicts.length ? 'critical' : safetyMissing.length ? 'caution' : 'ok';
  const safetyStatus = `${concerns.length ? `${concerns.length} concern${concerns.length === 1 ? '' : 's'}: ${concerns.map(c => c.label).join('; ')}` : conflicts.length ? `${conflicts.length} "No" answer${conflicts.length === 1 ? '' : 's'} contradicted by entered values` : safetyMissing.length ? `${safetyMissing.length} item${safetyMissing.length === 1 ? '' : 's'} unanswered` : 'all items answered, no concern recorded'}${(concerns.length || conflicts.length) && safetyMissing.length ? ` · ${safetyMissing.length} unanswered` : ''}`;
  const bulkSkipped = safetyMissing.filter(item => signals[item.id]);
  const bulkAvailable = safetyMissing.length > bulkSkipped.length;
  // Answers that values already entered settle; applied only by the clinician's tap, each shown with its source.
  const entryAnswers = safetyAnswersFromEntries(n, now);
  const pendingEntries = Object.entries(entryAnswers).filter(([id]) => typeof n.tnkContraindicationChecklist[id] !== 'boolean');
  const structuredAnticoagulant = n.lastDOACType && n.lastDOACType !== 'none', textAnticoagulant = documentedIvtContext(n, true).medicationReconciliation;
  // INR/aPTT sit beside the anticoagulant when they drive the decision: acute ischemic stroke and acute ICH.
  // INR with warfarin and aPTT with heparin sit beside the anticoagulant for every diagnosis,
  // matching the note's decision-relevant labs; each renders exactly once.
  const inrInline = n.lastDOACType === 'warfarin', pttInline = n.lastDOACType === 'heparin';
  const lastDoseHours = validTimestamp(n.lastDOACDose, now) ? (now - new Date(n.lastDOACDose).getTime()) / 3600000 : null;
  const reversalLine = structuredAnticoagulant ? reversalDoseLine({ weightKg: n.weight, agent: n.lastDOACType, inr: n.inr, lastDoseHours }) : null;
  // A text match after an explicit "None" may be historical or negated: reconcile, do not assert exposure.
  const ichReversal = s.context === 'acute' && ['ich', 'sah'].includes(n.diagnosisCategory) ? structuredAnticoagulant || !n.lastDOACType && textAnticoagulant ? 'exposed' : !n.lastDOACType ? 'unassessed' : textAnticoagulant ? 'reconcile' : null : null;
  const reversalTone = ichReversal === 'exposed' ? 'critical' : 'caution';
  const reversalNotice = ichReversal === 'exposed' ? <><strong>{n.diagnosisCategory === 'sah' ? 'SAH' : 'ICH'} with anticoagulant exposure{structuredAnticoagulant ? '' : ' in the medication record'}.</strong> {reversalLine ? `Local protocol: ${reversalLine.local}` : 'Reversal is time-critical; confirm agent and last dose.'}{structuredAnticoagulant && uncoveredAnticoagulant(n) ? ' The medication record also names another anticoagulant.' : ''}</> : ichReversal === 'unassessed' ? <><strong>Anticoagulant exposure not assessed.</strong> Determine agent and last dose now; reversal is time-critical.</> : <><strong>Medication record names an anticoagulant despite "None".</strong> Reconcile now; reversal is time-critical if exposure is confirmed.</>;
  // A "No" that an entered value contradicts holds the screen as a "Yes" would.
  const screenNote = { ...contradictedAsYes(active, now, s.details), ivtContraindicationsReviewed: n.ivtContraindicationsReviewed && safetyMissing.length === 0 };
  const largeCore = acuteIschemic && evaluateLargeCoreEVT({ age: n.age, nihss: exam.total, aspects: s.aspects, coreMl: n.coreVolume, timeFromLKWh: timing.hours, premorbidMRS: n.premorbidMRS, lvoLocation: n.vesselOcclusion[0] });
  const screen = acuteIschemic ? evaluateVideoTreatment({ note: screenNote, clock: timing.clock ? { total: timing.hours, label: timing.label } : null, aspects: s.aspects, pcAspects: s.pcAspects, massEffect: s.evtMassEffect, now: new Date(now), encounter: true }) : null;
  const exposure = acuteIschemic ? assessAnticoagulantExposure(active, new Date(now), true) : null;
  const wake = acuteIschemic ? evaluateWakeUpScreen(active, new Date(now)) : null;
  // What the imaging-selected line says when the MRI mismatch and the recognition time are documented and only the trial's
  // population is not met: the pre-stroke mRS keeps its own sentence, and an age above 80 or an NIHSS above 25, which hold
  // the screen itself, name the trial limit here too, as the IVT line below already does.
  const wakeUpGap = acuteIschemic ? wakeUpPremorbidGap(active, new Date(now)) || wakeUpPopulationGap(active, new Date(now))?.text || null : null;
  const administration = s.actions.administered && s.drug && validTimestamp(s.actions.administrationTime, now);
  // The pre-treatment screens end with a usable treatment record; the case bar and Section 4 take over.
  if (screen && administration) screen.tnk = { reason: 'IV thrombolysis is recorded; this pre-treatment screen no longer applies.' };
  if (screen && (n.ticiScore || ['punctureTime', 'reperfusionTime'].some(key => validTimestamp(s.actions[key], now)))) screen.evt = { reason: 'An EVT procedure is recorded; this pre-treatment screen no longer applies.' };
  const schedule = administration ? computeNeurocheckSchedule(s.actions.administrationTime) : null;
  const nextCheck = schedule?.checks.find(check => check.at.getTime() > now);
  // Entered values that conflict with a bleeding item count as a concern even if answered No.
  const daptConcerns = SAFETY_ITEMS.filter(item => DAPT_BLEEDING_ITEMS.includes(item.id) && (n.tnkContraindicationChecklist[item.id] === true || signals[item.id]?.conflict))
    .map(item => n.tnkContraindicationChecklist[item.id] === true ? item.label : `${item.label} (entered ${signals[item.id].reason})`);
  const daptConcern = daptConcerns.length > 0;
  const reperfusionReview = daptReperfusionReview(s);
  const anticoagulationReview = daptAnticoagulationReview(s);
  const dapt = s.context === 'acute' && ['ischemic', 'tia'].includes(n.diagnosisCategory) ? recommendAcuteDAPT({ ...s.dapt, age: n.age, anticoagulationExcluded: anticoagulationReview.excluded, ichRisk: daptConcern ? 'high' : s.dapt.ichRisk, strokeType: n.diagnosisCategory, nihss: exam.total, timeFromOnsetH: timing.hours, hemorrhageExcluded: n.ctHemorrhageStatus === 'absent', reperfusionExcluded: reperfusionReview.excluded }) : null;
  const warning = outputWarnings(s);
  // Name the field behind each copy-blocking flag (main-note text fields, then detail fields); hidden retained entries can be cleared here.
  const warningSources = warning.length ? [...[...HISTORY_FIELDS, ...EXAM_FIELDS].filter(field => field[3]?.type !== 'date').map(([, key, label]) => [n[key], label]), ...Object.entries(TEXT_LABELS).map(([key, label]) => [s[key] ?? s.actions[key], label])]
    .filter(([value]) => getPublicDemoPhiWarnings(value).length).map(([, field]) => ({ field })).concat(encounterDetailWarningSources(s, getPublicDemoPhiWarnings)) : [];
  const hiddenWarningKeys = [...new Set(warningSources.filter(source => source.hidden).map(source => source.key))];
  const unfilledPrompts = unfilledPromptCount(s);
  const bpParts = [0, 1].map(index => (n.presentingBP || '').split('/')[index]?.trim() || '');
  const setBp = (index, value) => { const parts = [...bpParts]; parts[index] = value; note('presentingBP', parts.some(Boolean) ? `${parts[0]}/${parts[1]}` : ''); };
  const [sbpValue, dbpValue] = bpParts.map(value => numericInput(value, { min: 1, max: 400 }));
  // The countdown ticks every second, so it is a timer (not announced); this announces threshold crossings only.
  const lkwMilestone = acuteIschemic && timing.clock && !timing.invalid && !n.lkwUnknown ? timing.clock.toLateEvtMs < 0 ? '24 h from last known well has passed.' : administration ? '' : timing.clock.toLyticMs < 0 ? '4.5 h from last known well has passed.' : timing.clock.toLyticMs <= 30 * 60000 ? 'Under 30 minutes left in the 4.5 h window.' : '' : null;
  const [clockDate, clockTime] = n.lkwUnknown ? [n.discoveryDate, n.discoveryTime] : [n.lkwDate, n.lkwTime];
  const bpOrderIssue = sbpValue !== null && dbpValue !== null && sbpValue <= dbpValue;
  const perfusionOrderIssue = (() => { const core = numericInput(n.coreVolume, { min: 0 }), total = numericInput(n.penumbraVolume, { min: 0 }); return core !== null && total !== null && total < core; })();
  // The case bar's BP and glucose flags, stated where the values are entered (touch screens show no tooltip).
  const caseFlags = caseSummary(s, now);
  const bpGuidance = !bpOrderIssue && caseFlags.bpTitle;
  // The dose card keeps its arithmetic; when the case bar holds the dose or shows none, the card gives the same reason.
  if (dose && caseFlags.dose?.value === 'Held') doseCautions.unshift(`IVT is held (${caseFlags.dose.detail}); arithmetic only.`);
  if (dose && s.decisions.ivt === 'Not recommended' && !administration) doseCautions.unshift('the IVT clinician decision is Not recommended; arithmetic only.');
  const timestampIssues = treated ? [...ACTION_TIMESTAMPS, ['consentTime', , 'IVT consent time'], ['evtConsentTime', , 'EVT consent time']].filter(([key]) => s.actions[key] && !validTimestamp(s.actions[key], now)).map(([, , label]) => label) : [];
  // A session left open may still hold an earlier patient's entries, which are never cleared automatically.
  const lastEntry = React.useRef(null);
  if (lastEntry.current?.revision !== s.revision) lastEntry.current = { revision: s.revision, at: Date.now() };
  // The app clock ticks only while a time is shown, so entries without timestamps get their own minute tick.
  const [, tick] = React.useReducer(count => count + 1, 0);
  React.useEffect(() => { if (caseFlags.hasData) { const id = setInterval(tick, 60000); return () => clearInterval(id); } }, [caseFlags.hasData]);
  const idleMinutes = caseFlags.hasData ? Math.floor((Date.now() - lastEntry.current.at) / 60000) : 0;
  // Open items when an administration is recorded; copy stays enabled.
  // The last pre-IVT BP (details.preIvtBP) is checked when recorded; otherwise the entered BP.
  const preIvtBp = parsePreIvtBp(s.details?.preIvtBP);
  const enteredBpHigh = sbpValue !== null && dbpValue !== null && (sbpValue >= 185 || dbpValue >= 110);
  // Its time is checked against the LKW, the discovery and the recorded head CT, and its dose against the calculated one.
  const clockAt = prefix => validTimestamp(encounterClockTimestamp(n, prefix), now);
  const lkwAt = n.lkwUnknown ? null : clockAt('lkw'), discoveryAt = clockAt('discovery'), ctAt = s.context === 'acute' ? clockAt('ct') : null;
  // Past 4.5 h, or with LKW unknown, IVT needs imaging selection: a recorded DWI-FLAIR or perfusion mismatch, read by the
  // same rule the note uses (workspace-state.js ivtImagingSelectionRecorded). The rest of each screen is not repeated
  // here, because the exam may have changed since the treatment. This open item is listed for any recorded
  // administration, including one outside acute ischemic stroke (a post-lytic ICH, a follow-up encounter), which the
  // note's own gap line (ivtImagingSelectionGap) does not cover.
  const mismatchRecorded = ivtImagingSelectionRecorded(n, administration);
  const ivtOpenItems = administration ? [
    lkwAt && administration < lkwAt ? 'IVT time precedes LKW' : discoveryAt && administration < discoveryAt && 'IVT time precedes symptom discovery',
    ctAt && administration < ctAt && 'head CT recorded after the IVT time (confirm the pre-IVT CT time)',
    (n.lkwUnknown || lkwAt && administration - lkwAt > 4.5 * 3600000) && !mismatchRecorded && `given ${n.lkwUnknown ? 'with LKW unknown' : 'more than 4.5 h after LKW'} and no MRI or perfusion mismatch recorded`,
    caseFlags.doseOff,
    preIvtBp ? !(preIvtBp.sbp < 185 && preIvtBp.dbp < 110) && `documented pre-IVT BP ${preIvtBp.text} not below 185/110`
      : enteredBpHigh ? `entered BP ${sbpValue}/${dbpValue} not below 185/110; record the last pre-IVT BP and time`
        : (sbpValue === null || dbpValue === null) && 'no BP documented',
    concerns.length > 0 && `${concerns.length} recorded safety concern${concerns.length === 1 ? '' : 's'}`,
    (safetyMissing.length > 0 || !n.ivtContraindicationsReviewed) && 'safety review incomplete'
  ].filter(Boolean) : [];
  const detail = (key, value) => update(prev => ({ ...prev, details: { ...prev.details, [key]: value } }));
  // IVT timestamp first with its dose and pre-IVT BP, then the EVT timestamps.
  const timestampField = ([key, label, shortcut]) => <TimestampField key={key} label={label} shortcut={shortcut} value={s.actions[key]} onChange={v => group('actions', key, v)} />;
  // A recorded post-lytic hemorrhage grade is often an asymptomatic 24 h imaging finding, so the
  // hemostatic protocol is conditional on symptoms; recorded angioedema always calls for action.
  const lyticGrade = s.details?.hemorrhagicTransformation;
  const lyticBleed = administration && ['PH1', 'PH2', 'Other hemorrhage'].includes(lyticGrade);
  const lyticAngioedema = administration && s.details?.postTreatmentAngioedema === 'yes';
  const postLyticComplication = lyticBleed || lyticAngioedema ? {
    tone: lyticAngioedema || lyticGrade === 'PH2' ? 'critical' : 'caution',
    text: [
      lyticBleed && `Post-thrombolysis hemorrhage recorded (${lyticGrade}). If symptomatic or neurologically worse: stop any alteplase infusion and start the post-lytic bleed protocol.`,
      lyticAngioedema && 'Post-thrombolysis angioedema recorded: airway first; stop any alteplase infusion and start the angioedema protocol.'
    ].filter(Boolean).join(' ')
  } : null;
  const postLyticNotice = live => postLyticComplication && <p role={live ? (lyticAngioedema ? 'alert' : 'status') : undefined} className="workspace-result workspace-inline-action" data-tone={postLyticComplication.tone}><span>{postLyticComplication.text}</span><span className="workspace-inline-links"><a href="#/protocols/ischemic/qr-sich">Post-lytic bleed</a><a href="#/protocols/ischemic/qr-angioedema">Angioedema</a></span></p>;
  // Keep the typed weight text while it still represents the stored kilogram value,
  // so intermediate entries such as "80." or "80.0" are not rewritten mid-keystroke.
  const weightDisplay = typeof s.weightEntry === 'string' && weightEntryKg(s.weightEntry, s.weightUnit) === n.weight ? s.weightEntry : displayWeight(n.weight, s.weightUnit);
  // Checked on the stored kilograms (dose, case bar and note read 0–350 kg, above 0) and stated in the shown unit.
  const weightUnit = s.weightUnit === 'lb' ? 'lb' : 'kg', weightIssue = entryIssue(n.weight, [0, 350, 1], [0, weightLimit(weightUnit), 1]);
  // What the dose panel is still waiting for, named exactly. The one fixed string it used instead told a clinician
  // with the weight on screen directly above it to enter a weight, and a clinician who had already chosen TNK to
  // select a drug; at the dosing step of a code stroke a panel that asks again for the weight it doses from invites
  // the clinician to doubt or re-enter it, and the line below it ("Enter the weight to see the dose.") contradicted
  // it outright. undefined is the only value of weightIssue that means no weight is recorded (encounter-inputs.js).
  const weightRecorded = weightIssue !== undefined;
  const dosePending = !s.drug && !weightRecorded ? 'Select a drug and enter weight.'
    : !weightRecorded ? 'Enter the weight.'
      : !s.drug ? 'Select a drug.'
        : 'No dose calculated.';
  // "Fill" removes its own button, so focus goes on to the review that shows the filled answers and the open ones.
  const openReview = () => { const review = document.getElementById('safety-checklist'); review.open = true; review.firstElementChild.focus(); };
  const jumpTo = id => event => { event.preventDefault(); focusEncounterTarget(id); };
  // Unknown onset or more than 4.5 h: the discovery and perfusion panels carry the next entries, so this view keeps them.
  const imagingWindow = n.lkwUnknown || timing.hours > 4.5;
  // Only fields the current diagnosis and onset show, so every jump lands.
  const codeStrokeFields = [[n.lkwUnknown ? 'input-discovery-date' : 'input-lkw-date', 'LKW'], ['calc-nihss', 'NIHSS'], ['ich', 'sah', 'cvt'].includes(n.diagnosisCategory) && ['calc-gcs', 'GCS'], ['input-sbp', 'BP'], ['input-ct-review', 'CT'], n.diagnosisCategory === 'ich' && ['calc-ich-volume', 'ICH volume'], acuteIschemic && ['calc-aspects', 'ASPECTS'], acuteIschemic && imagingWindow && ['perfusion-details', 'Perfusion / MRI'], ['input-anticoagulant', 'Anticoagulant'], acuteIschemic && ['safety-title', 'Safety review'], acuteIschemic && ['calc-tnk', 'Dose']].filter(Boolean);
  return <Typing.Provider value={typing}><div className="encounter-workflow" id="tabpanel-encounter" data-view={view} onToggleCapture={({ target }) => { if (target.open) target.dataset.used = ''; }} onKeyDown={({ target, key }) => setTyping(/number|date|time/.test(target.type) && key !== 'Enter')} onBlur={() => setTyping(false)}>
    <div className="encounter-toolbar">
      <h1 id="encounter-title" tabIndex={-1}>Encounter</h1>
      <Switch legend="Consultation" name="consultation" value={s.consultationType} options={[['phone', 'Telephone'], ['video', 'Video']]} onChange={value => update(prev => ({ ...prev, consultationType: value }))} />
      <Switch legend="Encounter view" name="encounter-view" value={view} options={[['full', 'Full', 'Full encounter'], ['code', 'Code stroke']]} onChange={setView} />
      <button type="button" className="workspace-secondary-action" onClick={onReset}>New encounter</button>
    </div>
    <div role="status">{hasEntries(s) && (kept ? <p className="workspace-help">Kept for 12 h.</p> : <p className="workspace-help">Not saved: a reload clears these entries. <span className="workspace-inline-links"><button type="button" onClick={onKeep}>Keep for 12 h</button></span></p>)}</div>
    {idleMinutes >= 120 && <Result tone="caution">{`Last entry ${formatElapsed(idleMinutes)} ago. If this is a different patient, use New encounter first.`}</Result>}
    <EncounterOverview state={s} now={now} />
    {view === 'code' && <section className="code-stroke-strip" aria-labelledby="code-stroke-title" data-code-strip>
      <h2 id="code-stroke-title">Code stroke</h2>
      <nav className="code-stroke-jumps" aria-label="Code stroke fields">{codeStrokeFields.map(([id, label]) => <a key={id} className="workspace-secondary-action" href={`#${id}`} onClick={jumpTo(id)}>{label}</a>)}</nav>
      <Settled><ul className="status-rows">
        {acuteIschemic && <><StatusRow label="IVT" tone={screenTone(screen.tnk)}>{screen.tnk.reason}</StatusRow><StatusRow label="EVT" tone={screenTone(screen.evt)}>{screen.evt.reason}</StatusRow></>}
        {ichReversal && <StatusRow label="Reversal" tone={reversalTone}>{reversalNotice}</StatusRow>}
        {bpGuidance && <StatusRow label="BP" tone="caution">{bpGuidance}</StatusRow>}
        {acuteIschemic && <StatusRow label="Safety" tone={safetyTone}>{safetyStatus}{pendingEntries.length > 0 && ` · ${pendingEntries.length} can be filled from entered values`}</StatusRow>}
        <AcuteTrialPrompt state={s} now={now} compact />
      </ul></Settled>
      {!acuteIschemic && ['', 'ischemic'].includes(n.diagnosisCategory) && <Help>IVT and EVT screens show here when the working diagnosis is Ischemic stroke in an acute consultation.</Help>}
    </section>}
    <Section step="1" id="context" title="Context, baseline & timing">
      <FieldGrid>
        {noteControl(Field, 'diagnosisCategory', "Working diagnosis", { id: "input-diagnosis", options: [[ '', 'Not documented' ], ...Object.entries(DIAGNOSES)] })}
        {noteControl(NumberField, 'age', "Age (years)", { id: "input-age", min: "0", max: "120", inputMode: "numeric" })}
        {noteControl(Field, 'sex', "Sex", { id: "input-sex", options: [[ '', 'Not documented' ], ['M', 'Male'], ['F', 'Female']] })}
        {/* The hint sits under the input and unit toggle, so the toggle stays level with the input. */}
        <div><div className="weight-field"><NumberField id="input-weight" label={`Weight (${weightUnit})`} value={weightDisplay} min="0" max={weightLimit(weightUnit)} range={[0, weightLimit(weightUnit), 1]} inputMode="decimal" aria-invalid={weightIssue === undefined ? undefined : Boolean(weightIssue)} aria-describedby={weightIssue ? 'input-weight-error' : undefined} onChange={value => update(prev => ({ ...prev, weightEntry: value, note: { ...prev.note, weight: weightEntryKg(value, prev.weightUnit) } }))} /><fieldset className="segmented unit-toggle"><legend className="sr-only">Weight unit</legend>{['kg', 'lb'].map(unit => <label key={unit}><input type="radio" name="weight-unit" value={unit} checked={(s.weightUnit || 'kg') === unit} onChange={() => update(prev => ({ ...prev, weightUnit: unit, weightEntry: undefined }))} /><span>{unit}</span></label>)}</fieldset></div>{/* role="alert" from its first render, as every other field error now carries (src/components/Field.jsx): the weight
            this panel doses from was the one number whose out-of-range message was shown and never announced. */}
          {weightIssue && <small id="input-weight-error" role="alert" className="field-error">{weightIssue}</small>}</div>
        {/* 6 (death) is not a baseline; one set elsewhere stays visible for correction instead of hiding. */}
        {noteControl(Field, 'premorbidMRS', "Baseline mRS", { id: "calc-mrs", options: n.premorbidMRS === '6' ? MRS_OPTIONS : MRS_OPTIONS.slice(0, -1) })}
        <Field label="Context" value={s.context} options={[[ 'acute', 'Acute consultation' ], ['follow-up', 'Follow-up / review']]} onChange={v => update(prev => setEncounterContext(prev, v))} />
      </FieldGrid>
      <div className="lkw-block">
        <div className="lkw-row">{!n.lkwUnknown && <>{noteControl(Field, 'lkwDate', "LKW date (local)", { id: "input-lkw-date", type: "date" })}<div className="timestamp-field">{noteControl(Field, 'lkwTime', "LKW time (local)", { type: "time" })}<TimestampNowButton label="LKW" hasValue={Boolean(n.lkwDate || n.lkwTime)} onUseNow={instant => setClockNow('lkw', instant)} /></div></>}<label className="workspace-check"><input type="checkbox" checked={n.lkwUnknown} onChange={e => note('lkwUnknown', e.target.checked)} /> Last known well is unknown</label></div>
        {!n.lkwUnknown && clockOccurrence('lkw', 'LKW')}
        {n.lkwUnknown && <Help>Discovery ≠ onset. Saved LKW is ignored while unknown is selected.</Help>}
        <span className="sr-only" role="status">{lkwMilestone || ''}</span><Result role={timing.clock && !timing.invalid ? 'timer' : 'status'} tone={timing.invalid ? 'critical' : timing.clock ? 'value' : 'neutral'}>{timing.invalid ? 'Invalid, future, skipped or ambiguous local time: correct the timestamp or choose its clock occurrence.' : timing.clock ? <>{`${timing.label}: ${formatElapsed(timing.clock.elapsedMinutes)} elapsed.`}{/ in \d/.test(caseFlags.window?.text) && <>{' '}{/* The case bar carries the time left, and the case bar does not print: on paper the sentence carries the bar's own pill instead, so the printed record states the window and the time remaining rather than pointing at an element that is not on the page. */}<span className="screen-only">Remaining time is on the case bar.</span><span className="print-only">{`${caseFlags.window.text}.`}</span></>}</> : clockDate || clockTime ? `${timing.label}: add the ${clockDate ? 'time' : 'date'} to start the clock.` : `${timing.label} timestamp not documented`}</Result>
        <div role="status">{lkwAt && discoveryAt && discoveryAt < lkwAt && <Result tone="caution" role={null}>Discovery precedes LKW; review the recorded dates and times.</Result>}{acuteIschemic && sleepMidpointIssue(n, now) && <Result tone="caution" role={null}>{`Sleep midpoint ${sleepMidpointIssue(n, now)}; review the recorded dates and times.`}</Result>}</div>
      </div>
      <Disclosure className={imagingWindow ? 'code-keep' : undefined} title="Discovery / wake-up details"><FieldGrid>{noteControl(Field, 'discoveryDate', "Discovery date (local)", { id: "input-discovery-date", type: "date" })}<div className="timestamp-field">{noteControl(Field, 'discoveryTime', "Discovery time (local)", { type: "time" })}<TimestampNowButton label="Discovery" hasValue={Boolean(n.discoveryDate || n.discoveryTime)} onUseNow={instant => setClockNow('discovery', instant)} /></div>{acuteIschemic && <Field label="Sleep midpoint (local)" type="datetime-local" value={n.wakeUpStrokeWorkflow.sleepMidpoint || ''} onChange={v => nested('sleepMidpoint', v)} />}</FieldGrid>{clockOccurrence('discovery', 'Discovery')}</Disclosure>
      <Disclosure className="code-keep" title="History & note details"><FieldGrid>{noteFields(HISTORY_FIELDS)}</FieldGrid></Disclosure>
      <EncounterDetails section="context" state={s} update={update} />
      <EncounterTimeline state={s} update={update} now={now} />
    </Section>
    <Section step="2" id="exam" title="Examination & imaging">
      <div className="field-grid field-grid--vitals">
        <NumberField id="input-sbp" label="Systolic BP (mmHg)" value={bpParts[0]} min="1" max="400" inputMode="numeric" range={ENTRY_RANGES.sbp} error={entryIssue(bpParts[0], ENTRY_RANGES.sbp)} onChange={v => setBp(0, v)} />
        <NumberField id="input-dbp" label="Diastolic BP (mmHg)" value={bpParts[1]} min="1" max="300" inputMode="numeric" range={ENTRY_RANGES.dbp} error={entryIssue(bpParts[1], ENTRY_RANGES.dbp)} onChange={v => setBp(1, v)} />
        {noteControl(NumberField, 'glucose', "Glucose (mg/dL)", { id: "input-glucose", min: "1", inputMode: "numeric" })}
        {noteControl(Field, 'ctHemorrhageStatus', "CT hemorrhage review", { id: "input-ct-review", options: [[ '', 'Not reviewed' ], ['absent', 'Hemorrhage absent (reviewed)'], ['present', 'Hemorrhage present (reviewed)'], ['uncertain', 'Uncertain / conflicting']] })}
      </div>
      {/* Cautions raised by an entry sit in status regions that stay mounted: a region inserted together with its text often is not announced. */}
      <Settled>
      <div role="status">{bpOrderIssue && <Result tone="caution" role={null}>Check BP order: systolic should exceed diastolic.</Result>}</div>
      <div role="status">{bpGuidance && <p className="workspace-result workspace-inline-action" data-tone="caution"><span>{bpGuidance}</span><a href={`#/protocols/${['ich', 'sah'].includes(n.diagnosisCategory) ? 'ich' : 'ischemic'}/qr-bp`}>BP targets</a></p>}</div>
      {/* The correction belongs to the IVT-band sentence, which the case bar puts last when a hypoglycemia instruction
          precedes it (components/CaseBar.jsx), so it is asked for once, at the end. */}
      <div role="status">{caseFlags.glucoseFlag && <Result tone="caution" role={null}>{`${caseFlags.glucoseFlag}${caseFlags.glucoseFlag.endsWith('Glucose outside 50–400 mg/dL') ? `: correct it${acuteIschemic ? ' and reassess the deficit before any IVT decision' : ''}` : ''}.`}</Result>}</div>
      <div role="status">{s.context === 'acute' && n.diagnosisCategory === 'ich' && n.ctHemorrhageStatus === 'absent' && <Result tone="caution" role={null}>CT hemorrhage review is recorded as absent; reconcile it with the ICH diagnosis.</Result>}{s.context === 'acute' && ['ct', 'cta'].map(study => studyOrder(study) && <Result key={study} tone="caution" role={null}>{studyOrder(study)}</Result>)}</div>
      </Settled>
      <div id="calc-nihss" tabIndex={-1} className="tool-target"><div className="nihss-head"><h3>NIHSS</h3><fieldset className="segmented"><legend className="sr-only">Current NIHSS source</legend>{[['itemized', 'Itemized'], ['reported', 'Reported total']].map(([value, label]) => <label key={value}><input type="radio" name="nihss-source" value={value} checked={exam.source === value} onChange={() => update(prev => ({ ...prev, nihssSource: value }))} id={value === 'itemized' ? 'input-nihss-source' : undefined} /><span>{label}</span></label>)}</fieldset></div>
        <Result tone={exam.complete ? 'value' : 'neutral'}>{exam.source === 'reported' ? exam.complete ? `Reported NIHSS: ${exam.total}/42` : 'Reported total missing or invalid; enter a whole number from 0 to 42.' : exam.complete ? `Complete NIHSS: ${exam.total}/42${exam.untestable ? ` · ${exam.untestable} item${exam.untestable === 1 ? '' : 's'} untestable (UN)` : ''}${nihssBulk.length ? ` · ${nihssBulk.length} item${nihssBulk.length === 1 ? '' : 's'} set to 0 by bulk entry` : ''}` : `${exam.count}/15 items documented${exam.count ? ` · partial sum ${exam.partial}` : ''}`}</Result>
        {exam.source === 'reported' ? <NumberField id="input-reported-nihss" label="Reported NIHSS total (0–42)" value={s.reportedNihss} min="0" max="42" step="1" inputMode="numeric" range={ENTRY_RANGES.reportedNihss} error={entryIssue(s.reportedNihss, ENTRY_RANGES.reportedNihss)} onChange={v => update(prev => ({ ...prev, reportedNihss: v }))} /> : <Disclosure className="code-keep" title="Score NIHSS items"><div className="nihss-tools"><Help>Tap a score, or type 0–4 (U = untestable) to score and advance; Delete clears an item.</Help><button type="button" className="workspace-secondary-action" aria-disabled={!nihssUnentered.length || undefined} onClick={() => { if (!nihssUnentered.length) return; if (window.confirm(`Set ${nihssUnentered.length} unentered NIHSS item${nihssUnentered.length === 1 ? '' : 's'} to 0? Only do this after examining each item; the note will state they were set to 0 by bulk entry.`)) update(prev => nihssWithBulkZero(prev)); }}>Set unentered items to 0</button></div><div className="nihss-grid">{NIHSS_ITEMS.map((item, index) => <NihssRow key={item.id} item={item} value={s.nihss[item.id] || ''} bulk={nihssBulk.includes(item)} onChange={v => nihssItem(item.id, v)} onKeyDown={event => { if (event.altKey || event.ctrlKey || event.metaKey) return; if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); nihssItem(item.id, ''); return; } const value = nihssKeyboardOption(item, event.key); if (!value) return; event.preventDefault(); nihssItem(item.id, value); if (index < NIHSS_ITEMS.length - 1) focusEncounterTarget(`nihss-${NIHSS_ITEMS[index + 1].id}`); }} />)}</div></Disclosure>}
        <SourceLimits url="https://www.ninds.nih.gov/health-information/stroke/assess-and-treat/nih-stroke-scale" label="NIH Stroke Scale, NINDS">Items not yet assessed prevent an itemized total; untestable (UN) items are excluded and counted. A reported total does not document individual items. Only the selected source supplies the current score; both entries are preserved.</SourceLimits></div>
      {acuteIschemic && <><FieldGrid>{noteControl(Truth, 'disablingDeficit', "Disabling residual deficit")}<NumberField id="calc-aspects" label="Reviewed ASPECTS (0–10)" value={s.aspects} step="1" min="0" max="10" inputMode="numeric" range={ENTRY_RANGES.aspects} error={entryIssue(s.aspects, ENTRY_RANGES.aspects)} onChange={v => update(prev => setEncounterReviewedScore(prev, 'aspects', v))} /><NumberField id="calc-pc-aspects" label="Reviewed pc-ASPECTS (0–10)" value={s.pcAspects} step="1" min="0" max="10" inputMode="numeric" range={ENTRY_RANGES.aspects} error={entryIssue(s.pcAspects, ENTRY_RANGES.aspects)} onChange={v => update(prev => setEncounterReviewedScore(prev, 'pcAspects', v))} /></FieldGrid><fieldset id="input-vessels" tabIndex={-1} className="vessel-chips"><legend>Occlusion on vessel imaging <span>(select all that apply)</span></legend><div>{VESSELS.map(vessel => { const selected = n.vesselOcclusion.includes(vessel); return <button type="button" key={vessel} aria-pressed={selected} onClick={() => note('vesselOcclusion', vessel === 'None' ? (selected ? [] : ['None']) : selected ? n.vesselOcclusion.filter(v => v !== vessel) : VESSELS.filter(v => v !== 'None' && (v === vessel || n.vesselOcclusion.includes(v))))}>{vessel}</button>; })}</div></fieldset>{n.vesselOcclusion.includes('M2') && <FieldGrid><Field id="input-m2-segment" label="M2 segment / dominance" value={n.m2Segment || ''} options={[[ '', 'Not assessed' ], ['dominant-proximal', 'Dominant proximal M2'], ['codominant', 'Codominant M2'], ['nondominant', 'Nondominant M2'], ['distal', 'Distal M2']]} onChange={v => note('m2Segment', v)} /></FieldGrid>}<Disclosure id="perfusion-details" className={imagingWindow ? 'code-keep' : undefined} title="Perfusion / MRI selection details"><FieldGrid><Truth label="MRI pathway selected (No = CTP / EXTEND)" value={n.wakeUpStrokeWorkflow.mriAvailable} onChange={v => nested('mriAvailable', v)} />{noteControl(NumberField, 'coreVolume', "Ischemic core (mL)", { min: "0" })}{noteControl(NumberField, 'penumbraVolume', "Total hypoperfused volume (mL, including core)", { min: "0" })}<Truth label="DWI positive lesion" value={n.wakeUpStrokeWorkflow.dwi?.positiveForLesion} onChange={v => nested('dwi', { positiveForLesion: v })} /><Truth label="FLAIR without marked hyperintensity" value={n.wakeUpStrokeWorkflow.flair?.noMarkedHyperintensity} onChange={v => nested('flair', { noMarkedHyperintensity: v })} />{[['mriLesionExtentReviewed', 'MRI lesion extent reviewed'], ['dwiLesionUnderOneThirdMCA', 'DWI lesion smaller than one-third MCA territory']].map(([key, label]) => <Truth key={key} label={label} value={n.wakeUpStrokeWorkflow[key]} onChange={v => nested(key, v)} />)}<Truth label="Significant mass effect" value={s.evtMassEffect} onChange={v => update(prev => ({ ...prev, evtMassEffect: v }))} /></FieldGrid></Disclosure></>}
      <details id="calc-gcs" className="tool-target" open={['ich', 'sah', 'cvt'].includes(n.diagnosisCategory) || undefined}><summary>GCS</summary><FieldGrid>{Object.entries(GCS_RESPONSES).map(([key, descriptions]) => <Field key={key} id={`input-gcs-${key}`} label={`GCS ${key[0].toUpperCase()}${key.slice(1)}`} value={s.gcs[key] || ''} options={[[ '', 'Not assessed' ], ['UN', 'Not testable'], ...descriptions.map((description, i) => [String(i+1), `${i+1} — ${description}`]).reverse()]} onChange={v => group('gcs', key, v)} />)}</FieldGrid>{['eye', 'verbal', 'motor'].some(key => s.gcs[key] === 'UN' || s.gcs[key] === 'NT') && <Field label="GCS assessment limitation (optional)" value={s.gcs.notTestableReason || ''} placeholder="e.g. intubation, sedation, local injury" onChange={v => group('gcs', 'notTestableReason', v)} />}<Result tone={gcs === null ? 'neutral' : 'value'}>{gcs === null ? 'No total: incomplete / not testable' : `GCS ${gcs}/15`}</Result><Help>Record the observed eye, verbal and best motor responses. Choose not testable when an interfering factor prevents assessment. <a href="https://www.glasgowcomascale.org/download-aid/" target="_blank" rel="noopener noreferrer">Official GCS assessment aid</a></Help></details>
      {n.diagnosisCategory === 'ich' && <><div id="calc-ich-volume" className="tool-target" tabIndex={-1}><h3>ICH volume · simplified ABC/2</h3><FieldGrid>{[['a', 'A: largest diameter (cm)'], ['b', 'B: perpendicular diameter (cm)'], ['thicknessMm', 'Slice thickness (mm)'], ['numSlices', 'Number of hematoma slices']].map(([key, label]) => <NumberField key={key} label={label} value={s.volume[key]} min="0" error={entryIssue(s.volume[key], ENTRY_RANGES[key])} onChange={v => group('volume', key, v)} />)}</FieldGrid><Result tone={volume ? 'value' : 'neutral'}>{volume ? `${volume.volume} mL${volume.unitWarning ? ` · ${ABC2_UNIT_WARNING}` : ''}` : 'Enter A and B in cm, slice thickness in mm, and a positive whole number of involved slices.'}</Result><SourceLimits url="https://pubmed.ncbi.nlm.nih.gov/8711791/" label="Kothari et al. · ABC/2">Simplified unweighted ABC/2: measure A and perpendicular B on the same largest cross-section. C uses the whole count of involved slices with uniform thickness. This differs from area-weighted slice counting; ABC/2 accuracy decreases with large, irregular or lobar hematomas. Confirm measurements and units. <a href="https://pubmed.ncbi.nlm.nih.gov/26243227/" target="_blank" rel="noopener noreferrer">ABC/2 accuracy in ICH (Webb et al., Stroke 2015)</a>.</SourceLimits></div><div id="calc-ich-score" tabIndex={-1} className="tool-target"><h3>ICH severity score</h3><FieldGrid>{groupControl('ich', Truth, 'ivh', "Intraventricular hemorrhage")}{groupControl('ich', Truth, 'infratentorial', "Infratentorial origin")}</FieldGrid><Result tone={ich === null ? (volume?.unitWarning || ichLocationConflict ? 'caution' : 'neutral') : 'value'}>{ich === null ? (volume?.unitWarning ? 'Confirm A and B are in centimeters and slice thickness in millimeters before scoring.' : ichLocationConflict ? `ICH location is ${s.details.ichLocation.toLowerCase()} but Infratentorial origin is ${s.ich.infratentorial ? 'Yes' : 'No'}; reconcile before scoring.` : 'Complete age, GCS, volume and both imaging criteria to score.') : `ICH score ${ich}/6 · severity grade, not an individual prognosis`}</Result>{s.context === 'acute' && <div role="status">{ichNeurosurgeryTriggers.length > 0 && <div className="workspace-result workspace-inline-action" data-tone="caution"><div><strong>Neurosurgery</strong>: consultation within 60 min of ED arrival, a Code ICH time goal (AHA/ASA 2026; protocol COR 2a, C-EO)<ul className="workspace-trigger-list">{ichNeurosurgeryTriggers.map(([label, text]) => <li key={label}><strong>{label}:</strong> {text}</li>)}</ul></div><a href="#/protocols/ich/qr-ich-surgery">Surgical triggers</a></div>}</div>}<SourceLimits claim="prognostic-score-limits" /></div>
        <Settled><div role="status">{thicknessCaution && <Result tone="caution" role={null}>{`ABC/2 ${volume.volume} mL: ${thicknessCaution.text} The ICH score volume point is unconfirmed until the units are checked.`}</Result>}</div></Settled></>}
      <Disclosure title="Examination, imaging & lab details for documentation"><FieldGrid>{noteFields(EXAM_FIELDS)}{!inrInline && noteControl(NumberField, 'inr', "INR", { min: "0" })}{!pttInline && noteControl(NumberField, 'ptt', "aPTT (seconds)", { min: "1" })}</FieldGrid></Disclosure>
      <EncounterDetails section="exam" state={s} update={update} />
      <TextField label={TEXT_LABELS.assessment} value={s.assessment} onChange={v => update(prev => ({ ...prev, assessment: v }))} />
      <EncounterCalculators state={s} />
    </Section>
    <Section step="3" id="safety" title="Safety assessment & decision review">
      <FieldGrid>{noteControl(Field, 'lastDOACType', "Anticoagulant exposure", { id: "input-anticoagulant", options: [[ '', 'Not assessed' ], ['none', 'None explicitly documented'], ['apixaban', 'Apixaban'], ['rivaroxaban', 'Rivaroxaban'], ['dabigatran', 'Dabigatran'], ['edoxaban', 'Edoxaban'], ['warfarin', 'Warfarin'], ['heparin', 'Heparin (UFH)'], ['lmwh', 'LMWH'], ['other', 'Other']] })}{n.lastDOACType && n.lastDOACType !== 'none' && noteControl(Field, 'lastDOACDose', "Last anticoagulant dose (local)", { type: "datetime-local" })}{n.lastDOACType === 'lmwh' && noteControl(Field, 'anticoagulantDoseIntent', "LMWH dose intent", { options: [[ '', 'Unknown' ], ['therapeutic', 'Therapeutic'], ['prophylactic', 'Prophylactic']] })}{n.lastDOACType === 'heparin' && noteControl(Field, 'anticoagulantDoseIntent', "UFH dose intent", { options: [[ '', 'Unknown' ], ['therapeutic', 'Treatment dose'], ['prophylactic', 'Prophylactic SC']] })}{inrInline && noteControl(NumberField, 'inr', "INR", { min: "0" })}{pttInline && noteControl(NumberField, 'ptt', "aPTT (seconds)", { min: "1" })}</FieldGrid>
      {ichReversal && <p role="status" className="workspace-result workspace-inline-action" data-tone={reversalTone}><span>{reversalNotice}</span><a href="#/protocols/ich/qr-reversal">Reversal table</a></p>}
      {acuteIschemic ? <>
        <Result tone={{ none: 'ok', block: 'critical', review: 'caution' }[exposure.status] || 'neutral'}>{exposure.reason}</Result>
      </> : <Help>{n.diagnosisCategory ? `${DIAGNOSES[n.diagnosisCategory]} · document the context-specific specialist assessment and plan.` : 'Select a working diagnosis. Unknown is not a negative finding.'} {s.context === 'follow-up' ? 'Acute reperfusion screens and administration timing are inactive in follow-up context.' : 'Use the retained protocols where applicable.'}</Help>}
      <div id="calc-crcl" className="tool-target" tabIndex={-1}><Disclosure title="Creatinine clearance · shared age and weight"><FieldGrid>{noteControl(NumberField, 'creatinine', "Creatinine (mg/dL)", { min: "0.1" })}{noteControl(NumberField, 'heightCm', "Height (cm, optional weight-convention review)", { min: "0" })}</FieldGrid><Result tone={renal ? (renal.unitWarning ? 'caution' : 'value') : 'neutral'}>{renal ? renal.unitWarning || `Cockcroft–Gault ${renal.value} mL/min${renalRoundingNote(renal.value, renal.rawValue)}${renal.adjBwValue !== null && !renal.heightWarning ? ` · adjusted weight ${renal.adjBwValue} mL/min${renalRoundingNote(renal.adjBwValue, renal.rawAdjBwValue)} (DOAC doses use actual weight)` : ''}` : (String(n.heightCm ?? '').trim() !== '' && numericInput(n.heightCm, { min: Number.MIN_VALUE, max: 300 }) === null ? 'No result: correct or clear the optional height (positive centimeters).' : 'No result: valid adult age, kg weight, sex coefficient and mg/dL creatinine required.')}</Result>{renal && !renal.unitWarning && renal.heightWarning && <Result tone="caution">{renal.heightWarning} No adjusted-weight estimate is shown.</Result>}{renal && !renal.unitWarning && <details className="source-limits"><summary>Calculation details</summary><p>Unrounded calculation with actual weight: {renal.rawValue} mL/min.</p>{renal.rawAdjBwValue !== null && !renal.heightWarning && <p>Unrounded calculation with adjusted weight: {renal.rawAdjBwValue} mL/min.</p>}<p>{renal.scopeNote}</p></details>}<SourceLimits url="https://pubmed.ncbi.nlm.nih.gov/1244564/" label="Cockcroft & Gault">Adult estimate; stable creatinine and an appropriate weight convention required. Not a dialysis indication or a stand-alone drug-selection rule.</SourceLimits></Disclosure></div>
      {acuteIschemic && <>
        <div className="safety-status"><Result tone={safetyTone}>{`${concerns.length ? '' : 'Safety review: '}${safetyStatus}`}</Result>
          {pendingEntries.length > 0 && <button type="button" className="workspace-secondary-action safety-prefill__button" onClick={() => { note('tnkContraindicationChecklist', { ...n.tnkContraindicationChecklist, ...Object.fromEntries(pendingEntries.map(([id, answer]) => [id, answer.value])) }); openReview(); }}>Fill {pendingEntries.length} from entered values</button>}</div>
        {pendingEntries.length > 0 && <ul className="workspace-help workspace-trigger-list">{pendingEntries.map(([id, answer]) => <li key={id}>{SAFETY_ITEMS.find(item => item.id === id)?.label}: <b>{answer.value ? 'Yes' : 'No'}</b> ({answer.source})</li>)}</ul>}
        {benefitFactors.length > 0 && <Result tone="neutral">{`Recorded (IVT benefit generally outweighs risk): ${benefitFactors.map(item => item.label).join('; ')}`}</Result>}
        <Settled><div role="status">{conflicts.length > 0 && <Result tone="critical" role={null}>Entered values contradict a "No" answer: {conflicts.map(item => `${item.label} (${signals[item.id].reason})`).join('; ')}. Re-review these items.</Result>}</div></Settled>
        <div role="status">{postpartumCue(n, s.details) && <Result tone="caution" role={null}>{postpartumCue(n, s.details)}</Result>}</div>
        <Disclosure id="safety-checklist" className="code-keep" title="Review contraindications & concerns"><Help>Absolute, relative and correctable factors. Marking reviewed never clears a concern.</Help>{SAFETY_TIERS.map(([tier, items]) => <fieldset key={tier} className="safety-group" data-tier={tier}><legend>{SAFETY_TIER_LABELS[tier]}</legend><FieldGrid>{items.map(item => { const signal = n.tnkContraindicationChecklist[item.id] !== true && signals[item.id]; return <div key={item.id}><Truth label={item.label} value={n.tnkContraindicationChecklist[item.id]} onChange={v => note('tnkContraindicationChecklist', { ...n.tnkContraindicationChecklist, [item.id]: v })} aria-describedby={signal ? `safety-signal-${item.id}` : undefined} /><div>{item.note && <Help>{item.note}</Help>}{typeof n.tnkContraindicationChecklist[item.id] === 'boolean' && entryAnswers[item.id] && <p className="workspace-help" data-tone={entryAnswers[item.id].value === n.tnkContraindicationChecklist[item.id] ? undefined : 'caution'} data-entry-source={item.id}>{entryAnswers[item.id].value === n.tnkContraindicationChecklist[item.id] ? `Matches entered value: ${entryAnswers[item.id].source}.` : `Entered value suggests ${entryAnswers[item.id].value ? 'Yes' : 'No'}: ${entryAnswers[item.id].source}.`}</p>}{signal && <p id={`safety-signal-${item.id}`} className="workspace-help" data-tone={signal.conflict ? 'caution' : undefined}>{signal.conflict ? `Entered ${signal.reason} suggests Yes.` : `${signal.reason[0].toUpperCase()}${signal.reason.slice(1)}: ${item.id === 'severeUncontrolledHTN' ? 'answer after the treatment response' : 'answer individually'}.`}</p>}</div></div>; })}</FieldGrid></fieldset>)}
          <button type="button" className="workspace-secondary-action" aria-disabled={!bulkAvailable || undefined} aria-describedby={bulkSkipped.length ? 'safety-bulk-skipped' : undefined} onClick={() => { if (!bulkAvailable) return; if (window.confirm(`Mark every unanswered item as "No"?${bulkSkipped.length ? ` ${bulkSkipped.length} item${bulkSkipped.length === 1 ? '' : 's'} with related entered values will stay unanswered.` : ''} Only do this after reviewing each item.`)) note('tnkContraindicationChecklist', { ...n.tnkContraindicationChecklist, ...bulkNoPatch(n.tnkContraindicationChecklist, signals) }); }}>Mark unanswered as No</button>{bulkSkipped.length > 0 && <p id="safety-bulk-skipped" className="workspace-result" data-tone="caution" role="status">Answer individually (entered values relate to them): {bulkSkipped.map(item => item.label).join('; ')}.</p>}</Disclosure>
        <label className="workspace-check"><input type="checkbox" checked={n.ivtContraindicationsReviewed} onChange={e => note('ivtContraindicationsReviewed', e.target.checked)} /> Safety review completed by clinician</label>
        {/* A changed examination before treatment clears the attestation (workspace-state.js): say so here, where the
            checkbox is, so the clinician reads it as a review to repeat and not as a checklist item left unanswered. */}
        <div role="status">{s.safetyReviewStale && <Result tone="caution" role={null}>The examination changed; confirm the safety review again for the current NIHSS.</Result>}</div>
        <h3>Guideline screens</h3><Settled><ul className="status-rows"><StatusRow label="IVT" tone={screenTone(screen.tnk)} role="status">{screen.tnk.reason}</StatusRow><StatusRow label="EVT" tone={screenTone(screen.evt)} role="status">{screen.evt.reason}</StatusRow></ul></Settled><SourceLimits url="https://doi.org/10.1161/STR.0000000000000513" label="AHA/ASA AIS 2026">Partial adult screens, not a complete eligibility determination. Unknown onset, pediatric cases, baseline disability, large core and posterior circulation need their own expert assessment.</SourceLimits>
        {!administration && (n.lkwUnknown || wake.wakeUpApplicable && n.wakeUpStrokeWorkflow.mriAvailable !== undefined) && <Result tone={n.wakeUpStrokeWorkflow.mriAvailable === true && wakeUpGap ? 'caution' : 'neutral'}>Imaging-selected IVT: {n.wakeUpStrokeWorkflow.mriAvailable === true && wakeUpGap ? wakeUpGap : n.wakeUpStrokeWorkflow.mriAvailable === true && wake.autoWakeUp || n.wakeUpStrokeWorkflow.mriAvailable === false && wake.autoExtend ? 'Partial source screen met; confirm complete pathway, drug and EVT plan.' : 'Incomplete or outside modeled MRI/perfusion screen.'}</Result>}
        <details id="calc-dawn" className="tool-target"><summary>DAWN / DEFUSE-3 & large-core trial criteria</summary><Help>Trial-population screens. Not meeting them does not exclude EVT under newer evidence.</Help>{n.vesselOcclusion.length === 1 && n.vesselOcclusion[0] === 'None' && <Result tone="caution">Vessel imaging shows no occlusion; these screens need an ICA or proximal MCA occlusion.</Result>}<div id="calc-defuse3">{[['DAWN', evaluateDAWN({ age: n.age, nihss: exam.total, coreMl: n.coreVolume, timeFromLKWh: timing.hours })], ['DEFUSE-3', evaluateDEFUSE3({ age: n.age, nihss: exam.total, coreMl: n.coreVolume, hypoperfusedMl: n.penumbraVolume, timeFromLKWh: timing.hours, aspects: s.aspects, perfusionModality: n.wakeUpStrokeWorkflow.mriAvailable === true ? 'mri' : undefined })]].map(([label, result]) => <Result key={label} tone={result?.reason ? undefined : label === 'DEFUSE-3' && perfusionOrderIssue ? 'caution' : 'neutral'}>{label}: {result?.reason || (label === 'DEFUSE-3' && perfusionOrderIssue ? 'Total hypoperfused volume (Tmax >6 s) is below the core; it includes the core, so check whether the mismatch volume was entered instead.' : label === 'DEFUSE-3' && n.wakeUpStrokeWorkflow.mriAvailable !== true && String(s.aspects ?? '').trim() !== '' && numericInput(s.aspects, { min: 0, max: 10, integer: true }) === null ? 'Reviewed ASPECTS must be a whole number from 0 to 10, or blank, before this screen is applied.' : 'Required inputs incomplete.')}</Result>)}</div><Result tone={largeCore.status === 'incomplete' ? 'neutral' : undefined}>Large core: {largeCore.rationale} Mass effect: {typeof s.evtMassEffect === 'boolean' ? s.evtMassEffect ? 'present; specialist review' : 'absent (recorded)' : 'not reviewed'}.</Result><SourceLimits url="https://doi.org/10.1056/NEJMoa1706442" label="DAWN primary publication">Original population and full criteria required; the modeled age/severity/core subset does not determine current EVT eligibility.</SourceLimits><SourceLimits url="https://doi.org/10.1056/NEJMoa1713973" label="DEFUSE-3 primary publication">Hypoperfused volume includes core; trial screening is distinct from a current treatment decision.</SourceLimits></details>
        <FieldGrid>{['ivt', 'evt'].map(type => <Field key={type} id={`input-${type}-decision`} label={`${type.toUpperCase()} clinician decision`} value={s.decisions[type]} options={[[ '', 'Not documented' ], ['Recommended', 'Recommended'], ['Not recommended', 'Not recommended'], ['Specialist review', 'Specialist review / unresolved']]} onChange={v => group('decisions', type, v)} />)}</FieldGrid>
        <div id="calc-tnk" className="tool-target" tabIndex={-1}><h3>Dose calculation</h3><FieldGrid><Field label="Selected IV thrombolytic" value={s.drug} options={[[ '', 'Not selected' ], ['TNK', 'Tenecteplase (TNK)'], ['Alteplase', 'Alteplase']]} onChange={v => update({ ...s, drug: v })} />{s.drug === 'TNK' && <Field label="TNK dosing" value={s.doseAuthority} options={[[ 'guideline', '0.25 mg/kg, max 25 mg (guideline)' ], ['fda-label', 'US label weight bands']]} onChange={v => update({ ...s, doseAuthority: v })} />}</FieldGrid><div id="calc-alteplase"><Result tone={dose ? 'value' : weightIssue && s.drug ? 'caution' : 'neutral'}>{!dose ? weightIssue && s.drug ? `No dose calculated: the weight entered (${weightDisplay} ${weightUnit}) is out of range.` : dosePending : s.drug === 'TNK' ? `TNK ${dose.calculatedDose} mg · ${dose.volume} at labeled 5 mg/mL · ${dose.authorityLabel}` : `Alteplase ${dose.totalDose} mg total · ${dose.bolus} mg bolus over 1 min · ${dose.infusion} mg remaining over 60 min`}</Result></div>{dose && <Help>{dose.roundingNote}</Help>}<SourceLimits claim={s.drug === 'Alteplase' ? 'alteplase-stroke-dose' : 'tnk-stroke-dose'} />{s.drug === 'TNK' && <SourceLimits title="Source / limits · US label" url="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e647640d-c395-4b4b-a0be-1162f9c21d84" label="US TNKase AIS label">The weight-band dose and labeled time window differ from guideline arithmetic and scope. A dose result does not establish eligibility or administration.</SourceLimits>}</div>
        <Settled><div role="status">{s.drug && !dose && <Help><a href="#input-weight" onClick={jumpTo('input-weight')}>{weightIssue ? 'Correct' : 'Enter'} the weight</a> to see the dose.</Help>}</div>
        <div role="status">{doseCautions.map(text => <Result key={text} tone="caution" role={null}>{`Dose calculation: ${text}`}</Result>)}</div></Settled>
      </>}
      {dapt && <details id="calc-dapt" className="tool-target"><summary>Acute DAPT screen</summary><Field label="Current anticoagulation / indication review" value={s.dapt.anticoagulationReview || ''} options={[['', 'Not reviewed'], ['none', 'No ongoing anticoagulant use and no indication'], ['stopped', 'Prior exposure stopped; no ongoing indication'], ['ongoing', 'Anticoagulation ongoing or indicated'], ['prophylaxis', 'Prophylaxis only; source review needed']]} onChange={v => group('dapt', 'anticoagulationReview', v)} /><Result tone={anticoagulationReview.excluded === true ? 'ok' : anticoagulationReview.excluded === false ? 'caution' : 'neutral'}>{anticoagulationReview.reason}{anticoagulationReview.afTiming && <> <a href="#/evidence/af-timing">Anticoagulation timing</a></>}</Result>{groupControl('dapt', Truth, 'reperfusionExcluded', "No reperfusion treatment after review")}{reperfusionReview.recordedTreatment && (s.dapt.reperfusionExcluded === true ? <Result tone="critical">Recorded reperfusion administration or procedure timing conflicts with this exclusion. Reconcile the existing treatment entries before interpreting this screen.</Result> : <Result tone="neutral">IVT or EVT is recorded: this DAPT screen models patients without reperfusion treatment.</Result>)}{daptConcern && <Result tone="critical">Bleeding concerns remain: {daptConcerns.join('; ')}. An acknowledgement does not clear them.</Result>}<FieldGrid>{n.diagnosisCategory === 'tia' && <NumberField id="input-abcd2" label="Reviewed ABCD² (0–7)" value={s.dapt.abcd2 ?? ''} min="0" max="7" step="1" range={ENTRY_RANGES.abcd2} error={entryIssue(s.dapt.abcd2, ENTRY_RANGES.abcd2)} onChange={v => update(prev => setEncounterReviewedScore(prev, 'abcd2', v))} />}{[['noncardioembolicConfirmed', 'Noncardioembolic mechanism confirmed'], ['antiplateletContraindicationsReviewed', 'Antiplatelet contraindications reviewed'], ['atherosclerotic', 'Presumed atherosclerotic mechanism'], ['lvdSymptomatic', 'Symptomatic stenosis ≥50%'], ['cyp2c19LOF', 'Known CYP2C19 loss-of-function carrier']].map(([key, label]) => <Truth key={key} label={label} value={s.dapt[key]} onChange={v => group('dapt', key, v)} />)}<Field label="Hemorrhagic risk assessment" value={s.dapt.ichRisk || ''} options={[[ '', 'Not reviewed' ], ['high', 'High / individualized review'], ['reviewed', 'Reviewed; no high-risk finding recorded']]} onChange={v => group('dapt', 'ichRisk', v)} /></FieldGrid>{(() => { const reviewed = daptReviewComplete(s.dapt); const selected = DAPT_REGIMEN_LABELS[dapt.regimen] && dapt.regimen !== 'individualized-review'; return <Result tone={!reviewed ? 'neutral' : selected ? 'value' : 'caution'}>{reviewed ? `${DAPT_REGIMEN_LABELS[dapt.regimen] || 'No regimen selected'}: ${dapt.rationale}${dapt.duration ? ` Duration: ${dapt.duration}.` : ''}${dapt.dosing ? ` Trial dosing: ${dapt.dosing}.` : ''}${dapt.duration ? ` ${dapt.class}.` : ''}` : 'Complete the explicit mechanism, risk and genotype review; unknown is not negative.'}</Result>; })()}<div role="status">{s.dapt.reperfusionExcluded === true && !reperfusionReview.excluded && !reperfusionReview.recordedTreatment && <Help>A regimen shows only when the <a href="#input-ivt-decision" onClick={jumpTo('input-ivt-decision')}>IVT and EVT clinician decisions</a> are recorded as Not recommended.</Help>}</div>{/* TIA review ">50%" Yes contradicts "≥50%" No; TIA No with DAPT Yes is consistent at exactly 50%. */}{n.diagnosisCategory === 'tia' && s.details?.tiaSevereCarotid === 'yes' && s.dapt.lvdSymptomatic === false && <Result tone="caution">The TIA review and this screen disagree about symptomatic stenosis; reconcile both entries.</Result>}{s.dapt.lvdSymptomatic === true && <Help>Symptomatic stenosis ≥50%: when carotid revascularization is indicated for TIA or nondisabling stroke, it is reasonable to perform it within 2 weeks (AHA/ASA 2021, COR 2a); POINT excluded endarterectomy candidates. <a href="#/evidence/carotid">Carotid timing</a></Help>}<SourceLimits url="https://doi.org/10.1161/STR.0000000000000375" label="AHA/ASA secondary prevention 2021">Modeled CHANCE/POINT/THALES/CHANCE-2/INSPIRES populations have different windows, exclusions and regimens; confirm the complete applicable source. {dapt.source}</SourceLimits></details>}
      <EncounterDetails section="safety" state={s} update={update} notices={{ 'diagnosis-details': <>{ichDetailTriggerNotice}{reversalIssue(s) && <Result tone="caution">{`ICH reversal administration time recorded; ${reversalIssue(s)}.`}</Result>}</> }} /><TiaReadiness state={s} />
      <TextField label={TEXT_LABELS.rationale} value={s.rationale} onChange={v => update(prev => ({ ...prev, rationale: v }))} />
      {view !== 'code' && <Settled><ul className="status-rows"><AcuteTrialPrompt state={s} now={now} /></ul></Settled>}
      {['ischemic', 'tia', 'ich'].includes(n.diagnosisCategory) && <p className="workspace-help workspace-inline-action"><span>The screener offers these Encounter facts to apply; nothing is imported until you choose.</span><a href="#/trials/screener">Screen this Encounter for trials</a></p>}
    </Section>
    <Section step="4" id="handoff" title="Documented actions, monitoring & handoff">
      {treated && <>{treatmentContext(s) && (n.diagnosisCategory === 'ischemic' ? <Result tone="neutral">Recorded reperfusion treatment: from the index stroke (follow-up encounter). It stays in every note and the case bar; confirm it against the acute record.</Result> : <Result tone="caution">{`Recorded reperfusion treatment: ${treatmentContext(s)}. It stays in every note and the case bar; reconcile.`}</Result>)}{actionRecord(false)}<label className="workspace-check"><input type="checkbox" checked={s.actions.administered} onChange={e => group('actions', 'administered', e.target.checked)} /> IV thrombolytic administration explicitly recorded</label><FieldGrid>{ACTION_TIMESTAMPS.slice(0, s.actions.administered ? 1 : undefined).map(timestampField)}{s.actions.administered && <><Field id="ivt-agent-given" label="IV thrombolytic given" value={s.drug || ''} options={[[ '', 'Not selected (required for the note)' ], ['TNK', 'Tenecteplase (TNK)'], ['Alteplase', 'Alteplase']]} onChange={v => update(prev => ({ ...prev, drug: v, actions: { ...prev.actions, agentConfirmed: v } }))} />{s.drug && s.actions.agentConfirmed !== s.drug && <p className="workspace-result workspace-inline-action" data-tone="caution" role="status"><span>Pre-filled from the dose-calculation selection: confirm the agent actually given.</span><button type="button" className="workspace-secondary-action" onClick={() => update(prev => ({ ...prev, actions: { ...prev.actions, agentConfirmed: prev.drug } }))}>{`Confirm ${s.drug === 'TNK' ? 'tenecteplase' : 'alteplase'} given`}</button></p>}<NumberField label="Administered IV thrombolytic dose (mg)" value={s.actions.administeredDose || ''} min="0" max="100" inputMode="decimal" range={ENTRY_RANGES.administeredDose} error={entryIssue(s.actions.administeredDose, ENTRY_RANGES.administeredDose)} onChange={v => group('actions', 'administeredDose', v)} /><Field id="ivt-pre-bp" label="Last pre-IVT BP" placeholder="e.g. 178/96" value={s.details?.preIvtBP || ''} onChange={v => detail('preIvtBP', v)} /><Field id="ivt-pre-bp-time" label="Pre-IVT BP time" placeholder="e.g. 11:05" value={s.details?.preIvtBPTime || ''} onChange={v => detail('preIvtBPTime', v)} /></>}</FieldGrid>{s.actions.administered && <FieldGrid>{ACTION_TIMESTAMPS.slice(1).map(timestampField)}</FieldGrid>}{timestampIssues.length > 0 && <Result tone="caution">{`Check ${timestampIssues.join(', ')}: future, invalid or an unresolved repeated hour; flagged in the note until corrected.`}</Result>}{caseFlags.doseAboveMax > 0 && <Result tone="caution">{`Administered dose above the ${caseFlags.doseAboveMax} mg maximum; review.`}</Result>}{(gaps.review || gaps.evt) && <Result tone="caution">{`Reconcile: ${[gaps.review && `post-treatment review recorded with no ${gaps.review}`, gaps.evt && `${gaps.evt} recorded without an EVT puncture time`].filter(Boolean).join('; ')}.`}</Result>}{evtReperfusionIssue(s, now) &&<Result tone="critical">{evtReperfusionIssue(s, now)}</Result>}{administration && ivtOpenItems.length > 0 && <Result tone="caution">Administration recorded with open items: {ivtOpenItems.join('; ')}. Reconcile and document.</Result>}<Result tone={schedule ? 'value' : 'neutral'}>{schedule ? nextCheck ? `Recorded ${s.drug} administration · next scheduled check ${nextCheck.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} (${nextCheck.label})` : '24-hour schedule completed by elapsed time; checks themselves are not attested.' : 'Monitoring timer inactive: explicit administration, drug and a valid past timestamp required.'}</Result>{postLyticNotice(false)}{administration && !lyticBleed && (s.context === 'acute' || nextCheck) && <p className="workspace-result workspace-inline-action" data-tone="neutral"><span>{`Neuro decline, headache, vomiting or acute hypertension after IVT: stop any infusion and get an emergent CT.${lyticAngioedema ? '' : ' Tongue or lip swelling: airway first.'}`}</span><span className="workspace-inline-links"><a href="#/protocols/ischemic/qr-sich">Post-lytic bleed</a><a href="#/protocols/ischemic/qr-angioedema">Angioedema</a></span></p>}<Help>Neuro checks q15 min × 2 h → q30 min × 6 h → q1 h × 16 h. A schedule aid, not an alarm.</Help></>}
      {treated && <Disclosure title="EVT discussion & consent record">{actionRecord(true)}</Disclosure>}
      <details className="documentation-prompts"><summary>Documentation prompts</summary><Help>Insert a prompt into its editable field, then replace the blanks with the documented details.</Help><div className="documentation-prompt-actions">{DOCUMENTATION_PROMPTS.filter(prompt => acuteIschemic || prompt.target !== 'discussionDetails').map(prompt => <button key={prompt.id} type="button" className="workspace-secondary-action" onClick={() => { group('actions', prompt.target, appendDocumentationPrompt(s.actions[prompt.target], prompt.text)); focusEncounterTarget(`action-${prompt.target}`); }}>{prompt.label}</button>)}</div></details>
      <div className="field-grid field-grid--notes">{groupControl('actions', TextField, 'discussionDetails', TEXT_LABELS.discussionDetails, { id: "action-discussionDetails" })}
        {groupControl('actions', TextField, 'monitoring', TEXT_LABELS.monitoring, { id: "action-monitoring" })}{groupControl('actions', Field, 'disposition', "Disposition", { id: "input-disposition", options: [[ '', 'Not documented' ], ['Transfer', 'Transfer'], ['Admission', 'Admission'], ['Discharge', 'Discharge'], ['Follow-up', 'Follow-up'], ['Pending', 'Pending']] })}{groupControl('actions', TextField, 'handoff', TEXT_LABELS.handoff, { id: "action-handoff" })}</div>
      <nav className="reference-links" aria-label="Related clinical evidence"><a href={`#/evidence/${({ischemic: s.context === 'acute' ? 'acute-reperfusion' : 'secondary-prevention', tia: 'tia-evaluation', ich: 'ich-management', sah: 'sah', cvt: 'cvt'})[n.diagnosisCategory] || 'stroke-workup'}`}>Related clinical guidance</a><a href="#/evidence/stroke-workup">Etiology & workup</a>{['ischemic', 'tia'].includes(n.diagnosisCategory) && <a href="#/evidence/af-timing">Anticoagulation timing</a>}{s.context === 'follow-up' && <a href="#/evidence/recovery">Recovery & participation</a>}</nav>
      <EncounterDetails section="handoff" state={s} update={update} notices={{ 'post-reperfusion': postLyticNotice(true) }} />
      <FieldGrid>{treated && <Field label="Recorded mTICI grade" value={n.ticiScore || ''} options={[[ '', 'Not recorded' ], ...['0', '1', '2a', '2b', '2c', '3'].map(value => [value, `${value}: ${MTICI_DESCRIPTORS[value]}`])]} onChange={value => note('ticiScore', value)} />}
      <Field label="Documentation format" value={s.documentFormat || 'consultation'} options={DOCUMENT_FORMATS} onChange={value => update(prev => ({ ...prev, documentFormat: value }))} /></FieldGrid>{s.documentFormat === 'follow-up' && s.context === 'acute' && <Help>Follow-up note uses acute-consultation wording while Context is Acute consultation; set Context to Follow-up / review for follow-up wording.</Help>}
      <h3>{documentLabel}</h3>
      {warning.length > 0 && <div role="alert" className="workspace-result" data-tone="critical"><p>Copy blocked: {warning.join('; ')}. {warningSources.length > 0 && `Flagged: ${warningSources.map(source => `"${source.field}"${source.hidden ? ' (hidden: retained from an earlier diagnosis or plan)' : ''}`).join('; ')}. `}Review the flagged entries.</p>{hiddenWarningKeys.length > 0 && <button type="button" className="workspace-secondary-action" onClick={() => { if (window.confirm(`Clear ${hiddenWarningKeys.length} hidden flagged entr${hiddenWarningKeys.length === 1 ? 'y' : 'ies'}? They are not shown for the current diagnosis or plan.`)) update(prev => ({ ...prev, details: Object.fromEntries(Object.entries(prev.details || {}).filter(([key]) => !hiddenWarningKeys.includes(key))) })); }}>Clear hidden flagged entries</button>}</div>}
      {unfilledPrompts > 0 && <Result tone="caution">{`${unfilledPrompts} documentation prompt blank${unfilledPrompts === 1 ? '' : 's'} remain${unfilledPrompts === 1 ? 's' : ''} unfilled; ${unfilledPrompts === 1 ? 'it' : 'they'} will print as "blank; not documented".`}</Result>}
      <div className="handoff-actions"><button type="button" className="workspace-primary" disabled={warning.length > 0} onClick={onGenerateAndCopy}>{`Copy ${documentLabel}`}</button><button type="button" className="workspace-secondary-action" disabled={warning.length > 0} onClick={() => onGenerate(buildSummary(s, Date.now()))}>{`Generate ${documentLabel}`}</button><span className="handoff-status" aria-hidden="true">{copyStatus}</span></div>
      <div role="status">{s.draft?.stale && <p className="workspace-help">Inputs changed since the preview. Copy regenerates the note automatically.</p>}</div>
      {s.draft && !s.draft.stale && <div className="generated-summary"><textarea data-generated-note aria-label={`Generated ${documentLabel}`} readOnly value={s.draft.text} rows={12} /><button type="button" className="workspace-secondary-action" onClick={() => onCopy(s.draft.text)}>Copy this preview</button></div>}
    </Section>
    {/* The note on paper, on its own pages. Printing the Encounter with a note generated used to give the whole form
        first — select boxes, Yes/No pairs, empty fields and the NIHSS item list — and the note's text on the last
        page of eighteen, so a clinician who wanted the note in the chart printed seventeen pages to throw away. With
        this sheet on the page shell.css prints it and hides the form. It carries the same identifying line as the case
        bar, which does not print, so the sheet says which case the note belongs to; and the note's own text, as a
        block rather than the text area beside it, so page breaks fall between its lines. A stale note is not rendered
        here at all (as above), so the paper never carries a note that no longer matches the entries. */}
    {s.draft && !s.draft.stale && <section className="encounter-print-sheet" aria-hidden="true"><h2>{documentLabel}</h2>
      <p>{[caseFlags.dx, caseFlags.demographics, timing.clock && !timing.invalid && `${timing.label}: ${formatElapsed(timing.clock.elapsedMinutes)} elapsed${caseFlags.window?.text ? ` · ${caseFlags.window.text}` : ''}`].filter(Boolean).join(' · ')}</p>
      <pre>{s.draft.text}</pre></section>}
  </div></Typing.Provider>;
}
