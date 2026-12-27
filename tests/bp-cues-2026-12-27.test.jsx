// The blood-pressure cues the case bar shows and the generated note has to carry (7.21.0 sweep follow-up, 2026-12-27).
// Release 7.21.0 carried the upper phase limit into the note but deliberately left two families on screen only, because
// the agent that did it could not reach them from the files it owned: the acute-ICH target above 140 systolic (which
// takes precedence, for a post-lytic ICH too) and the two low-side cues. Those reached no note variant, so a post-lytic
// ICH at 190/100 read as a plain value in every note the ICU team gets. This pins all three families to one rule.
// Expected values come from the entries and the sources quoted below, not from the implementation. Synthetic data only.
//
// AHA/ASA 2026 ICH guideline, section 4.1 (doi 10.1161/STR.0000000000000541), as recorded in src/clinical/bp-cues.js:
//   SBP 140–220: target 130–140 within 30–60 min of starting treatment (COR 1, A); at volume ≥30 mL or NIHSS ≥20 the
//       same target is COR 2a (C-LD, no time given); 130 is the stop-treatment threshold.
//   SBP >220, mild–moderate ICH: slower titration to 130–140, or a first drop <30%, about 160–180 (COR 2a, B-NR).
//   Onset >6 h, volume >30 mL or chronic kidney disease each call for more than 1 h (figure 2, no class).
//   The classes are for spontaneous, not post-lytic, ICH.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), archived transcription:
//   ais-2026-77 (COR 3: Harm): "anterior circulation LVO ... successfully recanalized by EVT (mTICI 2b, 2c, or 3)
//       without other indications for specific BP targets, intensive SBP reduction to below 140 mmHg for the first 72
//       hours is harmful".
//   ais-2026-76 (COR 2a): EVT, "at or below 180/105 mmHg during and for 24 hours after the procedure".
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Encounter from '../src/Encounter.jsx';
import { buildSummary, newEncounter, bpCueReview, bpPhaseLimitReview, ivtImagingSelectionRecorded } from '../src/workspace-state.js';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { DOCUMENT_FORMATS } from '../src/documentation-output.js';

const now = new Date('2026-12-26T14:00:00').getTime();
// The case bar and the Encounter read the device clock.
beforeAll(() => { vi.useFakeTimers({ now, toFake: ['Date'] }); });
afterAll(() => { vi.useRealTimers(); });
const renderEncounter = state => renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const VARIANTS = DOCUMENT_FORMATS.flatMap(([format]) => ['phone', 'video'].map(consultationType => [format, consultationType]));
const everyVariant = state => VARIANTS.map(([documentFormat, consultationType]) =>
  [`${documentFormat}/${consultationType}`, buildSummary({ ...state, documentFormat, consultationType }, now)]);
const expectEveryVariant = (state, phrase) => {
  for (const [variant, note] of everyVariant(state)) expect(note, variant).toContain(phrase);
};
const expectNoVariant = (state, phrase) => {
  for (const [variant, note] of everyVariant(state)) expect(note, variant).not.toContain(phrase);
};

const encounter = (note = {}, state = {}) => {
  const base = newEncounter();
  Object.assign(base.note, { age: '70', sex: 'M', weight: '80', lkwDate: '2026-12-26', lkwTime: '09:00', ...note });
  return { ...base, nihssSource: 'reported', reportedNihss: '8', ...state };
};
// Acute ICH with the entered reading; nothing else that moves the target.
const ich = (presentingBP, note = {}, state = {}) => encounter({ diagnosisCategory: 'ich', presentingBP, ...note }, state);
const givenTnk = state => ({
  ...state, drug: 'TNK', actions: { ...state.actions, administered: true, administrationTime: '2026-12-26T11:00', administeredDose: '20', agentConfirmed: 'TNK' }
});

const ICH_140_220 = 'ICH: SBP 140–220 → target 130–140 within 30–60 min of starting treatment (AHA/ASA 2026, COR 1), or over more than 1 h with CKD; stop lowering at 130';
const ICH_OVER_220 = 'ICH: SBP >220 → lower more slowly: titrate to 130–140, or keep the first drop <30%, to about 160–180 (AHA/ASA 2026, COR 2a for mild–moderate ICH), over more than 1 h';
const POST_LYTIC = 'These classes are for spontaneous, not post-lytic, ICH';
const LOW_ICH = 'ICH: SBP <130 → stop active lowering; 130 is the stop-treatment threshold in spontaneous ICH (AHA/ASA 2026)';
const LOW_AFTER_EVT = 'SBP <140 within 72 h of successful EVT (anterior LVO, mTICI 2b–3): avoid active BP lowering unless another condition requires it (AHA/ASA 2026, COR 3: Harm)';
const EVT_24H = 'Above 180/105 (during and 24 h after EVT)';

describe('the acute-ICH target above 140 systolic reaches the note', () => {
  it('carries the 140–220 target and the example protocol range beside a reading of 190/100', () => {
    const state = ich('190/100');
    expect(caseSummary(state, now).bpTitle).toContain(ICH_140_220);
    expectEveryVariant(state, ICH_140_220);
    expectEveryVariant(state, 'The example protocol still shows the 2022 range (SBP 150–220: keep 130–150)');
  });

  it('carries the post-lytic caveat, which is the case the gap was reported for', () => {
    // A thrombolysed ischemic stroke that bled: the working diagnosis is now ICH, the ICH classes are for spontaneous
    // bleeds, and this note is what the ICU team reads.
    const state = givenTnk(ich('190/100'));
    expect(caseSummary(state, now).bpTitle).toContain(POST_LYTIC);
    expectEveryVariant(state, ICH_140_220);
    expectEveryVariant(state, POST_LYTIC);
  });

  it('carries the slower titration above 220 with the local protocol branch', () => {
    const state = ich('230/120');
    expectEveryVariant(state, ICH_OVER_220);
    expectEveryVariant(state, 'Local protocol (SBP ≥220): reduce about 20% (never more than 25%) in the first hour, then gradually to 140–160');
  });

  it('states the 2a class at an NIHSS of 20 or more', () => {
    const state = ich('190/100', {}, { reportedNihss: '22' });
    expectEveryVariant(state, 'target 130–140 (AHA/ASA 2026, COR 2a at volume ≥30 mL or NIHSS ≥20), within 30–60 min of starting treatment');
  });

  it('reads the systolic value alone, so a missing diastolic does not hide the target', () => {
    expectEveryVariant(ich('190'), ICH_140_220);
  });

  it('adds nothing to an ICH reading inside the target range', () => {
    const atGoal = ich('135/85');
    expect(caseSummary(atGoal, now).bpTitle).toBeUndefined();
    expectNoVariant(atGoal, 'ICH: SBP');
    expectNoVariant(atGoal, 'BP 135/85 [');
  });
});

describe('the low-side cues reach the note', () => {
  it('carries the ICH stop-treatment threshold below 130 systolic', () => {
    const state = ich('120/70');
    expect(caseSummary(state, now).bpTitle).toBe(LOW_ICH);
    expectEveryVariant(state, LOW_ICH);
  });

  it('carries the harm of lowering below 140 within 72 h of a successful anterior EVT', () => {
    const state = encounter({ diagnosisCategory: 'ischemic', presentingBP: '132/70', ticiScore: '2b', vesselOcclusion: ['M1'] },
      { actions: { ...newEncounter().actions, punctureTime: '2026-12-26T12:00' } });
    expect(caseSummary(state, now).bpTitle).toBe(LOW_AFTER_EVT);
    expectEveryVariant(state, LOW_AFTER_EVT);
  });

  it('treats a systolic under 50 as an entry still being typed', () => {
    expectNoVariant(ich('4'), 'ICH: SBP <130');
  });
});

describe('precedence between the three families is what the case bar already showed', () => {
  it('gives the ICH target, not the low-side cue, and never a laxer phase limit', () => {
    const state = givenTnk(ich('190/100'));
    expectNoVariant(state, LOW_ICH);
    expectNoVariant(state, 'Not below the post-IVT limit of 180/105');
    expect(bpPhaseLimitReview(state, now)).toBe('');
  });

  it('gives the upper EVT limit, not the low-side cue, when a reading trips both', () => {
    // 139/110: systolic under 140 after a successful anterior EVT, diastolic above the 180/105 EVT limit.
    const state = encounter({ diagnosisCategory: 'ischemic', presentingBP: '139/110', ticiScore: '2b', vesselOcclusion: ['M1'] },
      { actions: { ...newEncounter().actions, punctureTime: '2026-12-26T12:00' } });
    expect(caseSummary(state, now).bpTitle).toBe(EVT_24H);
    expectEveryVariant(state, EVT_24H);
    expectNoVariant(state, LOW_AFTER_EVT);
  });
});

describe('one rule for the screen and the note, over the readings the note used to drop', () => {
  it('prints exactly the case bar sentence for every ICH and low-side state', () => {
    const readings = ['', '4', '120/70', '129/79', '130/80', '135/85', '141/90', '190/100', '221/121', '190'];
    const phases = [
      ['no treatment', state => state],
      ['IVT recorded', givenTnk],
      ['successful anterior EVT', state => ({ ...state, note: { ...state.note, ticiScore: '2b', vesselOcclusion: ['M1'] }, actions: { ...state.actions, punctureTime: '2026-12-26T12:00' } })]
    ];
    let compared = 0;
    for (const diagnosisCategory of ['ich', 'ischemic']) {
      for (const presentingBP of readings) {
        for (const [, phase] of phases) {
          const state = phase(encounter({ diagnosisCategory, presentingBP }));
          const where = `${diagnosisCategory} ${presentingBP || 'no BP'}`;
          const bar = caseSummary(state, now).bpTitle || '';
          expect(bpCueReview(state, now).text, where).toBe(bar);
          if (bar) expectEveryVariant(state, `[${bar}]`);
          compared += 1;
        }
      }
    }
    expect(compared).toBe(2 * readings.length * phases.length);
  });
});

// Each rule now has one home, which is why the gap could not be closed from the case bar alone.
const read = name => fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', name), 'utf8');
describe('each blood-pressure rule is written once', () => {
  const sources = ['src/components/CaseBar.jsx', 'src/workspace-state.js', 'src/clinical/bp-cues.js'];
  it('keeps every cue sentence in the shared module only', () => {
    for (const sentence of ['ICH: SBP 140–220 → target 130–140', ICH_OVER_220, LOW_ICH, LOW_AFTER_EVT, EVT_24H, 'Not below 185/110 (pre-IVT)', 'Above 185/110 (before EVT without IVT)', 'Not below the post-IVT limit of 180/105']) {
      const holders = sources.filter(name => read(name).includes(sentence));
      expect(holders, sentence).toEqual(['src/clinical/bp-cues.js']);
    }
  });

  it('leaves the case bar no copy of the phase cascade or the ICH target', () => {
    const bar = read('src/components/CaseBar.jsx');
    expect(bar).not.toContain('ichBpFlag');
    expect(bar).not.toMatch(/upperBpFlag|lowerBpFlag/);
    expect(bar).toContain("import { reviewBpCues } from '../clinical/bp-cues.js';");
  });

  it('leaves the Encounter no copy of the imaging-selection check the note makes', () => {
    const screen = read('src/Encounter.jsx');
    expect(screen).not.toContain('perfusionMismatchVolOk');
    expect(screen).toContain('ivtImagingSelectionRecorded(n, administration)');
    // The shared predicate, not the note's own gap line: the Encounter lists this open item for any recorded
    // administration, and ivtImagingSelectionGap is scoped to acute ischemic stroke.
    expect(read('src/workspace-state.js')).toContain('export function ivtImagingSelectionRecorded');
  });
});

describe('the Encounter and the note read one imaging-selection rule', () => {
  const lateIvt = (note = {}, state = {}) => ({
    ...encounter({ diagnosisCategory: 'ischemic', lkwTime: '04:00', ...note }, state),
    drug: 'TNK', actions: { ...newEncounter().actions, administered: true, administrationTime: '2026-12-26T11:00', administeredDose: '20', agentConfirmed: 'TNK' }
  });
  const LATE = 'given more than 4.5 h after LKW and no MRI or perfusion mismatch recorded';
  const items = state => (renderEncounter(state).match(/Administration recorded with open items: (.*?)\. Reconcile and document\./)?.[1] || '').split('; ');

  it('keeps the screen wording and scope: the item is listed outside acute ischemic stroke too', () => {
    // 7 h after LKW, nothing imaging-selected recorded. The note's gap line is scoped to acute ischemic stroke, so the
    // screen keeps its own sentence for a post-lytic ICH and for a follow-up encounter.
    expect(items(lateIvt())).toContain(LATE);
    expect(items(lateIvt({ diagnosisCategory: 'ich' }))).toContain(LATE);
    expect(items(lateIvt({}, { context: 'follow-up' }))).toContain(LATE);
  });

  it('drops the item for a recorded DWI-FLAIR mismatch and for a perfusion mismatch inside the core limit', () => {
    const mri = lateIvt({ wakeUpStrokeWorkflow: { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true } } });
    expect(items(mri).join()).not.toContain('mismatch recorded');
    expect(ivtImagingSelectionRecorded(mri.note, new Date('2026-12-26T11:00'))).toBe(true);
    const extend = lateIvt({ coreVolume: '20', penumbraVolume: '90' });
    expect(items(extend).join()).not.toContain('mismatch recorded');
    // A ratio and a mismatch volume over a large core are not an imaging selection.
    const largeCore = lateIvt({ coreVolume: '90', penumbraVolume: '200' });
    expect(items(largeCore)).toContain(LATE);
    expect(ivtImagingSelectionRecorded(largeCore.note, new Date('2026-12-26T11:00'))).toBe(false);
  });

  it('reads nothing from a treatment that is not recorded', () => {
    expect(ivtImagingSelectionRecorded(encounter().note, false)).toBe(false);
  });
});
