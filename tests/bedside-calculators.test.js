// The ten worksheets moved from the retired Encounter tab, checked against formulas written here from their primary
// sources, not against the app's own arithmetic.
import { describe, expect, it } from 'vitest';
import { BEDSIDE_ENGINES, doseThrombolytic, estimateCrCl, measureICHVolume, scoreGCS, scoreICH, scoreNIHSS, screenDAPT, screenDAWN, screenDEFUSE3, screenLargeCore } from '../src/bedside-calculators.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { calculatorProgress, calculatorResultParts, resultCautions, reviewedCalculatorText } from '../src/calculator-utilities.js';
import { displayWeight, weightLimit } from '../src/calculator-inputs.js';
import { weightEntryKg } from '../src/clinical/weight-entry.js';
import { NIHSS_ITEMS } from '../src/clinical/nihss-items.js';
import { newCalculatorState, hasCalculatorEntries } from '../src/calculator-state.js';

const definition = id => calculatorDefinitions.find(item => item.id === id);
const near = (actual, expected, tolerance, label) => expect(Math.abs(actual - expected), `${label}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance + 1e-9);

describe('thrombolytic dose', () => {
  const dose = (weight, lytic, more) => doseThrombolytic({ weight: String(weight), lytic, ...more });
  const volume = result => Number(result.detail.match(/([\d.]+) mL at 5 mg\/mL/)[1]);
  it('is 0.25 mg/kg to 25 mg, or 0.9 mg/kg to 90 mg with a 10% bolus, from 0.1 to 350 kg', () => {
    for (let tenths = 1; tenths <= 3500; tenths += 1) {
      const kg = tenths / 10, tnk = dose(kg, 'tnk'), alteplase = dose(kg, 'alteplase');
      near(tnk.score, Math.min(kg / 4, 25), 0.005, `TNK ${kg} kg`);
      near(volume(tnk), tnk.score / 5, 0.005, `TNK volume ${kg} kg`);
      near(alteplase.score, Math.min(kg * 0.9, 90), 0.05, `alteplase ${kg} kg`);
      const [bolus, infusion] = alteplase.detail.match(/([\d.]+) mg bolus over 1 min, then ([\d.]+) mg over 60 min/).slice(1).map(Number);
      near(bolus, alteplase.score / 10, 0.05, `bolus ${kg} kg`);
      near(bolus + infusion, alteplase.score, 0, `alteplase parts ${kg} kg`);
      for (const result of [tnk, alteplase]) {
        expect(result.detail).toContain(`for ${kg} kg:`);
        expect(result.cautions.some(text => text.startsWith('Weight below 30 kg'))).toBe(kg < 30);
      }
    }
  });
  // US TNKase label, acute ischemic stroke. The 30–50 mg bands are its myocardial infarction dose, twice as large.
  it.each([[59.9, 15, 3], [60, 17.5, 3.5], [69.9, 17.5, 3.5], [70, 20, 4], [79.9, 20, 4], [80, 22.5, 4.5], [89.9, 22.5, 4.5], [90, 25, 5], [350, 25, 5]])('US label stroke band at %s kg is %s mg, %s mL', (kg, mg, ml) => {
    const result = dose(kg, 'tnk-label');
    expect([result.score, volume(result)]).toEqual([mg, ml]);
  });
  it('flags a label band above 0.30 mg/kg, a child, and gives nothing for a weight or drug it cannot use', () => {
    expect(dose(49.9, 'tnk-label').cautions.join()).toContain('above 0.30 mg/kg');
    expect(dose(50, 'tnk-label').cautions).toEqual([]);
    expect(dose(60, 'tnk', { age: '17' }).cautions.join()).toContain('pediatric');
    expect(dose(60, 'tnk', { age: '18' }).cautions).toEqual([]);
    for (const weight of ['', '0', '-80', '350.1', '80kg', '8,0', 'NaN']) for (const lytic of ['tnk', 'tnk-label', 'alteplase']) expect(dose(weight, lytic), weight).toBeNull();
    for (const lytic of [undefined, '', 'TNK']) expect(dose('80', lytic)).toBeNull();
  });
  it('doses pounds as the kilograms they are', () => {
    for (let lb = 60; lb <= weightLimit('lb'); lb += 7.31) near(Number(weightEntryKg(lb.toFixed(2), 'lb')), Number(lb.toFixed(2)) * 0.45359237, 0.0005, `${lb} lb`);
    expect(weightEntryKg(displayWeight('80', 'lb'), 'lb')).toBe('80');
    expect(dose(weightEntryKg('771.61', 'lb'), 'tnk').score).toBe(25);
    expect(dose(weightEntryKg('771.62', 'lb'), 'tnk')).toBeNull();
  });
});

describe('creatinine clearance', () => {
  const crcl = (age, sex, weight, creatinine, heightCm) => estimateCrCl({ age: String(age), sex, weight: String(weight), creatinine: String(creatinine), heightCm });
  it('is Cockcroft–Gault on actual weight, with an adjusted-weight estimate above BMI 30', () => {
    for (const age of [18, 45, 80, 120]) for (const sex of ['M', 'F']) for (const kg of [40, 70, 97.2, 97.3, 129.6, 130, 200]) for (const cr of [0.1, 0.9, 1.35, 6, 20]) {
      const factor = (140 - age) * (sex === 'F' ? 0.85 : 1) / (72 * cr), ideal = (sex === 'M' ? 50 : 45.5) + 2.3 * (180 / 2.54 - 60);
      const result = crcl(age, sex, kg, cr, '180'), adjusted = result.detail.match(/adjusted weight ([\d.]+) mL\/min/);
      near(result.score, factor * kg, 0.05, 'actual');
      expect(Boolean(adjusted), `${kg} kg at 180 cm`).toBe(kg > 97.2);
      if (adjusted) near(Number(adjusted[1]), factor * (ideal + 0.4 * (kg - ideal)), 0.05, 'adjusted');
      expect(crcl(age, sex, kg, cr).detail).not.toContain('adjusted');
    }
  });
  it('names the side a rounded whole number came from', () => {
    expect(crcl(60, 'M', 60, 1.3341)).toMatchObject({ score: 50, detail: 'Cockcroft–Gault, actual weight (below 50 before rounding)' });
    expect(crcl(60, 'M', 60, 1.3325)).toMatchObject({ score: 50, detail: 'Cockcroft–Gault, actual weight (above 50 before rounding)' });
    expect(crcl(68, 'M', 60, 2)).toMatchObject({ score: 30, detail: 'Cockcroft–Gault, actual weight' });
  });
  it('asks for the unit above 20 mg/dL, cautions on an implausible height and refuses what it cannot read', () => {
    expect(crcl(60, 'M', 80, 88)).toEqual({ category: 'Confirm the creatinine unit', detail: expect.stringContaining('88.4') });
    for (const height of ['67', '119.9', '230.1']) {
      const result = crcl(60, 'M', 120, 1, height);
      expect(result.cautions).toEqual([expect.stringContaining('confirm centimeters')]);
      expect(result.detail).not.toContain('adjusted');
    }
    for (const input of [[17, 'M', 80, 1], [80.5, '', 80, 1], [60, 'M', 0, 1], [60, 'M', 351, 1], [60, 'M', 80, 0.09], [60, 'M', 80, ''], [60, 'M', 80, 1, '49'], [60, 'M', 80, 1, 'x']]) expect(crcl(...input), String(input)).toBeNull();
  });
});

describe('examination', () => {
  const values = NIHSS_ITEMS.map(item => item.options.map(option => option.match(/\((\d|UN)\)$/)[1]));
  const exam = pick => Object.fromEntries(NIHSS_ITEMS.map((item, index) => [item.id, pick(values[index], index)]));
  it('sums the 15 NIHSS items to 42, leaves UN out and never totals a partial examination', () => {
    // NIH form maxima: 1a–1c 3, 2, 2; gaze 2; visual 3; face 3; limbs 4 each; ataxia 2; sensory 2; language 3; dysarthria 2; extinction 2.
    expect(values.map(scores => Math.max(...scores.filter(score => score !== 'UN')))).toEqual([3, 2, 2, 2, 3, 3, 4, 4, 4, 4, 2, 2, 3, 2, 2]);
    // Untestable is allowed only for the limb, ataxia and dysarthria items.
    expect(values.flatMap((scores, index) => scores.includes('UN') ? [index] : [])).toEqual([6, 7, 8, 9, 10, 13]);
    expect(scoreNIHSS(exam(scores => String(Math.max(...scores.filter(score => score !== 'UN')))))).toMatchObject({ score: 42, max: 42, detail: '' });
    values.forEach((scores, index) => scores.forEach(score => expect(scoreNIHSS(exam((_, at) => at === index ? score : '0'))).toMatchObject({ score: score === 'UN' ? 0 : Number(score), detail: score === 'UN' ? '1 item untestable (UN), not counted' : '' })));
    NIHSS_ITEMS.forEach(item => { for (const bad of [undefined, '', '5', 0]) expect(scoreNIHSS({ ...exam(() => '0'), [item.id]: bad })).toBeNull(); });
    expect(scoreNIHSS({ ...exam(() => '0'), consciousness: '2', filled: ['consciousness', 'visual', 'sensory'] }).detail).toBe('2 items set to 0 together, not scored individually');
  });
  it('totals the GCS only when every component is testable', () => {
    for (let eye = 1; eye <= 4; eye += 1) for (let verbal = 1; verbal <= 5; verbal += 1) for (let motor = 1; motor <= 6; motor += 1) expect(scoreGCS({ eye: String(eye), verbal: String(verbal), motor: String(motor) })).toEqual({ score: eye + verbal + motor, max: 15, detail: `E${eye} V${verbal} M${motor}` });
    expect(scoreGCS({ eye: '4', verbal: 'UN', motor: '6' })).toEqual({ category: 'E4, V NT, M6', detail: 'No total: a component is not testable (NT)' });
    for (const bad of [{ eye: '5' }, { verbal: '6' }, { motor: '7' }, { motor: '0' }, { eye: '' }]) expect(scoreGCS({ eye: '4', verbal: '5', motor: '6', ...bad })).toBeNull();
  });
});

describe('hemorrhage', () => {
  const volume = (a, b, thicknessMm, numSlices) => measureICHVolume({ a: String(a), b: String(b), thicknessMm: String(thicknessMm), numSlices: String(numSlices) });
  it('is ABC/2 with C from slices × thickness, never rounded up to 30 mL', () => {
    for (const a of [0.7, 2, 4.3, 14.9]) for (const b of [0.5, 3.1, 9]) for (const t of [2.5, 5, 10]) for (const n of [1, 4, 12]) near(volume(a, b, t, n).score, a * b * t * n / 20, 0.1, `${a}×${b}×${t}×${n}`);
    expect(volume(4, 3, 5, 10).score).toBe(30);
    expect(volume(4, 2.998, 5, 10).score).toBe(29.9);
    for (const input of [['', 3, 5, 10], [4, 0, 5, 10], [4, 3, 0, 10], [4, 3, 5, 0], [4, 3, 5, 2.5]]) expect(volume(...input)).toBeNull();
  });
  it('cautions at 15 cm, above 500 mL and for a thickness that looks like centimeters', () => {
    const caution = (...input) => volume(...input).cautions[0] || '';
    for (const input of [[15, 3, 5, 10], [4, 15, 5, 10], [4, 3, 5, 30], [14, 14, 10, 6]]) expect(caution(...input), String(input)).toMatch(/^Check units/);
    expect(caution(4, 3, 0.5, 10)).toContain('C (slices × thickness) = 0.5 cm');
    expect([caution(14.9, 3, 5, 10), caution(4, 3, 0.625, 60)]).toEqual(['', '']);
  });
  it('scores Hemphill 2001: GCS 3–4 = 2, 5–12 = 1; age ≥80, volume ≥30 mL, IVH, infratentorial 1 each', () => {
    for (const gcs of [3, 4, 5, 12, 13, 15]) for (const age of [18, 79, 80]) for (const ml of ['0.1', '29.9', '30', '500']) for (const ivh of [true, false]) for (const infratentorial of [true, false]) {
      const expected = (gcs < 5 ? 2 : gcs < 13 ? 1 : 0) + Number(age >= 80) + Number(Number(ml) >= 30) + Number(ivh) + Number(infratentorial);
      expect(scoreICH({ age: String(age), gcsTotal: String(gcs), volumeMl: ml, ivh, infratentorial })).toMatchObject({ score: expected, max: 6 });
    }
    const complete = { age: '60', gcsTotal: '15', volumeMl: '10', ivh: false, infratentorial: false };
    for (const bad of [{ age: '17' }, { age: '' }, { gcsTotal: '2' }, { gcsTotal: '16' }, { volumeMl: '0' }, { volumeMl: '500.1' }, { ivh: undefined }, { infratentorial: 'false' }]) expect(scoreICH({ ...complete, ...bad })).toBeNull();
  });
});

describe('trial screens', () => {
  it('DAWN: ≥80 y NIHSS ≥10 core <21; <80 y NIHSS ≥10 core <31 or NIHSS ≥20 core <51; 6–24 h', () => {
    for (const age of [18, 79, 80, 95]) for (const nihss of [9, 10, 19, 20, 42]) for (const core of [0, 20.9, 21, 30.9, 31, 50.9, 51]) for (const hours of [5.99, 6, 24, 24.01]) {
      const group = hours < 6 || hours > 24 ? null : age >= 80 ? nihss >= 10 && core < 21 ? 'A' : null : nihss >= 10 && core < 31 ? 'B' : nihss >= 20 && core < 51 ? 'C' : null;
      expect(screenDAWN({ age, nihss, coreMl: core, hours }).category, `${age}/${nihss}/${core}/${hours}`).toBe(group ? `Group ${group} screen met` : 'Screen not met');
    }
    expect(screenDAWN({ age: 70, nihss: 12, coreMl: '', hours: 8 })).toBeNull();
  });
  it('DEFUSE 3: 18–90 y, NIHSS ≥6, core <70, ratio ≥1.8, mismatch ≥15 mL, 6–16 h, CT ASPECTS ≥6', () => {
    for (const age of [17, 18, 90, 91]) for (const nihss of [5, 6]) for (const [core, total] of [[0, 14.9], [0, 15], [10, 24.9], [10, 25], [21, 37.7], [21, 37.8], [69.9, 126], [70, 200]]) for (const hours of [5.99, 6, 16, 16.01]) for (const aspects of ['', '5', '6']) for (const perfusionModality of ['ct', 'mri']) {
      const met = age >= 18 && age <= 90 && nihss >= 6 && core < 70 && total * 10 >= core * 18 && total - core >= 15 && hours >= 6 && hours <= 16 && (perfusionModality === 'mri' || aspects !== '5');
      expect(screenDEFUSE3({ age, nihss, coreMl: core, hypoperfusedMl: total, hours, aspects, perfusionModality }).category, `${age}/${nihss}/${core}/${total}/${hours}/${aspects}/${perfusionModality}`).toBe(met ? 'Screen met' : 'Screen not met');
    }
    const entry = { age: 60, nihss: 12, coreMl: 40, hypoperfusedMl: 100, hours: 8, perfusionModality: 'ct' };
    expect(screenDEFUSE3(entry).detail).toContain('Confirm NCCT ASPECTS ≥6');
    expect(screenDEFUSE3({ ...entry, hypoperfusedMl: 39 }).category).toBe('Check the volumes');
    expect([screenDEFUSE3({ ...entry, aspects: '11' }), screenDEFUSE3({ ...entry, perfusionModality: '' })]).toEqual([null, null]);
  });
  it('large core: names the trials an entry overlaps and none outside them', () => {
    const entry = { age: '70', nihss: '15', hours: '5', premorbidMRS: '0', vessel: 'M1', aspects: '4' };
    const trials = more => screenLargeCore({ ...entry, ...more }).detail.match(/overlaps ([^.]*)\./)?.[1] ?? null;
    expect(trials()).toBe('RESCUE-Japan LIMIT, TENSION, SELECT-2, ANGEL-ASPECT, TESLA');
    expect(trials({ hours: '12' })).toBe('TENSION, SELECT-2, ANGEL-ASPECT, TESLA');
    expect(trials({ hours: '12.1' })).toBe('SELECT-2, ANGEL-ASPECT, TESLA');
    expect(trials({ hours: '12', premorbidMRS: '2' })).toBe('TENSION');
    expect(trials({ hours: '12', age: '86', nihss: '26' })).toBeNull();
    expect(trials({ aspects: '1', hours: '6.5' })).toBe('LASTE');
    expect(trials({ aspects: '1', hours: '6.6' })).toBeNull();
    expect(trials({ aspects: '', coreMl: '50' })).toBe('SELECT-2');
    expect(trials({ aspects: '', coreMl: '49.9' })).toBeNull();
    expect(screenLargeCore({ ...entry, aspects: '1', coreMl: '60', hours: '8' }).detail).toContain('SELECT2 excluded NCCT ASPECTS 0–2');
    expect(screenLargeCore({ ...entry, vessel: 'OTHER' }).category).toBe('Vessel not modeled');
    for (const bad of [{ aspects: '' }, { aspects: '11' }, { aspects: '4', coreMl: 'x' }, { age: '17' }, { premorbidMRS: '' }, { vessel: '' }]) expect(screenLargeCore({ ...entry, ...bad })).toBeNull();
  });
});

describe('acute DAPT screen', () => {
  const entry = { age: '60', strokeType: 'ischemic', nihss: '3', hours: '24', hemorrhageExcluded: true, noncardioembolicConfirmed: true, reperfusionExcluded: true, anticoagulation: 'none', antiplateletContraindicationsReviewed: true, ichRisk: 'reviewed', atherosclerotic: false, lvdSymptomatic: false, cyp2c19LOF: false };
  const tia = { strokeType: 'tia', nihss: undefined, abcd2: '4' };
  const regimen = more => screenDAPT({ ...entry, ...more })?.category;
  it.each([
    ['minor stroke at 24 h', {}, 'Clopidogrel + aspirin'],
    ['minor stroke past 24 h', { hours: '24.01' }, 'Individualized review'],
    ['the same with an atherosclerotic cause', { hours: '24.01', atherosclerotic: true }, 'Clopidogrel + aspirin'],
    ['an atherosclerotic cause past 72 h', { hours: '72.01', atherosclerotic: true }, 'Individualized review'],
    ['a CYP2C19 carrier', { cyp2c19LOF: true }, 'Ticagrelor + aspirin (CHANCE-2)'],
    ['NIHSS 4–5', { nihss: '5' }, 'Ticagrelor + aspirin'],
    ['NIHSS 4–5 with an atherosclerotic cause', { nihss: '5', atherosclerotic: true }, 'Clopidogrel + aspirin'],
    ['NIHSS 6', { nihss: '6' }, 'Individualized review'],
    ['high-risk TIA', tia, 'Clopidogrel + aspirin'],
    ['lower-risk TIA', { ...tia, abcd2: '3' }, 'Individualized review'],
    ['lower-risk TIA with symptomatic stenosis', { ...tia, abcd2: '3', lvdSymptomatic: true }, 'Ticagrelor + aspirin'],
    ['high bleeding risk', { ichRisk: 'high' }, 'Individualized review'],
    ['stopped anticoagulation', { anticoagulation: 'stopped' }, 'Clopidogrel + aspirin'],
    ['ongoing or indicated anticoagulation', { anticoagulation: 'ongoing' }, 'Individualized review'],
    ['prophylactic anticoagulation', { anticoagulation: 'prophylaxis' }, 'Individualized review'],
    ['a leftover NIHSS in a TIA', { ...tia, nihss: '20' }, 'Clopidogrel + aspirin']
  ])('%s', (_, more, expected) => expect(regimen(more)).toBe(expected));
  it('selects no regimen when a safety item is No, and shows nothing while one is unanswered', () => {
    for (const key of ['hemorrhageExcluded', 'noncardioembolicConfirmed', 'reperfusionExcluded', 'antiplateletContraindicationsReviewed']) expect(regimen({ [key]: false })).toBe('No regimen selected');
    for (const key of Object.keys(entry)) expect(screenDAPT({ ...entry, [key]: undefined }), key).toBeNull();
    for (const bad of [{ age: '17' }, { nihss: '43' }, { hours: '-1' }, { ...tia, abcd2: '8' }, { ...tia, abcd2: undefined }]) expect(screenDAPT({ ...entry, ...bad })).toBeNull();
    expect(resultCautions(screenDAPT({ ...entry, lvdSymptomatic: true })).join()).toContain('within 2 weeks');
  });
});

describe('worksheet state', () => {
  const state = (id, answers, note, weightUnit = 'kg') => ({ ...newCalculatorState(), note: { ...newCalculatorState().note, ...note }, weightUnit, supplementary: { [id]: answers } });
  it('copies the figure, detail and cautions on screen, with the limits', () => {
    const cases = [state('tnk', { lytic: 'tnk-label' }, { weight: '25' }), state('crcl', { creatinine: '1' }, { age: '60', sex: 'F', weight: '80', heightCm: '100' }), state('ich-volume', { a: '15', b: '3', thicknessMm: '5', numSlices: '4' })];
    for (const entered of cases) {
      const item = definition(Object.keys(entered.supplementary)[0]), parts = calculatorResultParts(entered, item), value = calculatorProgress(entered, item).value, copied = reviewedCalculatorText(entered, item);
      expect(resultCautions(value).length).toBeGreaterThan(0);
      for (const text of [parts.figure, parts.detail, ...resultCautions(value), item.limits]) expect(copied).toContain(text);
    }
  });
  it('shows no dose, and nothing to copy, for a weight it cannot use', () => {
    for (const weight of ['', '0', '350.1']) {
      const entered = state('tnk', { lytic: 'tnk' }, { weight });
      expect([calculatorProgress(entered, definition('tnk')).value, reviewedCalculatorText(entered, definition('tnk'))]).toEqual([null, '']);
    }
  });
  it('gives every moved worksheet an engine that shows nothing before entries, and knows an answered No as an entry', () => {
    const fresh = newCalculatorState();
    expect(hasCalculatorEntries(fresh)).toBe(false);
    expect(hasCalculatorEntries(state('ich-score', { ivh: false }))).toBe(true);
    for (const id of Object.keys(BEDSIDE_ENGINES)) expect([id, calculatorProgress(fresh, definition(id)).complete]).toEqual([id, false]);
  });
});
