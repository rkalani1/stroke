// Encounter layout (2026-12-25), synthetic data only. The first field stays near the top, one bar holds the sections
// and the next missing entry, and the Code stroke view keeps that bar in reach and leads to every field it names.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import Encounter from '../src/Encounter.jsx';
import EncounterOverview from '../src/components/EncounterOverview.jsx';
import EncounterDetails from '../src/components/EncounterDetails.jsx';
import { SAFETY_ITEMS } from '../src/clinical/safety-items.js';
import { localTimestamp } from '../src/encounter-timeline.js';
import { newEncounter } from '../src/workspace-state.js';
import { withShippedFonts, fontsApplied, RENDER_ARGS } from './shipped-fonts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const now = Date.parse('2026-12-25T10:00:00-08:00');
const make = ({ note, ...patch } = {}) => { const s = newEncounter(); return { ...s, ...patch, note: { ...s.note, ...note } }; };
const render = (state, view = 'full') => {
  vi.stubGlobal('sessionStorage', { getItem: () => view, setItem: () => {} });
  try { return renderToStaticMarkup(<Encounter state={state} update={() => {}} now={now} onGenerate={() => {}} onCopy={() => {}} copyStatus="" />); } finally { vi.unstubAllGlobals(); }
};
const allNo = Object.fromEntries(SAFETY_ITEMS.map(item => [item.id, false]));
// An ischemic encounter whose answered checklist contradicts the entered glucose.
const contradicted = make({ note: { diagnosisCategory: 'ischemic', glucose: '450', tnkContraindicationChecklist: allNo } });

describe('Encounter markup', () => {
  it('names both switches in full, however short the visible label is', () => {
    const html = render(make());
    for (const [name, label] of [['Telephone', 'Telephone'], ['Video', 'Video'], ['Full encounter', 'Full'], ['Code stroke', 'Code stroke']])
      expect(html).toMatch(new RegExp(`<input type="radio"[^>]*(aria-label="${name}"[^>]*)?/><span>${label}</span>`));
    expect(html).toContain('aria-label="Full encounter"');
  });

  it('puts the section list and the next missing entry in one bar, with nothing to press once all is recorded', () => {
    const html = renderToStaticMarkup(<EncounterOverview state={make()} now={now} />);
    expect(html.match(/<select/g)).toHaveLength(1);
    expect(html).toMatch(/<aside[^>]*aria-label="Encounter at a glance"><button type="button"[^>]*><small><b>\d+<\/b> core entries missing<\/small> <span>Next: Working diagnosis/);
    const recorded = make({ context: 'follow-up', details: { recurrentEvents: 'no', followupMrs: '1' }, note: { diagnosisCategory: 'mimic', age: '60', presentingBP: '130/76' } });
    expect(renderToStaticMarkup(<EncounterOverview state={recorded} now={now} />)).toContain('aria-label="Encounter at a glance"><p>Core entries recorded</p></aside>');
  });

  it('gives the Code stroke view a heading, the field links first and one status row per question', () => {
    const html = render(contradicted, 'code');
    const panel = html.slice(html.indexOf('<section class="code-stroke-strip"'), html.indexOf('id="context"'));
    expect(panel).toMatch(/^<section class="code-stroke-strip"[^>]*><h2 id="code-stroke-title">Code stroke<\/h2><nav class="code-stroke-jumps"/);
    expect([...panel.matchAll(/<li data-tone="(\w+)"><p><b>(\w+)<\/b>/g)].map(match => match.slice(1))).toEqual([['caution', 'IVT'], ['neutral', 'EVT'], ['critical', 'Safety']]);
  });

  it('states a contradicted answer in the Code stroke panel as in the decision review', () => {
    const text = '1 "No" answer contradicted by entered values'.replaceAll('"', '&quot;');
    const html = render(contradicted, 'code');
    expect(html).toContain(`<b>Safety</b> <span>${text}`);
    expect(html).toContain(`Safety review: ${text}`);
  });

  it('asks each checklist item before it offers to mark the rest as No (task-flow 01)', () => {
    const html = render(make({ note: { diagnosisCategory: 'ischemic' } }));
    const bulk = html.indexOf('Mark unanswered as No');
    expect(bulk).toBeGreaterThan(Math.max(...SAFETY_ITEMS.map(item => html.indexOf(`aria-label="${item.label.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}"`))));
    expect(bulk).toBeLessThan(html.indexOf('Safety review completed by clinician'));
  });

  it('shows trial criteria that wait for input as waiting, not as a result (visual design 06)', () => {
    const html = render(make({ note: { diagnosisCategory: 'ischemic' } }));
    // A result carries aria-live="off" on its first render, so a section that opens is not read out as a change
    // (src/components/live-region.js); the tone and the text are what this test is about.
    const toned = (tone, text) => new RegExp(`data-tone="${tone}"[^>]*role="status">${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    for (const text of ['DAWN: Required inputs incomplete.', 'DEFUSE-3: Required inputs incomplete.', 'Large core: Enter valid age']) expect(html).toMatch(toned('neutral', text));
    const reversed = render(make({ note: { diagnosisCategory: 'ischemic', coreVolume: '40', penumbraVolume: '30' } }));
    expect(reversed).toMatch(toned('caution', 'DEFUSE-3: Total hypoperfused volume (Tmax &gt;6 s) is below the core'));
  });

  it('keeps the discovery and perfusion panels in the Code stroke view once imaging decides (visual design 01)', () => {
    const after = hours => { const [lkwDate, lkwTime] = localTimestamp(now - hours * 3600000).split('T'); return render(make({ note: { diagnosisCategory: 'ischemic', lkwDate, lkwTime } }), 'code'); };
    const kept = html => ['Discovery / wake-up details', 'Perfusion / MRI selection details'].map(title => new RegExp(`<details[^>]*class="code-keep"[^>]*><summary>${title}<`).test(html));
    expect(kept(after(8))).toEqual([true, true]);
    expect(after(8)).toContain('href="#perfusion-details"');
    expect(kept(after(2))).toEqual([false, false]);
    expect(after(2)).not.toContain('href="#perfusion-details"');
  });

  it('shows the reversal and BP notices of a hemorrhage in the Code stroke view, the critical one first, in the words of the page', () => {
    const html = render(make({ note: { diagnosisCategory: 'ich', presentingBP: '205/110', weight: '80', lastDOACType: 'warfarin' } }), 'code');
    const panel = html.slice(html.indexOf('<section class="code-stroke-strip"'), html.indexOf('id="context"')), page = html.slice(html.indexOf('id="context"'));
    const rows = [...panel.matchAll(/<li data-tone="(\w+)"><p><b>(\w+)<\/b> <span>(.*?)<\/span><\/p><\/li>/g)].map(match => match.slice(1));
    expect(rows.map(([tone, label]) => `${label} ${tone}`)).toEqual(['Reversal critical', 'BP caution']);
    for (const [, , text] of rows) expect(page).toContain(`<span>${text}</span>`);
    expect(panel).not.toContain('IVT and EVT screens');
  });

  it('names an out-of-range detail number under its field, as the note flags it (accessibility 05)', () => {
    const details = value => renderToStaticMarkup(<EncounterDetails section="handoff" state={make({ details: { dischargeNihss: value } })} update={() => {}} />);
    expect(details('99')).toMatch(/<input[^>]*id="encounter-detail-dischargeNihss"[^>]*aria-describedby="([^"]+)"[^>]*\/><small id="\1" role="alert" class="field-error">Out of range: enter a whole number 0–42\.<\/small>/);
    expect(details('99')).toContain('aria-invalid="true"');
    expect(details('42')).not.toContain('field-error');
  });

  it('names an out-of-range reported NIHSS under its field, like every other number', () => {
    const reported = value => render(make({ nihssSource: 'reported', reportedNihss: value }));
    expect(reported('50')).toMatch(/<input[^>]*id="input-reported-nihss"[^>]*aria-describedby="([^"]+)"[^>]*\/><small id="\1" role="alert" class="field-error">Out of range: enter a whole number 0–42\.<\/small>/);
    for (const value of ['', '42']) expect(reported(value)).not.toContain('field-error');
  });

  it('lets the browser offer the clinician name (accessibility 21)', () => {
    expect(render(make())).toMatch(/<input aria-label="Clinician name"[^>]*autoComplete="name"/i);
  });
});

let browser, files, css, context, page;
beforeAll(async () => {
  // The committed tailwind.css is regenerated at integration; the current shell sources (plain CSS) follow it.
  css = ['tailwind.css', 'src/design/tokens.css', 'src/design/shell.css'].map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/app.jsx'], bundle: true, format: 'esm', splitting: true, write: false,
    outdir: path.join(root, '.encounter-layout-test'), chunkNames: 'chunks/[name]-[hash]', target: 'es2020',
    jsxFactory: 'createElement', inject: [path.join(root, 'src/jsx-factory.js')], charset: 'utf8',
    define: { __STROKE_BUILD_PUBLIC_DEMO__: 'true' }, logLevel: 'silent'
  });
  files = new Map(result.outputFiles.map(file => [path.relative(path.join(root, '.encounter-layout-test'), file.path).split(path.sep).join('/'), file.text]));
  browser = await chromium.launch({ args: RENDER_ARGS });
}, 120000);
afterEach(async () => { await context?.close(); context = null; });
afterAll(async () => { await browser?.close(); });

const ORIGIN = 'http://stroke.test/';
const field = label => page.locator('#tabpanel-encounter').getByLabel(label, { exact: true }).first();
const box = selector => page.locator(selector).first().boundingBox();
async function open({ width, height = width > 480 ? 900 : 844 }, diagnosis, view = 'full') {
  // No smooth scrolling: a measurement right after Tab would otherwise catch the page mid-animation.
  context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', locale: 'en-US', reducedMotion: 'reduce', viewport: { width, height } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route(`${ORIGIN}**`, route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (relative === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="tailwind.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>' });
    if (relative === 'tailwind.css') return route.fulfill({ contentType: 'text/css', body: withShippedFonts(css) });
    if (files.has(relative)) return route.fulfill({ contentType: 'text/javascript', body: files.get(relative) });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.clock.setFixedTime(new Date(now));
  await page.goto(`${ORIGIN}#/encounter`);
  await page.locator('#input-age').waitFor();
  await fontsApplied(page);
  if (view === 'code') await page.getByRole('radio', { name: 'Code stroke' }).check({ force: true });
  if (diagnosis) { await field('Working diagnosis').selectOption(diagnosis); await page.fill('#input-age', '71'); await page.fill('#input-weight', '82'); }
  await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
}

describe('Encounter in Chromium', { timeout: 60000 }, () => {
  for (const width of [390, 320]) it(`starts the first field within 420 px of the case bar on a ${width} px phone, below one row of separate switches`, async () => {
    await open({ width }, 'ischemic');
    const bar = await box('.case-bar'), first = await box('#input-diagnosis');
    expect(first.y + first.height - (bar.y + bar.height)).toBeLessThanOrEqual(420);
    const [consultation, view] = await Promise.all([box('.encounter-toolbar fieldset:nth-of-type(1)'), box('.encounter-toolbar fieldset:nth-of-type(2)')]);
    expect(view.y).toBe(consultation.y);
    expect(view.x - (consultation.x + consultation.width)).toBeGreaterThanOrEqual(8);
    expect(view.x + view.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });

  for (const width of [1440, 820]) it(`keeps the bar to one 61 px row under the case bar at ${width} px`, async () => {
    await open({ width }, 'ischemic');
    await page.evaluate(() => scrollTo(0, 1500));
    const [bar, nav, next] = await Promise.all([box('.case-bar'), box('.encounter-section-nav'), box('.encounter-next-entry button')]);
    expect(Math.abs(nav.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
    expect(nav.height).toBeLessThanOrEqual(61);
    // The four sections are one tap away, and the next entry is a button beside them, not a banner.
    expect(await page.locator('.encounter-section-buttons button').evaluateAll(nodes => nodes.filter(node => node.checkVisibility()).length)).toBe(4);
    expect(next.width).toBeLessThan(nav.width / 2);
  });

  it('fits the Code stroke panel between the bars of a phone and keeps the next entry above the tab bar', async () => {
    await open({ width: 390 }, 'ischemic', 'code');
    await page.evaluate(() => scrollTo(0, 1500));
    const [bar, nav, tabs, panel] = await Promise.all([box('.case-bar'), box('.encounter-section-nav'), box('nav[aria-label="Primary navigation"]'), box('.code-stroke-strip')]);
    expect(Math.abs(nav.y + nav.height - tabs.y)).toBeLessThan(2);
    expect(panel.height).toBeLessThanOrEqual(nav.y - (bar.y + bar.height));
    // A filled case on a smaller phone: every status row still fits between the bars.
    await page.setViewportSize({ width: 360, height: 780 });
    await page.fill('#input-sbp', '172'); await page.fill('#input-dbp', '94'); await page.fill('#input-glucose', '142');
    await page.selectOption('#input-ct-review', 'absent'); await page.selectOption('#input-anticoagulant', 'none'); await page.selectOption('#calc-mrs', '0');
    await page.getByRole('radio', { name: 'Reported total' }).check({ force: true }); await page.fill('#input-reported-nihss', '14'); await page.fill('#calc-aspects', '8');
    await field('Disabling residual deficit').selectOption('true'); await page.getByRole('button', { name: 'M1', exact: true }).click();
    await page.getByRole('button', { name: 'Set LKW to now' }).click();
    await expect.poll(() => page.locator('.code-stroke-strip .status-rows').innerText()).toContain('Adult ICA/M1 partial guideline screen met');
    await page.evaluate(() => scrollTo(0, 1500));
    const [small, smallNav, smallBar] = await Promise.all([box('.code-stroke-strip'), box('.encounter-section-nav'), box('.case-bar')]);
    expect(small.height).toBeLessThanOrEqual(smallNav.y - (smallBar.y + smallBar.height));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /core entr(?:y|ies) missing Next: / }).click();
    expect(await page.evaluate(() => { const { top, bottom } = document.activeElement.getBoundingClientRect(); return document.activeElement.matches('.workflow-section :is(input, select, h2)') && top >= document.querySelector('.case-bar').getBoundingClientRect().bottom && bottom <= document.querySelector('.encounter-section-nav').getBoundingClientRect().top; })).toBe(true);
    // The update notice takes that place while it shows.
    await page.evaluate(() => document.documentElement.setAttribute('data-update-notice', ''));
    expect(await page.locator('.encounter-section-nav').evaluate(node => getComputedStyle(node).position)).toBe('static');
  });

  it('never leaves keyboard focus under the bars of the phone Code stroke view', async () => {
    await open({ width: 360, height: 740 }, 'ischemic', 'code');
    await page.locator('#input-diagnosis').focus();
    for (const key of ['Tab', 'Shift+Tab']) for (let press = 0; press < 45; press += 1) {
      await page.keyboard.press(key);
      const covered = await page.evaluate(() => {
        const focused = document.activeElement, target = (focused.matches('[type="radio"], [type="checkbox"]') && focused.closest('label')) || focused, { top, bottom } = target.getBoundingClientRect();
        if (!focused.closest('.workflow-section')) return '';
        // Half a pixel of overlap is the rounding of a scroll position, not a hidden control.
        const bar = document.querySelector('.case-bar').getBoundingClientRect(), nav = document.querySelector('.encounter-section-nav').getBoundingClientRect();
        return top < bar.bottom - 0.5 || bottom > nav.top + 0.5
          ? `${focused.getAttribute('aria-label') || focused.textContent} ${top}-${bottom} (bar ends ${bar.bottom}, nav starts ${nav.top} and is ${nav.height} tall, window ${innerHeight}, scrolled ${scrollY} of ${document.documentElement.scrollHeight})` : '';
      });
      expect(covered, key).toBe('');
    }
  });

  it('lands every Code stroke link on a field that shows, whatever the diagnosis', async () => {
    await open({ width: 390 }, 'ischemic', 'code');
    const links = page.locator('.code-stroke-jumps a');
    const land = async diagnosis => {
      for (const label of await links.allInnerTexts()) {
        await page.evaluate(() => scrollTo(0, 0));
        await links.getByText(label, { exact: true }).click();
        const landed = await page.evaluate(() => { const { top, height } = document.activeElement.getBoundingClientRect(); return !document.activeElement.closest('.code-stroke-strip') && height > 0 && top >= document.querySelector('.case-bar').getBoundingClientRect().bottom && top < document.querySelector('.encounter-section-nav').getBoundingClientRect().top; });
        expect(landed, `${diagnosis}: ${label}`).toBe(true);
      }
    };
    for (const diagnosis of ['ischemic', 'ich', 'sah', 'tia', 'cvt', 'mimic']) { await field('Working diagnosis').selectOption(diagnosis); await land(diagnosis); }
    await field('Working diagnosis').selectOption('ischemic');
    await page.getByLabel('Last known well is unknown').check();
    await land('ischemic, onset unknown');
    expect(await links.allInnerTexts()).toEqual(['LKW', 'NIHSS', 'BP', 'CT', 'ASPECTS', 'Perfusion / MRI', 'Anticoagulant', 'Safety review', 'Dose']);
    // A link to a panel closed by hand opens it again.
    await field('Working diagnosis').selectOption('ich');
    await page.locator('#calc-gcs').evaluate(node => { node.open = false; });
    await links.getByText('GCS', { exact: true }).click();
    expect(await page.evaluate(() => [document.activeElement.textContent, document.querySelector('#calc-gcs').open])).toEqual(['GCS', true]);
  });

  for (const width of [390, 1280]) it(`shows the label of a field reached by a link or Shift+Tab at ${width} px`, async () => {
    await open({ width }, 'ischemic', 'code');
    const hidden = () => page.evaluate(() => { const nav = document.querySelector('.encounter-section-nav'), bar = Math.max(document.querySelector('.case-bar').getBoundingClientRect().bottom, getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().bottom : 0); return document.activeElement.closest('.workspace-field').firstElementChild.getBoundingClientRect().top < bar; });
    for (const label of ['LKW', 'BP', 'CT', 'ASPECTS', 'Anticoagulant']) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.locator('.code-stroke-jumps a').getByText(label, { exact: true }).click();
      expect(await hidden(), label).toBe(false);
    }
    await page.locator('#input-ct-review').evaluate(node => scrollTo(0, node.getBoundingClientRect().bottom + scrollY));
    await page.locator('#input-ct-review').focus();
    for (const id of ['input-glucose', 'input-dbp', 'input-sbp']) { await page.keyboard.press('Shift+Tab'); expect([await page.evaluate(() => document.activeElement.id), await hidden()]).toEqual([id, false]); }
  });

  it('wraps every status row inside the panel at 200% text', async () => {
    await open({ width: 390 }, 'ischemic', 'code');
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    expect(await page.evaluate(() => [...document.querySelectorAll('.status-rows b + *')].filter(node => node.checkVisibility() && node.getBoundingClientRect().left + node.scrollWidth > node.closest('.status-rows').getBoundingClientRect().right + 1).map(node => node.textContent))).toEqual([]);
  });

  it('lines up the labels of a row that holds a text area', async () => {
    await open({ width: 1280 }, 'ischemic');
    await page.getByText('History & note details', { exact: true }).click();
    const tops = await Promise.all(['Chief complaint', 'Presenting symptoms / HPI', 'Relevant past medical history'].map(async label => (await field(label).locator('xpath=preceding-sibling::span').boundingBox()).y));
    expect(new Set(tops).size).toBe(1);
  });

  it('leaves every control a tap area of 44 px with all panels open', async () => {
    await open({ width: 390 }, 'ischemic');
    await page.evaluate(() => document.querySelectorAll('#tabpanel-encounter details').forEach(node => { node.open = true; }));
    expect(await page.evaluate(() => [...document.querySelectorAll('#tabpanel-encounter :is(button, a[href], summary)')].filter(node => node.checkVisibility()).flatMap(node => {
      node.scrollIntoView({ block: 'center' });
      const { left, top, width, height } = node.getBoundingClientRect(), x = left + Math.min(width / 2, 60), hit = y => { const at = document.elementFromPoint(x, y); return node === at || node.contains(at); };
      let above = 0, below = 0; while (above < 30 && hit(top + height / 2 - above - 1)) above += 1; while (below < 30 && hit(top + height / 2 + below + 1)) below += 1;
      return above + below + 1 < 43 ? [`${node.textContent.trim().slice(0, 40)} ${above + below + 1}`] : [];
    }))).toEqual([]);
  });

  it('keeps the history and the NIHSS items in the Code stroke view (task-flow 24)', async () => {
    await open({ width: 390 }, 'ischemic', 'code');
    for (const title of ['History & note details', 'Score NIHSS items', 'Review contraindications & concerns']) expect(await page.getByText(title, { exact: true }).isVisible(), title).toBe(true);
    for (const title of ['Discovery / wake-up details', 'Consultation & symptom course', 'Calculators for this encounter']) expect(await page.getByText(title, { exact: true }).isVisible(), title).toBe(false);
  });

  it('records a time typed as 0615AM and says what a half-typed one lacks (accessibility 01)', async () => {
    await open({ width: 1280 }, 'ischemic');
    page.on('dialog', dialog => dialog.accept());
    const time = field('LKW time (local)'), message = () => time.evaluate(node => [node.getAttribute('aria-invalid'), document.getElementById(node.getAttribute('aria-describedby'))?.textContent]);
    await field('LKW date (local)').fill('2026-12-25');
    await time.focus(); await page.keyboard.type('0615');
    await page.locator('#input-age').focus();
    expect(await message()).toEqual(['true', 'Not recorded: enter hours, minutes and AM or PM.']);
    await time.focus(); await page.keyboard.type('0615AM');
    expect(await time.inputValue()).toBe('06:15');
    await expect.poll(message, { timeout: 10000 }).toEqual([null, undefined]);
    expect(await page.locator('.case-bar').innerText()).toContain('3 h 45 min');
    // "Now" stores the second; the field still takes a corrected time together with its AM.
    await page.clock.setFixedTime(new Date(now + 4 * 3600000 + 8000));
    // Leave the field first: with the clock frozen the elapsed-time line settles only on blur, and the button moves
    // under the cursor between mousedown and mouseup, so the click is lost (seen in Chromium, not with a running clock).
    await page.locator('#input-age').focus();
    await page.getByRole('button', { name: 'Set LKW to now' }).click();
    expect(await time.inputValue()).toBe('14:00');
    await time.focus(); await page.keyboard.type('0615AM');
    expect(await time.inputValue()).toBe('06:15');
    // A year typed with two digits is completed on leaving the field.
    await field('LKW date (local)').focus(); await page.keyboard.type('122426');
    await page.locator('#input-age').focus();
    expect(await field('LKW date (local)').inputValue()).toBe('2026-12-24');
    // A space before AM must not open the browser's picker, which would swallow the AM.
    await time.fill('20:00'); await time.focus(); await page.keyboard.type('06:15 AM');
    expect(await time.inputValue()).toBe('06:15');
    // The browser reads "1/5/2026" as 12/20/0026.
    await field('LKW date (local)').focus(); await page.keyboard.type('1/5/2026');
    await expect.poll(() => field('LKW date (local)').inputValue()).toBe('2026-01-05');
    await field('LKW date (local)').fill('2026-12-24');
    const given = field('IVT administration timestamp (local)');
    await given.focus(); await page.keyboard.type('12252026'); await page.keyboard.press('Tab'); await page.keyboard.type('0116PM');
    expect(await given.inputValue()).toBe('2026-12-25T13:16');
  });

  it('neither judges nor reads out a half-typed number (accessibility 04)', async () => {
    await open({ width: 1280 }, null, 'code');
    await field('Working diagnosis').selectOption('ischemic');
    await page.evaluate(() => { window.shown = []; new MutationObserver(() => window.shown.push(document.querySelector('#tabpanel-encounter').innerText)).observe(document.querySelector('#tabpanel-encounter'), { subtree: true, childList: true, characterData: true }); });
    for (const [selector, digits] of [['#input-age', '71'], ['#input-weight', '82'], ['#input-glucose', '142']]) { await page.focus(selector); await page.keyboard.type(digits, { delay: 40 }); }
    await page.focus('#input-sbp');
    const shown = (await page.evaluate(() => window.shown)).join('\n');
    expect(shown).toContain('IVT');
    expect(shown).not.toMatch(/Pediatric|Glucose outside/);
    // A pause settles a value in place; a selection counts at once.
    await page.focus('#input-glucose'); await page.keyboard.press('Control+a'); await page.keyboard.type('45');
    await expect.poll(() => page.locator('#exam').innerText(), { timeout: 10000 }).toContain('Glucose outside 50–400 mg/dL');
    expect(await page.evaluate(() => document.activeElement.id)).toBe('input-glucose');
    await page.fill('#input-age', '15');
    expect(await page.locator('.code-stroke-strip').innerText()).toContain('Pediatric');
    // The dose of a deleted weight does not wait for the pause.
    await field('Selected IV thrombolytic').selectOption('TNK');
    expect(await page.locator('#calc-tnk').innerText()).toContain('TNK 20.5 mg');
    await page.clock.pauseAt(new Date(now + 1000));
    await page.focus('#input-weight'); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete');
    await expect.poll(() => page.locator('#calc-tnk').innerText()).not.toContain('TNK 20.5 mg');
  });

  it('keeps focus when a pressed button leaves the page (accessibility 14)', async () => {
    await open({ width: 1280 }, 'ischemic');
    await page.selectOption('#input-ct-review', 'absent');
    await page.getByRole('button', { name: /^Fill \d+ from entered values$/ }).press('Enter');
    expect(await page.evaluate(() => [document.activeElement.textContent, document.activeElement.parentElement.open])).toEqual(['Review contraindications & concerns', true]);
    await page.getByText('Consultation timer & event timeline', { exact: true }).click();
    await page.getByRole('button', { name: 'Start consultation timer' }).press('Enter');
    await page.getByRole('button', { name: 'Stop consultation timer' }).press('Enter');
    await expect.poll(() => page.evaluate(() => document.activeElement.textContent)).toBe('Consultation timing recorded');
  });

  it('marks the section on screen in the pinned bar (visual design 12)', async () => {
    await open({ width: 1440 }, 'ischemic');
    const current = () => page.locator('.encounter-section-buttons [aria-current]').allInnerTexts();
    expect(await current()).toEqual(['Context']);
    for (const [id, label] of [['handoff', 'Documentation'], ['exam', 'Examination']]) {
      await page.locator(`#${id}`).evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY - 200));
      await expect.poll(current).toEqual([label]);
    }
  });

  it('draws a box only around something to act on', async () => {
    await open({ width: 1440 }, 'ischemic');
    const boxed = () => page.evaluate(() => [...document.querySelectorAll('#tabpanel-encounter .workspace-result')].filter(node => node.checkVisibility() && getComputedStyle(node).borderTopWidth !== '0px').map(node => node.dataset.tone || 'value'));
    expect(await boxed()).not.toContain('neutral');
    await page.fill('#input-sbp', '230'); await page.fill('#input-dbp', '130');
    expect(await boxed()).toContain('caution');
    expect(await page.evaluate(() => [...document.querySelectorAll('#tabpanel-encounter *')].filter(node => getComputedStyle(node).borderTopStyle === 'dashed').length)).toBe(0);
  });
});
