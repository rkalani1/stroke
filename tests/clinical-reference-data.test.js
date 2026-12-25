import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { publicSourceUrl, validateClinicalReference } from '../scripts/validate-reference.mjs';
import { searchReference, summarySentences } from '../src/reference-search.js';

import { readClinicalReference } from '../scripts/reference-data.mjs';
import { isDeepStrictEqual } from 'node:util';
const read = path => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const canonical = readClinicalReference();
// Review cutoff: source checkedAt dates may not postdate the latest evidence review (2026-12-25).
const now = new Date('2026-12-25T23:59:59Z');
const validate = data => validateClinicalReference(data, { now });
const changed = change => { const data = structuredClone(canonical); change(data); return data; };

describe('bounded clinical-reference data', () => {
  it('validates all topics, calculator presentations and completed studies against the source/route contract', () => {
    // 7.14.0: + chronic subdural hematoma, hyperperfusion syndrome, carotid web and young-stroke testing topics.
    // 2026-12-25: + left atrial appendage closure, split from the AF prevention card.
    expect(canonical.topics).toHaveLength(97);
    expect(new Set(canonical.topics.map(topic => topic.category)).size).toBe(9);
    // 7.14.0: + CHA₂DS₂-VA, Canadian TIA, RACE, LAMS, FAST-ED, Boston v2.0, the AHA 2026 EVT map and the DOAC label check.
    expect(canonical.calculators).toHaveLength(25);
    // Currency 2026-10-31 (evt-acute-bp): + MILD-MT and LATE-MT study cards.
    // 7.14.0: + 18 study cards (see docs/evidence-ledger-2026-12-10.md).
    expect(canonical.studies).toHaveLength(111);
    expect(validate(canonical)).toEqual([]);
  });

  it('maps every archived guideline identity to a visible topic and retains its source access limits', () => {
    const coverage=read('src/reference/coverage.json');
    // Currency 2026-10-31 (ivt-acute): + ESO annual evidence update 2025 and the WSO telestroke statement;
    // (evt-acute-bp): + CSBPR EVT interim update 2025 (abstract only, nothing quoted);
    // (hemorrhagic): + ERA Working Group commentary on KDIGO 2025 ADPKD aneurysm screening;
    // (cardioembolic): + AHA 2026 endocarditis statement (abstract only), 2025 SCAI/HRS LAAO guideline and WSO 2025 AF statement;
    // (recovery-populations): + CSBPR 2025 rehabilitation Parts One and Three, WSO 2025 sex/gender statement, IPSO pediatric ICH
    // Parts 1 and 2, VasCog-2-WSO criteria and the AHA 2026 health literacy statement.
    // Currency 2026-11-14 (EV-CUR-08): + SVIN 2026 ICAS-LVO brief practice update (PMC text read; no SVIN grade quoted).
    // Review 2026-12-25: + the 2026 AHA/ASA ICH guideline (abstract and two AHA slide sets) and the SNIS 2026 unruptured-aneurysm
    // guideline (abstract only).
    expect(coverage).toHaveLength(127);expect(new Set(coverage.map(source=>source.id)).size).toBe(127);
    for(const source of coverage){
      expect(source.topicIds.length).toBeGreaterThan(0);
      for(const id of source.topicIds){const topic=canonical.topics.find(topic=>topic.id===id);expect(topic).toBeTruthy();expect(topic.sources.some(record=>record.url===source.url)).toBe(true);}
    }
  });

  it('restores historical study source access without importing archived outcome claims', () => {
    const sources = read('src/reference/study-sources.json');
    // Currency 2026-10-31 (ivt-acute): 11 abstract- or full-text-read study records added;
    // (evt-acute-bp): + 8 (MILD-MT, LATE-MT, SELECT2 1-year, ANGEL-ASPECT 1-year, TESLA 1-year record only,
    // DISTAL NIHSS and ESCAPE-MeVO perfusion secondary analyses, EDESTROKE);
    // (hemorrhagic): + 9 (OAC-after-ICH meta-analysis, ICH BP by location, TXA IPD meta-analysis,
    // de novo aneurysms, SAH decision rules, SAH LP audit, MARS, Scottish CCM cohort, CVT DOAC vs VKA meta-analysis);
    // (secondary-prevention): + 6 (CREST-2 cognitive outcomes, CREST-H, aspirin-switch network meta-analysis, LAMP, STAREE, T3CAD);
    // (cardioembolic): + 11 (ARTESiA prior-stroke and bleeding subanalyses, NOAH-AFNET 6 prior-stroke analysis, two 2026 LAAO
    // meta-analyses, ALONE-AF, OCEAN, OPTIMAS infarct volume, ELAN prior reperfusion, ARCADIA hemorrhage, aPL meta-analysis);
    // (recovery-populations): + 6 (ESTREL, Walk 'n Watch, FAST, eslicarbazepine phase 2a, acute imbalance syndrome cohort, GOLDEN BRIDGE II);
    // (missed items): + 2 (early GLP-1RA meta-analysis, DOAC network meta-analysis in AF with prior stroke); the ICH BP-by-location
    // record (PMID 42848972) was replaced in place as study-source-ich-bp-location-ipd, not added twice.
    // Currency 2026-11-14: + 8 (OPTIMAL-STROKE, INSIST-IT, BRETIS-TNK2, ASAP-TOO, the 2026 thrombolysis-in-pregnancy review,
    // STREAM, Lp(a)HORIZON, SIMPLAAFY); see docs/evidence-ledger-2026-11-14.md.
    // Currency 2026-12-12: + 3 (intra-arterial cooled saline, FOCUS, OTEMACS).
    expect(sources).toHaveLength(346);
    expect(new Set(sources.map(source => source.url)).size).toBe(346);
    expect(new Set(sources.map(source => source.id)).size).toBe(346);
    for (const source of sources) {
      expect(source.topicIds.length).toBeGreaterThan(0);
      // Either only the record was checked, or the note says what was read and when.
      expect(source.access, source.id).toMatch(/bibliographic|\bread (?:on )?20\d\d-\d\d-\d\d\b/);
      for (const id of source.topicIds) {
        expect(canonical.topics.find(topic => topic.id === id)?.sources.some(item => item.url === source.url)).toBe(true);
      }
    }
    expect(searchReference(canonical.topics, 'AVERROES').map(topic => topic.id)).toEqual(['af-prevention']);
    // ACTION-CVT compared treatments retrospectively; adjustment is not randomization.
    expect(sources.find(source => source.id === 'study-source-action-cvt').type).toBe('Observational study');
    expect(sources.find(source => source.id === 'study-source-avert-dose-response')).toMatchObject({ type: 'Report', access: expect.stringContaining('observational secondary dose-response analysis') });
    expect(searchReference(canonical.topics, 'BEST-MSU').some(topic => topic.id === 'acute-bp')).toBe(false);
    // Unresolved historical interpretations stay summary-free; HOPE is now abstract-verified.
    for (const id of ['tnk-vs-alteplase-rwe','enrich-af']) {
      expect(sources.find(source => source.id === `study-source-${id}`).access).toContain('unresolved');
    }
    // ACTISAVE (PMID 42044230) abstract read 2026-10-31; research-adjuncts now summarizes it as not improving outcome.
    expect(sources.find(source => source.id === 'study-source-actisave')).toMatchObject({ checkedAt: '2026-10-31', access: expect.stringContaining('PubMed abstract read 2026-10-31') });
    expect(sources.find(source => source.id === 'study-source-hope-bp-2026').access).toContain('verified');
    for (const id of ['original','attention-late','lais-2026']) expect(sources.find(source => source.id === `study-source-${id}`).type).toBe('Randomized trial');
  });

  it('serves the exact canonical records and source dates with matching version and checksum', () => {
    const endpoint = read('data/clinical-reference.json');
    // Name the stale records first: a deep diff of the whole file takes minutes and gigabytes once content has moved on.
    const stale = Object.entries(canonical).flatMap(([key, records]) => [records].flat().filter((record, index) => !isDeepStrictEqual(record, [endpoint.data[key]].flat()[index])).map(record => `${key}: ${record?.id}`));
    expect(stale, 'run npm run agent:assets').toEqual([]);
    expect(isDeepStrictEqual(endpoint.data, canonical)).toBe(true);
    expect(endpoint._meta).toMatchObject({ status: 'maintained', schemaVersion: '2.0.0', appVersion: read('package.json').version, count: canonical.topics.length + canonical.studies.length, topicCount: canonical.topics.length, studyCount: canonical.studies.length });
    expect(endpoint._meta.checksum).toBe(`sha256:${crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex').slice(0, 32)}`);
    expect(endpoint._meta.scope).toContain('not full clinical certification');
  });

  it('advertises bounded views and endpoint while keeping full-corpus endpoints retired', () => {
    const index = read('data/index.json');
    expect(index.endpoints).toContain('https://rkalani1.github.io/stroke/data/clinical-reference.json');
    expect(index.routes.map(route => route.route)).toEqual(expect.arrayContaining(['#/evidence', '#/trials']));
    expect(index.routes.some(route => route.route.includes('/completed'))).toBe(false);
    for (const file of ['llms.txt', 'llms-full.txt', 'sitemap.xml']) expect(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).toContain('https://rkalani1.github.io/stroke/data/clinical-reference.json');
    for (const path of read('docs/retired-endpoints.json').endpoints) {
      expect(read(path)).toMatchObject({ _meta: { status: 'retired' }, data: null });
    }
  });

  it.each([
    ['missing topic array', data => { delete data.topics; }],
    ['empty study array', data => { data.studies = []; }],
    ['null record', data => { data.topics[0] = null; }],
    ['duplicate id', data => { data.studies[0].id = data.topics[0].id; }],
    ['invalid id', data => { data.topics[0].id = '../unsafe'; }],
    ['missing title', data => { data.topics[0].title = ''; }],
    ['invalid keywords', data => { data.topics[0].keywords = [42]; }],
    ['missing settings', data => { data.topics[0].settings = []; }],
    ['unknown setting', data => { data.topics[0].settings = ['emergency']; }],
    ['duplicate setting', data => { data.topics[0].settings = ['clinic', 'clinic']; }],
    ['missing caution', data => { delete data.topics[0].caution; }],
    ['missing review questions', data => { data.topics[0].consider = []; }],
    ['too many review questions', data => { data.topics[0].consider = Array(5).fill('Review'); }],
    ['recommendation without level', data => { delete data.topics[0].recommendations[0].loe; }],
    ['unknown recommendation class', data => { data.topics[0].recommendations[0].cor = 'I'; }],
    ['duplicate recommendation id', data => { data.topics[0].recommendations.push({ ...data.topics[0].recommendations[0] }); }],
    ['empty recommendation list', data => { data.topics[0].recommendations = []; }],
    ['empty study headline', data => { data.studies[0].headline = ''; }],
    ['blank later data', data => { data.studies[0].later = ' '; }],
    ['later data that is not text', data => { data.studies[0].later = ['At 1 year']; }],
    ['missing study result', data => { delete data.studies[0].result; }],
    ['missing study limits', data => { delete data.studies[0].limits; }],
    ['invalid study year', data => { data.studies[0].year = '2023'; }],
    ['unknown related topic', data => { data.studies[0].relatedTopic = 'not-present'; }],
  ])('rejects %s', (_name, mutate) => {
    expect(validate(changed(mutate)).length).toBeGreaterThan(0);
  });

  it('takes later data as optional, short and searchable study text', () => {
    const [record] = canonical.studies, later = 'At 1 year the quokka result persisted.';
    expect(validate(changed(data => { for (const study of data.studies) delete study.later; }))).toEqual([]);
    expect(validate(changed(data => { data.studies[0].later = later; }))).toEqual([]);
    expect(searchReference([record], 'quokka')).toEqual([]);
    expect(searchReference([{ ...record, later }], 'quokka').map(study => study.id)).toEqual([record.id]);
    // One or two sentences of follow-up or pooled results; design limits stay in limits.
    const followed = canonical.studies.filter(study => study.later);
    expect(followed.length).toBeGreaterThan(0);
    for (const study of followed) expect(summarySentences(study.later).length, study.id).toBeLessThanOrEqual(2);
  });

  it('permits an explicitly empty related topic', () => {
    expect(validate(changed(data => { data.studies[0].relatedTopic = ''; }))).toEqual([]);
  });

  it.each(['title', 'url', 'year', 'type', 'checkedAt', 'access'])('requires source %s metadata', field => {
    expect(validate(changed(data => { delete data.topics[0].sources[0][field]; })).length).toBeGreaterThan(0);
  });

  it.each([
    '2026-02-30', '2026-13-01', 'not-a-date', '2027-01-01', '2026-10-01T00:00:00Z',
  ])('rejects invalid or future source-check date %s', date => {
    expect(validate(changed(data => { data.topics[0].sources[0].checkedAt = date; })).length).toBeGreaterThan(0);
  });

  it.each([
    'javascript:alert(1)', 'http://pubmed.ncbi.nlm.nih.gov/37222476/',
    'https://user:password@example.com/', 'https://127.0.0.1/', 'https://[::1]/',
    'https://localhost/', 'https://portal.internal/', 'https://example.com:444/',
    'https://example.com/\nunsafe', 'https://example.com\\@evil.com/', '//example.com/',
  ])('rejects unsafe source URL %s', url => {
    expect(publicSourceUrl(url)).toBe(false);
    expect(validate(changed(data => { data.topics[0].sources[0].url = url; })).length).toBeGreaterThan(0);
  });

  it.each([
    'https://example.com/', 'javascript:alert(1)', '#/education', '#/tools/not-a-tool',
    '#/encounter/nihss/ignored', '#/encounter?patient=anything', '#/evidence/not-a-topic',
    '#/trials/completed/not-a-study', '#/evidence/not-a-study', '#/protocols/ich/angioedema',
  ])('rejects unsafe or unavailable related route %s', href => {
    expect(validate(changed(data => { data.topics[0].related = [{ label: 'Open', href }]; })).length).toBeGreaterThan(0);
  });

  it('accepts mounted protocol and reference deep links', () => {
    expect(validate(changed(data => { data.topics[0].related = [
      { label: 'Reversal', href: '#/protocols/ich/reversal' },
      { label: 'Angioedema', href: '#/protocols/ischemic/angioedema' },
      { label: 'AF timing', href: '#/evidence/af-timing' },
      { label: 'ELAN', href: '#/evidence/elan' },
      { label: 'Legacy ELAN', href: '#/trials/completed/elan' },
    ]; }))).toEqual([]);
  });

  it('shares local study search and care-setting filters without dropping limitations', () => {
    const matches = searchReference(canonical.studies, 'ELAN', 'hospital');
    // The pooled CATALYST population includes ELAN, so it is also a valid match.
    expect(matches.map(record => record.id)).toEqual(['elan', 'catalyst']);
    expect(matches[0].limits).toBeTruthy();
    expect(matches[0].sources[0].access).toBeTruthy();
    const point = searchReference(canonical.studies, 'POINT');
    expect(point[0].id).toBe('point');
    // Broad matches such as "endpoint" remain available after the named trial.
    expect(point.length).toBeGreaterThan(1);
    expect(searchReference(canonical.topics, '', 'clinic').every(record => record.settings.includes('clinic'))).toBe(true);
    expect(searchReference(canonical.studies, 'no-such-reference-xyz')).toEqual([]);
  });

  it('keeps provenance in data but no maintainer phrasing in any source access note', () => {
    const all = [...canonical.topics.flatMap(topic => topic.sources), ...canonical.studies.flatMap(study => study.sources)];
    expect(all.every(source => source.access.length > 0)).toBe(true);
    for (const source of all) expect(source.access).not.toMatch(/restores source access|withheld|not re-reviewed for this citation|catalog check/);
  });

  it('quotes a curated set of graded guideline recommendations on high-yield topics', () => {
    const recs = canonical.topics.flatMap(topic => (topic.recommendations || []).map(rec => ({ ...rec, topic: topic.id })));
    // 84 since 2026-10-22: pediatric-stroke quotes ais-2026-134 and -135 (archived transcription, table-28 p. 60).
    // 147 since 2026-12-10: + ESO/EANS ICH 2025, ICAA/WSO CAA 2025, ESO PFO 2024, AHA 2021 secondary prevention and AHA 2023 aSAH items.
    // 185 since 2026-12-25: the 2026 AHA/ASA ICH statements (paraphrased from two AHA slide sets) replaced the quoted 2022 ones;
    // + ais-2026-136 (aspirin within 48 h, COR 1, LOE A) on inpatient-care.
    // 187: + ich-2026-8.1.3-laa-closure, also quoted on the left atrial appendage closure card.
    expect(recs).toHaveLength(187);
    for (const rec of recs) expect(rec.source).toMatch(/AHA|NCS|SVIN|ESO|ICAA/);
    const tnk = recs.find(rec => rec.id === 'ais-2026-98' && rec.topic === 'acute-reperfusion');
    expect(tnk).toMatchObject({ cor: '1', loe: 'A' });
    expect(tnk.text).toContain('tenecteplase 0.25 mg/kg (max 25 mg) or alteplase 0.9 mg/kg (max 90 mg)');
    expect(tnk.source).toBe('AHA/ASA AIS 2026 · ais-2026-98 · p. 42');
    expect(recs.find(rec => rec.id === 'ais-2026-77')).toMatchObject({ cor: '3: Harm', topic: 'acute-bp' });
    expect(recs.find(rec => rec.id === 'ncs-reversal-2026-1-1')).toMatchObject({ cor: 'Conditional', loe: 'Moderate', topic: 'antithrombotic-reversal' });
    // Archive annotations ("Current-evidence note") are never presented as guideline text.
    expect(recs.some(rec => /Current-evidence|ORIENTAL/.test(rec.text))).toBe(false);
    expect(canonical.topics.find(topic => topic.id === 'antithrombotic-reversal').summary).toMatch(/4F-PCC rather than andexanet.*Andexanet is not available in the US/);
  });

  it('files each study under its clinical topic with a key-result headline', () => {
    const parent = id => canonical.studies.find(study => study.id === id).relatedTopic;
    expect(parent('select2')).toBe('large-core-evt');
    expect(parent('baoche')).toBe('basilar-occlusion');
    expect(parent('point')).toBe('minor-stroke-antiplatelets');
    expect(parent('annexa-i')).toBe('antithrombotic-reversal');
    expect(parent('discount')).toBe('medium-distal-evt');
    expect(canonical.studies.every(study => typeof study.headline === 'string' && study.headline.length > 0)).toBe(true);
    expect(canonical.studies.find(study => study.id === 'discount').sources[0].url).toBe('https://pubmed.ncbi.nlm.nih.gov/42485024/');
  });
});
