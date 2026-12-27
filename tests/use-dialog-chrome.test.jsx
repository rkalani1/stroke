// src/components/use-dialog-chrome.js driven in Chromium.
//
// The hook is the whole modal contract (Escape-to-close, the Tab trap, body-scroll
// lock, focus restore) for the two portalled sheets that are not native <dialog>
// elements: TrialDetailsModal in src/components/TrialScreener.jsx and
// AddToHomeScreenSheet in src/components/InstallAppButton.jsx. The scrim behind them
// is neither inert nor aria-hidden, so the trap is the only thing keeping keyboard
// focus out of the page underneath.
//
// This file used to assert on copies of the hook's logic pasted into the test body
// and on three literal strings grepped out of the source, so the whole hook body
// could be deleted with all eight cases still green (UNCOV-2). Every case here
// mounts a component that calls the real hook and drives it with real key presses.
// react-dom/server cannot run effects, so this uses the repo's esbuild + Playwright
// harness (the pattern in tests/reference-dom.test.jsx) rather than a DOM shim.
import { afterAll, beforeAll, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

let browser, script, page;

beforeAll(async () => {
  script = (await build({
    bundle: true, write: false, format: 'iife', target: 'es2020',
    stdin: {
      resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'jsx', contents: `
      import React, { useRef } from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      import { useDialogChrome } from './src/components/use-dialog-chrome.js';

      // Mirrors the two real sheets: a dialog node holding a Close button and an
      // optional registry link, portalled beside a page the scrim does not inert.
      function Sheet({ options, handler }) {
        const dialogRef = useRef(null), closeRef = useRef(null);
        useDialogChrome({
          dialogRef,
          initialFocusRef: options.initialFocus ? closeRef : undefined,
          onClose: () => window.closeCalls.push(handler)
        });
        const close = <button key="close" ref={closeRef} id="close" type="button">Close</button>;
        const link = <a key="link" id="link" href="https://registry.test/nct">NCT00000000</a>;
        const scroll = options.scrollable ? { overflowY: 'auto', maxHeight: '120px' } : undefined;
        return <div ref={dialogRef} id="dialog" role="dialog" aria-modal="true" tabIndex={options.dialogTabIndex} style={scroll}>
          {options.linkFirst ? [link, close] : [close, options.withLink === false ? null : link]}
          {options.scrollable && <div key="tall" style={{ height: '900px' }}>Long source profile</div>}
        </div>;
      }

      const host = document.getElementById('sheet');
      const root = createRoot(host);
      window.closeCalls = [];
      window.mount = (options = {}, handler = 'first') => flushSync(() => root.render(<Sheet options={options} handler={handler} />));
      window.rerender = (options, handler) => flushSync(() => root.render(<Sheet options={options} handler={handler} />));
      window.unmount = () => flushSync(() => root.render(null));
      window.activeId = () => (document.activeElement === document.body ? 'body' : document.activeElement.id || document.activeElement.tagName);
      `
    }
  })).outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 60000);
afterAll(async () => { await browser?.close(); });
afterEach(async () => { await page?.close(); page = null; });

// A page with something to scroll and something to focus behind the sheet, and a
// non-default body overflow so "restore" has to put the original value back rather
// than clear the property.
async function openPage() {
  page = await browser.newPage();
  await page.setViewportSize({ width: 800, height: 400 });
  // #after follows the sheet in DOM order: a Tab from it would natively leave the
  // document, so landing on #close can only be the trap pulling focus back.
  await page.setContent('<body style="overflow:scroll"><button id="trigger" type="button">Open</button><a id="behind" href="https://page.test/">Behind the scrim</a><div style="height:3000px"></div><div id="sheet"></div><a id="after" href="https://page.test/after">After the sheet</a></body>');
  await page.addScriptTag({ content: script });
  return page;
}
const mount = (options = {}) => page.evaluate(o => window.mount(o), options);
const activeId = () => page.evaluate(() => window.activeId());

describe('useDialogChrome in a real DOM', { timeout: 30000 }, () => {
  it('focuses initialFocusRef on open, and the first focusable in DOM order without one', async () => {
    await openPage();
    await mount({ initialFocus: true, linkFirst: true });
    expect(await activeId()).toBe('close'); // the ref wins over the link that precedes it
    await page.evaluate(() => window.unmount());
    await mount({ linkFirst: true });
    expect(await activeId()).toBe('link'); // no ref: first match of the focusable selector
  });

  it('closes on Escape, through the latest onClose rather than the one the effect saw', async () => {
    await openPage();
    await mount({ initialFocus: true });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.closeCalls)).toEqual(['first']);
    // A parent re-render hands the hook a new inline arrow (the app re-renders on a
    // 15-second clock); Escape must reach that one, not the captured first.
    await page.evaluate(() => window.rerender({ initialFocus: true }, 'latest'));
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.closeCalls)).toEqual(['first', 'latest']);
  });

  it('does not re-run the effect on a re-render, so focus is left where the user put it', async () => {
    await openPage();
    await mount({ initialFocus: true });
    await page.keyboard.press('Tab');
    expect(await activeId()).toBe('link');
    await page.evaluate(() => window.rerender({ initialFocus: true }, 'second'));
    expect(await activeId()).toBe('link'); // a re-run would have forced focus back to Close
  });

  it('wraps Tab at the last control and Shift+Tab at the first, instead of leaving the dialog', async () => {
    await openPage();
    await mount({ initialFocus: true });
    expect(await activeId()).toBe('close');
    await page.keyboard.press('Tab');
    expect(await activeId()).toBe('link');
    await page.keyboard.press('Tab');
    expect(await activeId()).toBe('close'); // wrapped, not out to #behind
    await page.keyboard.press('Shift+Tab');
    expect(await activeId()).toBe('link'); // wrapped backwards
    // A longer walk never reaches anything on the page behind the scrim.
    const visited = [];
    for (let i = 0; i < 8; i += 1) { await page.keyboard.press('Tab'); visited.push(await activeId()); }
    expect([...new Set(visited)].sort()).toEqual(['close', 'link']);
  });

  it('pulls focus back when it starts outside the dialog', async () => {
    await openPage();
    await mount({ initialFocus: true });
    for (const outside of ['behind', 'after']) {
      await page.evaluate(id => document.getElementById(id).focus(), outside);
      expect(await activeId()).toBe(outside);
      await page.keyboard.press('Tab');
      expect(await activeId()).toBe('close'); // back to the first control, not on through the page
    }
  });

  // UNCOV-3: the trap's ring is node.querySelectorAll(FOCUSABLE), which by definition
  // excludes the node itself, so tabIndex={0} on the dialog (InstallAppButton.jsx)
  // is not a focus stop. Keyboard scrolling does not depend on one: the browser
  // scrolls the focused element's scrollable ancestor.
  it('does not make the dialog container itself a focus stop, even with tabindex="0"', async () => {
    await openPage();
    await mount({ initialFocus: true, dialogTabIndex: 0 });
    expect(await page.locator('#dialog').getAttribute('tabindex')).toBe('0');
    const visited = [];
    for (let i = 0; i < 6; i += 1) { await page.keyboard.press('Tab'); visited.push(await activeId()); }
    expect(visited).not.toContain('dialog');
    expect([...new Set(visited)].sort()).toEqual(['close', 'link']);
  });

  it('leaves a locked sheet scrollable from the keyboard without a focus stop on it', async () => {
    await openPage();
    await mount({ initialFocus: true, scrollable: true, dialogTabIndex: 0 });
    expect(await activeId()).toBe('close');
    const top = () => page.evaluate(() => document.getElementById('dialog').scrollTop);
    expect(await top()).toBe(0);
    await page.keyboard.press('ArrowDown');
    await expect.poll(top).toBeGreaterThan(0); // the focused control's scrollable ancestor
    await page.keyboard.press('End');
    const end = await top();
    expect(end).toBeGreaterThan(0);
    // Body scroll is still locked while the sheet scrolls on its own.
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    expect(await activeId()).toBe('close'); // never moved to the container
  });

  it('locks body scroll on open and restores the original values on unmount', async () => {
    await openPage();
    const bodyStyle = () => page.evaluate(() => ({
      overflow: document.body.style.overflow,
      paddingRight: document.body.style.paddingRight,
      scrollbarWidth: window.innerWidth - document.documentElement.clientWidth
    }));
    const before = await bodyStyle();
    expect(before.overflow).toBe('scroll');
    await mount({ initialFocus: true });
    const locked = await bodyStyle();
    expect(locked.overflow).toBe('hidden');
    // Padding compensates only for a scrollbar that actually took width (headless
    // Chromium can report overlay scrollbars at 0).
    if (before.scrollbarWidth > 0) expect(locked.paddingRight).toBe(`${before.scrollbarWidth}px`);
    await page.evaluate(() => window.unmount());
    const after = await bodyStyle();
    expect(after.overflow).toBe('scroll'); // the original value, not cleared
    expect(after.paddingRight).toBe(before.paddingRight);
  });

  it('returns focus to whatever was focused before the sheet opened', async () => {
    await openPage();
    await page.evaluate(() => document.getElementById('trigger').focus());
    await mount({ initialFocus: true });
    expect(await activeId()).toBe('close');
    await page.evaluate(() => window.unmount());
    expect(await activeId()).toBe('trigger');
  });

  it('keeps Escape and the lock scoped to one open sheet: both are gone after unmount', async () => {
    await openPage();
    await mount({ initialFocus: true });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.closeCalls)).toEqual(['first']); // live while open
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await page.evaluate(() => window.unmount());
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.closeCalls)).toEqual(['first']); // listener removed
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('scroll');
  });
});
