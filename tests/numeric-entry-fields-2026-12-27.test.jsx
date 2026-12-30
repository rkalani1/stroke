// Number entry in Chromium, 2026-12-27 (NUM-01 … NUM-10), synthetic data only.
//
// The app shell is built from source and served from a synthetic origin, so every entry is typed into the
// real control with the real keyboard. Chromium is the only place a type="number" control drops a decimal
// comma, a second decimal point or a digit from another numeral system, which is the whole subject here:
// before this, "7,5" in the weight field recorded 75 kg and dosed from it with no message at all.
//
// Expected values are the numbers a clinician wrote, and the dose and volume figures are the app's own
// arithmetic for those numbers — read from the same result after typing the plain-ASCII form of the entry, so
// the comparison is "the comma entry records what 7.5 records", never a figure copied from this fix.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'http://stroke.test/';
const UNREADABLE = 'Not recorded: enter a number.';
const ARABIC_90 = '\u0669\u0660';
let browser, files, context, page;

beforeAll(async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.numeric-entry-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.numeric-entry-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch({ args: (process.env.RENDER_ARGS || '').split(' ').filter(Boolean) });
}, 180000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

async function open(hash, locale = 'en-US') {
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale, viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '' || relative === 'index.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    // The worksheet directory and the evidence surface read their versioned offline resource over the network.
    const disk = path.join(root, relative);
    if (relative.startsWith('data/') && fs.existsSync(disk)) return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(disk) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  page.on('dialog', dialog => dialog.accept());
}

const field = (id, label) => page.locator(`#calc-${id}`).getByLabel(label, { exact: true });
const result = id => page.locator(`#calc-${id} .calc-result`).innerText();
// Typed, not filled: filling writes the control's value directly and so cannot reproduce a dropped character.
async function type(locator, text) {
  await locator.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.type(text);
  await page.keyboard.press('Tab');
  // The result returns a moment after the field is left.
  await page.waitForFunction(() => !document.body.textContent.includes('Waiting for the full number'));
}
const messageUnder = async locator => {
  const message = locator.locator('xpath=ancestor::label[1]').locator('.field-error');
  return await message.count() ? message.innerText() : null;
};
// The dose worksheet with its drug chosen, and its weight field.
async function openDose(lytic = 'tnk') {
  await open('#/tools/tnk');
  await field('tnk', 'Drug and dosing').selectOption(lytic);
  return field('tnk', 'Weight (kg)');
}

describe('a decimal comma is read as a decimal point, in every field the app calculates from', { timeout: 180000 }, () => {
  it('records 7,5 kg as 7.5 kg, and doses from 7.5 kg', async () => {
    const weight = await openDose();
    await type(weight, '7.5');
    const plain = await result('tnk');
    await type(weight, '7,5');
    expect(await weight.inputValue()).toBe('7.5');
    expect(await result('tnk')).toBe(plain);
    expect(plain).toContain('1.88 mg');
    expect(await messageUnder(weight)).toBeNull();
    expect(await weight.getAttribute('aria-invalid')).toBeNull();
  });

  it.each([['80,5', '80.5'], ['25,5', '25.5'], [ARABIC_90, '90']])('records %s in the weight field as %s', async (typed, expected) => {
    const weight = await openDose('alteplase');
    await type(weight, expected);
    const plain = await result('tnk');
    await type(weight, typed);
    expect(await weight.inputValue()).toBe(expected);
    expect(await result('tnk')).toBe(plain);
    expect(await messageUnder(weight)).toBeNull();
  });

  it.each([['crcl', 'Serum creatinine (mg/dL)', '1,2', '1.2'], ['defuse3', 'Ischemic core (mL)', '6,5', '6.5'], ['defuse3', 'Total hypoperfused volume, Tmax >6 s (mL, including core)', '9,5', '9.5']])('%s %s: records %s, where the range cannot catch a tenfold slip', async (id, label, typed, expected) => {
    await open(`#/tools/${id}`);
    await type(field(id, label), typed);
    expect(await field(id, label).inputValue()).toBe(expected);
    expect(await messageUnder(field(id, label))).toBeNull();
  });

  const openVolume = async () => {
    await open('#/tools/ich-volume');
    for (const [label, value] of [['B: perpendicular diameter (cm)', '2'], ['Slice thickness (mm)', '5'], ['Number of slices with hematoma', '4']]) await type(field('ich-volume', label), value);
    return field('ich-volume', 'A: largest diameter (cm)');
  };
  const cautions = () => page.locator('#calc-ich-volume .calc-outcome').innerText();
  it('records 1,5 cm as 1.5 cm in ABC/2, and leaves the volume where 1.5 cm puts it', async () => {
    const a = await openVolume();
    await type(a, '1.5');
    const plain = await cautions();
    await type(a, '1,5');
    expect(await a.inputValue()).toBe('1.5');
    expect(await cautions()).toBe(plain);
    expect(plain).toContain('3 mL');
    expect(plain).not.toContain('Check units');
  });

  it('names a dimension of exactly 15 cm, the one value the "above 15 cm" check missed', async () => {
    await type(await openVolume(), '15');
    expect(await cautions()).toContain('15 cm or more');
  });
});

describe('an entry the app cannot read as written is refused, never reshaped', { timeout: 180000 }, () => {
  it('refuses a second decimal point instead of swallowing it into 1.23, then takes a number', async () => {
    const weight = await openDose();
    await type(weight, '1.2.3');
    expect(await weight.inputValue()).toBe('');
    expect(await messageUnder(weight)).toBe(UNREADABLE);
    expect(await weight.getAttribute('aria-invalid')).toBe('true');
    expect(await result('tnk')).toContain('1 item unanswered');
    await type(weight, '80');
    expect(await weight.inputValue()).toBe('80');
    expect(await messageUnder(weight)).toBeNull();
  });

  it('refuses a comma entry that reads two ways, and says which two', async () => {
    await open('#/tools/dawn');
    const hours = field('dawn', 'Hours from last known well');
    await type(hours, '1,500');
    expect(await hours.inputValue()).toBe('');
    expect(await messageUnder(hours)).toBe('Not recorded: "1,500" reads as 1500 or as 1.5. Enter it with a decimal point, or with no thousands separator.');
    expect(await hours.getAttribute('aria-invalid')).toBe('true');
  });

  it('still names an entry no control could read at all', async () => {
    const weight = await openDose();
    await type(weight, '2e');
    expect(await weight.evaluate(node => node.validity.badInput)).toBe(true);
    expect(await messageUnder(weight)).toBe(UNREADABLE);
  });
});

describe('an edit inside an entry is read from the control, not from the keystrokes alone', { timeout: 180000 }, () => {
  it('reads a comma typed over a selected entry as the replacement a clinician meant', async () => {
    const weight = await openDose();
    await type(weight, '80');
    await weight.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('7,5');
    await page.keyboard.press('Tab');
    expect(await weight.inputValue()).toBe('7.5');
  });

  it('reads a digit typed after a backspaced decimal point from the control', async () => {
    // Backspacing "80.5" leaves "80." on screen, which the control reports as "80": the next digit typed is
    // then "80" plus "3" by the keystrokes and "80.3" by the control, with the same digits either way.
    const weight = await openDose();
    await type(weight, '80,5');
    expect(await weight.inputValue()).toBe('80.5');
    await weight.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('3');
    await page.keyboard.press('Tab');
    expect(await weight.inputValue()).toBe('80.3');
  });

  it('keeps the native step controls working', async () => {
    await open('#/tools/abcd2');
    const age = field('abcd2', 'Age (years)');
    await type(age, '70');
    await age.click();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Tab');
    expect(await age.inputValue()).toBe('71');
  });
});

describe('digits from another numeral system record the number instead of nothing', { timeout: 180000 }, () => {
  it.each([['tnk', 'Weight (kg)', ARABIC_90, '90'], ['abcd2', 'Age (years)', ARABIC_90, '90'], ['abcd2', 'First BP after TIA: systolic (mmHg)', '\u0661\u0662\u0660', '120'], ['tnk', 'Weight (kg)', '\u096f\u0966', '90']])('%s %s records %s as %s', async (id, label, typed, expected) => {
    await open(`#/tools/${id}`, 'ar-EG');
    await type(field(id, label), typed);
    expect(await field(id, label).inputValue()).toBe(expected);
    expect(await messageUnder(field(id, label))).toBeNull();
  });
});

describe('one weight, in one unit, for every worksheet', { timeout: 180000 }, () => {
  const unit = (id, name) => page.locator(`#calc-${id} .unit-toggle`).getByRole('radio', { name, exact: true });
  it('shows the weight entered in pounds in another worksheet, in pounds, and doses from the kilograms', async () => {
    await openDose();
    await unit('tnk', 'lb').check();
    await type(field('tnk', 'Weight (lb)'), '176');
    // 176 lb is 79.8 kg: the guideline dose, not the 25 mg cap a 176 kg patient reached.
    expect(await result('tnk')).toContain('19.96 mg');
    await page.evaluate(() => { location.hash = '#/tools/stop-bang'; });
    expect(await field('stop-bang', 'Weight (lb)').inputValue()).toBe('176');
    expect(await field('stop-bang', 'Weight (kg)').count()).toBe(0);
  });

  it('keeps 80 kg at 80 kg through the pound figure the app itself displays', async () => {
    await type(await openDose(), '80');
    await unit('tnk', 'lb').check();
    const pounds = await field('tnk', 'Weight (lb)').inputValue();
    expect(pounds).toBe('176.37');
    // Re-entering the figure the app is showing must not invent a six-decimal tail on the kilograms.
    await type(field('tnk', 'Weight (lb)'), pounds);
    await unit('tnk', 'kg').check();
    expect(await field('tnk', 'Weight (kg)').inputValue()).toBe('80');
    expect(await result('tnk')).toContain('for 80 kg');
  });
});

describe('the Trials screener reads its numbers the same way', { timeout: 180000 }, () => {
  const onsetNote = () => page.locator('#trial-onset-note').innerText();
  const openScreener = async (classification = 'Ischemic stroke') => {
    await open('#/trials/screener');
    await page.getByRole('button', { name: classification, exact: true }).click();
    await page.locator('#trial-exact-onset').waitFor();
  };

  it('records 2,5 hours from last known well as 2.5 hours, not 25', async () => {
    await openScreener();
    const onset = page.locator('#trial-exact-onset');
    await type(onset, '2,5');
    expect(await onset.inputValue()).toBe('2.5');
    expect(await onsetNote()).toBe('Exact interval entered.');
  });

  it('refuses an interval it cannot read, and does not then confirm it as exact', async () => {
    await openScreener();
    const onset = page.locator('#trial-exact-onset');
    await type(onset, '1.2.3');
    expect(await onset.inputValue()).toBe('');
    expect(await page.locator('#trial-onset-entry').innerText()).toBe(UNREADABLE);
    expect(await onsetNote()).toBe('Onset not recorded; timing remains unknown.');
  });

  it('names an unreadable key fact instead of dropping it in silence', async () => {
    await openScreener();
    const age = page.getByLabel('Age (y)', { exact: true });
    await type(age, '2e');
    expect(await age.evaluate(node => node.validity.badInput)).toBe(true);
    expect(await age.getAttribute('aria-invalid')).toBe('true');
    expect(await page.locator('#trial-age-invalid').innerText()).toBe(UNREADABLE);
  });

  it('reads a decimal comma in the key facts', async () => {
    await openScreener('Hemorrhage (ICH)');
    const volume = page.getByLabel('Volume (mL)', { exact: true });
    await type(volume, '6,5');
    expect(await volume.inputValue()).toBe('6.5');
    expect(await page.locator('#trial-ichVolume-invalid').count()).toBe(0);
  });
});
