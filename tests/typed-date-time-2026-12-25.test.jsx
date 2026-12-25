// Dates and times as clinicians type them, in the real browser field. The browser reads part by part: "2359" over an
// evening time became 14:35 and "1/5/2026" 12/20/0026 without a message (measured in Chromium, 2026-12-25). Expected
// values come from what the text means, not from the implementation. Synthetic values only.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readTyped } from '../src/typed-date-time.js';

const root = fileURLToPath(new URL('../', import.meta.url)), two = n => String(n).padStart(2, '0');
const US = { order: ['month', 'day', 'year'], hour12: true }, EU = { order: ['day', 'month', 'year'], hour12: false };
const value = (type, text, before, now, local = US) => readTyped(type, text, before, now, local).value;
// What stands in the field afterwards: no value keeps what the browser made of the keys.
const kept = (type, text, before, now, local) => value(type, text, before, now, local) ?? now;

describe('reading a typed time or date', () => {
  it('reads every minute of the day in 12-hour and 24-hour form, whatever the browser made of the keys', () => {
    for (let hour = 0; hour < 24; hour++) for (let minute = 0; minute < 60; minute += 1) for (const [before, now] of [['', ''], ['20:00', '14:35'], ['07:00', '10:02']]) {
      const meant = `${two(hour)}:${two(minute)}`, h = hour % 12 || 12, half = hour < 12 ? 'AM' : 'PM';
      for (const text of [`${h}:${two(minute)} ${half}`, `${two(h)}${two(minute)}${half[0].toLowerCase()}`, `${two(h)}\t${two(minute)}\t${half}`]) expect(kept('time', text, before, now), `${text} over ${before}`).toBe(meant);
      if (hour === 0 || hour > 12) for (const text of [`${two(hour)}${two(minute)}`, `${two(hour)}:${two(minute)}`]) expect(kept('time', text, before, now), `${text} over ${before}`).toBe(meant);
      expect(kept('time', `${two(hour)}${two(minute)}`, before, now, EU), `24-hour browser, ${hour}:${minute}`).toBe(meant);
    }
  });
  it('keeps the AM or PM shown when none is typed, and records nothing when none is shown', () => {
    expect(kept('time', '0615', '20:00', '18:15')).toBe('18:15');
    expect(kept('time', '1:02', '20:00', '22:02')).toBe('13:02');
    expect(kept('time', '130', '07:00', '13:00')).toBe('01:30');
    expect(kept('time', '0615', '', '')).toBe('');
  });
  it('reads every day of three years in the order of the browser, with one or two digits and either form of the year', () => {
    for (let at = Date.UTC(2025, 0, 1); at < Date.UTC(2028, 0, 1); at += 864e5) {
      const [year, month, day] = new Date(at).toISOString().slice(0, 10).split('-').map(Number), meant = `${year}-${two(month)}-${two(day)}`;
      for (const now of ['', '2026-12-26', '0026-12-20']) {
        for (const text of [`${month}/${day}/${year}`, `${month}-${day}-${year % 100}`, `${two(month)}${two(day)}${year}`, `${two(month)}${two(day)}${year % 100}`, `${month}\t${day}\t${year}`]) expect(kept('date', text, '2026-12-25', now), text).toBe(meant);
        expect(kept('date', `${day}.${month}.${year}`, '2026-12-25', now, EU)).toBe(meant);
      }
      expect(kept('datetime-local', `${month}/${day}/${year}\t2359`, '2026-12-25T20:00', '0026-12-20T14:35')).toBe(`${meant}T23:59`);
    }
  });
  it('leaves a single part to the browser, and records nothing it cannot read', () => {
    for (const [type, text, before, now] of [['time', '\t45', '20:00', '20:45'], ['time', '6', '20:00', '18:00'], ['time', 'a', '20:00', '08:00'], ['time', '', '20:00', '00:15'], ['date', '\t24', '2026-12-25', '2026-12-24'], ['date', '12/24', '2026-12-25', '2026-12-24'], ['date', '2027', '2026-12-25', '2027-12-25'], ['datetime-local', '1224', '2026-12-25T20:00', '2026-12-24T20:00']]) expect(value(type, text, before, now), `${type} ${text}`).toBeUndefined();
    for (const [type, text, now] of [['time', '2460', '14:46'], ['time', '1:2 AM', '12:00'], ['time', '23', '14:03'], ['time', '1815 AM', '06:15'], ['date', '1/5', '2026-12-25'], ['date', '2/30/2026', '2026-12-30'], ['date', '1052026', '2026-10-05'], ['date', '12\t24', '0024-12-25'], ['date', 'Dec 24 2026', '2026-11-24'], ['date', '', '0026-12-24'], ['datetime-local', '12/24 0615a', '0615-12-24T08:00']]) expect(value(type, text, '2026-12-25T20:00'.slice(...(type === 'time' ? [11] : type === 'date' ? [0, 10] : [0])), now), `${type} ${text}`).toBe('');
  });
  it('shows an entry at once only when no key can change it', () => {
    const final = (type, text, before = '', now = '') => Boolean(readTyped(type, text, before, now, US).final);
    expect(['2359', '0005', '6:15a', '12:30 PM'].map(text => final('time', text))).toEqual([true, true, true, true]);
    expect(['235', '000', '0615', '13:0'].map(text => final('time', text))).toEqual([false, false, false, false]);
    expect(['1/5/2026', '01052026'].map(text => final('date', text))).toEqual([true, true]);
    expect(['1/5/20', '010520', '1/5'].map(text => final('date', text))).toEqual([false, false, false]);
  });
});

describe('typed in the browser', () => {
  let browser, page;
  beforeAll(async () => {
    const entry = `import React from 'react'; import { createRoot } from 'react-dom/client'; import { Field } from './src/components/Field.jsx';
      const App = () => { const [state, set] = React.useState({}); window.recorded = state; return <><Field label="Other" value="" onChange={() => {}} />{['time', 'date', 'datetime-local'].map(type => <Field key={type} label={type} type={type} value={state[type] || ''} onChange={next => set(old => ({ ...old, [type]: next }))} />)}</>; };
      createRoot(document.getElementById('root')).render(<App />);`;
    const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: path.resolve(root), loader: 'jsx' }, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } });
    browser = await chromium.launch(); page = await (await browser.newContext({ locale: 'en-US' })).newPage();
    await page.setContent('<div id="root"></div>'); await page.addScriptTag({ content: outputFiles[0].text });
  }, 60000);
  afterAll(() => browser?.close());
  const field = type => page.getByLabel(type, { exact: true });
  const type = async (name, start, ...keys) => {
    await field(name).fill(''); if (start) await field(name).fill(start);
    await field('Other').focus(); await field(name).focus();
    for (const key of keys) await (/^(?:Tab|Arrow\w+|Backspace|Enter)$/.test(key) ? page.keyboard.press(key) : page.keyboard.type(key));
  };
  const leave = async () => { await field('Other').focus(); };
  const recorded = name => page.evaluate(at => window.recorded[at] || '', name);
  it('shows a 24-hour time, a time with AM or PM and a full date as soon as they are typed', async () => {
    for (const [name, start, text, meant] of [['time', '20:00', '2359', '23:59'], ['time', '20:00', '0005', '00:05'], ['time', '20:00', '2045', '20:45'], ['time', '', '2130', '21:30'], ['time', '20:00', '06:15 AM', '06:15'], ['time', '20:00', '1:02 AM', '01:02'], ['time', '07:00', '6:15 pm', '18:15'], ['date', '2026-12-25', '1/5/2026', '2026-01-05'], ['date', '', '1/05/2026', '2026-01-05'], ['date', '2026-12-25', '12242026', '2026-12-24']]) {
      await type(name, start, text);
      expect(await field(name).inputValue(), `${text} over ${start || 'nothing'}`).toBe(meant); expect(await recorded(name)).toBe(meant);
    }
  });
  it('reads the rest when the field is left or Enter is pressed', async () => {
    for (const [name, start, keys, meant] of [['date', '2026-12-25', ['1/5/26'], '2026-01-05'], ['time', '20:00', ['06', 'Tab', '15', 'Tab', 'a'], '06:15'], ['datetime-local', '', ['1/5/2026', 'Tab', '0005'], '2026-01-05T00:05'], ['datetime-local', '2026-12-25T20:00', ['12/24/2026 06:15 AM'], '2026-12-24T06:15']]) {
      await type(name, start, ...keys); await leave(); expect(await recorded(name), keys.join(' ')).toBe(meant);
    }
    await type('date', '2026-12-25', '1/5/26', 'Enter'); expect(await recorded('date')).toBe('2026-01-05');
  });
  it('leaves the parts, the arrow keys, corrections and a second entry to work as before', async () => {
    for (const [name, start, keys, meant] of [['time', '20:00', ['Tab', '45'], '20:45'], ['time', '20:00', ['ArrowUp'], '21:00'], ['time', '20:00', ['2359', '0615', 'a'], '06:15'], ['time', '20:00', ['0615a', 'p'], '18:15'], ['date', '2026-12-25', ['Tab', '24'], '2026-12-24'], ['date', '2026-12-25', ['ArrowRight', 'ArrowRight', '2027'], '2027-12-25']]) {
      await type(name, start, ...keys); await leave(); expect(await recorded(name), keys.join(' ')).toBe(meant);
    }
  });
  it('records nothing and says so when the entry cannot be read', async () => {
    for (const [name, start, text, message] of [['time', '20:00', '1:2 AM', 'Not recorded: enter hours, minutes and AM or PM.'], ['time', '', '0615', 'Not recorded: enter hours, minutes and AM or PM.'], ['date', '2026-12-25', '1/5', 'Not recorded: enter month, day and year.']]) {
      await type(name, start, text); await leave(); expect(await recorded(name), text).toBe('');
      expect(await page.getByRole('alert').innerText(), text).toBe(message);
      await field(name).fill(name === 'time' ? '08:00' : '2026-12-24'); expect(await page.getByRole('alert').count()).toBe(0);
    }
  });
});
