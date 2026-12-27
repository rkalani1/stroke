// One concept, one wording. Each suite states a rule and scans for the other forms, so a new string
// that reintroduces a second form fails here rather than reaching a clinician.
//
// Sources checked on 2026-12-27:
//   mRS grades — the published scale as reproduced in Broderick, Adeoye & Elm, Stroke 2017 Table 1
//     (PMID 28626052, doi:10.1161/STROKEAHA.117.017866), which reprints van Swieten et al., Stroke 1988
//     (PMID 3363593): 0 No symptoms; 1 No significant disability, able to carry out all usual activities
//     despite some symptoms; 2 Slight disability; 3 Moderate disability; 4 Moderately severe disability;
//     5 Severe disability; 6 Dead.
//   GCS responses — the Glasgow Coma Scale owner's structured assessment aid
//     (https://www.glasgowcomascale.org/download-aid/).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import { MRS_OPTIONS, ENTRY_RANGES, entryIssue, weightLimit } from '../src/encounter-inputs.js';
import { MRS_DESCRIPTORS } from '../src/supplementary-calculators.js';
import { GCS_RESPONSES, gcsDocumentation } from '../src/encounter-clinical-review.js';
import { recommendAcuteDAPT, evaluateDAWN, evaluateDEFUSE3, evaluateLargeCoreEVT } from '../src/calculators-extended.js';
import { newEncounter } from '../src/workspace-state.js';

const now = Date.parse('2026-10-01T18:00:00Z');
const renderEncounter = state => renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} />);
const label = grade => MRS_OPTIONS.find(([value]) => value === String(grade))?.[1];

describe('STR-01 the modified Rankin Scale is defined once', () => {
  // Rule: the Baseline mRS select names each grade with the leading clause of the Calculators' mRS
  // descriptor card. That card is the app's cited paraphrase of the published scale, so one wording
  // defines the scale and the Encounter cannot drift from the reference a clinician opens beside it.
  it('names every grade with the first clause of the Calculators descriptor card', () => {
    expect(MRS_DESCRIPTORS).toHaveLength(7);
    for (const [grade, descriptor] of MRS_DESCRIPTORS.entries()) {
      const clause = descriptor.replace(/\s*\([^)]*\)/g, '').replace(/[.;].*$/, '').trim();
      expect(label(grade), `grade ${grade}`).toBe(`${grade} — ${clause}`);
    }
  });

  // The published scale names grades 3-5. Dropping the name leaves a clinician comparing functional
  // phrases with no grade label, and the Calculators card next to it does print the names.
  it('keeps the published severity word on grades 3, 4 and 5', () => {
    expect(label(3)).toContain('Moderate disability');
    expect(label(4)).toContain('Moderately severe disability');
    expect(label(5)).toContain('Severe disability');
  });

  // Grade 1 is "no significant disability DESPITE some symptoms". A label that says only "no significant
  // disability" reads like grade 0, and prestroke mRS 0-1 is the EVT gate the app itself applies.
  it('separates grade 1 from grade 0 by naming the symptoms', () => {
    expect(label(0)).toBe('0 — No symptoms');
    expect(label(1)).toMatch(/[Ss]ymptoms/);
    expect(label(1)).not.toBe('1 — No significant disability');
  });

  // One separator. The GCS selects and the discharge / follow-up mRS selects on this same tab use the
  // em dash; the Baseline mRS select was the only option list using a middle dot.
  it('uses one separator and one unscored label across the whole option list', () => {
    expect(MRS_OPTIONS[0]).toEqual(['', 'Not assessed']);
    for (const [value, text] of MRS_OPTIONS.slice(1)) {
      expect(text, text).toBe(`${value} — ${text.split(' — ')[1]}`);
      expect(text, text).not.toContain('·');
    }
  });

  it('renders those labels in the Baseline mRS select, grade 6 excluded from a baseline', () => {
    const html = renderEncounter(newEncounter());
    const select = html.match(/<select[^>]*id="calc-mrs"[\s\S]*?<\/select>/)?.[0];
    expect(select).toBeTruthy();
    for (const grade of [0, 1, 2, 3, 4, 5]) expect(select).toContain(`>${label(grade)}</option>`);
    expect(select).not.toContain(label(6));
    expect(html).not.toContain('No significant disability</option>');
  });
});

describe('STR-14 a numeric bound is written one way', () => {
  // Rule: an inclusive two-sided bound is printed as low–high, the form the Trials screener's
  // "Treated as unknown: enter a whole number 0–42." already uses and the form the Encounter's own
  // field labels ("Reported NIHSS total (0–42)") use. No second grammar for the same bound.
  const twoSided = Object.entries(ENTRY_RANGES).filter(([, [, max, above]]) => Number.isFinite(max) && !above);

  it('covers the bounds this rule applies to', () => {
    expect(twoSided.map(([key]) => key)).toEqual(['age', 'sbp', 'dbp', 'temperature', 'abcd2', 'aspects', 'reportedNihss']);
  });

  it.each(twoSided)('prints %s as an en-dash range', (key, range) => {
    const message = entryIssue('99999', range);
    expect(message).toMatch(/^Out of range: enter (a whole number )?-?[\d.]+–-?[\d.]+\.$/);
    expect(message).not.toMatch(/\bfrom\b|\bto\b/);
  });

  it('matches the Trials screener wording for the bounds both surfaces check', () => {
    expect(entryIssue('99', ENTRY_RANGES.reportedNihss)).toBe('Out of range: enter a whole number 0–42.');
    expect(entryIssue('999', ENTRY_RANGES.age)).toBe('Out of range: enter 0–120.');
    expect(entryIssue('11', ENTRY_RANGES.aspects)).toBe('Out of range: enter a whole number 0–10.');
  });

  // An excluded lower bound cannot be written as a range, so it keeps its own form; the one-sided
  // messages are unchanged. Pinned so the en-dash rule above is not read as covering them.
  it('leaves the bounds a range cannot express alone', () => {
    expect(entryIssue('0', ENTRY_RANGES.glucose)).toBe('Out of range: enter above 0, up to 2000.');
    expect(entryIssue('0', [0, weightLimit('kg'), 1])).toBe('Out of range: enter above 0, up to 350.');
    expect(entryIssue('-1', ENTRY_RANGES.coreVolume)).toBe('Out of range: enter 0 or more.');
    expect(entryIssue('0', ENTRY_RANGES.numSlices)).toBe('Out of range: enter a whole number of 1 or more.');
  });
});

describe('STR-06 the acute screens print one comparator and one unit', () => {
  // Rule: every string these screens put on the Encounter uses the typographic comparator (≥ / ≤),
  // an en dash between the ends of a numeric range, and a space before a unit ("6 h", not "6h").
  // The DAPT result sits one line from a field label and help text that both already say "≥50%".
  const daptBase = {
    age: 62, anticoagulationExcluded: true, strokeType: 'tia', abcd2: 2, timeFromOnsetH: 6,
    noncardioembolicConfirmed: true, hemorrhageExcluded: true, reperfusionExcluded: true,
    antiplateletContraindicationsReviewed: true, ichRisk: 'reviewed', atherosclerotic: true,
    lvdSymptomatic: true, cyp2c19LOF: false
  };
  // The fields Encounter.jsx renders for each screen; `source` is bibliographic and shown separately.
  const shown = [];
  for (const strokeType of ['tia', 'ischemic']) {
    for (const nihss of [0, 3, 4, 5, 12]) {
      for (const abcd2 of [2, 5]) {
        for (const timeFromOnsetH of [6, 12, 20, 30, 80]) {
          for (const atherosclerotic of [true, false]) {
            for (const cyp2c19LOF of [true, false]) {
              for (const age of [30, 38, 62, 90]) {
                const result = recommendAcuteDAPT({ ...daptBase, strokeType, nihss, abcd2, timeFromOnsetH, atherosclerotic, lvdSymptomatic: atherosclerotic, cyp2c19LOF, age });
                shown.push(...['regimen', 'rationale', 'duration', 'dosing', 'class'].map(key => result[key]).filter(value => typeof value === 'string'));
              }
            }
          }
        }
      }
    }
  }
  for (const timeFromLKWh of [3, 6, 6.5, 8, 13, 20, 26]) {
    for (const aspects of [1, 4, 7]) {
      for (const coreMl of [10, 55, 80, 140]) {
        for (const age of [40, 78, 88]) {
          shown.push(evaluateDAWN({ age, nihss: 12, coreMl, timeFromLKWh }).reason);
          shown.push(evaluateDEFUSE3({ age, nihss: 12, coreMl, hypoperfusedMl: coreMl * 3, timeFromLKWh, aspects }).reason);
          shown.push(evaluateLargeCoreEVT({ age, nihss: 12, aspects, coreMl, timeFromLKWh, premorbidMRS: 1, lvoLocation: 'M1' }).rationale);
        }
      }
    }
  }

  it('builds a corpus wide enough to reach every branch', () => {
    expect(new Set(shown).size).toBeGreaterThan(40);
    expect(shown.every(value => typeof value === 'string')).toBe(true);
  });

  it('never writes an ASCII comparator', () => {
    expect(shown.filter(value => /[<>]=/.test(value))).toEqual([]);
  });

  // The CHANCE-2 dosing line is the one rendered string still joined with hyphens. It is a pinned
  // occurrence in docs/clinical-claim-occurrences.json (dapt-duration-population:src/calculators-extended.js:3),
  // whose excerpt hash gates every edit to a DAPT regimen statement on a recorded clinical disposition,
  // and that file is outside this change. Retyping its dashes needs that disposition first.
  const chance2Dosing = recommendAcuteDAPT({ ...daptBase, abcd2: 5, cyp2c19LOF: true }).dosing;

  it('never joins the ends of a numeric range with a hyphen', () => {
    expect(shown.filter(value => value !== chance2Dosing && /\d\s?-\s?\d/.test(value))).toEqual([]);
  });

  it('leaves only the claim-inventory-pinned CHANCE-2 dosing on hyphens', () => {
    expect(chance2Dosing).toBe('Ticagrelor 180 mg load, then 90 mg BID through day 90 + ASA 75-100 mg daily for the first 21 days only (CHANCE-2: ASA 75-300 mg on day 1, then 75 mg daily on days 2-21)');
    expect(shown.filter(value => /\d\s?-\s?\d/.test(value))).toEqual(shown.filter(value => value === chance2Dosing));
  });

  it('always spaces an hour unit away from its number', () => {
    expect(shown.filter(value => /\dh\b/.test(value))).toEqual([]);
  });

  it('prints the reproduced stenosis-TIA result in those forms', () => {
    const result = recommendAcuteDAPT(daptBase);
    expect(result.rationale).toContain('TIA with symptomatic stenosis ≥50% within 6 h 00 min (ABCD² 2)');
    expect(result.rationale).toContain('THALES enrolled TIA with symptomatic ≥50% stenosis');
    expect(result.dosing).toBe('Ticagrelor 180 mg load, then 90 mg BID + ASA 300–325 mg load then 75–100 mg daily');
  });
});

describe('STR-17 the GCS response descriptors use one spelling', () => {
  // GCS_RESPONSES is the app's own rendering of the owner's aid, not a verbatim copy: the aid prints
  // "Orientated" and "Obey commands" where the app prints "Oriented" and "Obeys commands". House style
  // is therefore US English, and "Localising" was the one British form left in an app-authored label.
  const descriptors = Object.values(GCS_RESPONSES).flat();

  it('leaves no -ise / -ising / -isation form in any response', () => {
    expect(descriptors.filter(text => /\w+is(e|es|ed|ing|ation)\b/i.test(text))).toEqual([]);
  });

  it('keeps the two adjacent grade-5 responses in the same spelling', () => {
    expect(GCS_RESPONSES.verbal[4]).toBe('Oriented');
    expect(GCS_RESPONSES.motor[4]).toBe('Localizing');
  });

  it('carries that spelling into the select and the documented line', () => {
    expect(renderEncounter(newEncounter())).toContain('5 — Localizing');
    expect(gcsDocumentation({ eye: '4', verbal: '5', motor: '5' })).toContain('motor: Localizing');
  });
});
