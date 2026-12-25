// lint:tokens rejects a var() or a ramp class whose token does not exist. The browser drops such a colour without
// an error, so nothing else would notice a use that outlives its token.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
let fixture;
const write = (file, text) => writeFileSync(path.join(fixture, file), text);
const lint = () => {
  const run = spawnSync(process.execPath, ['scripts/lint-tokens.mjs'], { cwd: fixture, encoding: 'utf8' });
  return { status: run.status, found: run.stderr.split('\n').slice(1).filter(Boolean).map(line => line.trim().replace(/\s+/g, ' ')) };
};
beforeAll(() => {
  fixture = mkdtempSync(path.join(tmpdir(), 'stroke-lint-tokens-'));
  for (const folder of ['scripts', 'src/design']) mkdirSync(path.join(fixture, folder), { recursive: true });
  for (const file of ['scripts/lint-tokens.mjs', 'tailwind.config.js', 'src/design/tokens.css']) copyFileSync(path.join(root, file), path.join(fixture, file));
  for (const file of ['index.html', 'offline.html']) write(file, '<style>body { color: var(--ink); }</style>');
});
afterAll(() => rmSync(fixture, { recursive: true, force: true }));

describe('lint:tokens', { timeout: 30000 }, () => {
  it('accepts declared tokens, ramp steps in the config and a component property beside its rules', () => {
    write('src/Card.jsx', 'export const Card = () => <p className="bg-crit-50 dark:text-warn-300 border-cobalt-200" style={{ top: "var(--header-h, 0px)" }} />;');
    write('src/design/shell.css', '.card { --inset: 4px; padding: var(--inset); color: rgb(var(--c-ink)); }');
    expect(lint()).toEqual({ status: 0, found: [] });
  });

  it('names each token and ramp step that does not exist, in markup, stylesheets and inline styles', () => {
    write('src/Card.jsx', 'export const Card = () => <p className="bg-crit-550 dark:text-warn-1000" style={{ color: "var(--no-such-ink)" }} />;');
    write('src/design/shell.css', '.card { color: rgb(var(--c-no-such)); }');
    write('offline.html', '<style>body { color: var(--no-such-page); }</style>');
    const { status, found } = lint();
    expect(status).toBe(1);
    expect(found).toEqual([
      'src/Card.jsx:1 [unknown-ramp-step] `bg-crit-550` — tailwind.config.js has no crit step 550.',
      'src/Card.jsx:1 [unknown-ramp-step] `text-warn-1000` — tailwind.config.js has no warn step 1000.',
      'src/Card.jsx:1 [undeclared-token] `--no-such-ink` is not declared in src/design/tokens.css.',
      'src/design/shell.css:1 [undeclared-token] `--c-no-such` is not declared in src/design/tokens.css.',
      'offline.html:1 [undeclared-token] `--no-such-page` is not declared in src/design/tokens.css.'
    ]);
  });

  it('is part of npm test, with the contrast check', () => {
    const { scripts } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(scripts.test.split(' && ')).toEqual(expect.arrayContaining(['npm run lint:tokens', 'npm run lint:contrast']));
  });
});
