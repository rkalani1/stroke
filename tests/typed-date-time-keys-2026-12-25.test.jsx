// Key sequences in the real field that stored a wrong time or date without a message, or lost a right one, when typed
// entries were first read as a whole (found with an oracle written from what the keys mean, 2026-12-25). Synthetic values only.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readTyped } from '../src/typed-date-time.js';

const root = fileURLToPath(new URL('../', import.meta.url)), open = [];
let script;
const launch = async lang => {
  const browser = await chromium.launch({ args: [`--lang=${lang}`], env: { ...process.env, LANGUAGE: lang.replace('-', '_') } }); open.push(browser);
  const page = await (await browser.newContext({ locale: 'en-US' })).newPage();
  await page.setContent('<div id="root"></div>'); await page.addScriptTag({ content: script }); return page;
};
const field = (page, type) => page.getByLabel(type, { exact: true });
// Types the keys over the start value, leaves the field and returns what is recorded.
const enter = async (page, name, start, ...keys) => {
  await field(page, name).fill(''); if (start) await field(page, name).fill(start);
  await field(page, 'Other').focus(); await field(page, name).focus();
  for (const key of keys) await (/^(?:(?:Shift\+)?Tab|Arrow\w+|Backspace|Delete|Enter|Space)$/.test(key) ? page.keyboard.press(key) : page.keyboard.type(key));
  await field(page, 'Other').focus();
  return page.evaluate(at => window.recorded[at] || '', name);
};
beforeAll(async () => {
  const contents = `import React from 'react'; import { createRoot } from 'react-dom/client'; import { Field } from './src/components/Field.jsx';
    const App = () => { const [state, set] = React.useState({}); window.recorded = state; window.record = (type, value) => set(old => ({ ...old, [type]: value })); return <><Field label="Other" value="" onChange={() => {}} />{['time', 'date', 'datetime-local'].map(type => <Field key={type} label={type} type={type} value={state[type] || ''} onChange={next => { (window.handed ??= []).push(next); window.record(type, next); }} />)}</>; };
    createRoot(document.getElementById('root')).render(<App />);`;
  script = (await build({ stdin: { contents, resolveDir: path.resolve(root), loader: 'jsx' }, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } })).outputFiles[0].text;
}, 60000);
afterAll(() => Promise.all(open.map(browser => browser.close())));

describe('keys in a US browser', () => {
  let page;
  beforeAll(async () => { page = await launch('en-US'); }, 60000);
  it('does not bring an earlier entry back when the field is clicked after "Now"', async () => {
    for (const [name, typed, now] of [['time', '0615a', '11:42'], ['date', '12/20/2026', '2026-12-25']]) {
      await enter(page, name, '', typed); await page.evaluate(([type, value]) => window.record(type, value), [name, now]);
      await field(page, name).click({ position: { x: 8, y: 8 } }); await field(page, 'Other').focus();
      expect(await page.evaluate(at => window.recorded[at], name), name).toBe(now);
    }
  });
  it('keeps what the field shows when parts are typed one after the other', async () => {
    for (const [name, start, keys, meant] of [['date', '2026-12-25', ['Tab', '05', '2026'], '2026-12-05'], ['date', '2026-12-25', ['Tab', '24', '2026'], '2026-12-24'], ['date', '2026-12-25', ['9', '1'], '2026-09-01'],
      ['datetime-local', '2026-12-25T20:45', ['Tab', 'Tab', '2025'], '2025-12-25T20:45'], ['datetime-local', '2026-12-25T20:45', ['Tab', 'Tab', 'Delete', '2025'], '2025-12-25T20:45'], ['datetime-local', '2026-12-25T20:45', ['Tab', '14', '2026'], '2026-12-14T20:45'], ['datetime-local', '2026-12-25T20:45', ['Tab', 'Tab', '12242026'], '2026-12-24T20:45'],
      ['time', '20:45', ['6', 'Tab', 'a'], '06:45'], ['time', '20:45', ['Tab', '10', 'a'], '08:10'], ['time', '', ['07', 'ArrowLeft', 'Tab', '15', 'p'], '19:15']]) expect(await enter(page, name, start, ...keys), `${name} ${keys.join(' ')}`).toBe(meant);
  });
  it('reads a time with seconds, a repeated entry and a time typed from the date on', async () => {
    for (const [name, start, keys, meant] of [['time', '20:45', ['18:15:32'], '18:15'], ['time', '20:45', ['181500'], '18:15'], ['time', '20:45', ['13300'], '13:30'], ['time', '', ['18155'], '18:15'], ['time', '07:10', ['13111'], '13:11'], ['time', '20:45', ['0615aa'], '06:15'], ['time', '20:45', ['2359', '0715a'], '07:15'], ['time', '20:45', ['1815', '0715'], '19:15'], ['date', '2026-12-25', ['12/24/20266'], '2026-12-24'], ['date', '2026-12-25', ['12/24/2026', '1/5/2026'], '2026-01-05'], ['datetime-local', '2026-12-25T20:45', ['12/24/2026 1224'], '2026-12-24T12:24'], ['datetime-local', '2026-12-25T20:45', ['12/24/2026', 'Tab', '13300'], '2026-12-24T13:30'], ['time', '20:45', ['0615p', '0615'], '18:15'], ['time', '20:45', ['0615a', 'p'], '18:15'], ['date', '2026-12-25', ['1/5/26', 'Enter', '1/6/26'], '2026-01-06'],
      ['datetime-local', '2026-12-25T20:45', ['0615a'], '2026-12-25T06:15'], ['datetime-local', '2026-12-25T20:45', ['2359'], '2026-12-25T23:59'], ['datetime-local', '2026-12-25T20:45', ['Tab', 'Tab', 'Tab', '2026'], '2026-12-25T20:26'], ['datetime-local', '', ['2026-12-24T06:15a'], '2026-12-24T06:15']]) expect(await enter(page, name, start, ...keys), `${name} ${keys.join(' ')}`).toBe(meant);
  });
  it('never hands on a value that is no date and time', async () => {
    await page.evaluate(() => { window.handed = []; });
    expect(await enter(page, 'datetime-local', '2026-12-25T20:45', 'Tab', '12/24/2026')).toBe('2026-12-24T20:45');
    expect((await page.evaluate(() => window.handed)).filter(value => value && !/^\d{4,6}-\d\d-\d\dT\d\d:\d\d$/.test(value))).toEqual([]);
  });
  it('records nothing and says so when the browser stored something else than was typed', async () => {
    for (const [name, start, ...keys] of [['time', '07:10', '045'], ['time', '20:45', '06:15 AM PST'], ['date', '2026-12-25', '1/11'], ['date', '2026-12-01', '1/1'],
      ['time', '12:00', '12', '5'], ['time', '20:45', '115'], ['datetime-local', '2026-01-11T01:01', '10', '9'], ['date', '', '6', 'Tab', '2025'], ['date', '2026-12-25', '1/5', 'ArrowLeft'], ['date', '2026-12-25', '1/5', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab'], ['date', '', 'Tab', '09', '2026']]) {
      expect(await enter(page, name, start, ...keys), `${name} ${keys.join(' ')}`).toBe('');
      expect(await page.getByRole('alert').innerText(), `${name} ${keys.join(' ')}`).toMatch(/^Not recorded: enter /);
      await field(page, name).fill({ time: '08:00', date: '2026-12-24', 'datetime-local': '2026-12-24T08:00' }[name]);
    }
  });
  it('leaves the space key to the picker button and takes it inside an entry', async () => {
    await page.evaluate(() => addEventListener('keydown', event => { window.taken = event.defaultPrevented; }));
    const space = async (...keys) => { await field(page, 'time').fill('20:45'); await field(page, 'Other').focus(); await field(page, 'time').focus(); for (const key of keys) await (key === 'Tab' ? page.keyboard.press(key) : page.keyboard.type(key)); await page.keyboard.press('Space'); const taken = await page.evaluate(() => window.taken); await page.keyboard.press('Escape'); return taken; };
    expect(await space('06:15')).toBe(true); expect(await space('Tab', 'Tab', 'Tab')).toBe(false);
  });
});

describe('the order and the clock the field itself shows', () => {
  it('reads day before month and a 24-hour clock where the field shows them, whatever the language of the page', async () => {
    const page = await launch('en-GB');
    expect(await page.evaluate(() => new Intl.DateTimeFormat().format(new Date(2026, 11, 24)))).toBe('12/24/2026');
    for (const [name, start, text, meant] of [['date', '', '05/01/2026', '2026-01-05'], ['date', '2026-12-25', '5/1/2026', '2026-01-05'], ['date', '2026-12-25', '24122026', '2026-12-24'], ['time', '20:00', '130', ''], ['time', '20:00', '1:02', '01:02'], ['time', '', '0615', '06:15'], ['time', '07:00', '6:15 PM', '18:15']]) expect(await enter(page, name, start, text), text).toBe(meant);
  }, 60000);
});

describe('reading, without a browser', () => {
  const US = { order: ['month', 'day', 'year'], hour12: true }, EU = { order: ['day', 'month', 'year'], hour12: false };
  it('takes the value of the browser only where its parts hold the numbers in the order typed', () => {
    for (const [type, text, before, now, local, value] of [['date', '1/11', '2026-12-25', '2026-11-01', US, ''], ['date', '11/1', '2026-12-25', '2026-11-01', US, undefined], ['date', '1/1', '2026-01-05', '2026-01-11', EU, ''], ['date', '122', '2026-11-05', '2026-12-02', US, ''], ['date', '28\t1', '2026-12-25', '2026-01-28', EU, undefined],
      ['date', '052026', '2026-12-25', '2026-12-05', US, undefined], ['date', '052026', '2026-12-25', '0026-05-20', US, '2026-05-20'], ['datetime-local', '2026', '2026-12-25T20:45', '2026-12-25T20:45', US, undefined], ['datetime-local', '2026', '2026-12-25T20:45', '2026-12-25T14:02', US, '2026-12-25T20:26'], ['time', '6am', '07:45', '06:45', US, '06:00'], ['time', '10a', '07:45', '07:10', US, undefined], ['time', '6\ta', '20:45', '06:45', US, undefined]]) expect(readTyped(type, text, before, now, local).value, `${type} ${text} over ${before}`).toBe(value);
    expect(readTyped('datetime-local', '2026', '2026-12-25T20:45', '0202-12-25T20:45', US).final).toBeFalsy();
  });
});
