// What a clinician types in a hurry: brand names, shorthand, British spellings, a slip of the hand, the
// patient's number, "vs" (task-flow audit 2026-12-25, findings 04, 22 and 26). Expected records come from
// the question, not from the implementation's output. A name is only ever read as the same drug, test or
// condition, and an answer that is not exact says so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { NAMES, normalizeSearch, searchReference } from '../src/reference-search.js';
import { buildSearchIndex, searchIndex, groupResults } from '../src/quick-search-index.js';
import { ENCOUNTER_TOOLS, matchesCalculatorSearch } from '../src/calculator-utilities.js';
import { SEARCH_TRIALS } from '../src/components/QuickSearch.jsx';

const root = fileURLToPath(new URL('../', import.meta.url));
const envelope = fs.readFileSync(path.join(root, 'data/clinical-reference.json'), 'utf8');
const { data } = JSON.parse(envelope);
const index = buildSearchIndex({ ...data, trials: SEARCH_TRIALS });
const find = query => searchIndex(index, query, Infinity);
const lead = query => groupResults(find(query))[0]?.[1][0].id;
const closest = query => find(query)[0]?.closest;
const evidence = query => ['topics', 'studies'].flatMap(set => searchReference(data[set], query).map(record => record.id));
const calculators = query => [...ENCOUNTER_TOOLS, ...data.calculators].filter(item => matchesCalculatorSearch(item, query)).map(item => item.id);
const CARD = ['protocol:contraindications'], DOSE = ['tool:tnk', 'protocol:qr-dose'], REVERSAL = ['protocol:qr-reversal', 'protocol:reversal'], BP = ['protocol:bp', 'protocol:qr-bp'];

describe('brand names, shorthand and spellings', () => {
  it.each([
    ['Activase', DOSE], ['Metalyse', DOSE], ['clot buster', DOSE], ['lytic', DOSE], ['lytic dose', DOSE], ['dose table', ['protocol:qr-dose']], ['cardene', BP], ['Cleviprex', BP],
    ['reverse eliquis', REVERSAL], ['reversing xarelto', REVERSAL], ['Kcentra dose', REVERSAL], ['four factor PCC', REVERSAL], ['FFP', REVERSAL], ['phytonadione', REVERSAL], ['plavix ich', REVERSAL], ['warfarin 4F-PCC', REVERSAL], ['Fragmin', REVERSAL], ['Arixtra', REVERSAL], ['Angiomax reversal', REVERSAL],
    ['tpa on eliquis', CARD], ['tpa on coumadin', CARD], ['lytics on eliquis', CARD], ['lytic pregnancy', CARD], ['aptt tpa', CARD], ['aPTT', CARD], ['can I thrombolyse on apixaban', CARD],
    ['restart ac', ['topic:af-timing']], ['restart eliquis after stroke', ['topic:af-timing']], ['restart coumadin', ['topic:af-timing']], ['resume warfarin after ICH', ['topic:caa-ich-recurrence']], ['restart eliquis after ich', ['topic:caa-ich-recurrence']], ['resume eliquis after hemorrhage', ['topic:caa-ich-recurrence']], ['restart DOAC after ICH', ['topic:caa-ich-recurrence']], ['how long dapt', ['topic:minor-stroke-antiplatelets']], ['dapt duration', ['topic:minor-stroke-antiplatelets']], ['evt recommendations', ['calc:evt-2026']], ['tnk sickle cell', ['topic:sickle-cell-stroke']], ['lovenox prophylaxis', ['topic:vte-prevention']], ['1-3-6-12', ['topic:af-timing']], ['aspirin plavix', ['tool:dapt']], ['asa plavix', ['tool:dapt']],
    ['keppra', ['topic:poststroke-seizures']], ['DVST', ['topic:cvt']], ['leqembi', ['topic:antiamyloid-vascular-risk']], ['peds stroke', ['topic:pediatric-stroke']], ['dizzy', ['topic:dizziness']],
    ['hypertonic saline', ['protocol:qr-edema']], ['mannitol', ['protocol:qr-edema']], ['tongue swelling', ['protocol:qr-angioedema']], ['nih stroke scale', ['tool:nihss']], ['glucose target', ['protocol:qr-supportive']]
  ])('"%s" leads with %j, without a "closest match" note', (query, expected) => {
    expect(expected).toContain(lead(query));
    expect(closest(query)).toBeUndefined();
  });
  it('answers "can this patient have tPA?" with the IVT contraindications card, for what the card lists', () => {
    for (const reason of ['prior ICH', 'aortic dissection', 'pregnancy', 'postpartum', 'brain tumor', 'thrombocytopenia', 'GI malignancy', 'internal bleeding', 'spinal cord injury', 'recent MI', 'pericarditis', 'LV thrombus', 'unruptured aneurysm', 'neurosurgery', 'head trauma', 'moyamoya', 'cocaine', 'Fragmin', 'argatroban', 'direct thrombin inhibitor', 'unknown anticoagulant']) for (const drug of ['tpa', 'TNK']) {
      expect(CARD, `${reason} ${drug}`).toContain(lead(`${reason} ${drug}`));
      expect(closest(`${reason} ${drug}`), `${reason} ${drug}`).toBeUndefined();
    }
    // The card's words alone lead to it only when nothing else answers.
    expect(CARD).toContain(lead('pericarditis'));
    expect(searchIndex(buildSearchIndex({ trials: SEARCH_TRIALS }), 'pregnancy'), 'Evidence not loaded yet').toEqual([]);
    expect(lead('warfarin')).toMatch(/reversal$/);
    expect(lead('cocaine')).toBe('topic:young-stroke-testing');
  });
  it.each([
    ['haemorrhage', 'hemorrhage'], ['hemmorhage', 'hemorrhage'], ['ischaemic stroke', 'ischemic stroke'], ['anaesthesia', 'anesthesia'], ['cerebral oedema', 'cerebral edema'], ['angio-oedema', 'angio edema'], ['paediatric', 'pediatric'],
    ['embolisation', 'embolization'], ['dysphasia', 'aphasia'], ['Todd’s paralysis', 'todd paralysis'], ['non-disabling', 'nondisabling'], ['wakeup', 'wake up'],
    ['82kg', '82 kg'], ['180lbs', '180 lbs'], ['24 hrs', '24 h'], ['130 to 150', '130 150'], ['0.25 mg/kg', '0.25 mg kg'], ['TRACE-III', 'trace 3'], ['tenecteplase versus alteplase', 'tenecteplase vs alteplase'],
    // The American Stroke Association is not aspirin, and EXTEND-IA is a trial, not a route.
    ['ASA 81', 'aspirin 81'], ['AHA/ASA 2026', 'aha asa 2026'], ['IA tPA', 'intra arterial alteplase'], ['EXTEND-IA TNK', 'extend ia tenecteplase']
  ])('reads "%s" as "%s"', (query, expected) => expect(normalizeSearch(query)).toBe(expected));
  it('gives the same Evidence and Calculators results for a brand name as for its generic name', () => {
    for (const [brand, generic] of [['Eliquis', 'apixaban'], ['Xarelto', 'rivaroxaban'], ['Pradaxa', 'dabigatran'], ['Coumadin', 'warfarin'], ['Plavix', 'clopidogrel'], ['TXA', 'tranexamic acid']]) {
      expect(evidence(generic).length, generic).toBeGreaterThan(0);
      expect(evidence(brand), brand).toEqual(evidence(generic));
      expect(calculators(brand), brand).toEqual(calculators(generic));
    }
    expect(calculators('Eliquis')).toContain('doac-label');
  });
  it('maps every name to one drug, test or condition: names of different ones never meet', () => {
    const same = [['eliquis'], ['xarelto', 'zarelto'], ['pradaxa'], ['savaysa', 'lixiana'], ['coumadin', 'jantoven'], ['lovenox', 'clexane'], ['fragmin'], ['arixtra'], ['angiomax'], ['praxbind'], ['andexxa', 'ondexxya'], ['kcentra', 'balfaxar', 'beriplex', 'octaplex'], ['ffp'], ['cryo'], ['txa'],
      ['activase', 'actilyse'], ['metalyse'], ['plavix'], ['brilinta', 'brilique'], ['integrilin'], ['cardene'], ['cleviprex'], ['leqembi'], ['kisunla'], ['lipitor'], ['crestor']];
    const generic = same.map(names => { const [name] = new Set(names.map(word => NAMES[word])); expect(names.every(word => NAMES[word] === name), names[0]).toBe(true); return name; });
    expect(new Set(generic).size).toBe(same.length);
  });
});

describe('numbers, comparisons and study names', () => {
  it.each([
    ['tnk 82 kg', 'tool:tnk', 'tenecteplase dose'], ['TNK 82kg', 'tool:tnk', 'tenecteplase dose'], ['tnk 180 lbs', 'tool:tnk', 'tenecteplase dose'], ['nih 4', 'tool:nihss', 'nihss'], ['mRS 2', 'nav:Context, baseline & timing', 'mrs'], ['ich score 3', 'tool:ich-score', 'ich score'],
    ['plt 90', 'protocol:contraindications', 'platelets'], ['inr 1.8 tpa', 'protocol:contraindications', 'inr alteplase'], ['glucose 45 mg/dL', 'protocol:qr-supportive', 'glucose'], ['cryo 10 units', 'protocol:post-lytic', 'cryoprecipitate']
  ])('"%s" leads with %s and names the words used: %s', (query, id, words) => {
    expect(lead(query)).toBe(id);
    expect(closest(query)).toBe(words);
  });
  it('keeps a number that belongs to a name, a dose or a limit, and names however they are spaced', () => {
    for (const [query, expected] of [['open evidence', ['ext:OpenEvidence']], ['CHANCE 2', ['study:chance-2']], ['trace 3', ['study:trace-iii']], ['destiny 2', ['study:destiny-ii']], ['0.25 mg/kg', ['protocol:qr-dose']], ['185/110', BP], ['185/1', BP]]) {
      expect(expected, query).toContain(lead(query));
      expect(closest(query), query).toBeUndefined();
    }
    // "2–4 h" is not "24 h".
    const range = buildSearchIndex({ topics: [{ id: 'range', title: 'Alpha', keywords: [], summary: 'Repeat in 2–4 h.' }] });
    expect(searchIndex(range, 'alpha 24 h').filter(record => !record.closest)).toEqual([]);
    expect(searchIndex(range, 'alpha 2-4 hours')).toHaveLength(1);
  });
  it('answers a comparison with evidence, not with a tool or card that names both', () => {
    for (const query of ['tnk vs tpa', 'alteplase v tenecteplase', 'aspirin versus clopidogrel', 'cea vs stent']) expect(lead(query), query).toMatch(/^(?:study|topic):/);
    // Whatever the tools are called.
    const renamed = buildSearchIndex({ calculators: [{ id: 'dose', name: 'Tenecteplase / alteplase dose', category: 'Synthetic' }], studies: [{ id: 'xyz', title: 'XYZ trial of tenecteplase versus alteplase', keywords: [] }] });
    expect(groupResults(searchIndex(renamed, 'tnk vs tpa'))[0][1][0].id).toBe('study:xyz');
    // Only the pair given together is DAPT.
    expect(lead('aspirin and clopidogrel')).toBe('tool:dapt');
  });
  it('opens the card, not an Evidence topic that uses the same words', () => {
    // "Enter" on "bp target" must not open the ICH topic for a patient with an ischemic stroke.
    const topics = [{ id: 'ich', title: 'ICH: first-hour targets', keywords: ['ICH BP target', 'blood pressure goals', 'contraindication'] }], synthetic = buildSearchIndex({ topics });
    for (const [query, card] of [['bp target', BP], ['ICH BP target', BP], ['blood pressure goals', BP], ['contraindication', CARD]]) expect(card, query).toContain(groupResults(searchIndex(synthetic, query))[0][1][0].id);
  });
  it('finds a study called "the … trial", and the Trials pages for the word alone', () => {
    for (const id of ['act', 'point', 'restart', 'dawn', 'wake-up', 'enrich']) expect(lead(`${id} trial`), id).toBe(`study:${id}`);
    for (const query of ['trial', 'trials', 'recruiting trials']) expect(lead(query), query).toMatch(/^nav:Trials/);
  });
  it('keeps "score", "calculator" and the patient’s number from hiding a calculator', () => {
    expect(calculators('ABCD2 score')).toEqual(['abcd2']);
    expect(calculators('NIHSS 12')).toEqual(['nihss']);
    expect(calculators('GCS calculator')).toContain('gcs');
    expect(calculators('ICH score')).toContain('ich-score');
    expect(calculators('ICH score')).not.toContain('ich-volume');
    expect(calculators('12')).not.toContain('nihss');
  });
});

describe('the closest match', () => {
  it.each([
    ['tenectaplase', 'tenecteplase', DOSE], ['altepase', 'alteplase', DOSE], ['rivaroxiban reversal', 'rivaroxaban reversal', REVERSAL], ['labetolol', 'labetalol', BP], ['nimodapine', 'nimodipine', ['protocol:qr-sah']], ['eliq', 'apixaban', REVERSAL],
    ['spot sign', 'hematoma expansion', ['topic:ich-expansion-ivh']], ['groin puncture bp', 'thrombectomy bp', ['protocol:qr-bp', 'protocol:post-evt']],
    ['evd indications', 'evd', ['protocol:ivh', 'protocol:qr-ich-surgery']], ['ich surgery criteria', 'ich surgery', ['protocol:qr-ich-surgery']], ['evt 85 year old', 'thrombectomy', ['protocol:evt']], ['sbp 220', 'sbp', BP],
    ['apixaban dose reduction', 'apixaban dose', ['calc:doac-label']], ['tnk mixing', 'tenecteplase', DOSE]
  ])('"%s" shows results for "%s"', (query, words, expected) => {
    expect(closest(query)).toBe(words);
    expect(expected).toContain(lead(query));
    // The whole list is marked, and every record in it is one that the named words find.
    expect(find(query).every(record => record.closest === words)).toBe(true);
    expect(find(query).map(record => record.id)).toEqual(find(words).map(record => record.id));
  });
  it('leads with the contraindications, not the dose, when an unknown word stands beside a thrombolytic', () => {
    // "Dialysis" is on the AF prevention card and "carotid web" has a card, but neither speaks of thrombolysis.
    for (const query of ['glioma tpa', 'dialysis tnk', 'tPA with hemophilia', 'tnk carotid web', 'dialysis tenectaplase']) {
      expect(CARD, query).toContain(lead(query));
      expect(closest(query), query).toMatch(/^(?:alteplase|tenecteplase)$/);
      expect(find(query).map(record => record.id), query).toEqual(expect.arrayContaining(DOSE));
    }
  });
  it('reads the first 200 characters, so a pasted chart or a very long word neither breaks nor delays the search', () => {
    const chart = 'Synthetic 71 year old on apixaban, last known well 07:15, aphasia and right arm weakness, NIHSS 14, BP 198/104, CT without hemorrhage, left M1 occlusion, creatinine 1.2, platelets 210. '.repeat(200);
    expect(find(chart).map(record => record.id)).toEqual(find(chart.slice(0, 200)).map(record => record.id));
    for (const word of ['a', '1', 'stroke ']) expect(() => find(word.repeat(100000))).not.toThrow();
  });
  it('is never used when a record holds every word', () => {
    for (const query of ['eliquis reversal', 'ICH blood pressure', 'after EVT', 'moyamoya']) expect(find(query).some(record => record.closest), query).toBe(false);
  });
  it('offers the neighbor of a name the site does not hold, and says so', () => {
    const synthetic = buildSearchIndex({ topics: [{ id: 'carotid', title: 'Carotid stenosis', keywords: [] }], calculators: [{ id: 'chadsvasc', name: 'CHA₂DS₂-VASc', category: 'Synthetic' }] });
    expect(searchIndex(synthetic, 'TCAR').map(record => [record.id, record.closest])).toEqual([['topic:carotid', 'carotid']]);
    expect(searchIndex(synthetic, 'CHADS2').map(record => [record.id, record.closest])).toEqual([['calc:chadsvasc', 'cha2ds2 vasc']]);
  });
  it('never reads one drug as another', () => {
    // Look-alikes and sound-alikes of drugs on the site, and other drugs a stroke patient may take.
    for (const drug of ['nifedipine', 'clonidine', 'hydralazine', 'enalaprilat', 'diltiazem', 'metoprolol', 'prasugrel', 'cangrelor', 'dipyridamole', 'reteplase', 'streptokinase', 'phenobarbital', 'lamotrigine', 'lacosamide', 'simvastatin', 'pravastatin', 'fondaparinux', 'betrixaban', 'acenocoumarol', 'desmopressin', 'vasopressin']) expect(closest(drug), drug).toBeUndefined();
  });
  it('finds nothing for an unknown word or a study number the site does not hold', () => {
    for (const query of ['zzzz', 'NCT05948566', 'NCT0594856', 'constructor', '']) expect(find(query), query).toEqual([]);
  });
  it('looks inside the full Evidence cards before it settles for less', () => {
    const card = { id: 'alpha', title: 'Alpha', category: 'Synthetic', keywords: [], settings: ['clinic'], summary: 'Beta.', consider: ['Ask about zetafol.'], caution: 'None.', sources: [{ title: 'Source' }] };
    const synthetic = buildSearchIndex({ topics: [card], studies: [] });
    expect(searchIndex(synthetic, 'zetafol').map(record => [record.id, record.closest])).toEqual([['topic:alpha', undefined]]);
    expect(searchIndex(synthetic, 'zetafol 40').map(record => [record.id, record.closest])).toEqual([['topic:alpha', 'zetafol']]);
  });
});

// The app in Chromium, built from source like tests/app-shell-dom.test.jsx.
const ORIGIN = 'http://stroke.test/';
let browser, files, css, context, page;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.search-bedside-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.search-bedside-test'), file.path).split(path.sep).join('/'), file.text]));
  css = ['tailwind.css', 'src/design/tokens.css', 'src/design/shell.css'].map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  browser = await chromium.launch();
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(hash) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (file === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (file === 'data/clinical-reference.json') return route.fulfill({ contentType: 'application/json', body: envelope });
    return files.has(file) ? route.fulfill({ contentType: 'text/javascript', body: files.get(file) }) : route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(ORIGIN + hash);
}
const field = () => page.locator('dialog.quick-search[open] input');
const options = () => page.locator('.quick-search__title').allTextContents();
const status = () => page.locator('.quick-search p[role="status"]').textContent();
const search = async query => { await page.locator('.workspace-search').click(); await field().fill(query); };
const focused = () => page.evaluate(() => document.activeElement?.matches('dialog.quick-search input'));

describe('in the app', { timeout: 90000 }, () => {
  it('says above the results, and to screen readers, that a match is not exact', async () => {
    await open('#/encounter');
    await search('tnk 82 kg');
    await expect.poll(status, { timeout: 15000 }).toMatch(/^No exact match\. Showing results for “tenecteplase dose”: \d+ results$/);
    const note = page.locator('.quick-search__hint');
    expect(await note.textContent()).toBe('No exact match. Showing results for “tenecteplase dose”:');
    expect((await note.boundingBox()).y).toBeLessThan((await page.locator('#quick-search-results').boundingBox()).y);
    await field().fill('eliquis reversal');
    await expect.poll(status).toMatch(/^\d+ results$/);
    expect(await note.count()).toBe(0);
  });

  it('offers the last search first, in memory only, until New encounter', async () => {
    await open('#/encounter');
    await search('moyamoya age 33');
    await expect.poll(async () => (await options()).length, { timeout: 15000 }).toBeGreaterThan(0);
    const found = await options();
    await page.keyboard.press('Escape');
    // Each opening is still empty; the first chip repeats the search.
    await page.locator('.workspace-search').click();
    expect(await field().inputValue()).toBe('');
    const chip = page.locator('.quick-search__chips :is(a, button)').first();
    expect(await chip.textContent()).toBe('Search again: moyamoya age 33');
    expect((await chip.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await chip.click();
    expect(await field().inputValue()).toBe('moyamoya age 33');
    expect(await focused()).toBe(true);
    expect(await options()).toEqual(found);
    // A pasted paragraph is not kept; the search before it stays.
    await field().fill('Synthetic note: 71 year old, last known well 08:10, right gaze preference, left weakness');
    await page.keyboard.press('Escape');
    await page.locator('.workspace-search').click();
    expect(await chip.textContent()).toBe('Search again: moyamoya age 33');
    await page.keyboard.press('Escape');
    // Nothing is written to storage, the address or the history state.
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state]))).not.toMatch(/moyamoya/i);
    page.on('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'New encounter' }).first().click();
    await page.locator('.workspace-search').click();
    await field().waitFor();
    expect(await chip.textContent()).toBe('Dose by weight');
  });

  it.each([
    ['#/evidence', 'Find a clinical question', 'moyamoya', 'CrCl', 'Search everything'], ['#/tools', 'Find a calculator', 'NIHSS', 'kcentra dose', 'Search everything']
  ])('%s: an empty search hands its words to the global search', async (hash, label, hit, miss, name) => {
    await open(hash);
    const everything = page.getByRole('button', { name });
    await page.getByLabel(label).fill(hit);
    expect(await everything.count()).toBe(0);
    await page.getByLabel(label).fill(miss);
    expect((await everything.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await everything.click();
    await field().waitFor();
    expect(await field().inputValue()).toBe(miss);
    await expect.poll(async () => (await options()).length, { timeout: 15000 }).toBeGreaterThan(0);
    await expect.poll(focused).toBe(true);
    // Escape returns to the same place, with the local search as it was.
    await page.keyboard.press('Escape');
    expect(await page.getByLabel(label).inputValue()).toBe(miss);
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe(name);
  });
});
