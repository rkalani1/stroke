// Round-3 Trials fixes, 2026-10-22. Registry expectations quote the ClinicalTrials.gov
// records re-read on 2026-10-22 (full eligibility text via the registry API); display
// expectations follow the screener's own definitions (tri-state, unknown stays unknown,
// the copied summary matches the screen). None are copied from implementation output.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import React from 'react';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import {
  buildScreenerParams, createInitialScreenerState, evaluateAll, evaluateTrialEligibility, EXCLUSION_ITEMS, refinerItems, STUDY_FACTS, toConfirm
} from '../src/evidence/screener-eval.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';
import { SEARCH_TRIALS } from '../src/components/QuickSearch.jsx';
import { renderToStaticMarkup } from 'react-dom/server';
import { ExclusionRefiner } from '../src/components/TrialScreener.jsx';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
const S = patch => ({ ...createInitialScreenerState(), ...patch });
const evaluate = (acronym, patch) => evaluateTrialEligibility(trial(acronym), buildScreenerParams(S(patch)));
const item = id => EXCLUSION_ITEMS.find(entry => entry.id === id);

describe('ASPIRE atrial flutter can be answered (trials-code#1)', () => {
  // NCT03907046 inclusion: "Non-valvular AF (defined as atrial fibrillation or atrial flutter), documented by
  // electrocardiography or a physician-confirmed history of prior AF"; randomization 14–180 days after ICH onset.
  const facts = { classification: 'ich', onsetVal: 30, onsetUnit: 'days', age: 70,
    exclusions: { exPriorIch12m: false, exClearAnticoagulationIndication: false, exClearAntiplateletIndication: false } };
  it('offers the fact on the ICH screen, read by ASPIRE', () => {
    expect(STUDY_FACTS.ich.find(([key]) => key === 'afOrFlutterHistory')?.[3]).toEqual(['ASPIRE']);
    expect(STUDY_FACTS.ischemic.some(([key]) => key === 'afOrFlutterHistory')).toBe(false);
  });
  it('flutter without AF reaches a potential match; neither AF nor flutter does not meet', () => {
    expect(evaluate('ASPIRE', { ...facts, afibHistory: false, afOrFlutterHistory: true }).completeness).toBe('potential-match');
    const neither = evaluate('ASPIRE', { ...facts, afibHistory: false, afOrFlutterHistory: false });
    expect(neither.status).toBe('excluded');
    expect(neither.exclusionReasons).toContain('Requires documented non-valvular atrial fibrillation or flutter');
    // Documented AF still establishes the broader criterion when flutter is not answered.
    expect(evaluate('ASPIRE', { ...facts, afibHistory: true }).completeness).toBe('potential-match');
  });
  it('prints the answer in the copied summary', () => {
    expect(evaluateAll(S({ ...facts, afOrFlutterHistory: true })).briefingNote).toContain('non-valvular AF or atrial flutter: Yes');
  });
});

describe('MR-PICS reports only what was answered (trials-code#3)', () => {
  // NCT06506279: "Levels of hemiparesis that warrant surgical intervention (upper limb impairment)"; UEFM 25–45.
  it('does not claim unilateral weakness from a generic upper-limb deficit', () => {
    const r = evaluate('MR-PICS', { classification: 'ischemic', onsetVal: 8, onsetUnit: 'months', age: 60, currentMrs: 3, ueWeakness: true, availability_54w: true,
      exclusions: { exTherapeuticAnticoagulation: false, exHistoryDvtPe: false, exSeizures: false, exSpontaneousHemorrhagicStroke: false, exPregnancy: false, exMrPicsCommunication: false } });
    expect(r.completeness).toBe('potential-match');
    expect(r.matchedCriteria).toContain('Upper-limb motor deficit recorded (confirm unilateral hemiparesis and UEFM 25–45)');
    expect(r.matchedCriteria.join(' ')).not.toContain('Unilateral upper extremity weakness confirmed');
  });
});

describe('the copied summary reports only exclusion answers the refiner shows (trials-code#4)', () => {
  // Checked on SISTER's thrombolysis item until SISTER left the catalog (2026-11-01); MINUTE is now the
  // only study asking the shared secondary-cause item.
  it('drops an answer once its only study is excluded by timing, and restores it when the study returns', () => {
    const label = 'Suspected secondary cause for ICH (vascular malformation incl. cavernous malformation or AVM, aneurysm, neoplasm, hemorrhagic transformation of an infarct, venous infarct)';
    const at = hours => S({ classification: 'ich', onsetVal: hours, onsetUnit: 'hours', exclusions: { exSecondaryIch: true } });
    expect(refinerItems(at(10)).map(i => i.id)).toContain('exSecondaryIch');
    expect(evaluateAll(at(10)).briefingNote).toContain(`Exclusions recorded: ${label}: present`);
    // MINUTE (the item's only study) is outside ≤16 h at 30 h, so the refiner no longer asks.
    expect(refinerItems(at(30)).map(i => i.id)).not.toContain('exSecondaryIch');
    expect(evaluateAll(at(30)).briefingNote).not.toContain(label);
    expect(refinerItems(at(15)).map(i => i.id)).toContain('exSecondaryIch');
  });
});

describe('global search finds trials by condition and synonym (e2e#1)', () => {
  const index = buildSearchIndex({ trials: SEARCH_TRIALS });
  const trials = query => searchIndex(index, query, Infinity).filter(r => r.group === 'Trials').map(r => r.title);
  it.each([
    // NCT03907046 conditions: Intracerebral Hemorrhage, Atrial Fibrillation; interventions apixaban vs aspirin.
    ['atrial fibrillation', 'ASPIRE'], ['ICH atrial fibrillation', 'ASPIRE'], ['apixaban ICH', 'ASPIRE'],
    // NCT06722755 conditions include "OSA - Obstructive Sleep Apnea".
    ['sleep apnea', 'SCOUTS-3'], ['OSA', 'SCOUTS-3'], ['atrial fibrillation', 'INTERCEPT']
  ])('"%s" lists %s', (query, acronym) => expect(trials(query)).toContain(acronym));
  it('opens the chosen study in the database', () => {
    expect(searchIndex(index, 'INTERCEPT').find(r => r.group === 'Trials').href).toBe('#/trials/database?q=INTERCEPT');
  });
});

describe('registry wording re-read on 2026-10-22', () => {
  // The SISTER wording checks (reperfusion candidacy, bleeding-risk exclusions, MRI ASPECTS ≥7, NIHSS 4–5)
  // left with SISTER on 2026-11-01; TESTED keeps the MRI ASPECTS check, in the prompts and the copied summary.
  it('TESTED asks for the MRI ASPECTS threshold', () => {
    // TESTED (NCT05911568): "CT ... ASPECT score ≥3 or MRI ASPECT score ≥4".
    expect(toConfirm(evaluate('TESTED', { classification: 'ischemic', aspects: 3 }))).toContain('If ASPECTS was scored on MRI (DWI), confirm MRI ASPECTS ≥4');
    const note = evaluateAll(S({ classification: 'ischemic', onsetVal: 10, age: 60, nihss: 8, aspects: 8, preMrs: 3 })).briefingNote;
    expect(note).toContain('If ASPECTS was scored on MRI (DWI), confirm MRI ASPECTS ≥4');
  });

  it('STEP reads presentation to the study hospital, not hours at screening (NCT06289985)', () => {
    // EVT expansion domain inclusion 3: "Presentation to enrolling hospital within 24 hours of last known well/stroke onset".
    // The app says "study hospital" throughout, because one control answers this for both STEP and TESTED
    // (TESTED's own registry inclusion 3 reads "study hospital"); STEP's sourceGaps keeps the registry's word.
    const facts = { classification: 'ischemic', onsetVal: 24.5, age: 70, nihss: 3, vessel: 'ica_m1', aspects: 9, preMrs: 0 };
    const presented = evaluate('STEP', { ...facts, presentedWithin24h: true });
    expect(presented.status).not.toBe('excluded');
    expect(presented.matchedCriteria).toContain('Presented to the study hospital ≤24 h from LKW');
    expect(evaluate('STEP', { ...facts, presentedWithin24h: false }).exclusionReasons).toContain('Did not present to the study hospital within 24 h of LKW');
    const unknown = evaluate('STEP', facts);
    expect([unknown.status, unknown.completeness]).toEqual(['pending', 'insufficient-information']);
    expect(toConfirm(unknown)).toContain('Confirm presentation to the study hospital ≤24 h from LKW');
    // Puncture ≤2 h from qualifying imaging stays a to-confirm item whatever the timing.
    expect(toConfirm(unknown)).toContain('Confirm arterial puncture can start ≤2 h from qualifying CTA/MRA or CTP/MRP imaging and the occlusion is not suspected to be chronic');
    expect(STUDY_FACTS.ischemic.find(([key]) => key === 'presentedWithin24h')[3]).toEqual(['STEP', 'TESTED']);
    // Within 24 h at screening still meets the timing criterion without the presentation fact.
    expect(evaluate('STEP', { ...facts, onsetVal: 3 }).matchedCriteria).toContain('Within 24 h of LKW at screening (so presented ≤24 h)');
  });

  it('INTERCEPT does not call a TIA imaging-positive before imaging is entered (NCT05723926 inclusion 2)', () => {
    expect(evaluate('INTERCEPT', { classification: 'tia' }).matchedCriteria).toContain('Ischemic stroke or TIA classification selected (positive neuroimaging still required)');
  });

  it('STEP ICAD, ASPIRE prior ICH, SCOUTS-3 PAP and VERIFY paretic side follow the registry wording', () => {
    // STEP: "Known or high suspicion for underlying intracranial atherosclerotic disease (ICAD)".
    expect(item('exSuspectedIcad').label).toBe('Known or highly suspected underlying intracranial atherosclerosis (ICAD) at the occlusion');
    // ASPIRE: "History of earlier ICH within 12 months preceding index event".
    expect(item('exPriorIch12m').label).toBe('Earlier ICH within the 12 months before the index ICH');
    const aspire = trial('ASPIRE').eligibility.exclusions.find(e => e.field === 'exPriorIch12m');
    expect(aspire.pendingLabel).toBe('Confirm no earlier ICH within the 12 months before the index ICH');
    expect(aspire.error).toBe('Excludes an earlier ICH within the 12 months before the index ICH');
    // SCOUTS-3 exclusion 5: "Use of positive airway pressure within 14 days prior to stroke".
    expect(item('exCpapUse14d').label).toBe('Positive airway pressure use (e.g., CPAP) within 14 days before the stroke');
    expect(trial('SCOUTS-3').eligibility.exclusions.find(e => e.field === 'exCpapUse14d').pendingLabel).toBe('Confirm no positive airway pressure use (CPAP or other PAP) within 14 days before the stroke');
    // VERIFY exclusion 1: "UE injury or conditions on paretic side that limited use prior to the stroke".
    expect(item('exPriorUeCondition').label).toBe('Prior paretic-side upper extremity condition limiting use');
    expect(trial('VERIFY').exactExclusionCriteria[0]).toBe('Upper extremity injury or condition on the paretic side that limited use before the stroke');
    // TELE-REHAB-2 exclusion 9 ("a separate stroke occurred within 30 days prior to the index stroke") is not limited to symptomatic strokes;
    // the second verification gave VERIFY's symptomatic-only exclusion 6 its own item.
    expect(item('exRecentStroke30d').label).toBe('Separate stroke within the 30 days before the index stroke');
  });

  it('SCOUTS-3 tests for OSA itself and keeps its history and pneumocephalus exclusions (NCT06722755)', () => {
    // Description: patients "will be recruited upon IPR admission ... and tested for OSA through a simple, portable cardiorespiratory study".
    const t = trial('SCOUTS-3');
    expect(t.conciseBedsideSummary).toMatch(/at inpatient rehabilitation admission: tests for obstructive sleep apnea \(OSA\), then randomizes those with OSA/);
    expect(t.conciseBedsideSummary).toMatch(/Known OSA is not required; positive airway pressure use within 14 days before the stroke excludes/);
    // Exclusions 6 and 11: "History of pneumothorax, bullous emphysema ..."; "... CSF leak or pneumocephalus within past 3 months".
    const confirm = toConfirm(evaluate('SCOUTS-3', { classification: 'ich' })).join(' ');
    expect(confirm).toMatch(/no history of pneumothorax or bullous emphysema/);
    expect(confirm).toMatch(/known or possible CSF leak or pneumocephalus/);
  });

  it('SATURN asks its own secondary-cause question, and a cause recorded for MINUTE rules it out too (NCT03936361 exclusion 1)', () => {
    const facts = { classification: 'ich', onsetVal: 3, onsetUnit: 'days', ichLocation: 'lobar', age: 72, statin: true, preMrs: 1 };
    // MINUTE's item names only causes that SATURN also excludes; SATURN's adds trauma, so "absent" leaves its question open.
    expect(evaluate('SATURN', { ...facts, exclusions: { exSecondaryIch: true } }).exclusionReasons).toEqual(['Excludes a suspected secondary cause for the qualifying ICH']);
    expect(toConfirm(evaluate('SATURN', { ...facts, exclusions: { exSecondaryIch: false } })).join(' ')).toMatch(/no suspected secondary cause for the qualifying ICH/);
    expect(evaluate('SATURN', { ...facts, exclusions: { exSaturnSecondaryCause: true } }).exclusionReasons).toContain('Excludes a suspected secondary cause for the qualifying ICH');
    expect(item('exSecondaryIch').trials).not.toContain('SATURN');
    expect(refinerItems(S(facts)).map(i => i.id)).toContain('exSaturnSecondaryCause');
  });

  it('MR-PICS lists every remaining registry exclusion and the 90-day assessment window (NCT06506279)', () => {
    const confirm = toConfirm(evaluate('MR-PICS', { classification: 'ischemic' })).join(' ');
    for (const re of [/cardiac morbidity judged an increased safety risk/, /major active neurological, psychiatric or medical comorbidity/, /active infection requiring antimicrobial therapy/,
      /inability to take part in the study rehabilitation/, /assessed within 90 days before implantation/]) expect(confirm).toMatch(re);
  });
});

describe('further checks of the round-3 fixes', () => {
  it('asks only SATURN\'s own secondary-cause question once MINUTE is out of its window', () => {
    const ids = refinerItems(S({ classification: 'ich', onsetVal: 3, onsetUnit: 'days' })).map(i => i.id);
    expect(ids).toContain('exSaturnSecondaryCause');
    expect(ids).not.toContain('exSecondaryIch');
  });
  it('counts only the shown refiner answers as present', () => {
    const html = renderToStaticMarkup(<ExclusionRefiner items={[item('exPregnancy')]} checked={{ exPregnancy: true, exTandem: true }} onToggle={() => {}} onClear={() => {}} />);
    expect(html).toContain('>1 present<');
  });
});

describe('global-search pick in a browser', () => {
  let browser, page, script, css;
  beforeAll(async () => {
    css = await readFile(new URL('../tailwind.css', import.meta.url), 'utf8');
    const result = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: {
      resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
        import React, { useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import Trials from './src/Trials.jsx';
        function Harness() {
          const [sub, setSub] = useState('screener');
          window.setSub = setSub;
          return <Trials sub={sub} onNavigate={setSub} active />;
        }
        createRoot(document.getElementById('root')).render(<Harness />);
      ` } });
    script = result.outputFiles[0].text;
    browser = await chromium.launch();
  });
  afterAll(async () => { await browser?.close(); });
  const open = async () => {
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.clock.install({ time: new Date(2026, 9, 22, 12) });
    await page.setContent('<div id="root"></div>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
  };

  it('shows the study chosen in global search even when an earlier database search hid it (e2e#3)', async () => {
    await open();
    try {
      await page.evaluate(() => window.setSub('database'));
      await page.getByLabel('Search acronym, name or NCT number in the study database').fill('STEP');
      expect(await page.locator('#trials-database-panel article[data-trial="INTERCEPT"]').count()).toBe(0);
      await page.evaluate(() => { location.hash = '#/trials/database?q=INTERCEPT'; });
      await page.locator('#trials-database-panel article[data-trial="INTERCEPT"]').waitFor();
      expect(await page.getByLabel('Search acronym, name or NCT number in the study database').inputValue()).toBe('INTERCEPT');
      expect(await page.locator('#trials-database-panel article').evaluateAll(cards => cards.map(c => c.dataset.trial))).toEqual(['INTERCEPT']);
    } finally { await page.close(); }
  }, 30000);
});
