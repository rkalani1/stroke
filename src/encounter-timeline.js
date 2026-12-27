import { enteredTime, formatRecordedInstant } from './clinical/timestamp.js';
import { computeLKWCountdown } from './calculators-extended.js';
const validTimestamp = (value, now) => computeLKWCountdown(value, now) ? new Date(value) : null;
const unambiguousTimestamp = validTimestamp;

export const TIMELINE_FIELDS = [
  ['consultStart', 'Consultation start'], ['consultEnd', 'Consultation end'],
  ['arrival', 'ED arrival'], ['strokeAlert', 'Stroke alert'], ['ctStart', 'CT start'],
  ['ctRead', 'CT interpretation'], ['ivtOrder', 'IVT order'],
  ['reversal', 'ICH reversal administration'], ['transferDecision', 'Transfer decision'], ['departure', 'Departure to receiving facility']
];
export function localTimestamp(now = Date.now()) {
  const date = new Date(now), pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
// A clock shortcut retains its exact instant independently of the displayed
// local fields, including a repeated DST hour or a later system-zone change.
export function encounterClockTimestamp(note, prefix) {
  const date = note[`${prefix}Date`], time = note[`${prefix}Time`];
  if (!date || !time) return '';
  const value = `${date}T${time}`, clock = note[`${prefix}Clock`];
  return clock?.value === value ? typeof clock.instant === 'string' ? clock.instant : '' : value;
}
// A recorded reperfusion treatment (IVT administration, EVT times, mTICI or a post-treatment review) is never hidden by
// a later change of working diagnosis or context: notes, case bar and Section 4 keep it, flagged for reconciliation.
export const treatmentRecorded = state => Boolean(['administered', 'administrationTime', 'punctureTime', 'reperfusionTime'].some(key => state.actions?.[key]) || state.note?.ticiScore || state.details?.reperfusionReview);
const treatmentShown = state => state.note.diagnosisCategory === 'ischemic' || treatmentRecorded(state);
// A recorded anticoagulant reversal — an administration time, or a status of 'Administered' — is a drug given, so like
// a recorded reperfusion treatment it is never hidden by a later change of working diagnosis or context. The reversal
// the clinician recorded against an ICH that the final read calls haemorrhagic transformation is the record the next
// clinician needs before giving more pro-coagulant or restarting anticoagulation.
export const reversalTimeRecorded = state => Boolean(state.timeline?.reversal);
export const reversalRecorded = state => reversalTimeRecorded(state) || state.details?.ichReversalStatus === 'Administered';
// The diagnoses whose review asks for a reversal record (encounter-details.js shows the status and agent for both).
// Under any other working diagnosis a recorded reversal is retained from an earlier review and is marked for
// reconciliation rather than read as a reversal given for the diagnosis now recorded.
export const reversalInScope = state => ['ich', 'sah'].includes(state.note?.diagnosisCategory);
export const RETAINED_REVERSAL_NOTE = 'retained from an earlier reversal review; reconcile with the current working diagnosis';
// A recorded ICH reversal administration time with any other reversal status is flagged, as IVT is against its decision.
export const reversalIssue = state => state.context === 'acute' && state.note.diagnosisCategory === 'ich' && state.timeline?.reversal && state.details?.ichReversalStatus !== 'Administered' ? `reversal status is '${state.details?.ichReversalStatus || 'not documented'}'; reconcile` : '';
export function timelineIntervals(state, now) {
  const t = state.timeline || {}, acute = state.context === 'acute', treated = acute && treatmentShown(state);
  const ivt = treated && state.actions.administered && state.drug ? state.actions.administrationTime : '';
  const puncture = treated ? state.actions.punctureTime : '';
  const reperfusion = treated ? state.actions.reperfusionTime : '';
  const pairs = [
    [t.consultEnd ? 'Consultation elapsed' : 'Consultation elapsed so far (end not recorded)', t.consultStart, t.consultEnd || now],
    ...(acute ? [['Door to CT', t.arrival, t.ctStart], ['CT to interpretation', t.ctStart, t.ctRead], ['Door to transfer decision', t.arrival, t.transferDecision], ['Door-in to door-out', t.arrival, t.departure]] : []),
    ...(ivt ? [['Door to IVT', t.arrival, ivt], ['CT to IVT', t.ctStart, ivt], ['Order to IVT', t.ivtOrder, ivt]] : []),
    ...(puncture ? [['Door to puncture', t.arrival, puncture], ['Puncture to reperfusion', puncture, reperfusion]] : []),
    ...(acute && state.note.diagnosisCategory === 'ich' ? [['Door to reversal', t.arrival, t.reversal]] : [])
  ];
  return pairs.filter(([, start, end]) => start && end).map(([label, start, end]) => {
    const from = unambiguousTimestamp(start, now), to = typeof end === 'number' ? new Date(end) : unambiguousTimestamp(end, now);
    const minutes = from && to && to >= from ? Math.floor((to - from) / 60000) : null;
    // With no end recorded the interval runs to the moment the note is generated, and that moment is in no other line
    // of the document: it travels with the interval so the note can name it (formatTimeline). Without it the number
    // cannot be checked against the chart, and two copies of one encounter generated hours apart read identically.
    // The screen needs no anchor — its own value advances with the clock — so only the note prints it.
    const measuredTo = typeof end === 'number' && minutes !== null ? formatRecordedInstant(`${new Date(end).toISOString().slice(0, 16)}Z`, now) : '';
    return { label, minutes, text: minutes === null ? 'Invalid, future, reversed or ambiguous local timestamps' : `${minutes} min`, ...(measuredTo ? { measuredTo } : {}) };
  });
}
export function evtReperfusionIssue(state, now) {
  const puncture = validTimestamp(state.actions.punctureTime, now);
  const reperfusion = validTimestamp(state.actions.reperfusionTime, now);
  return puncture && reperfusion && reperfusion < puncture ? 'EVT reperfusion precedes puncture; review the recorded dates and times.' : '';
}
export function activeTimelineFields(state) {
  // The reversal row is offered for an acute ICH, and kept — whatever the diagnosis or context becomes — once an
  // administration time has been recorded, so that time can never fall out of the screen or the note. A recorded
  // status with no time adds no empty row here; it travels as a retained entry (encounter-details.js).
  const recorded = reversalTimeRecorded(state);
  return TIMELINE_FIELDS.filter(([key]) => state.context === 'acute' || ['consultStart', 'consultEnd'].includes(key) || (key === 'reversal' && recorded))
    .filter(([key]) => key !== 'reversal' || state.note.diagnosisCategory === 'ich' || recorded)
    .filter(([key]) => key !== 'ivtOrder' || treatmentShown(state));
}
export function formatTimeline(state, now) {
  const entered = activeTimelineFields(state).filter(([key]) => state.timeline?.[key]);
  const intervals = timelineIntervals(state, now), reversal = reversalIssue(state);
  if (!entered.length && !intervals.length) return '';
  // A reversal administration kept past the encounter that asked for it says so, as a retained post-treatment review
  // entry does (encounter-details.js), so the line is never read as a reversal given for the current diagnosis.
  const retained = reversalInScope(state) ? '' : ` [${RETAINED_REVERSAL_NOTE}]`;
  return ['Timeline:', ...entered.map(([key, label]) => `${label}: ${enteredTime(state.timeline[key], now)}${unambiguousTimestamp(state.timeline[key], now) ? '' : ' (invalid or future, or ambiguous local time; review)'}${key === 'reversal' ? retained : ''}${key === 'reversal' && reversal ? ` [${reversal}]` : ''}`), ...intervals.map(interval => `${interval.label}: ${interval.text}${interval.measuredTo ? ` (measured to ${interval.measuredTo})` : ''}`)].join('\n');
}
