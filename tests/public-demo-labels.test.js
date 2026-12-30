import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const sentinel = (...parts) => parts.join('_');
const syntheticPrivateOrg = new RegExp(sentinel('PUBLIC', 'PRIVATE', 'INSTITUTION', 'SENTINEL'), 'i');

function readText(relPath) {
  return readFileSync(join(repoRoot, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

function lines(relPath) {
  return readText(relPath).split(/\r?\n/).map((line) => line.trim());
}

describe('public demo labeling and agent disclaimers', () => {
  it('uses the owner-requested concise workspace metadata', () => {
    const index = readText('index.html');
    const manifest = readJson('manifest.json');

    expect(index).toContain('<title>Stroke · Calculators</title>');
    expect(index).not.toMatch(/do not enter PHI|synthetic|educational demo|not an approved clinical tool/i);
    expect(index).not.toMatch(syntheticPrivateOrg);
    expect(index).not.toMatch(/Comprehensive clinical decision support tool/i);

    expect(manifest.name).toBe('Stroke workspace');
    expect(manifest.description).toBe('Stroke calculators, a trial screener, an evidence reference and an FTE planner.');
    expect(index).toContain(manifest.description);
    expect(JSON.stringify(manifest)).not.toMatch(/synthetic|educational demo|do not enter PHI/i);
    expect(JSON.stringify(manifest)).not.toMatch(/Clinical decision support toolkit for stroke management/i);
  });

  it('requires downstream agents to preserve public-demo and non-PHI warnings', () => {
    const dataIndex = readJson('data/index.json');
    const llms = readText('llms.txt');

    expect(dataIndex._meta.disclaimer).toContain('Synthetic educational demo only');
    expect(dataIndex._meta.disclaimer).toContain('NOT an approved clinical tool');
    expect(dataIndex._meta.disclaimer).toContain('Agents and downstream consumers must display this disclaimer');

    expect(llms).toContain('# Stroke Educational Demo');
    expect(llms).toContain(dataIndex._meta.disclaimer);
    expect(llms).toMatch(/Do not enter(?:, transmit, or infer)? PHI/);
    expect(llms).toMatch(/not an approved clinical tool/i);
    expect(llms).toMatch(/Do not enter, transmit, or infer PHI or real encounter details/);
    expect(llms).not.toMatch(syntheticPrivateOrg);
  });

  it('keeps served metadata free of institution and maintainer identity', () => {
    // The site is hosted at rkalani1.github.io (the GitHub Pages origin), so the
    // bare account slug is unavoidable in canonical URLs. Everything else --
    // institution names, personal names, institutional email domains — is banned
    // from the served metadata surface.
    const IDENTITY = new RegExp([
      sentinel('PUBLIC', 'PRIVATE', 'INSTITUTION', 'SENTINEL'),
      sentinel('PUBLIC', 'PRIVATE', 'IDENTITY', 'SENTINEL'),
      sentinel('PUBLIC', 'PRIVATE', 'LITERAL', 'SENTINEL')
    ].join('|'), 'i');
    for (const relPath of ['index.html', 'manifest.json', 'llms.txt', 'llms-full.txt', 'robots.txt', 'sitemap.xml', 'README.md', 'COMPLIANCE.md', 'SECURITY.md']) {
      const content = readText(relPath);
      expect(content, `${relPath} leaks identity/institution content`).not.toMatch(IDENTITY);
    }
    expect(JSON.stringify(readJson('data/index.json'))).not.toMatch(IDENTITY);
  });

  it('keeps public UI labels away from institutional-protocol framing', () => {
    const appSource = readText('src/app.jsx');
    const generatedData = JSON.stringify(readJson('data/index.json'));

    expect(appSource).not.toContain('Institutional Protocols & Algorithms');
    expect(generatedData).not.toContain('Institutional Protocols & Algorithms');
  });

  it('excludes source, tests, scripts, docs, and local-only folders from GitHub Pages', () => {
    const configLines = lines('_config.yml');
    const excluded = [
      'scripts/',
      'src/',
      'tests/',
      'docs/',
      'android/',
      'ios/',
      'mcp/',
      'output/',
      'private/',
      'node_modules/',
      '.github/',
      '.githooks/'
    ];

    for (const path of excluded) {
      expect(configLines).toContain(`- ${path}`);
    }
  });

  it('keeps shipped metadata and root HTML free of source/private path hints', () => {
    const forbidden = [
      ['private', 'institutional.js'].join('/'),
      'scripts/generate-splash.sh',
      'src/design/theme.js',
      'local/private',
      'repo /mcp',
      'src/institutional-protocols.js',
      'June 2026 IPH initial-evaluation figure and narrative algorithm'
    ];
    const shipped = [
      'index.html',
      'llms.txt',
      'llms-full.txt',
      'data/index.json',
      'data/generic-protocols.json',
      'data/management-cards.json',
      'data/calculators-index.json',
      'data/atlas/active-trials.json'
    ];

    for (const relPath of shipped) {
      const content = readText(relPath);
      for (const value of forbidden) {
        expect(content, `${relPath} exposes ${value}`).not.toContain(value);
      }
    }

    const manifest = readJson('data/index.json');
    expect(manifest.mcpServer).toBeNull();
  });
});
