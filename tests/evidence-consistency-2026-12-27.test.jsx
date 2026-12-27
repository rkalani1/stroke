// Evidence surface consistency, 2026-12-27 (STR-10, STR-15, STR-02, STR-19).
// Each rule is stated over the whole Evidence corpus and scans for the forms the app does NOT use, rather than
// pinning one string, so a later record cannot reintroduce a second form:
//   - a Copy button names its record exactly once, even when the title itself ends in the word "evidence";
//   - a checked date reads as prose on screen, with the stored ISO value in a <time dateTime>, as Trials does;
//   - displayed reference text writes a comparator with ≥ or ≤, a product with a multiplication sign, and the
//     AF stroke-risk score with subscripts, matching the form the rest of the app uses;
//   - an app-authored cohort size of four digits or more carries a thousands separator.
// The DOM half builds Reference.jsx from source and opens every card in Chromium, like tests/reference-dom.test.jsx.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { longDates } from '../src/components/trial-display.js';
import { readClinicalReference } from '../scripts/reference-data.mjs';

const data = readClinicalReference();
const records = [...data.topics, ...data.studies];
const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/;

// Search keywords, engine identifiers and links are never read aloud or printed on a card.
const UNDISPLAYED = new Set(['keywords', 'aliases', 'fn', 'id', 'relatedTopic', 'url', 'href']);
function displayedStrings(value, key = '', into = []) {
  if (UNDISPLAYED.has(key)) return into;
  if (typeof value === 'string') into.push(value);
  else if (Array.isArray(value)) value.forEach(item => displayedStrings(item, key, into));
  else if (value && typeof value === 'object') for (const [name, item] of Object.entries(value)) displayedStrings(item, name, into);
  return into;
}
const displayed = records.flatMap(record => displayedStrings(record).map(text => [record.id, text]));
const offenders = pattern => displayed.filter(([, text]) => pattern.test(text)).map(([id, text]) => `${id}: ${text.slice(0, 120)}`);

describe('Evidence writes one form of each bound and name (STR-02)', () => {
  it('writes every comparator in the Unicode form the rest of the corpus uses', () => {
    // "INR >= 2.0" next to "INR ≥2.0" in the same card reads as two thresholds, not one.
    expect(offenders(/(?:^|[^-!<>=])[<>]=/)).toEqual([]);
    // And one spacing: the corpus sets a comparator against its number ("INR ≥2.0"), never apart from it.
    expect(offenders(/[≥≤]\s+\d/)).toEqual([]);
    expect(displayed.reduce((total, [, text]) => total + (text.match(/[≥≤]/g) || []).length, 0)).toBeGreaterThan(300);
  });

  it('writes a product between two numbers with a multiplication sign', () => {
    // "2 x 2.5 g" invites a reader to parse the x as a letter rather than "two doses of 2.5 g".
    expect(offenders(/\d\s*x\s*\d/)).toEqual([]);
    expect(offenders(/\d\s*×\s*\d/).length).toBeGreaterThan(0);
  });

  it('writes the AF stroke-risk score with subscripts wherever it is displayed', () => {
    expect(offenders(/CHA2DS2/)).toEqual([]);
    expect(offenders(/CHA₂DS₂-VASc/).length).toBeGreaterThan(10);
  });
});

describe('Evidence prints a cohort size with a thousands separator (STR-19)', () => {
  it('separates every four-digit-or-longer cohort size', () => {
    const noun = '(?:patients?|participants?|adults?|people|subjects?|individuals?|cases?|women|men|children|infants)';
    const bare = new RegExp(`(?<![\\d,])\\d{4,}\\s+(?:\\w+\\s+){0,2}${noun}\\b(?!-)`);
    expect(offenders(bare)).toEqual([]);
    expect(offenders(new RegExp(`\\d,\\d{3}\\s+(?:\\w+\\s+){0,2}${noun}\\b(?!-)`)).length).toBeGreaterThan(50);
  });
});

describe('Evidence card chrome in the browser', () => {
  let browser, script;
  beforeAll(async () => {
    script = (await build({ bundle: true, write: false, format: 'iife', stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React from 'react'; import { createRoot } from 'react-dom/client'; import { flushSync } from 'react-dom'; import Reference from './src/Reference.jsx';
      const root = createRoot(document.getElementById('root')); window.renderReference = () => flushSync(() => root.render(<Reference version="test" />));
    ` } })).outputFiles[0].text;
    browser = await chromium.launch({ headless: true });
  }, 60000);
  afterAll(async () => { await browser?.close(); });

  // Every card open at once, so each rule is checked against all 208 records rather than a chosen few.
  async function everyCard() {
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.setContent('<div id="root"></div>');
    await page.evaluate(envelope => { window.fetch = async () => ({ ok: true, json: async () => envelope }); },
      { _meta: { appVersion: 'test', schemaVersion: '2.0.0' }, data });
    await page.addScriptTag({ content: script });
    await page.evaluate(() => window.renderReference());
    await page.getByLabel('Find a clinical question').waitFor();
    await page.locator('.reference-group > .reference-card').evaluateAll(cards => cards.forEach(card => { card.open = true; }));
    await page.waitForFunction(count => document.querySelectorAll('[data-reference-id]').length === count, records.length);
    await page.locator('[data-reference-id] [data-reference-id]').evaluateAll(cards => cards.forEach(card => { card.open = true; }));
    await page.waitForFunction(count => document.querySelectorAll('.reference-body').length === count, records.length);
    return page;
  }

  it('names each record once on its Copy button (STR-10)', async () => {
    // Three titles already end in the word "evidence"; the suffix must not repeat it.
    const ending = records.filter(record => /\bevidence$/i.test(record.title));
    expect(ending.length).toBeGreaterThan(0);
    const page = await everyCard();
    try {
      const names = await page.locator('[data-reference-id] > .reference-body > button.workspace-secondary-action')
        .evaluateAll(buttons => buttons.map(button => [button.closest('[data-reference-id]').dataset.referenceId, button.textContent.replace(/\s+/g, ' ').trim()]));
      expect(names).toHaveLength(records.length);
      const doubled = names.filter(([, name]) => /\b(\w+) \1\b/i.test(name));
      expect(doubled).toEqual([]);
      const expected = Object.fromEntries(records.map(record => [record.id, /\bevidence$/i.test(record.title) ? `Copy ${record.title}` : `Copy ${record.title} evidence`]));
      expect(Object.fromEntries(names)).toEqual(expected);
      // The name still distinguishes the button from its neighbours in the same card.
      expect(await page.getByRole('button', { name: `Copy ${records.find(record => record.id === 'hermes').title}`, exact: true }).count()).toBe(1);
    } finally { await page.close(); }
  }, 120000);

  it('shows every checked date as prose and keeps the ISO value machine-readable (STR-15)', async () => {
    const page = await everyCard();
    try {
      const lines = await page.locator('[data-reference-id] > .reference-body > .reference-checked')
        .evaluateAll(nodes => nodes.map(node => [node.closest('[data-reference-id]').dataset.referenceId, node.textContent.trim(), node.querySelector('time')?.getAttribute('datetime') || null]));
      expect(lines).toHaveLength(records.length);
      for (const [id, text, iso] of lines) {
        const record = records.find(item => item.id === id);
        const latest = record.sources.map(source => source.checkedAt).sort().at(-1);
        expect([id, iso]).toEqual([id, latest]);
        expect([id, text]).toEqual([id, `Sources checked through ${longDates(latest)}`]);
      }
      // Provenance, read in the order the sources are stored: the app's own words carry long dates, while a
      // published source title keeps its own wording (two titles name a date the journal published online).
      const provenance = await page.locator('[data-reference-id]').evaluateAll(cards => cards.map(card => [
        card.dataset.referenceId,
        [...card.querySelectorAll(':scope > .reference-body > .reference-sources .reference-provenance > ul > li')].map(item => ({
          iso: item.querySelector('time')?.getAttribute('datetime') || null,
          written: item.textContent.replace(item.querySelector('span').textContent, '').trim()
        }))
      ]));
      expect(provenance).toHaveLength(records.length);
      for (const [id, items] of provenance) {
        const sources = records.find(record => record.id === id).sources;
        expect([id, items.length]).toEqual([id, sources.length]);
        expect([id, items.map(item => item.iso)]).toEqual([id, sources.map(source => source.checkedAt)]);
        expect([id, items.map(item => ISO_DATE.test(item.written))]).toEqual([id, sources.map(() => false)]);
        expect([id, items.map(item => item.written)]).toEqual([id, sources.map(source => `— checked ${longDates(source.checkedAt)}. ${longDates(source.access)}`)]);
      }
    } finally { await page.close(); }
  }, 120000);
});
