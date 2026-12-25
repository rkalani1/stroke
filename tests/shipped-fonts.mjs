// The shipped fonts, embedded for the browser tests. Text metrics decide what these tests measure, and a machine without
// the fonts measures its own fallback: that made eight layout tests pass here and fail on the build runner (2026-12-25).
// The @font-face rules come from the built tailwind.css, with each file as a data URL, so no request and no race remain.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const FACES = /@font-face\s*\{[^}]*\}/g;
const FAMILY = /font-family:\s*([^;}]+)/;

// The release's own @font-face rules, with the files embedded.
function embedded(css) {
  const faces = (css.match(FACES) || []).map(face => face.replace(/url\(['"]?([^'")]+\.woff2)['"]?\)/g, (whole, file) =>
    `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, file)).toString('base64')})`));
  if (!faces.length) throw new Error('no @font-face rules in tailwind.css');
  // The data is there at once; swap would let the first measurement see the fallback.
  return faces.join('').replace(/font-display:\s*swap/g, 'font-display:block');
}

// Only the shipped families, so no machine lends its own: a glyph none of them has shows as a box here and everywhere.
const ONLY_SHIPPED = `:root{--font-sans:'Public Sans';--font-display:'Bricolage Grotesque','Public Sans';--font-mono:'IBM Plex Mono'}
  body,input,select,textarea,button{font-family:var(--font-sans)}`;

// The stylesheet with its fonts embedded: the browser needs no request and no font of its own, on any machine.
export function withShippedFonts(css = fs.readFileSync(path.join(root, 'tailwind.css'), 'utf8')) {
  const sheet = fs.readFileSync(path.join(root, 'tailwind.css'), 'utf8');
  return embedded(sheet) + css.replace(FACES, '') + ONLY_SHIPPED;
}

// Text metrics also follow the machine's own font settings: the build runner hints fully and measures the same line 239 px
// where this one measures 235.16 px. Every browser test that weighs pixels launches with these, so all machines agree.
export const RENDER_ARGS = ['--font-render-hinting=none', '--disable-font-subpixel-positioning', '--disable-lcd-text'];

// What one line of text measures, so a machine that still renders its own font says so instead of failing a layout rule.
const REFERENCE = { text: 'Calculators OpenEvidence 0123', font: '400 16px "Public Sans"', width: 235.16 };

// The families the release ships.
export const SHIPPED_FAMILIES = [...new Set((fs.readFileSync(path.join(root, 'tailwind.css'), 'utf8').match(FACES) || [])
  .map(face => face.match(FAMILY)?.[1].trim().replace(/^['"]|['"]$/g, '')).filter(Boolean))];

// Waits until every shipped family is applied, and says so when one is missing.
export async function fontsApplied(page) {
  const missing = await page.evaluate(async families => {
    await Promise.all([...document.fonts].map(face => face.load().catch(() => {})));
    await document.fonts.ready.catch(() => {});
    const bad = families.filter(family => !document.fonts.check(`1rem "${family}"`));
    // Which faces the page holds, so a missing one is easy to place.
    return bad.length ? [...bad, `(faces: ${[...document.fonts].map(face => `${face.family} ${face.weight} ${face.status}`).join(', ') || 'none'})`] : [];
  }, SHIPPED_FAMILIES);
  if (missing.length) throw new Error(`shipped fonts not applied: ${missing.join(', ')}`);
  const measured = await page.evaluate(({ text, font }) => {
    const probe = document.createElement('span');
    probe.textContent = text; probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${font}`;
    document.body.append(probe); const width = probe.getBoundingClientRect().width; probe.remove();
    return Math.round(width * 100) / 100;
  }, REFERENCE);
  if (Math.abs(measured - REFERENCE.width) > 0.5) throw new Error(`the shipped font measures ${measured} px here, ${REFERENCE.width} px where these tests were written: this machine renders another font`);
}
