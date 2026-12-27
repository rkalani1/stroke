// What a printed page actually carries, read back out of the PDF the browser produces.
//
// Printing is the last mile of a clinical note: the paper goes into a chart and the card is carried. A print defect is
// therefore only provable on the printed artefact, so these helpers drive a real headless Chromium through
// page.emulateMedia({ media: 'print' }) + page.pdf() and read the text back — which page each word fell on, and where
// on that page it was drawn.
//
// Self-contained on purpose. Shelling out to pdftotext, or adding a PDF package, would make a clinical gate depend on
// a binary that may not be on the build runner; this reader needs nothing but node:zlib. Chromium (Skia/PDF) writes
// plain indirect objects with FlateDecode streams, Type0/Identity-H fonts and a /ToUnicode CMap for each, so the
// decode is exact rather than heuristic. tests/print-2026-12-27.test.jsx pins the reader against text the same run
// also reads out of the DOM, so a reader fault cannot be mistaken for a print fault.
import zlib from 'node:zlib';

/* ── the file ─────────────────────────────────────────────────────────────────────────────────────────────────── */

// Every "N G obj … endobj" in the file, with its dictionary and its inflated stream.
function parseObjects(buffer) {
  const text = buffer.toString('latin1'), objects = new Map();
  for (const match of text.matchAll(/(?:^|[\r\n\s>])(\d+) (\d+) obj\b/g)) {
    const id = Number(match[1]), bodyAt = match.index + match[0].length;
    const bodyEnd = text.indexOf('endobj', bodyAt);
    const body = text.slice(bodyAt, bodyEnd < 0 ? text.length : bodyEnd);
    const dictAt = body.indexOf('<<');
    const dict = dictAt < 0 ? '' : body.slice(dictAt, findDictEnd(body, dictAt));
    const record = { id, dict, data: null };
    const streamAt = body.indexOf('stream', dict ? dictAt + dict.length : 0);
    if (streamAt >= 0) {
      let start = bodyAt + streamAt + 'stream'.length;
      if (buffer[start] === 0x0d) start++;
      if (buffer[start] === 0x0a) start++;
      const length = Number(/\/Length\s+(\d+)/.exec(dict)?.[1]);
      const end = Number.isFinite(length) ? start + length : bodyAt + body.indexOf('endstream', streamAt);
      const raw = buffer.subarray(start, end);
      if (/\/FlateDecode/.test(dict)) { try { record.data = zlib.inflateSync(raw); } catch { record.data = null; } }
      else record.data = raw;
    }
    objects.set(id, record);
  }
  return objects;
}

// The end of the dictionary that starts at `at`, counting nested << >>.
function findDictEnd(text, at) {
  if (at < 0) return -1;
  let depth = 0;
  for (let i = at; i < text.length - 1; i++) {
    if (text[i] === '<' && text[i + 1] === '<') { depth++; i++; continue; }
    if (text[i] === '>' && text[i + 1] === '>') { depth--; i++; if (depth === 0) return i + 1; }
  }
  return -1;
}

const refIn = (dict, key) => Number(new RegExp(`${key.replace(/[/]/g, '\\/')}\\s+(\\d+) \\d+ R`).exec(dict)?.[1]);
// A sub-dictionary, whether it is written inline or behind a reference.
function dictOf(objects, dict, key) {
  const inline = new RegExp(`${key.replace(/[/]/g, '\\/')}\\s*<<`).exec(dict || '');
  if (inline) { const at = dict.indexOf('<<', inline.index); return dict.slice(at, findDictEnd(dict, at)); }
  const id = refIn(dict || '', key);
  return Number.isFinite(id) ? objects.get(id)?.dict || '' : '';
}

/* ── fonts ────────────────────────────────────────────────────────────────────────────────────────────────────── */

// /ToUnicode is a CMap: bfchar maps one code, bfrange a run of them. Identity-H codes are two bytes.
function unicodeMap(cmap) {
  const map = new Map(), text = cmap.toString('latin1');
  const toText = hex => (hex.replace(/[^0-9a-fA-F]/g, '').match(/.{1,4}/g) || []).map(part => String.fromCharCode(parseInt(part.padEnd(4, '0'), 16))).join('');
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const pair of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(parseInt(pair[1], 16), toText(pair[2]));
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const row of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const low = parseInt(row[1], 16), high = parseInt(row[2], 16), base = parseInt(row[3], 16);
      for (let code = low; code <= high && code - low < 4096; code++) map.set(code, String.fromCharCode(base + code - low));
    }
  return map;
}

// The widths a CIDFont publishes, in thousandths of an em: "cid [w w w]" or "low high w".
function widthMap(dict) {
  const widths = new Map(), array = /\/W\s*\[([\s\S]*?)\]\s*(?:\/|>>)/.exec(dict)?.[1];
  if (!array) return widths;
  const tokens = [...array.matchAll(/\[([^\]]*)\]|(-?[\d.]+)/g)];
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i];
    if (first[1] !== undefined) continue;                               // a run list with no cid before it
    const next = tokens[i + 1];
    if (next?.[1] !== undefined) {
      const start = Number(first[2]);
      next[1].trim().split(/\s+/).filter(Boolean).forEach((value, offset) => widths.set(start + offset, Number(value)));
      i++;
    } else if (next && tokens[i + 2] && tokens[i + 2][1] === undefined) {
      const low = Number(first[2]), high = Number(next[2]), value = Number(tokens[i + 2][2]);
      for (let cid = low; cid <= high && cid - low < 4096; cid++) widths.set(cid, value);
      i += 2;
    }
  }
  return widths;
}

// The fonts a resource dictionary names: each code's text, and each code's advance.
function fontsOf(objects, resources) {
  const fonts = new Map(), fontDict = dictOf(objects, resources, '/Font');
  for (const entry of fontDict.matchAll(/\/([^\s/<>[\]]+)\s+(\d+) \d+ R/g)) {
    const font = objects.get(Number(entry[2]));
    if (!font) continue;
    const toUnicode = refIn(font.dict, '/ToUnicode');
    const cmap = Number.isFinite(toUnicode) ? objects.get(toUnicode)?.data : null;
    const descendant = Number(/\/DescendantFonts\s*\[\s*(\d+) \d+ R/.exec(font.dict)?.[1]);
    fonts.set(entry[1], {
      unicode: cmap ? unicodeMap(cmap) : new Map(),
      widths: Number.isFinite(descendant) ? widthMap(objects.get(descendant)?.dict || '') : new Map()
    });
  }
  return fonts;
}

/* ── content streams ──────────────────────────────────────────────────────────────────────────────────────────── */

// A content stream as operands and operators. Strings keep their bytes; everything else is a token.
function tokenize(content) {
  const text = content.toString('latin1'), tokens = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '%') { while (i < text.length && text[i] !== '\n' && text[i] !== '\r') i++; continue; }
    if (/\s/.test(ch)) continue;
    if (ch === '(') {
      let depth = 0, out = '';
      for (; i < text.length; i++) {
        const c = text[i];
        if (c === '\\') { const next = text[i + 1]; out += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[next] ?? next; i++; continue; }
        if (c === '(') { depth++; if (depth === 1) continue; }
        if (c === ')') { depth--; if (depth === 0) break; }
        out += c;
      }
      tokens.push({ kind: 'string', value: out }); continue;
    }
    if (ch === '<' && text[i + 1] !== '<') {
      const close = text.indexOf('>', i);
      const hex = text.slice(i + 1, close < 0 ? text.length : close).replace(/[^0-9a-fA-F]/g, '');
      tokens.push({ kind: 'string', value: (hex.match(/.{1,2}/g) || []).map(byte => String.fromCharCode(parseInt(byte.padEnd(2, '0'), 16))).join('') });
      i = close < 0 ? text.length : close; continue;
    }
    if (ch === '<' || ch === '>') { tokens.push({ kind: 'punct', value: text.slice(i, i + 2) }); i++; continue; }
    if (ch === '[' || ch === ']' || ch === '{' || ch === '}') { tokens.push({ kind: 'punct', value: ch }); continue; }
    if (ch === '/') { let j = i + 1; while (j < text.length && !/[\s/[\]<>(){}%]/.test(text[j])) j++; tokens.push({ kind: 'name', value: text.slice(i + 1, j) }); i = j - 1; continue; }
    let j = i; while (j < text.length && !/[\s/[\]<>(){}%]/.test(text[j])) j++;
    const word = text.slice(i, j); i = j - 1;
    if (/^[-+.\d]/.test(word) && Number.isFinite(Number(word))) tokens.push({ kind: 'number', value: Number(word) });
    else tokens.push({ kind: 'op', value: word });
  }
  return tokens;
}

const LIGATURES = { '\uFB00': 'ff', '\uFB01': 'fi', '\uFB02': 'fl', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st' };

const multiply = (a, b) => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

// Every run of text a content stream draws, with the user-space point it starts at.
function runs(objects, content, resources, ctm0, out, depth = 0) {
  if (depth > 12 || !content) return out;
  const fonts = fontsOf(objects, resources), xobjects = dictOf(objects, resources, '/XObject');
  const tokens = tokenize(content);
  const NO_FONT = { unicode: new Map(), widths: new Map() };
  let ctm = ctm0, stack = [], font = NO_FONT, size = 0, leading = 0, tm = null, tlm = null, operands = [];
  const nums = count => operands.filter(token => token.kind === 'number').slice(-count).map(token => token.value);
  const place = () => multiply(tm || [1, 0, 0, 1, 0, 0], ctm);
  // Chromium draws one glyph per Tj and spaces as a gap, so each run carries the advance that follows it: a line is
  // only readable again once the gaps wider than the glyph that made them are turned back into spaces.
  const show = raw => {
    let value = '', advance = 0;
    for (let i = 0; i + 1 < raw.length; i += 2) {
      const code = (raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1);
      value += font.unicode.get(code) ?? '';
      advance += (font.widths.get(code) ?? 500) / 1000;
    }
    if (!value.trim()) return;
    const m = place();
    // The shipped faces carry the fi/fl ligatures as single glyphs. Only those are unfolded: a full NFKC pass also
    // rewrites the micro sign as a Greek mu, and "platelet count <100,000/micro-litre" would then not match its source.
    value = value.replace(/[\uFB00-\uFB06]/g, part => LIGATURES[part] || part);
    out.push({ text: value, x: m[4], y: m[5], size: Math.abs(size * Math.hypot(m[2], m[3])), width: advance * size * Math.abs(Math.hypot(m[0], m[1])) });
  };
  for (const token of tokens) {
    if (token.kind !== 'op') { operands.push(token); continue; }
    switch (token.value) {
      case 'q': stack.push(ctm); break;
      case 'Q': ctm = stack.pop() ?? ctm; break;
      case 'cm': { const n = nums(6); if (n.length === 6) ctm = multiply(n, ctm); break; }
      case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm; break;
      case 'ET': tm = null; tlm = null; break;
      case 'Tf': { const name = operands.filter(t => t.kind === 'name').pop(); font = fonts.get(name?.value) || NO_FONT; size = nums(1)[0] ?? size; break; }
      case 'TL': leading = nums(1)[0] ?? leading; break;
      case 'Tm': { const n = nums(6); if (n.length === 6) { tm = n; tlm = n; } break; }
      case 'Td': case 'TD': {
        const n = nums(2);
        if (token.value === 'TD' && n.length === 2) leading = -n[1];
        if (n.length === 2) { tlm = multiply([1, 0, 0, 1, n[0], n[1]], tlm || [1, 0, 0, 1, 0, 0]); tm = tlm; }
        break;
      }
      case 'T*': tlm = multiply([1, 0, 0, 1, 0, -leading], tlm || [1, 0, 0, 1, 0, 0]); tm = tlm; break;
      case 'Tj': case '\'': case '"': {
        if (token.value !== 'Tj') { tlm = multiply([1, 0, 0, 1, 0, -leading], tlm || [1, 0, 0, 1, 0, 0]); tm = tlm; }
        const value = operands.filter(t => t.kind === 'string').pop(); if (value) show(value.value);
        break;
      }
      case 'TJ': for (const part of operands) if (part.kind === 'string') show(part.value); break;
      case 'Do': {
        const name = operands.filter(t => t.kind === 'name').pop();
        const id = name && refIn(xobjects, `/${name.value}`);
        const child = Number.isFinite(id) ? objects.get(id) : null;
        if (child?.data && /\/Subtype\s*\/Form/.test(child.dict)) {
          const matrix = (/\/Matrix\s*\[([^\]]+)\]/.exec(child.dict)?.[1] || '1 0 0 1 0 0').trim().split(/\s+/).map(Number);
          runs(objects, child.data, dictOf(objects, child.dict, '/Resources'), multiply(matrix, ctm), out, depth + 1);
        }
        break;
      }
      default: break;
    }
    operands = [];
  }
  return out;
}

/* ── pages ────────────────────────────────────────────────────────────────────────────────────────────────────── */

// Words grouped into lines by the baseline they share, each line left to right.
function pageLines(words) {
  const rows = [];
  for (const word of [...words].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find(candidate => Math.abs(candidate.y - word.y) <= Math.max(1.5, word.size * 0.3));
    if (row) row.words.push(word); else rows.push({ y: word.y, words: [word] });
  }
  return rows.map(row => {
    const ordered = [...row.words].sort((a, b) => a.x - b.x);
    let text = '';
    ordered.forEach((word, index) => {
      const before = ordered[index - 1];
      if (before && word.x - (before.x + before.width) > Math.max(0.16 * word.size, 0.4)) text += ' ';
      text += word.text;
    });
    return {
      y: row.y,
      top: Math.max(...ordered.map(word => word.y + word.size * 0.78)),
      bottom: Math.min(...ordered.map(word => word.y - word.size * 0.22)),
      text: text.replace(/[\s\u00a0]+/g, ' ').trim()
    };
  }).filter(row => row.text);
}

// One entry per printed page, in printed order: its lines, its words and its paper box.
export function readPrintedPages(buffer) {
  const objects = parseObjects(buffer), pages = [];
  for (const record of objects.values()) {
    if (!/\/Type\s*\/Page(?![s\w])/.test(record.dict)) continue;
    const contents = refIn(record.dict, '/Contents');
    const stream = Number.isFinite(contents) ? objects.get(contents)?.data : null;
    const box = (/\/MediaBox\s*\[([^\]]+)\]/.exec(record.dict)?.[1] || '0 0 612 792').trim().split(/\s+/).map(Number);
    const words = stream ? runs(objects, stream, dictOf(objects, record.dict, '/Resources'), [1, 0, 0, 1, 0, 0], []) : [];
    pages.push({ id: record.id, width: box[2] - box[0], height: box[3] - box[1], words });
  }
  pages.sort((a, b) => a.id - b.id);
  return pages.map((page, index) => {
    const lines = pageLines(page.words);
    // `flow` is the page in the order the browser drew it, which follows the document: the four cells of a table row
    // are drawn one after another, so a cell's own text is contiguous there while reading the page by baseline
    // interleaves it with the cells beside it.
    return { ...page, number: index + 1, lines, text: lines.map(line => line.text).join('\n'), flow: page.words.map(word => word.text).join('') };
  });
}

export const squash = value => String(value).replace(/[\s\u00a0]+/g, ' ').trim();
export const printedText = pages => pages.map(page => page.text).join('\n');
// "Is this sentence anywhere on the paper", whatever the line breaks.
export const printedHas = (pages, needle) => squash(printedText(pages)).includes(squash(needle));
// "Are these characters on the paper", for text in a table cell, where asking about its words would fail for reasons
// that are not defects: a narrow column breaks a long word at its edge with no hyphen, a page read by baseline
// interleaves the cells of a row, and a cell can run over a page break. So the printout is read in the order the
// browser drew it and compared with no whitespace at all.
const bare = value => String(value).replace(/[\s\u00a0]+/g, '');
export const printedFlow = pages => pages.map(page => page.flow).join('');
export const printedHolds = (pages, needle) => bare(printedFlow(pages)).includes(bare(needle));
