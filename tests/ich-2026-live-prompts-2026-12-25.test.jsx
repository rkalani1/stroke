// Acute ICH prompts on the AHA/ASA 2026 ICH guideline (PMID 43202381, doi 10.1161/STR.0000000000000541), 2026-12-25:
// the case bar BP flag, the Encounter neurosurgery list and the ICH score limit. Expected values come from the two AHA
// slide sets for the guideline, not from the implementation. Synthetic data only.
//  4.1 SBP 140–220: 130–140 within 30–60 min of starting treatment (COR 1). Volume ≥30 mL or NIHSS ≥20: same target,
//      COR 2a, no time given. SBP >220, mild–moderate ICH: slower titration to 130–140, or a first drop of <30%, about 160–180 (COR 2a).
//      Figure 2: SBP >220, onset >6 h, volume >30 mL or CKD: more than 1 h. Notes: 130 is the stop-treatment threshold.
//  3.1 Deterioration: repeat CT (COR 2a, C-LD). 4.3 Clinical hydrocephalus: transfer for EVD (COR 1, B-NR).
//  5.1.1, 5.1.3 Lobar 30–80 mL, GCS 5–14, age <80, mRS 0–1, moderate–severe deficit: minimally invasive evacuation within
//      <24–48 h, stereotactically guided craniotomy within 24 h (COR 1). ENRICH (NCT02880878) enrolled age 18–80,
//      NIHSS ≥5, within 24 h.
//  5.1.2 Large IVH, impaired consciousness: EVD (COR 1, B-NR). GCS >3, primary IVH or supratentorial ICH <30 mL: EVD plus thrombolytic
//      within 72 h (COR 2a, B-R).
//  5.1.4 Cerebellar ICH ≥15 mL, deteriorating, brainstem compression or hydrocephalus: urgent evacuation ± EVD (COR 1).
import React from 'react';
import fs from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import CaseBar, { caseSummary } from '../src/components/CaseBar.jsx';
import { QuickReference } from '../src/components/QuickReference.jsx';
import { getClinicalClaim } from '../src/clinical/claim-registry.js';
import { encounterVolume, newEncounter } from '../src/workspace-state.js';

const now = new Date('2026-12-25T12:00:00').getTime();
const make = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, diagnosisCategory: 'ich', ...patch.note }, details: { ...s.details, ...patch.details }, ich: { ...s.ich, ...patch.ich }, gcs: { ...s.gcs, ...patch.gcs }, volume: { ...s.volume, ...patch.volume }, actions: { ...s.actions, ...patch.actions } };
};
const lkw = (lkwDate, lkwTime) => ({ lkwDate, lkwTime });
const gcs = (eye, verbal, motor) => ({ eye: String(eye), verbal: String(verbal), motor: String(motor) });
const reported = nihss => ({ nihssSource: 'reported', reportedNihss: String(nihss) });
// ABC/2 = A × B × (thickness × slices) / 2, in mL.
const slices = (a, b, numSlices) => ({ a: String(a), b: String(b), thicknessMm: '5', numSlices: String(numSlices) });
const ML_BELOW_30 = slices(3.7, 2.7, 12), ML_30 = slices(5, 4, 6), ML_35 = slices(5, 4, 7), ML_80 = slices(8, 5, 8), ML_81 = slices(8.1, 5, 8);
const GIVEN = { drug: 'TNK', actions: { administered: true, administrationTime: '2026-12-25T08:00', agentConfirmed: 'TNK' } };
const escaped = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = html => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const render = patch => renderToStaticMarkup(<Encounter state={make(patch)} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />);

describe('case bar BP flag in acute ICH (AHA/ASA 2026, section 4.1)', () => {
  const withBp = (patch, presentingBP) => make({ ...patch, note: { ...patch.note, presentingBP } });
  const flag = (patch, bp) => caseSummary(withBp(patch, bp), now).bpTitle ?? null;
  const STANDARD = 'ICH: SBP 140–220 → target 130–140 within 30–60 min of starting treatment (AHA/ASA 2026, COR 1), or over more than 1 h with CKD; stop lowering at 130';
  const SLOWER = 'ICH: SBP >220 → lower more slowly: titrate to 130–140, or keep the first drop <30%, to about 160–180 (AHA/ASA 2026, COR 2a for mild–moderate ICH), over more than 1 h';
  const PROTOCOL = 'The example protocol still shows the 2022 range (SBP 150–220: keep 130–150)';
  const PROTOCOL_BELOW_150 = 'The example protocol still shows the 2022 range (SBP 150–220: keep 130–150; SBP <150: no active lowering)';
  const LOCAL_220 = 'Local protocol (SBP ≥220): reduce about 20% (never more than 25%) in the first hour, then gradually to 140–160';
  const BELOW_130 = 'ICH: SBP <130 → stop active lowering; 130 is the stop-treatment threshold in spontaneous ICH (AHA/ASA 2026)';

  it.each([
    ['129/80', BELOW_130], ['130/80', null], ['140/90', null],
    ['141/90', `${STANDARD}. ${PROTOCOL_BELOW_150}`], ['149/90', `${STANDARD}. ${PROTOCOL_BELOW_150}`],
    ['150/90', `${STANDARD}. ${PROTOCOL}`], ['219/110', `${STANDARD}. ${PROTOCOL}`],
    ['220/110', `${STANDARD}. ${LOCAL_220}`], ['221/110', `${SLOWER}. ${LOCAL_220}`], ['260/140', `${SLOWER}. ${LOCAL_220}`]
  ])('at %s', (bp, expected) => expect(flag({}, bp)).toBe(expected));

  it('shows COR 2a on the target, not COR 1 on target and time, from volume 30 mL or NIHSS 20', () => {
    const severe = STANDARD.replace('within 30–60 min of starting treatment (AHA/ASA 2026, COR 1)', '(AHA/ASA 2026, COR 2a at volume ≥30 mL or NIHSS ≥20), within 30–60 min of starting treatment');
    expect(encounterVolume(ML_BELOW_30).rawVolume).toBeCloseTo(29.97, 2);
    expect(encounterVolume(ML_30).rawVolume).toBe(30);
    for (const patch of [{ volume: ML_BELOW_30 }, reported(19)]) expect(flag(patch, '180/90')).toBe(`${STANDARD}. ${PROTOCOL}`);
    for (const patch of [{ volume: ML_30 }, reported(20)]) expect(flag(patch, '180/90')).toBe(`${severe}. ${PROTOCOL}`);
  });

  it('gives the recorded reason for taking more than 1 h: onset more than 6 h ago or volume above 30 mL', () => {
    const slower = (cls, reason) => `ICH: SBP 140–220 → target 130–140 (AHA/ASA 2026, ${cls}), over more than 1 h (${reason}); stop lowering at 130. ${PROTOCOL}`;
    expect(flag({ note: lkw('2026-12-25', '06:00') }, '180/90')).toBe(`${STANDARD}. ${PROTOCOL}`);
    expect(flag({ note: lkw('2026-12-25', '05:59') }, '180/90')).toBe(slower('COR 1', 'LKW >6 h ago'));
    // Unknown LKW: a discovery more than 6 h ago puts the onset further back still; a recent discovery settles nothing.
    const found = discoveryTime => ({ note: { lkwUnknown: true, discoveryDate: '2026-12-25', discoveryTime } });
    expect(flag(found('05:59'), '180/90')).toBe(slower('COR 1', 'discovery >6 h ago'));
    expect(flag(found('11:00'), '180/90')).toBe(`${STANDARD}. ${PROTOCOL}`);
    expect(flag({ volume: ML_35 }, '180/90')).toBe(slower('COR 2a at volume ≥30 mL or NIHSS ≥20', 'volume >30 mL'));
    expect(flag({ volume: ML_35, note: lkw('2026-12-25', '05:00') }, '180/90')).toBe(slower('COR 2a at volume ≥30 mL or NIHSS ≥20', 'LKW >6 h ago, volume >30 mL'));
    // A volume with a unit warning (A entered in millimeters) is not used.
    expect(flag({ volume: slices(50, 4, 7) }, '180/90')).toBe(`${STANDARD}. ${PROTOCOL}`);
  });

  it('says in a post-lytic ICH that the classes are for spontaneous ICH, and does not read the stroke LKW as the ICH onset', () => {
    const given = { ...GIVEN, note: lkw('2026-12-25', '05:00') };
    const scope = 'These classes are for spontaneous, not post-lytic, ICH';
    expect(flag(given, '180/90')).toBe(`${STANDARD}. ${scope}. ${PROTOCOL}`);
    expect(flag(given, '221/110')).toBe(`${SLOWER}. ${scope}. ${LOCAL_220}`);
    // At or below 140 the post-IVT rule applies again.
    expect(flag(given, '140/106')).toBe('Not below the post-IVT limit of 180/105');
    expect(flag(given, '135/80')).toBeNull();
    expect(flag(given, '129/80')).toBe(BELOW_130);
  });

  it('reads the systolic value alone, so a missing diastolic does not hide it', () => {
    // '230' is a stored value without the slash that the two BP fields always write.
    for (const bp of ['230/', '230']) expect(caseSummary(withBp({}, bp), now)).toMatchObject({ bp: '230/—', bpHigh: true, bpTitle: `${SLOWER}. ${LOCAL_220}` });
    for (const bp of ['140/', '140', '/110', '/', '']) expect(caseSummary(withBp({}, bp), now), bp).toMatchObject({ bp: '', bpHigh: false, bpTitle: undefined });
    const bar = renderToStaticMarkup(<CaseBar state={withBp({}, '230/')} documentLabel="note" />);
    // The link's accessible name is its content: label, value, cue and what it opens.
    expect(bar).toMatch(/<a [^>]*href="#\/protocols\/ich\/qr-bp"[^>]*>(?:(?!<\/a>).)*230\/—/);
    expect(bar).toContain(`<span class="sr-only">, ${escaped(`${SLOWER}. ${LOCAL_220}`)}</span></span><span class="sr-only">. Open BP targets</span></a>`);
    expect(render({ note: { presentingBP: '230/' } })).toContain(`<span>${escaped(`${SLOWER}. ${LOCAL_220}`)}</span><a href="#/protocols/ich/qr-bp">BP targets</a>`);
    // Every other upper limit still needs both values.
    for (const bp of ['230/', '230']) expect(caseSummary(withBp({ note: { diagnosisCategory: 'ischemic' } }, bp), now)).toMatchObject({ bp: '', bpHigh: false });
  });

  it('applies to acute ICH only', () => {
    expect(flag({ context: 'follow-up' }, '230/110')).toBeNull();
    expect(flag({ note: { diagnosisCategory: 'sah' } }, '230/110')).toBeNull();
  });

  it('states the same text beside the BP fields and links to the protocol card', () => {
    const html = render({ note: { presentingBP: '196/104' } });
    expect(html).toContain(`<span>${escaped(`${STANDARD}. ${PROTOCOL}`)}</span><a href="#/protocols/ich/qr-bp">BP targets</a>`);
    // A reversed pair asks for a correction instead of a target.
    const reversed = render({ note: { presentingBP: '160/170' } });
    expect(reversed).toContain('Check BP order: systolic should exceed diastolic.');
    expect(reversed).not.toContain('target 130–140');
  });

  it('describes the example protocol as it still reads; update the prompt when the protocol changes', () => {
    const card = plain(renderToStaticMarkup(<QuickReference sub="ich" />));
    expect(card).toContain('Mild–moderate ICH presenting with SBP 150–220: target 140, keep 130–150');
    const protocol = fs.readFileSync(new URL('../src/ProtectedProtocols.jsx', import.meta.url), 'utf8');
    expect(protocol).toContain('Presenting SBP 150-219: target 140 and maintain 130-150. Presenting SBP &ge;220: reduce about 20%, never more than 25%, in the first hour, then gradually reduce to 140-160. Presenting SBP &lt;150: do not actively lower to 140.');
  });
});

describe('Encounter neurosurgery list in acute ICH (AHA/ASA 2026, sections 3.1, 4.3 and 5.1)', () => {
  const triggers = patch => {
    const list = render(patch).match(/<ul class="workspace-trigger-list">(.*?)<\/ul>/s);
    return list ? Object.fromEntries([...list[1].matchAll(/<li><strong>(.*?):<\/strong> (.*?)<\/li>/gs)].map(([, label, text]) => [label, plain(text)])) : {};
  };
  const LOBAR = 'Lobar 30–80 mL';
  const base = { ...reported(12), note: { age: '70', premorbidMRS: '0', ...lkw('2026-12-25', '08:00') }, details: { ichLocation: 'Lobar' }, gcs: gcs(3, 4, 5), volume: ML_35 };
  const lobar = (patch = {}) => triggers({ ...base, ...patch, note: { ...base.note, ...patch.note } })[LOBAR];
  const WITHIN_24 = 'minimally invasive evacuation within 24–48 h of onset, or stereotactically guided craniotomy within 24 h (AHA/ASA 2026, COR 1); discuss with neurosurgery';
  const PAST_24 = 'minimally invasive evacuation within 48 h of onset (AHA/ASA 2026, COR 1; ENRICH enrolled within 24 h); the 24 h craniotomy window has passed; discuss with neurosurgery';

  it('states the 2026 class on each graded line and marks local wording', () => {
    const all = triggers({ details: { ichHydrocephalus: 'yes', ichDeterioration: 'yes', ichMassEffect: 'yes', ichLocation: 'Cerebellar' }, ich: { ivh: true, infratentorial: true }, volume: ML_30 });
    expect(all).toEqual({
      Infratentorial: 'cerebellar ICH with any of volume ≥15 mL, deterioration, brainstem compression or hydrocephalus → urgent evacuation ± EVD (AHA/ASA 2026, COR 1)',
      Hydrocephalus: 'neurosurgery at any size and urgent EVD evaluation (local); if no neurosurgery on site, transfer for EVD (AHA/ASA 2026, COR 1, B-NR)',
      'Neurologic decline': 'neurosurgery at any size (local); repeat CT (AHA/ASA 2026, COR 2a, C-LD)',
      '≥15 mL': 'early neurosurgery and stroke-service evaluation (local)',
      'Mass effect': 'neurosurgery at any size (local)',
      IVH: 'neurosurgery consult at any size (local); EVD for large IVH with impaired consciousness (AHA/ASA 2026, COR 1, B-NR)'
    });
    expect(Object.keys(all)[0]).toBe('Infratentorial');
  });

  it('infratentorial: the evacuation line is for cerebellar ICH, conditional until the location is recorded, never for a brainstem ICH, which gets the transfer line', () => {
    const line = 'with any of volume ≥15 mL, deterioration, brainstem compression or hydrocephalus → urgent evacuation ± EVD (AHA/ASA 2026, COR 1)';
    const at = ichLocation => triggers({ details: { ichLocation }, ich: { infratentorial: true } }).Infratentorial;
    expect(at('Cerebellar')).toBe(`cerebellar ICH ${line}`);
    expect(at('')).toBe(`if cerebellar ${line}`);
    const brainstem = { details: { ichLocation: 'Brainstem' }, ich: { infratentorial: true } };
    // Slides: "In patients with IVH or infratentorial ICH location, transfer to centers with neurosurgical capabilities can be useful".
    expect(triggers(brainstem)).toEqual({ Brainstem: 'transfer to a center with neurosurgical capability can be useful (infratentorial ICH: AHA/ASA 2026, COR 2a, B-NR)' });
    expect(render(brainstem)).toContain('Neurosurgery trigger recorded');
    // Its other triggers stay.
    expect(Object.keys(triggers({ ...brainstem, details: { ...brainstem.details, ichHydrocephalus: 'yes' } }))).toEqual(['Brainstem', 'Hydrocephalus']);
  });

  it('lobar: offers both options to 24 h, then minimally invasive evacuation alone until 48 h', () => {
    expect(lobar()).toBe(WITHIN_24);
    expect(lobar({ note: lkw('2026-12-24', '12:00') })).toBe(WITHIN_24);
    expect(lobar({ note: lkw('2026-12-24', '11:59') })).toBe(PAST_24);
    expect(lobar({ note: lkw('2026-12-23', '12:01') })).toBe(PAST_24);
    expect(lobar({ note: lkw('2026-12-23', '12:00') })).toBeUndefined();
    // The window needs a known LKW.
    expect(lobar({ note: lkw('', '') })).toBeUndefined();
    expect(lobar({ note: { ...lkw('', ''), lkwUnknown: true, discoveryDate: '2026-12-25', discoveryTime: '10:00' } })).toBeUndefined();
  });

  it('lobar: the guideline limit is age <80; at 80 the line names the ENRICH limit too, above 80 it is hidden', () => {
    expect(lobar({ note: { age: '79' } })).toBe(WITHIN_24);
    expect(lobar({ note: { age: '80' } })).toBe(WITHIN_24.replace('COR 1)', 'COR 1 for age <80; ENRICH enrolled to age 80)'));
    expect(lobar({ note: { age: '80', ...lkw('2026-12-24', '06:00') } })).toBe(PAST_24.replace('COR 1; ENRICH enrolled within 24 h)', 'COR 1 for age <80; ENRICH enrolled to age 80 and within 24 h)'));
    for (const age of ['17', '81']) expect(lobar({ note: { age } }), age).toBeUndefined();
  });

  it('lobar: hides when a recorded volume, GCS, mRS or NIHSS is outside the criteria', () => {
    for (const patch of [{ volume: ML_30 }, { volume: ML_80 }, { gcs: gcs(1, 1, 3) }, { gcs: gcs(4, 4, 6) }, { note: { premorbidMRS: '1' } }, reported(5)]) expect(lobar(patch), JSON.stringify(patch)).toBe(WITHIN_24);
    for (const patch of [{ volume: ML_BELOW_30 }, { volume: ML_81 }, { volume: slices(50, 4, 7) }, { gcs: gcs(1, 1, 2) }, { gcs: gcs(4, 5, 6) }, { gcs: {} }, { note: { premorbidMRS: '2' } }, reported(4), { details: { ichLocation: 'Deep' } }]) expect(lobar(patch), JSON.stringify(patch)).toBeUndefined();
  });

  it('lobar: names a missing age, pre-ICH mRS or NIHSS to confirm', () => {
    expect(lobar({ ...reported(''), note: { age: '', premorbidMRS: '' } })).toBe(WITHIN_24.replace('; discuss', '; confirm age <80, pre-ICH mRS 0–1, moderate–severe deficit (NIHSS ≥5 in ENRICH); discuss'));
    expect(lobar({ note: { premorbidMRS: '' } })).toBe(WITHIN_24.replace('; discuss', '; confirm pre-ICH mRS 0–1; discuss'));
  });

  it('IVH: adds the EVD thrombolytic line unless a recorded value is outside its criteria', () => {
    const EVD = 'neurosurgery consult at any size (local); EVD for large IVH with impaired consciousness (AHA/ASA 2026, COR 1, B-NR)';
    const WITH_LYTIC = `${EVD}; if GCS >3 and either primary IVH or supratentorial ICH <30 mL, thrombolytic through the EVD within 72 h of onset is reasonable to lower mortality (COR 2a, B-R)`;
    const ivh = (patch = {}) => triggers({ ...patch, ich: { ivh: true, ...patch.ich } }).IVH;
    for (const patch of [{}, { volume: ML_BELOW_30 }, { gcs: gcs(1, 1, 2) }, { note: lkw('2026-12-22', '12:00') }]) expect(ivh(patch), JSON.stringify(patch)).toBe(WITH_LYTIC);
    for (const patch of [{ volume: ML_30 }, { gcs: gcs(1, 1, 1) }, { ich: { infratentorial: true } }, { details: { ichLocation: 'Brainstem' } }, { note: lkw('2026-12-22', '11:59') }]) expect(ivh(patch), JSON.stringify(patch)).toBe(EVD);
    expect(triggers({ ich: { ivh: false } })).toEqual({});
  });

  it('after a recorded IVT: keeps the consult lines but not the lobar or EVD thrombolytic options, which are for spontaneous ICH', () => {
    const list = triggers({ ...base, ...GIVEN, volume: ML_35, ich: { ivh: true } });
    expect(Object.keys(list)).toEqual(['≥15 mL', 'IVH']);
    expect(triggers({ ...GIVEN, ich: { ivh: true } }).IVH).not.toContain('thrombolytic');
  });

  it('names no 2022 source and keeps the link to the protocol card', () => {
    const html = render({ ...base, ich: { ivh: true } });
    const list = html.match(/<ul class="workspace-trigger-list">.*?<\/ul>/s)[0];
    expect(list).not.toMatch(/2022|postdates/);
    expect(html).toContain('href="#/protocols/ich/qr-ich-surgery">Surgical triggers</a>');
  });
});

describe('ICH score limit (AHA/ASA 2026, sections 6.1 and 6.2)', () => {
  const LABEL = 'AHA/ASA 2026 ICH guideline', URL_2026 = 'https://doi.org/10.1161/STR.0000000000000541';
  it('cites the 2026 guideline, says what was read and keeps the sole-basis warning', () => {
    const claim = getClinicalClaim('prognostic-score-limits');
    expect(claim).toMatchObject({ sourceLabel: LABEL, sourceUrl: URL_2026 });
    expect(claim.sources[0]).toEqual({ label: LABEL, url: URL_2026 });
    expect(claim.text).toContain('it is reasonable to look beyond baseline severity when judging prognosis (AHA/ASA 2026, COR 2a). No score should be the sole basis for an individual prognosis');
    expect(claim.text).not.toMatch(/2022|general framework/);
    expect(claim.reviewScope).toMatch(/two AHA slide sets read December 25, 2026; full text not read\./);
  });
  it('shows that source under the ICH score', () => {
    const html = render({});
    expect(html).toContain(`<a href="${URL_2026}" target="_blank" rel="noopener noreferrer">${LABEL}</a>`);
    expect(html).not.toContain('2022 ICH guideline');
  });
});
