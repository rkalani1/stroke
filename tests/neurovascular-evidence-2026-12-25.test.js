// SAH, CVT, subdural hematoma and less common neurovascular cards, evidence review of 2026-12-25. Numbers come from PubMed
// abstracts or PMC full texts read that day (PMIDs below); grades come from the archived guideline transcriptions or, where only
// an abstract is readable (SNIS 2026), from PubMed.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine, searchReference } from '../src/reference-search.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const urls = record => record.sources.map(source => source.url);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const text = record => [record.summary, ...record.consider, record.caution].join(' ');

describe('neurovascular evidence cards (2026-12-25 review)', () => {
  it('says what to do after a negative CT for sudden severe headache', () => {
    // AHA/ASA aSAH 2023: sah-2023-6 CT then LP after 6 h or with a new deficit (I, B-NR); -7 CT within 6 h (IIa, B-NR); -9 DSA (I, B-NR).
    const card = topic('thunderclap-sah-evaluation');
    expect(bottomLine(card.summary)).toContain('non-contrast CT first, then LP if CT is negative and the patient presented more than 6 h after onset or has a new neurologic deficit (AHA/ASA 2023, COR 1)');
    expect(card.summary).toContain('Within 6 h and with no new deficit, a negative CT on a high-quality scanner read by a board-certified neuroradiologist is reasonable to exclude aSAH (2a)');
    expect(card.summary).toContain('SAH with a negative or inconclusive CTA and high suspicion of an aneurysm: DSA (COR 1)');
    // ACEP 2019 as restated in PMID 31944291 (Level B) and PMID 42712915 (normal neurologic examination; CTA option Level C).
    expect(card.consider[1]).toContain('when the neurologic exam is normal (Level B)');
    expect(topic('sah').related.filter(link => link.href === '#/evidence/thunderclap-sah-evaluation')).toHaveLength(1);
  });

  it('puts nimodipine first and calls the transfusion threshold in aSAH unsettled', () => {
    const card = topic('sah-critical-care');
    expect(bottomLine(card.summary)).toMatch(/^Give enteral nimodipine early \(AHA 2023, COR 1, A; ESO 2026, strong\)/);
    // SAHaRA (PMID 39655786); 3 SAH trials (PMID 41573325); 5 trials in anemic patients with acute brain injury (PMID 41412628).
    // The SAHaRA numbers stand on its study card, shown on the same page (density pass of the same day).
    for (const result of ['SAHaRA (transfuse at Hb ≤10 vs optional at ≤8 g/dL)', 'pooled SAH trials (RR 0.88, 95% CI 0.77–1.01)', 'anemic patients with acute brain injury (RR 0.89, 0.84–0.95)']) expect(card.consider[0]).toContain(result);
    expect(data.studies.find(record => record.id === 'sahara')).toMatchObject({ relatedTopic: 'sah-critical-care', result: expect.stringContaining('33.5% versus 37.7% (RR 0.88; 95% CI 0.72–1.09') });
    for (const record of [card, topic('sah')]) {
      expect(text(record), record.id).toMatch(/transfusion threshold is unsettled/);
      expect(urls(record), record.id).toEqual(expect.arrayContaining(['39655786', '41412628', '41573325'].map(pubmed)));
    }
    // eso-sah-2026-pico6a-c2, expert consensus.
    expect(card.consider[1]).toContain('plain CT plus CT perfusion at least once between days 4 and 14 (ESO 2026 consensus)');
    // eso-sah-2026-pico7-c2, -c3 and -c4, expert consensus.
    expect(card.atAGlance).toContainEqual({ situation: 'Hydrocephalus with reduced consciousness', action: 'Obstructive: EVD. Communicating without major mass effect: lumbar drainage or repeated punctures first', grade: 'ESO 2026 · expert consensus' });
    expect(card.atAGlance).toContainEqual({ situation: 'Hydrocephalus on imaging only', action: 'Do not drain CSF when consciousness is normal', grade: 'ESO 2026 · expert consensus' });
  });

  it('does not let a negative D-dimer or plain CT exclude CVT', () => {
    // PMID 43217901: D-dimer at 500 ng/mL, 12 studies. ESO 2017 (PMID 31008314): weak suggestion with two exceptions.
    const item = topic('cvt').consider[1];
    expect(item).toMatch(/^A negative D-dimer or plain CT does not exclude CVT: get venography when suspicion is intermediate or high/);
    expect(item).toContain('91.1%, 95% CI 85.9–94.6');
    expect(item).toContain('except with isolated headache or symptoms >1 week (weak)');
  });

  it('gives pooled results and society grades for MMA embolization', () => {
    const card = topic('chronic-subdural-hematoma');
    expect(bottomLine(card.summary)).toContain('better survival or function is not established');
    // PMID 43130876: 9 RCTs, 2,105 surgical allocations. PMID 42055825 (SNIS): class I, A; IIa, B-NR; I, C-EO. PMID 41608698 (SVIN): 1, B-R.
    expect(card.summary).toContain('0.50 (95% CI 0.32–0.77) for treatment failure, 0.46 (0.28–0.75) for reoperation and 0.38 (0.13–1.09, not significant) for symptomatic recurrence');
    expect(card.atAGlance).toEqual(expect.arrayContaining([
      { situation: 'Symptomatic, surgical drainage planned', action: 'Add MMA embolization to lower the risk of recurrence needing another intervention, weighed against procedural risk', grade: 'SNIS 2026 · Class I, A' },
      { situation: 'Symptomatic, nonemergent, nonrecurrent; surgery or not', action: 'Consider embolization as an adjunct to standard care', grade: 'SVIN 2025 · Class 1, B-R' },
      { situation: 'High surgical risk, bleeding diathesis or older age', action: 'Embolization alone is reasonable if the hematoma does not need evacuation now', grade: 'SNIS 2026 · Class IIa, B-NR' },
      { situation: 'Before embolization', action: 'Have the interventional team check for dangerous collaterals', grade: 'SNIS 2026 · Class I, C-EO' }]));
    expect(card.consider[0]).toContain('embolization-related serious adverse events occurred in 2.0% in EMBOLISE, including 2 disabling strokes');
    // MEMBRANE full text (PMC13270299): one-sided test with a 90% CI; 99 of 376 primary outcomes missing.
    expect(card.caution).toContain('one-sided test (OR 0.53, 90% CI 0.31–0.91) and imputed missing primary-outcome data in 26%');
    expect(urls(card)).toEqual(expect.arrayContaining(['42055825', '41608698', '43130876', '42617993', '41118661'].map(pubmed)));
  });

  it('lists RCVS2 points that add up to the published range', () => {
    // Points and range from PMC13846756 (PMID 40022870); cut-offs from the derivation study (PMID 30635475).
    const [, items, low, high] = topic('rcvs-pres').summary.match(/RCVS2 \((.+?); range (−\d+) to \+(\d+)\)/);
    const points = items.match(/[+−]\d+/g).map(value => Number(value.replace('−', '-')));
    expect(points).toEqual([5, 3, 1, 1, -2]);
    expect(points.filter(value => value < 0).reduce((sum, value) => sum + value, 0)).toBe(Number(low.replace('−', '-')));
    expect(points.filter(value => value > 0).reduce((sum, value) => sum + value, 0)).toBe(Number(high));
    expect(topic('rcvs-pres').summary).toContain('3–4 is indeterminate');
  });

  it('states acute-treatment limits for PACNS, CADASIL and spinal cord infarction', () => {
    const pacns = topic('cns-vasculitis');
    expect(pacns.consider[1]).toContain('Do not use MRA routinely in place of DSA (ESO 2023, strong; very low certainty)');
    expect(pacns.consider[3]).toContain('consider IVT if there is no absolute contraindication; EVT for LVO is reasonable (ESO 2023, expert consensus)');
    expect(urls(pacns)).toEqual(expect.arrayContaining(['37903069', '34024117', '42562678'].map(pubmed)));
    // AHA 2023 (PMID 37602377), ungraded: 69% (11/16) had symptoms lasting hours to weeks after catheter angiography.
    expect(topic('inherited-arteriopathy').consider[1]).toContain('avoid diagnostic catheter angiography (neurologic symptoms for hours to weeks in 11 of 16)');
    // secondary-prevention-2021-135 (IIb, B-NR): the same limit as on the young-stroke card.
    expect(topic('inherited-arteriopathy').consider[0]).toContain('its value for preventing recurrent stroke is uncertain (AHA 2021, 2b)');
    expect(urls(topic('inherited-arteriopathy'))).toContain(pubmed('34024117'));
    // PMID 42544504: 96 matched pairs; deaths 13.5% with standard antiplatelet care vs 29.2% with thrombolysis.
    expect(topic('spinal-cord-infarction').caution).toContain('mortality was higher with thrombolysis than with antiplatelet therapy within 48 h (29.2 vs 13.5%; hypothesis-generating)');
  });

  it('sets neutral trials beside the positive ones for investigational adjuncts', () => {
    const card = topic('research-adjuncts');
    // RICAMIS (PMID 35972485), SERIC-IVT (39772709); ais-2026-11 (3: No Benefit, B-R).
    expect(card.summary).toContain('positive in RICAMIS (moderate stroke within 48 h, open-label; mRS 0–1 67.4 vs 62.0%) and SERIC-EVT (after EVT), neutral in RESIST (prehospital), SERIC-IVT (after IVT) and EnTRIPS (after EVT)');
    const row = situation => card.atAGlance.find(item => item.situation.startsWith(situation));
    expect(row('Remote ischemic conditioning')).toEqual({ situation: 'Remote ischemic conditioning', action: 'Do not start it in the ambulance; in-hospital trials are inconsistent', grade: 'AHA 2026 · COR 3: No Benefit, LOE B-R (ambulance) · ais-2026-11' });
    expect(row('Cooling')).toEqual({ situation: 'Cooling', action: 'No induced hypothermia in normothermic patients; two RCTs of intra-arterial cold saline during EVT conflict', grade: 'AHA 2026 · COR 3: No Benefit, LOE B-R (hypothermia); CHILL-ART, FOCUS (trials) · ais-2026-80' });
    // The row names the two cooled-saline trials; their figures stand on the study cards.
    const study = id => data.studies.find(record => record.id === id);
    expect(study('ia-cooled-saline-2026')).toMatchObject({ relatedTopic: 'research-adjuncts', headline: expect.stringContaining('54.7 vs 39.8% (adjusted RR 1.36)') });
    expect(study('focus-ia-cooling')).toMatchObject({ relatedTopic: 'research-adjuncts', headline: expect.stringContaining('adjusted cOR 1.16, 95% CI 0.75–1.79') });
    // RESCUE BT2 (PMID 37256974); pooled tirofiban with EVT (PMID 43193741).
    expect(card.consider[0]).toContain('as a 2-day infusion, over aspirin at NIHSS ≥5 without LVO or MeVO');
    expect(card.consider[0]).toContain('(RESCUE BT2 29.1 vs 22.2%; sICH 1.0 vs 0%; secondary end points not consistent)');
    expect(card.summary).toContain('mRS 0–2 was not significantly better (RR 1.12, 95% CI 0.97–1.28) and any ICH was more frequent (RR 1.13, 1.01–1.27)');
    // MARVEL (PMID 38329440); corticosteroids for swelling, ais-2026-187 (3: Harm, C-LD).
    expect(row('Corticosteroids')).toMatchObject({ action: expect.stringMatching(/^Do not give them for infarct swelling\./), grade: expect.stringContaining('AHA 2026 · COR 3: Harm, LOE C-LD (swelling)') });
    expect(card.summary).toContain('did not significantly improve 90-day mRS (MARVEL; adjusted generalized OR 1.10, 95% CI 0.96–1.25), although mortality (23.2 vs 28.5%) and sICH (8.6 vs 11.7%) were lower');
    for (const query of ['MARVEL', 'RICAMIS', 'RESCUE BT2']) expect(searchReference(data.topics, query).map(record => record.id), query).toContain('research-adjuncts');
  });

  it('keeps a real check date on every source of these cards', () => {
    for (const id of ['cns-vasculitis', 'inherited-arteriopathy', 'functional-seizures', 'brain-death']) {
      const guideline = topic(id).sources.filter(source => /archived transcription 2026-12-25/.test(source.access));
      expect(guideline.length, id).toBeGreaterThan(0);
      for (const source of guideline) expect(source.checkedAt, source.url).toBe('2026-12-25');
    }
    expect(topic('brain-death').sources.find(source => source.url === pubmed('37821233')).access).toContain('correction (PMID 38175986) could not be read and is not reconciled');
  });
});
