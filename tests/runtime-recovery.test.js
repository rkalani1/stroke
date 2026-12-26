import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('function showRuntimeNotice');
const source = html.slice(start, html.indexOf('</script>', start));

function fixture() {
  const nodes = new Map();
  let reloads = 0, clears = 0;
  const body = { children: [], appendChild(node) { this.children.push(node); if (node.id) nodes.set(node.id, node); } };
  const document = {
    body, getElementById: id => nodes.get(id),
    createElement: tag => ({ tag, style: {}, children: [], events: {},
      setAttribute(key, value) { this[key] = value; },
      appendChild(child) { this.children.push(child); },
      addEventListener(name, action) { this.events[name] = action; }
    })
  };
  // The page also listens in the capture phase, for a file that never arrives.
  const listeners = {};
  const window = { location: { reload() { reloads++; } }, strokeAppStorage: { clearAppStorage() { clears++; } },
    addEventListener(name, action) { listeners[name] = action; } };
  const context = { window, document, console: { error() {} } };
  for (const key of ['localStorage', 'sessionStorage']) Object.defineProperty(context, key, { get() { throw Error('Storage must not be touched during error recovery'); } });
  vm.runInNewContext(source, context);
  return { window, body, listeners, get reloads() { return reloads; }, get clears() { return clears; } };
}

describe('non-destructive runtime error recovery', () => {
  it.each(['undefined value', 'handler is not a function', 'unexpected failure'])('preserves an active encounter after %s', message => {
    const f = fixture();
    expect(() => f.window.onerror(message)).not.toThrow();
    expect(f.reloads).toBe(0);
    expect(f.clears).toBe(0);
    expect(f.body.children[0].role).toBe('alert');
    expect(f.body.children[0].children[0].textContent).toContain('unsaved inputs will be lost');
  });
  it('says the app could not finish loading when a file of the first load fails', () => {
    const f = fixture();
    expect(typeof f.listeners.error).toBe('function');
    f.listeners.error({ target: { tagName: 'SCRIPT', src: 'chunks/chunk-ABCDEFGH.js' } });
    expect(f.reloads).toBe(0);
    expect(f.clears).toBe(0);
    expect(f.body.children[0].role).toBe('alert');
    expect(f.body.children[0].children[0].textContent).toContain('could not finish loading');
  });
  it('ignores an error that did not come from an element', () => {
    const f = fixture();
    f.listeners.error({ target: f.window });
    f.listeners.error({});
    expect(f.body.children).toHaveLength(0);
  });
  it('deduplicates repeated errors and reloads only after the explicit action', () => {
    const f = fixture();
    f.window.onerror('undefined'); f.window.onerror('undefined');
    expect(f.body.children).toHaveLength(1);
    expect(f.reloads).toBe(0);
    f.body.children[0].children[1].events.click();
    expect(f.reloads).toBe(1);
    expect(f.clears).toBe(0);
  });
});
