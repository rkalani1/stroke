// The moved bedside worksheets in the built surface, in Chromium: what is typed, shown, copied and cleared.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'http://stroke.test/';
let browser, files, context, page;

beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.bedside-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.bedside-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(id) {
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale: 'en-US', viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.clock.install({ time: new Date('2027-01-05T18:00:00Z') });
  await page.addInitScript(() => { window.copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied.push(text); } } }); });
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    const disk = path.join(root, relative);
    if (relative.startsWith('data/') && fs.existsSync(disk)) return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(disk) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  page.on('dialog', dialog => dialog.accept());
  await page.goto(`${ORIGIN}#/encounter/${id}`);
  await card(id).waitFor();
}
const go = async id => { await page.evaluate(hash => { location.hash = hash; }, `#/tools/${id}`); await card(id).waitFor(); };
const card = id => page.locator(`#calc-${id}`);
const input = (id, label) => card(id).getByLabel(label);
const result = id => card(id).locator('.calc-result').textContent();
const cautions = id => card(id).locator('[data-tone="caution"]').allTextContents();
const retype = async (field, text) => { await field.press('Control+a'); await (text ? field.pressSequentially(text) : field.press('Delete')); };
// A typed number counts after a one-second pause.
const SETTLED = { timeout: 5000 };
const newPatient = () => page.getByRole('button', { name: 'New patient' }).first().click();

describe('the bedside worksheets', { timeout: 60000 }, () => {
  const weight = () => input('tnk', /^Weight \(/);
  it('an old Encounter link opens the dose, which follows the weight and its unit', async () => {
    await open('tnk');
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    await weight().pressSequentially('80');
    const eighty = 'TNK / alteplase dose: 20 mg — Tenecteplase single bolus for 80 kg: 4 mL at 5 mg/mL; 0.25 mg/kg, maximum 25 mg';
    await expect.poll(() => result('tnk'), SETTLED).toBe(eighty);
    await card('tnk').getByText('lb', { exact: true }).click();
    await expect.poll(async () => [await weight().inputValue(), await result('tnk')], SETTLED).toEqual(['176.37', eighty]);
    await retype(weight(), '176.37');
    await expect.poll(async () => [await weight().inputValue(), await result('tnk')], SETTLED).toEqual(['176.37', eighty]);
    await card('tnk').getByText('kg', { exact: true }).click();
    expect(await weight().inputValue()).toBe('80');
    await card('tnk').getByRole('button', { name: 'Copy result' }).click();
    expect((await page.evaluate(() => window.copied))[0].split('\n')[0]).toBe(`${eighty}.`);
    await input('tnk', 'Drug and dosing').selectOption('alteplase');
    await expect.poll(() => result('tnk'), SETTLED).toBe('TNK / alteplase dose: 72 mg total — Alteplase for 80 kg: 7.2 mg bolus over 1 min, then 64.8 mg over 60 min');
  });
  it('leaves no dose for a weight out of range or deleted, and names an unreadable one beside the weight it kept', async () => {
    await open('tnk');
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    await weight().pressSequentially('80');
    for (const [text, status] of [['400', 'Weight (kg) out of range'], ['0', 'Weight (kg) out of range'], ['', '1 item unanswered']]) {
      await retype(weight(), text);
      await expect.poll(() => result('tnk'), { ...SETTLED, message: text }).toBe(`TNK / alteplase dose: Pending — ${status}`);
      expect(await card('tnk').getByRole('button', { name: 'Copy result' }).isDisabled()).toBe(true);
    }
    await retype(weight(), '80');
    await retype(weight(), '9e');
    await weight().press('Tab');
    expect(await weight().inputValue()).toBe('80');
    await expect.poll(() => result('tnk'), SETTLED).toContain('for 80 kg');
    expect(await card('tnk').locator('.field-error').textContent()).toBe('Not recorded: enter a number.');
    await retype(weight(), '8');
    await expect.poll(() => cautions('tnk'), SETTLED).toEqual([expect.stringContaining('below 30 kg')]);
  });
  it('shares age, sex and weight, but never a creatinine, GCS or NIHSS', async () => {
    await open('crcl');
    for (const [label, value] of [['Age (years)', '60'], ['Weight (kg)', '120'], ['Serum creatinine (mg/dL)', '1'], [/^Height \(cm\)/, '170']]) await input('crcl', label).fill(value);
    await input('crcl', 'Sex').selectOption('F');
    await expect.poll(() => result('crcl')).toBe('Creatinine clearance (Cockcroft–Gault): 113.3 mL/min — Cockcroft–Gault, actual weight; adjusted weight 80.1 mL/min (DOAC labels use actual weight)');
    await input('crcl', 'Serum creatinine (mg/dL)').fill('88');
    await expect.poll(() => result('crcl')).toContain('Confirm the creatinine unit');
    await go('tnk');
    expect(await weight().inputValue()).toBe('120');
    await go('dawn');
    await input('dawn', 'NIHSS total (0–42)').fill('12');
    await go('defuse3');
    expect([await input('defuse3', 'Age (years)').inputValue(), await input('defuse3', 'NIHSS total (0–42)').inputValue()]).toEqual(['60', '']);
    await go('ich-score');
    await input('ich-score', /^GCS total/).fill('9');
    await go('wfns');
    expect(await input('wfns', /^GCS total/).inputValue()).toBe('');
  });
  it('totals the NIHSS only when complete and says which items were not scored one by one', async () => {
    await open('nihss');
    await page.keyboard.press('2');
    await page.keyboard.press('1');
    await expect.poll(() => result('nihss')).toBe('NIHSS: Pending — 13 items unanswered');
    await card('nihss').getByRole('button', { name: 'Set the rest to 0' }).click();
    await expect.poll(() => result('nihss')).toBe('NIHSS: 3/42 — 13 items set to 0 together, not scored individually');
    const arm = card('nihss').getByRole('radiogroup', { name: '5a. Motor Arm-Left' });
    await arm.getByText('Amputation').click();
    await expect.poll(() => result('nihss')).toBe('NIHSS: 3/42 — 1 item untestable (UN), not counted; 12 items set to 0 together, not scored individually');
    await arm.getByRole('radio').last().press('Delete');
    await expect.poll(() => result('nihss')).toBe('NIHSS: Pending — 1 item unanswered');
  });
  it('asks a TIA for its ABCD² and a stroke for its NIHSS, and skips CT ASPECTS on MRI', async () => {
    await open('dapt');
    const event = input('dapt', 'Event'), asked = async () => [await input('dapt', 'NIHSS total (0–42)').count(), await input('dapt', 'ABCD² (0–7)').count()];
    expect(await asked()).toEqual([0, 0]);
    await event.selectOption('ischemic');
    expect(await asked()).toEqual([1, 0]);
    await event.selectOption('tia');
    expect(await asked()).toEqual([0, 1]);
    await go('defuse3');
    for (const [label, value] of [['Age (years)', '60'], ['NIHSS total (0–42)', '12'], ['Hours from last known well', '8'], ['Ischemic core (mL)', '50'], [/^Total hypoperfused/, '120']]) await input('defuse3', label).fill(value);
    await input('defuse3', 'Selection imaging').selectOption('ct');
    await input('defuse3', /^CT ASPECTS/).fill('5');
    await expect.poll(() => result('defuse3')).toContain('Screen not met — NCCT ASPECTS 5 <6');
    await input('defuse3', 'Selection imaging').selectOption('mri');
    expect(await input('defuse3', /^CT ASPECTS/).count()).toBe(0);
    await expect.poll(() => result('defuse3')).toContain('DEFUSE 3 criteria: Screen met');
  });
  it('cautions when the last entry is two hours old, and New patient clears every worksheet and the unit', async () => {
    await open('tnk');
    const stale = page.getByText(/^Entries from more than 2 hours ago are still here\. Different patient\?$/);
    await card('tnk').getByText('lb', { exact: true }).click();
    await weight().fill('200');
    await go('ich-score');
    await input('ich-score', 'Age (years)').fill('82');
    await card('ich-score').getByRole('radiogroup', { name: /^Intraventricular/ }).getByText('No', { exact: true }).click();
    await page.clock.fastForward('01:58:00');
    expect(await stale.count()).toBe(0);
    await page.clock.fastForward('00:03:00');
    await stale.first().waitFor();
    // A new entry does not answer it, and it stands beside the result of the worksheet in use.
    await go('tnk');
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    expect(await card('tnk').locator('.calc-stale').count()).toBe(1);
    expect(await result('tnk')).toContain('for 90.7');
    await go('ich-score');
    await newPatient();
    expect(await stale.count()).toBe(0);
    expect(await input('ich-score', 'Age (years)').inputValue()).toBe('');
    expect(await card('ich-score').getByRole('radio', { checked: true }).count()).toBe(0);
    await go('tnk');
    expect([await weight().getAttribute('aria-label'), await weight().inputValue()]).toEqual(['Weight (kg)', '']);
  });
  it('shows no dose for the first digits of a weight being typed', async () => {
    await open('tnk');
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    await weight().press('8');
    expect(await result('tnk')).toBe('TNK / alteplase dose: Pending — Waiting for the full number');
    await weight().press('0');
    expect(await result('tnk')).not.toContain('mg');
    await weight().press('Enter');
    expect(await result('tnk')).toContain('20 mg — Tenecteplase single bolus for 80 kg');
  });
  it('copies the dose of a weight typed the moment before, with the first press', async () => {
    await open('tnk');
    await input('tnk', 'Drug and dosing').selectOption('alteplase');
    const copy = card('tnk').getByRole('button', { name: 'Copy result' });
    for (const [text, dose] of [['95', '85.5 mg'], ['62', '55.8 mg']]) {
      await retype(weight(), text);
      await copy.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await copy.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2); await page.mouse.down(); await page.waitForTimeout(150); await page.mouse.up();
      await card('tnk').getByText('TNK / alteplase dose copied.').waitFor();
      expect((await page.evaluate(() => window.copied)).at(-1)).toContain(`${dose} total — Alteplase for ${text} kg`);
      expect(await result('tnk')).toContain(dose);
    }
  });
  it('holds and cautions every open worksheet on a phone, and keeps the linked one when it is closed', async () => {
    await open('tnk');
    await page.setViewportSize({ width: 390, height: 844 });
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    await weight().fill('80');
    await page.evaluate(() => { location.hash = '#/tools'; });
    await card('crcl').locator('summary').first().click();
    await input('crcl', 'Weight (kg)').press('End');
    await input('crcl', 'Weight (kg)').press('Backspace');
    expect(await result('tnk')).toBe('TNK / alteplase dose: Pending — Waiting for the full number');
    await input('crcl', 'Weight (kg)').press('0');
    await expect.poll(() => result('tnk'), SETTLED).toContain('for 80 kg');
    await page.clock.fastForward('02:01:00');
    await card('tnk').locator('.calc-stale').waitFor();
    expect(await card('crcl').locator('.calc-stale').count()).toBe(1);
    // The docked result bar carries it too.
    expect(await card('tnk').locator('.calc-result-stale').isVisible()).toBe(true);
    await go('nihss');
    await card('nihss').locator('summary').first().click();
    expect([await card('nihss').isVisible(), await page.evaluate(() => document.activeElement.tagName)]).toEqual([true, 'SUMMARY']);
  });
  it('comes back from the RoPE worksheet to PASCAL, still open', async () => {
    await open('nihss');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { location.hash = '#/tools'; });
    await card('pascal').locator('summary').first().click();
    await card('pascal').getByRole('link', { name: 'RoPE worksheet' }).click();
    await card('rope').waitFor();
    await page.goBack();
    await expect.poll(() => card('pascal').evaluate(node => node.open && node.contains(document.activeElement))).toBe(true);
  });
  it('does not change a number when the page is scrolled over it', async () => {
    await open('tnk');
    await weight().fill('80'); await weight().focus(); await weight().hover();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(200);
    expect(await weight().inputValue()).toBe('80');
  });
  it('New patient also clears an entry the field could not read', async () => {
    await open('tnk');
    await input('tnk', 'Drug and dosing').selectOption('tnk');
    await weight().pressSequentially('-');
    await newPatient();
    expect(await weight().evaluate(field => field.validity.badInput)).toBe(false);
    expect(await card('tnk').locator('.field-error').count()).toBe(0);
  });
});
