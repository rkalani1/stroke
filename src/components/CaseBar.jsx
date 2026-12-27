import React, { useLayoutEffect, useRef } from 'react';
import { activeNote, encounterTiming, encounterNihss, encounterVolume, validTimestamp } from '../workspace-state.js';
import { timestampCandidates } from '../clinical/timestamp.js';
import { numericInput, reviewedGcs, evaluateWakeUpScreen, wakeUpPopulationGap, wakeUpPremorbidGap, sleepMidpointIssue, ACE_INHIBITOR } from '../encounter-clinical-review.js';
import { ivtHold } from '../ivt-hold.js';
import { encounterHoldCue } from '../encounter-overview.js';
import { calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed } from '../calculators.js';
import { computeNeurocheckSchedule } from '../calculators-extended.js';
import { useCurrentTime } from '../use-current-time.js';
import { revealProtocolTarget } from '../protocol-navigation.js';
import { formatElapsed } from '../clinical/encounter-time.js';
import { timelineIntervals } from '../encounter-timeline.js';
import { reviewAdministeredDose } from '../clinical/administered-dose.js';
import { reviewBpCues } from '../clinical/bp-cues.js';

const SHORT_DX = { ischemic: 'Ischemic', ich: 'ICH', sah: 'SAH', tia: 'TIA', cvt: 'CVT', mimic: 'Mimic', other: 'Other' };
export const ANTICOAGULANT_LABELS = { apixaban: 'Apixaban', rivaroxaban: 'Rivaroxaban', dabigatran: 'Dabigatran', edoxaban: 'Edoxaban', warfarin: 'Warfarin', heparin: 'Heparin', lmwh: 'LMWH', other: 'Anticoagulant' };
const pad = value => String(value).padStart(2, '0');
const clockTime = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// A time on another day carries its date: "Dec 25, 5:00 AM". The one convention for a recorded instant shown as a clock
// time anywhere in the shell (src/app.jsx uses it for the restored-encounter banner, whose 12 h window spans midnight).
// The offset travels with a clock face the way the note's own printed times carry it (formatRecordedInstant): in the
// hour a clock repeats, two instants an hour apart read identically without it, and the faces beside them then imply
// an elapsed time an hour shorter than the truth. Only where it is needed, so an ordinary day reads as a bare time.
const pad2 = value => String(value).padStart(2, '0');
const offsetSuffix = (at, nowMs) => {
  const date = new Date(at), local = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  const shifted = Number.isFinite(nowMs) && new Date(nowMs).getTimezoneOffset() !== date.getTimezoneOffset();
  if (!shifted && timestampCandidates(local).length < 2) return '';
  const offset = -date.getTimezoneOffset(), absolute = Math.abs(offset);
  return ` (UTC${offset < 0 ? '\u2212' : '+'}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)})`;
};
export const dayClock = (at, nowMs) => `${new Date(at).toDateString() === new Date(nowMs).toDateString() ? '' : `${new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' })}, `}${clockTime(at)}${offsetSuffix(at, nowMs)}`;
// Phone pill: checks are at most an hour apart, so h:mm without AM/PM is unambiguous there.
const shortClock = at => { const d = new Date(at); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const hoursMinutes = ms => { const minutes = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`; };
const entered = value => value !== null && value !== undefined && String(value).trim() !== '';
const listed = items => items.length > 2 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items.join(' and ');

// Why a recorded IV thrombolytic administration cannot be read as given, in the order the bar names it: the agent first
// (no dose and no 24 h schedule without it), then the time, then the checkbox. The reasons the note gives for the same
// record (ivtMissing in workspace-state.js), and for the time the sentence the Encounter gives for the same field
// ("future, invalid or an unresolved repeated hour"). `detail` is the short phrase the bar cell shows, `without` and
// `fix` the long ones its title reads. Nothing recorded at all, and a complete record, are not gaps: both are empty.
function administrationGaps(state, nowMs) {
  const a = state.actions || {}, time = a.administrationTime, typed = entered(time);
  if (!a.administered && !typed) return [];
  if (a.administered && state.drug && validTimestamp(time, nowMs)) return [];
  return [
    !state.drug && { detail: 'agent not selected', without: 'without the agent', fix: 'select the agent given' },
    !typed && { detail: 'time not entered', without: 'without an administration time', fix: 'enter the administration date and time' },
    typed && !validTimestamp(time, nowMs) && { detail: 'check the time entered', without: 'with an administration time that is in the future, invalid or an unresolved repeated hour', fix: 'correct the administration date and time' },
    !a.administered && { detail: 'administration not ticked', without: 'without the administration checkbox ticked', fix: 'tick "IV thrombolytic administration explicitly recorded" if the drug was given' }
  ].filter(Boolean);
}

// Read-only projection of the current Encounter for the sticky case bar.
// It never decides eligibility: window references are elapsed-time arithmetic.
export function caseSummary(state, nowMs) {
  const n = state.note, timing = encounterTiming(n, nowMs), exam = encounterNihss(state);
  const acuteIschemic = state.context === 'acute' && n.diagnosisCategory === 'ischemic';
  const age = numericInput(n.age, { min: 0, max: 120 });
  const weight = numericInput(n.weight, { min: Number.MIN_VALUE, max: 350 });
  const [sbp, dbp = null] = String(n.presentingBP || '').split('/').map(value => numericInput(value, { min: 1, max: 400 }));
  const glucose = numericInput(n.glucose, { min: 1 });
  // Once IV thrombolysis is recorded, the next neuro/BP check replaces the lytic countdown, whatever the later
  // working diagnosis or context (a thrombolysed mimic, a post-lytic ICH).
  const administered = state.actions?.administered && state.drug && validTimestamp(state.actions.administrationTime, nowMs);
  const schedule = administered ? computeNeurocheckSchedule(state.actions.administrationTime) : null;
  const unconfirmed = state.actions?.agentConfirmed !== state.drug;
  // An administration entered without the agent, without a usable time, or without the checkbox is not a record the app
  // can read as given: the dose arithmetic, the estimated-weight range and the 24 h schedule still wait for it, and a
  // pre-treatment hold is still shown first, but the bar names the entry instead of reading as nothing given. It is the
  // note's own test and the note's own reasons (ivtMissing / ivtNotGiven in workspace-state.js), so a record the note
  // reports as "not documented as given" is never shown here as a dose still to give.
  const gaps = administrationGaps(state, nowMs);
  const administrationIncomplete = !administered && gaps.length > 0;
  const incompleteEntry = administrationIncomplete
    ? `IV thrombolytic administration recorded ${listed(gaps.map(gap => gap.without))}. In Encounter, ${gaps.map(gap => gap.fix).join('; ')}. No dose and no 24 h check schedule are shown until the record is complete.`
    : '';
  // A recorded dose above the agent maximum, or more than 10% off the dose for the recorded weight, is flagged here and in
  // Encounter, as in the note.
  const { aboveMax: overMax, differsFrom } = reviewAdministeredDose(administered ? { drug: state.drug, weight: n.weight, dose: state.actions.administeredDose } : {});
  const doseOff = !overMax && differsFrom.length ? `administered dose more than 10% off the calculated ${differsFrom[0]} mg${differsFrom[1] ? ` or US-label ${differsFrom[1]} mg` : ''}: confirm dose and weight` : '';
  const nextCheck = schedule?.checks.find(check => check.at.getTime() > nowMs);
  let window = null;
  if (timing.invalid) window = { text: 'Check time', tone: 'critical' };
  else if (schedule) window = nextCheck ? { text: `Next check ${clockTime(nextCheck.at)}`, short: `Next ${shortClock(nextCheck.at)}`, tone: 'open' } : { text: '24 h schedule ended', short: '24 h over', tone: 'neutral' };
  else if (timing.clock) {
    const elapsed = timing.clock.elapsedMinutes * 60000;
    // Each window includes its limit (within 4.5 h, within 24 h), as in the Encounter screens.
    // Unknown LKW: the WAKE-UP MRI route requires treatment within 4.5 h of symptom recognition.
    if (n.lkwUnknown) { const toRecognition = timing.clock.toLyticMs; window = !acuteIschemic ? { text: 'since discovery', tone: 'neutral' } : toRecognition >= 0 ? { text: `4.5 h from discovery in ${hoursMinutes(toRecognition)}`, short: `Disc ${hoursMinutes(toRecognition)}`, tone: toRecognition <= 30 * 60000 ? 'caution' : 'open' } : { text: '4.5 h from discovery passed', short: 'Disc passed', tone: 'neutral' }; }
    else if (acuteIschemic && timing.clock.toLyticMs >= 0) window = { text: `4.5 h in ${hoursMinutes(timing.clock.toLyticMs)}`, tone: timing.clock.toLyticMs <= 30 * 60000 ? 'caution' : 'open' };
    else if (acuteIschemic && timing.clock.toLateEvtMs >= 0) window = { text: `24 h in ${hoursMinutes(timing.clock.toLateEvtMs)}`, tone: 'neutral' };
    else if (elapsed >= 24 * 3600000) window = { text: '>24 h', tone: 'neutral' };
  }
  // Dose arithmetic is shown only for a selected agent with no recorded hold: never a default agent, and never beside a
  // held IVT card, a hemorrhage/uncertain CT review, an implausible adult weight or age, an unusable LKW, or a closed
  // window (doseHold).
  const hold = acuteIschemic && !administered && state.decisions?.ivt !== 'Not recommended' ? doseHold(state, nowMs, timing, weight, age) : null;
  const dose = acuteIschemic && !hold && weight !== null && ['TNK', 'Alteplase'].includes(state.drug) && state.decisions?.ivt !== 'Not recommended' ? (state.drug === 'Alteplase' ? calculateAlteplaseDoseReviewed(n.weight) : calculateTNKDoseReviewed(n.weight, state.doseAuthority)) : null;
  const gcs = ['ich', 'sah', 'cvt'].includes(n.diagnosisCategory) ? reviewedGcs(state.gcs) : null;
  // Every BP cue beside the entered reading — the upper limit in force at the recorded phase of care, the acute-ICH
  // target above 140 systolic, and the two low-side warnings against lowering too far — comes from one shared rule
  // (clinical/bp-cues.js), which the generated note reads through workspace-state.js bpCueReview. The sources, the
  // thresholds and the precedence between the three are documented there.
  const bpKnown = sbp !== null && dbp !== null;
  const bpFlag = reviewBpCues(state, nowMs, { timing, nihss: exam.total, volume: encounterVolume(state.volume || {}) }).text || null;
  // Door clock (acute care): a completed door-to-puncture or door-to-needle interval once that treatment is recorded,
  // else door-in to door-out, else minutes running since a recorded ED arrival. Same intervals as the event timeline.
  const intervals = state.context === 'acute' ? timelineIntervals(state, nowMs) : [];
  const interval = label => intervals.find(item => item.label === label && item.minutes !== null);
  const arrival = state.context === 'acute' && state.timeline?.arrival ? validTimestamp(state.timeline.arrival, nowMs) : null;
  const toPuncture = interval('Door to puncture'), toNeedle = interval('Door to IVT'), dido = interval('Door-in to door-out');
  const door = toPuncture ? { label: 'Door–puncture', short: 'D–P', value: `${toPuncture.minutes} min` }
    : toNeedle ? { label: 'Door–needle', short: 'D–N', value: `${toNeedle.minutes} min`, flag: toNeedle.minutes > 60 ? 'caution' : undefined, title: toNeedle.minutes > 60 ? 'Door-to-needle above 60 minutes' : 'Door-to-needle (recorded arrival to recorded IVT administration)' }
    : dido ? { label: 'Door-in–out', short: 'DIDO', value: `${dido.minutes} min` }
    : arrival && nowMs >= arrival.getTime() ? { label: 'Door', value: formatElapsed(Math.floor((nowMs - arrival.getTime()) / 60000)), detail: 'since arrival', title: 'Minutes since the recorded ED arrival' } : null;
  // Estimated weight: show the dose for ±10 kg so a band change is visible before mixing. Once a dose is recorded as
  // given, only that dose shows: a range would read as doubt about what was given. An administration recorded but not
  // readable as given is the same case — a range to mix must not stand beside it.
  const weightRange = dose && !administered && !administrationIncomplete && state.details?.weightEstimated === 'yes' && weight !== null ? [Math.max(30, weight - 10), weight + 10].map(value => state.drug === 'Alteplase' ? calculateAlteplaseDoseReviewed(value)?.totalDose : calculateTNKDoseReviewed(value, state.doseAuthority)?.calculatedDose) : null;
  // Whether anything at all is entered: nothing else is shown without it.
  const hasData = Boolean(n.diagnosisCategory || age !== null || timing.timestamp || n.lkwUnknown || exam.complete || exam.count || sbp !== null || glucose !== null || weight !== null);
  // Every entry a value here is measured from: the LKW or discovery clock, the last anticoagulant dose and the sleep
  // midpoint (both read by the IVT hold and the imaging-selected windows), the 24 h check schedule, the EVT windows, and
  // any event in the timeline (the door clock runs from the recorded arrival, and each interval is read against now).
  // The entry, not the value it produces: a time entered in the future is shown as a check to make and turns into a
  // running value as the clock passes it. src/app.jsx runs the Encounter's clock on the same entries and the two consent
  // times, which nothing here is measured from.
  const timeEntries = Boolean(timing.timestamp || n.lastDOACDose || n.wakeUpStrokeWorkflow?.sleepMidpoint
    || state.actions?.administrationTime || state.actions?.punctureTime || state.actions?.reperfusionTime
    || Object.values(state.timeline || {}).some(Boolean));
  return {
    door,
    doseRange: weightRange && weightRange.every(value => value !== undefined && value !== null) ? `±10 kg: ${weightRange[0]}–${weightRange[1]} mg` : '',
    dx: SHORT_DX[n.diagnosisCategory] || '', dxKey: n.diagnosisCategory || '',
    demographics: [age !== null ? String(age) : '', n.sex === 'M' || n.sex === 'F' ? n.sex : ''].filter(Boolean).join(' '),
    timeLabel: n.lkwUnknown ? 'Discovery' : 'LKW',
    elapsed: timing.clock ? formatElapsed(timing.clock.elapsedMinutes) : timing.invalid ? '!' : n.lkwUnknown && !timing.timestamp ? 'unknown' : '',
    window,
    nihss: exam.complete ? String(exam.total) : exam.source === 'itemized' && exam.count ? String(exam.partial) : '',
    nihssPartial: !exam.complete && exam.source === 'itemized' && exam.count > 0,
    nihssDocumented: exam.count || 0,
    gcs: gcs === null ? '' : String(gcs),
    bp: bpKnown ? `${sbp}/${dbp}` : bpFlag ? `${sbp}/—` : '',
    // bpHigh marks either flag, high or low.
    bpHigh: Boolean(bpFlag), bpTitle: bpFlag || undefined,
    administered: Boolean(administered), administeredAt: administered ? dayClock(state.actions.administrationTime, nowMs) : '',
    administrationIncomplete,
    glucose: glucose === null ? '' : String(glucose),
    // 50 and 400 are the IVT limits; hypoglycemia is treated below 60 (ais-2026-81, COR 1, acute ischemic stroke). The
    // treatment instruction comes first and is given for every glucose below 60 in every working diagnosis: the IVT band
    // is wider, so testing it first dropped the instruction as the hypoglycemia worsened, and named a window that cannot
    // apply to a bleed or a TIA. Where both hold, both sentences are given, and the Encounter asks for the correction
    // after the last one.
    glucoseFlag: glucose === null ? '' : [glucose < 60 ? `Glucose below 60 mg/dL: treat hypoglycemia${acuteIschemic ? ' (AHA/ASA 2026, COR 1)' : ''}` : '', glucose < 50 || glucose > 400 ? 'Glucose outside 50–400 mg/dL' : ''].filter(Boolean).join('. '),
    weight: weight === null ? '' : `${Math.round(weight * 10) / 10}`,
    // Why no dose is shown when nothing is held: name the missing input, not a generic one.
    doseNote: state.decisions?.ivt === 'Not recommended' ? 'IVT clinician decision is Not recommended; no dose shown' : `${!['TNK', 'Alteplase'].includes(state.drug) ? `Select the IV thrombolytic${weight === null ? ' and enter a valid weight (kg)' : ''}` : 'Enter a valid weight (kg)'} in Encounter for dose arithmetic; not an eligibility decision`,
    // An agent pre-filled from the dose calculation is not named until it is confirmed (as in the note).
    doseAboveMax: overMax, doseOff,
    dose: administered ? { label: unconfirmed ? 'IVT given' : state.drug === 'Alteplase' ? 'Alteplase given' : 'TNK given', value: dayClock(state.actions.administrationTime, nowMs), detail: state.actions.administeredDose ? `${state.actions.administeredDose} mg` : '', title: `Recorded administration time${unconfirmed ? '; confirm the agent given in Encounter' : ''}${overMax ? `; administered dose above the ${overMax} mg maximum` : doseOff && `; ${doseOff}`}`, flag: unconfirmed || overMax || doseOff ? 'caution' : undefined }
      : hold ? { label: 'IVT dose', value: hold.value, detail: hold.detail, title: `${hold.title}${administrationIncomplete ? ` ${incompleteEntry}` : ''}`, flag: hold.flag }
      : administrationIncomplete ? { label: 'IVT given', value: 'Check entry', detail: gaps[0].detail, title: incompleteEntry, flag: 'caution' } : dose ? state.drug === 'Alteplase' ? { label: 'Alteplase', value: `${dose.totalDose} mg`, detail: `${dose.bolus} mg bolus` } : { label: 'TNK', value: `${dose.calculatedDose} mg`, detail: dose.volume } : null,
    anticoagulant: n.lastDOACType && n.lastDOACType !== 'none' ? ANTICOAGULANT_LABELS[n.lastDOACType] || 'Anticoagulant' : '',
    aceInhibitor: ACE_INHIBITOR.test(n.medications || ''),
    hasData,
    // Whether the bar has to keep reading the clock: it is pinned to every surface, and the Encounter's clock
    // (src/app.jsx) renders it again only on the Encounter, so a value that stops moving here is shown as current while
    // it is stale. False while nothing is on screen, so no interval runs behind a bar that is not there.
    clockRuns: hasData && timeEntries
  };
}

// Why the case bar withholds dose arithmetic. The reason is the Encounter's reading of the answers (a contradicted "No"
// read as "Yes"); the cause is shared with the Encounter next-entry cue (ivt-hold.js).
const heldTitle = hold => `${hold.contradicted ? 'Entered values contradict a "No" safety answer; no dose shown.' : hold.cardHeld ? 'IVT card held.' : 'No dose shown.'} ${hold.reason}`;
const HOLD_TEXT = {
  'ct-present': () => ({ detail: 'CT hemorrhage', title: 'CT hemorrhage recorded; no dose shown' }),
  'ct-uncertain': () => ({ detail: 'CT uncertain', title: 'CT hemorrhage review uncertain or conflicting; no dose shown' }),
  contradicted: hold => ({ detail: 'contradicted answer', title: heldTitle(hold) }),
  anticoagulant: hold => ({ detail: 'anticoagulant not assessed', title: heldTitle(hold) }),
  review: hold => ({ detail: 'safety review', title: heldTitle(hold) }),
  bp: () => ({ detail: 'BP not below 185/110', title: 'BP must be below 185/110 before IVT; no dose shown' }),
  glucose: () => ({ detail: 'glucose outside 50–400', title: 'Glucose must be 50–400 mg/dL before IVT; no dose shown' })
};
function doseHold(state, nowMs, timing, weight, age) {
  const hold = ivtHold(state, nowMs);
  if (hold) return { value: 'Held', flag: 'caution', ...HOLD_TEXT[hold.correct || hold.cause](hold) };
  // Same limit as the MCP dose contract: below 30 kg is implausible for adult dosing (often a decimal slip).
  if (weight !== null && weight < 30) return { value: 'Check weight', flag: 'caution', title: 'Weight below 30 kg is implausible for adult IVT dosing; confirm kilograms and decimal placement. No dose shown.' };
  if (age !== null && age < 18) return { value: 'Not shown', flag: 'caution', title: 'Age under 18: adult dose arithmetic does not apply; use the pediatric specialist pathway.' };
  // The time: Encounter asks for a correction, or says that the patient is outside the standard window, on the same
  // entries. A Recommended decision or an imaging-selected screen that is met opens the extended window.
  if (!['TNK', 'Alteplase'].includes(state.drug)) return null;
  if (timing.invalid) return { value: 'Held', flag: 'caution', detail: 'check time', title: `${timing.label} time is invalid, in the future or ambiguous; no dose shown` };
  if ((state.note.lkwUnknown || timing.hours > 4.5) && state.decisions?.ivt !== 'Recommended') {
    const note = activeNote(state), at = new Date(nowMs), wake = evaluateWakeUpScreen(note, at), midpoint = wake.extendEligible && !wake.wakeUpEligible && sleepMidpointIssue(note, at);
    if (midpoint) return { value: 'Held', flag: 'caution', detail: 'check time', title: `Sleep midpoint ${midpoint}; no dose shown unless the IVT decision is Recommended` };
    // Age above 80 or NIHSS above 25 holds the MRI screen itself: the bar then names the trial limit, as the Encounter's
    // IVT line does, instead of reading as a screen nobody documented (wakeUpPopulationGap in encounter-clinical-review.js).
    const population = wake.wakeUpEligible ? null : wakeUpPopulationGap(note, at);
    if (!wake.extendEligible && (!wake.wakeUpEligible || wakeUpPremorbidGap(note, at))) return { value: 'Held', flag: 'caution', detail: state.note.lkwUnknown ? 'onset unknown' : 'past 4.5 h',
      title: population ? `${state.note.lkwUnknown ? 'LKW unknown' : 'More than 4.5 h since LKW'}. ${population.text} No dose shown unless the IVT decision is Recommended.`
        : `${state.note.lkwUnknown ? 'LKW unknown' : 'More than 4.5 h since LKW'} and ${wake.wakeUpEligible ? 'the WAKE-UP MRI screen also needs a pre-stroke mRS of 0–1' : 'no imaging-selected screen met'}; no dose shown unless the IVT decision is Recommended` };
  }
  return null;
}

// The long wording always reaches screen readers; shell.css shows the short one where a row is tight.
// The stylesheet shows one wording or the other by width, and both are in the DOM. A short form the long one does
// not already contain ("Wt", "Glu") was left out of the accessible name, so where it is what is on screen the
// visible label was absent from the name (WCAG 2.5.3 Label in Name). Such a short form is exposed; one the long
// form already contains ("Dose" in "IVT dose", "Alteplase" in "Alteplase given") stays hidden, since the name
// carries it already and repeating it would only be read twice.
const Wording = ({ long, short }) => short
  ? <><span className="case-bar__long">{long}</span><span className="case-bar__short" aria-hidden={String(long).includes(short) || undefined}>{short}</span></>
  : long;
// With an href the whole cell is the link, and `action` says in its name what it opens.
function Item({ label, short, value, detail, flag, title, pill, held, quiet, action, ...link }) {
  const Cell = link.href ? 'a' : 'div';
  // data-detail lets a narrow phone row set the detail under the value, and data-held sets the value beside
  // its label with the reason under both (shell.css). A quiet detail shows only with the long labels.
  return <Cell className="case-bar__item" data-empty={value ? undefined : ''} data-flag={flag || undefined} data-held={held ? '' : undefined} data-detail={value && detail && !quiet ? '' : undefined} title={link.href ? undefined : title} {...link}>
    <span className="case-bar__label"><Wording long={label} short={short} /></span>{' '}
    <span className="case-bar__value" title={link.href ? title : undefined}>{value || <><span aria-hidden="true">—</span>{!title && <span className="sr-only">not entered</span>}</>}{flag === 'caution' && <span className="case-bar__flag" aria-hidden="true">!</span>}{detail && <small className={quiet && 'case-bar__long'}>{detail}</small>}{title && <span className="sr-only">, {title}</span>}</span>
    {pill && <span className="case-bar__window" data-tone={pill.tone}><Wording long={pill.text} short={pill.short} /></span>}
    {link.href && <span className="sr-only">. {action}</span>}
  </Cell>;
}

// Mounting the bar in flow pushes everything below it down by its height. Keep the element
// being worked in (the focused one, or else the one at mid-screen) where it was. Browser scroll
// anchoring does this only sometimes (never at the top of the page), so the shift is measured
// before and after the DOM update and only the uncompensated remainder is scrolled.
class HoldPositionOnMount extends React.Component {
  getSnapshotBeforeUpdate(previous) {
    if (previous.shown || !this.props.shown || typeof document === 'undefined') return null;
    const focused = document.activeElement;
    const target = focused && focused !== document.body && focused !== document.documentElement ? focused : document.elementFromPoint?.(window.innerWidth / 2, window.innerHeight / 2);
    return target ? { target, top: target.getBoundingClientRect().top } : null;
  }
  componentDidUpdate(previous, state, snapshot) {
    if (!snapshot || !snapshot.target.isConnected) return;
    const shift = snapshot.target.getBoundingClientRect().top - snapshot.top;
    if (shift >= 1) window.scrollBy(0, shift);
  }
  render() { return this.props.children; }
}

// A link to the current route fires no hashchange; reveal its target directly.
const revealIfCurrent = (href, target) => event => { if (location.hash === href) { event.preventDefault(); revealProtocolTarget(target); } };

const cardLink = path => ({ href: `#/protocols/${path}`, onClick: revealIfCurrent(`#/protocols/${path}`, path.split('/')[1]) });

// announceCopy: off on Encounter, whose own status region already announces the copy result.
// stacked: below 1024 px the measurements take a second row, so Copy moves into the first one here, in the
// DOM, and focus order follows what is on screen.
export default function CaseBar({ state, documentLabel, blocked, onCopy, copyStatus, announceCopy = false, stacked = false, onFocusEncounter }) {
  const bar = useRef(null);
  // Read the clock on every render, so a timestamp set to "now" is never newer than the time it is measured against.
  const at = Date.now(), c = caseSummary(state, at);
  // Tick only while a shown value moves with the clock (clockRuns), wherever the clinician is: the bar is pinned to
  // every surface, so a stopped clock is never out of sight. Resume and edits still refresh it.
  useCurrentTime(c.clockRuns);
  // Sticky offsets (section nav, scroll padding) follow the bar's real height as it wraps.
  useLayoutEffect(() => {
    const node = bar.current, root = document.documentElement;
    if (!node) return undefined;
    const sync = () => root.style.setProperty('--case-bar-h', `${Math.ceil(node.getBoundingClientRect().height)}px`);
    sync();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    observer?.observe(node);
    return () => { observer?.disconnect(); root.style.removeProperty('--case-bar-h'); };
  }, [c.hasData]);
  if (!c.hasData) return <HoldPositionOnMount shown={false} />;
  const dx = state.note.diagnosisCategory, bleed = ['ich', 'sah'].includes(dx);
  const acuteIschemic = state.context === 'acute' && dx === 'ischemic';
  const sub = bleed ? 'ich' : 'ischemic';
  // In acute ischemic stroke the anticoagulant matters for IVT eligibility, not reversal.
  const badge = acuteIschemic ? { path: 'ischemic/contraindications', title: 'Anticoagulant exposure documented · open IVT contraindications', action: 'open IVT contraindications' } : { path: `${sub}/qr-reversal`, title: 'Anticoagulant exposure documented · open the reversal table', action: 'open reversal table' };
  const bpLink = acuteIschemic || c.administered || state.context === 'acute' && bleed;
  // Contextual cards, most needed first: a full row drops them from the end (shell.css). Thrombolytic dosing only
  // where it can apply: acute ischemic stroke, no diagnosis yet or, last, a recorded administration.
  const doseCard = ['Dose table', `${sub}/qr-dose`];
  const cards = [
    !c.administered && (acuteIschemic || !dx) && doseCard,
    c.administered && ['Post-lytic bleed', 'ischemic/qr-sich'],
    bpLink && ['BP targets', `${sub}/qr-bp`],
    c.administered && c.aceInhibitor && ['Angioedema', 'ischemic/qr-angioedema'],
    (bleed || c.anticoagulant && !acuteIschemic) && ['Reversal', `${sub}/qr-reversal`],
    c.administered && doseCard
  ].filter(Boolean);
  // Each value opens its field in Encounter. The dose opens what it waits for: the entry that holds it (the time when
  // the hold has no cue of its own), the weight, or the agent.
  const timeField = state.note.lkwUnknown ? 'input-discovery-date' : 'input-lkw-date';
  const field = target => onFocusEncounter && { href: '#/encounter', onClick: event => { event.preventDefault(); onFocusEncounter(target); }, action: 'Open in Encounter' };
  const held = c.dose?.value === 'Held';
  const doseField = c.administered ? 'handoff-title'
    // An incomplete record opens the agent select when that is what is missing, else the administration record itself.
    : c.administrationIncomplete ? (state.drug ? 'handoff-title' : 'calc-tnk')
    : state.decisions?.ivt === 'Not recommended' ? 'input-ivt-decision'
    : held ? encounterHoldCue(state, at)?.target || timeField
    : c.dose?.value === 'Check weight' || !c.dose && ['TNK', 'Alteplase'].includes(state.drug) ? 'input-weight'
    : 'calc-tnk';
  const doseDetail = c.doseRange || c.dose?.detail;
  // On a phone the longest label, "Alteplase given", hands its second word to the line with the dose.
  const given = stacked && c.dose?.label === 'Alteplase given';
  const actions = <div className="case-bar__actions">
    <div className="case-bar__links">{cards.map(([label, path]) => <a key={label} className="case-bar__link" {...cardLink(path)}>{label}</a>)}</div>
    {/* No-break space: on a two-line phone button the count stays with "flags". */}
    <button type="button" className="case-bar__copy" onClick={onCopy}>{blocked ? `Review ${blocked} flag${blocked === 1 ? '' : 's'}` : /copied\.$/.test(copyStatus || '') ? 'Copied ✓' : <>Copy note<span className="sr-only"> ({documentLabel})</span><span className="sr-only"> (case bar)</span></>}</button>
    {/* Mounted on every surface, holding the same text everywhere, and live only where it has to announce. Rendered
        only off the Encounter, it was CREATED carrying the previous result each time the clinician left the Encounter,
        and a role="status" node inserted with text is announced: one copy was read out again on every move away from
        the Encounter, as if the note had just been copied again. An aria-live added to or taken from a node already in
        the DOM, with its content unchanged, announces nothing, so crossing surfaces is silent and only a new copy
        result is announced. On the Encounter the copy is announced by the Documentation section's own region. */}
    <span className="sr-only" role="status" aria-live={announceCopy ? 'polite' : 'off'}>{copyStatus}</span>
  </div>;
  return <HoldPositionOnMount shown><section ref={bar} className="case-bar" aria-label="Current encounter">
    <div className="case-bar__head">
      <a className="case-bar__dx" data-dx={c.dxKey || undefined} href="#/encounter" aria-label={`Open Encounter: ${[c.dx || 'No diagnosis', c.demographics].filter(Boolean).join(' · ')}`}><span>{c.dx || 'No diagnosis'}{c.demographics && <span className="case-bar__demo">· {c.demographics}</span>}</span></a>
      {c.anticoagulant && <a className="case-bar__badge" {...cardLink(badge.path)} title={badge.title}><span className="sr-only">Anticoagulant: </span>{c.anticoagulant}<span className="sr-only">, {badge.action}</span></a>}
      <div className="case-bar__time"><Item label={c.timeLabel} value={c.elapsed} pill={c.window} flag={c.window?.tone === 'critical' ? 'critical' : undefined} {...field(timeField)} /></div>
      {stacked && actions}
    </div>
    <div className="case-bar__items">
      {c.gcs ? <Item label="GCS" value={c.gcs} {...field('calc-gcs')} /> : null}
      <Item label="NIHSS" value={c.nihss} detail={c.nihssPartial ? 'partial' : undefined} flag={c.nihssPartial ? 'partial' : undefined} title={c.nihssPartial ? `Partial itemized sum: ${c.nihssDocumented} of 15 items documented` : undefined} {...field(state.nihssSource === 'reported' ? 'input-reported-nihss' : 'calc-nihss')} />
      <Item label="BP" value={c.bp} flag={c.bpHigh ? 'caution' : undefined} title={c.bpTitle} {...(c.bpHigh && bpLink ? { ...cardLink(`${sub}/qr-bp`), action: 'Open BP targets' } : field('input-sbp'))} />
      <Item label="Glucose" short="Glu" value={c.glucose} flag={c.glucoseFlag ? 'caution' : undefined} title={c.glucoseFlag || undefined} {...field('input-glucose')} />
      <Item label="Weight" short="Wt" value={c.weight && `${c.weight} kg`} {...field('input-weight')} />
      {(acuteIschemic || c.administered || c.administrationIncomplete || c.door) && <div className="case-bar__treatment">
        {(acuteIschemic || c.administered || c.administrationIncomplete) && <Item label={c.dose?.label || 'Dose'} short={given ? 'Alteplase' : c.dose?.label === 'IVT dose' ? 'Dose' : undefined} value={c.dose?.value} detail={given ? <>{doseDetail} <span className="case-bar__short" aria-hidden="true">given</span></> : doseDetail} held={held} flag={c.dose?.flag} title={c.dose?.title || (c.dose ? `Dose arithmetic only; not an eligibility decision${c.doseRange ? `. Weight estimated; ${c.doseRange}` : ''}` : c.doseNote)} {...field(doseField)} />}
        {c.door && <Item label={c.door.label} short={c.door.short} value={c.door.value} detail={c.door.detail} quiet flag={c.door.flag} title={c.door.title} {...field('event-timeline')} />}
      </div>}
    </div>
    {!stacked && actions}
  </section></HoldPositionOnMount>;
}
