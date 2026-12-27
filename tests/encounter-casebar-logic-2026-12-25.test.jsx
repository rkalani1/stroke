// Case bar, dose, blood pressure and time checks in the Encounter, 2026-12-25 (encounter audit 01, 03–06, 09, 10, 12, 18, 28,
// 34, 37, 43, 46, 49; the ICH lines, 04, 23 and 32, are also in ich-2026-live-prompts-2026-12-25.test.jsx). Expected values
// come from the recommendations quoted here and from the entered values, not from the implementation. Synthetic data only.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), archived transcription:
//  ais-2026-70 (COR 2b), -71 (COR 3: No Benefit), "who did not receive IVT or EVT": at or above 220/120 the benefit "is
//      uncertain"; below 220/120 starting treatment "is not effective".
//  ais-2026-73 (COR 2a), "for whom EVT is planned and who have not received IVT": "at or below 185/110 mmHg".
//  ais-2026-76 (COR 2a), EVT: "at or below 180/105 mmHg during and for 24 hours after the procedure".
//  ais-2026-77 (COR 3: Harm), "anterior circulation LVO ... successfully recanalized by EVT (mTICI 2b, 2c, or 3)": "intensive
//      SBP reduction to below 140 mmHg for the first 72 hours is harmful".
//  ais-2026-81 (COR 1): "hypoglycemia (blood glucose below 60 mg/dL) is recommended to be treated".
//  ais-2026-98 (COR 1): IVT "within 4.5 hours"; tenecteplase 0.25 mg/kg (max 25 mg) or alteplase 0.9 mg/kg (max 90 mg).
// Imaging-selected IVT: EXTEND (4.5–9 h, NIHSS 4–26, mRS <2, core <70 mL, ratio >1.2, mismatch >10 mL) and WAKE-UP
// (DWI–FLAIR mismatch, treated within 4.5 h of symptom recognition, mRS 0–1).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import CaseBar, { caseSummary } from '../src/components/CaseBar.jsx';
import { reviewAdministeredDose } from '../src/clinical/administered-dose.js';
import { newEncounter } from '../src/workspace-state.js';

const NOW = new Date('2026-12-25T12:00:00').getTime();
// The case bar component reads the device clock.
beforeAll(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); });
afterAll(() => { vi.useRealTimers(); });
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
// Ischemic stroke 2 h after LKW, 80 kg, TNK selected, nothing that holds IVT: the case bar shows the 20 mg dose.
const ischemic = (patch = {}) => make({ nihssSource: 'reported', reportedNihss: '9', drug: 'TNK', ...patch, note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', premorbidMRS: '0', lkwDate: '2026-12-25', lkwTime: '10:00', lastDOACType: 'none', ctHemorrhageStatus: 'absent', ...patch.note } });
const given = (patch = {}) => ischemic({ ...patch, actions: { administered: true, administrationTime: '2026-12-25T11:00', administeredDose: '20', agentConfirmed: patch.drug || 'TNK', ...patch.actions } });
const lkw = (lkwDate, lkwTime) => ({ lkwDate, lkwTime });
const discovered = (discoveryDate, discoveryTime) => ({ lkwUnknown: true, lkwDate: '', lkwTime: '', discoveryDate, discoveryTime });
const summary = (state, now = NOW) => caseSummary(state, now);
const render = (state, now = NOW) => renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const bar = state => renderToStaticMarkup(<CaseBar state={state} documentLabel="note" />).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const flag = (state, presentingBP, now) => summary({ ...state, note: { ...state.note, presentingBP } }, now).bpTitle ?? null;
const openItems = (state, now) => (render(state, now).match(/Administration recorded with open items: (.*?)\. Reconcile and document\./)?.[1] || '').split('; ');
const PERFUSION = { coreVolume: '10', penumbraVolume: '80' };
const MRI = { wakeUpStrokeWorkflow: { mriAvailable: true, dwi: { positiveForLesion: true }, flair: { noMarkedHyperintensity: true }, mriLesionExtentReviewed: true, dwiLesionUnderOneThirdMCA: true } };

const PRE_IVT = 'Not below 185/110 (pre-IVT)';
const PRE_EVT = 'Above 185/110 (before EVT without IVT)';
const EVT_24H = 'Above 180/105 (during and 24 h after EVT)';
const EVT_LATER = 'At or above 220/120 more than 24 h after EVT: AHA/ASA 2026 gives no upper BP limit beyond 24 h; confirm the current BP goal';
const NO_REPERFUSION = 'At or above 220/120 without IVT or EVT: the benefit of starting treatment in the first 48–72 h is uncertain (AHA/ASA 2026, COR 2b)';
const LOW_AFTER_EVT = 'SBP <140 within 72 h of successful EVT (anterior LVO, mTICI 2b–3): avoid active BP lowering unless another condition requires it (AHA/ASA 2026, COR 3: Harm)';
const LOW_ICH = 'ICH: SBP <130 → stop active lowering; 130 is the stop-treatment threshold in spontaneous ICH (AHA/ASA 2026)';

describe('a recorded dose is shown as given, not as a range (01)', () => {
  it('gives the ±10 kg range before IVT and the administered dose after it', () => {
    const estimated = { details: { weightEstimated: 'yes' } };
    // 0.25 mg/kg at 70 and 90 kg.
    expect(summary(ischemic(estimated)).doseRange).toBe('±10 kg: 17.5–22.5 mg');
    const after = summary(given(estimated));
    expect(after.doseRange).toBe('');
    expect(after.dose).toMatchObject({ label: 'TNK given', detail: '20 mg' });
    expect(bar(given(estimated))).toContain('<small>20 mg</small>');
  });
});

describe('BP cues after EVT (03, 04)', () => {
  const after = (punctureTime, patch = {}) => ischemic({ drug: '', decisions: { ivt: 'Not recommended', evt: 'Recommended' }, actions: { punctureTime }, ...patch });
  it('asks for the current goal at or above 220/120 once the 24 h limit has ended, and names no target', () => {
    const later = after('2026-12-24T11:00');
    for (const bp of ['190/112', '219/119']) expect(flag(later, bp), bp).toBeNull();
    for (const bp of ['220/100', '200/120', '240/130']) expect(flag(later, bp), bp).toBe(EVT_LATER);
    // "for 24 hours after the procedure": exactly 24 h is still inside.
    expect(flag(after('2026-12-24T12:00'), '182/100')).toBe(EVT_24H);
    expect(flag(after('2026-12-24T11:59'), '182/100')).toBeNull();
  });
  it('leaves the post-IVT limit in force when IVT was given too', () => {
    const both = given({ note: lkw('2026-12-24', '04:00'), actions: { administrationTime: '2026-12-24T05:30', punctureTime: '2026-12-24T06:00' } });
    expect(flag(both, '186/100')).toBe('Not below the post-IVT limit of 180/105');
  });
  const opened = (ticiScore, vesselOcclusion, punctureTime = '2026-12-25T09:30') => after(punctureTime, { note: { ticiScore, vesselOcclusion } });
  it('warns against active lowering below 140 for 72 h after a successful anterior LVO thrombectomy', () => {
    for (const [tici, vessels] of [['2b', ['M1']], ['2c', ['ICA']], ['3', ['ICA', 'M1']]]) expect(flag(opened(tici, vessels), '139/70'), tici).toBe(LOW_AFTER_EVT);
    expect(flag(opened('2b', ['M1']), '140/70')).toBeNull();
    expect(flag(opened('2b', ['M1'], '2026-12-22T12:00'), '128/70')).toBe(LOW_AFTER_EVT);
    expect(flag(opened('2b', ['M1'], '2026-12-22T11:59'), '128/70')).toBeNull();
    // Without a time, 72 h cannot be shown to have passed.
    expect(flag(opened('2b', ['M1'], ''), '128/70')).toBe(LOW_AFTER_EVT);
    // A high diastolic still gives the upper limit.
    expect(flag(opened('2b', ['M1']), '138/110')).toBe(EVT_24H);
  });
  it('is silent outside that population', () => {
    for (const [tici, vessels] of [['2a', ['M1']], ['0', ['ICA']], ['', ['M1']], ['3', ['M2']], ['3', ['Basilar']], ['3', []]]) expect(flag(opened(tici, vessels), '128/70'), `${tici} ${vessels}`).toBeNull();
    expect(flag({ ...opened('3', ['M1']), context: 'follow-up' }, '128/70')).toBeNull();
    expect(flag(ischemic({ note: { vesselOcclusion: ['M1'] } }), '128/70')).toBeNull();
  });
  it('reads the systolic value alone and waits for a complete one', () => {
    const state = opened('2b', ['M1']);
    expect(summary({ ...state, note: { ...state.note, presentingBP: '128/' } })).toMatchObject({ bp: '128/—', bpHigh: true, bpTitle: LOW_AFTER_EVT });
    for (const bp of ['1/', '12/']) expect(flag(state, bp), bp).toBeNull();
  });
  it('states the cue in the case bar and beside the BP entry, with the BP targets link', () => {
    const state = opened('2b', ['M1']); state.note.presentingBP = '128/70';
    // The link's accessible name is its content: label, value, cue and what it opens.
    expect(bar(state)).toMatch(/<a [^>]*href="#\/protocols\/ischemic\/qr-bp"[^>]*>(?:(?!<\/a>).)*128\/70/);
    expect(bar(state)).toContain(`<span class="sr-only">, ${LOW_AFTER_EVT}</span></span><span class="sr-only">. Open BP targets</span></a>`);
    expect(render(state)).toContain(`<span>${LOW_AFTER_EVT}</span><a href="#/protocols/ischemic/qr-bp">BP targets</a>`);
  });
});

describe('BP cue in acute ICH below 130 (04)', () => {
  const ich = (patch = {}) => make({ ...patch, note: { diagnosisCategory: 'ich', ...patch.note } });
  it('says to stop active lowering below 130, not at 130', () => {
    expect(flag(ich(), '129/70')).toBe(LOW_ICH);
    expect(flag(ich(), '122/')).toBe(LOW_ICH);
    for (const bp of ['130/70', '140/70', '12/']) expect(flag(ich(), bp), bp).toBeNull();
    expect(flag(ich({ context: 'follow-up' }), '122/70')).toBeNull();
    expect(flag(ich({ note: { diagnosisCategory: 'sah' } }), '122/70')).toBeNull();
    expect(render(ich({ note: { presentingBP: '122/70' } }))).toContain(`<span>${LOW_ICH}</span><a href="#/protocols/ich/qr-bp">BP targets</a>`);
  });
});

describe('the pre-treatment BP limit ends when no reperfusion is open (05)', () => {
  const at = (date, time, patch = {}) => ischemic({ drug: '', ...patch, note: { ...lkw(date, time), ...patch.note } });
  const M1 = { vesselOcclusion: ['M1'] }, NONE = { vesselOcclusion: ['None'] };
  it('gives only the 220/120 text more than 24 h after LKW without a decision for treatment', () => {
    for (const patch of [{}, { note: NONE }, { note: { vesselOcclusion: ['M3 / distal'] } }, { decisions: { ivt: 'Not recommended' } }, { decisions: { evt: 'Not recommended' } }]) {
      const late = at('2026-12-23', '10:00', patch);
      for (const bp of ['190/112', '219/119']) expect(flag(late, bp), `${JSON.stringify(patch)} ${bp}`).toBeNull();
      expect(flag(late, '225/118'), JSON.stringify(patch)).toBe(NO_REPERFUSION);
    }
  });
  it('does the same at any time when IVT is not recommended and vessel imaging shows no occlusion', () => {
    const state = at('2026-12-25', '10:00', { note: NONE, decisions: { ivt: 'Not recommended' } });
    expect(flag(state, '190/112')).toBeNull();
    expect(flag(state, '221/100')).toBe(NO_REPERFUSION);
  });
  it('keeps the pre-treatment limit while IVT or EVT is still possible, planned or under review', () => {
    const cases = [
      [at('2026-12-25', '10:00', { note: NONE }), PRE_IVT],
      [at('2026-12-24', '12:00', { note: M1 }), PRE_IVT],
      [at('2026-12-24', '16:00', { note: M1, decisions: { ivt: 'Not recommended' } }), PRE_EVT],
      [at('2026-12-24', '16:00', { decisions: { ivt: 'Not recommended' } }), PRE_EVT],
      // An unknown LKW does not show that 24 h have passed.
      [at('', '', { note: discovered('2026-12-23', '10:00') }), PRE_IVT],
      // Past 24 h EVT can still be open with a proximal occlusion, but no IVT window is, so the limit is EVT's: "at or
      // below 185/110" (ais-2026-73), the same limit and the same words whether the IVT window closed on the clock or the
      // decision was recorded as Not recommended. Until 7.20.0 the time-closed path read "Not below 185/110 (before EVT)"
      // and flagged 185/110 itself; the boundary is in tests/casebar-2026-12-26c.test.jsx.
      ...[['ICA'], ['M1'], ['M2'], ['Basilar']].flatMap(vesselOcclusion => [[at('2026-12-23', '10:00', { note: { vesselOcclusion } }), PRE_EVT], [at('2026-12-23', '10:00', { note: { vesselOcclusion }, decisions: { ivt: 'Not recommended' } }), PRE_EVT]]),
      // IVT can still be open: recognized 4.5 h ago or less (ais-2026-100), sleep midpoint 9 h ago or less (-101), or a
      // DWI–FLAIR mismatch that still lacks its recognition time.
      [at('2026-12-23', '10:00', { note: { discoveryDate: '2026-12-25', discoveryTime: '07:30' } }), PRE_IVT],
      [at('2026-12-23', '10:00', { note: { wakeUpStrokeWorkflow: { sleepMidpoint: '2026-12-25T03:00' } } }), PRE_IVT],
      [at('2026-12-23', '10:00', { note: MRI }), PRE_IVT],
      ...['Recommended', 'Specialist review'].flatMap(decision => [
        [at('2026-12-23', '10:00', { decisions: { ivt: 'Not recommended', evt: decision } }), PRE_EVT],
        [at('2026-12-23', '10:00', { decisions: { ivt: decision } }), PRE_IVT],
        [at('2026-12-25', '10:00', { note: NONE, decisions: { ivt: 'Not recommended', evt: decision } }), PRE_EVT]
      ])
    ];
    cases.forEach(([state, expected], index) => expect(flag(state, '190/112'), `case ${index}`).toBe(expected));
  });
  it('ends it a minute after the last of these windows', () => {
    for (const note of [{ discoveryDate: '2026-12-25', discoveryTime: '07:29' }, { ...MRI, discoveryDate: '2026-12-25', discoveryTime: '07:29' }, { wakeUpStrokeWorkflow: { sleepMidpoint: '2026-12-25T02:59' } }]) expect(flag(at('2026-12-23', '10:00', { note }), '190/112'), JSON.stringify(note)).toBeNull();
  });
});

describe('the case bar holds the dose for the time (06)', () => {
  const dose = (note, patch = {}, now) => summary(ischemic({ ...patch, note }), now).dose;
  const SHOWN = { label: 'TNK', value: '20 mg', detail: '4 mL' };
  const PAST = { value: 'Held', flag: 'caution', detail: 'past 4.5 h', title: 'More than 4.5 h since LKW and no imaging-selected screen met; no dose shown unless the IVT decision is Recommended' };
  const UNKNOWN = { value: 'Held', flag: 'caution', detail: 'onset unknown', title: 'LKW unknown and no imaging-selected screen met; no dose shown unless the IVT decision is Recommended' };
  const TIME = { value: 'Held', flag: 'caution', detail: 'check time', title: 'LKW time is invalid, in the future or ambiguous; no dose shown' };
  it('shows the dose within 4.5 h and holds it after that', () => {
    expect(dose(lkw('2026-12-25', '09:00'))).toEqual(SHOWN);
    expect(dose(lkw('2026-12-25', '07:30'))).toEqual(SHOWN);
    for (const time of [['2026-12-25', '07:29'], ['2026-12-24', '22:00'], ['2026-12-22', '12:00']]) expect(dose(lkw(...time)), time.join(' ')).toMatchObject(PAST);
    expect(dose(lkw('2026-12-24', '22:00'), { drug: 'Alteplase' })).toMatchObject(PAST);
    expect(dose(lkw('2026-12-24', '22:00'), { decisions: { ivt: 'Specialist review' } })).toMatchObject(PAST);
  });
  it('shows it past 4.5 h when IVT is Recommended or an imaging-selected screen is met', () => {
    expect(dose(lkw('2026-12-24', '22:00'), { decisions: { ivt: 'Recommended' } })).toEqual(SHOWN);
    expect(dose({ ...lkw('2026-12-25', '06:00'), ...PERFUSION })).toEqual(SHOWN);
    expect(dose({ ...discovered('2026-12-25', '10:00'), ...MRI })).toEqual(SHOWN);
  });
  it('keeps the hold when that screen is not met', () => {
    // Past 9 h, NIHSS below 4, baseline mRS 2 or core 80 mL is outside EXTEND.
    expect(dose({ ...lkw('2026-12-25', '02:59'), ...PERFUSION })).toMatchObject(PAST);
    expect(dose({ ...lkw('2026-12-25', '06:00'), ...PERFUSION }, { reportedNihss: '3' })).toMatchObject(PAST);
    expect(dose({ ...lkw('2026-12-25', '06:00'), ...PERFUSION, premorbidMRS: '2' })).toMatchObject(PAST);
    expect(dose({ ...lkw('2026-12-25', '06:00'), coreVolume: '80', penumbraVolume: '200' })).toMatchObject(PAST);
    expect(dose(discovered('2026-12-25', '10:00'))).toMatchObject(UNKNOWN);
    // Recognized more than 4.5 h ago, or without a baseline mRS of 0–1, is outside WAKE-UP.
    expect(dose({ ...discovered('2026-12-25', '07:29'), ...MRI })).toMatchObject(UNKNOWN);
    // The IVT line calls the MRI screen met when only the baseline is blank, so the title names the baseline.
    for (const premorbidMRS of ['', '2']) expect(dose({ ...discovered('2026-12-25', '10:00'), ...MRI, premorbidMRS }), `mRS ${premorbidMRS}`).toMatchObject({ ...UNKNOWN, title: 'LKW unknown and the WAKE-UP MRI screen also needs a pre-stroke mRS of 0–1; no dose shown unless the IVT decision is Recommended' });
  });
  it('holds it for a future time, whatever the decision', () => {
    for (const ivt of ['', 'Recommended']) expect(dose(lkw('2026-12-25', '13:00'), { decisions: { ivt } }), ivt).toMatchObject(TIME);
    expect(dose(discovered('2026-12-25', '13:00'))).toMatchObject({ ...TIME, title: TIME.title.replace('LKW', 'Discovery') });
  });
  it('names an earlier hold first and needs a selected agent', () => {
    expect(dose({ ...lkw('2026-12-24', '22:00'), ctHemorrhageStatus: 'present' }).detail).toBe('CT hemorrhage');
    expect(dose({ ...lkw('2026-12-24', '22:00'), lastDOACType: '' }).detail).toBe('anticoagulant not assessed');
    const none = summary(ischemic({ drug: '', note: lkw('2026-12-24', '22:00') }));
    expect(none.dose).toBeNull();
    expect(none.doseNote).toMatch(/^Select the IV thrombolytic/);
  });
  describe('on the day the clocks go back', () => {
    const zone = process.env.TZ;
    beforeAll(() => { process.env.TZ = 'America/Los_Angeles'; });
    afterAll(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
    it('holds it for a repeated hour until the occurrence is chosen', () => {
      const now = Date.parse('2026-11-01T03:00:00-08:00'), note = lkw('2026-11-01', '01:30');
      expect(dose(note, {}, now)).toMatchObject(TIME);
      expect(dose({ ...note, lkwClock: { value: '2026-11-01T01:30', instant: '2026-11-01T09:30:00.000Z' } }, {}, now)).toEqual(SHOWN);
    });
  });
});

describe('an administered dose is checked against the calculated one (09)', () => {
  it.each([
    ['TNK', '50', '25', [12.5, 15]], ['TNK', '80', '2.5', [20, 22.5]], ['Alteplase', '80', '20', [72]],
    // TNK matches either reference (0.25 mg/kg or the US label band), within 10%.
    ['TNK', '80', '20', []], ['TNK', '80', '22.5', []], ['TNK', '80', '18', []], ['TNK', '80', '17.9', [20, 22.5]],
    ['TNK', '120', '25', []], ['Alteplase', '120', '90', []], ['Alteplase', '80', '64.8', []], ['Alteplase', '80', '64.7', [72]],
    // Nothing to compare: no usable weight, no dose, no agent.
    ['TNK', '', '25', []], ['TNK', '900', '25', []], ['TNK', '80', '', []], ['', '80', '20', []]
  ])('%s at %s kg, %s mg given', (drug, weight, dose, differsFrom) => expect(reviewAdministeredDose({ drug, weight, dose })).toEqual({ aboveMax: 0, differsFrom }));
  it('names the maximum first', () => {
    expect(reviewAdministeredDose({ drug: 'TNK', weight: '50', dose: '30' }).aboveMax).toBe(25);
    const above = summary(given({ note: { weight: '50' }, actions: { administeredDose: '30' } }));
    expect(above).toMatchObject({ doseAboveMax: 25, doseOff: '' });
    expect(above.dose.title).toContain('administered dose above the 25 mg maximum');
    expect(above.dose.title).not.toContain('10%');
  });
  it('flags the case bar item and lists it in Encounter', () => {
    const cases = [
      [given({ note: { weight: '50' }, actions: { administeredDose: '25' } }), 'administered dose more than 10% off the calculated 12.5 mg or US-label 15 mg: confirm dose and weight'],
      [given({ drug: 'Alteplase' }), 'administered dose more than 10% off the calculated 72 mg: confirm dose and weight']
    ];
    for (const [state, text] of cases) {
      expect(summary(state).dose).toMatchObject({ flag: 'caution', title: `Recorded administration time; ${text}` });
      expect(openItems(state)).toContain(text);
    }
    const right = given();
    expect(summary(right)).toMatchObject({ doseAboveMax: 0, doseOff: '' });
    expect(summary(right).dose).toMatchObject({ title: 'Recorded administration time', flag: undefined });
    expect(openItems(right).join()).not.toContain('10%');
  });
});

describe('the dose card gives the hold of the case bar (10)', () => {
  const line = state => render(state).match(/Dose calculation: IVT is held \(([^)]*)\); arithmetic only\./)?.[1];
  it.each([
    ['apixaban 14 h ago', { lastDOACType: 'apixaban', lastDOACDose: '2026-12-24T22:00' }, 'safety review'],
    ['unassessed anticoagulant', { lastDOACType: '' }, 'anticoagulant not assessed'],
    ['CT hemorrhage', { ctHemorrhageStatus: 'present' }, 'CT hemorrhage'],
    ['glucose 45 with the item answered No', { glucose: '45', tnkContraindicationChecklist: { lowGlucose: false } }, 'contradicted answer'],
    ['14 h after LKW', lkw('2026-12-24', '22:00'), 'past 4.5 h'],
    ['future LKW', lkw('2026-12-25', '13:00'), 'check time']
  ])('%s', (_, note, reason) => {
    const state = ischemic({ note });
    expect(summary(state).dose).toMatchObject({ value: 'Held', detail: reason });
    expect(line(state)).toBe(reason);
    // The arithmetic itself stays on the card.
    expect(render(state)).toContain('TNK 20 mg · 4 mL at labeled 5 mg/mL');
  });
  it('says that IVT is Not recommended when the bar shows no dose for that reason', () => {
    const DECLINED = 'Dose calculation: the IVT clinician decision is Not recommended; arithmetic only.', declined = { decisions: { ivt: 'Not recommended' } };
    expect(render(ischemic(declined))).toContain(DECLINED);
    expect(summary(ischemic(declined)).dose).toBeNull();
    for (const state of [ischemic(), given(declined), ischemic({ ...declined, note: { weight: '' } })]) expect(render(state)).not.toContain(DECLINED);
  });
  it('is absent without a hold, without a dose and after IVT', () => {
    for (const state of [ischemic(), ischemic({ note: { lastDOACType: '', weight: '' } }), given({ note: { lastDOACType: '' } })]) expect(line(state)).toBeUndefined();
  });
});

describe('the time since IVT on the case bar (12, 18)', () => {
  const recorded = administrationTime => summary(given({ note: lkw('2026-12-24', '08:00'), actions: { administrationTime } }));
  const clock = iso => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  it('says that the 24 h schedule has ended, not that its checks were done', () => {
    expect(recorded('2026-12-24T11:59').window).toEqual({ text: '24 h schedule ended', short: '24 h over', tone: 'neutral' });
    expect(recorded('2026-12-24T12:01').window.text).toMatch(/^Next check /);
  });
  it('dates an administration on another day and leaves one of today as it was', () => {
    const day = new Date('2026-12-24T23:50').toLocaleDateString([], { month: 'short', day: 'numeric' });
    expect(day).toContain('24');
    const yesterday = recorded('2026-12-24T23:50'), today = recorded('2026-12-25T00:10');
    for (const value of [yesterday.dose.value, yesterday.administeredAt]) expect(value).toBe(`${day}, ${clock('2026-12-24T23:50')}`);
    for (const value of [today.dose.value, today.administeredAt]) expect(value).toBe(clock('2026-12-25T00:10'));
  });
});

describe('hypoglycemia below 60 mg/dL (28)', () => {
  const TREAT = 'Glucose below 60 mg/dL: treat hypoglycemia (AHA/ASA 2026, COR 1)', OUTSIDE = 'Glucose outside 50–400 mg/dL';
  it('is flagged from 50 to 59 beside the 50 and 400 IVT limits', () => {
    // Below 50 both hold: the instruction is given first, and the IVT band beside it (7.19.1). The instruction used to
    // be lost there, because the wider band was tested first.
    for (const [glucose, text] of [['49', `${TREAT}. ${OUTSIDE}`], ['50', TREAT], ['59', TREAT], ['60', ''], ['118', ''], ['400', ''], ['401', OUTSIDE], ['', '']]) expect(summary(ischemic({ note: { glucose } })).glucoseFlag, glucose).toBe(text);
    // The IVT limits are unchanged: 55 mg/dL holds nothing.
    expect(summary(ischemic({ note: { glucose: '55' } })).dose.value).toBe('20 mg');
  });
  it('states the class only in acute ischemic stroke, whose guideline gives it', () => {
    for (const patch of [{ note: { diagnosisCategory: 'ich' } }, { context: 'follow-up' }]) expect(summary(ischemic({ ...patch, note: { ...patch.note, glucose: '55' } })).glucoseFlag).toBe('Glucose below 60 mg/dL: treat hypoglycemia');
  });
  it('is shown in the case bar and beside the entry', () => {
    const low = ischemic({ note: { glucose: '55' } });
    expect(bar(low)).toContain(`data-flag="caution" title="${TREAT}"`);
    expect(render(low)).toContain(`${TREAT}.</p>`);
    expect(render(ischemic({ note: { glucose: '45' } }))).toContain(`${OUTSIDE}: correct it and reassess the deficit before any IVT decision.</p>`);
  });
});

describe('the LKW result and its announcement (34, 37, 46)', () => {
  const SENTENCE = 'Remaining time is on the case bar.';
  // The case bar does not print, so the same line carries the bar's own pill for paper instead (PRINT-05,
  // tests/print-2026-12-27.test.jsx). What the clinician reads on screen is the markup without that copy.
  const onScreen = state => render(state).replace(/<!-- -->/g, '').replace(/<span class="print-only">[^<]*<\/span>/g, '').replace(/<span class="screen-only">([^<]*)<\/span>/g, '$1');
  const announced = (state, now) => render(state, now).match(/<span class="sr-only" role="status">([^<]*)<\/span><p class="workspace-result" data-tone="value" role="timer">/)?.[1];
  it('points to the case bar only while the bar counts down', () => {
    for (const note of [{}, lkw('2026-12-25', '02:00'), discovered('2026-12-25', '10:00')]) expect(onScreen(ischemic({ note })), JSON.stringify(note)).toContain(`elapsed. ${SENTENCE}`);
    const silent = [...['ich', 'sah', 'tia', 'cvt', 'mimic', 'other', ''].map(diagnosisCategory => ischemic({ note: { diagnosisCategory } })), ischemic({ context: 'follow-up' }), given(), ischemic({ note: lkw('2026-12-23', '10:00') }), ischemic({ note: discovered('2026-12-25', '07:00') })];
    for (const state of silent) {
      expect(summary(state).window?.text ?? '').not.toMatch(/ in \d/);
      const html = render(state);
      expect(html).toContain(' elapsed.');
      expect(html).not.toContain(SENTENCE);
    }
  });
  it('stops announcing the 4.5 h window once IVT is recorded, and keeps the 24 h message', () => {
    const late = lkw('2026-12-25', '07:50');
    expect(announced(ischemic({ note: late }))).toBe('Under 30 minutes left in the 4.5 h window.');
    expect(announced(given({ note: late }))).toBe('');
    expect(announced(ischemic({ note: lkw('2026-12-25', '07:00') }))).toBe('4.5 h from last known well has passed.');
    expect(announced(given({ note: lkw('2026-12-25', '07:00') }))).toBe('');
    expect(announced(given({ note: lkw('2026-12-24', '11:00') }))).toBe('24 h from last known well has passed.');
  });
  it('treats exactly 4.5 h and exactly 24 h as inside the window, as the IVT screen does', () => {
    const at45 = ischemic({ note: { ...lkw('2026-12-25', '07:30'), disablingDeficit: true, ivtContraindicationsReviewed: true, presentingBP: '160/90', glucose: '118' } });
    expect(summary(at45).window).toEqual({ text: '4.5 h in 0:00', tone: 'caution' });
    expect(announced(at45)).toBe('Under 30 minutes left in the 4.5 h window.');
    expect(summary(at45, NOW + 1000).window.text).toBe('24 h in 19:29');
    expect(announced(at45, NOW + 1000)).toBe('4.5 h from last known well has passed.');
    const at24 = ischemic({ note: lkw('2026-12-24', '12:00') });
    expect(summary(at24).window.text).toBe('24 h in 0:00');
    expect(announced(at24)).toBe('4.5 h from last known well has passed.');
    expect(summary(at24, NOW + 1000).window.text).toBe('>24 h');
    expect(announced(at24, NOW + 1000)).toBe('24 h from last known well has passed.');
    const found = ischemic({ note: discovered('2026-12-25', '07:30') });
    expect(summary(found).window.text).toBe('4.5 h from discovery in 0:00');
    expect(summary(found, NOW + 1000).window.text).toBe('4.5 h from discovery passed');
  });
});

describe('open items beside a recorded administration: time (43, 49)', () => {
  const LATE = 'given more than 4.5 h after LKW and no MRI or perfusion mismatch recorded', CT = 'head CT recorded after the IVT time (confirm the pre-IVT CT time)';
  const items = (note, administrationTime = '2026-12-25T11:00', patch = {}) => openItems(given({ ...patch, note, actions: { administrationTime, ...patch.actions } }));
  it('names IVT past 4.5 h or with LKW unknown when no mismatch is recorded', () => {
    expect(items(lkw('2026-12-25', '06:29'))).toContain(LATE);
    expect(items(lkw('2026-12-25', '06:30'))).not.toContain(LATE);
    expect(items(discovered('2026-12-25', '10:00'))).toContain('given with LKW unknown and no MRI or perfusion mismatch recorded');
  });
  it('accepts a recorded perfusion or DWI–FLAIR mismatch, also when the exam has improved since', () => {
    for (const imaging of [PERFUSION, MRI]) for (const time of [lkw('2026-12-25', '05:00'), discovered('2026-12-25', '10:00')]) expect(items({ ...time, ...imaging }, undefined, { reportedNihss: '1' }).join(), JSON.stringify(time)).not.toContain('mismatch recorded');
    expect(items({ ...lkw('2026-12-25', '05:00'), coreVolume: '10', penumbraVolume: '15' })).toContain(LATE);
  });
  it('names an IVT time before the LKW, the discovery or the head CT', () => {
    expect(items(lkw('2026-12-25', '11:01'))).toContain('IVT time precedes LKW');
    expect(items({ ...lkw('2026-12-25', '08:00'), discoveryDate: '2026-12-25', discoveryTime: '11:01' })).toContain('IVT time precedes symptom discovery');
    const scanned = (ctTime, patch) => items({ ctDate: '2026-12-25', ctTime }, undefined, patch);
    expect(scanned('11:05')).toContain(CT);
    for (const quiet of [scanned('11:00'), scanned('10:30'), scanned('11:05', { context: 'follow-up' }), items({ ...lkw('2026-12-25', '08:00'), discoveryDate: '2026-12-25', discoveryTime: '09:00' })]) expect(quiet.join()).not.toMatch(/precedes|head CT/);
  });
  it('names a discovery before the LKW beside the LKW, outside the closed discovery section', () => {
    const TEXT = 'Discovery precedes LKW; review the recorded dates and times.';
    const html = render(ischemic({ note: { discoveryDate: '2026-12-25', discoveryTime: '09:59' } }));
    expect(html).toContain(TEXT);
    expect(html.indexOf(TEXT)).toBeLessThan(html.indexOf('Discovery / wake-up details'));
    for (const note of [{ discoveryDate: '2026-12-25', discoveryTime: '10:00' }, discovered('2026-12-25', '09:00')]) expect(render(ischemic({ note }))).not.toContain(TEXT);
  });
  it('ignores an LKW kept from before "unknown" was ticked', () => {
    const html = render(given({ note: { ...discovered('2026-12-25', '09:00'), ...lkw('2026-12-25', '11:30'), ...MRI } }));
    expect(html).not.toMatch(/precedes LKW/);
  });
});
