// Trials registry review of 2026-12-25. Expected values come from the ClinicalTrials.gov records read that day
// (quoted beside each case), not from implementation output. Synthetic screens only.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newEncounter } from '../src/workspace-state.js';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { eligibilityTables } from '../src/evidence/eligibilityTables.js';
import { localStudies } from '../src/evidence/localStudies.js';
import * as evaluation from '../src/evidence/screener-eval.js';
import * as prefill from '../src/evidence/screener-prefill.js';
import { acuteTrialMatches } from '../src/components/AcuteTrialPrompt.jsx';
import { TrialScreener } from '../src/components/TrialScreener.jsx';
import { EligibilityTables, buildTableMarkdown } from '../src/components/EligibilityTables.jsx';

const { buildScreenerParams, createInitialScreenerState, enrollmentLabel, evaluateAll, evaluateTrialEligibility, localStatus, ONSET_PRESETS, potentialMatches, toConfirm } = evaluation;
const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
const S = patch => ({ ...createInitialScreenerState(), ...patch });
const evaluate = (acronym, patch) => evaluateTrialEligibility(trial(acronym), buildScreenerParams(S(patch)));
const hours = value => ({ onsetVal: value, onsetUnit: 'hours' });
const days = value => ({ onsetVal: value, onsetUnit: 'days' });
const preset = name => { const p = ONSET_PRESETS.find(item => item.name === name); return { onsetVal: p.val, onsetUnit: p.unit, onsetRangeHours: p.rangeHours }; };
// The exclusions a study asks about, all recorded as absent.
const absent = acronym => Object.fromEntries(trial(acronym).eligibility.exclusions.filter(e => !e.recordedOnly && e.field.startsWith('ex')).map(e => [e.field, false]));
const markup = element => renderToStaticMarkup(element);

const NOW = new Date(2026, 11, 25, 12).getTime();
const pad = n => String(n).padStart(2, '0');
function acuteEncounter(note, hoursFromLkw, rest = {}) {
  const lkw = new Date(NOW - hoursFromLkw * 3600000), state = newEncounter();
  Object.assign(state.note, { lkwDate: `${lkw.getFullYear()}-${pad(lkw.getMonth() + 1)}-${pad(lkw.getDate())}`, lkwTime: `${pad(lkw.getHours())}:${pad(lkw.getMinutes())}` }, note);
  return Object.assign(state, { context: 'acute' }, rest);
}
const prompted = state => acuteTrialMatches({ ...evaluation, ...prefill }, state, NOW);

describe('TESTED reads the presenting NIHSS, not the current one', () => {
  // NCT05911568 inclusion 7: "Presenting NIH Stroke Scale score ≥6". Enrollment can follow days after presentation.
  const facts = { classification: 'ischemic', ...days(3), age: 70, vessel: 'ica_m1', preMrs: 3, aspects: 6, presentedWithin24h: true, exclusions: absent('TESTED') };
  it('keeps a patient who presented with 14 and scores 2 on day 3', () => {
    const r = evaluate('TESTED', { ...facts, nihss: 2, minutePresentationNihss: 14 });
    expect([r.status, r.completeness]).toEqual(['pending', 'potential-match']);
    expect(r.matchedCriteria).toContain('NIHSS at presentation is 14 (meets ≥6)');
  });
  it('is not met with a presenting score of 5, whatever the current score', () => {
    const r = evaluate('TESTED', { ...facts, nihss: 20, minutePresentationNihss: 5 });
    expect([r.status, r.exclusionReasons]).toEqual(['excluded', ['NIHSS <6 at presentation']]);
  });
  it('stays unknown while only the current score is known', () => {
    for (const nihss of [2, 20]) {
      const r = evaluate('TESTED', { ...facts, nihss });
      expect([r.status, r.completeness, r.unknownModeledCount], `NIHSS ${nihss}`).toEqual(['pending', 'insufficient-information', 1]);
      expect(r.pendingCriteria).toContain('Confirm NIHSS ≥6 at presentation');
    }
  });
  it('a low current NIHSS in the Encounter neither answers it nor drops TESTED from the acute prompt', () => {
    const state = acuteEncounter({ diagnosisCategory: 'ischemic', age: '70', premorbidMRS: '3', vesselOcclusion: ['M1'] }, 20, { nihssSource: 'reported', reportedNihss: '2', aspects: '8' });
    expect(prompted(state).map(t => t.acronym)).toContain('TESTED');
    const screen = prefill.applyEncounterPrefill(S({}), prefill.screenerPrefillFromEncounter(state, NOW), S({}));
    expect([screen.nihss, screen.minutePresentationNihss]).toEqual([2, 'unselected']);
  });
  it('says so beside the ischemic study facts only', () => {
    const hint = 'TESTED needs the NIHSS at presentation; the current Encounter NIHSS does not supply it.';
    expect(markup(<TrialScreener initialState={S({ classification: 'ischemic' })} />)).toContain(hint);
    for (const classification of ['tia', 'ich']) expect(markup(<TrialScreener initialState={S({ classification })} />), classification).not.toContain(hint);
  });
});

describe('TESTED presentation within 24 h of LKW', () => {
  // NCT05911568 inclusion 3: "Presenting to study hospital within 24 hours of last known well time".
  const facts = { classification: 'ischemic', age: 70, vessel: 'ica_m1', preMrs: 3, aspects: 6, minutePresentationNihss: 12, exclusions: absent('TESTED') };
  it.each([
    ['3 h from LKW, not answered', hours(3), 'potential-match'], ['24 h, not answered', hours(24), 'potential-match'],
    ['the 4.5 – 24 h preset, not answered', preset('4.5–24 h'), 'potential-match'],
    ['24.1 h, not answered', hours(24.1), 'insufficient-information'], ['the 24 h – 7 d preset, not answered', preset('24 h–7 days'), 'insufficient-information'],
    ['30 h, presented in time', { ...hours(30), presentedWithin24h: true }, 'potential-match']
  ])('%s', (_, timing, completeness) => {
    const r = evaluate('TESTED', { ...facts, ...timing });
    expect([r.status, r.completeness]).toEqual(['pending', completeness]);
    expect(r.pendingCriteria.includes('Confirm presentation to the study hospital ≤24 h from LKW')).toBe(completeness !== 'potential-match');
  });
  // NCT06289985 inclusion 3: "Presentation to enrolling hospital within 24 hours of last known well/stroke onset";
  // NCT05911568 inclusion 3 reads "study hospital". One control answers both, so the app says "study hospital"
  // throughout and STEP's sourceGaps keeps the registry's own word (STR-12, 2026-12-27).
  const step = { classification: 'ischemic', age: 66, nihss: 3, vessel: 'ica_m1', aspects: 9, preMrs: 0, exclusions: absent('STEP') };
  const verdict = (acronym, base, hospital, patch) => {
    const r = evaluate(acronym, { ...base, ...patch }), late = `Did not present to the ${hospital} hospital within 24 h of LKW`;
    if (r.status === 'excluded') { expect(r.exclusionReasons).toEqual([late]); return 'not met'; }
    return r.pendingCriteria.includes(`Confirm presentation to the ${hospital} hospital ≤24 h from LKW`) ? 'to confirm' : 'met';
  };
  it.each([
    // LKW; then the verdict with no answer, with "Yes" and with "No". Within 24 h the clock contradicts a "No".
    ['10 h', hours(10), ['met', 'met', 'to confirm']], ['28 h', hours(28), ['to confirm', 'met', 'not met']],
    ['unknown', {}, ['to confirm', 'met', 'not met']], ['unreadable', hours('-1'), ['to confirm', 'met', 'not met']]
  ])('STEP and TESTED with an LKW of %s', (_, timing, expected) => {
    const verdicts = (...study) => ['unselected', true, false].map(presentedWithin24h => verdict(...study, { ...timing, presentedWithin24h }));
    expect(verdicts('STEP', step, 'study'), 'STEP').toEqual(expected);
    expect(verdicts('TESTED', facts, 'study'), 'TESTED').toEqual(expected);
  });
  it('names the study hospital in the question, so an earlier arrival elsewhere is not a "Yes"', () => {
    expect(markup(<TrialScreener initialState={S({ classification: 'ischemic' })} />)).toContain('aria-label="Presented to the study hospital ≤24 h from LKW"');
  });
});

describe('one recorded answer at a time, everything else unknown', () => {
  // The answers that rule a study out by themselves, read from the ClinicalTrials.gov records on 2026-12-25. Every other answer the
  // screen offers must rule out nothing. Ages, times and scores have their own boundary tests (trials-2026-10-21).
  const RULED_OUT = {
    ischemic: {
      'preMrs 0': 'TESTED', 'preMrs 1': 'TESTED', 'preMrs 2': 'TESTED', 'preMrs 3': 'STEP TELE-REHAB-2', 'preMrs 4': 'STEP TELE-REHAB-2', 'preMrs 5': 'STEP TELE-REHAB-2 TESTED',
      'currentMrs 0': 'MR-PICS', 'currentMrs 1': 'MR-PICS', 'currentMrs 2': 'MR-PICS', 'currentMrs 5': 'CLARITY MR-PICS', 'currentMrs 6': 'MR-PICS',
      'vessel dominant_m2': 'STEP', 'vessel m2_m3_nd': 'TESTED', 'vessel other': 'STEP TESTED', 'vessel none': 'STEP TESTED',
      'afibHistory true': 'CLARITY', 'afibHistory false': 'INTERCEPT', 'antithromboticSoc false': 'CLARITY', 'presentedWithin24h false': 'STEP TESTED',
      'unilateralSymptomatic false': 'VERIFY', 'ueWeakness false': 'MR-PICS TELE-REHAB-2 VERIFY', 'self_consent false': 'TELE-REHAB-2 VERIFY', 'language other': 'VERIFY',
      'availability_54w false': 'MR-PICS', 'rehab none': 'SCOUTS-3',
      'exMultipleTerritories true': 'STEP', 'exTandem true': 'STEP', 'exSuspectedIcad true': 'STEP', 'exTerminalIllness true': 'STEP TESTED',
      'exPregnancy true': 'CLARITY INTERCEPT MR-PICS SCOUTS-3 STEP TELE-REHAB-2 VERIFY', 'exIncarcerated true': 'CLARITY SCOUTS-3 STEP',
      'exIntracranialHemorrhage true': 'INTERCEPT', 'exSaptContraindication true': 'INTERCEPT', 'exUntreatedStenosisPlaque true': 'INTERCEPT', 'exCongestiveHeartFailure true': 'CLARITY',
      'exTrach true': 'SCOUTS-3', 'exCpapUse14d true': 'SCOUTS-3', 'exSecondaryIchOrSah true': 'SCOUTS-3',
      'exPriorUeCondition true': 'VERIFY', 'exLegallyBlind true': 'VERIFY', 'exDenseSensoryLoss true': 'VERIFY',
      'exRecentStroke30d true': 'TELE-REHAB-2', 'exRecurrentStroke true': 'TELE-REHAB-2', 'exLifeExpectancy9m true': 'TELE-REHAB-2', 'exBotoxVns3m true': 'TELE-REHAB-2',
      'exSeizures true': 'MR-PICS', 'exTherapeuticAnticoagulation true': 'MR-PICS', 'exHistoryDvtPe true': 'MR-PICS', 'exMrPicsCommunication true': 'MR-PICS',
      // One study's item can fall inside another's broader exclusion: "history of intracranial hemorrhage" (INTERCEPT), "Any history of
      // seizures" (MR-PICS), "a separate stroke occurred within 30 days prior to the index stroke" (TELE-REHAB-2).
      'exBrainBleed2y true': 'CLARITY INTERCEPT', 'exSpontaneousHemorrhagicStroke true': 'INTERCEPT MR-PICS',
      'exSeizureAtOnset true': 'MR-PICS STEP', 'exVerifySeizure true': 'MR-PICS VERIFY', 'exVerifyStroke30d true': 'TELE-REHAB-2 VERIFY'
    },
    tia: {
      'currentMrs 5': 'CLARITY', 'afibHistory true': 'CLARITY', 'afibHistory false': 'INTERCEPT', 'antithromboticSoc false': 'CLARITY',
      'exPregnancy true': 'CLARITY INTERCEPT', 'exIncarcerated true': 'CLARITY', 'exCongestiveHeartFailure true': 'CLARITY', 'exBrainBleed2y true': 'CLARITY INTERCEPT',
      'exIntracranialHemorrhage true': 'INTERCEPT', 'exSaptContraindication true': 'INTERCEPT', 'exUntreatedStenosisPlaque true': 'INTERCEPT'
    },
    ich: {
      'preMrs 3': 'MINUTE TELE-REHAB-2', 'preMrs 4': 'MINUTE SATURN TELE-REHAB-2', 'preMrs 5': 'MINUTE SATURN TELE-REHAB-2',
      'ichLocation bg': 'SATURN', 'ichLocation lobar': 'MINUTE', 'ichLocation thalamic': 'MINUTE SATURN', 'ichLocation infratentorial': 'MINUTE SATURN', 'ichLocation other': 'MINUTE SATURN',
      'anticoagulant doac': 'MINUTE', 'anticoagulant lmwh': 'MINUTE', 'statin false': 'SATURN', 'afOrFlutterHistory false': 'ASPIRE',
      'ueWeakness false': 'TELE-REHAB-2', 'self_consent false': 'TELE-REHAB-2', 'rehab none': 'SCOUTS-3',
      'exPregnancy true': 'ASPIRE MINUTE SATURN SCOUTS-3 TELE-REHAB-2', 'exMidbrain true': 'MINUTE', 'exDoacLmwhAtOnset true': 'MINUTE',
      // "Suspected secondary cause for the (qualifying) ICH, such as ...": the same exclusion in both records.
      'exSecondaryIch true': 'MINUTE SATURN', 'exSaturnSecondaryCause true': 'MINUTE SATURN',
      'exIchScore3 true': 'SATURN', 'exRecentCoronarySyndrome true': 'SATURN', 'exTerminalComorbidity2y true': 'SATURN',
      'exPriorIch12m true': 'ASPIRE', 'exClearAnticoagulationIndication true': 'ASPIRE', 'exClearAntiplateletIndication true': 'ASPIRE',
      'exIncarcerated true': 'SCOUTS-3', 'exTrach true': 'SCOUTS-3', 'exCpapUse14d true': 'SCOUTS-3', 'exSecondaryIchOrSah true': 'SCOUTS-3',
      'exRecentStroke30d true': 'TELE-REHAB-2', 'exRecurrentStroke true': 'TELE-REHAB-2', 'exLifeExpectancy9m true': 'TELE-REHAB-2', 'exBotoxVns3m true': 'TELE-REHAB-2'
    }
  };
  const LISTS = { preMrs: [0, 1, 2, 3, 4, 5], currentMrs: [0, 1, 2, 3, 4, 5, 6], rehab: ['yes', 'none'], language: ['english', 'spanish', 'other'], anticoagulant: ['none', 'doac', 'lmwh', 'vka'],
    vessel: ['ica_m1', 'dominant_m2', 'm2_m3_nd', 'other', 'none'], ichLocation: ['bg', 'lobar', 'thalamic', 'infratentorial', 'other'] };
  const NUMBERS = ['age', 'nihss', 'aspects', 'ichVolume', 'minutePresentationNihss', 'minutePresentationGcs', 'abcd2'];
  const listed = state => { const r = evaluateAll(state); return [...r.pending, ...r.soon].map(item => item.trial.acronym).sort(); };
  it.each(Object.entries(RULED_OUT))('%s', (classification, expected) => {
    const open = S({ classification }), items = evaluation.EXCLUSION_ITEMS.filter(item => item.classifications.includes(classification)).map(item => item.id), found = {};
    for (const key of [...evaluation.VISIBLE_FACTS[classification].filter(fact => !NUMBERS.includes(fact)), ...items]) for (const answer of LISTS[key] || [true, false]) {
      const state = key === 'anticoagulant' ? prefill.applyAnticoagulant(open, answer) : prefill.answerFacts(open, items.includes(key) ? { exclusions: { [key]: answer } } : { [key]: answer });
      const left = listed(state), out = listed(open).filter(acronym => !left.includes(acronym));
      if (out.length) found[`${key} ${answer}`] = out.join(' ');
    }
    expect(found).toEqual(expected);
  });
  it('an "absent" answers only its own question', () => {
    const asks = (acronym, classification, exclusions) => toConfirm(evaluate(acronym, { classification, exclusions })).join(' ');
    expect(asks('INTERCEPT', 'ischemic', { exBrainBleed2y: false, exSpontaneousHemorrhagicStroke: false })).toMatch(/Confirm no history of intracranial hemorrhage/);
    expect(asks('MR-PICS', 'ischemic', { exSeizureAtOnset: false, exVerifySeizure: false })).toMatch(/Confirm no history of seizures or epilepsy/);
    expect(asks('SATURN', 'ich', { exSecondaryIch: false })).toMatch(/Confirm no suspected secondary cause for the qualifying ICH/);
    // MR-PICS excludes a "spontaneous hemorrhagic stroke". A symptomatic ICH (CLARITY's item) can also be a transformed infarct, so it does not answer that question.
    expect(asks('MR-PICS', 'ischemic', { exBrainBleed2y: true })).toMatch(/Confirm no prior spontaneous hemorrhagic stroke/);
  });
});

describe('a recorded fact rules out every study whose registry record excludes it', () => {
  const clarity = { classification: 'ischemic', ...days(60), age: 45, antithromboticSoc: true, afibHistory: false };
  const cases = [
    // NCT07174414 exclusions 8, 14 and 3.
    ['CLARITY', 'pregnancy', clarity, { exclusions: { exPregnancy: true } }, 'Pregnancy'],
    ['CLARITY', 'incarceration', clarity, { exclusions: { exIncarcerated: true } }, 'Incarcerated'],
    ['CLARITY', 'current mRS 5', clarity, { currentMrs: '5' }, 'Modified Rankin Scale 5'],
    // NCT03907046: "Pregnant or breastfeeding".
    ['ASPIRE', 'pregnancy', { classification: 'ich', ...days(60), age: 40, afOrFlutterHistory: true }, { exclusions: { exPregnancy: true } }, 'Pregnant or breastfeeding'],
    // NCT03936361 exclusion 13: "Woman of childbearing potential".
    ['SATURN', 'pregnancy', { classification: 'ich', ...days(3), age: 50, ichLocation: 'lobar', statin: true, preMrs: 1 }, { exclusions: { exPregnancy: true } }, 'Woman of childbearing potential'],
    // NCT06289985: "Known serious, advanced, or terminal illness or life expectancy less than 6 months in the investigator judgment".
    ['STEP', 'terminal illness', { classification: 'ischemic', ...hours(6), age: 65, aspects: 8, preMrs: 1, vessel: 'ica_m1', nihss: 3 }, { exclusions: { exTerminalIllness: true } }, 'Known serious, advanced or terminal illness']
  ];
  it.each(cases)('%s: %s', (acronym, _, facts, recorded, reason) => {
    const open = { ...facts, exclusions: absent(acronym) }, answered = { ...facts, ...recorded, exclusions: { ...absent(acronym), ...recorded.exclusions } };
    // Unanswered it adds no unknown fact: the study can still be a potential match, with the item left to confirm.
    const before = evaluate(acronym, open);
    expect([before.status, before.completeness, before.unknownModeledCount]).toEqual(['pending', 'potential-match', 0]);
    expect(potentialMatches(evaluateAll(S(open))).map(item => item.trial.acronym)).toContain(acronym);
    const after = evaluate(acronym, answered), all = evaluateAll(S(answered));
    expect([after.status, after.exclusionReasons]).toEqual(['excluded', [reason]]);
    expect([...all.pending, ...all.soon].map(item => item.trial.acronym)).not.toContain(acronym);
    expect(all.briefingNote).toContain(`- ${acronym}: ${reason}`);
  });
  it('covers the TIA screen, where CLARITY also reads the current mRS', () => {
    const tia = { classification: 'tia', ...days(20), age: 66, abcd2: '6', antithromboticSoc: true, afibHistory: false, exclusions: absent('CLARITY') };
    expect(evaluate('CLARITY', tia).completeness).toBe('potential-match');
    for (const recorded of [{ currentMrs: '5' }, { exclusions: { ...tia.exclusions, exPregnancy: true } }, { exclusions: { ...tia.exclusions, exIncarcerated: true } }]) expect(evaluate('CLARITY', { ...tia, ...recorded }).status).toBe('excluded');
  });
  it('lists every such item to confirm in its own study, since the screen does not ask for it there', () => {
    const words = { exPregnancy: /pregnan|childbearing/, exIncarcerated: /not incarcerated/, currentMrs: /no mRS 5/, exTerminalIllness: /terminal illness/ };
    const found = screenerTrials.flatMap(t => t.eligibility.exclusions.filter(e => e.recordedOnly).map(e => [t.acronym, e.field]));
    expect(found).toHaveLength(6);
    for (const [acronym, field] of found) expect(trial(acronym).eligibility.manualPending.some(line => words[field].test(line)), `${acronym} ${field}`).toBe(true);
  });
});

describe('INTERCEPT timing groups', () => {
  // NCT05723926 inclusion 2: groups 1 and 2 "< 6 week(s) from enrollment", on OAC or not; group 3 "on OAC at time of index
  // stroke, with index stroke occurring 6 to 52 weeks from enrollment". Not yet open locally, so never listed as a candidate.
  const facts = { classification: 'ischemic', age: 70, afibHistory: true, exclusions: absent('INTERCEPT') };
  it('meets the timing criterion across the 30 – 180 d preset on OAC, and leaves it open otherwise', () => {
    const at = takingOac => evaluate('INTERCEPT', { ...facts, ...preset('30–180 days'), takingOac });
    expect([at(true).status, at(true).completeness]).toEqual(['soon', 'potential-match']);
    expect(at(true).matchedCriteria).toContain('Timing group: index stroke within 52 weeks before enrollment while on OAC at the index stroke');
    for (const takingOac of [false, 'unselected']) expect([at(takingOac).status, at(takingOac).completeness], String(takingOac)).toEqual(['soon', 'insufficient-information']);
    // An exact time still names its own registry group.
    expect(evaluate('INTERCEPT', { ...facts, ...days(100), takingOac: true }).matchedCriteria).toContain('Timing group: index stroke 6–52 weeks before enrollment while on OAC at the index stroke');
  });
  it('accepts exactly the registry groups, day by day', () => {
    for (let day = 0; day <= 400; day += 1) for (const takingOac of [true, false]) {
      expect(evaluate('INTERCEPT', { ...facts, ...days(day), takingOac }).status !== 'excluded', `${day} d, OAC ${takingOac}`).toBe(day < 42 || (takingOac && day <= 364));
    }
  });
});

describe('MINUTE, ASPIRE and SATURN state their limits where they are read', () => {
  it('MINUTE names the 2-hour arrival limit in its window label, so the Encounter prompt shows it', () => {
    // NCT07260916 inclusion 8: "Randomization within 16 hours from LKW and within 2 hours of arrival to the randomizing center."
    const minute = prompted(acuteEncounter({ diagnosisCategory: 'ich', age: '60' }, 3)).find(t => t.acronym === 'MINUTE');
    expect(minute.enrollmentWindowText).toBe('≤16 h; randomize ≤2 h from arrival');
  });
  it('ASPIRE lists its laboratory, blood pressure and device exclusions with their thresholds', () => {
    // NCT03907046: "Serum creatinine ≥2.5 mg/dL"; "hemoglobin <8 g/dL"; "<100 x 10^9/L"; "Child-Pugh score B or C"; "≥180 mm Hg".
    const listed = trial('ASPIRE').exactExclusionCriteria.join(' '), asked = toConfirm(evaluate('ASPIRE', { classification: 'ich' })).join(' ');
    for (const limit of [/creatinine ≥2\.5 mg\/dL/, /hemoglobin \(<8 g\/dL\)|hemoglobin <8 g\/dL/, /<100 × 10⁹\/L/, /Child-Pugh B/, /systolic BP ≥180 mmHg/, /left atrial appendage closure/, /aspirin or apixaban/, /breastfeeding/]) {
      expect(listed).toMatch(limit);
      expect(asked).toMatch(limit);
    }
    // "Can be randomized within 14-180 days after ICH onset"; "Provision of signed and dated informed consent form by patient or legally authorized representative".
    expect(trial('ASPIRE').exactInclusionCriteria).toContain('Can be randomized within 14–180 days after ICH onset');
    expect(asked).toMatch(/signed consent from the patient or legally authorized representative/);
  });
  it('SATURN times its ICH score at presentation in the criteria, the question, the prompt and the reason', () => {
    // NCT03936361 exclusion 11: "ICH score >3 upon presentation." Enrollment can follow up to 7 days later.
    const saturn = trial('SATURN'), item = evaluation.EXCLUSION_ITEMS.find(entry => entry.id === 'exIchScore3');
    expect(saturn.exactExclusionCriteria).toContain('ICH score >3 on presentation');
    expect([item.label, item.trials]).toEqual(['ICH score >3 on presentation', ['SATURN']]);
    expect(toConfirm(evaluate('SATURN', { classification: 'ich' }))).toContain('Confirm the ICH score on presentation was ≤3');
    expect(evaluate('SATURN', { classification: 'ich', exclusions: { exIchScore3: true } }).exclusionReasons).toEqual(['Excludes ICH score >3 on presentation']);
  });
});

describe('status and reference wording follows the stored data', () => {
  const words = status => status.toLowerCase().replace(/_/g, ' ');
  const tableOf = acronym => eligibilityTables.find(table => table.trials.some(entry => entry.acronym === acronym));
  it('a local status label names the registry status the profile stores, on the card and in the tables', () => {
    const local = screenerTrials.filter(localStatus), overview = markup(<TrialScreener />);
    expect(local.map(t => t.acronym)).toEqual(['INTERCEPT', 'TELE-REHAB-2', 'DISCOVERY']);
    for (const t of local) {
      const registry = `(registry: ${words(t.externalMetadata.registryStatus)})`, table = tableOf(t.acronym);
      expect(enrollmentLabel(t), t.acronym).toMatch(/^Not (yet open|enrolling) locally /);
      expect(enrollmentLabel(t).endsWith(registry), t.acronym).toBe(true);
      if (!table) continue;
      expect(buildTableMarkdown(table), t.acronym).toContain(`Not yet open locally at the ${t.externalMetadata.localCheckDate} study-team check ${registry}`);
      // The screener tints the chip by this exact label.
      expect(overview, t.acronym).toMatch(new RegExp(`<span class="[^"]*bg-info-50[^"]*">${enrollmentLabel(t).replace(/[()]/g, '\\$&')}</span>`));
    }
  });
  it('each local study has one status and one check date', () => {
    // The Trials page writes "recruiting locally as of" the check date; the card shows the label. A change to one needs the other.
    for (const study of localStudies) {
      expect(study.statusLabel, study.id).toMatch(/^Recruiting /);
      expect(study.statusLabel, study.id).toContain(`(${study.checkDate})`);
    }
  });
  it('a profile that is not screened says whether it is in a criteria table or in Database only', () => {
    const reference = screenerTrials.filter(t => t.referenceOnly);
    expect(reference).toHaveLength(13);
    // The shared first-pass note leads every list; the profile's own first note follows it.
    for (const t of reference) expect(t.sourceGaps[1], t.acronym).toMatch(tableOf(t.acronym) ? /^Criteria-table reference only: / : /^Database reference only: /);
    const overview = markup(<TrialScreener />);
    expect(overview).toContain('Reference only (not screened): PICASSO, ');
    expect(overview).not.toContain('Criteria-table reference only');
    expect(markup(<EligibilityTables />)).toMatch(/SAH, AF and other profiles[^<]* in Database only\./);
  });
  it('DISCOVERY says that its record includes aSAH, which the screener does not cover', () => {
    // NCT04916210 inclusion 2: "acute ischemic stroke (AIS), intracerebral hemorrhage (ICH), or aneurysmal subarachnoid hemorrhage (aSAH)".
    expect(trial('DISCOVERY').sourceGaps).toContain('The registry also includes aneurysmal subarachnoid hemorrhage (aSAH). The screener covers ischemic stroke, TIA and ICH only, so aSAH is not screened.');
  });
  it('VERIFY says that its record also mentions ICH, before the local study-team note', () => {
    // NCT05338697 inclusion 2: "Unilateral symptomatic stroke due to ischemia"; summary: "explore these biomarkers in acute intracerebral hemorrhage".
    const gaps = trial('VERIFY').sourceGaps;
    expect(gaps.at(-2)).toMatch(/intracerebral hemorrhage \(exploratory\), but inclusion 2 requires stroke due to ischemia/);
    expect(gaps.at(-1)).toMatch(/^Local study-team note 2025-12-22:/);
  });
});
