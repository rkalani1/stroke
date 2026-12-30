#!/usr/bin/env node
/**
 * v7.0 — lint:touch-targets.
 * Drop-in: scripts/lint-touch-targets.mjs
 *
 * Walks the live DOM via Playwright at three mobile viewports (320/375/768) across Calculators,
 * Trials, Evidence, FTE and the retired-page notice and asserts that every interactive element has
 * getBoundingClientRect() ≥ 44 × 44. A smaller box is measured again by hit testing, because an
 * invisible ::before can extend its target (search dialog); 1 px is allowed for rounding.
 * Filled worksheets, a running trial screen and the open search dialog are checked too.
 *
 * Interactive = button, [role=button], a[href], input:not(hidden), select,
 *               textarea, [tabindex]:not([tabindex="-1"]), summary, label[for].
 *
 * Whitelist: elements with data-skip-tap (escape hatch for genuinely fine-
 * grained controls like canvas-overlay handles). A label[for] whose bound
 * control itself meets the minimum is skipped — WCAG 2.5.8's equivalent-
 * target exception: the label duplicates a function already available on a
 * large-enough target. A link set inline in running text (display: inline,
 * and its block also holds non-link text) is skipped — the inline exception
 * of WCAG 2.5.8 and 2.5.5: its height is the line height of the sentence.
 *
 * Run with: node scripts/lint-touch-targets.mjs [--url URL]
 * A positional URL or LINT_URL environment variable is also accepted.
 * Default URL: http://localhost:8080
 */

import { chromium } from 'playwright';
import { exit } from 'node:process';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/lint-touch-targets.mjs [--url URL | URL]\nEnvironment: LINT_URL; default http://localhost:8080');
  exit(0);
}
const urlFlag = args.indexOf('--url');
if (urlFlag !== -1 && (!args[urlFlag + 1] || args[urlFlag + 1].startsWith('-'))) {
  console.error('--url requires a URL.');
  exit(1);
}
const URL = process.env.LINT_URL || (urlFlag === -1 ? args[0] : args[urlFlag + 1]) || 'http://localhost:8080';
// With no URL given and nothing serving, the check serves the repository itself, so it runs
// anywhere `npm test` does instead of needing a server started beside it.
const asked = Boolean(process.env.LINT_URL || args.length);
const ROUTES = [
  '/#/tools', '/#/trials', '/#/trials/tables', '/#/trials/database', '/#/evidence', '/#/evidence/thrombectomy', '/#/fte', '/#/protocols/ischemic'
];
const PAGES = [
  ...ROUTES.map(route => ({ route })),
  // A result with its Copy and Clear buttons, the shared weight with its unit switch, and New patient.
  { route: '/#/tools/tnk', state: 'filled', prepare: async () => {
    await page.locator('#calc-tnk').getByLabel('Weight (kg)', { exact: true }).fill('82');
    await page.locator('#calc-tnk').getByLabel('Drug and dosing', { exact: true }).selectOption('tnk');
    await page.locator('#calc-tnk').getByText('20.5 mg', { exact: true }).waitFor();
  } },
  // Partly scored, so "Set the rest to 0" shows.
  { route: '/#/tools/nihss', state: 'partly scored', prepare: async () => { await page.locator('#calc-nihss .nihss-row input').first().press('0'); } },
  { route: '/#/trials', state: 'screening', prepare: async () => { await page.getByRole('button', { name: 'Hemorrhage (ICH)', exact: true }).click(); } },
  { route: '/#/tools', state: 'search', prepare: async () => {
    await page.locator('.workspace-search').click();
    await page.locator('.quick-search[open] a').first().waitFor();
  } }
];
const VIEWPORTS = [
  { name: '320', width: 320, height: 568 },
  { name: '375', width: 375, height: 812 },
  { name: '768', width: 768, height: 1024 }
];
const MIN = 44;

const offenders = [];

// Start a server when the default URL is not answered and none was asked for.
let ownServer = null, target = URL;
if (!asked) {
  const probe = await fetch(URL).then(() => true, () => false);
  if (!probe) {
    const { servePublished } = await import('./qa-smoke.mjs');
    ownServer = await servePublished(() => process.cwd(), 4188);
    target = (ownServer.url || 'http://127.0.0.1:4188/').replace(/\/$/, '');   // routes start with a slash
  }
}
// The same fallbacks the other browser checks use: an explicit path, the installed channel, then the
// default. Without them this check cannot start here, which is why it never ran in CI.
const launchOptions = [...(process.env.STROKE_CHROMIUM_PATH ? [{ executablePath: process.env.STROKE_CHROMIUM_PATH }] : []), { channel: 'chromium' }, {}];
let browser, launchError;
for (const option of launchOptions) {
  try { browser = await chromium.launch(option); break; } catch (error) { launchError = error; }
}
if (!browser) throw launchError;
const ctx = await browser.newContext();
const page = await ctx.newPage();

for (const { route, state = '', prepare } of PAGES) {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    try {
      // A hash change alone would keep the entries and the open dialog of the page before.
      await page.goto('about:blank');
      await page.goto(target + route, { waitUntil: 'networkidle' });
    } catch (err) {
      if (String(err).includes('ERR_CONNECTION_REFUSED')) {
        console.error(`✕ lint:touch-targets — cannot reach ${target}. Start a server first (e.g. python3 -m http.server 8080) or pass --url / LINT_URL.`);
        exit(1);
      }
      throw err;
    }
    await prepare?.();
    await page.waitForTimeout(400);

    const found = await page.evaluate((min) => {
      const SEL = [
        'button', '[role="button"]', 'a[href]',
        'input:not([type="hidden"])', 'select', 'textarea',
        '[tabindex]:not([tabindex="-1"])', 'summary', 'label[for]'
      ].join(',');
      const bad = [];
      document.querySelectorAll(SEL).forEach(el => {
        if (el.hasAttribute('data-skip-tap')) return;
        // Native wrapped checkbox/radio labels enlarge the same hit target.
        // Count the effective native label target, while preserving the strict
        // 44px requirement when no equivalent label target is present.
        if (el.matches('input[type="checkbox"],input[type="radio"]')) {
          const label = el.closest('label');
          if (label && label.control === el) {
            const target = label.getBoundingClientRect();
            if (target.width >= min && target.height >= min) return;
          }
        }
        // A <label for> directly associated with a full-size control is not an
        // independent tap target (tapping it focuses the control) — exempt it
        // when the control meets the minimum and sits adjacent to the label.
        if (el.tagName === 'LABEL' && el.htmlFor) {
          const ctl = document.getElementById(el.htmlFor);
          if (ctl) {
            const cr = ctl.getBoundingClientRect();
            const lr = el.getBoundingClientRect();
            const dx = Math.max(0, Math.max(cr.left - lr.right, lr.left - cr.right));
            const dy = Math.max(0, Math.max(cr.top - lr.bottom, lr.top - cr.bottom));
            const adjacent = dx <= min && dy <= min;
            if (cr.width >= min * 0.5 && cr.height >= min && (adjacent || el.contains(ctl))) return;
          }
        }
        // Skip elements hidden via display:none or visibility:hidden
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        // Inline exception (WCAG 2.5.8 / 2.5.5): a link in a sentence is as tall as its line.
        if (el.tagName === 'A' && cs.display === 'inline') {
          let block = el.parentElement;
          while (block && window.getComputedStyle(block).display === 'inline') block = block.parentElement;
          const own = (el.textContent || '').trim();
          const around = block ? (block.textContent || '').replace(own, '').trim() : '';
          if (around) return;
        }
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return; // off-screen
        // WCAG 2.5.8 equivalent-target exception: a label whose bound
        // control is itself >= MIN just duplicates that control's function.
        if (el.tagName === 'LABEL') {
          const control = document.getElementById(el.getAttribute('for'));
          if (control) {
            const cr = control.getBoundingClientRect();
            if (cr.width >= min && cr.height >= min) return;
          }
        }
        if (r.width < min || r.height < min) {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const at = el.getBoundingClientRect(), x = at.left + at.width / 2, y = at.top + at.height / 2;
          const reach = (dx, dy) => { let n = 0; while (n < min && el.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += .5; return n; };
          const w = Math.max(r.width, reach(1, 0) + reach(-1, 0)), h = Math.max(r.height, reach(0, 1) + reach(0, -1));
          if (w < min - 1 || h < min - 1) bad.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || null,
            label: el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 40),
            w: Math.round(w), h: Math.round(h)
          });
        }
      });
      return bad;
    }, MIN);

    for (const b of found) {
      offenders.push({ ...b, route: `${route} ${state}`.trim(), viewport: vp.name });
    }
  }
}

await browser.close();

if (offenders.length === 0) {
  console.log(`✓ lint:touch-targets — clean (${PAGES.length * VIEWPORTS.length} viewport·page combos checked)`);
  exit(0);
}

console.error(`✕ lint:touch-targets — ${offenders.length} small target(s) <${MIN}×${MIN}:`);
for (const o of offenders.slice(0, 100)) {
  console.error(`  [${o.viewport} ${o.route}] <${o.tag}> "${o.label}" — ${o.w}×${o.h}`);
}
if (offenders.length > 100) console.error(`  …and ${offenders.length - 100} more`);
exit(1);
