// AHA 2026 EVT map, ICH location import and tool names, 2026-12-25 (task-flow audit 11, 14, 27).
// The EVT criteria are written out here from the stored recommendation text (ais-2026-114 to -123), not read from
// the module's table; the ICH location mapping compares the Encounter's list with the Trials screener's.
import React from 'react';
import fs from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import SupplementaryCalculators from '../src/components/SupplementaryCalculators.jsx';
import { TrialScreener } from '../src/components/TrialScreener.jsx';
import { acuteTrialMatches } from '../src/components/AcuteTrialPrompt.jsx';
import { mapReviewedEVT2026 } from '../src/supplementary-calculators-extra.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { ENCOUNTER_TOOLS, calculatorProgress, matchesCalculatorSearch } from '../src/calculator-utilities.js';
import { buildSearchIndex, groupResults, searchIndex } from '../src/quick-search-index.js';
import { ENCOUNTER_DETAIL_GROUPS } from '../src/encounter-details.js';
import { newEncounter } from '../src/workspace-state.js';
import * as evaluation from '../src/evidence/screener-eval.js';
import * as prefill from '../src/evidence/screener-prefill.js';
import { readClinicalReference } from '../scripts/reference-data.mjs';

const { createInitialScreenerState: fresh, evaluateAll } = evaluation;
const { answerFacts, applyEncounterPrefill, importChanged, screenerPrefillFromEncounter } = prefill;
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

describe('AHA 2026 EVT map over every input', () => {
  const NO_MATCH = 'No 2026 EVT recommendation matches';
  // [class, criteria read as time, mRS, NIHSS, ASPECTS, then age and mass effect]
  const STATED = {
    'ais-2026-114': ['1', i => i.site === 'proximal' && i.time === 'early' && i.mrs === '0-1' && i.nihss >= 6 && i.aspects >= 3],
    'ais-2026-115': ['1', i => i.site === 'proximal' && i.time === 'late' && i.mrs === '0-1' && i.nihss >= 6 && i.aspects >= 6],
    'ais-2026-116': ['1', i => i.site === 'proximal' && i.time === 'late' && i.mrs === '0-1' && i.nihss >= 6 && i.aspects >= 3 && i.aspects <= 5 && i.under80 && !i.massEffect],
    'ais-2026-117': ['2a', i => i.site === 'proximal' && i.time === 'early' && i.mrs === '0-1' && i.nihss >= 6 && i.aspects <= 2 && i.under80 && !i.massEffect],
    'ais-2026-118': ['2a', i => i.site === 'proximal' && i.time === 'early' && i.mrs === '2' && i.nihss >= 6 && i.aspects >= 6],
    'ais-2026-119': ['2b', i => i.site === 'proximal' && i.time === 'early' && i.mrs === '3-4' && i.nihss >= 6 && i.aspects >= 6],
    'ais-2026-120': ['2a', i => i.site === 'dominantM2' && i.time === 'early' && i.mrs === '0-1' && i.nihss >= 6 && i.aspects >= 6],
    'ais-2026-121': ['3: No Benefit', i => i.site === 'medium'],
    'ais-2026-122': ['1', i => i.site === 'basilar' && i.time !== 'beyond' && i.mrs === '0-1' && i.nihss >= 10 && i.aspects >= 6],
    'ais-2026-123': ['2b', i => i.site === 'basilar' && i.time !== 'beyond' && i.mrs === '0-1' && i.nihss >= 6 && i.nihss <= 9 && i.aspects >= 6]
  };
  const inputs = [];
  for (const site of ['proximal', 'dominantM2', 'medium', 'basilar']) for (const time of ['early', 'late', 'beyond']) for (const mrs of ['0-1', '2', '3-4', '5'])
    for (let nihss = 0; nihss <= 42; nihss += 1) for (let aspects = 0; aspects <= 10; aspects += 1) inputs.push({ site, time, mrs, nihss, aspects });
  const worksheet = (i, under80, massEffect) => ({ evtSite: i.site, evtTime: i.time, evtMrs: i.mrs, evtNihss: String(i.nihss), evtAspects: String(i.aspects), evtUnder80: under80, evtMassEffect: massEffect });
  const answerOf = result => `${result.category} | ${result.matches.join()}`;
  const rules = Object.entries(STATED), YES_NO = [true, false];
  // The stated answer for each pair of age and mass-effect answers.
  const statedAnswers = i => new Map(YES_NO.flatMap(under80 => YES_NO.map(massEffect => {
    const hits = rules.filter(([, [, applies]]) => applies({ ...i, under80, massEffect }));
    return [`${under80} ${massEffect}`, `${hits.map(([, [cor]]) => `COR ${cor}`).join(' / ') || NO_MATCH} | ${hits.map(([id]) => id).join()}`];
  })));

  it('answers all 90,816 complete worksheets by the stated criteria', () => {
    const wrong = inputs.flatMap(i => [...statedAnswers(i)].filter(([both, answer]) => answerOf(mapReviewedEVT2026(worksheet(i, ...both.split(' ').map(value => value === 'true')))) !== answer).map(([both]) => ({ ...i, both })));
    expect(inputs).toHaveLength(90816 / 4);
    expect(wrong.slice(0, 5)).toEqual([]);
  }, 30000);
  it('waits for age or mass effect exactly when the missing answer can change the recommendation', () => {
    const wrong = [], asked = new Set();
    const settled = value => value === undefined ? YES_NO : [value];
    for (const i of inputs) {
      const answers = statedAnswers(i), outputs = new Set();
      for (const under80 of [undefined, ...YES_NO]) for (const massEffect of [undefined, ...YES_NO]) {
        const possible = new Set(settled(under80).flatMap(age => settled(massEffect).map(effect => answers.get(`${age} ${effect}`))));
        const result = mapReviewedEVT2026(worksheet(i, under80, massEffect));
        if (result ? possible.size > 1 || answerOf(result) !== [...possible][0] : possible.size < 2) wrong.push({ ...i, under80, massEffect });
        if (result) outputs.add(JSON.stringify(result)); else asked.add(`${i.site} ${i.time} mRS ${i.mrs} ASPECTS ${i.aspects}`);
      }
      // Where the two items cannot matter, they do not even change the wording.
      if (new Set(answers.values()).size === 1 && outputs.size !== 1) wrong.push(i);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect([...asked]).toEqual(['proximal early mRS 0-1 ASPECTS 0', 'proximal early mRS 0-1 ASPECTS 1', 'proximal early mRS 0-1 ASPECTS 2', 'proximal late mRS 0-1 ASPECTS 3', 'proximal late mRS 0-1 ASPECTS 4', 'proximal late mRS 0-1 ASPECTS 5']);
  }, 30000);

  // The recommendations a no-match names, each read back from its wording alone.
  const TIME = { '≤6 h': time => time === 'early', '>6–24 h': time => time === 'late', '≤24 h': time => time !== 'beyond' };
  const inRange = text => { const [, from, low, high] = /(?:≥(\d+)|(\d+)–(\d+))$/.exec(text); return value => from ? value >= Number(from) : value >= Number(low) && value <= Number(high); };
  const parse = text => {
    const [, criteria, cor] = /^(.+) \(COR (.+)\)$/.exec(text), [time, nihss, mrs, aspects, ...rest] = criteria.split(', ');
    const inTime = TIME[time], severity = inRange(nihss), extent = inRange(aspects), REST = { 'age <80': (under80, massEffect) => under80, 'no significant mass effect': (under80, massEffect) => !massEffect };
    return { cor, criteria, unmet: i => [inTime(i.time), severity(i.nihss), mrs === `mRS ${i.mrs.replace('-', '–')}`, extent(i.aspects)].filter(met => !met).length, rest: (under80, massEffect) => rest.every(item => REST[item](under80, massEffect)) };
  };
  const listed = i => { const result = mapReviewedEVT2026(worksheet(i, false, true)); return result.category === NO_MATCH ? /^Closest criteria: (.+)\. No match is not a contraindication$/.exec(result.detail)[1].split('; ') : []; };
  // Site → wording → { rec, id }: id is the stated recommendation of that class that the wording reproduces for every input.
  const named = new Map();
  beforeAll(() => {
    for (const i of inputs) for (const text of listed(i)) { if (!named.has(i.site)) named.set(i.site, new Map()); named.get(i.site).set(text, { rec: parse(text) }); }
    for (const [site, wordings] of named) for (const entry of wordings.values()) {
      const forSite = inputs.filter(i => i.site === site);
      entry.id = rules.find(([, [cor, applies]]) => cor === entry.rec.cor && forSite.every(i => YES_NO.every(under80 => YES_NO.every(massEffect => (entry.rec.unmet(i) === 0 && entry.rec.rest(under80, massEffect)) === Boolean(applies({ ...i, under80, massEffect }))))))?.[0];
    }
  }, 30000);

  it('names on no match the closest recommendations for the site, by exactly the criteria the map applies', () => {
    expect(Object.fromEntries([...named].map(([site, wordings]) => [site, [...wordings.values()].map(entry => entry.id).sort()]))).toEqual({
      proximal: ['ais-2026-114', 'ais-2026-115', 'ais-2026-116', 'ais-2026-117', 'ais-2026-118', 'ais-2026-119'], dominantM2: ['ais-2026-120'], basilar: ['ais-2026-122', 'ais-2026-123']
    });
    const wrong = inputs.filter(i => {
      const shown = listed(i), all = [...named.get(i.site) || []], fewest = Math.min(...all.map(([, { rec }]) => rec.unmet(i)));
      return shown.length && String([...shown].sort()) !== String(all.filter(([, { rec }]) => rec.unmet(i) === fewest).map(([text]) => text).sort());
    });
    expect(wrong.slice(0, 5)).toEqual([]);
  }, 30000);
  it('words each criterion as the stored guideline text states it', () => {
    const source = Object.fromEntries(JSON.parse(read('src/guidelines/ais-2026.json')).recommendations.map(rec => [rec.id, rec.text]));
    const GUIDELINE = {
      '≤6 h': /within 6 hours/, '>6–24 h': /presenting 6-24 hours from symptom onset/, '≤24 h': /within 24 hours/, 'NIHSS ≥6': /NIHSS 6 or greater/, 'NIHSS ≥10': /NIHSS 10 or greater/, 'NIHSS 6–9': /NIHSS 6-9/,
      'mRS 0–1': /mRS 0-1/, 'mRS 2': /mRS of 2/, 'mRS 3–4': /mRS of 3-4/, 'ASPECTS ≥3': / ASPECTS 3-10/, 'ASPECTS ≥6': / ASPECTS 6 or greater/, 'ASPECTS 3–5': / ASPECTS 3-5/, 'ASPECTS 0–2': / ASPECTS 0-2/, 'pc-ASPECTS ≥6': /PC-ASPECTS 6 or greater/,
      'age <80': /age under 80/, 'no significant mass effect': /without significant mass effect/
    };
    for (const { id, rec } of [...named.values()].flatMap(wordings => [...wordings.values()])) {
      for (const item of rec.criteria.split(', ')) expect(source[id], `${id}: ${item}`).toMatch(GUIDELINE[item]);
      for (const item of ['age <80', 'no significant mass effect']) expect(rec.criteria.includes(item), `${id}: ${item}`).toBe(GUIDELINE[item].test(source[id]));
    }
  });

  const definition = calculatorDefinitions.find(item => item.id === 'evt-2026');
  const state = values => ({ ...newEncounter(), supplementary: { 'evt-2026': values } });
  const status = values => calculatorProgress(state(values), definition).status;
  it('counts the two items only once the other five leave the answer open', () => {
    const m1 = { evtSite: 'proximal', evtTime: 'late', evtNihss: '12', evtMrs: '0-1', evtAspects: '4' };
    expect(status({})).toBe('5 items unanswered');
    expect(status({ evtSite: 'dominantM2' })).toBe('4 items unanswered');
    expect(status({ ...m1, evtAspects: '' })).toBe('1 item unanswered');
    expect(status({ ...m1, evtAspects: '11' })).toBe('ASPECTS (anterior) or pc-ASPECTS (basilar) out of range');
    expect(status(m1)).toBe('2 items unanswered');
    expect(status({ ...m1, evtUnder80: true })).toBe('1 item unanswered');
    expect(status({ ...m1, evtMassEffect: false })).toBe('1 item unanswered');
    for (const answered of [{ ...m1, evtUnder80: false }, { ...m1, evtMassEffect: true }, { ...m1, evtUnder80: true, evtMassEffect: false }, { ...m1, evtAspects: '7' }]) expect(calculatorProgress(state(answered), definition)).toMatchObject({ complete: true, unanswered: 0, status: '' });
  });
  it('answers "dominant M2, ASPECTS 7, 8 h" from five entries, says why, and labels when the other two count', () => {
    const html = renderToStaticMarkup(<SupplementaryCalculators state={state({ evtSite: 'dominantM2', evtTime: 'late', evtNihss: '12', evtMrs: '0-1', evtAspects: '7' })} update={() => {}} tool="evt-2026" definitions={calculatorDefinitions} />);
    const card = html.slice(html.indexOf('id="calc-evt-2026"')).split('<details id="calc-')[0];
    expect(card).toContain(NO_MATCH);
    expect(card).toContain('Closest criteria: ≤6 h, NIHSS ≥6, mRS 0–1, ASPECTS ≥6 (COR 2a). No match is not a contraindication');
    expect(card).not.toContain('Pending');
    for (const label of ['Age under 80', 'Significant mass effect on imaging']) expect(card).toContain(`aria-label="${label} (if ICA/M1 with ASPECTS ≤5)"`);
  });
});

describe('ICH location in the Trials import', () => {
  const NOW = new Date('2026-12-25T12:00:00').getTime();
  const encounter = (ichLocation, infratentorial, rest = {}) => { const state = newEncounter(); return { ...state, note: { ...state.note, diagnosisCategory: 'ich', ...rest }, details: { ichLocation }, ich: { ...state.ich, infratentorial } }; };
  const imported = state => applyEncounterPrefill(fresh(), screenerPrefillFromEncounter(state, NOW), fresh());
  const field = ENCOUNTER_DETAIL_GROUPS.flatMap(group => group.fields).find(item => item.key === 'ichLocation');
  const screen = (state, encounterState) => renderToStaticMarkup(<TrialScreener initialState={state} encounter={encounterState} now={NOW} />);
  const locationSelect = html => /<select[^>]*aria-label="ICH location"[^]*?<\/select>/.exec(html)[0];
  const optionsOf = select => [...select.matchAll(/<option value="([^"]+)"/g)].map(([, value]) => value);
  const chosen = select => /<option value="([^"]*)" selected=""/.exec(select)?.[1] || '';
  const factsLine = html => /<section[^>]*aria-label="Encounter facts"[^]*?<\/section>/.exec(html)[0].replace(/<[^>]+>/g, '');
  const deep = 'deep (basal ganglia/thalamus not recorded)', conflict = 'ICH location conflict (not imported)';
  // [imported option, wording in the facts line] with the ICH score's "Infratentorial origin" unanswered, Yes and No.
  const EXPECTED = {
    '': [['', ''], ['infratentorial', 'infratentorial'], ['', '']],
    Lobar: [['lobar', 'lobar'], ['', conflict], ['lobar', 'lobar']],
    Deep: [['', deep], ['', conflict], ['', deep]],
    Brainstem: [['infratentorial', 'infratentorial'], ['infratentorial', 'infratentorial'], ['', conflict]],
    Cerebellar: [['infratentorial', 'infratentorial'], ['infratentorial', 'infratentorial'], ['', conflict]],
    Multiple: [['', ''], ['infratentorial', 'infratentorial'], ['', '']],
    Uncertain: [['', ''], ['infratentorial', 'infratentorial'], ['', '']]
  };

  it('decides every location the Encounter offers', () => expect(['', ...field.options.map(([value]) => value)]).toEqual(Object.keys(EXPECTED)));
  it.each(Object.keys(EXPECTED))('imports "%s" only as an option the screener has, nothing when the ICH score contradicts it, and names what it did', location => {
    [undefined, true, false].forEach((infratentorial, index) => {
      const [value, fact] = EXPECTED[location][index], state = encounter(location, infratentorial), result = screenerPrefillFromEncounter(state, NOW), where = `${location} / ${infratentorial}`;
      expect(result.patch.ichLocation ?? '', where).toBe(value);
      expect(result.summary, where).toEqual(fact ? ['ICH', fact] : ['ICH']);
      const html = screen(imported(state), state), select = locationSelect(html);
      expect(optionsOf(select), where).toEqual(['bg', 'lobar', 'thalamic', 'infratentorial', 'other']);
      expect(chosen(select), where).toBe(value);
      expect(factsLine(html), where).toContain(`From Encounter: ${result.summary.join(' · ')}`);
    });
  });
  it('is read only for ICH', () => {
    const { patch, summary } = screenerPrefillFromEncounter(encounter('Lobar', undefined, { diagnosisCategory: 'ischemic' }), NOW);
    expect(patch).not.toHaveProperty('ichLocation');
    expect(summary).toEqual(['Ischemic']);
  });
  it('settles the location criterion of MINUTE (basal ganglia) and SATURN (lobar)', () => {
    const study = (location, acronym) => Object.values(evaluateAll(imported(encounter(location)), undefined, NOW)).flat().find(item => item?.trial?.acronym === acronym);
    const open = acronym => study('', acronym).unknownModeledCount;
    expect(study('Lobar', 'SATURN')).toMatchObject({ failedFields: [], unknownModeledCount: open('SATURN') - 1 });
    expect(study('Lobar', 'MINUTE').failedFields).toEqual(['ichLocation']);
    expect(study('Cerebellar', 'SATURN').failedFields).toEqual(['ichLocation']);
    expect(study('Cerebellar', 'MINUTE').failedFields).toEqual(['ichLocation', 'exMidbrain']);
    for (const location of ['Deep', 'Multiple', 'Uncertain']) for (const acronym of ['MINUTE', 'SATURN']) expect(study(location, acronym), location).toMatchObject({ failedFields: [], unknownModeledCount: open(acronym) });
  });
  it('stops the Encounter prompting a study the recorded location rules out', () => {
    const lkw = { age: '60', lkwDate: '2026-12-25', lkwTime: '10:00' };
    const prompted = location => acuteTrialMatches({ ...evaluation, ...prefill }, encounter(location, undefined, lkw), NOW).map(trial => trial.acronym);
    expect(prompted('Deep')).toContain('MINUTE');
    for (const location of ['Lobar', 'Brainstem', 'Cerebellar']) expect(prompted(location), location).not.toContain('MINUTE');
  });
  it('marks the import stale when the location changes, and keeps a screener answer the Encounter cannot give', () => {
    const lobar = imported(encounter('Lobar')), nowDeep = screenerPrefillFromEncounter(encounter('Deep'), NOW);
    expect(importChanged(lobar, nowDeep)).toBe(true);
    const again = applyEncounterPrefill(lobar, nowDeep, fresh());
    expect(again.ichLocation).toBe('unselected');
    const answered = answerFacts(again, { ichLocation: 'bg' });
    expect(applyEncounterPrefill(answered, nowDeep, fresh()).ichLocation).toBe('bg');
  });
});

describe('tool names say what each tool returns', () => {
  const NAMES = { crcl: 'Creatinine clearance (Cockcroft–Gault)', tnk: 'TNK / alteplase dose', 'ich-score': 'ICH score' };
  const reference = readClinicalReference(), index = buildSearchIndex(reference);
  const filtered = query => [...ENCOUNTER_TOOLS, ...calculatorDefinitions].filter(item => matchesCalculatorSearch(item, query)).map(item => item.id);
  const first = query => groupResults(searchIndex(index, query, Infinity))[0][1][0];

  it('renames three tools and keeps every id and its order', () => {
    expect(ENCOUNTER_TOOLS.map(tool => tool.id)).toEqual(['nihss', 'crcl', 'tnk', 'ich-volume', 'ich-score', 'gcs', 'dawn', 'dapt']);
    for (const [id, name] of Object.entries(NAMES)) expect(ENCOUNTER_TOOLS.find(tool => tool.id === id).name).toBe(name);
  });
  it.each([
    ['Renal calculation', 'crcl'], ['CrCl', 'crcl'], ['creatinine clearance', 'crcl'], ['Cockcroft-Gault', 'crcl'], ['renal function', 'crcl'],
    ['Lytic dose', 'tnk'], ['TNK alteplase', 'tnk'], ['ICH severity', 'ich-score'], ['ICH score', 'ich-score'], ['intracerebral hemorrhage score', 'ich-score']
  ])('"%s" opens %s from global search and the Calculators filter', (query, id) => {
    expect(first(query)).toMatchObject({ id: `tool:${id}`, title: NAMES[id], href: `#/encounter/${id}` });
    expect(filtered(query)).toContain(id);
  });
  it('uses the same names in the Encounter', () => {
    const state = newEncounter();
    const html = renderToStaticMarkup(<Encounter state={{ ...state, note: { ...state.note, diagnosisCategory: 'ich' }, details: { ichHydrocephalus: 'yes' } }} update={() => {}} now={Date.now()} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />);
    expect(html).toContain('<a href="#/encounter/ich-score">ICH score</a>');
    expect(html).toContain('<a href="#/encounter/crcl">Creatinine clearance</a>');
    expect(html).toContain('see the Neurosurgery list under ICH score.');
    for (const former of ['Renal calculation', 'under ICH severity', '>ICH severity<']) expect(html).not.toContain(former);
  });
  it('leaves no former name in a worksheet text or an Evidence link', () => {
    const texts = [...reference.topics.flatMap(topic => (topic.related || []).map(link => link.label)), ...calculatorDefinitions.map(item => item.limits)];
    expect(texts.filter(text => /Renal calculation|Lytic dose|ICH severity/.test(text))).toEqual([]);
  });
  it('finds the EVT map by ASPECTS without displacing the EVT protocol card', () => {
    for (const query of ['evt m2 aspects', 'm2 aspects', 'ASPECTS EVT']) {
      expect(first(query).id, query).toBe('protocol:evt');
      expect(searchIndex(index, query, Infinity).map(record => record.id), query).toContain('calc:evt-2026');
      expect(filtered(query), query).toEqual(['evt-2026']);
    }
  });
});

describe('"None" for anticoagulant exposure against the medication list', () => {
  const imported = (medications, lastDOACType = 'none') => {
    const state = newEncounter();
    return screenerPrefillFromEncounter({ ...state, context: 'acute', note: { ...state.note, diagnosisCategory: 'ischemic', lastDOACType, medications } }, new Date('2026-12-25T10:00:00').getTime());
  };
  // Every anticoagulant name that the Encounter itself reads in the medication list.
  it.each(['apixaban 5 mg', 'warfarin', 'argatroban infusion', 'Angiomax', 'nadroparin', 'phenprocoumon', 'betrixaban'])('%s: nothing about anticoagulation is imported, and the facts line says why', medications => {
    const { patch, summary } = imported(medications);
    expect(patch.anticoagulant).toBeUndefined();
    expect(patch.takingOac).toBeUndefined();
    expect([summary].flat().join(' · ')).toContain('anticoagulant "none" conflicts with medication list (not imported)');
  });
  it('imports "None" when the list names no anticoagulant', () => {
    expect(imported('lisinopril 10 mg, atorvastatin 80 mg').patch.anticoagulant).toBe('none');
  });
});
