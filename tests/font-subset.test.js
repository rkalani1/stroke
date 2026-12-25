// Public Sans and Bricolage Grotesque ship without the characters the site does not use
// (scripts/subset-fonts.py). A character that is missing falls back to the system font without any
// error, so every character of the shipped files is looked up in the shipped font files here.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const FONTS = path.join(root, 'assets/fonts');
const SUBSETS = {
  'Public Sans': ['publicsans-normal-400', 'publicsans-normal-500', 'publicsans-normal-600', 'publicsans-normal-700', 'publicsans-italic-400'],
  'Bricolage Grotesque': ['bricolage-700'],
};
const PLEX = {
  'ibmplexmono-400': 'f2a033ab563914090b225cfeb959c8e1efa3b8e7d8816af693dcd6cd6fcc33b0',
  'ibmplexmono-600': 'f874cf3f1f67e1f9b6235e1d3636a7d39d4528a0fc0350b7b3f12ca0ff1e66b9',
};
// The complete fonts lack these too, so the system font has always shown them.
const SYSTEM_FONT = { 'Public Sans': 'βε₂↑→↓⋮⌘⚠✓', 'Bricolage Grotesque': 'βε⋮⌘⚠✓' };
// Never drawn: invisible break and joining characters, and the limits of the ranges in React's attribute-name check.
const NOT_DRAWN = '\u200b\u200c\u200d' + '\u02ff\u036f\u0370\u037d\u037f\u1fff\u203f\u2040\u218f\u2c00\u2fef\u3001\ud7ff\uf900\ufdcf\ufdf0\ufffd';

// Reads one table of a WOFF2 file (W3C "WOFF File Format 2.0"); cmap and name are stored as they are.
function fontTables(name) {
  const file = fs.readFileSync(path.join(FONTS, `${name}.woff2`));
  const tables = {};
  let at = 48, offset = 0;
  const base128 = () => { let value = 0, byte; do { byte = file[at++]; value = value * 128 + (byte & 127); } while (byte & 128); return value; };
  for (let i = file.readUInt16BE(12); i > 0; i--) {
    const flags = file[at++], index = flags & 63, transform = flags >> 6;
    if (index === 63) at += 4;
    let length = base128();
    // glyf (10) and loca (11) are transformed unless marked 3, every other table only if marked.
    if (index === 10 || index === 11 ? transform !== 3 : transform !== 0) length = base128();
    tables[index] = [offset, offset + length];
    offset += length;
  }
  const data = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20)));
  return { cmap: data.subarray(...tables[0]), name: data.subarray(...tables[5]) };
}
function characters(cmap) {
  const found = new Set();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const table = cmap.subarray(cmap.readUInt32BE(8 + 8 * i));
    if (table.readUInt16BE(0) !== 4) continue;
    const segments = table.readUInt16BE(6) / 2, at = (row, segment) => 14 + 2 * (row * segments + segment) + (row ? 2 : 0);
    for (let s = 0; s < segments; s++) {
      const delta = table.readUInt16BE(at(2, s)), range = table.readUInt16BE(at(3, s));
      for (let code = table.readUInt16BE(at(1, s)); code <= table.readUInt16BE(at(0, s)) && code < 0xffff; code++) {
        const glyph = range ? table.readUInt16BE(at(3, s) + range + 2 * (code - table.readUInt16BE(at(1, s)))) : code + delta & 0xffff;
        if (glyph) found.add(code);
      }
    }
  }
  return found;
}
function copyright(names) {
  const strings = names.readUInt16BE(4);
  for (let i = 0; i < names.readUInt16BE(2); i++) {
    const [platform, , , id, length, offset] = [0, 2, 4, 6, 8, 10].map(field => names.readUInt16BE(6 + 12 * i + field));
    if (id === 0 && platform === 3) return Buffer.from(names.subarray(strings + offset, strings + offset + length)).swap16().toString('utf16le');
  }
}

// Escapes count as the character they stand for: the page shows that character.
const fromHex = (_, hex) => { const code = parseInt(hex, 16); return code <= 0x10ffff ? String.fromCodePoint(code) : ''; };
const unescape = {
  '.js': text => text.replace(/\\u\{([0-9a-f]+)\}/gi, fromHex).replace(/\\u([0-9a-f]{4})/gi, fromHex).replace(/\\x([0-9a-f]{2})/gi, fromHex),
  '.css': text => text.replace(/\\([0-9a-f]{1,6})\s?/gi, fromHex),
  '.html': text => text.replace(/&#x([0-9a-f]+);/gi, fromHex).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))),
};
unescape['.json'] = unescape['.js']; unescape['.xml'] = unescape['.html'];
function shippedCharacters() {
  const walk = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);
  const modules = JSON.parse(fs.readFileSync(path.join(root, 'app-assets.json'), 'utf8')).files.map(file => file.path);
  const files = ['index.html', 'offline.html', '404.html', 'manifest.json', 'llms.txt', 'llms-full.txt', 'robots.txt', 'sitemap.xml', 'tailwind.css', ...modules, ...walk('data')];
  const found = new Map();
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const character of new Set((unescape[path.extname(file)] || String)(text))) if (!found.has(character)) found.set(character, file);
  }
  return found;
}
const label = character => `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')} ${character}`;

describe('smaller font files', () => {
  it.each(Object.entries(SUBSETS))('%s has every character of the shipped files', (family, files) => {
    const shipped = shippedCharacters();
    expect(shipped.size).toBeGreaterThan(100);
    const known = new Set(SYSTEM_FONT[family] + NOT_DRAWN);
    for (const name of files) {
      const covered = characters(fontTables(name).cmap);
      const missing = [...shipped].filter(([character]) => !/\p{Cc}/u.test(character) && !covered.has(character.codePointAt(0)) && !known.has(character));
      // Remedy: add the character to KEEP in scripts/subset-fonts.py and run it. If the complete font lacks it
      // as well, look at the page, then list it in SYSTEM_FONT above.
      expect(missing.map(([character, file]) => `${label(character)} in ${file}`), `not in ${name}.woff2`).toEqual([]);
      // The lists hold only what the font really lacks, so they cannot hide a later loss.
      expect([...SYSTEM_FONT[family]].filter(character => covered.has(character.codePointAt(0))), name).toEqual([]);
    }
  });

  it('keeps Latin-1, punctuation, fractions, superscripts and math in every file', () => {
    const latin1 = Array.from({ length: 0xe0 }, (_, i) => String.fromCodePoint(0x20 + i)).filter(character => !/\p{Cc}/u.test(character));
    const symbols = [...'–—‘’‚“”„†‡•…‰‹›⁄⁰⁴⁵⁶⁷⁸⁹€™π\u2126∂\u2206∏∑−√∞∫≈≠≤≥⅓⅔⅛⅜⅝⅞'];
    for (const [family, files] of Object.entries(SUBSETS)) for (const name of files) {
      const covered = characters(fontTables(name).cmap);
      // The complete Bricolage Grotesque has no currency sign and no soft hyphen.
      const absent = family === 'Bricolage Grotesque' ? '¤\u00ad' : '';
      expect([...latin1, ...symbols].filter(character => !covered.has(character.codePointAt(0)) && !absent.includes(character)).map(label), name).toEqual([]);
    }
    const display = characters(fontTables('bricolage-700').cmap);
    expect([...'←↑→↓₀₁₂₃₄₅₆₇₈₉'].filter(character => !display.has(character.codePointAt(0)))).toEqual([]);
  });

  it('ships the license and copyright notice of each font, and IBM Plex Mono unchanged under its reserved name', () => {
    const license = fs.readFileSync(path.join(FONTS, 'OFL.txt'), 'utf8');
    expect(license.match(/^SIL OPEN FONT LICENSE Version 1\.1 - 26 February 2007$/gm)).toHaveLength(3);
    for (const name of [...Object.values(SUBSETS).flat(), ...Object.keys(PLEX)]) {
      const notice = copyright(fontTables(name).name);
      expect(notice).toMatch(/^Copyright \d{4} /);
      expect(license.split('\n'), name).toContain(notice);
    }
    for (const [name, sha256] of Object.entries(PLEX)) {
      expect(createHash('sha256').update(fs.readFileSync(path.join(FONTS, `${name}.woff2`))).digest('hex'), name).toBe(sha256);
    }
  });
});
