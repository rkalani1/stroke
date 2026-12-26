// Case bar review, 2026-12-26 (findings state-01-frozen-door-clock and casebar-evt-185-110-boundary): the clock the
// pinned bar reads, and the blood-pressure limit before thrombectomy when no thrombolysis was given. Expected values come
// from the entered times and from the recommendations quoted here, not from the implementation. Synthetic data only.
// AHA/ASA 2026 AIS guideline (doi 10.1161/STR.0000000000000513), table 16:
//  ais-2026-72 (COR 1), before IVT: SBP "lowered below 185 mmHg and DBP below 110 mmHg before initiating IVT therapy",
//      so 185/110 itself is not below the limit.
//  ais-2026-73 (COR 2a), "In patients for whom EVT is planned and who have not received IVT": "it is reasonable to
//      maintain BP at or below 185/110 mmHg before the procedure", so 185/110 is at goal. The same sentence is in the
//      app's own BP-targets card (src/reference/expanded-vascular.json, topic acute-bp: "EVT planned without IVT =>
//      At or below 185/110 before the procedure"). Whether thrombolysis was declined or its windows closed on the clock
//      does not change the goal, so neither may change what the bar shows.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import Encounter from '../src/Encounter.jsx';
import { caseSummary } from '../src/components/CaseBar.jsx';
import { newEncounter } from '../src/workspace-state.js';

const NOW = new Date('2026-12-26T12:00:00').getTime();
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, ...patch.note }, actions: { ...s.actions, ...patch.actions }, decisions: { ...s.decisions, ...patch.decisions }, details: { ...s.details, ...patch.details } };
};
const stamp = (date, time) => `${date}T${time}`;
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// ── The 185/110 limit before thrombectomy (casebar-evt-185-110-boundary) ──

// Anterior LVO with thrombectomy still open and no thrombolysis given. Path A leaves the IVT decision not documented and
// lets every thrombolysis window close on the clock (LKW 30 h ago, no discovery time, no sleep midpoint and no DWI-FLAIR
// mismatch recorded); path B records the decision as Not recommended. Both are "EVT planned, no IVT".
const lvoNoIvt = (patch = {}) => make({ nihssSource: 'reported', reportedNihss: '14', ...patch,
  note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', glucose: '120', premorbidMRS: '0', vesselOcclusion: ['M1'], lkwDate: '2026-12-25', lkwTime: '06:00', ...patch.note } });
const PATHS = [['IVT window closed on the clock, no decision recorded', {}], ['IVT clinician decision Not recommended', { decisions: { ivt: 'Not recommended' } }]];
const flag = (state, presentingBP) => caseSummary({ ...state, note: { ...state.note, presentingBP } }, NOW).bpTitle ?? null;
const PRE_EVT = 'Above 185/110 (before EVT without IVT)';
const PRE_IVT = 'Not below 185/110 (pre-IVT)';

describe('185/110 is at goal before thrombectomy without thrombolysis (casebar-evt-185-110-boundary)', () => {
  it('flags neither 185/110 nor 184/110, however thrombolysis became unavailable', () => {
    // Before this fix the time-closed path flagged 185/110 and 184/110 as "Not below 185/110 (before EVT)", contradicting
    // the BP-targets card it links to, while the declined path did not flag them at all.
    for (const [label, patch] of PATHS) for (const bp of ['185/110', '184/110', '185/109', '170/110', '120/70']) {
      expect(flag(lvoNoIvt(patch), bp), `${label} · ${bp}`).toBeNull();
    }
  });
  it('flags anything above the limit, in the same words in both', () => {
    for (const [label, patch] of PATHS) for (const bp of ['186/110', '185/111', '190/112', '186/90']) {
      expect(flag(lvoNoIvt(patch), bp), `${label} · ${bp}`).toBe(PRE_EVT);
    }
  });
  it('keeps the pre-IVT limit, which 185/110 does not meet, while a thrombolysis window is open', () => {
    const open = lvoNoIvt({ note: { lkwDate: '2026-12-26', lkwTime: '10:00' } });
    expect(flag(open, '185/110')).toBe(PRE_IVT);
    expect(flag(open, '184/110')).toBe(PRE_IVT);
    expect(flag(open, '184/109')).toBeNull();
    // A thrombolysis window that is still open past 24 h: symptoms recognized 4.5 h ago or less (ais-2026-100).
    const recognized = lvoNoIvt({ note: { discoveryDate: '2026-12-26', discoveryTime: '09:00' } });
    expect(flag(recognized, '185/110')).toBe(PRE_IVT);
  });
  it('states the same limit in the Encounter as on the bar', () => {
    const render = (patch, presentingBP) => {
      const state = lvoNoIvt(patch);
      return plain(renderToStaticMarkup(<Encounter state={{ ...state, note: { ...state.note, presentingBP } }} update={() => {}} now={NOW} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />));
    };
    for (const [label, patch] of PATHS) {
      // At goal: no phase cue at all. (The pre-thrombolysis dose hold is separate and keeps its own 185/110 rule.)
      for (const cue of [PRE_EVT, PRE_IVT, 'Not below 185/110 (before EVT)']) expect(render(patch, '185/110'), `${label} · ${cue}`).not.toContain(cue);
      expect(render(patch, '186/110'), label).toContain(PRE_EVT);
    }
  });
});

// ── The clock the pinned bar reads (state-01-frozen-door-clock) ──

const door = (state, now = NOW) => caseSummary(state, now).door;
const arrivalOnly = make({ note: { diagnosisCategory: 'ischemic' }, timeline: { arrival: stamp('2026-12-26', '11:58') } });

describe('the case bar reads the clock whenever a value it shows moves with it (state-01)', () => {
  it('reads it for a door clock running from a recorded arrival, the only time entered', () => {
    // The reproduced case: arrival stamped first, the history not yet taken, so no LKW or discovery time exists.
    expect(door(arrivalOnly)).toMatchObject({ label: 'Door', value: '2 min', detail: 'since arrival' });
    expect(door(arrivalOnly, NOW + 70 * 60000)).toMatchObject({ value: '1 h 12 min', detail: 'since arrival' });
    expect(caseSummary(arrivalOnly, NOW).clockRuns).toBe(true);
  });
  it('does not read it for entries no value here is measured from, or while the bar is not shown', () => {
    const measurements = make({ note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', presentingBP: '150/90', glucose: '120' } });
    expect(caseSummary(measurements, NOW)).toMatchObject({ hasData: true, clockRuns: false });
    // A time recorded before anything else: there is no bar to freeze, so nothing has to tick behind it.
    const timeAlone = make({ timeline: { consultStart: stamp('2026-12-26', '11:30') } });
    expect(caseSummary(timeAlone, NOW)).toMatchObject({ hasData: false, clockRuns: false });
  });
  // The invariant the frozen door clock broke: anything the clinician can see change has to keep the clock running.
  const BATTERY = [
    ['nothing entered', newEncounter()],
    ['age alone', make({ note: { age: '70' } })],
    ['measurements without a time', make({ note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', presentingBP: '190/112', glucose: '120' } })],
    ['ED arrival', arrivalOnly],
    ['ED arrival in the future', make({ note: { diagnosisCategory: 'ischemic' }, timeline: { arrival: stamp('2026-12-26', '12:30') } })],
    ['arrival and departure', make({ note: { diagnosisCategory: 'ischemic' }, timeline: { arrival: stamp('2026-12-26', '10:00'), departure: stamp('2026-12-26', '11:00') } })],
    ['consultation started', make({ note: { diagnosisCategory: 'ischemic', age: '70' }, timeline: { consultStart: stamp('2026-12-26', '11:30') } })],
    ['LKW', make({ note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', lkwDate: '2026-12-26', lkwTime: '10:00' }, drug: 'TNK' })],
    ['LKW 30 h ago with an M1 occlusion', lvoNoIvt({ note: { presentingBP: '185/110' } })],
    ['LKW in the future', make({ note: { diagnosisCategory: 'ischemic', age: '70', lkwDate: '2026-12-26', lkwTime: '13:00' } })],
    ['unknown onset with a discovery time', make({ note: { diagnosisCategory: 'ischemic', age: '70', lkwUnknown: true, discoveryDate: '2026-12-26', discoveryTime: '09:00' } })],
    ['unknown onset with nothing else', make({ note: { diagnosisCategory: 'ischemic', age: '70', lkwUnknown: true } })],
    ['sleep midpoint', make({ note: { diagnosisCategory: 'ischemic', age: '70', wakeUpStrokeWorkflow: { sleepMidpoint: stamp('2026-12-26', '03:00') } } })],
    ['last anticoagulant dose', make({ note: { diagnosisCategory: 'ischemic', age: '70', lastDOACType: 'apixaban', lastDOACDose: stamp('2026-12-26', '06:00') }, drug: 'TNK' })],
    ['thrombolysis given', make({ drug: 'TNK', note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', presentingBP: '182/106' }, actions: { administered: true, administrationTime: stamp('2026-12-26', '11:00'), administeredDose: '20', agentConfirmed: 'TNK' } })],
    ['EVT puncture', make({ note: { diagnosisCategory: 'ischemic', age: '70', presentingBP: '186/106', vesselOcclusion: ['M1'], ticiScore: '2b' }, actions: { punctureTime: stamp('2026-12-26', '11:00') }, decisions: { ivt: 'Not recommended', evt: 'Recommended' } })],
    ['reperfusion without a puncture', make({ note: { diagnosisCategory: 'ischemic', age: '70', presentingBP: '150/90', vesselOcclusion: ['ICA'], ticiScore: '3' }, actions: { reperfusionTime: stamp('2026-12-26', '11:30') } })],
    ['consent times alone', make({ note: { diagnosisCategory: 'ischemic', age: '70' }, actions: { consentTime: stamp('2026-12-26', '11:00'), evtConsentTime: stamp('2026-12-26', '11:10') } })],
    ['ICH with a volume', make({ note: { diagnosisCategory: 'ich', age: '70', presentingBP: '190/100' }, gcs: { eye: '4', verbal: '4', motor: '6' }, volume: { a: '4', b: '3', thicknessMm: '5', numSlices: '8' } })]
  ];
  it.each([['a minute', 60000], ['an hour', 3600000], ['25 hours', 25 * 3600000], ['73 hours', 73 * 3600000]])('keeps the clock running wherever the readout changes over %s', (_, ahead) => {
    for (const [label, state] of BATTERY) {
      const shown = caseSummary(state, NOW), later = caseSummary(state, NOW + ahead);
      if (!shown.hasData) continue;
      if (JSON.stringify(shown) !== JSON.stringify(later)) expect(shown.clockRuns, `${label} changes within ${ahead} ms`).toBe(true);
    }
  });
  it('covers both answers, so the invariant is not met by ticking always', () => {
    const answers = BATTERY.map(([, state]) => caseSummary(state, NOW).clockRuns);
    expect(answers).toContain(true);
    expect(answers).toContain(false);
  });
});

// ── The bar on a surface that never renders it again (state-01) ──
// The bar is pinned to every surface, but only the Encounter and Protocols run the app's own clock (src/app.jsx), which
// renders the bar again each second. On Trials, Evidence and the calculators nothing does, so the bar is mounted here on
// its own: what it shows as the clock advances is what those surfaces show.
describe('the pinned bar advances its own clock with no interaction (state-01)', () => {
  const START = Date.parse('2026-12-26T12:00:00Z');
  let browser, page, script;
  beforeAll(async () => {
    const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: {
      resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { flushSync } from 'react-dom';
        import CaseBar from './src/components/CaseBar.jsx';
        const root = createRoot(document.getElementById('root'));
        window.renderBar = state => flushSync(() => root.render(<CaseBar state={state} documentLabel="note" />));
      `
    } });
    script = result.outputFiles[0].text;
    browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
  }, 120000);
  beforeEach(async () => {
    page = await browser.newPage();
    await page.clock.install({ time: new Date(START - 1000) });
    await page.clock.pauseAt(new Date(START));
    await page.setContent('<div id="root"></div>');
    await page.evaluate(() => { window.clockTicks = 0; const interval = window.setInterval; window.setInterval = (fn, ms) => interval(() => { window.clockTicks++; fn(); }, ms); });
    await page.addScriptTag({ content: script });
  });
  afterEach(async () => { await page?.close(); });
  afterAll(async () => { await browser?.close(); });
  const shown = async () => (await page.locator('#root').innerText()).replace(/\s+/g, ' ');
  // The detail follows the value with no space of its own: "Door 2 minsince arrival, Minutes since the recorded ED arrival".
  const doorValue = async () => (await shown()).match(/Door (.*?)since arrival/)?.[1]?.trim() ?? '(no door clock)';
  const render = state => page.evaluate(state => window.renderBar(state), state);

  it('keeps the door clock current while the clinician is elsewhere, and starts no timer when nothing moves', async () => {
    // Door clock only: arrival two minutes ago, no LKW or discovery time yet. The timestamp is built inside the page from
    // the emulated clock, in local time, as the Encounter's own "now" shortcut writes it.
    await page.evaluate(({ state, minutesAgo }) => {
      const pad = value => String(value).padStart(2, '0'), ago = new Date(Date.now() - minutesAgo * 60000);
      const value = `${ago.getFullYear()}-${pad(ago.getMonth() + 1)}-${pad(ago.getDate())}T${pad(ago.getHours())}:${pad(ago.getMinutes())}`;
      window.renderBar({ ...state, timeline: { arrival: value } });
    }, { state: arrivalOnly, minutesAgo: 2 });
    expect(await doorValue()).toBe('2 min');
    await page.clock.fastForward(8 * 60000);
    expect(await doorValue()).toBe('10 min');
    expect(await page.evaluate(() => window.clockTicks)).toBeGreaterThan(0);
    await page.clock.fastForward(62 * 60000);
    expect(await doorValue()).toBe('1 h 12 min');
    // Entries with no running value: the clock is left alone.
    await render(make({ note: { diagnosisCategory: 'ischemic', age: '70', weight: '80', presentingBP: '150/90', glucose: '120' } }));
    const ticks = await page.evaluate(() => window.clockTicks);
    await page.clock.fastForward(30 * 60000);
    expect(await page.evaluate(() => window.clockTicks)).toBe(ticks);
  }, 120000);
});
