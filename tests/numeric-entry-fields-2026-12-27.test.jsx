// Number entry in Chromium, 2026-12-27 (NUM-01 … NUM-10), synthetic data only.
//
// The app shell is built from source and served from a synthetic origin, so every entry is typed into the
// real control with the real keyboard. Chromium is the only place a type="number" control drops a decimal
// comma, a second decimal point or a digit from another numeral system, which is the whole subject here:
// before this, "7,5" in the weight field recorded 75 kg and dosed from it with no message at all.
//
// Expected values are the numbers a clinician wrote, and the dose, renal and volume figures are the app's own
// arithmetic for those numbers — read from the same panel after typing the plain-ASCII form of the entry, so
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

const encounterField = label => page.locator('#tabpanel-encounter').getByLabel(label, { exact: true }).first();
// Typed, not filled: filling writes the control's value directly and so cannot reproduce a dropped character.
async function type(locator, text) {
  await locator.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.type(text);
  await page.keyboard.press('Tab');
}
const messageUnder = async locator => {
  const field = locator.locator('xpath=ancestor::label[1]');
  return await field.locator('.field-error').count() ? field.locator('.field-error').innerText() : null;
};

async function openIschemic() {
  await open('#/encounter');
  await page.locator('#input-age').waitFor();
  await encounterField('Working diagnosis').selectOption('ischemic');
}

describe('a decimal comma is read as a decimal point, in every field the app doses from', { timeout: 180000 }, () => {
  it('records 7,5 kg as 7.5 kg, and doses from 7.5 kg', async () => {
    await openIschemic();
    await encounterField('Selected IV thrombolytic').selectOption('TNK');
    const weight = page.locator('#input-weight');
    await type(weight, '7.5');
    const plain = await page.locator('#calc-alteplase .workspace-result').innerText();
    await type(weight, '7,5');
    expect(await weight.inputValue()).toBe('7.5');
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toBe(plain);
    expect(plain).toContain('TNK 1.88 mg');
    expect(await messageUnder(weight)).toBeNull();
    expect(await weight.getAttribute('aria-invalid')).toBe('false');
    // The case bar states the weight the dose was calculated from.
    expect(await page.locator('#tabpanel-encounter').innerText()).not.toContain('Wt 75 kg');
  });

  it.each([['80,5', '80.5'], ['25,5', '25.5'], [ARABIC_90, '90']])('records %s in the weight field as %s', async (typed, expected) => {
    await openIschemic();
    await encounterField('Selected IV thrombolytic').selectOption('Alteplase');
    const weight = page.locator('#input-weight');
    await type(weight, expected);
    const plain = await page.locator('#calc-alteplase .workspace-result').innerText();
    await type(weight, typed);
    expect(await weight.inputValue()).toBe(expected);
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toBe(plain);
    expect(await messageUnder(weight)).toBeNull();
  });

  it('records a comma entry on the laboratory and renal fields, where the range cannot catch a tenfold slip', async () => {
    await openIschemic();
    for (const [id, typed, expected] of [['#input-glucose', '80,5', '80.5'], ['#input-inr', '1,2', '1.2'], ['#input-ptt', '25,5', '25.5'], ['#input-creatinine', '1,2', '1.2']]) {
      const field = page.locator(id);
      if (!await field.isVisible()) await page.locator(`details:has(${id})`).evaluate(node => { node.open = true; });
      await type(field, typed);
      expect(await field.inputValue(), id).toBe(expected);
      expect(await messageUnder(field), id).toBeNull();
    }
    // INR 1.2 raises no coagulation hold; INR 12 held IVT and named itself ">1.7".
    const encounter = await page.locator('#tabpanel-encounter').innerText();
    expect(encounter).not.toContain('INR 12');
    expect(encounter).not.toContain('>1.7');
  });

  it('records a comma entry on the imaging measurements, where it changes eligibility', async () => {
    await openIschemic();
    await page.locator('#perfusion-details').evaluate(node => { node.open = true; });
    const core = page.locator('#input-coreVolume');
    await type(core, '6,5');
    expect(await core.inputValue()).toBe('6.5');
    const penumbra = page.locator('#input-penumbraVolume');
    await type(penumbra, '9,5');
    expect(await penumbra.inputValue()).toBe('9.5');
  });

  it('records 1,5 cm as 1.5 cm in ABC/2, and leaves the volume where 1.5 cm puts it', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await encounterField('Working diagnosis').selectOption('ich');
    const volume = page.locator('#calc-ich-volume');
    await type(volume.getByLabel('B: perpendicular diameter (cm)'), '2');
    await type(volume.getByLabel('Slice thickness (mm)'), '5');
    await type(volume.getByLabel('Number of hematoma slices'), '4');
    const a = volume.getByLabel('A: largest diameter (cm)');
    await type(a, '1.5');
    const plain = await volume.locator('.workspace-result').innerText();
    await type(a, '1,5');
    expect(await a.inputValue()).toBe('1.5');
    expect(await volume.locator('.workspace-result').innerText()).toBe(plain);
    expect(plain).toContain('3 mL');
    expect(plain).not.toContain('Check units');
  });

  it('names a dimension of exactly 15 cm, the one value the "above 15 cm" check missed', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await encounterField('Working diagnosis').selectOption('ich');
    const volume = page.locator('#calc-ich-volume');
    await type(volume.getByLabel('B: perpendicular diameter (cm)'), '2');
    await type(volume.getByLabel('Slice thickness (mm)'), '5');
    await type(volume.getByLabel('Number of hematoma slices'), '4');
    await type(volume.getByLabel('A: largest diameter (cm)'), '15');
    expect(await volume.locator('.workspace-result').innerText()).toContain('15 cm or more');
  });
});

describe('an entry the app cannot read as written is refused, never reshaped', { timeout: 180000 }, () => {
  it('refuses a second decimal point instead of swallowing it into 1.23', async () => {
    await openIschemic();
    await encounterField('Selected IV thrombolytic').selectOption('TNK');
    const weight = page.locator('#input-weight');
    await type(weight, '1.2.3');
    expect(await weight.inputValue()).toBe('');
    expect(await messageUnder(weight)).toBe(UNREADABLE);
    expect(await weight.getAttribute('aria-invalid')).toBe('true');
    // TNK is selected, so the panel asks for the weight alone (tests/live-announcements-2026-12-27.test.jsx).
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toContain('Enter the weight.');
  });

  it('refuses a comma entry that reads two ways, and says which two', async () => {
    await openIschemic();
    const glucose = page.locator('#input-glucose');
    await type(glucose, '1,500');
    expect(await glucose.inputValue()).toBe('');
    expect(await messageUnder(glucose)).toBe('Not recorded: "1,500" reads as 1500 or as 1.5. Enter it with a decimal point, or with no thousands separator.');
    expect(await glucose.getAttribute('aria-invalid')).toBe('true');
  });

  it('still names an entry no control could read at all', async () => {
    await openIschemic();
    const weight = page.locator('#input-weight');
    await type(weight, '2e');
    expect(await weight.evaluate(node => node.validity.badInput)).toBe(true);
    expect(await messageUnder(weight)).toBe(UNREADABLE);
  });

  it('clears the message and records the number as soon as one is entered', async () => {
    await openIschemic();
    const weight = page.locator('#input-weight');
    await type(weight, '1.2.3');
    expect(await messageUnder(weight)).toBe(UNREADABLE);
    await type(weight, '80');
    expect(await weight.inputValue()).toBe('80');
    expect(await messageUnder(weight)).toBeNull();
  });
});

describe('an edit inside an entry is read from the control, not from the keystrokes alone', { timeout: 180000 }, () => {
  it('reads a comma typed over a selected entry as the replacement a clinician meant', async () => {
    await openIschemic();
    const weight = page.locator('#input-weight');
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
    await openIschemic();
    const weight = page.locator('#input-weight');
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
    await openIschemic();
    const age = page.locator('#input-age');
    await type(age, '70');
    await age.click();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Tab');
    expect(await age.inputValue()).toBe('71');
  });
});

describe('digits from another numeral system record the number instead of nothing', { timeout: 180000 }, () => {
  it.each([['#input-weight', ARABIC_90, '90'], ['#input-age', ARABIC_90, '90'], ['#input-glucose', '\u0661\u0662\u0660', '120'], ['#input-weight', '\u096f\u0966', '90']])('%s records %s as %s', async (id, typed, expected) => {
    await open('#/encounter', 'ar-EG');
    await page.locator('#input-age').waitFor();
    await encounterField('Working diagnosis').selectOption('ischemic');
    const field = page.locator(id);
    await type(field, typed);
    expect(await field.inputValue()).toBe(expected);
    expect(await messageUnder(field)).toBeNull();
  });
});

describe('the worksheets read their numbers the same way', { timeout: 180000 }, () => {
  const worksheetField = label => page.locator('#calc-stop-bang').getByLabel(label, { exact: true });

  it('reads a decimal comma and refuses a malformed entry, in the Encounter\'s own words', async () => {
    await open('#/tools/stop-bang');
    await page.locator('#calc-stop-bang').waitFor();
    const neck = worksheetField('Measured neck circumference (cm)');
    await type(neck, '40,5');
    expect(await neck.inputValue()).toBe('40.5');
    await type(neck, '1.2.3');
    expect(await neck.inputValue()).toBe('');
    expect(await page.locator('#calc-stop-bang .field-error').first().innerText()).toBe(UNREADABLE);
  });

  it('asks for the weight in the unit the Encounter selected, and converts it', async () => {
    await open('#/encounter');
    await page.locator('#input-age').waitFor();
    await encounterField('Working diagnosis').selectOption('ischemic');
    await encounterField('Selected IV thrombolytic').selectOption('TNK');
    await page.locator('#tabpanel-encounter input[name="weight-unit"][value="lb"]').check();
    await page.evaluate(() => { location.hash = '#/tools/stop-bang'; });
    await page.locator('#calc-stop-bang').waitFor();
    // The worksheet asks for the weight itself only when the Encounter has none, and it must ask in pounds.
    expect(await page.locator('#calc-stop-bang').getByLabel('Weight (lb)', { exact: true }).count()).toBe(1);
    expect(await page.locator('#calc-stop-bang').getByLabel('Weight (kg)', { exact: true }).count()).toBe(0);
    await type(worksheetField('Weight (lb)'), '176');
    await page.evaluate(() => { location.hash = '#/encounter'; });
    await page.locator('#input-weight').waitFor();
    expect(await page.locator('#input-weight').inputValue()).toBe('176');
    // 176 lb is 79.8 kg: the guideline dose, not the 25 mg cap a 176 kg patient reached.
    expect(await page.locator('#calc-alteplase .workspace-result').innerText()).toContain('TNK 19.96 mg');
  });
});

describe('the kilogram and pound paths round-trip', { timeout: 180000 }, () => {
  it('keeps 80 kg at 80 kg through the pound figure the app itself displays', async () => {
    await openIschemic();
    const weight = page.locator('#input-weight');
    await type(weight, '80');
    await page.locator('#tabpanel-encounter input[name="weight-unit"][value="lb"]').check();
    const pounds = await weight.inputValue();
    expect(pounds).toBe('176.37');
    await type(weight, pounds);
    // Re-entering the figure the app is showing must not invent a six-decimal tail on the kilograms every
    // other surface reads: the worksheets print state.note.weight verbatim.
    await page.locator('#tabpanel-encounter input[name="weight-unit"][value="kg"]').check();
    expect(await weight.inputValue()).toBe('80');
    // The worksheets print the stored kilograms verbatim; a tail there is a figure the clinician never wrote.
    await page.evaluate(() => { location.hash = '#/tools/stop-bang'; });
    await page.locator('#calc-stop-bang').waitFor();
    expect(await page.locator('#calc-stop-bang .calc-shared').first().innerText()).toContain('Weight 80 kg');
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
