// Calculators layout, 2026-12-25: the first screen, the two-pane index and every worksheet, built from source in
// Chromium like tests/shell-2026-11-14.test.jsx. Expected values come from the stated rules (44 px targets, the
// result in view after the last answer, focus never under a sticky bar (WCAG 2.4.11), a documented Encounter value
// never overwritten from a worksheet), not from the implementation.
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
  await page.locator('#tabpanel-encounter').waitFor({ state: 'attached' });
}
const go = hash => page.evaluate(value => { location.hash = value; }, hash);
const card = id => page.locator(`#calc-${id}`);
const result = id => card(id).locator('.calc-result');
const radio = (id, label, text) => card(id).getByRole('radiogroup', { name: label, exact: true }).getByRole('radio', { name: text, exact: true });
const answer = (id, label, text) => radio(id, label, text).check();
const focusName = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent);
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function enterInEncounter({ diagnosis, age, sex }) {
  if (diagnosis) await page.locator('#input-diagnosis').selectOption(diagnosis);
  if (age) await page.locator('#input-age').fill(age);
  if (sex) await page.locator('#tabpanel-encounter').getByLabel('Sex', { exact: true }).selectOption(sex);
}

describe('Calculators first screen', { timeout: 60000 }, () => {
  it.each([[1440, 900], [820, 1180], [390, 844], [320, 640]])('at %i px: the count shares the title row, search and the Encounter group waste no space', async (width, height) => {
    await open('#/tools', { width, height });
    await page.locator('.tools-surface .tool-links').waitFor();
    const view = await page.evaluate(() => {
      const box = selector => { const { top, bottom, width: w } = document.querySelector(selector).getBoundingClientRect(); return { top, bottom, width: w }; };
      return { title: box('.tools-surface h1'), count: box('.tools-surface [role="status"]'), input: box('.tools-surface input[type="search"]'), group: box('.tools-surface .tool-links'),
        links: [...document.querySelectorAll('.tools-surface .tool-links a')].map(node => { const { top, height: h } = node.getBoundingClientRect(); return { top: Math.round(top), height: h }; }) };
    });
    const phone = width < 640;
    if (phone) expect(view.count.top).toBeGreaterThanOrEqual(view.title.bottom); else expect(view.count.bottom).toBeLessThanOrEqual(view.title.bottom);
    expect(view.count.bottom - view.title.bottom).toBeLessThan(32);
    if (phone) expect(view.input.width).toBeGreaterThanOrEqual(width - 25);
    expect(view.links).toHaveLength(8);
    for (const link of view.links) expect(link.height).toBeGreaterThanOrEqual(44);
    // One row on a wide screen, two on a tablet, two columns on a phone, and no taller than the rows themselves.
    const rows = new Map();
    for (const { top, height: h } of view.links) rows.set(top, Math.max(h, rows.get(top) || 0));
    expect(rows.size).toBe(width >= 1200 ? 1 : phone ? 4 : 2);
    expect(view.group.bottom - view.group.top).toBeLessThanOrEqual([...rows.values()].reduce((sum, h) => sum + h, 0) + 12);
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
  it('puts a linked worksheet before the Encounter group where it is the only one listed, and keeps the group first elsewhere', async () => {
    const first = id => page.evaluate(value => {
      const sheet = document.getElementById(`calc-${value}`), group = document.querySelector('.tools-surface .tool-links');
      return sheet.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING ? 'worksheet' : 'group';
    }, id);
    await open('#/tools/hunt-hess', PHONE);
    await result('hunt-hess').waitFor();
    expect(await first('hunt-hess')).toBe('worksheet');
    expect(await radio('hunt-hess', 'Subarachnoid hemorrhage confirmed', 'Yes').evaluate(node => node === document.activeElement)).toBe(true);
    // The short worksheet is in view as a whole, down to its source line.
    const shown = await card('hunt-hess').evaluate(node => { const { top, bottom } = node.getBoundingClientRect(); return { top: top - document.querySelector('.workspace-header').getBoundingClientRect().bottom, bottom: bottom - document.querySelector('.workspace-secondary').getBoundingClientRect().top }; });
    expect(shown.top).toBeGreaterThanOrEqual(0);
    expect(shown.bottom).toBeLessThanOrEqual(0);
    await page.getByRole('link', { name: 'All calculators', exact: true }).click();
    await card('abcd2').waitFor();
    expect(await first('hunt-hess')).toBe('group');
    await page.setViewportSize(WIDE);
    await go('#/tools/hunt-hess');
    await page.locator('.calc-index').waitFor();
    expect(await first('hunt-hess')).toBe('group');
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
    expect(await focusName()).toBe('CHA₂DS₂-VASc');
    expect(await ring()).toEqual(['solid', 0]);
    await page.keyboard.press('Enter');
    await card('chadsvasc').waitFor();
    expect(await card('chadsvasc').locator(':scope > summary').evaluate(node => node === document.activeElement)).toBe(true);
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
    // Backwards from the title is the worksheet's own entry, not the last of the 25.
    await page.keyboard.press('Shift+Tab');
    expect(await focusName()).toBe('WFNS grade');
    // A new link wins over an earlier pick.
    await go('#/tools/pascal');
    await card('pascal').waitFor();
    expect(await page.locator('.calc-index [aria-current="true"]').textContent()).toBe('PASCAL');
  });
});

describe('Calculators worksheets', { timeout: 120000 }, () => {
  it('are titled as headings, and sit outside the Encounter wrapper so its form rules cannot reach them', async () => {
    await open('#/tools/rope', WIDE);
    await page.getByRole('heading', { name: 'RoPE', exact: true, level: 3 }).waitFor();
    expect(await page.locator('.supplementary-calculators').evaluate(node => Boolean(node.closest('.encounter-workflow') || node.querySelector('.workflow-section')))).toBe(false);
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
  it('on a phone, keeps the result or what is missing in view after the last answer of all 25, with short number fields', async () => {
    await open('#/encounter', PHONE);
    await enterInEncounter({ diagnosis: 'ischemic', age: '71', sex: 'F' });
    expect(calculators).toHaveLength(25);
    for (const { id } of calculators) {
      await go(`#/tools/${id}`);
      await result(id).waitFor();
      const controls = card(id).locator('.calc-grid :is(select, input[type="number"], [role="radiogroup"])'), tags = await controls.evaluateAll(nodes => nodes.map(node => node.tagName));
      for (const [index, tag] of tags.entries()) {
        const control = controls.nth(index);
        if (index === tags.length - 1) await control.scrollIntoViewIfNeeded();
        if (tag === 'SELECT') await control.selectOption({ index: 1 }); else if (tag === 'INPUT') await control.fill('12'); else await control.getByRole('radio', { name: 'Yes', exact: true }).check();
      }
      const seen = await card(id).evaluate(node => {
        const box = target => target.getBoundingClientRect(), bar = document.querySelector('.case-bar');
        return { result: box(node.querySelector('.calc-result')), above: box(bar).bottom, nav: box(document.querySelector('.workspace-secondary')).top, text: node.querySelector('.calc-result').textContent,
          numbers: [...node.querySelectorAll('.calc-grid input[type="number"]')].map(input => box(input).width) };
      });
      expect(seen.text, id).toMatch(/: .+/);
      expect(seen.result.top, id).toBeGreaterThanOrEqual(seen.above);
      expect(seen.result.bottom, id).toBeLessThanOrEqual(seen.nav + 1);
      for (const width of seen.numbers) { expect(width, id).toBeGreaterThanOrEqual(100); expect(width, id).toBeLessThanOrEqual(160); }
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
    await open('#/encounter', { width, height });
    await enterInEncounter({ diagnosis: 'ischemic', age: '71' });
    await go('#/tools/has-bled');
    await result('has-bled').waitFor();
    // On a short screen the header and the case bar scroll away, and the result must not leave a gap for them.
    const gap = await card('has-bled').locator('.calc-outcome').evaluate(node => parseFloat(getComputedStyle(node).top) - ['.workspace-header', '.case-bar'].reduce((sum, selector) => {
      const bar = document.querySelector(selector);
      return getComputedStyle(bar).position === 'sticky' ? sum + bar.offsetHeight : sum;
    }, 0));
    expect(gap).toBeGreaterThanOrEqual(8);
    expect(gap).toBeLessThanOrEqual(16);
  });
  it('never leaves keyboard focus under the result band, the docked nav or the case bar (WCAG 2.4.11)', async () => {
    await open('#/encounter', { width: 360, height: 700 });
    await enterInEncounter({ diagnosis: 'tia', age: '71', sex: 'F' });
    await go('#/tools/canadian-tia');
    await result('canadian-tia').waitFor();
    await card('canadian-tia').getByRole('radio').first().focus();
    const covered = [];
    for (let index = 0; index < calculators.find(item => item.id === 'canadian-tia').fields.length; index += 1) {
      covered.push(...await page.evaluate(() => {
        const box = target => target.getBoundingClientRect(), focus = box(document.activeElement);
        return ['.case-bar', '#calc-canadian-tia .calc-result', '.workspace-secondary'].filter(selector => { const bar = box(document.querySelector(selector)); return focus.top < bar.bottom - 1 && focus.bottom > bar.top + 1; }).map(selector => `${document.activeElement.closest('.calc-item')?.textContent} under ${selector}`);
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
    expect(await result('wfns').textContent()).toContain('2 items unanswered');
    const target = await yes.evaluate(node => { const { width, height } = node.getBoundingClientRect(); return [width, height]; });
    for (const size of target) expect(size).toBeGreaterThanOrEqual(44);
    await yes.click();
    expect(await chosen()).toEqual([true, false]);
    expect(await result('wfns').textContent()).toContain('1 item unanswered');
    await no.click();
    expect(await chosen()).toEqual([false, true]);
    await page.waitForTimeout(600);
    await no.click();
    expect(await chosen()).toEqual([false, false]);
    expect(await result('wfns').textContent()).toContain('2 items unanswered');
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
  it('asks for a missing Encounter age and sex in place, and only shows documented ones', async () => {
    await open('#/tools/chadsvasc', PHONE);
    await result('chadsvasc').waitFor();
    const age = card('chadsvasc').getByLabel('Age (years)', { exact: true });
    expect(await focusName()).toBe('Age (years)');
    expect(await age.evaluate(node => document.getElementById(node.getAttribute('aria-describedby')).textContent)).toBe('Also entered in the Encounter');
    await page.keyboard.type('71');
    await card('chadsvasc').getByLabel('Sex', { exact: true }).selectOption('F');
    for (const no of await card('chadsvasc').getByRole('radio', { name: 'No', exact: true }).all()) await no.check();
    // Applicability No: the worksheet says why; Yes scores age 65–74 (1) and female sex (1).
    expect(await result('chadsvasc').textContent()).toContain('Not scored: Nonvalvular atrial fibrillation confirmed');
    await answer('chadsvasc', 'Nonvalvular atrial fibrillation confirmed', 'Yes');
    expect(await result('chadsvasc').textContent()).toBe('CHA₂DS₂-VASc: 2/9');
    await go('#/encounter');
    expect(await page.locator('#input-age').inputValue()).toBe('71');
    expect(await page.locator('#tabpanel-encounter').getByLabel('Sex', { exact: true }).inputValue()).toBe('F');
    await go('#/tools/chadsvasc');
    await result('chadsvasc').waitFor();
    expect(await card('chadsvasc').locator('.calc-shared').textContent()).toBe('From Encounter: Age 71 y (+1 point) · Sex Female Edit in Encounter');
    expect(await card('chadsvasc').getByLabel('Age (years)', { exact: true }).count()).toBe(0);
  });
  it('finishes STOP-BANG and the DOAC check in place: weight and height too, counted as items of the worksheet', async () => {
    await open('#/tools/stop-bang', PHONE);
    const sheet = card('stop-bang');
    await result('stop-bang').waitFor();
    // Its own five items and the four Encounter values, each once and nothing about a missing Encounter value.
    expect(await result('stop-bang').textContent()).toBe('STOP-BANG: Pending — 9 items unanswered');
    for (const [label, value] of [['Age (years)', '71'], ['Weight (kg)', '120'], ['Height (cm)', '17'], ['Measured neck circumference (cm)', '43']]) await sheet.getByLabel(label, { exact: true }).fill(value);
    const height = sheet.getByLabel('Height (cm)', { exact: true });
    expect(await height.getAttribute('aria-invalid')).toBe('true');
    expect(await height.evaluate(node => document.getElementById(node.getAttribute('aria-describedby')).textContent)).toBe('Out of range: enter 50 to 250.');
    await height.fill('170');
    await sheet.getByLabel('Sex', { exact: true }).selectOption('M');
    for (const [label, text] of [['Loud snoring (+1)', 'Yes'], ['Frequent daytime tiredness / sleepiness (+1)', 'No'], ['Observed stopping breathing during sleep (+1)', 'No'], ['High blood pressure or treatment for hypertension (+1)', 'Yes']]) await answer('stop-bang', label, text);
    // Snoring, pressure, BMI 41.5 (over 35), age over 50, neck over 40 cm and male sex: 6 of 8.
    expect(await result('stop-bang').textContent()).toBe('STOP-BANG: 6/8 — BMI 41.5 kg/m²');
    await go('#/encounter');
    expect(await page.locator('#input-weight').inputValue()).toBe('120');
    await go('#/tools/stop-bang');
    await result('stop-bang').waitFor();
    expect(await sheet.locator('.calc-shared').textContent()).toBe('From Encounter: Age 71 y (+1 point) · Sex Male · Weight 120 kg · Height 170 cm Edit in Encounter');
    await go('#/tools/doac-label');
    await result('doac-label').waitFor();
    expect(await card('doac-label').getByLabel('Weight (kg)', { exact: true }).count()).toBe(0);
    expect(await card('doac-label').locator('.calc-shared').textContent()).toContain('Weight 120 kg');
  });
  it('leads from a value it cannot ask for to that value in the Encounter', async () => {
    await open('#/tools/wfns', PHONE);
    await result('wfns').waitFor();
    expect(await card('wfns').locator('.calc-shared').textContent()).toContain('GCS not documented');
    await card('wfns').getByRole('link', { name: 'Edit in Encounter', exact: true }).click();
    await poll(() => page.evaluate(() => Boolean(document.activeElement.closest('#calc-gcs')))).toBe(true);
  });
  it('clears a worksheet only after a confirmation, with its review and the score it put in the Encounter', async () => {
    await open('#/encounter', PHONE);
    await enterInEncounter({ diagnosis: 'tia', age: '71' });
    await go('#/tools/abcd2');
    const sheet = card('abcd2'), clear = sheet.getByRole('button', { name: 'Clear entries', exact: true });
    await result('abcd2').waitFor();
    expect(await clear.isDisabled()).toBe(true);
    await answer('abcd2', 'Clinical TIA diagnosis confirmed', 'Yes');
    await sheet.getByLabel('First BP after TIA: systolic (mmHg)').fill('150');
    await sheet.getByLabel('First BP after TIA: diastolic (mmHg)').fill('80');
    await sheet.getByLabel('TIA clinical features').selectOption('weakness');
    await sheet.getByLabel('TIA symptom duration').selectOption('60plus');
    await answer('abcd2', 'History of diabetes (+1)', 'No');
    // Age ≥60 (1), BP ≥140/90 (1), weakness (2), ≥60 min (2).
    expect(await result('abcd2').textContent()).toBe('ABCD²: 6/7');
    await sheet.getByRole('checkbox', { name: 'Inputs and source limits reviewed' }).check();
    await sheet.getByRole('button', { name: 'Use in Encounter', exact: true }).click();
    await sheet.getByText('In Encounter: 6', { exact: true }).waitFor();
    // The answer already given, given again, is no edit: the review and the Encounter score stay.
    await radio('abcd2', 'History of diabetes (+1)', 'No').press('n');
    expect(await sheet.getByRole('checkbox', { name: 'Inputs and source limits reviewed' }).isChecked()).toBe(true);
    expect(await sheet.getByText('In Encounter: 6', { exact: true }).count()).toBe(1);
    const asked = [];
    page.on('dialog', async dialog => { asked.push(dialog.message()); await (asked.length === 1 ? dialog.dismiss() : dialog.accept()); });
    await clear.click();
    expect(await result('abcd2').textContent()).toBe('ABCD²: 6/7');
    await clear.click();
    expect(asked).toEqual(Array(2).fill('Clear all ABCD² entries? Encounter values stay.'));
    expect(await result('abcd2').textContent()).toBe('ABCD²: Pending — 6 items unanswered');
    expect(await sheet.getByRole('checkbox', { name: 'Inputs and source limits reviewed' }).isChecked()).toBe(false);
    expect(await sheet.getByText('In Encounter: 6', { exact: true }).count()).toBe(0);
    expect(await radio('abcd2', 'Clinical TIA diagnosis confirmed', 'Yes').evaluate(node => node === document.activeElement && !node.checked)).toBe(true);
    expect(await sheet.locator('.calc-shared').textContent()).toContain('Age 71 y');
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
});

describe('Encounter calculator links', { timeout: 60000 }, () => {
  it('stand apart where they wrap on a phone', async () => {
    await open('#/encounter', PHONE);
    await enterInEncounter({ diagnosis: 'ischemic' });
    const links = page.locator('#tabpanel-encounter nav .tool-links');
    await links.waitFor({ state: 'attached' });
    const rows = await links.evaluate(node => {
      for (let details = node.closest('details'); details; details = details.parentElement.closest('details')) details.open = true;
      return [...new Set([...node.querySelectorAll('a')].map(link => { const { top, bottom } = link.getBoundingClientRect(); return `${top} ${bottom}`; }))].map(row => row.split(' ').map(Number));
    });
    expect(rows.length).toBeGreaterThan(1);
    for (let index = 1; index < rows.length; index += 1) expect(rows[index][0] - rows[index - 1][1]).toBeGreaterThanOrEqual(8);
  });
});
