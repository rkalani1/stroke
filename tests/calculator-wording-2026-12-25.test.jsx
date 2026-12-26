// Calculator and score wording, 2026-12-25. No score, threshold or dose changed. Sources: NIHSS items as reproduced in Basagni,
// BMC Neurol 2021 (PMC8653531); DOAC interactions and weight in Table 13 of the 2023 ACC/AHA AF guideline (PMC11104284);
// clarithromycin in PMC6885504; SITS-MOST sICH in PMC2990864 and PMC4663413 ("or earlier if clinically indicated"); AHA/ASA 2026
// AIS from the stored transcription.
import React from 'react';
import fs from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { nihssKeyboardOption } from '../src/encounter-inputs.js';
import { recommendAcuteDAPT } from '../src/calculators-extended.js';
import { EVT_2026_RECOMMENDATIONS, checkReviewedDOACLabel, mapReviewedEVT2026 } from '../src/supplementary-calculators-extra.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { reviewedCalculatorText } from '../src/calculator-utilities.js';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';
import { encounterNihss, newEncounter } from '../src/workspace-state.js';

const NOW = new Date('2026-12-25T12:00:00').getTime();
const encounter = ({ note, ...patch } = {}) => { const base = newEncounter(); return { ...base, ...patch, note: { ...base.note, ...note } }; };
const render = state => renderToStaticMarkup(<Encounter state={state} update={() => {}} now={NOW} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />);
const definition = id => calculatorDefinitions.find(item => item.id === id);
const YES_NO = [true, false];

describe('NIHSS answers', () => {
  const option = (id, score) => NIHSS_ITEMS.find(item => item.id === id).options.find(text => text.endsWith(`(${score})`));
  it('name extinction, blindness and total gaze palsy where the scale scores them', () => {
    expect(option('extinction', 1)).toMatch(/extinction to bilateral stimulation in one modality/);
    expect(option('extinction', 2)).toMatch(/extinction to more than one modality/);
    expect(option('visual', 3)).toMatch(/blind from any cause/);
    expect(option('best_gaze', 2)).toMatch(/total gaze palsy/);
  });

  it('count only in today’s wording: an Encounter kept by another version is discarded whole, so no earlier text is mapped', () => {
    const nihss = Object.fromEntries(NIHSS_ITEMS.map(item => [item.id, item.options[0]]));
    expect(encounterNihss({ nihss })).toMatchObject({ complete: true, total: 0 });
    for (const [id, earlier] of [['extinction', 'No neglect (0)'], ['visual', 'Bilateral hemianopia (3)'], ['best_gaze', 'Forced deviation (2)']]) expect(encounterNihss({ nihss: { ...nihss, [id]: earlier } }), id).toMatchObject({ complete: false, total: null });
  });
  it('are still picked by typing the score', () => {
    for (const item of NIHSS_ITEMS) for (const text of item.options) expect(nihssKeyboardOption(item, /\((.+)\)$/.exec(text)[1].slice(0, 1))).toBe(text);
  });
});

describe('DOAC label dose check', () => {
  const base = { afConfirmed: true, age: '70', weight: '80', crcl: '70', creatinine: '1.0', dialysis: false, labelInteraction: true };
  const check = patch => checkReviewedDOACLabel({ ...base, ...patch });
  it('exempts clarithromycin from the apixaban interaction', () => {
    expect(check({ doac: 'apixaban' })).toEqual({ category: '2.5 mg twice daily', detail: expect.stringContaining('does not apply to clarithromycin') });
    expect(check({ doac: 'apixaban', age: '85', weight: '55' })).toEqual({ category: 'Avoid coadministration', detail: expect.stringMatching(/does not apply to clarithromycin$/) });
    expect(check({ doac: 'apixaban', labelInteraction: false }).detail).not.toContain('clarithromycin');
  });
  it('shows a rivaroxaban or edoxaban dose with what the interaction answer means, and never changes that dose', () => {
    for (const doac of ['rivaroxaban', 'edoxaban']) for (const crcl of ['10', '15', '30', '50', '51', '79.9', '80', '95', '96']) for (const dialysis of YES_NO)
      expect(check({ doac, crcl, dialysis }).category, `${doac} ${crcl}`).toBe(check({ doac, crcl, dialysis, labelInteraction: false }).category);
    for (const crcl of ['10', '15', '50', '51', '79.9', '80']) {
      const { detail } = check({ doac: 'rivaroxaban', crcl });
      expect(detail, crcl).toContain('interaction not applied to this dose: avoid with combined P-gp and strong CYP3A4 inhibitors (e.g. ketoconazole, ritonavir)');
      expect(detail.includes('and at this CrCl with moderate ones (e.g. erythromycin)'), crcl).toBe(Number(crcl) >= 15 && Number(crcl) < 80);
    }
    expect(check({ doac: 'edoxaban' }).detail).toContain('no AF dose change for P-gp inhibitors');
    for (const doac of ['rivaroxaban', 'edoxaban']) expect(check({ doac, labelInteraction: false }).detail).not.toContain('inhibitor');
  });
  it('applies the 30–50 rule for dabigatran at CrCl 30 and does not call the entered combination one to avoid', () => {
    expect(check({ doac: 'dabigatran', crcl: '30' })).toEqual({ category: '75 mg twice daily', detail: 'CrCl 30–50 mL/min with dronedarone or systemic ketoconazole' });
    expect(check({ doac: 'dabigatran', crcl: '30', labelInteraction: false }).detail).toContain('avoid with any P-gp inhibitor');
    expect(check({ doac: 'dabigatran', crcl: '29.9' }).category).toBe('Avoid coadministration');
  });
  it('says in the question that inducers are not checked, and in its limits what to avoid and which CrCl to enter, with the source', () => {
    const { fields, limits, reviewScope } = definition('doac-label');
    expect(reviewScope).toMatch(/notes: 2023 ACC\/AHA\/ACCP\/HRS AF guideline, Table 13; clarithromycin with apixaban: Garonzik et al\./);
    expect(fields.find(field => field.key === 'labelInteraction').label).toBe("Interacting drug named in this label's dose section (enzyme inducers are not checked)");
    expect(limits).toContain('Cockcroft–Gault CrCl (actual weight, not adjusted)');
    expect(limits).toMatch(/Not checked: enzyme inducers \(avoid rifampin with all four; avoid carbamazepine, phenytoin and St\. John's wort with apixaban, dabigatran and rivaroxaban\)/);
    expect(limits).toMatch(/liver disease \(avoid all four in Child-Pugh C; in Child-Pugh B avoid rivaroxaban and, per its U\.S\. label, edoxaban\)/);
  });
  it('has its weight rule beside the adjusted-weight CrCl', () => {
    // (140 − 70) × 120 / (72 × 1.8) = 64.8; IBW 50 + 2.3 × (170 / 2.54 − 60) = 65.9 kg, adjusted 87.6 kg: 47.3. Rivaroxaban 20 or 15 mg.
    const html = render(encounter({ note: { age: '70', sex: 'M', weight: '120', heightCm: '170', creatinine: '1.8' } }));
    expect(html).toContain('Cockcroft–Gault 64.8 mL/min · adjusted weight 47.3 mL/min (DOAC doses use actual weight)');
    expect(render(encounter({ note: { age: '70', sex: 'M', weight: '120', creatinine: '1.8' } }))).not.toContain('DOAC doses use actual weight');
  });
});

describe('AHA/ASA 2026 citations', () => {
  it('give the EVT recommendations by the guideline’s own table and number', () => {
    const stored = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../src/guidelines/ais-2026.json', import.meta.url), 'utf8')).recommendations.map(rec => [rec.id, rec]));
    for (const rec of EVT_2026_RECOMMENDATIONS) {
      const input = { evtSite: rec.site, evtTime: rec.time === 'late' ? 'late' : 'early', evtMrs: rec.mrs?.[0] ?? '0-1', evtNihss: String(rec.nihss?.[0] ?? 6), evtAspects: String(rec.aspects?.[0] ?? 8), evtUnder80: true, evtMassEffect: false };
      const { matches, detail } = mapReviewedEVT2026(input), { sourceSection, sourceRecommendationNumber } = stored[rec.id];
      expect(matches).toEqual([rec.id]);
      expect(detail).toBe(`${sourceSection.replace('table-', 'Table ')}, recommendation ${sourceRecommendationNumber} (COR ${rec.cor}, LOE ${rec.loe})`);
    }
    expect(definition('evt-2026').sourceLabel).toContain('Table 25 (recommendations 1–8) and Table 26 (1–2)');
  });
});

describe('copied results', () => {
  it('end a Heidelberg result with one period and give SITS-MOST its scan and NIHSS comparison', () => {
    const copied = answers => reviewedCalculatorText({ note: {}, supplementary: { 'heidelberg-bleeding': answers } }, definition('heidelberg-bleeding')).split('\n')[0];
    for (const [hbcClass] of definition('heidelberg-bleeding').fields[0].options) for (const hbcNihss4 of YES_NO) for (const hbcItem2 of YES_NO) for (const hbcIntervention of YES_NO) for (const hbcOtherCause of YES_NO)
      expect(copied({ hbcClass, hbcNihss4, hbcItem2, hbcIntervention, hbcOtherCause })).toMatch(/[^.]\.$/);
    expect(copied({ hbcClass: '2', hbcNihss4: true, hbcItem2: false, hbcIntervention: false, hbcOtherCause: false })).toMatch(/SITS-MOST sICH if on the 22–36 h scan \(or earlier if clinically indicated\) and NIHSS is worse by ≥4 from baseline or the lowest score to 24 h\.$/);
  });
  it('name the populations, units and sources of the TIA, AF, SAH and mTICI worksheets', () => {
    expect(definition('canadian-tia').limits).toContain('7,607 patients with TIA or minor stroke');
    expect(definition('chadsva').fields.find(field => field.key === 'strokeTia').label).toBe('Prior stroke, TIA or arterial thromboembolism (+2)');
    // 2023 ACC/AHA AF guideline, Figure 11: "excessive alcohol intake (8 units/week)".
    expect(definition('has-bled').fields.find(field => field.key === 'alcohol').label).toBe('Excess alcohol: ≥8 units/week (+1)');
    // Any IVH (PMC2820121) or IVH in both lateral ventricles (PMC4556224); the original table could not be reopened.
    expect(definition('modified-fisher').limits).toContain('Some reports count IVH only when both lateral ventricles hold blood.');
    // The descriptors follow Goyal's table, which grades exactly half as 2b; the consensus (Zaidat, Stroke 2013)
    // words 2b as "more than half", so the label cites both and says which one the worksheet shows.
    expect(definition('mtici').sourceLabel).toMatch(/Goyal .*2b as ≥50% of the territory; Zaidat et al\., Stroke 2013 words it as more than half/);
  });
});

describe('acute DAPT screen', () => {
  const complete = { age: 65, strokeType: 'ischemic', nihss: 2, timeFromOnsetH: 6, noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true, antiplateletContraindicationsReviewed: true, anticoagulationExcluded: true, atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false, ichRisk: 'reviewed' };
  const screen = patch => recommendAcuteDAPT({ ...complete, ...patch });
  const at = hours => { const time = new Date(NOW - hours * 3600000), pad = value => String(value).padStart(2, '0'); return { lkwDate: `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`, lkwTime: `${pad(time.getHours())}:${pad(time.getMinutes())}` }; };
  const stroke = ({ nihss = '2', hours = 6, note, dapt, ...patch } = {}) => encounter({ nihssSource: 'reported', reportedNihss: nihss, decisions: { ivt: 'Not recommended', evt: 'Not recommended' },
    dapt: { anticoagulationReview: 'none', reperfusionExcluded: true, noncardioembolicConfirmed: true, antiplateletContraindicationsReviewed: true, atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false, ichRisk: 'reviewed', ...dapt },
    note: { diagnosisCategory: 'ischemic', age: '65', lastDOACType: 'none', ctHemorrhageStatus: 'absent', ...at(hours), ...note }, ...patch });
  const FOLLOWED_BY = 'COR 1, LOE A (AHA/ASA 2026 AIS): DAPT with loading dose within 24 h for 21 days, then single antiplatelet therapy.';

  it('gives every regimen its class and level, and what follows 21 days', () => {
    let regimens = 0;
    for (const strokeType of ['ischemic', 'tia']) for (const nihss of [0, 3, 4, 5, 6]) for (const abcd2 of [0, 4, 7]) for (const age of [18, 34, 39, 65, 81]) for (const timeFromOnsetH of [6, 20, 30, 72]) for (const atherosclerotic of YES_NO) for (const lvdSymptomatic of YES_NO) for (const cyp2c19LOF of YES_NO) {
      const result = screen({ strokeType, nihss, abcd2, age, timeFromOnsetH, atherosclerotic, lvdSymptomatic, cyp2c19LOF });
      if (!result.duration) continue;
      regimens += 1;
      expect(result.class).toMatch(/^COR (1, LOE A|2a, LOE B-R|2b, LOE B-R) \(AHA\/ASA 2026 AIS\)/);
      if (result.class.startsWith('COR 1')) expect(result.class).toMatch(/then single antiplatelet therapy$/);
      if (result.regimen.includes('CHANCE-2')) expect(result.class).toMatch(/^COR 2b.*: aspirin for 21 days, then ticagrelor alone$/);
    }
    expect(regimens).toBeGreaterThan(500);
  });
  it('shows the class with the regimen in the Encounter', () => {
    expect(render(stroke())).toContain(FOLLOWED_BY);
    expect(render(stroke({ dapt: { cyp2c19LOF: true } }))).toContain('COR 2b, LOE B-R (AHA/ASA 2026 AIS): aspirin for 21 days, then ticagrelor alone.');
    expect(render(stroke({ nihss: '12' }))).not.toContain('Modeled screen not met');
  });

  const ASPIRIN = 'Aspirin within 48 h of onset is recommended for ischemic stroke unless contraindicated (AHA/ASA 2026, COR 1).';
  it('adds aspirin within 48 h to an ischemic stroke that meets no DAPT branch', () => {
    for (const timeFromOnsetH of [0, 12, 47.9, 48]) expect(screen({ nihss: 12, timeFromOnsetH }).rationale.endsWith(` ${ASPIRIN}`), String(timeFromOnsetH)).toBe(true);
    for (const patch of [{ nihss: 12, timeFromOnsetH: 48.1 }, { strokeType: 'tia', abcd2: 2 }, {}, { nihss: 12, ichRisk: 'high' }]) expect(screen(patch).rationale).not.toContain('Aspirin within 48 h');
    for (const gate of ['hemorrhageExcluded', 'reperfusionExcluded', 'noncardioembolicConfirmed', 'antiplateletContraindicationsReviewed', 'anticoagulationExcluded']) for (const value of [false, undefined])
      expect(screen({ nihss: 12, [gate]: value }).rationale, gate).not.toContain('Aspirin within 48 h');
  });
  it('never adds it in the Encounter past 48 h, after IVT or EVT, with hemorrhage or with a bleeding concern', () => {
    const given = { administered: true, administrationTime: `${at(4).lkwDate}T${at(4).lkwTime}` };
    const actions = patch => ({ ...newEncounter().actions, ...patch });
    expect(render(stroke({ nihss: '12' }))).toContain(ASPIRIN);
    for (const state of [stroke({ nihss: '12', drug: 'TNK', actions: actions(given) }), stroke({ nihss: '12', actions: actions({ punctureTime: given.administrationTime }) }), stroke({ nihss: '12', decisions: { ivt: 'Recommended', evt: 'Not recommended' } }),
      stroke({ nihss: '12', note: { ctHemorrhageStatus: 'present' } }), stroke({ nihss: '12', note: { ctHemorrhageStatus: 'uncertain' } }), stroke({ nihss: '12', note: { tnkContraindicationChecklist: { currentICH: true } } }), stroke({ nihss: '12', hours: 49 })])
      expect(render(state)).not.toContain('Aspirin within 48 h');
  });
});

describe('calculators listed in the Encounter', () => {
  const listed = (diagnosisCategory, context = 'acute') => /<nav aria-label="Encounter calculators">.*?<\/nav>/.exec(render(encounter({ context, note: { diagnosisCategory } })))[0];
  it('link the EVT recommendation map for acute ischemic stroke and the Canadian TIA Score for TIA', () => {
    const map = '<a href="#/tools/evt-2026">EVT recommendation map</a>', score = '<a href="#/tools/canadian-tia">Canadian TIA Score</a>';
    expect(listed('ischemic')).toContain(map);
    expect(listed('tia')).toContain(score);
    for (const other of [listed('ischemic', 'follow-up'), listed('ich'), listed('sah'), listed('')]) { expect(other).not.toContain(map); expect(other).not.toContain(score); }
    for (const id of ['evt-2026', 'canadian-tia']) expect(parseWorkspaceRoute(`#/tools/${id}`)).toEqual({ surface: 'tools', tool: id });
  });
});
