// One form per concept in the trial profiles and the screener's own wording (STR-04, STR-07, STR-08,
// STR-09, STR-11, STR-12, STR-13, STR-16). These are scans, not pinned strings: each states the rule the
// app follows, so a new profile or a reworded label is checked by the same rule as the 24 stored ones.
//
// House forms, chosen because they are what the app already uses almost everywhere:
//   comparator   no space before the number — "≤24 h", "≥18", "<9 months" (654 of 762 ≤/≥ in src/)
//   hour unit    "N h", not "Nh" and not "N hours" (611 "N h" against 252 "N hours" in app-authored src/)
//   day/month    spelled out — "N days", "N months" (283 "N days" against 8 "N d"; 183 "N months", 0 "N mo")
//   range        unspaced en dash — "4.5–24 h" (dates keep their hyphens)
//   threshold    the symbol, not the words, when the same profile also states it as a symbol
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import {
  EXCLUSION_ITEMS, ONSET_PRESETS, STUDY_FACTS, buildScreenerParams, createInitialScreenerState,
  evaluateTrialEligibility, onsetSummary, pendingText
} from '../src/evidence/screener-eval.js';
import { CATEGORY_LABELS, PHASE_LABELS, eligibilityTables } from '../src/evidence/eligibilityTables.js';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
const evaluate = (acronym, state) => evaluateTrialEligibility(trial(acronym), buildScreenerParams({ ...createInitialScreenerState(), ...state }));

// Every string a profile can show: the stored record carries no code, so this is its whole display text.
function profileStrings(record) {
  const out = [];
  (function walk(node, path) {
    if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${path}[${i}]`));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    else if (typeof node === 'string') out.push([path, node]);
  })(record, '');
  return out;
}
const ALL_STRINGS = screenerTrials.flatMap(record => profileStrings(record).map(([path, text]) => [`${record.acronym} ${path}`, text]));
// A date is not a range: 2026-12-25 keeps its hyphens.
const withoutDates = text => text.replace(/\d{4}-\d{2}(?:-\d{2})?/g, 'DATE');

describe('comparators (STR-07, STR-08, STR-12, STR-16)', () => {
  const spaced = text => withoutDates(text).match(/[≤≥<>] +\d[^,;)]{0,24}/g) || [];
  it('never put a space between the symbol and the number in a stored profile', () => {
    expect(ALL_STRINGS.filter(([, text]) => spaced(text).length).map(([where, text]) => `${where}: ${spaced(text)}`)).toEqual([]);
  });
  it('never put a space between the symbol and the number in the screener\'s own labels', () => {
    const labels = [...EXCLUSION_ITEMS.map(item => item.label), ...Object.values(STUDY_FACTS).flat().map(([, label]) => label)];
    expect(labels.filter(label => spaced(label).length)).toEqual([]);
  });
  it('never put a space between the symbol and the number in a generated confirm line', () => {
    expect(pendingText({ field: 'age', operator: '>=', value: 18 })).toBe('Confirm age ≥18');
    expect(pendingText({ field: 'onsetHours', operator: '<=', value: 24 })).toBe('Confirm hours from LKW ≤24');
    const generated = screenerTrials.flatMap(record => (record.eligibility?.criteria || []).concat(record.eligibility?.exclusions || []).map(pendingText));
    expect(generated.filter(line => spaced(line).length)).toEqual([]);
  });
  it('states "life expectancy below N" one way wherever it appears', () => {
    const lines = [...ALL_STRINGS.map(([, text]) => text), ...EXCLUSION_ITEMS.map(item => item.label)].filter(text => /life expectancy/i.test(text));
    expect(lines.length).toBeGreaterThan(8);
    expect(lines.filter(text => /life expectancy (?:under|below|of less than|less than)/i.test(text))).toEqual([]);
  });
});

describe('numeric ranges (STR-11)', () => {
  const hyphenRanges = text => withoutDates(text).match(/(?<![\d.])\d+(?:\.\d+)?-\d+(?:\.\d+)?(?!\.?\d)/g) || [];
  it('use the en dash everywhere in a stored profile, including the confirm lists', () => {
    expect(ALL_STRINGS.filter(([, text]) => hyphenRanges(text).length).map(([where, text]) => `${where}: ${hyphenRanges(text)}`)).toEqual([]);
  });
  it('keeps MR-PICS, TELE-REHAB-2 and VERIFY on one separator inside each profile', () => {
    for (const acronym of ['MR-PICS', 'TELE-REHAB-2', 'VERIFY']) {
      const texts = profileStrings(trial(acronym)).map(([, text]) => text);
      expect(texts.filter(text => hyphenRanges(text).length), acronym).toEqual([]);
      expect(texts.some(text => /\d–\d/.test(text)), acronym).toBe(true);
    }
  });
});

describe('the enrollment window the card prints (STR-07)', () => {
  const unit = text => (/\d\s?hours\b/.test(text) ? 'hours' : null) ?? (/\d\s?h\b/.test(text) ? 'h' : null);
  it('abbreviates the hour the same way in the window chip and the summary beneath it', () => {
    const disagree = screenerTrials.filter(record => {
      const chip = unit(record.enrollmentWindowText), summary = unit(record.conciseBedsideSummary);
      return chip && summary && chip !== summary;
    }).map(record => `${record.acronym}: "${record.enrollmentWindowText}" vs "${record.conciseBedsideSummary}"`);
    expect(disagree).toEqual([]);
  });
  it('never writes "hours" and "h" in one chip', () => {
    expect(screenerTrials.filter(r => /\bhours\b/.test(r.enrollmentWindowText) && /\d\sh\b/.test(r.enrollmentWindowText)).map(r => r.acronym)).toEqual([]);
  });
  it('writes the hour as "N h" in every chip that gives one', () => {
    const chips = screenerTrials.map(r => r.enrollmentWindowText).filter(text => /\d\s?h(ours)?\b/.test(text));
    expect(chips.length).toBeGreaterThan(8);
    expect(chips.filter(text => /\bhours\b/.test(text) || /\dh\b/.test(text))).toEqual([]);
  });
});

describe('the time-since-LKW buttons (STR-13)', () => {
  it('speak the app\'s own time vocabulary', () => {
    expect(ONSET_PRESETS.map(preset => preset.name)).toEqual(['<4.5 h', '4.5–24 h', '24 h–7 days', '7–30 days', '30–180 days', '>6 months']);
  });
  it('use no unspaced unit, no spaced dash and no unit the rest of the app does not use', () => {
    for (const { name } of ONSET_PRESETS) {
      expect(name, `${name}: unit runs into the number`).not.toMatch(/\d(h|d|mo|wk)\b/);
      expect(name, `${name}: spaced en dash`).not.toMatch(/ – | - /);
      expect(name, `${name}: space after the comparator`).not.toMatch(/[<>≤≥] /);
      expect(name, `${name}: abbreviated day or month`).not.toMatch(/\b(d|mo|wk)\b/);
    }
  });
  it('prints the band the clinician pressed, in the band\'s own words', () => {
    const band = ONSET_PRESETS[2];
    expect(onsetSummary({ ...createInitialScreenerState(), onsetVal: band.val, onsetUnit: band.unit, onsetRangeHours: band.rangeHours }))
      .toBe('24 h–7 days from LKW (selected range)');
  });
});

describe('the exclusion tick-list and the profile it is checked against (STR-04)', () => {
  // Content words only: the tick-box is a noun phrase and the profile line may be a sentence, so a
  // difference in grammar is allowed. Identical content words in the same order mean one criterion
  // written twice — and then the two must be the same string, or the clinician has to work out whether
  // "malformation" and "vascular malformation" (or "oxygen" and "supplemental oxygen") mean the same.
  const STOP = new Set('a an the of or and to in on for at is was has have with by that as per its'.split(' '));
  const words = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w && !STOP.has(w));
  const sameWords = (a, b) => a.length === b.length && a.every((w, i) => w === b[i]);
  it('states a criterion in the stored profile\'s words wherever it states the same words', () => {
    const differ = [];
    let pairs = 0;
    for (const item of EXCLUSION_ITEMS) for (const acronym of item.trials) {
      for (const line of trial(acronym).exactExclusionCriteria) {
        if (!sameWords(words(item.label), words(line))) continue;
        pairs += 1;
        if (item.label !== line) differ.push(`${item.id} [${acronym}]\n  tick-box: ${item.label}\n  profile:  ${line}`);
      }
    }
    expect(pairs).toBeGreaterThanOrEqual(14);
    expect(differ).toEqual([]);
  });
  it('keeps the four SCOUTS-3 and TELE-REHAB-2 criteria the registry record settles', () => {
    // NCT06722755 exclusions 4, 5 and 7 and NCT06682429: "supplemental oxygen", "vascular malformations",
    // "use of positive airway pressure", and botulinum toxin to the paretic arm.
    const label = id => EXCLUSION_ITEMS.find(item => item.id === id).label;
    expect(label('exTrach')).toBe('Mechanical ventilation, tracheostomy, or supplemental oxygen >4 L/min');
    expect(label('exSecondaryIchOrSah')).toBe('Stroke related to tumor, vascular malformation, or SAH');
    expect(label('exCpapUse14d')).toBe('Positive airway pressure use (e.g., CPAP) within 14 days before the stroke');
    expect(label('exBotoxVns3m')).toBe('Botulinum toxin to the paretic arm received in the prior 3 months or expected by the 8-month visit');
    for (const id of ['exTrach', 'exSecondaryIchOrSah', 'exCpapUse14d']) {
      expect(trial('SCOUTS-3').exactExclusionCriteria, id).toContain(label(id));
    }
    expect(trial('TELE-REHAB-2').exactExclusionCriteria).toContain(label('exBotoxVns3m'));
  });
});

describe('the one control that answers the presentation window for STEP and TESTED (STR-12)', () => {
  const CONTROL = STUDY_FACTS.ischemic.find(([key]) => key === 'presentedWithin24h');
  it('is offered to both studies under one label', () => {
    expect(CONTROL[3]).toEqual(['STEP', 'TESTED']);
    expect(CONTROL[1]).toBe('Presented to the study hospital ≤24 h from LKW');
  });
  it('names the same place in every STEP and TESTED line', () => {
    const texts = [...profileStrings(trial('STEP')), ...profileStrings(trial('TESTED'))]
      .filter(([path]) => !path.startsWith('sourceGaps')).map(([, text]) => text);
    expect(texts.filter(text => /enrolling hospital/.test(text))).toEqual([]);
    expect(texts.filter(text => /study hospital/.test(text)).length).toBeGreaterThanOrEqual(8);
  });
  it('labels the branch the control satisfies with the control\'s own words', () => {
    const base = { classification: 'ischemic', onsetVal: 30, onsetUnit: 'hours', presentedWithin24h: true };
    for (const acronym of ['STEP', 'TESTED']) {
      expect(evaluate(acronym, { ...base, age: 70, vessel: 'ica_m1', preMrs: acronym === 'STEP' ? 2 : 3, nihss: 4, minutePresentationNihss: 9, aspects: 6 }).matchedCriteria, acronym)
        .toContain(CONTROL[1]);
    }
  });
  it('keeps the registry\'s own word for STEP in the source-gap note', () => {
    expect(trial('STEP').sourceGaps.join(' ')).toMatch(/CT\.gov requires presentation to the enrolling hospital/);
  });
});

describe('a threshold stated twice in one profile (STR-16)', () => {
  it('is stated as a symbol both times, never once in words', () => {
    const twins = [];
    for (const record of screenerTrials) {
      const blob = profileStrings(record).map(([, text]) => text).join(' || ');
      for (const [, number, unit] of blob.matchAll(/at least (\d+(?:\.\d+)?)\s*([A-Za-z%]+)/gi)) {
        if (new RegExp(`≥\\s*${number}\\s*${unit}`, 'i').test(blob)) twins.push(`${record.acronym}: "at least ${number} ${unit}" and "≥${number} ${unit}"`);
      }
    }
    expect([...new Set(twins)]).toEqual([]);
  });
  it('gives MR-PICS one 6-month threshold across chip, summary, criterion and confirm line', () => {
    const record = trial('MR-PICS');
    expect(record.enrollmentWindowText).toBe('≥6 months');
    expect(record.conciseBedsideSummary).toContain('stroke ≥6 months prior');
    expect(record.exactInclusionCriteria).toContain('History of ischemic cortical stroke ≥6 months prior');
    expect(profileStrings(record).filter(([, text]) => /at least 6|6 or more months/i.test(text))).toEqual([]);
  });
  it('gives SCOUTS-3 one length-of-stay threshold and ReMEDy2 one post-thrombolysis threshold', () => {
    expect(profileStrings(trial('SCOUTS-3')).filter(([, text]) => /at least 5 nights/i.test(text))).toEqual([]);
    expect(trial('SCOUTS-3').eligibility.criteria.find(c => c.field === 'rehab').pendingLabel)
      .toBe('Confirm inpatient rehabilitation placement and anticipated length of stay ≥5 nights');
    expect(trial('ReMEDy2').exactInclusionCriteria.join(' ')).toContain('<4-point improvement ≥6 h after it');
  });
});

describe('the phase groups in Trials > Tables (STR-09)', () => {
  it('names a group the same way on screen and in the table\'s accessible name', async () => {
    // PhaseTable renders PHASE_DISPLAY as the heading and table.title as the aria-label; if the two
    // phase maps drift, a screen-reader user hears a different name for the table than its heading.
    const jsx = await readFile(new URL('../src/components/EligibilityTables.jsx', import.meta.url), 'utf8');
    const display = Object.fromEntries([...jsx.matchAll(/(acute|inpatient|outpatient): '([^']+)'/g)].map(m => [m[1], m[2]]));
    expect(display).toEqual(PHASE_LABELS);
  });
  it('builds every group title from the category and phase labels', () => {
    for (const table of eligibilityTables) expect(table.title).toBe(`${CATEGORY_LABELS[table.category]} — ${PHASE_LABELS[table.phase]}`);
  });
  it('writes the six group names in sentence case', () => {
    const names = [...Object.values(PHASE_LABELS), ...Object.values(CATEGORY_LABELS), ...eligibilityTables.map(table => table.title)];
    expect(names.length).toBe(11);
    for (const name of names) {
      // Every word after the first of a clause is lower case, apart from acronyms such as ICH.
      const offenders = name.split(/[ (]+/).slice(1).filter(word => /^[A-Z][a-z]/.test(word) && !/^(Acute|Inpatient|Outpatient)$/.test(word));
      expect(offenders, name).toEqual([]);
    }
  });
});

describe('the hour abbreviation in the screener\'s own lines (STR-07, STR-13)', () => {
  it('never runs the unit into the number', () => {
    const run = text => (text.replace(/presentedWithin24h/g, '').match(/\d(?:h|hrs?|mo|wk)\b/g) || []);
    expect(ALL_STRINGS.filter(([, text]) => run(text).length).map(([where, text]) => `${where}: ${run(text)}`)).toEqual([]);
    expect([...EXCLUSION_ITEMS.map(i => i.label), ...ONSET_PRESETS.map(p => p.name)].filter(text => run(text).length)).toEqual([]);
  });
});
