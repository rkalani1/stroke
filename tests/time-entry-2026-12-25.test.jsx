// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

// Real keystrokes in a US 12-hour time field (synthetic entries only). fill() sets a value directly and cannot show what
// a typed "0615AM" does.
let browser, script;
beforeAll(async () => {
  const bundled = await build({ bundle: true, write: false, format: 'iife', platform: 'browser', stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { flushSync } from 'react-dom';
    import Encounter from './src/Encounter.jsx';
    import { newEncounter, updateEncounter } from './src/workspace-state.js';
    const root = createRoot(document.getElementById('root'));
    window.state = newEncounter(); window.state.note.diagnosisCategory = 'ischemic';
    const update = patch => { window.state = updateEncounter(window.state, patch); render(); };
    function render() { flushSync(() => root.render(<Encounter state={window.state} update={update} now={Date.now()} onGenerate={() => {}} onCopy={() => {}} onNew={() => {}} />)); }
    render();
  ` } });
  script = bundled.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 60000);
afterAll(async () => { await browser?.close(); });

// 20:00 in Los Angeles on October 1.
const evening = async run => {
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'America/Los_Angeles' });
  try {
    await page.setContent('<div id="root"></div>');
    await page.evaluate(() => { Date.now = () => Date.parse('2026-10-02T03:00:30Z'); });
    await page.addScriptTag({ content: script });
    await run(page, page.getByLabel('LKW time (local)', { exact: true }));
  } finally { await page.close(); }
};
const note = (page, key) => page.evaluate(name => window.state.note[name], key);

describe('typed event times', () => {
  it.each([['0615AM', '06:15'], ['0615a', '06:15'], ['06:15AM', '06:15'], ['1105AM', '11:05'], ['0730PM', '19:30']])('typing %s over the current time records %s', async (typed, recorded) => {
    await evening(async (page, time) => {
      await page.getByRole('button', { name: 'Set LKW to now', exact: true }).click();
      expect(await note(page, 'lkwTime')).toBe('20:00:30');
      await time.focus(); await page.keyboard.type(typed, { delay: 20 });
      expect(await time.inputValue()).toBe(recorded);
      expect(await note(page, 'lkwTime')).toBe(recorded);
    });
  }, 30000);
  it('records a complete time typed into an empty field, and says when AM or PM is missing', async () => {
    await evening(async (page, time) => {
      const hint = page.getByText('Time incomplete; not recorded. Enter hours, minutes and AM or PM.', { exact: true });
      await time.focus(); await page.keyboard.type('0615', { delay: 20 });
      expect(await hint.count()).toBe(0);
      await time.blur();
      expect(await note(page, 'lkwTime')).toBe('');
      expect(await hint.getAttribute('role')).toBe('alert');
      expect(await time.getAttribute('aria-invalid')).toBe('true');
      expect(await time.getAttribute('aria-describedby')).toBe(await hint.getAttribute('id'));
      await time.focus(); await page.keyboard.type('0615AM', { delay: 20 }); await time.blur();
      expect(await note(page, 'lkwTime')).toBe('06:15');
      expect(await hint.count()).toBe(0);
    });
  }, 30000);
  it('keeps AM and PM in the timeline fields too', async () => {
    await evening(async page => {
      await page.getByText('Consultation timer & event timeline', { exact: true }).click();
      const arrival = page.getByLabel('ED arrival (local)', { exact: true });
      await page.getByRole('button', { name: 'Set ED arrival to now', exact: true }).click();
      expect(await arrival.inputValue()).toBe('2026-10-01T20:00');
      await arrival.focus(); await page.keyboard.type('10012026', { delay: 20 }); await page.keyboard.press('Tab'); await page.keyboard.type('0820AM', { delay: 20 });
      expect(await arrival.inputValue()).toBe('2026-10-01T08:20');
    });
  }, 30000);
});
