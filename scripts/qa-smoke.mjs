// Render the published artifact, with synthetic fixtures and explicit outcomes.
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
export const arg = (name, fallback) => { if (!args.includes(name)) return fallback; const value=args[args.indexOf(name)+1]; if (!value || value.startsWith('--')) throw new Error(`Missing value for ${name}`); return value; };
export const outDir = path.resolve('output/playwright');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
export async function launchChromium() {
  const options = [...(process.env.STROKE_CHROMIUM_PATH ? [{ executablePath: process.env.STROKE_CHROMIUM_PATH }] : []), { channel: 'chromium' }, {}];
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  try { for (const dir of fsSync.readdirSync(cache)) {
    const exe = path.join(cache, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (dir.startsWith('chromium-') && fsSync.existsSync(path.join(cache, dir, 'INSTALLATION_COMPLETE')) && fsSync.existsSync(exe)) options.push({ executablePath: exe });
  } } catch {}
  let last; for (const option of options) { try { return await chromium.launch(option); } catch (error) { last = error; } } throw last;
}
export async function servePublished(getRoot, port = 4177, override = () => null) {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost'); requests.push(url.pathname);
    const blocked = override(url, request);
    if (blocked?.disconnect) { response.destroy(); return; }
    if (blocked) { response.writeHead(blocked.status || 503, { 'Content-Type': blocked.type || 'text/plain', 'Cache-Control': 'no-store' }); response.end(blocked.body || 'Injected unavailable asset'); return; }
    if (!url.pathname.startsWith('/stroke/')) { response.writeHead(404); response.end('Not found'); return; }
    let relative; try { relative = decodeURIComponent(url.pathname.slice('/stroke/'.length)); } catch { response.writeHead(400); response.end(); return; }
    const root = path.resolve(getRoot()); const file = path.resolve(root, relative || 'index.html');
    if (!file.startsWith(`${root}${path.sep}`)) { response.writeHead(403); response.end(); return; }
    try { const body = await fs.readFile(file); response.writeHead(200, { 'Content-Type': `${MIME[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' }); response.end(body); }
    catch { response.writeHead(404, { 'Content-Type': 'text/plain' }); response.end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { url: `http://127.0.0.1:${port}/stroke/`, requests, close: () => new Promise(resolve => server.close(resolve)) };
}
export async function waitForBrowserState(page, predicate, argument = null, timeout = 45000) {
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline) { if(await page.evaluate(predicate,argument)) return; await new Promise(resolve=>setTimeout(resolve,100)); }
  throw new Error(`Browser state did not become ready within ${timeout} ms`);
}
export async function waitForInstalled(page, timeout = 45000) {
  await waitForBrowserState(page, async () => { const reg = await navigator.serviceWorker.getRegistration(); return reg?.active?.state === 'activated'; }, null, timeout);
}
// Browser clock for the main context: 20:00 UTC on the run's date is midday in America/Los_Angeles, so no run sits
// beside local midnight or a daylight-saving change. --clock <ISO> reproduces a given run.
export function qaClockStart(nowMs = Date.now()) {
  const requested = arg('--clock', null);
  if (requested !== null) { const at = Date.parse(requested); if (!Number.isFinite(at)) throw new Error(`Invalid --clock ${requested}`); return new Date(at); }
  const today = new Date(nowMs); return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 20));
}
const go = (page, hash) => page.evaluate(next => { location.hash = next; }, hash);
// FTE is in the More panel; the other pages are tabs.
const surface = async (page, name) => {
  if (name !== 'FTE') return page.getByRole('link', { name, exact: true }).click();
  await page.locator('.workspace-utilities > summary').click(); await page.getByRole('link', { name: 'FTE calculator', exact: true }).click();
};
// A worksheet opened by its link, and its result line. Only the open worksheet renders in the two-pane layout.
export async function openWorksheet(page, id) {
  await go(page, `#/tools/${id}`);
  const card = page.locator(`#calc-${id}`);
  await card.locator('.calc-result').waitFor({ state: 'visible' });
  return card;
}
const result = card => card.locator('.calc-result').innerText();
const figure = card => card.locator('.calc-result-figure').innerText();
const yesNo = (card, label, answer) => card.getByRole('radiogroup', { name: label, exact: true }).getByLabel(answer, { exact: true }).check();
const copyButton = card => card.getByRole('button', { name: 'Copy result', exact: true });
const weightField = (card, unit = 'kg') => card.getByLabel(`Weight (${unit})`, { exact: true });
// The shared synthetic entry: tenecteplase for 83 kg.
export async function enterDose(page, weight = '83') {
  const card = await openWorksheet(page, 'tnk');
  await card.getByLabel('Drug and dosing', { exact: true }).selectOption('tnk');
  await weightField(card).fill(weight);
  return card;
}
export const enteredWeight = async page => weightField(await openWorksheet(page, 'tnk')).inputValue();
// The caution about old entries offers the same button, at the top of the page and in the open worksheet.
const newPatientButton = page => page.locator('.calc-patient').getByRole('button', { name: 'New patient', exact: true });
async function newPatient(page) {
  await go(page, '#/tools');
  await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
  page.once('dialog', dialog => dialog.accept());
  await newPatientButton(page).click();
  await page.waitForFunction(() => document.activeElement?.textContent === 'Calculators');
}
async function openDetails(control) { await control.evaluate(element => { for (let e = element; e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }); }
const overflows = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
// Every surface with something only that surface renders.
export const SURFACES = [['Trials', '.trials-surface [role="tablist"]'], ['Evidence', '[data-reference-id]'], ['FTE', '.fte-surface input'], ['Calculators', '.supplementary-calculators .tool-target']];
export async function openEverySurface(page) {
  for (const [name, ready] of SURFACES) { await surface(page, name); await page.locator(`main ${ready}`).filter({ visible: true }).first().waitFor(); }
}

function latencyConfiguration() {
  const defaults={flat:{},adaptive:{runThresholdByTargetViewport:{'local/desktop':40000,'local/tablet':43000,'local/mobile':46000,'live/desktop':42000,'live/tablet':45000,'live/mobile':50000},sectionThresholdBySection:{'calculator-workflow':22000,'navigation-workflow':18000,'reference-workflow':20000}}};
  const file=arg('--latency-profiles-file',null);let profiles=defaults;
  if(file){const parsed=JSON.parse(fsSync.readFileSync(path.resolve(file),'utf8'));profiles={...defaults,...(parsed.profiles||parsed)};}
  const name=arg('--latency-profile','flat');if(!profiles[name])throw new Error(`Unknown latency profile: ${name}`);
  for(const [profile,config] of Object.entries(profiles)) {
    if(!config||typeof config!=='object'||Array.isArray(config))throw new Error(`Invalid latency profile ${profile}`);
    for(const key of ['runThresholdByTargetViewport','sectionThresholdBySection','sectionThresholdByTargetViewportSection'])for(const [scope,value] of Object.entries(config[key]||{}))if(!Number.isFinite(value)||value<=0)throw new Error(`Invalid latency ceiling ${profile}.${key}.${scope}`);
  }
  const integer=(flag,fallback)=>{const raw=arg(flag,String(fallback));const value=Number(raw);if(!Number.isInteger(value)||value<=0)throw new Error(`Invalid or missing positive integer for ${flag}`);return value;};
  const run=integer('--run-duration-threshold-ms',45000), section=integer('--section-duration-threshold-ms',15000), profile=profiles[name];
  return {name,file,enforce:args.includes('--enforce-latency-thresholds'),run:(target,viewport)=>{const ceiling=profile.runThresholdByTargetViewport?.[`${target}/${viewport}`]||run;return args.includes('--run-duration-threshold-ms')?Math.min(run,ceiling):ceiling;},section:(target,viewport,key)=>{const ceiling=profile.sectionThresholdByTargetViewportSection?.[`${target}/${viewport}:${key}`]||profile.sectionThresholdBySection?.[key]||section;return args.includes('--section-duration-threshold-ms')?Math.min(section,ceiling):ceiling;}};
}
async function main() {
  const latency=latencyConfiguration();
  await fs.mkdir(outDir, { recursive: true });
  const site = path.resolve(arg('--site-dir', 'output/site'));
  if (!fsSync.existsSync(path.join(site, 'index.html'))) throw new Error('Published QA artifact missing. Run npm run publish:stage or supply an explicit --site-dir.');
  const reference = JSON.parse(await fs.readFile(path.join(site, 'data/clinical-reference.json'), 'utf8'));
  // context.setOffline() alone does not keep the service worker's own fetches off the network
  // after a reload (Chromium), so the offline check also drops every connection at the server.
  let networkDown = false;
  const server = await servePublished(() => site, Number(arg('--port', '4177')), () => networkDown ? { disconnect: true } : null);
  const browser = await launchChromium();
  const report = { scope: 'Rendered production artifact; Chromium simulations, not physical devices', site, checks: [], screenshots: [], metrics: {}, runs: [], latency: {profile:latency.name,profilesFile:latency.file,enforced:latency.enforce}, live: { status: 'not run', reason: '--local-only or no --live; no implied deployed verification' } };
  const check = async (name, fn) => { const started = performance.now(); try { const details = await fn(); report.checks.push({ name, status: 'passed', durationMs: Math.round(performance.now()-started), ...(details || {}) }); } catch(error) { report.checks.push({ name, status: 'failed', error: error.stack || String(error) }); console.error(`FAIL ${name}: ${error.message}`); } };
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Los_Angeles' });
    const clockStart = qaClockStart(); report.clock = clockStart.toISOString(); await context.clock.install({ time: clockStart });
    await context.addInitScript(() => {
      window.__qaClipboard = []; window.__qaDenyClipboard = false; window.__qaStorageWrites = []; window.__qaIndexedDB = [];
      window.__qaResources = []; const resourceObserver = new PerformanceObserver(list => window.__qaResources.push(...list.getEntries())); resourceObserver.observe({ type: 'resource', buffered: true }); window.__qaResourceEntries = () => { window.__qaResources.push(...resourceObserver.takeRecords()); return window.__qaResources; };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { if(window.__qaDenyClipboard) throw new DOMException('Denied', 'NotAllowedError'); window.__qaClipboard.push(text); } } });
      const write = Storage.prototype.setItem; Storage.prototype.setItem = function(key,value) { window.__qaStorageWrites.push([key,value]); return write.call(this,key,value); };
      const open = indexedDB.open.bind(indexedDB); indexedDB.open = function(...values) {window.__qaIndexedDB.push(values);return open(...values);};
    });
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors=[], failedResources=[], requestUrls=[], consoleMessages=[];
    page.on('pageerror', error => errors.push(error.message)); page.on('requestfailed', req => failedResources.push({url:req.url(),error:req.failure()?.errorText})); page.on('request', req => requestUrls.push(req.url())); page.on('console',message=>consoleMessages.push({type:message.type(),text:message.text()}));
    await check('default Calculators, public build on localhost, retired tabs absent', async () => {
      const started = performance.now(); await page.goto(server.url); await page.locator('.supplementary-calculators .calc-result').first().waitFor(); report.metrics.usableCalculatorsMs = Math.round(performance.now() - started);
      report.metrics.initialJsTransferBytes = await page.evaluate(() => window.__qaResourceEntries().filter(x => new URL(x.name).pathname.endsWith('.js')).reduce((sum, x) => sum + x.transferSize, 0));
      assert.equal(await page.locator('.app-shell').getAttribute('data-demo'), 'synthetic'); assert.equal(new URL(page.url()).hash, '#/tools');
      assert.deepEqual(await page.getByRole('navigation', { name: 'Primary navigation', exact: true }).getByRole('link').allInnerTexts(), ['Calculators', 'Map', 'Trials', 'Evidence']);
      assert.equal(await page.locator('.calc-index button').count(), reference.data.calculators.length);
    });
    await check('keyboard skip keeps the route, moves focus and preserves entries', async () => {
      await enterDose(page);
      for (const hash of ['#/tools/tnk', '#/trials']) {
        await go(page, hash);
        const skip = page.getByRole('link', { name: 'Skip to content', exact: true });
        await skip.focus(); await page.keyboard.press('Enter');
        assert.equal(new URL(page.url()).hash, hash);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'workspace-main');
      }
      assert.equal(await enteredWeight(page), '83');
      await newPatient(page);
    });
    await check('NIHSS: keyboard scoring, untestable items, complete total only, explicit zeros and copy', async () => {
      const card = await openWorksheet(page, 'nihss'), rows = card.locator('.nihss-row');
      assert.equal(await rows.count(), 15);
      const focusedRow = () => page.evaluate(() => [...document.querySelectorAll('#calc-nihss .nihss-row')].findIndex(row => row.contains(document.activeElement)));
      assert.equal(await focusedRow(), 0);
      // One digit an item, each moving on to the next: 1+0+1+1+2+1+3+0+2+0+1+1+1+1 = 15. The last
      // item has no untestable option, so U is refused there; its 2 completes 17.
      for (const [index, key] of [...'10112130201111'].entries()) { await page.keyboard.press(key); assert.equal(await focusedRow(), index + 1); }
      assert((await result(card)).includes('1 item unanswered')); assert.equal(await copyButton(card).isEnabled(), false);
      await page.keyboard.press('u'); assert((await result(card)).includes('1 item unanswered'));
      const started = performance.now(); await page.keyboard.press('2'); await card.getByText('17/42', { exact: true }).waitFor(); report.metrics.representativeInteractionMs = Math.round(performance.now() - started); report.metrics.interactionMeasurement = 'Playwright key press through visible NIHSS total; driver overhead included';
      assert((await result(card)).startsWith('NIHSS'));
      // Item 5a was 3: untestable takes it out of the total and is counted; Delete leaves no total at all.
      const arm = rows.nth(6); await arm.locator('input:checked').focus(); await page.keyboard.press('u');
      assert.equal(await figure(card), '14/42'); assert((await result(card)).includes('1 item untestable (UN), not counted'));
      await arm.locator('input:checked').focus(); await page.keyboard.press('Delete');
      assert((await result(card)).includes('1 item unanswered')); assert(!(await result(card)).includes('/42'));
      page.once('dialog', dialog => dialog.accept()); await card.getByRole('button', { name: 'Set the rest to 0', exact: true }).click();
      assert.equal(await figure(card), '14/42'); assert((await result(card)).includes('1 item set to 0 together, not scored individually'));
      await copyButton(card).click(); await card.getByText('NIHSS copied.', { exact: true }).waitFor();
      const copied = await page.evaluate(() => window.__qaClipboard.at(-1));
      assert(copied.startsWith('NIHSS: 14/42')); assert(copied.includes('not scored individually')); assert(copied.includes('Source:'));
      page.once('dialog', dialog => dialog.accept()); await card.getByRole('button', { name: 'Clear entries', exact: true }).click();
      assert((await result(card)).includes('15 items unanswered'));
    });
    await check('thrombolytic dose: tenecteplase and alteplase in kg and lb, caps, label bands, cleared weight', async () => {
      const card = await enterDose(page), drug = card.getByLabel('Drug and dosing', { exact: true });
      // 83 kg: 0.25 mg/kg = 20.75 mg = 4.15 mL at 5 mg/mL; 0.9 mg/kg = 74.7 mg, 10% bolus 7.5 mg, 67.2 mg infusion.
      assert.equal(await figure(card), '20.75 mg'); assert((await result(card)).includes('for 83 kg: 4.15 mL at 5 mg/mL'));
      await drug.selectOption('alteplase'); assert.equal(await figure(card), '74.7 mg total'); assert((await result(card)).includes('for 83 kg: 7.5 mg bolus over 1 min, then 67.2 mg over 60 min'));
      await drug.selectOption('tnk-label'); assert.equal(await figure(card), '22.5 mg'); assert((await result(card)).includes('US label weight band'));
      // The same patient in pounds: 183 lb = 83.007 kg gives the same doses, and the unit switch converts the entry.
      await card.getByRole('radio', { name: 'lb', exact: true }).check(); assert.equal(await weightField(card, 'lb').inputValue(), '182.98');
      await weightField(card, 'lb').fill('183'); assert((await result(card)).includes('for 83.007 kg'));
      await drug.selectOption('tnk'); assert.equal(await figure(card), '20.75 mg');
      await drug.selectOption('alteplase'); assert.equal(await figure(card), '74.7 mg total');
      // 264.55 lb = 119.998 kg: both agents stop at their maximum.
      await weightField(card, 'lb').fill('264.55'); assert.equal(await figure(card), '90 mg total'); assert((await result(card)).includes('9 mg bolus over 1 min, then 81 mg over 60 min (maximum dose)'));
      await drug.selectOption('tnk'); assert.equal(await figure(card), '25 mg'); assert((await result(card)).includes('(maximum dose)'));
      await card.getByRole('radio', { name: 'kg', exact: true }).check(); assert.equal(await weightField(card).inputValue(), '119.998');
      await weightField(card).fill('400'); assert.equal(await weightField(card).getAttribute('aria-invalid'), 'true'); assert(!(await result(card)).includes(' mg')); assert.equal(await copyButton(card).isEnabled(), false);
      await weightField(card).fill(''); assert((await result(card)).includes('1 item unanswered')); assert.equal(await copyButton(card).isEnabled(), false);
      await newPatient(page);
    });
    await check('creatinine clearance from the shared age, sex and weight; the weight follows into the dose', async () => {
      const card = await openWorksheet(page, 'crcl');
      await card.getByLabel('Age (years)', { exact: true }).fill('65'); await card.getByLabel('Sex', { exact: true }).selectOption('M'); await weightField(card).fill('83');
      assert((await result(card)).includes('1 item unanswered'));
      // (140 - 65) x 83 / (72 x 1.0) = 86.5; x 0.85 for a woman = 73.5; at 2.0 mg/dL half of that = 36.7.
      await card.getByLabel('Serum creatinine (mg/dL)', { exact: true }).fill('1.0'); assert.equal(await figure(card), '86.5 mL/min');
      await card.getByLabel('Sex', { exact: true }).selectOption('F'); assert.equal(await figure(card), '73.5 mL/min');
      await card.getByLabel('Serum creatinine (mg/dL)', { exact: true }).fill('2.0'); assert.equal(await figure(card), '36.7 mL/min');
      assert.equal(await enteredWeight(page), '83');
      await newPatient(page);
      assert.equal(await enteredWeight(page), '');
      assert.equal(await (await openWorksheet(page, 'crcl')).getByLabel('Serum creatinine (mg/dL)', { exact: true }).inputValue(), '');
    });
    await check('GCS with an untestable component, ICH volume by ABC/2 and the ICH score from 0 to 6', async () => {
      const gcs = await openWorksheet(page, 'gcs');
      for (const [label, value] of [['Eye opening', '4'], ['Verbal response', '5'], ['Best motor response', '6']]) await gcs.getByLabel(label, { exact: true }).selectOption(value);
      assert.equal(await figure(gcs), '15/15');
      await gcs.getByLabel('Verbal response', { exact: true }).selectOption('UN'); assert.equal(await figure(gcs), 'E4, V NT, M6'); assert((await result(gcs)).includes('No total: a component is not testable'));
      const volume = await openWorksheet(page, 'ich-volume');
      // 4 cm x 3 cm x (4 slices x 5 mm = 2 cm) / 2 = 12 mL.
      for (const [label, value] of [['A: largest diameter (cm)', '4'], ['B: perpendicular diameter (cm)', '3'], ['Slice thickness (mm)', '5'], ['Number of slices with hematoma', '4']]) await volume.getByLabel(label, { exact: true }).fill(value);
      assert.equal(await figure(volume), '12 mL'); assert((await result(volume)).includes('C = 2 cm'));
      // Millimeters typed for A: the figure stays with a caution beside it.
      await volume.getByLabel('A: largest diameter (cm)', { exact: true }).fill('40'); await volume.locator('[data-tone="caution"]').filter({ hasText: 'Check units' }).waitFor();
      await volume.getByLabel('A: largest diameter (cm)', { exact: true }).fill(''); assert((await result(volume)).includes('1 item unanswered'));
      const score = await openWorksheet(page, 'ich-score'), fill = async entries => { for (const [label, value] of entries) await score.getByLabel(label, { exact: true }).fill(value); };
      await fill([['Age (years)', '65'], ['GCS total (3–15)', '15'], ['ICH volume (mL)', '12']]);
      assert((await result(score)).includes('2 items unanswered'));
      for (const label of ['Intraventricular hemorrhage (+1)', 'Infratentorial origin (+1)']) await yesNo(score, label, 'No');
      assert.equal(await figure(score), '0/6');
      await fill([['Age (years)', '80'], ['GCS total (3–15)', '4'], ['ICH volume (mL)', '30']]);
      for (const label of ['Intraventricular hemorrhage (+1)', 'Infratentorial origin (+1)']) await yesNo(score, label, 'Yes');
      assert.equal(await figure(score), '6/6'); assert((await result(score)).includes('not an individual prognosis'));
      await newPatient(page);
    });
    await check('trial-criteria screens: DAWN tiers and the acute DAPT screen wait for every answer', async () => {
      const dawn = await openWorksheet(page, 'dawn'), fill = async entries => { for (const [label, value] of entries) await dawn.getByLabel(label, { exact: true }).fill(value); };
      await fill([['Age (years)', '85'], ['NIHSS total (0–42)', '12'], ['Ischemic core (mL)', '18']]);
      assert((await result(dawn)).includes('1 item unanswered'));
      await fill([['Hours from last known well', '12']]); assert.equal(await figure(dawn), 'Group A screen met');
      await fill([['Age (years)', '60'], ['Ischemic core (mL)', '25']]); assert.equal(await figure(dawn), 'Group B screen met');
      await fill([['Hours from last known well', '25']]); assert.equal(await figure(dawn), 'Screen not met');
      const dapt = await openWorksheet(page, 'dapt'), select = (label, value) => dapt.getByLabel(label, { exact: true }).selectOption(value);
      await select('Event', 'tia'); await dapt.getByLabel('ABCD² (0–7)', { exact: true }).fill('4'); await dapt.getByLabel(/^Hours from onset/).fill('2');
      await select('Anticoagulation', 'none'); await select('Bleeding risk', 'reviewed');
      for (const label of ['Hemorrhage excluded on imaging', 'Noncardioembolic mechanism confirmed', 'Antiplatelet contraindications reviewed']) await yesNo(dapt, label, 'Yes');
      for (const label of ['Presumed atherosclerotic mechanism', 'Symptomatic stenosis ≥50%', 'Known CYP2C19 loss-of-function carrier']) await yesNo(dapt, label, 'No');
      assert((await result(dapt)).includes('1 item unanswered'));
      const reperfusion = 'No IV thrombolysis or thrombectomy given or planned';
      await yesNo(dapt, reperfusion, 'Yes'); assert.equal(await figure(dapt), 'Clopidogrel + aspirin');
      await yesNo(dapt, reperfusion, 'No'); assert(!(await result(dapt)).includes('Clopidogrel + aspirin'));
      await yesNo(dapt, reperfusion, 'Yes'); await select('Anticoagulation', 'ongoing'); assert(!(await result(dapt)).includes('Clopidogrel + aspirin'));
      await newPatient(page);
    });
    await check('ABCD² with search, copy, clipboard denial fallback; PHQ-2 and NASCET arithmetic', async () => {
      const clipboard = await page.evaluate(() => window.__qaClipboard.length);
      const card = await openWorksheet(page, 'abcd2');
      await card.getByLabel('Age (years)', { exact: true }).fill('60');
      await yesNo(card, 'Clinical TIA diagnosis confirmed', 'Yes');
      await card.getByLabel('First BP after TIA: systolic (mmHg)', { exact: true }).fill('140'); await card.getByLabel('First BP after TIA: diastolic (mmHg)', { exact: true }).fill('90');
      await card.getByLabel('TIA clinical features', { exact: true }).selectOption('weakness'); await card.getByLabel('TIA symptom duration', { exact: true }).selectOption('60plus');
      assert((await result(card)).includes('1 item unanswered'));
      await yesNo(card, 'History of diabetes (+1)', 'No'); assert.equal(await figure(card), '6/7');
      await copyButton(card).click(); await card.getByText('ABCD² copied.', { exact: true }).waitFor();
      const copied = await page.evaluate(() => window.__qaClipboard); assert.equal(copied.length, clipboard + 1);
      for (const part of ['6/7', 'Source:', 'Limits:']) assert(copied.at(-1).includes(part), part);
      const search = page.getByRole('searchbox', { name: 'Find a calculator' });
      await search.fill('Cockcroft'); await page.locator('#calc-crcl').waitFor({ state: 'visible' }); assert.equal(await card.isVisible(), false);
      await search.fill('missing calculator'); await page.getByRole('status').filter({ hasText: 'No calculators found.' }).waitFor();
      await page.getByRole('button', { name: 'Clear search', exact: true }).click(); await card.waitFor({ state: 'visible' }); assert.equal(await card.getByLabel('TIA symptom duration', { exact: true }).inputValue(), '60plus');
      await page.evaluate(() => { window.__qaDenyClipboard = true; });
      try {
        await copyButton(card).click(); const fallback = card.getByLabel('ABCD² copy fallback', { exact: true }); await fallback.waitFor();
        assert((await fallback.inputValue()).includes('6/7')); assert(await fallback.evaluate(el => el === document.activeElement && el.selectionStart === 0 && el.selectionEnd === el.value.length));
        // An edit withdraws the copied text of the earlier result.
        await card.getByLabel('Age (years)', { exact: true }).fill('59'); assert.equal(await fallback.count(), 0); assert.equal(await figure(card), '5/7');
      } finally { await page.evaluate(() => { window.__qaDenyClipboard = false; }); }
      const phq = await openWorksheet(page, 'phq2');
      for (const select of await phq.locator('select').all()) await select.selectOption('0');
      assert.equal(await figure(phq), '0/6'); await phq.locator('select').first().selectOption(''); assert((await result(phq)).includes('1 item unanswered'));
      const nascet = await openWorksheet(page, 'nascet');
      await nascet.getByLabel('Measured ICA side', { exact: true }).selectOption('left');
      await nascet.getByLabel('Minimum residual lumen diameter (mm)', { exact: true }).fill('3'); await nascet.getByLabel('Normal distal ICA diameter (mm)', { exact: true }).fill('4');
      await yesNo(nascet, 'Patent extracranial ICA and suitable distal reference confirmed', 'Yes'); await yesNo(nascet, 'Near-occlusion suspected or present', 'No');
      assert.equal(await figure(nascet), '25%');
      await nascet.getByLabel('Minimum residual lumen diameter (mm)', { exact: true }).fill(''); assert((await result(nascet)).includes('1 item unanswered')); assert.equal(await copyButton(nascet).isEnabled(), false);
      await newPatient(page);
    });
    await check('entries survive navigation and back/forward; New patient and a reload clear them; old entries carry a caution', async () => {
      await enterDose(page); await go(page, '#/tools');
      const before = await page.evaluate(() => history.length);
      for (const name of ['Trials', 'Evidence', 'FTE']) await surface(page, name);
      assert.equal(await page.evaluate(() => history.length), before + 3);
      for (let i = 0; i < 3; i++) await page.goBack();
      await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor(); await page.goForward(); await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
      assert.equal(await enteredWeight(page), '83');
      const caution = page.getByText(/^Entries from .* ago are still here\. Different patient\?$/);
      assert.equal(await caution.count(), 0);
      await context.clock.fastForward('02:05:00'); await caution.first().waitFor();
      page.once('dialog', dialog => dialog.dismiss()); await newPatientButton(page).click(); assert.equal(await enteredWeight(page), '83');
      await newPatient(page); assert.equal(await caution.count(), 0); assert.equal(await enteredWeight(page), '');
      await enterDose(page); await page.reload(); await page.locator('#calc-tnk .calc-result').waitFor(); assert.equal(await enteredWeight(page), '');
    });
    await check('Trials registry views and a screen that survives navigation', async () => {
      await surface(page, 'Trials'); await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
      const screen = page.getByRole('tabpanel', { name: 'Screener', exact: true });
      await screen.getByText('Choose a classification to see possible study profiles.', { exact: true }).waitFor({ state: 'visible' });
      await screen.getByRole('button', { name: 'Ischemic stroke', exact: true }).click(); await screen.getByRole('button', { name: /4\.5–24 h/ }).click();
      await screen.getByRole('heading', { name: /possible candidates/i }).waitFor({ state: 'visible' });
      await page.getByRole('tab', { name: 'Tables', exact: true }).click();
      await page.getByRole('tabpanel', { name: 'Tables', exact: true }).getByRole('button', { name: 'Ischemic stroke', exact: true }).waitFor({ state: 'visible' });
      await page.getByRole('tab', { name: 'Database', exact: true }).click();
      const database = page.getByRole('tabpanel', { name: 'Database', exact: true });
      await database.getByRole('searchbox', { name: 'Search acronym, name or NCT number in the study database', exact: true }).fill('STEP');
      assert((await database.innerText()).includes('STEP')); assert(!(await database.innerText()).includes('PICASSO'));
      await page.screenshot({ path: path.join(outDir, 'trials-desktop.png'), fullPage: true });
      await surface(page, 'Calculators'); await surface(page, 'Trials'); await page.getByRole('tab', { name: 'Screener', exact: true }).click();
      assert.equal(await screen.getByRole('button', { name: 'Ischemic stroke', exact: true }).getAttribute('aria-pressed'), 'true');
      await screen.getByRole('button', { name: 'Reset screen', exact: true }).click();
      await screen.getByText('Choose a classification to see possible study profiles.', { exact: true }).waitFor({ state: 'visible' });
      assert(!/synthetic|public demo|educational demo|no PHI|not a real clinical note/i.test(await page.locator('main').innerText()));
    });
    await check('trial screener presentation scores and full manual confirmations', async () => {
      await go(page, '#/trials');
      const screen = page.getByRole('tabpanel', { name: 'Screener', exact: true });
      await screen.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click();
      await screen.getByText(/Study-specific facts/).click();
      const nihss = screen.getByLabel('NIHSS at presentation', { exact: true }), gcs = screen.getByLabel('GCS at presentation', { exact: true });
      assert.equal(await nihss.inputValue(), ''); assert.equal(await gcs.inputValue(), '');
      await nihss.fill('6'); await gcs.fill('7');
      await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(outDir, 'trial-screener-presentation.png') });
      await screen.getByText('Preview screening summary', { exact: true }).click();
      const summary = screen.getByLabel('Screening summary preview', { exact: true });
      let note = await summary.innerText();
      assert(note.includes('NIHSS at presentation: 6') && note.includes('GCS at presentation: 7'));
      for (const term of ['EITHER lateral ventricle', 'coagulation factor deficiency', 'DNR/DNI', 'severe dementia', 'another interventional drug or device trial', 'Confirm actual randomization can occur within 16 hours']) assert(note.includes(term), term);
      await nihss.fill('5'); assert((await summary.innerText()).includes('NIHSS <6 at presentation'));
      await nihss.fill('6.5'); assert.equal(await nihss.getAttribute('aria-invalid'), 'true'); assert((await summary.innerText()).includes('Confirm NIHSS ≥6 at presentation'));
      await screen.getByRole('button', { name: 'Ischemic stroke', exact: true }).click();
      // TESTED asks for the NIHSS at presentation too, so the entry stays; the GCS belongs to the ICH studies.
      assert.equal(await nihss.inputValue(), '6.5'); assert.equal(await gcs.count(), 0);
      note = await summary.innerText();
      assert(note.includes('CLARITY (NCT07174414) · Recruiting (registry)') && !note.includes('registry not yet updated')); assert(!note.includes('DISCOVERY'));
      for (const term of ['receive study drug by mail', 'signed and dated informed consent', 'compulsory detention', 'surrogate (family member/friend) or health care practitioner']) assert(note.includes(term), term);
      await screen.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click();
      assert.equal(await nihss.inputValue(), '6.5'); assert.equal(await gcs.inputValue(), '');
      await screen.getByRole('button', { name: 'Reset screen', exact: true }).click();
    });
    await check('external references carry no entries; every clinical section lists its topics', async () => {
      await enterDose(page);
      const links = page.locator(':is(.workspace-header, .workspace-secondary) a[target]');
      assert.deepEqual(await links.allTextContents(), ['Map', 'OpenEvidence']);
      for (const link of await links.all()) { assert.equal(await link.getAttribute('target'), '_blank'); assert((await link.getAttribute('rel')).includes('noopener')); assert(!(await link.getAttribute('href')).includes('83')); }
      await surface(page, 'Evidence');
      const evidence = page.getByRole('region', { name: 'Evidence', exact: true });
      await evidence.getByLabel('Clinical section', { exact: true }).waitFor();
      const sections = [...new Set(reference.data.topics.map(topic => topic.category))];
      assert.equal(sections.length, 9);
      for (const section of sections) {
        await evidence.getByLabel('Clinical section', { exact: true }).selectOption(section);
        const expected = reference.data.topics.filter(topic => topic.category === section).map(topic => topic.id).sort();
        // A wide screen lists the topics in an index beside one open card; a narrow one shows every card.
        const [selector, key] = await evidence.locator('.reading-split').count() ? ['.reading-index button', 'indexId'] : ['[data-reference-id]', 'referenceId'];
        await page.waitForFunction(([css, count]) => document.querySelectorAll(`[aria-label="Evidence"] ${css}`).length === count, [selector, expected.length]);
        assert.deepEqual((await evidence.locator(selector).evaluateAll((nodes, name) => nodes.map(node => node.dataset[name]), key)).sort(), expected);
      }
      await evidence.getByLabel('Clinical section', { exact: true }).selectOption('all');
      await newPatient(page);
    });
    await check('Evidence search, filters, deep links, completed studies and source copy', async () => {
      await enterDose(page); await surface(page, 'Evidence');
      const evidence = page.getByRole('region', { name: 'Evidence', exact: true }), search = evidence.getByRole('searchbox', { name: 'Find a clinical question', exact: true });
      const openStudy = id => page.waitForFunction(study => document.querySelector(`[data-reference-id="${study}"]`)?.open && document.activeElement.closest('[data-reference-id]')?.dataset.referenceId === study, id);
      await evidence.getByText(`${reference.data.topics.length} topics found.`, { exact: true }).waitFor();
      await evidence.getByLabel('Care setting', { exact: true }).selectOption('clinic');
      await evidence.getByLabel('Clinical section', { exact: true }).selectOption('Stroke mechanisms and vascular disorders');
      await search.fill('PFO'); await evidence.locator('[data-reference-id="pfo"]').waitFor({ state: 'visible' });
      const filteredIds = await evidence.locator('.reading-pane > [data-reference-id], .reference-group > [data-reference-id]').evaluateAll(cards => cards.map(card => card.dataset.referenceId));
      assert(filteredIds.length < reference.data.topics.length); assert(filteredIds.every(id => reference.data.topics.find(topic => topic.id === id).settings.includes('clinic')));
      await search.fill('unmatchableqareference'); await evidence.getByText('No topics found. Try a drug, trial or condition, or clear the filters.', { exact: true }).waitFor();
      await evidence.getByRole('button', { name: 'Clear filters', exact: true }).click();
      const matches = evidence.getByRole('navigation', { name: 'Matching study summaries', exact: true });
      await search.fill('ELAN'); assert.equal(await matches.getByRole('link').first().getAttribute('href'), '#/evidence/elan');
      await matches.getByRole('link').first().click(); await openStudy('elan'); assert.equal(await matches.count(), 1); assert.equal(await search.inputValue(), 'ELAN');
      await evidence.locator('[data-reference-id="af-timing"] > summary').click();
      await search.fill('ELAN'); await matches.getByRole('link').first().click(); await openStudy('elan'); assert.equal(await matches.count(), 1); assert.equal(await search.inputValue(), 'ELAN');
      await evidence.locator('[data-reference-id="elan"] > summary').click();
      await go(page, '#/evidence/af-timing');
      const topic = evidence.locator('[data-reference-id="af-timing"]');
      await page.waitForFunction(() => { const card = document.querySelector('[aria-label="Evidence"] [data-reference-id="af-timing"]'); return card?.open && card.contains(document.activeElement); });
      for (const label of ['Care setting', 'Clinical section']) assert.equal(await evidence.getByLabel(label, { exact: true }).inputValue(), 'all');
      assert.equal(await search.inputValue(), '');
      await topic.getByRole('heading', { name: 'Study summaries', exact: true }).waitFor();
      assert.deepEqual((await topic.locator('[data-reference-id]').evaluateAll(cards => cards.map(card => card.dataset.referenceId))).sort(), ['catalyst', 'elan', 'optimas']);
      const study = topic.locator('[data-reference-id="elan"]'), expected = reference.data.studies.find(record => record.id === 'elan');
      await study.locator('summary').click(); await study.getByRole('button', { name: `Copy ${expected.title} evidence`, exact: true }).click(); await study.getByText('Copied with sources and limits.', { exact: true }).waitFor();
      const copied = await page.evaluate(() => window.__qaClipboard.at(-1));
      assert(copied.includes(expected.population)); assert(copied.includes(`Limits: ${expected.limits}`));
      for (const source of expected.sources) { assert(copied.includes(source.url)); assert(copied.includes(`Source checked ${source.checkedAt}: ${source.access}`)); }
      await go(page, '#/trials/completed/elan'); await openStudy('elan'); assert.equal(await page.getByRole('link', { name: 'Evidence', exact: true }).getAttribute('aria-current'), 'page');
      await go(page, '#/evidence/af-timing'); await page.waitForFunction(() => document.activeElement.closest('[data-reference-id]')?.dataset.referenceId === 'af-timing'); assert.equal(new URL(page.url()).hash, '#/evidence/af-timing');
      assert.equal(await enteredWeight(page), '83'); await newPatient(page);
    });
    await check('historical study citations are searchable and new summaries preserve outcome limits', async () => {
      await go(page, '#/evidence');
      const evidence = page.getByRole('region', { name: 'Evidence', exact: true }), search = evidence.getByLabel('Find a clinical question', { exact: true });
      await search.fill('AVERROES'); assert.equal(await evidence.locator('.reading-pane > [data-reference-id], .reference-group > [data-reference-id]').count(), 1);
      const af = evidence.locator('[data-reference-id="af-prevention"]'); await af.locator(':scope > summary').click();
      await af.locator(':scope > .reference-body > details.reference-sources > summary').click(); await af.getByRole('link', { name: /AVERROES/ }).waitFor();
      assert((await af.locator(':scope > .reference-body > .reference-sources > .reference-provenance').textContent()).includes('bibliographic record checked'));
      await surface(page, 'Trials'); await page.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
      assert.equal(await page.getByRole('tablist', { name: 'Trials sub-view', exact: true }).getByRole('tab').count(), 3);
      await surface(page, 'Evidence'); await search.fill('HERMES');
      const parent = evidence.locator(`[data-reference-id="${reference.data.studies.find(record => record.id === 'hermes').relatedTopic}"]`);
      await parent.locator(':scope > summary').click();
      const hermes = parent.locator('[data-reference-id="hermes"]'); await hermes.locator('summary').click(); await hermes.getByText(/The NNT is not for functional independence/).waitFor();
      await parent.getByRole('heading', { name: 'Study summaries', exact: true }).waitFor();
      await search.fill('');
    });
    await check('quick search: shortcut, keyboard open, pointer select, no match, Escape, and no retired destination', async () => {
      await go(page, '#/tools'); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
      const dialog = page.getByRole('dialog', { name: 'Search', exact: true }), field = dialog.getByRole('combobox'), options = dialog.getByRole('option');
      const opener = page.locator('.workspace-search');
      const open = async () => { await opener.focus(); await page.keyboard.press('Control+k'); await dialog.waitFor(); await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox'); };
      await open(); await field.fill('NIHSS'); await options.first().filter({ hasText: 'NIHSS' }).waitFor(); assert.equal(await options.first().getAttribute('aria-selected'), 'true');
      await page.keyboard.press('Enter'); await page.waitForFunction(() => location.hash === '#/tools/nihss' && document.getElementById('calc-nihss')?.contains(document.activeElement)); assert.equal(await dialog.count(), 0);
      await opener.click(); await dialog.waitFor(); await field.fill('ELAN'); await options.filter({ hasText: 'ELAN' }).first().click();
      await page.waitForFunction(() => location.hash === '#/evidence/elan' && document.querySelector('[data-reference-id="elan"]')?.open);
      await go(page, '#/tools'); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
      await open(); await field.fill('unmatchableqareference'); await dialog.getByText(/No matches\./).waitFor();
      for (const word of ['encounter', 'protocols', 'reversal', 'dose']) { await field.fill(word); assert.deepEqual(await options.evaluateAll(links => links.map(link => link.getAttribute('href')).filter(href => /^#\/(?:encounter|protocols|management)/.test(href))), [], word); }
      await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' }); assert(await opener.evaluate(el => el === document.activeElement));
    });
    await check('older links open their worksheet or Evidence; protocol and Encounter pages say they are retired', async () => {
      for (const [route, id] of [['#/encounter/nihss', 'nihss'], ['#/calculators/nihss', 'nihss'], ['#/research/calculators/crcl', 'crcl'], ['#/encounter/aspects', 'aspects-regions'], ['#/calculators/tnk-dose', 'tnk'], ['#/encounter/ich-score', 'ich-score'], ['#/protocols/calculators/defuse-3', 'defuse3']]) {
        await go(page, '#/fte'); await go(page, route);
        await page.waitForFunction(target => document.getElementById(target)?.contains(document.activeElement), `calc-${id}`); assert.equal(await page.title(), 'Stroke · Calculators');
      }
      await go(page, '#/fte'); await go(page, '#/encounter'); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
      await go(page, '#/research/guidelines');
      const evidence = page.getByRole('region', { name: 'Evidence', exact: true });
      await evidence.getByRole('heading', { name: 'Evidence', exact: true }).waitFor(); await evidence.getByText(`${reference.data.topics.length} topics found.`, { exact: true }).waitFor();
      for (const route of ['#/protocols', '#/protocols/ischemic', '#/protocols/ich/reversal', '#/encounter/section/x', '#/encounter/section/safety', '#/education', '#/calculators/rcvs2', '#/encounter/unknown-calc']) {
        await go(page, '#/fte'); await page.getByRole('heading', { name: 'FTE calculator', exact: true }).waitFor(); await go(page, route);
        await page.getByRole('heading', { name: 'Page retired', exact: true }).waitFor(); await page.waitForFunction(() => document.title === 'Stroke · Page retired');
        assert((await page.locator('main').innerText()).includes('The Encounter and Protocols tabs were removed')); assert.equal(await page.locator('main .tool-target').count(), 0);
      }
      const retired = page.locator('main .workspace-inline-links');
      await retired.getByRole('button', { name: 'Search', exact: true }).click(); await page.getByRole('dialog', { name: 'Search', exact: true }).waitFor(); await page.keyboard.press('Escape');
      await retired.getByRole('link', { name: 'Calculators', exact: true }).click(); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
    });
    await check('FTE totals explicit entries and withholds a total beside an entry out of range', async () => {
      await surface(page, 'FTE'); const fte = page.locator('.fte-surface'), total = fte.locator('.workspace-result');
      await fte.getByLabel('Stroke/telestroke shifts, 12-hour (0.5% each)', { exact: true }).fill('40'); await fte.getByLabel('Clinic half-day sessions per year (44 = 10%)', { exact: true }).fill('44');
      assert.equal(await total.innerText(), 'Total FTE: 30%');
      await fte.getByLabel('Research (%)', { exact: true }).fill('101'); assert.equal(await total.innerText(), 'Total not shown: correct the marked entry.');
      await fte.getByLabel('Research (%)', { exact: true }).fill('25'); assert.equal(await total.innerText(), 'Total FTE: 55%');
      await surface(page, 'Trials'); await surface(page, 'FTE'); assert.equal(await total.innerText(), 'Total FTE: 55%');
      await fte.getByRole('button', { name: 'Clear entries', exact: true }).click(); assert.equal(await total.innerText(), 'Enter effort to see the total.');
    });
    await check('all viewport/theme rendering, focus, numeric semantics and primary touch controls', async () => {
      const results = []; await newPatient(page);
      for (const width of [360, 390, 768, 1440]) for (const theme of ['light', 'dark']) {
        const viewport = width >= 1000 ? 'desktop' : width >= 768 ? 'tablet' : 'mobile'; const started = performance.now(); const sections = [];
        const timed = async (name, fn) => { const began = performance.now(); await fn(); assert.equal(await overflows(page), false, `${name} overflow ${width}/${theme}`); const durationMs = Math.round(performance.now() - began), thresholdMs = latency.section('local', viewport, name); sections.push({ name, durationMs, thresholdMs }); if (latency.enforce) assert(durationMs <= thresholdMs, `${width}/${theme} ${name}: ${durationMs} exceeds ${thresholdMs}ms`); };
        await page.setViewportSize({ width, height: 900 }); const picker = page.getByLabel('Theme', { exact: true }); await openDetails(picker); await picker.selectOption(theme);
        // Utilities starts a lazy download. Wait for its rendered control before
        // intentionally reloading; keep the resource-failure assertions strict.
        await page.getByRole('button', { name: 'Install app', exact: true }).waitFor({ state: 'visible' });
        await picker.evaluate(el => { el.closest('details').open = false; }); await page.reload(); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme); assert.equal(await overflows(page), false, `overflow ${width}/${theme}`);
        await timed('calculator-workflow', async () => {
          const card = await enterDose(page), weight = weightField(card); assert.equal(await figure(card), '20.75 mg'); assert.equal(await weight.getAttribute('type'), 'number');
          await weight.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); assert(await weight.evaluate(el => document.activeElement === el)); assert(await weight.evaluate(el => getComputedStyle(el).outlineStyle !== 'none'), 'visible keyboard focus missing');
          // Docked at the lower edge, the primary navigation is a touch control too; in the desktop header it is not.
          const primary = await page.locator(`.workspace-search, .workspace-secondary-action, #calc-tnk .segmented label${width <= 768 ? ', .workspace-secondary a' : ''}`).evaluateAll(els => els.filter(e => e.offsetParent !== null).map(e => ({ text: e.textContent, width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height }))); assert(primary.length >= (width <= 768 ? 9 : 5));
          assert.deepEqual(primary.filter(x => x.width < 43.5 || x.height < 43.5), []);
          const shot = path.join(outDir, `calculators-${width}-${theme}.png`); await page.screenshot({ path: shot, fullPage: true }); report.screenshots.push(shot);
        });
        await timed('navigation-workflow', async () => { await go(page, '#/education'); await page.getByRole('heading', { name: 'Page retired', exact: true }).waitFor(); await surface(page, 'FTE'); await page.getByRole('heading', { name: 'FTE calculator', exact: true }).waitFor(); await surface(page, 'Stroke'); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor(); assert.equal(await enteredWeight(page), '83'); });
        await timed('reference-workflow', async () => {
          await surface(page, 'Trials'); const screen = page.getByRole('tabpanel', { name: 'Screener', exact: true }); await screen.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click(); await screen.getByRole('heading', { name: /possible candidates/i }).waitFor(); assert.equal(await overflows(page), false, `trials overflow ${width}/${theme}`);
          await surface(page, 'Evidence'); const evidence = page.getByRole('region', { name: 'Evidence', exact: true }); await evidence.getByRole('searchbox', { name: 'Find a clinical question', exact: true }).fill('PFO'); await evidence.locator('[data-reference-id="pfo"]').waitFor();
        });
        const durationMs = Math.round(performance.now() - started), thresholdMs = latency.run('local', viewport); report.runs.push({ target: 'local', viewport, width, theme, durationMs, thresholdMs, sections }); if (latency.enforce) assert(durationMs <= thresholdMs, `${width}/${theme}: ${durationMs} exceeds ${thresholdMs}ms`); results.push({ width, theme });
        // Let the route change land before the next run opens More: its hashchange handler closes the panel, so
        // an open that wins the race is undone and the Theme select never becomes visible (seen in CI).
        await go(page, '#/tools'); await page.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
      }
      await page.setViewportSize({ width: 1440, height: 900 }); const card = await openWorksheet(page, 'crcl'), age = card.getByLabel('Age (years)', { exact: true });
      await page.evaluate(() => { document.documentElement.style.zoom = '2'; }); assert.equal(await overflows(page), false, '200% CSS layout scale overflow'); await age.fill('66'); assert.equal(await age.inputValue(), '66'); await page.evaluate(() => { document.documentElement.style.zoom = ''; });
      await page.setViewportSize({ width: 720, height: 900 }); assert.equal(await overflows(page), false, 'desktop half-width reflow overflow'); assert.equal(await age.inputValue(), '66');
      await page.setViewportSize({ width: 1440, height: 900 }); await newPatient(page);
      return { viewports: results, zoom: '200% CSS layout-scale and 720px desktop-reflow simulations; not a physical-device or native browser-zoom certification', latencyScope: 'Independent local runs per viewport and theme' };
    });
    await check('surfaces keep their scroll, a named target wins, and dark links stay legible', async () => {
      const picker = page.getByLabel('Theme', { exact: true }); await openDetails(picker); const originalTheme = await picker.inputValue(); await picker.evaluate(el => { el.closest('details').open = false; });
      try {
        await page.setViewportSize({ width: 390, height: 844 }); await go(page, '#/tools'); await page.locator('.supplementary-calculators .tool-target').last().waitFor({ state: 'visible' });
        await page.evaluate(() => window.scrollTo(0, 1200)); const saved = await page.evaluate(() => Math.round(scrollY)); assert(saved > 600, 'the calculator list is too short to scroll');
        await surface(page, 'Trials'); await page.locator('.trials-surface').first().waitFor(); await page.waitForTimeout(100); assert.equal(await page.evaluate(() => Math.round(scrollY)), 0);
        await surface(page, 'Calculators'); await page.waitForFunction(y => Math.abs(scrollY - y) <= 2, saved);
        await go(page, '#/trials'); await page.locator('.trials-surface').first().waitFor(); await openWorksheet(page, 'gcs');
        await page.waitForFunction(() => { const at = document.activeElement, r = at.getBoundingClientRect(); return document.getElementById('calc-gcs').contains(at) && r.top >= 0 && r.bottom <= innerHeight; });
        // Classed text links keep link-400 contrast in the dark theme.
        await page.setViewportSize({ width: 1280, height: 800 }); await openDetails(picker); await picker.selectOption('dark'); await picker.evaluate(el => { el.closest('details').open = false; });
        await go(page, '#/trials/database'); await page.waitForFunction(() => document.querySelectorAll('#workspace-main a.text-link-600').length > 0);
        const low = await page.evaluate(() => { const lum = color => { const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; const background = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; }; return [...document.querySelectorAll('#workspace-main a.text-link-600, .workspace-skip')].filter(a => a.getClientRects().length).map(a => { const f = lum(getComputedStyle(a).color), b = lum(background(a)); return { text: a.textContent.trim().slice(0, 30), ratio: Math.round((Math.max(f, b) + .05) / (Math.min(f, b) + .05) * 100) / 100 }; }).filter(x => x.ratio < 4.5); });
        assert.deepEqual(low, [], `dark links below 4.5:1: ${JSON.stringify(low.slice(0, 5))}`);
      } finally { await page.setViewportSize({ width: 1440, height: 900 }); await openDetails(picker); await picker.selectOption(originalTheme); await picker.evaluate(el => { el.closest('details').open = false; }); }
    });
    await check('public-demo privacy: no clinical storage, IndexedDB, URL transfer, console or cached response values; a kept encounter is deleted', async () => {
      const marker = '83.4567', card = await enterDose(page, marker); assert((await result(card)).includes(`for ${marker} kg`)); await openEverySurface(page);
      assert(!requestUrls.some(url => decodeURIComponent(url).includes(marker))); assert(!page.url().includes(marker)); assert(!consoleMessages.some(message => message.text.includes(marker)));
      const stored = () => page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
      const preference = key => ['stroke.v7.theme', 'stroke.v7.migrated'].includes(key), keys = await stored(), writes = await page.evaluate(() => window.__qaStorageWrites);
      assert(keys.every(preference), JSON.stringify(keys)); assert(writes.every(([key]) => preference(key)), JSON.stringify(writes)); assert.deepEqual(await page.evaluate(() => window.__qaIndexedDB), []);
      assert.equal(await page.evaluate(async sentinel => { for (const name of await caches.keys()) { const cache = await caches.open(name); for (const req of await cache.keys()) { const response = await cache.match(req); if ((response.headers.get('content-type') || '').match(/text|json|javascript/) && (await response.text()).includes(sentinel)) return true; } } return false; }, marker), false);
      assert(requestUrls.filter(url => /^https?:/.test(url)).every(url => new URL(url).origin === new URL(server.url).origin), 'core required external request');
      // Versions through 7.27.0 could keep an encounter in this browser; the next start removes it.
      await page.evaluate(() => { sessionStorage.setItem('stroke.v7.encounter', '{"synthetic":true}'); localStorage.setItem('stroke.v7.keepEncounter', '1'); });
      await page.reload(); await page.locator('.supplementary-calculators').waitFor(); assert((await stored()).every(preference), 'retired encounter storage remains');
    });
    await check('console and resource errors', async () => { assert.deepEqual(errors, []); assert.deepEqual(failedResources, []); assert.deepEqual(consoleMessages.filter(x => x.type === 'error'), []); });
    await context.close();
    await check('first visit: the open tab gets the saved release and opens every page offline without a reload', async () => {
      const first = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles' }); const p = await first.newPage(); p.setDefaultTimeout(10000); const firstErrors = []; p.on('pageerror', e => firstErrors.push(e.message)); try {
        await p.goto(server.url); await enterDose(p); await waitForInstalled(p); await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        const status = p.locator('.utility-panel p[role="status"]'); await p.waitForFunction(() => document.querySelector('.utility-panel p[role="status"]').textContent === 'Available offline · links need internet'); assert.equal(await p.locator('.workspace-update').count(), 0);
        networkDown = true; await first.setOffline(true);
        await openEverySurface(p);
        assert.equal(await p.locator('main').getByRole('alert').filter({ hasText: /unavailable|download failed/i }).count(), 0); assert.match(await p.locator('.workspace-offline').textContent(), /the workspace still works/);
        assert.equal(await enteredWeight(p), '83'); assert.deepEqual(firstErrors, []); return { offlineStatus: await status.textContent(), simulation: true };
      } finally { networkDown = false; await first.close(); }
    });
    await check('fresh complete installation, offline Calculators, Trials, Evidence, completed studies and FTE', async () => {
      const offline = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles' }); await offline.clock.install({ time: clockStart }); const p = await offline.newPage(); const offlineErrors = []; p.on('pageerror', e => offlineErrors.push(e.message)); try {
        await p.goto(server.url); await p.getByRole('heading', { name: 'Calculators', exact: true }).waitFor(); await waitForInstalled(p); await p.reload(); await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        const cache = await p.evaluate(async () => {
          const active = (await caches.keys()).filter(name => name.startsWith('stroke-cache-v'));
          let totalBytes = 0, entries = 0, reference; const urls = [];
          for (const name of active) {
            const cached = await caches.open(name);
            for (const request of await cached.keys()) {
              entries++; urls.push(request.url);
              const response = await cached.match(request);
              if (new URL(request.url).pathname === '/stroke/data/clinical-reference.json') {
                const data = await response.clone().json();
                reference = { appVersion: data._meta.appVersion, schemaVersion: data._meta.schemaVersion, topics: data.data.topics.length, studies: data.data.studies.length, calculators: data.data.calculators.length };
              }
              totalBytes += (await response.arrayBuffer()).byteLength;
            }
          }
          return { names: active, totalBytes, entries, urls, reference };
        });
        assert(!cache.urls.some(url => /education|teaching|TrialScreener|deferred-reference|ProtectedProtocols|Encounter/.test(url))); report.metrics.offlineCacheBytes = cache.totalBytes;
        assert.deepEqual(cache.reference, { appVersion: await p.locator('.app-shell').getAttribute('data-version'), schemaVersion: '2.0.0', topics: reference.data.topics.length, studies: reference.data.studies.length, calculators: reference.data.calculators.length });
        assert.equal(cache.reference.appVersion, reference._meta.appVersion);
        networkDown = true; await offline.setOffline(true); await p.reload({ waitUntil: 'domcontentloaded' });
        // Proves the network is really gone: a file the worker does not precache gets its offline 503.
        const probe = await p.evaluate(async () => { const response = await fetch('llms.txt?offline-probe'); return { status: response.status, text: await response.text() }; });
        assert.equal(probe.status, 503, `offline probe reached the network (status ${probe.status})`); assert.match(probe.text, /not available offline/);
        assert.equal(await figure(await enterDose(p)), '20.75 mg');
        const nihss = await openWorksheet(p, 'nihss'); await p.keyboard.press('0'); p.once('dialog', dialog => dialog.accept()); await nihss.getByRole('button', { name: 'Set the rest to 0', exact: true }).click(); assert.equal(await figure(nihss), '0/42');
        await p.screenshot({ path: path.join(outDir, 'calculators-offline-mobile.png'), fullPage: true });
        await surface(p, 'Trials'); await p.getByRole('heading', { name: 'Trials', exact: true }).waitFor(); await p.getByRole('tab', { name: 'Database', exact: true }).click(); await p.getByRole('searchbox', { name: 'Search acronym, name or NCT number in the study database', exact: true }).fill('STEP'); assert((await p.getByRole('tabpanel', { name: 'Database', exact: true }).innerText()).includes('STEP')); await p.screenshot({ path: path.join(outDir, 'trials-offline-mobile.png'), fullPage: true });
        assert.equal(await p.evaluate(() => navigator.onLine), false);
        await surface(p, 'Calculators'); await p.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
        assert.equal(await p.locator('.supplementary-calculators .tool-target').count(), reference.data.calculators.length);
        await surface(p, 'Evidence');
        const evidence = p.getByRole('region', { name: 'Evidence', exact: true });
        await evidence.getByText(`${reference.data.topics.length} topics found.`, { exact: true }).waitFor(); assert.equal(await evidence.locator('[data-reference-id]').count(), reference.data.topics.length);
        const topic = evidence.locator('[data-reference-id="af-timing"]'); await topic.locator('summary').click(); await topic.locator(':scope > .reference-body > details.reference-sources > summary').waitFor();
        await go(p, '#/evidence/elan'); const study = evidence.locator('[data-reference-id="elan"]'); await p.waitForFunction(() => document.querySelector('[data-reference-id="elan"]')?.open);
        await study.locator(':scope > .reference-body > details.reference-sources > summary').click(); await study.getByRole('link', { name: 'ELAN primary report' }).waitFor();
        await p.screenshot({ path: path.join(outDir, 'evidence-offline-mobile.png'), fullPage: true });
        await surface(p, 'FTE'); await p.getByLabel('Protected or administrative time (%)', { exact: true }).fill('20'); await p.getByText('Total FTE: 20%', { exact: true }).waitFor();
        assert.equal(await enteredWeight(p), '83'); assert.equal(await p.evaluate(() => navigator.onLine), false); assert.deepEqual(offlineErrors, []); return { cache, offlineProbe: probe, simulation: true };
      } finally { networkDown = false; await offline.close(); }
    });
    await check('published retired raw URLs unavailable and old JSON endpoints return retirement metadata', async () => {
      for (const relative of ['src/app.jsx', 'documents/references/External Ventricular Drain.pdf', 'content/bundle.json', 'assets/select_score_chart.png']) { const response = await fetch(new URL(relative, server.url)); assert([404, 410].includes(response.status), `${relative}: ${response.status}`); }
      for (const relative of ['data/atlas/completed-trials.json', 'data/atlas/active-trials.json', 'data/guidelines/index.json', 'data/generic-protocols.json']) { const response = await fetch(new URL(relative, server.url)); if (response.status === 404 || response.status === 410) continue; assert((response.headers.get('content-type') || '').includes('json')); const data = await response.json(); assert(data.retired || data.status === 'retired' || data.status === 'deprecated' || data._meta?.status === 'retired', relative); }
    });
    if (args.includes('--live') && !args.includes('--local-only')) await check('live deployed app/reference version parity, Evidence and completed studies', async () => {
      const p = await browser.newPage();
      try {
        await p.goto(process.env.STROKE_LIVE_URL || 'https://rkalani1.github.io/stroke/');
        await p.getByRole('heading', { name: 'Calculators', exact: true }).waitFor();
        const version = JSON.parse(await fs.readFile('package.json', 'utf8')).version;
        assert.equal(await p.locator('.app-shell').getAttribute('data-version'), version);
        const endpoint = new URL('data/clinical-reference.json', p.url()).href;
        const response = await p.request.get(endpoint);
        assert.equal(response.status(), 200);
        assert((response.headers()['content-type'] || '').includes('json'));
        const deployed = await response.json();
        assert.equal(deployed._meta.appVersion, version);
        assert.equal(deployed._meta.schemaVersion, '2.0.0');
        assert.deepEqual(deployed.data, reference.data);
        assert.equal(await figure(await enterDose(p)), '20.75 mg');
        await surface(p, 'Evidence');
        await p.getByRole('region', { name: 'Evidence', exact: true }).getByText(`${reference.data.topics.length} topics found.`, { exact: true }).waitFor();
        await surface(p, 'Trials');
        await p.getByRole('heading', { name: 'Trials', exact: true }).waitFor();
        await go(p, '#/evidence/elan');
        const elanStudy = p.getByRole('region', { name: 'Evidence', exact: true }).locator('[data-reference-id="elan"]');
        await elanStudy.locator(':scope > .reference-body > details.reference-sources > summary').click();
        await elanStudy.getByRole('link', { name: 'ELAN primary report' }).waitFor();
        report.live = { status: 'passed', url: p.url(), version, referenceEndpoint: endpoint, topics: deployed.data.topics.length, studies: deployed.data.studies.length };
      } finally { await p.close(); }
    });
  } finally {await browser.close();await server.close();report.passed=report.checks.every(c=>c.status==='passed');await fs.writeFile(path.join(outDir,'qa-smoke-report.json'),JSON.stringify(report,null,2)+'\n');console.log(`Browser QA ${report.passed?'PASS':'FAIL'}: ${report.checks.filter(c=>c.status==='passed').length}/${report.checks.length}; output/playwright/qa-smoke-report.json`);if(!report.passed)process.exitCode=1;}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error);process.exitCode=1;});
