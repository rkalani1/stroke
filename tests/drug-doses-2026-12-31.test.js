// The Doses sections (8.2.0). Every figure here was read in the source its row cites; a change must be read there again.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import { referenceText, searchReference } from '../src/reference-search.js';

const { data } = JSON.parse(readFileSync(new URL('../data/clinical-reference.json', import.meta.url), 'utf8'));
const topic = id => data.topics.find(record => record.id === id);
const dose = (id, drug, use) => topic(id).doses.rows.find(row => row.drug === drug && row.use.startsWith(use));

describe('drug doses', () => {
  it.each([
    ['acute-bp', 'Labetalol', 'Before IVT', '10–20 mg IV over 1–2 min; may repeat once'],
    ['acute-bp', 'Labetalol', 'After IVT', '10–20 mg IV over 1–2 min; may repeat every 10–20 min; maximum 300 mg in 24 h, counting every dose'],
    ['acute-bp', 'Nicardipine', 'Ischemic', 'Start 5 mg/h IV, no bolus; raise by 2.5 mg/h every 5–15 min; maximum 15 mg/h'],
    ['acute-bp', 'Clevidipine', 'Ischemic', 'Start 1–2 mg/h IV; double every 2–5 min; near the target, smaller steps every 5–10 min; maximum 21 mg/h'],
    ['antithrombotic-reversal', '4F-PCC', 'Factor Xa', '50 units/kg IV'],
    ['antithrombotic-reversal', '4F-PCC (Kcentra)', 'Warfarin', 'INR 2 to <4: 25 units/kg, maximum 2,500 units\nINR 4–6: 35 units/kg, maximum 3,500 units\nINR >6: 50 units/kg, maximum 5,000 units'],
    ['antithrombotic-reversal', 'Vitamin K', 'Warfarin', '10 mg IV, infused over 30 min'],
    ['antithrombotic-reversal', 'Plasma (FFP)', 'Warfarin', '10–15 mL/kg IV, with vitamin K 10 mg IV'],
    ['antithrombotic-reversal', 'Idarucizumab', 'Dabigatran', '5 g IV, as two doses of 2.5 g'],
    ['antithrombotic-reversal', 'aPCC or 4F-PCC', 'Dabigatran', '50 units/kg IV of one of them'],
    ['antithrombotic-reversal', 'Protamine', 'Unfractionated', '1 mg IV per 100 units given in the previous 2–3 h; maximum single dose 50 mg'],
    ['antithrombotic-reversal', 'Protamine', 'Enoxaparin', 'Within 8 h: 1 mg per 1 mg of enoxaparin\nAt 8–12 h: 0.5 mg per 1 mg of enoxaparin\nMaximum single dose 50 mg'],
    ['antithrombotic-reversal', 'Protamine', 'Dalteparin', '1 mg per 100 anti-Xa units given in the past 3–5 half-lives; maximum single dose 50 mg'],
    ['antithrombotic-reversal', 'aPCC', 'Fondaparinux', '20 units/kg IV'],
    ['antithrombotic-reversal', 'Activated charcoal', 'Oral', '50 g enterally'],
    ['post-ivt-complications', 'Cryoprecipitate', 'Symptomatic', '10 single-donor units IV (two pools, if your blood bank pools 5)'],
    ['post-ivt-complications', 'Tranexamic acid', 'Symptomatic', '10–15 mg/kg IV over 20 min'],
    ['post-ivt-complications', 'Aminocaproic acid', 'Symptomatic', '4 g IV over the first hour, then 1 g/h for 8 h'],
    ['post-ivt-complications', 'Methylprednisolone', 'Angioedema', '125 mg IV'],
    ['post-ivt-complications', 'Diphenhydramine', 'Angioedema', '50 mg IV'],
    ['post-ivt-complications', 'Famotidine', 'Angioedema', '20 mg IV']
  ])('%s: %s, %s', (id, drug, use, expected) => { expect(dose(id, drug, use).dose).toBe(expected); });

  it('lists no dose beyond those', () => {
    expect(data.topics.filter(record => record.doses).map(record => [record.id, record.doses.rows.length])).toEqual(expect.arrayContaining([['acute-bp', 4], ['antithrombotic-reversal', 11], ['post-ivt-complications', 6]]));
    expect(data.topics.filter(record => record.doses)).toHaveLength(3);
  });

  it('says what the doses rest on, and never credits a guideline table that was not read', () => {
    for (const { doses } of data.topics.filter(record => record.doses)) {
      expect(doses.basis).toMatch(/Check each dose with your local protocol or pharmacy\.$/);
      for (const cite of doses.rows.flatMap(row => row.cites)) expect(cite.label).not.toMatch(/AHA.*2026/);
    }
    expect(topic('acute-bp').doses.basis).toMatch(/not a current guideline/);
    expect(dose('post-ivt-complications', 'Famotidine', 'Angioedema').limits).toMatch(/No epinephrine dose is given/);
    expect(JSON.stringify(data.topics)).not.toMatch(/gives no drug doses|adds no doses/);
  });

  it('keeps the contraindications beside every drug that has them', () => {
    const limits = (id, drug) => topic(id).doses.rows.filter(row => row.drug.includes(drug)).map(row => row.limits);
    for (const text of limits('acute-bp', 'Labetalol')) expect(text).toMatch(/Not with asthma or COPD, severe bradycardia, .*heart block.*, cardiogenic shock, acute heart failure or cocaine toxicity/);
    expect(limits('acute-bp', 'Nicardipine')[0]).toMatch(/Not with advanced aortic stenosis or advanced liver failure/);
    expect(limits('acute-bp', 'Clevidipine')[0]).toMatch(/Not with soy or egg allergy/);
    for (const text of limits('antithrombotic-reversal', '4F-PCC')) expect(text).toMatch(/not with DIC or heparin-induced thrombocytopenia/i);
    for (const text of limits('antithrombotic-reversal', 'aPCC')) expect(text).toMatch(/not with DIC or acute thrombosis/i);
    for (const text of limits('antithrombotic-reversal', 'Protamine')) expect(text).toMatch(/severe allergic reactions/i);
  });

  it('copies each dose with its limits and source', () => {
    const copied = referenceText(topic('antithrombotic-reversal'));
    expect(copied).toContain('• 4F-PCC (Kcentra) (Warfarin, INR 2 or higher): INR 2 to <4: 25 units/kg, maximum 2,500 units; INR 4–6: 35 units/kg, maximum 3,500 units; INR >6: 50 units/kg, maximum 5,000 units. Use no more than 100 kg as the weight.');
    expect(copied).toContain('[NCS/SCCM 2016, reprinted 2026 · Strong, moderate quality; Rate and reactions: Bekka 2024]');
    expect(copied).toContain(`Doses: ${topic('antithrombotic-reversal').doses.basis}`);
  });

  it.each([['labetalol dose', 'acute-bp'], ['nicardipine', 'acute-bp'], ['Kcentra', 'antithrombotic-reversal'], ['protamine dose', 'antithrombotic-reversal'], ['enoxaparin reversal', 'antithrombotic-reversal'], ['cryoprecipitate', 'post-ivt-complications'], ['angioedema', 'post-ivt-complications']])('finds "%s"', (query, id) => {
    expect(searchReference(data.topics, query)[0].id).toBe(id);
  });

  it('refuses a dose without limits, or citing a source that is not on its card', () => {
    const broken = change => { const copy = structuredClone(data); change(copy.topics.find(record => record.id === 'acute-bp').doses.rows[0]); return validateClinicalReference(copy, { now: new Date('2027-01-01') }).filter(error => error.includes('doses')); };
    expect(broken(() => {})).toEqual([]);
    expect(broken(row => { delete row.limits; })).toHaveLength(1);
    expect(broken(row => { row.cites = []; })).toHaveLength(1);
    expect(broken(row => { row.cites[0].url = 'https://pubmed.ncbi.nlm.nih.gov/1/'; })).toHaveLength(1);
  });
});
