import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { searchReference, namesStudy, namesTopic, oneSlip, alternativeQueries, unbroken, displaySource, referenceText } from '../src/reference-search.js';

const data = readClinicalReference();
const ids = (records, query, setting = 'all') => searchReference(records, query, setting).map(record => record.id);

describe('evidence retrieval aliases', () => {
  it.each([
    ['CHANCE2', 'chance-2'], ['CHANCE 2', 'chance-2'], ['CHANCE-2', 'chance-2'],
    ['DEFUSE3', 'defuse-3'], ['DEFUSE 3', 'defuse-3'], ['DEFUSE-3', 'defuse-3'],
    ['SELECT 2', 'select2'], ['SELECT2', 'select2'], ['SELECT-2', 'select2'],
  ])('finds and prioritizes the exact known identifier %s', (query, id) => {
    const matches = ids(data.studies, query);
    expect(matches[0]).toBe(id);
    expect(matches).toEqual(ids(data.studies, id));
    expect(matches).not.toContain('close');
  });
  it('combines numbered study aliases with clinical terms and care-setting filters', () => {
    expect(ids(data.studies, 'DAPT CHANCE2', 'clinic')).toEqual(['chance-2']);
    expect(ids(data.studies, 'DAPT CHANCE2', 'on-call')).toEqual([]);
    expect(ids(data.studies, 'perfusion DEFUSE3')).toEqual(['defuse-3']);
    expect(ids(data.studies, 'SELECT 20')).not.toContain('select2');
    expect(ids(data.studies, 'CHANCE20')).not.toContain('chance-2');
    expect(ids(data.studies, 'DEFUZE3')).toEqual([]);
  });
  it('expands AFib as a whole-word alias across topic and study searches', () => {
    for (const records of [data.topics, data.studies]) {
      expect(ids(records, 'AFib')).toEqual(ids(records, 'atrial fibrillation'));
      expect(ids(records, 'AFib anticoagulation')).toEqual(ids(records, 'atrial fibrillation anticoagulation'));
      expect(ids(records, 'afibbed')).toEqual([]);
    }
    expect(ids(data.topics, 'AFib')).toContain('af-prevention');
    expect(ids(data.studies, 'AFib')).toContain('elan');
  });
  it('keeps general clinical word/number searches separate rather than fusing them into identifiers', () => {
    const records = [{ id: 'example', title: 'DAPT review', keywords: [], settings: ['hospital'], sources: [], summary: 'Review the duration of 21 days.' }];
    expect(ids(records, 'DAPT 21 days')).toEqual(['example']);
    expect(ids(data.studies, 'POINT')[0]).toBe('point');
    expect(ids(data.studies, 'POINT').length).toBeGreaterThan(1);
  });

  it('maps common drug and procedure abbreviations to the terms the cards use', () => {
    for (const query of ['tPA', 't-PA', 'rt-PA', 'rtPA']) {
      const matches = ids(data.studies, query);
      expect(matches).toEqual(expect.arrayContaining(['ninds-tpa', 'ecass-3', 'extend', 'wake-up']));
      expect(matches).toEqual(ids(data.studies, 'alteplase'));
    }
    expect(ids(data.topics, 'TNK')).toEqual(expect.arrayContaining(['thrombolytic-choice', 'acute-reperfusion']));
    expect(ids(data.topics, 'TNKase')).toEqual(ids(data.topics, 'tenecteplase'));
    expect(ids(data.topics, 'DOAC')).toEqual(expect.arrayContaining(['af-timing', 'antithrombotic-reversal', 'cvt']));
    expect(ids(data.topics, 'NOAC')).toEqual(ids(data.topics, 'DOAC'));
    expect(ids(data.topics, 'LVO')).toEqual(ids(data.topics, 'large vessel occlusion'));
    expect(ids(data.topics, 'MeVO')).toContain('medium-distal-evt');
    expect(ids(data.topics, 'EVT')).toEqual(ids(data.topics, 'thrombectomy'));
    expect(ids(data.topics, 'MT')).toEqual(ids(data.topics, 'thrombectomy'));
    expect(ids(data.topics, 'IVT')).toEqual(ids(data.topics, 'thrombolysis'));
    // Abbreviations kept as written still match themselves.
    for (const query of ['ICH', 'SAH', 'CVT', 'PFO']) expect(ids(data.topics, query).length).toBeGreaterThan(0);
    // Whole words only: "tpas" or "mtici" are not rewritten.
    expect(ids(data.topics, 'tpas')).toEqual([]);
    expect(ids(data.topics, 'mTICI').length).toBeGreaterThan(0);
  });
});

describe('evidence search results', () => {
  it.each([
    ['bp target ich', 'ich-management'], ['what is the bp target for ich', 'ich-management'], ['TIA', 'tia-evaluation'], ['doac timing', 'af-timing'],
    ['PFO', 'pfo'], ['basilar', 'basilar-occlusion'], ['dissection', 'dissection'], ['PRES', 'rcvs-pres'], ['large core', 'large-core-evt'],
  ])('lists the topic that answers "%s" first', (query, id) => {
    expect(ids(data.topics, query)[0]).toBe(id);
  });
  it('ranks title words above keywords, and keywords above the text', () => {
    const record = (id, title, keywords, summary) => ({ id, title, keywords, settings: ['clinic'], sources: [], summary });
    const records = [record('text', 'Discharge plan', [], 'Review the carotid stent.'), record('keyword', 'Restenosis', ['carotid stent'], 'Review.'), record('title', 'Carotid stent care', [], 'Review.')];
    expect(ids(records, 'carotid stent')).toEqual(['title', 'keyword', 'text']);
  });
  it('knows a study by its own name, however it is spaced, with or without "trial"', () => {
    const study = id => data.studies.find(record => record.id === id);
    expect(ids(data.studies, 'ELAN trial')).toEqual(ids(data.studies, 'ELAN'));
    for (const query of ['chance 2', 'CHANCE2', 'CHANCE-2 trial']) expect(namesStudy(study('chance-2'), query), query).toBe(true);
    for (const query of ['CHANCE', 'dapt', 'chance 2 dapt']) expect(namesStudy(study('chance-2'), query), query).toBe(false);
    expect(namesStudy({ id: 'hope-post-evt-bp', title: 'HOPE (post-EVT BP) — reperfusion-guided targets' }, 'hope')).toBe(true);
  });
  it('calls a topic the best match only when the query names it, not when the topic just mentions the words', () => {
    const topic = { id: 'dissection', title: 'Cervical artery dissection', keywords: ['vertebral'], summary: 'DAPT duration is individual.' };
    for (const query of ['dissection of the neck', 'Vertebral artery', 'dissect']) expect(namesTopic(topic, query), query).toBe(true);
    for (const query of ['DAPT duration', 'the duration', ' ']) expect(namesTopic(topic, query), query).toBe(false);
  });
  it('reads one slip of the hand, never one drug as another', () => {
    for (const [typed, word] of [['tenectaplase', 'tenecteplase'], ['anuerysm', 'aneurysm'], ['disection', 'dissection'], ['alteeplase', 'alteplase']]) expect(oneSlip(typed, word), typed).toBe(true);
    for (const [typed, word] of [['nifedipine', 'nimodipine'], ['reteplase', 'alteplase'], ['edoxaban', 'apixaban']]) expect(oneSlip(typed, word), typed).toBe(false);
  });
  it('suggests the corrected query, else its known words, else nothing', () => {
    const topics = [{ id: 'lytic', title: 'Thrombolysis with tenecteplase', keywords: ['dose'], settings: ['on-call'], sources: [], summary: 'Weigh the patient.' }];
    const studies = [{ id: 'sah', title: 'BRANT — oral nimodipine', keywords: ['vasospasm'], settings: ['hospital'], sources: [], question: 'Outcome?' }];
    const suggest = query => alternativeQueries({ topics, studies }, query);
    expect(suggest('tenectaplase dose')).toEqual(['tenecteplase dose']);
    expect(suggest('vasospasm dose')).toEqual(['vasospasm', 'dose']);
    expect(suggest('nifedipine')).toEqual([]);
    expect(suggest('zzqx')).toEqual([]);
  });
});

describe('grade and source lines', () => {
  it('drops this library\'s record ids and keeps pages, sections, PICO questions and guideline numbers', () => {
    for (const [line, shown] of [
      ['AHA 2026 · COR 1 · ais-2026-98, -84', 'AHA 2026 · COR 1'], ['AHA 2022 · COR 3: Harm · ich-2022-22', 'AHA 2022 · COR 3: Harm'],
      ['AHA/ASA AIS 2026 · ais-2026-77 · p. 35', 'AHA/ASA AIS 2026 · p. 35'], ['ESO/EANS ICH 2025 · eso-ich-2025-pico3.3.1.1-c1 · PICO 3.3.1.1', 'ESO/EANS ICH 2025 · PICO 3.3.1.1'],
      ['AHA 2026 · COR 1 · ais-2026-115, -116; perfusion COR 2a · ais-2026-55', 'AHA 2026 · COR 1; perfusion COR 2a'], ['AHA 2026 · COR 1 · ais-2026-113; ESO/ESMINT 2024 · weak', 'AHA 2026 · COR 1; ESO/ESMINT 2024 · weak'],
      ['NCS/SCCM 2026 · Rec 1-1', 'NCS/SCCM 2026 · Rec 1-1'], ['TIMELESS, TNK-PLUS; ATTENTION LATE (basilar)', 'TIMELESS, TNK-PLUS; ATTENTION LATE (basilar)'],
    ]) expect(displaySource(line).replaceAll('\u00a0', ' ')).toBe(shown);
  });
  it('keeps a number with its unit, COR with its class and a dot with the word before it', () => {
    for (const [line, shown] of [
      ['Within 1 h, 10 mg or 30 mL', 'Within 1~h, 10~mg or 30~mL'], ['COR 2a; COR 3: Harm', 'COR~2a; COR~3: Harm'], ['AHA 2026 · COR 1 · p. 35', 'AHA 2026~· COR~1~· p. 35'],
      ['6 hours, 2 or 3 days', '6 hours, 2 or 3 days'],
    ]) expect(unbroken(line)).toBe(shown.replaceAll('~', '\u00a0'));
  });
  it('leaves something to read on every line, while search and the copied text keep the ids', () => {
    for (const topic of data.topics) for (const line of [...(topic.atAGlance || []).map(row => row.grade), ...(topic.recommendations || []).map(rec => rec.source)]) {
      expect(displaySource(line), line).toMatch(/\S/);
      expect(displaySource(line), line).not.toMatch(/[a-z]-20\d\d-/);
    }
    const topic = data.topics.find(record => record.id === 'acute-bp'), rec = topic.recommendations.find(record => /^ais-2026-/.test(record.id));
    expect(referenceText(topic)).toContain(rec.id);
    expect(ids(data.topics, rec.id)).toContain('acute-bp');
  });
});
