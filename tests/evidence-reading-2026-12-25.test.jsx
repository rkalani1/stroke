// Evidence reading and search, 2026-12-25: the best answer first, a list that stays beside the open topic, one text
// size in the card, jumps that stay in view, and no internal record ids. The shell is built from source in Chromium
// like tests/shell-2026-11-14.test.jsx. Expected values come from the stated rules (a first topic on the first phone
// screen, lines of about 75 characters, focus never under a sticky bar), not from the implementation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { namesTopic, recommendationGroups, referenceText, searchReference } from '../src/reference-search.js';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const reference = read('data/clinical-reference.json');
const { data } = JSON.parse(reference);
const ORIGIN = 'http://stroke.test/';
const phone = { width: 390, height: 844 }, desktop = { width: 1440, height: 900 };

let browser, files, css, page;
beforeAll(async () => {
  const outdir = path.join(root, '.evidence-reading-test');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false, outdir, chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8', define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(outdir, file.path).split(path.sep).join('/'), file.text]));
  css = ['tailwind.css', 'src/design/tokens.css', 'src/design/shell.css'].map(read).join('\n');
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await page?.context().close(); page = null; });
afterAll(async () => { await browser?.close(); });

async function open(viewport, id = '', options = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', ...options });
  await context.addInitScript(() => { window.copies = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copies.push(text); } } }); });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (name === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: withShippedFonts(css) });
    if (name.startsWith('data/clinical-reference.json')) return route.fulfill({ contentType: 'application/json', body: reference });
    return files.has(name) ? route.fulfill({ contentType: 'text/javascript', body: files.get(name) }) : route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.goto(`${ORIGIN}#/evidence${id && `/${id}`}`);
  await search().waitFor();
  await fontsApplied(page);
  if (id) await page.waitForFunction(target => document.activeElement?.closest('[data-reference-id]')?.dataset.referenceId === target, id);
}
const search = () => page.getByLabel('Find a clinical question');
const groups = () => page.locator('.reference-group > h2').evaluateAll(nodes => nodes.map(node => node.firstChild.textContent));
const topics = () => page.locator('.reference-group > .reference-card').evaluateAll(nodes => nodes.map(node => node.dataset.referenceId));
const count = () => page.locator('.workspace-heading > [role="status"]').textContent();
const paneTopic = () => page.locator('.reading-pane > .reference-card').getAttribute('data-reference-id');
const top = selector => page.locator(selector).first().evaluate(node => Math.round(node.getBoundingClientRect().top));
const bottom = selector => page.locator(selector).first().evaluate(node => Math.round(node.getBoundingClientRect().bottom));

describe('Evidence search results', () => {
  it('puts the best match first and the studies after the topics; a study name puts that study first', async () => {
    await open(phone);
    await search().fill('bp target ich');
    expect(await groups()).toEqual(['Best match', 'Other topics', 'Matching study summaries']);
    expect((await topics())[0]).toBe('ich-management');
    // The studies lie below the topics, so the count line names them.
    expect(await count()).toBe(`${(await topics()).length} topics, ${await page.locator('.reference-study-results a').count()} studies found.`);
    await search().fill('elan trial');
    expect(await groups()).toEqual(['Matching study summaries', 'Topics']);
    const named = (await topics()).length;
    expect(await count()).toBe(`${named} ${named === 1 ? 'topic' : 'topics'} found.`);
    expect(await page.locator('.reference-study-results a').first().getAttribute('href')).toBe('#/evidence/elan');
    expect((await topics())[0]).toBe('af-timing');
  });
  it('claims no best match for topics that only mention the word in their text', async () => {
    const mention = data.topics.flatMap(topic => topic.summary.match(/[a-z]{8,}/g) || []).find(word => { const [first] = searchReference(data.topics, word); return !namesTopic(first, word) && !searchReference(data.studies, word).length; });
    await open(phone);
    await search().fill(mention);
    expect(await groups()).toEqual(['Topics']);
    expect((await topics())[0]).toBe(searchReference(data.topics, mention)[0].id);
  });
  it('keeps the list beside the best match on a wide screen; clearing keeps that topic open and shows its entry', async () => {
    await open(desktop);
    await search().fill('pfo');
    expect(await paneTopic()).toBe('pfo');
    expect(await page.locator('.reading-index button').first().getAttribute('data-index-id')).toBe('pfo');
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    expect(await page.locator('.reading-index button').count()).toBe(data.topics.length);
    expect(await paneTopic()).toBe('pfo');
    expect(await page.evaluate(() => { const [list, entry] = ['.reading-index', '.reading-index [aria-current="true"]'].map(name => document.querySelector(name).getBoundingClientRect()); return entry.top >= list.top && entry.bottom <= list.bottom; })).toBe(true);
  });
  it('offers the corrected spelling or all sections when nothing matches, and nothing for a nonsense word', async () => {
    await open(phone);
    const empty = page.locator('.reference-empty');
    await search().fill('tenectaplase dose');
    expect(await count()).toBe('0 topics found. Try instead tenecteplase dose.');
    await empty.getByRole('button', { name: 'Search for tenecteplase dose', exact: true }).click();
    expect(await search().inputValue()).toBe('tenecteplase dose');
    expect(await search().evaluate(node => node === document.activeElement)).toBe(true);
    expect(await empty.count()).toBe(0);
    await search().fill('pfo');
    await page.getByLabel('Clinical section').selectOption('Recovery and rehabilitation');
    await empty.getByRole('button', { name: 'Search all settings and sections', exact: true }).click();
    expect([await search().inputValue(), await page.getByLabel('Clinical section').inputValue(), (await topics())[0]]).toEqual(['pfo', 'all', 'pfo']);
    await search().fill('zzqx');
    expect(await empty.locator('p').allTextContents()).toEqual(['No topics found. Try a drug, trial or condition, or clear the filters.']);
  });
  it('shows the first topic on the first phone screen, and the change log only while browsing', async () => {
    await open(phone);
    const dock = await top('.workspace-secondary');
    expect(await bottom('.reference-group > .reference-card')).toBeLessThan(dock);
    expect(await top('.reference-changes')).toBeGreaterThanOrEqual(await bottom('.reference-filters'));
    await search().fill('tia');
    expect(await page.locator('.reference-changes').count()).toBe(0);
    expect(await top('.reference-group > .reference-card')).toBeLessThan(dock - 200);
  });
});

describe('focus in lists that scroll', () => {
  it.each([[phone, '', ['.reference-index button', '.reference-jumps button']], [desktop, 'elan', ['.reading-index button', '.reading-index a', '.reference-jumps button']]])('draws the ring inside, where the list cannot cut it off (%o)', async (viewport, query, rows) => {
    await open(viewport, query ? '' : 'acute-bp');
    if (query) await search().fill(query);
    for (const row of rows) expect(await page.locator(row).first().evaluate(node => { node.focus({ focusVisible: true }); return parseFloat(getComputedStyle(node).outlineOffset); }), row).toBeLessThan(0);
  });
});

describe('an open Evidence topic', () => {
  it('shows grades and sources without the record ids that the copied text keeps', async () => {
    await open(phone, 'acute-bp');
    const topic = data.topics.find(record => record.id === 'acute-bp'), body = page.locator('[data-reference-id="acute-bp"] > .reference-body');
    const lines = await body.locator('.reference-glance:not(.reference-doses) td:last-child, .reference-rec-source').allTextContents();
    expect(lines).toHaveLength(topic.atAGlance.length + topic.recommendations.length);
    for (const line of lines) { expect(line).toMatch(/\S/); expect(line).not.toMatch(/-20\d\d-/); }
    await body.locator(':scope > .reference-sources > summary').click();
    const [source] = topic.sources, row = body.locator(':scope > .reference-sources > ul > li').first();
    expect(await row.locator(':scope > *').allInnerTexts()).toEqual([source.title, `${source.year} · ${source.type}`]);
    await body.locator(':scope > button').click();
    expect(await page.evaluate(() => window.copies)).toEqual([referenceText(topic)]);
  });
  it('steps down from section to topic to its parts to the text on a phone', async () => {
    await open(phone, 'ich-management');
    const sizes = await page.locator('[data-reference-id="ich-management"]').evaluate(card => [card.parentElement.querySelector('h2'), card.querySelector('[role="heading"]'), card.querySelector('.reference-points > h3'), card.querySelector('.reference-points li')].map(node => parseFloat(getComputedStyle(node).fontSize)));
    expect(sizes).toEqual([...new Set(sizes)].sort((a, b) => b - a));
  });
  it.each([1100, 1440])('gives a long situation room beside its answer at %i px', async width => {
    await open({ width, height: 900 }, 'acute-bp');
    const long = 'Major infarct: a whole MCA, ACA or PCA territory, two or more MCA branches, more than one artery territory (such as MCA plus ACA), or brainstem or cerebellum >1.5 cm';
    const [line, answer] = await page.locator('.reference-glance tbody tr').first().evaluate((row, text) => {
      const lines = cell => { const range = document.createRange(); range.selectNodeContents(cell); return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size; };
      return [...row.cells].slice(0, 2).map(cell => { cell.textContent = text; return text.length / lines(cell); });
    }, long);
    expect(line).toBeGreaterThan(20);
    expect(answer).toBeGreaterThan(30);
  });
  it('labels every field of an opened study', async () => {
    await open(phone, 'elan');
    expect(await page.locator('[data-reference-id="elan"] :is(dt, .reference-limits > strong)').allTextContents()).toEqual(['Question', 'Population', 'Comparison', 'Result', 'Limits']);
  });
  it.each([phone, desktop])('uses one text size and lines of at most about 75 characters at $width px', async viewport => {
    await open(viewport, 'ich-management');
    const parts = await page.locator('[data-reference-id="ich-management"] > .reference-body').evaluate(body => ['.reference-glance td:nth-child(2)', '.reference-points li', '.reference-rec-text', '.reference-consider li', '.reference-limits'].map(name => {
      const nodes = [...body.querySelectorAll(name)], range = document.createRange(), canvas = document.createElement('canvas').getContext('2d'), style = getComputedStyle(nodes[0]);
      canvas.font = `${style.fontSize} ${style.fontFamily}`;
      const character = canvas.measureText(nodes[0].textContent).width / nodes[0].textContent.length;
      return { size: style.fontSize, line: Math.max(...nodes.map(node => { range.selectNodeContents(node.lastChild); return Math.max(...[...range.getClientRects()].map(rect => rect.width)) / character; })) };
    }));
    expect(new Set(parts.map(part => part.size)).size).toBe(1);
    for (const { line } of parts) expect(line).toBeLessThan(82);
  });
  it.each([phone, desktop])('keeps the jumps in view under the header at $width px, and never lands a target under them', async viewport => {
    await open(viewport, 'ich-management');
    const jumps = page.locator('.reference-jumps');
    for (const [label, target] of [['Guidelines', '.reference-recs > h3'], ['Studies', '.reference-studies > h3'], ['Sources', '.reference-body > .reference-sources > summary']]) {
      await jumps.getByRole('button', { name: label, exact: true }).click();
      expect(await top('.reference-jumps')).toBe(await bottom('.workspace-header'));
      expect(await top(`[data-reference-id="ich-management"] ${target}`)).toBeGreaterThanOrEqual(await bottom('.reference-jumps'));
    }
    expect(await page.locator('[data-reference-id="ich-management"] > .reference-body > .reference-sources').evaluate(node => node.open)).toBe(true);
  });
  it('shows every jump on a 360 px phone, and Tab between them never moves the page', async () => {
    await open({ width: 360, height: 740 }, 'ich-management');
    expect(await page.locator('.reference-jumps').evaluate(row => row.scrollWidth - row.clientWidth)).toBeLessThanOrEqual(0);
    await page.evaluate(() => scrollBy(0, 900));
    const jump = page.locator('.reference-jumps button'), start = await page.evaluate(() => scrollY);
    await jump.first().evaluate(node => node.focus({ preventScroll: true, focusVisible: true }));
    for (let step = 1; step < await jump.count(); step += 1) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => [document.activeElement.textContent, scrollY])).toEqual(['Sources', start]);
  });
  it('brings the focused jump into view whole with large text, and leaves short screens to the text', async () => {
    await open(phone, 'ich-management');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; document.querySelector('.reference-jumps button').focus({ focusVisible: true }); });
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => { const row = document.querySelector('.reference-jumps').getBoundingClientRect(), box = document.activeElement.getBoundingClientRect(); return box.left >= row.left - 1 && box.right <= row.right + 1; })).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 500 });
    expect(await page.locator('.reference-jumps').evaluate(node => getComputedStyle(node).position)).toBe('static');
  });
  it.each([[390, phone, 3], [1440, desktop, 2]])('names the topic above its sections in the heading outline, and every table column, at %i px', async (width, viewport, level) => {
    await open(viewport, 'ich-management');
    const card = page.locator('[data-reference-id="ich-management"]'), { title, recommendations } = data.topics.find(record => record.id === 'ich-management');
    expect(await card.getByRole('heading').evaluateAll(nodes => nodes.map(node => `${node.ariaLevel} ${node.textContent}`)))
      .toEqual([`${level} ${title}`, ...['At a glance', 'Key points', recommendationGroups(recommendations).heading, 'At the bedside', 'Study summaries'].map(name => `${level + 1} ${name}`)]);
    expect(await card.getByRole('columnheader').allTextContents()).toEqual(['Situation', 'Target or action', 'Source and grade']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
  it('keeps the current entry of the wide list readable in Windows high contrast colors', async () => {
    await open(desktop, 'ich-management', { forcedColors: 'active' });
    const [entry, selection] = await page.locator('.reading-index [aria-current="true"]').evaluate(node => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.cssText = 'forced-color-adjust: none; background: Highlight; color: HighlightText';
      return [node, probe].map(item => { const { color, backgroundColor } = getComputedStyle(item); return `${color} on ${backgroundColor}`; });
    });
    expect(entry).toBe(selection);
  });
  it('opens a topic picked in the wide list at its title, with focus on it, and leaves the list where it is', async () => {
    await open(desktop, 'ich-management');
    const index = page.locator('.reading-index');
    await index.evaluate(node => { node.scrollTop = 900; });
    await page.evaluate(() => scrollTo(0, 1500));
    const next = await index.evaluate(node => { const box = node.getBoundingClientRect(); return [...node.querySelectorAll('button')].find(button => button.getBoundingClientRect().top > box.top + box.height / 2).dataset.indexId; });
    await page.locator(`[data-index-id="${next}"]`).click();
    expect(await paneTopic()).toBe(next);
    await page.waitForFunction(() => document.activeElement?.matches('.reading-pane > .reference-card > summary'));
    expect(await index.evaluate(node => node.scrollTop)).toBe(900);
    expect(await top('.reading-pane')).toBeGreaterThanOrEqual(await bottom('.workspace-header'));
    expect(await top('.reading-pane')).toBeLessThan(120);
    const start = await page.evaluate(() => scrollY);
    await page.keyboard.press('PageDown');
    await page.waitForFunction(from => scrollY > from, start);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.activeElement.dataset.indexId)).toBe(next);
    expect(await index.evaluate(node => node.scrollTop)).toBe(900);
  });
});
