export const DOCUMENT_FORMATS = [
  ['consultation', 'Consultation · Pulsara / Epic'], ['follow-up', 'Follow-up note'],
  ['progress', 'Progress note'], ['discharge', 'Discharge summary'],
  ['transfer', 'Transfer handoff'], ['handoff', 'Team handoff'], ['procedure', 'Procedure record']
];
export function documentationLabel(state) {
  const selected = DOCUMENT_FORMATS.find(([id]) => id === state.documentFormat);
  return !selected || selected[0] === 'consultation' ? state.consultationType === 'phone' ? 'Pulsara summary' : 'Epic note' : selected[1];
}
// Clipboard outcome messages. Only a confirmed copy ends in "copied." (the case bar shows "Copied ✓" for that);
// a superseded or blocked copy says so, because the clipboard may hold an earlier note or nothing new.
export function copyStatusMessage(result, label) {
  return { copied: `${label} copied.`, denied: 'Clipboard unavailable. Select the read-only summary and copy it manually.',
    superseded: 'Inputs changed while copying; the clipboard may hold an earlier version. Copy again to include the latest entries.',
    blocked: 'Copy did not run: the note is out of date or has flagged entries. Regenerate and try again.' }[result] || '';
}
// Team handoff: safety-relevant lines from groups that otherwise stay out of the handoff.
const HANDOFF_LINES = {
  // A change in the examination is what the receiving team acts on first; the course and the onset NIHSS give it scale.
  phenotype: /^Interval examination \/ symptom course/,
  etiology: /^Atrial fibrillation documented: Yes/,
  // The antithrombotic plan (regimen, held/deferred, DAPT stop date) travels with the patient.
  // An asundexian plan travels with its label-check status, so an unmet check is never dropped from the handoff.
  prevention: /^(Antithrombotic plan|Antithrombotic regimen|Asundexian label checks|Documented DAPT start date|Planned DAPT stop date)/,
  // Weight provenance, allergies and contrast reactions bear on dosing, repeat imaging and orders. The last pressure
  // measured before thrombolysis is the value the 185/110 limit is judged against, so it travels in the cases where
  // the IVT administration line does not already carry it (buildSummary omits it from the groups when it does).
  'context-details': /^(Symptom trajectory|Previously documented onset NIHSS|Weight estimated|Documented pre-IVT blood pressure|Pre-IVT blood pressure measurement time|Allergy review|Allergies and reported reactions|Prior iodinated contrast reaction|Contrast reaction)/,
  // Swallow, nutrition route and code status bear on the receiving team's first orders, and so do a recorded fever or
  // cerebral-oedema concern and its plan: they are what an oncoming team acts on in the first minutes.
  'supportive-care': /^(Swallow screen|Current nutrition route|Fever \/ infection concern|Fever evaluation \/ management|Cerebral edema \/ pressure concern|Pressure \/ osmotic therapy \/ surgical coordination plan|Goals-of-care discussion|Documented code status|Goals \/ code status)/,
  'special-context': /^/
};
// `attribution` is the documenting-clinician line. It closes the document in every format: a reader who meets it has
// reached the end, rather than a signature followed by ten more sections (workspace-state.js buildSummary builds it).
export function formatDocumentation(state, consultation, groups, timeline, neurochecks = '', attribution = '') {
  const extras = groups.map(group => `${group.title}:\n${group.lines.join('\n')}`);
  if (timeline) extras.push(timeline);
  const format = DOCUMENT_FORMATS.some(([id]) => id === state.documentFormat) ? state.documentFormat : 'consultation';
  if (format === 'handoff') {
    // The diagnosis-specific group carries ICH reversal, neurosurgery and hydrocephalus entries
    // and the TIA review; only the reversal time is taken from the timeline.
    const handoffGroups = groups.filter(group => ['post-reperfusion', 'transfer', 'diagnosis-details'].includes(group.id))
      .concat(groups.filter(group => HANDOFF_LINES[group.id]).map(group => ({ ...group, lines: group.lines.filter(line => HANDOFF_LINES[group.id].test(line)) })).filter(group => group.lines.length));
    const reversal = (timeline || '').split('\n').find(line => line.startsWith('ICH reversal administration:'));
    const withReversal = group => group.id === 'diagnosis-details' && reversal ? [...group.lines, reversal] : group.lines;
    const standaloneReversal = handoffGroups.some(group => group.id === 'diagnosis-details') ? null : reversal;
    return [consultation, ...handoffGroups.map(group => `${group.title}:\n${withReversal(group).join('\n')}`), standaloneReversal, neurochecks, attribution].filter(Boolean).join('\n\n');
  }
  if (format === 'consultation') {
    // The one-line Pulsara summary separates detail lines with semicolons so entries never run together;
    // a line break inside one entry becomes "; " as in the consultation paragraph (workspace-state.js).
    if (state.consultationType === 'phone') {
      const inEntry = text => text.replace(/(\.[a-z]\.|[^\s.;:!?,])[ \t]*\n\s*/gi, '$1; ');
      // Entered text that already ends in a separator gets no second one: a radiology impression closed with a
      // semicolon, a line ending in a colon before a list, a trailing comma, hyphen, em dash or slash all end the
      // entry, as a period does (the same terminal test as `joined` and `clause` in workspace-state.js).
      const end = line => { const text = inEntry(line.trim()); return /[.;:!?,]$|[\u2014/-]\s*$/.test(text) ? text : `${text};`; };
      const joined = (title, lines) => `${title}: ${lines.map(end).join(' ').replace(/;$/, '.')}`;
      const phoneExtras = groups.map(group => joined(group.title, group.lines));
      if (timeline) {
        const [title, ...lines] = timeline.split('\n').map(line => line.trim()).filter(Boolean);
        phoneExtras.push(lines.length ? joined(title.replace(/:$/, ''), lines) : title);
      }
      return [consultation, ...phoneExtras, attribution].filter(Boolean).join(' ').replace(/\s*\n\s*/g, ' ');
    }
    return [consultation, ...extras, attribution].filter(Boolean).join('\n\n');
  }
  const focus = {
    'follow-up': ['follow-up-review', 'participation', 'etiology', 'prevention'],
    progress: ['phenotype', 'diagnosis-details', 'supportive-care', 'post-reperfusion'],
    discharge: ['discharge-continuity', 'prevention', 'participation'],
    transfer: ['transfer', 'post-reperfusion', 'diagnosis-details'],
    procedure: ['post-reperfusion']
  }[format];
  const ordered = [...groups.filter(group => focus.includes(group.id)), ...groups.filter(group => !focus.includes(group.id))];
  const focusTitle = { 'follow-up': 'Interval events, function and follow-up', progress: 'Interval course and current plan', discharge: 'Hospital course and discharge arrangements', transfer: 'Transfer arrangements and receiving-team handoff', procedure: 'Procedure observations and recorded outcome' }[format];
  return [documentationLabel(state), `Clinical context:\n${consultation}`,
    ...(!groups.some(group => focus.includes(group.id)) ? [`${focusTitle}: not documented`] : []),
    ...ordered.map(group => `${group.title}:\n${group.lines.join('\n')}`), timeline, ['progress', 'transfer'].includes(format) ? neurochecks : '', attribution].filter(Boolean).join('\n\n');
}
