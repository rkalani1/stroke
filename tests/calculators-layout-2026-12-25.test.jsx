// Calculators layout, 2026-12-25: the first screen, the two-pane index and every worksheet, built from source in
// Chromium like tests/shell-2026-11-14.test.jsx. Expected values come from the stated rules (44 px targets, the
// result in view after the last answer, focus never under a sticky bar (WCAG 2.4.11), an age,
// sex, weight or height entered once for every worksheet), not from the implementation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const reference = read('data/clinical-reference.json');
const { calculators } = JSON.parse(reference).data;

let browser, files, css, context, page;
const ORIGIN = 'http://stroke.test/';
beforeAll(async () => {
  const outdir = path.join(root, '.calculators-layout-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020', jsxFactory: 'createElement',
    inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  // The committed tailwind.css is regenerated at integration; the current shell sources come last, as in src/styles.css.
  css = [read('tailwind.css'), read('src/design/tokens.css'), read('src/design/shell.css')].join('\n');
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const poll = check => expect.poll(check, { timeout: 10000, interval: 50 });
const PHONE = { width: 390, height: 844 }, WIDE = { width: 1440, height: 900 };
async function open(hash, viewport) {
  context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce' });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (relative.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: reference });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}${hash}`);
  await page.locator('.tools-surface h1').waitFor();
}
const go = hash => page.evaluate(value => { location.hash = value; }, hash);
const card = id => page.locator(`#calc-${id}`);
const result = id => card(id).locator('.calc-result');
const radio = (id, label, text) => card(id).getByRole('radiogroup', { name: label, exact: true }).getByRole('radio', { name: text, exact: true });
const answer = (id, label, text) => radio(id, label, text).check();
const focusName = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent);
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

describe('Calculators first screen', { timeout: 60000 }, () => {
  it.each([[1440, 900], [820, 1180], [390, 844], [320, 640]])('at %i px: the count shares the title row and the search field fills a phone', async (width, height) => {
    await open('#/tools', { width, height });
    const view = await page.evaluate(() => {
      const box = selector => { const { top, bottom, width: w } = document.querySelector(selector).getBoundingClientRect(); return { top, bottom, width: w }; };
      return { title: box('.tools-surface h1'), count: box('.tools-surface [role="status"]'), input: box('.tools-surface input[type="search"]') };
    });
    const phone = width < 640;
    if (phone) expect(view.count.top).toBeGreaterThanOrEqual(view.title.bottom); else expect(view.count.bottom).toBeLessThanOrEqual(view.title.bottom);
    expect(view.count.bottom - view.title.bottom).toBeLessThan(32);
    if (phone) expect(view.input.width).toBeGreaterThanOrEqual(width - 25);
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
  it('shows a short linked worksheet whole, down to its source line, and lists the others again on request', async () => {
    await open('#/tools/hunt-hess', PHONE);
    await result('hunt-hess').waitFor();
    expect(await radio('hunt-hess', 'Subarachnoid hemorrhage confirmed', 'Yes').evaluate(node => node === document.activeElement)).toBe(true);
    const shown = await card('hunt-hess').evaluate(node => { const { top, bottom } = node.getBoundingClientRect(); return { top: top - document.querySelector('.workspace-header').getBoundingClientRect().bottom, bottom: bottom - document.querySelector('.workspace-secondary').getBoundingClientRect().top }; });
    expect(shown.top).toBeGreaterThanOrEqual(0);
    expect(shown.bottom).toBeLessThanOrEqual(0);
    expect(await card('abcd2').isVisible()).toBe(false);
    await page.getByRole('link', { name: 'All calculators', exact: true }).click();
    await card('abcd2').waitFor();
  });
  it('passes focus on from the two controls that disappear when pressed (WCAG 2.4.3)', async () => {
    await open('#/tools/rope', WIDE);
    const all = page.getByRole('link', { name: 'All calculators', exact: true });
    await all.focus();
    await page.keyboard.press('Enter');
    await all.waitFor({ state: 'detached' });
    expect(await focusName()).toBe('Calculators');
    await page.getByLabel('Find a calculator').fill('pfo');
    await page.getByRole('button', { name: 'Clear search', exact: true }).press('Enter');
    expect(await page.getByLabel('Find a calculator').evaluate(node => node === document.activeElement && node.value)).toBe('');
  });
});

describe('Calculators two-pane index', { timeout: 60000 }, () => {
  it('lists worksheets at a 44 px pitch and marks the current one by more than colour', async () => {
    await open('#/tools', WIDE);
    await page.locator('.calc-index').waitFor();
    const lists = await page.locator('.calc-index ul').evaluateAll(nodes => nodes.map(node => [...node.querySelectorAll('button')].map(button => button.getBoundingClientRect().top)));
    for (const tops of lists) for (let index = 1; index < tops.length; index += 1) expect(tops[index] - tops[index - 1]).toBeCloseTo(44, 0);
    const marks = await page.locator('.calc-index button').evaluateAll(nodes => nodes.map(node => ({ current: node.getAttribute('aria-current'), bar: getComputedStyle(node).boxShadow, weight: Number(getComputedStyle(node).fontWeight) })));
    const [current] = marks.filter(mark => mark.current), other = marks.find(mark => !mark.current);
    expect(current.bar).toContain('3px 0px 0px 0px inset');
    expect(other.bar).toBe('none');
    expect(current.weight).toBeGreaterThan(other.weight);
    // Scrolled two entries into a category, its label is still at the top of the list.
    const label = await page.locator('.calc-index').evaluate(index => { index.scrollTop = 88; return [index.scrollTop, index.querySelector('h3').getBoundingClientRect().top - index.getBoundingClientRect().top]; });
    expect(label).toEqual([88, 0]);
  });
  it('keeps the focus ring of an entry and of the title inside their boxes, where the scrolling list cannot cut it', async () => {
    await open('#/tools', WIDE);
    const ring = () => page.evaluate(() => { const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(document.activeElement); return [outlineStyle, parseFloat(outlineWidth) + parseFloat(outlineOffset)]; });
    await page.locator('.calc-index button').first().focus();
    await page.keyboard.press('Tab');
    expect(await focusName()).toBe('GCS');
    expect(await ring()).toEqual(['solid', 0]);
    await page.keyboard.press('Enter');
    await card('gcs').waitFor();
    expect(await card('gcs').locator(':scope > summary').evaluate(node => node === document.activeElement)).toBe(true);
    expect(await ring()).toEqual(['solid', 0]);
  });
  it('opens a picked worksheet after a deep link, from its title, and passes focus to it (WCAG 2.4.3)', async () => {
    await open('#/tools/abcd2', WIDE);
    await card('abcd2').waitFor();
    const pick = name => page.locator('.calc-index').getByRole('button', { name, exact: true });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await pick('WFNS grade').click();
    await card('wfns').waitFor();
    expect(await page.locator('.calc-split .calc-card').count()).toBe(1);
    expect(await page.locator('.calc-index [aria-current="true"]').textContent()).toBe('WFNS grade');
    const title = card('wfns').locator(':scope > summary');
    expect(await title.evaluate(node => node === document.activeElement)).toBe(true);
    expect(await title.evaluate(node => node.getBoundingClientRect().top >= document.querySelector('.workspace-header').getBoundingClientRect().bottom)).toBe(true);
    // Backwards from the title is the worksheet's own entry, not the last of the list.
    await page.keyboard.press('Shift+Tab');
    expect(await focusName()).toBe('WFNS grade');
    // A new link wins over an earlier pick.
    await go('#/tools/pascal');
    await card('pascal').waitFor();
    expect(await page.locator('.calc-index [aria-current="true"]').textContent()).toBe('PASCAL');
  });
});

describe('Calculators worksheets', { timeout: 120000 }, () => {
  it('are titled as headings, one level lower in the list than in the pane', async () => {
    await open('#/tools/rope', WIDE);
    await page.getByRole('heading', { name: 'RoPE', exact: true, level: 3 }).waitFor();
    await page.setViewportSize(PHONE);
    await page.getByRole('heading', { name: 'RoPE', exact: true, level: 4 }).waitFor();
  });
  it('lead with the score, name it, and keep a long result whole and in the flow', async () => {
    await open('#/tools/hunt-hess', PHONE);
    const sheet = card('hunt-hess'), part = (id, name) => card(id).locator(`.calc-result-${name}`).evaluate(node => { const { left, top, height } = node.getBoundingClientRect(); return { left, top, size: parseFloat(getComputedStyle(node).fontSize), height }; });
    await answer('hunt-hess', 'Subarachnoid hemorrhage confirmed', 'Yes');
    await sheet.getByLabel('Clinician-assigned Hunt–Hess grade').selectOption('3');
    const [figure, name, detail] = [await part('hunt-hess', 'figure'), await part('hunt-hess', 'name'), await part('hunt-hess', 'detail')];
    expect(name.left).toBeGreaterThan(figure.left);
    expect(name.height).toBeGreaterThan(0);
    expect(detail.top).toBeGreaterThan(name.top);
    expect(figure.size).toBeGreaterThan(2 * detail.size);
    // Heidelberg class 2 with every criterion explains itself in more than 200 characters.
    await go('#/tools/heidelberg-bleeding');
    const long = card('heidelberg-bleeding');
    await long.getByLabel('Hemorrhage on imaging').selectOption('2');
    for (const yes of await long.getByRole('radio', { name: 'Yes', exact: true }).all()) await yes.check();
    await answer('heidelberg-bleeding', 'Another cause explains the deterioration', 'No');
    const box = await result('heidelberg-bleeding').evaluate(node => ({ length: node.textContent.length, position: getComputedStyle(node).position, cut: node.scrollHeight - node.clientHeight }));
    expect(box.length).toBeGreaterThan(200);
    expect(box).toMatchObject({ position: 'static', cut: 0 });
    // Class first, then its meaning, then the name.
    expect((await part('heidelberg-bleeding', 'name')).top).toBeGreaterThan((await part('heidelberg-bleeding', 'detail')).top);
  });
  it.each([[390, 32], [320, 24]])('at %i px with a %i px text size, no question runs under its control (WCAG 1.4.4)', async (width, size) => {
    await open('#/tools/chadsvasc', { width, height: 844 });
    await result('chadsvasc').waitFor();
    await page.evaluate(value => { document.documentElement.style.fontSize = `${value}px`; }, size);
    const clash = await card('chadsvasc').locator('.calc-item').evaluateAll(rows => rows.filter(row => {
      const text = document.createRange(), control = row.lastElementChild.getBoundingClientRect();
      text.selectNodeContents(row.querySelector('span'));
      return [...text.getClientRects()].some(line => line.right > control.left + 1 && line.bottom > control.top + 1 && line.top < control.bottom - 1);
    }).map(row => row.textContent));
    expect(clash).toEqual([]);
  });
  it('on a phone, keeps the result or what is missing in view after the last answer of all 35, with short number fields', async () => {
    await open('#/tools', PHONE);
    expect(calculators).toHaveLength(35);
    for (const { id } of calculators) {
      await go(`#/tools/${id}`);
      await result(id).waitFor();
      const controls = card(id).locator(':is(.calc-grid, .nihss-grid) :is(select, .calc-item input[type="number"], [role="radiogroup"])');
      // Counted afresh each time: an answer can bring up a question of its own (NIHSS for a stroke).
      for (let index = 0; index < await controls.count(); index += 1) {
        const control = controls.nth(index), [tag, label] = await control.evaluate(node => [node.tagName, node.getAttribute('aria-label')]);
        if (index === await controls.count() - 1) await control.scrollIntoViewIfNeeded();
        if (tag === 'SELECT') await control.selectOption({ index: 1 }); else if (tag === 'INPUT') await control.fill(label === 'Age (years)' ? '71' : '12'); else await control.getByRole('radio').first().check({ force: true });
      }
      const seen = await card(id).evaluate(node => {
        const box = target => target.getBoundingClientRect();
        return { result: box(node.querySelector('.calc-result')), long: node.querySelector('.calc-result').hasAttribute('data-long'), above: box(document.querySelector('.workspace-header')).bottom, nav: box(document.querySelector('.workspace-secondary')).top, text: node.querySelector('.calc-result').textContent,
          numbers: [...node.querySelectorAll('.calc-grid input[type="number"]')].map(input => [box(input).width, box(input.closest('.calc-item')).width]) };
      });
      expect(seen.text, id).toMatch(/: .+/);
      expect(seen.result.top, id).toBeGreaterThanOrEqual(seen.above);
      // A result too long for a band stays in the flow under the last question, and opens in view.
      expect(seen.long ? seen.result.top + 48 : seen.result.bottom, id).toBeLessThanOrEqual(seen.nav + 1);
      // Short: wide enough for the figure, and never more than half of its row.
      for (const [width, row] of seen.numbers) { expect(width, id).toBeGreaterThanOrEqual(100); expect(width, id).toBeLessThanOrEqual(row / 2); }
      expect(await overflow(), id).toBeLessThanOrEqual(0);
    }
  });
  it('on a wide screen, sets every control of a worksheet on one edge beside the result', async () => {
    await open('#/tools/nascet', WIDE);
    await result('nascet').waitFor();
    const edges = await card('nascet').evaluate(node => ({ controls: [...node.querySelectorAll('.calc-item > :last-child')].map(control => { const { left, right } = control.getBoundingClientRect(); return [Math.round(left), Math.round(right)].join('-'); }), result: node.querySelector('.calc-outcome').getBoundingClientRect().left }));
    expect(new Set(edges.controls).size).toBe(1);
    expect(edges.result).toBeGreaterThan(Number(edges.controls[0].split('-')[1]));
  });
  it.each([[1440, 900], [844, 390], [720, 450]])('at %i × %i px, the result beside the questions stops just below the bars that stay on screen', async (width, height) => {
    await open('#/tools/has-bled', { width, height });
    await result('has-bled').waitFor();
    // On a short screen the header scrolls away, and the result must not leave a gap for it.
    const gap = await card('has-bled').locator('.calc-outcome').evaluate(node => parseFloat(getComputedStyle(node).top) - (bar => getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0)(document.querySelector('.workspace-header')));
    expect(gap).toBeGreaterThanOrEqual(8);
    expect(gap).toBeLessThanOrEqual(16);
  });
  it('never leaves keyboard focus under the result band, the docked nav or the header (WCAG 2.4.11)', async () => {
    await open('#/tools/canadian-tia', { width: 360, height: 700 });
    await result('canadian-tia').waitFor();
    await card('canadian-tia').getByRole('radio').first().focus();
    const covered = [];
    for (let index = 0; index < calculators.find(item => item.id === 'canadian-tia').fields.length; index += 1) {
      covered.push(...await page.evaluate(() => {
        const box = target => target.getBoundingClientRect(), focus = box(document.activeElement);
        return ['.workspace-header', '#calc-canadian-tia .calc-result', '.workspace-secondary'].filter(selector => { const bar = box(document.querySelector(selector)); return focus.top < bar.bottom - 1 && focus.bottom > bar.top + 1; }).map(selector => `${document.activeElement.closest('.calc-item')?.textContent} under ${selector}`);
      }));
      await page.keyboard.press('Tab');
    }
    expect(covered).toEqual([]);
  });
  it('leaves the band in the flow while the update notice takes its place', async () => {
    await open('#/tools/rope', PHONE);
    await result('rope').waitFor();
    const position = () => result('rope').evaluate(node => getComputedStyle(node).position);
    expect(await position()).toBe('sticky');
    await page.evaluate(() => { document.documentElement.dataset.updateNotice = ''; });
    expect(await position()).toBe('static');
  });
  it('answers Yes or No in one tap, and goes back to unanswered by a second tap or Delete', async () => {
    await open('#/tools/wfns', PHONE);
    const label = 'Subarachnoid hemorrhage confirmed', yes = radio('wfns', label, 'Yes'), no = radio('wfns', label, 'No'), chosen = async () => [await yes.isChecked(), await no.isChecked()];
    await yes.waitFor();
    // Unanswered shows neither, and the worksheet says so.
    expect(await chosen()).toEqual([false, false]);
    expect(await result('wfns').textContent()).toContain('3 items unanswered');
    const target = await yes.evaluate(node => { const { width, height } = node.getBoundingClientRect(); return [width, height]; });
    for (const size of target) expect(size).toBeGreaterThanOrEqual(44);
    await yes.click();
    expect(await chosen()).toEqual([true, false]);
    expect(await result('wfns').textContent()).toContain('2 items unanswered');
    await no.click();
    expect(await chosen()).toEqual([false, true]);
    await page.waitForTimeout(600);
    await no.click();
    expect(await chosen()).toEqual([false, false]);
    expect(await result('wfns').textContent()).toContain('3 items unanswered');
    // An accidental double tap still answers.
    await page.waitForTimeout(600);
    await yes.dblclick();
    expect(await chosen()).toEqual([true, false]);
    // Keyboard: Y, N and the arrows answer, Space on the chosen answer keeps it, Delete clears it.
    await page.keyboard.press('n');
    expect(await chosen()).toEqual([false, true]);
    await page.keyboard.press('y');
    expect(await chosen()).toEqual([true, false]);
    await page.keyboard.press('ArrowRight');
    expect(await chosen()).toEqual([false, true]);
    await page.keyboard.press('Space');
    expect(await chosen()).toEqual([false, true]);
    await page.keyboard.press('Delete');
    expect(await chosen()).toEqual([false, false]);
    // A link to a worksheet lands on the answer already chosen.
    await page.keyboard.press('ArrowRight');
    const kept = await chosen();
    await go('#/tools/lams');
    await result('lams').waitFor();
    await go('#/tools/wfns');
    await result('wfns').waitFor();
    expect(await page.evaluate(() => document.activeElement.checked)).toBe(true);
    expect(await chosen()).toEqual(kept);
  });
  it('tells Yes, No and unanswered apart by fill and outline, and marks both answers in forced colours', async () => {
    await open('#/tools/wfns', PHONE);
    const [sah, motor] = ['Subarachnoid hemorrhage confirmed', 'Motor deficit present'];
    const look = (label, text) => radio('wfns', label, text).evaluate(node => { const { backgroundColor, boxShadow } = getComputedStyle(node.nextElementSibling); return { fill: backgroundColor, outline: boxShadow.includes('inset') }; });
    await radio('wfns', sah, 'No').waitFor();
    const unanswered = await look(motor, 'No');
    await answer('wfns', sah, 'Yes');
    await answer('wfns', motor, 'No');
    const [yes, no] = [await look(sah, 'Yes'), await look(motor, 'No')];
    expect(new Set([yes.fill, no.fill, unanswered.fill]).size).toBe(3);
    expect([yes.outline, no.outline, unanswered.outline]).toEqual([false, true, false]);
    await page.emulateMedia({ forcedColors: 'active' });
    expect((await look(motor, 'No')).fill).toBe((await look(sah, 'Yes')).fill);
    expect((await look(motor, 'Yes')).fill).not.toBe((await look(sah, 'Yes')).fill);
  });
  it('rings an unanswered pair as a whole, so focus on a linked worksheet never looks like a Yes', async () => {
    await open('#/tools/wfns', PHONE);
    const yes = radio('wfns', 'Subarachnoid hemorrhage confirmed', 'Yes');
    await poll(() => yes.evaluate(node => node === document.activeElement)).toBe(true);
    const rings = () => yes.evaluate(node => [node.closest('[role="radiogroup"]'), node.nextElementSibling].map(part => { const { outlineStyle, outlineWidth } = getComputedStyle(part); return outlineStyle === 'none' ? 0 : parseFloat(outlineWidth); }));
    expect(await rings()).toEqual([2, 0]);
    // The word in focus is underlined, because Space answers with it.
    expect(await yes.evaluate(node => getComputedStyle(node.nextElementSibling).textDecorationLine)).toBe('underline');
    await page.keyboard.press('Space');
    expect(await yes.isChecked()).toBe(true);
    expect(await rings()).toEqual([0, 2]);
  });
  it('asks for the age and sex in place, and shows them in every other worksheet that needs them', async () => {
    await open('#/tools/chadsvasc', PHONE);
    await result('chadsvasc').waitFor();
    const age = id => card(id).getByLabel('Age (years)', { exact: true });
    expect(await focusName()).toBe('Age (years)');
    await page.keyboard.type('71');
    expect(await age('chadsvasc').evaluate(node => document.getElementById(node.getAttribute('aria-describedby')).textContent)).toBe('Scores +1 point');
    await card('chadsvasc').getByLabel('Sex', { exact: true }).selectOption('F');
    for (const no of await card('chadsvasc').getByRole('radio', { name: 'No', exact: true }).all()) await no.check();
    // Applicability No: the worksheet says why; Yes scores age 65–74 (1) and female sex (1).
    expect(await result('chadsvasc').textContent()).toContain('Not scored: Nonvalvular atrial fibrillation confirmed');
    await answer('chadsvasc', 'Nonvalvular atrial fibrillation confirmed', 'Yes');
    await expect.poll(() => result('chadsvasc').textContent()).toBe('CHA₂DS₂-VASc: 2/9');
    // Another tab and back keeps the entries.
    await go('#/trials');
    await page.getByRole('heading', { level: 1, name: 'Trials' }).waitFor();
    await go('#/tools/crcl');
    await result('crcl').waitFor();
    expect(await age('crcl').inputValue()).toBe('71');
    expect(await card('crcl').getByLabel('Sex', { exact: true }).inputValue()).toBe('F');
    await go('#/tools/chadsvasc');
    expect(await result('chadsvasc').textContent()).toBe('CHA₂DS₂-VASc: 2/9');
  });
  it('finishes STOP-BANG in place, and carries its weight to the DOAC check', async () => {
    await open('#/tools/stop-bang', PHONE);
    const sheet = card('stop-bang');
    await result('stop-bang').waitFor();
    // Its own five items and the four shared values, each once.
    expect(await result('stop-bang').textContent()).toBe('STOP-BANG: Pending — 9 items unanswered');
    for (const [label, value] of [['Age (years)', '71'], ['Weight (kg)', '120'], ['Height (cm)', '17'], ['Measured neck circumference (cm)', '43']]) await sheet.getByLabel(label, { exact: true }).fill(value);
    const height = sheet.getByLabel('Height (cm)', { exact: true });
    expect(await height.getAttribute('aria-invalid')).toBe('true');
    expect(await height.evaluate(node => document.getElementById(node.getAttribute('aria-describedby')).textContent)).toBe('Out of range: enter 50–250.');
    await height.fill('170');
    await sheet.getByLabel('Sex', { exact: true }).selectOption('M');
    for (const [label, text] of [['Loud snoring (+1)', 'Yes'], ['Frequent daytime tiredness / sleepiness (+1)', 'No'], ['Observed stopping breathing during sleep (+1)', 'No'], ['High blood pressure or treatment for hypertension (+1)', 'Yes']]) await answer('stop-bang', label, text);
    // Snoring, pressure, BMI 41.5 (over 35), age over 50, neck over 40 cm and male sex: 6 of 8.
    expect(await result('stop-bang').textContent()).toBe('STOP-BANG: 6/8 — BMI 41.5 kg/m²');
    await go('#/tools/doac-label');
    await result('doac-label').waitFor();
    expect(await card('doac-label').getByLabel('Weight (kg)', { exact: true }).inputValue()).toBe('120');
  });
  it('clears a worksheet only after a confirmation, and keeps the shared values', async () => {
    await open('#/tools/abcd2', PHONE);
    const sheet = card('abcd2'), clear = sheet.getByRole('button', { name: 'Clear entries', exact: true }), age = sheet.getByLabel('Age (years)', { exact: true });
    await result('abcd2').waitFor();
    await age.fill('71');
    expect(await clear.isDisabled()).toBe(true);
    await answer('abcd2', 'Clinical TIA diagnosis confirmed', 'Yes');
    await sheet.getByLabel('First BP after TIA: systolic (mmHg)').fill('150');
    await sheet.getByLabel('First BP after TIA: diastolic (mmHg)').fill('80');
    await sheet.getByLabel('TIA clinical features').selectOption('weakness');
    await sheet.getByLabel('TIA symptom duration').selectOption('60plus');
    await answer('abcd2', 'History of diabetes (+1)', 'No');
    // Age ≥60 (1), BP ≥140/90 (1), weakness (2), ≥60 min (2).
    expect(await result('abcd2').textContent()).toBe('ABCD²: 6/7');
    const asked = [];
    page.on('dialog', async dialog => { asked.push(dialog.message()); await (asked.length === 1 ? dialog.dismiss() : dialog.accept()); });
    await clear.click();
    expect(await result('abcd2').textContent()).toBe('ABCD²: 6/7');
    await clear.click();
    expect(asked).toEqual(Array(2).fill('Clear all ABCD² entries? Shared age, sex, weight and height stay.'));
    expect(await result('abcd2').textContent()).toBe('ABCD²: Pending — 6 items unanswered');
    expect(await radio('abcd2', 'Clinical TIA diagnosis confirmed', 'Yes').isChecked()).toBe(false);
    expect(await age.evaluate(node => node === document.activeElement && node.value)).toBe('71');
  });
  it.each([['aspects-regions', 'Caudate', 10], ['pc-aspects-regions', 'Pons (2 points)', 8]])('%s: names the finding once above its regions, and in full for assistive technology', async (id, first, regions) => {
    await open(`#/tools/${id}`, PHONE);
    await result(id).waitFor();
    const controls = card(id).locator('[role="radiogroup"][aria-label^="Early ischemic change: "]');
    expect(await controls.count()).toBe(regions);
    expect(await controls.first().getAttribute('aria-label')).toBe(`Early ischemic change: ${first}`);
    expect(await controls.first().evaluate(node => node.previousElementSibling.textContent)).toBe(first);
    expect(await card(id).getByText('Early ischemic change', { exact: true }).count()).toBe(1);
  });
  const nihssItem = name => card('nihss').getByRole('radiogroup', { name, exact: true });
  const nihssFilled = count => `NIHSS: 0/42 — ${count} items set to 0 together, not scored individually`;
  it('NIHSS: a digit answers the item and moves on, U only where allowed, Delete clears', async () => {
    await open('#/tools/nihss', WIDE);
    await nihssItem('1a. Level of Consciousness').getByRole('radio').first().focus();
    await page.keyboard.press('0');
    expect(await nihssItem('1b. LOC Questions').locator(':focus').count()).toBe(1);
    await page.keyboard.press('u');
    expect(await nihssItem('1b. LOC Questions').locator(':checked').count()).toBe(0);
    await page.keyboard.press('2');
    await nihssItem('1b. LOC Questions').locator(':checked').press('Delete');
    expect(await result('nihss').textContent()).toBe('NIHSS: Pending — 14 items unanswered');
  });
  it('NIHSS: counts the items set to 0 together until each is scored by its digit', async () => {
    await open('#/tools/nihss', WIDE);
    await nihssItem('1a. Level of Consciousness').getByRole('radio').first().check({ force: true });
    page.once('dialog', dialog => dialog.accept());
    await card('nihss').getByRole('button', { name: 'Set the rest to 0', exact: true }).click();
    expect(await result('nihss').textContent()).toBe(nihssFilled(14));
    await nihssItem('1b. LOC Questions').locator(':checked').press('0');
    expect(await result('nihss').textContent()).toBe(nihssFilled(13));
  });
  it('NIHSS: a tap on the 0 already chosen also scores the item', async () => {
    await open('#/tools/nihss', WIDE);
    await nihssItem('1a. Level of Consciousness').getByRole('radio').first().check({ force: true });
    page.once('dialog', dialog => dialog.accept());
    await card('nihss').getByRole('button', { name: 'Set the rest to 0', exact: true }).click();
    await nihssItem('1c. LOC Commands').locator(':checked').click({ force: true });
    expect(await result('nihss').textContent()).toBe(nihssFilled(13));
  });
});
