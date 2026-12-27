// The generated note as a clinical document, 2026-12-27 (findings note-01 .. note-09). Every value the note carries is
// one the clinician entered or the app derived, and every value they entered reaches the note. Synthetic encounters only.
import { describe, expect, it } from 'vitest';
import { buildSummary, newEncounter } from '../src/workspace-state.js';
import { DOCUMENT_FORMATS } from '../src/documentation-output.js';
import { activeTimelineFields, timelineIntervals } from '../src/encounter-timeline.js';

const NOW = new Date('2026-12-27T12:00:00').getTime();
const DIAGNOSES = ['ischemic', 'ich', 'sah', 'tia', 'cvt', 'mimic', 'other', ''];
const make = (patch = {}) => {
  const base = newEncounter();
  return {
    ...base, ...patch,
    note: { ...base.note, diagnosisCategory: 'ischemic', age: '72', sex: 'F', symptoms: 'right-sided weakness', ...patch.note },
    actions: { ...base.actions, ...patch.actions }, details: { ...patch.details }, timeline: { ...patch.timeline }
  };
};
// Every document the app can produce: 7 formats x the two consultation types.
const everyFormat = state => DOCUMENT_FORMATS.flatMap(([documentFormat]) =>
  ['phone', 'video'].map(consultationType => [`${documentFormat}/${consultationType}`, buildSummary({ ...state, documentFormat, consultationType }, NOW)]));

describe('note-01: a recorded anticoagulant reversal survives a change of working diagnosis', () => {
  const reversed = (diagnosisCategory, patch = {}) => make({
    note: { diagnosisCategory }, timeline: { reversal: '2026-12-27T10:45' },
    details: { ichReversalStatus: 'Administered', ichReversalDetails: '4F-PCC 2000 units given, repeat INR pending' }, ...patch
  });

  it.each(DIAGNOSES)('keeps the administration time, status and agent in every format with diagnosis %s', diagnosisCategory => {
    for (const [name, text] of everyFormat(reversed(diagnosisCategory))) {
      expect(text, `${name}: administration time`).toContain('10:45');
      expect(text, `${name}: status`).toContain('Anticoagulant reversal status: Administered');
      expect(text, `${name}: agent`).toContain('4F-PCC 2000 units given, repeat INR pending');
    }
  });

  it('marks the retained reversal for reconciliation outside an acute haemorrhage encounter', () => {
    const text = buildSummary({ ...reversed('ischemic'), consultationType: 'video' }, NOW);
    expect(text).toMatch(/ICH reversal administration: 2026-12-27 10:45 \[retained/);
    expect(text).toContain('reconcile with the current working diagnosis');
  });

  it('leaves an ICH or SAH reversal unmarked: that review asks for it', () => {
    for (const diagnosisCategory of ['ich', 'sah']) for (const context of ['acute', 'follow-up']) {
      const text = buildSummary({ ...reversed(diagnosisCategory), context, consultationType: 'video' }, NOW);
      expect(text, `${diagnosisCategory}/${context}`).toContain('ICH reversal administration: 2026-12-27 10:45');
      expect(text, `${diagnosisCategory}/${context}`).not.toContain('retained from an earlier');
    }
  });

  it('keeps the reversal row available whatever the diagnosis, and only when one was recorded', () => {
    const keys = state => activeTimelineFields(state).map(([key]) => key);
    expect(keys(reversed('mimic'))).toContain('reversal');
    expect(keys(make({ note: { diagnosisCategory: 'mimic' } }))).not.toContain('reversal');
    expect(keys(make({ note: { diagnosisCategory: 'ich' } }))).toContain('reversal');
    // A recorded status with no administration time adds no empty row to a non-haemorrhage encounter's timeline.
    expect(keys(make({ note: { diagnosisCategory: 'ischemic' }, details: { ichReversalStatus: 'Administered' } }))).not.toContain('reversal');
  });

  it('carries a recorded reversal into a follow-up review of the same encounter', () => {
    const text = buildSummary({ ...reversed('ich'), context: 'follow-up', consultationType: 'video' }, NOW);
    expect(text).toContain('ICH reversal administration: 2026-12-27 10:45');
  });
});

describe('note-02: the Team handoff carries the vitals, telemetry read and supportive-care plans', () => {
  const febrile = make({
    documentFormat: 'handoff',
    note: { presentingBP: '168/92', heartRate: '126', spO2: '88', temperature: '102.2', ekgResults: 'New atrial fibrillation on telemetry' },
    details: { feverConcern: 'yes', feverPlan: 'Acetaminophen 1 g, cultures, CXR', edemaConcern: 'yes', edemaPlan: 'Hypertonic saline, neurosurgery informed' }
  });

  it('prints temperature, heart rate and oxygen saturation beside the blood pressure', () => {
    const text = buildSummary(febrile, NOW);
    expect(text).toContain('BP 168/92 mmHg');
    expect(text).toContain('HR 126');
    expect(text).toContain('SpO2 88%');
    expect(text).toContain('Temp 102.2°F');
  });

  it('carries the telemetry/EKG read', () => {
    expect(buildSummary(febrile, NOW)).toContain('Telemetry/EKG: New atrial fibrillation on telemetry');
  });

  it('admits the fever and cerebral-oedema concern and plan lines', () => {
    const text = buildSummary(febrile, NOW);
    for (const line of ['Fever / infection concern: Yes', 'Fever evaluation / management: Acetaminophen 1 g, cultures, CXR',
      'Cerebral edema / pressure concern: Yes', 'Pressure / osmotic therapy / surgical coordination plan: Hypertonic saline, neurosurgery informed']) expect(text).toContain(line);
  });

  it('keeps a measured vital when no blood pressure was entered', () => {
    const text = buildSummary({ ...febrile, note: { ...febrile.note, presentingBP: '' } }, NOW);
    expect(text).toContain('BP not documented');
    expect(text).toContain('HR 126');
  });

  it('loses none of them in any diagnosis or context', () => {
    for (const diagnosisCategory of DIAGNOSES) for (const context of ['acute', 'follow-up']) {
      const text = buildSummary({ ...febrile, context, note: { ...febrile.note, diagnosisCategory } }, NOW);
      for (const value of ['126', '88%', '102.2', 'New atrial fibrillation on telemetry']) expect(text, `${diagnosisCategory}/${context}: ${value}`).toContain(value);
    }
  });
});

describe('note-03: the Team handoff carries the recorded pre-IVT blood pressure', () => {
  const preIvt = { preIvtBP: '198/112', preIvtBPTime: '10:35' };

  it('prints it when no administration is recorded yet', () => {
    const text = buildSummary(make({ documentFormat: 'handoff', details: preIvt }), NOW);
    expect(text).toContain('Documented pre-IVT blood pressure: 198/112');
    expect(text).toContain('Pre-IVT blood pressure measurement time: 10:35');
  });

  it('prints it when the administration timestamp is unusable', () => {
    const text = buildSummary(make({
      documentFormat: 'handoff', drug: 'Tenecteplase', details: preIvt,
      actions: { administered: true, administrationTime: '2027-09-09T10:00', administeredDose: '17' }
    }), NOW);
    expect(text).toContain('retained for review');
    expect(text).toContain('Documented pre-IVT blood pressure: 198/112');
  });

  it('does not repeat it once a complete administration carries it', () => {
    const text = buildSummary(make({
      documentFormat: 'handoff', drug: 'Tenecteplase', details: preIvt,
      actions: { administered: true, administrationTime: '2026-12-27T10:40', administeredDose: '17' }
    }), NOW);
    expect(text).toContain('pre-IVT BP 198/112 at 10:35');
    expect(text).not.toContain('Documented pre-IVT blood pressure: 198/112');
    expect(text).not.toContain('Pre-IVT blood pressure measurement time: 10:35');
  });
});

describe('note-04 / note-07: the documenting clinician signs every document, last', () => {
  const signed = make({ note: { clinicianName: 'Dr Synthetic Example', chiefComplaint: 'Sudden right-sided weakness' }, details: { consultRole: 'Emergency clinician', symptomTrajectory: 'Persistent' }, timeline: { consultStart: '2026-12-27T10:25' } });

  it('names the documenting clinician in the Team handoff', () => {
    expect(buildSummary({ ...signed, documentFormat: 'handoff' }, NOW)).toContain('Documenting clinician: Dr Synthetic Example');
  });

  it('puts the attribution on the last line of every document', () => {
    for (const [name, text] of everyFormat(signed)) {
      const lines = text.split('\n').filter(Boolean);
      expect(lines[lines.length - 1], `${name}`).toMatch(/(Clinician Name|Clinician|Documenting clinician): Dr Synthetic Example\.?$/);
    }
  });

  it('keeps the Epic "not documented" attribution and omits an unentered name from the shorter forms', () => {
    const blank = make({ note: { clinicianName: '' } });
    expect(buildSummary({ ...blank, consultationType: 'video' }, NOW)).toContain('Clinician Name: not documented');
    expect(buildSummary({ ...blank, consultationType: 'phone' }, NOW)).not.toContain('Clinician:');
  });
});

describe('note-05: the elapsed-consultation interval names the instant it was measured to', () => {
  const running = make({ timeline: { consultStart: '2026-12-27T10:25' } });

  it('carries the measurement instant into the text', () => {
    expect(buildSummary({ ...running, consultationType: 'video' }, NOW))
      .toContain('Consultation elapsed so far (end not recorded): 95 min (measured to 2026-12-27 12:00)');
  });

  it('distinguishes two generations of the same encounter', () => {
    const later = buildSummary({ ...running, consultationType: 'video' }, new Date('2026-12-27T15:00:00').getTime());
    expect(later).toContain('measured to 2026-12-27 15:00');
    expect(later).toContain('275 min');
  });

  it('leaves a recorded consultation end alone', () => {
    const closed = timelineIntervals({ ...running, timeline: { consultStart: '2026-12-27T10:25', consultEnd: '2026-12-27T11:00' } }, NOW);
    expect(closed[0].label).toBe('Consultation elapsed');
  });
});

describe('note-06: entered text that already ends in a separator gets no second one', () => {
  const ENDINGS = [';', ':', ',', ' -', ' /', ' \u2014'];

  it.each(ENDINGS)('does not double the structured separator after a CT or CTA read ending in "%s"', ending => {
    const state = make({ note: { ctResults: `Hyperdense right MCA sign${ending}`, ctaResults: `Occlusion of the right M1 segment${ending}` } });
    for (const [name, text] of everyFormat(state)) {
      expect(text, `${name}`).not.toMatch(/[;:,\u2014/-][ \t]*;/);
      expect(text, `${name}`).not.toMatch(/[;:,\u2014/-][ \t]*\.(\s|$)/);
    }
  });

  it.each(ENDINGS)('does not double the sentence period after narrative text ending in "%s"', ending => {
    const state = make({
      assessment: `Working assessment${ending}`,
      note: { chiefComplaint: `Weakness${ending}`, medications: `Amlodipine${ending}`, ekgResults: `Sinus rhythm${ending}` },
      actions: { disposition: `See neurology${ending}` }
    });
    for (const [name, text] of everyFormat(state)) expect(text, `${name}`).not.toMatch(/[;:,\u2014/-][ \t]*\.(\s|$)/);
  });

  it('still separates entries that end in no punctuation, and leaves an abbreviation its period', () => {
    const text = buildSummary(make({ consultationType: 'video', note: { ctResults: 'Hyperdense right MCA sign' } }), NOW);
    expect(text).toContain('Hyperdense right MCA sign; CT hemorrhage review: not documented');
    const abbreviated = buildSummary(make({ consultationType: 'phone', note: { pmh: 'Hypertension on amlodipine b.i.d.' } }), NOW);
    expect(abbreviated).toContain('b.i.d. who presents with');
  });
});

describe('note-08: the chief complaint prints once', () => {
  it('leaves the "Reason for Consultation" header to the visit and the complaint to its own line', () => {
    const text = buildSummary(make({ consultationType: 'video', note: { chiefComplaint: 'Sudden right-sided weakness' } }), NOW);
    expect(text).toMatch(/^Reason for Consultation: Acute stroke evaluation\n\nChief complaint: Sudden right-sided weakness\n/);
    expect(text.match(/Sudden right-sided weakness/g)).toHaveLength(1);
  });

  it('prints it once in every Epic-format note', () => {
    const state = make({ consultationType: 'video', note: { chiefComplaint: 'Sudden right-sided weakness' } });
    for (const diagnosisCategory of DIAGNOSES) for (const [documentFormat] of DOCUMENT_FORMATS) {
      if (documentFormat === 'handoff') continue;
      const text = buildSummary({ ...state, documentFormat, note: { ...state.note, diagnosisCategory } }, NOW);
      expect(text.match(/Sudden right-sided weakness/g), `${documentFormat}/${diagnosisCategory}`).toHaveLength(1);
    }
  });
});

describe('note-09: one wording for a study time entered without its date', () => {
  const partial = make({ consultationType: 'video', note: { ctTime: '10:00', ctaTime: '10:10', lkwTime: '09:00', discoveryTime: '09:30' } });

  it('describes the head CT, the CTA, the LKW and the discovery alike', () => {
    const text = buildSummary(partial, NOW);
    expect(text).toContain('NCCT Head (10:00; date not documented (incomplete date/time; correct before interpretation))');
    expect(text).toContain('CTA Head/Neck (10:10; date not documented (incomplete date/time; correct before interpretation))');
    expect(text).toContain('Last known well (date/time): 09:00; date not documented (incomplete date/time; correct before interpretation)');
    expect(text).toContain('symptom discovery: 09:30; date not documented (incomplete date/time; correct before interpretation)');
    expect(text).not.toContain('[date not documented]');
    expect(text).not.toContain('[time not documented]');
  });

  it('names a date entered without its time the same way', () => {
    const text = buildSummary(make({ consultationType: 'video', note: { ctaDate: '2026-12-27' } }), NOW);
    expect(text).toContain('CTA Head/Neck (2026-12-27; time not documented (incomplete date/time; correct before interpretation))');
  });

  it('still flags a malformed lone time', () => {
    const text = buildSummary(make({ consultationType: 'video', note: { ctTime: '25:99', ctaTime: '7pm' } }), NOW);
    expect(text).toContain('NCCT Head (25:99 (invalid time; correct before interpretation))');
    expect(text).toContain('CTA Head/Neck (7pm (invalid time; correct before interpretation))');
  });
});
