// Protocol-currency safety guards for the public stroke site.
//
// These regression tests lock in the highest-risk clinical-wording invariants identified during the 2026
// protocol-currency review (2026-07-03). They scan the calculators, the Evidence topics and the shell, and fail if a
// future edit reintroduces a known-dangerous phrasing. Each guard targets a SPECIFIC error while allowing the
// legitimate, correctly-caveated wording that already ships.
//
// Run with `npm run test:guards`. Pure file scans, no build required.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const read = (rel) => readFileSync(join(repoRoot, rel), 'utf8');

// Clinical-content surfaces this guard protects. Study summaries (src/reference/studies.json) are left out: they
// describe who a trial treated and when, which these patterns would read as advice.
const CONTENT_FILES = [
  'src/calculators.js', 'src/calculators-extended.js', 'src/bedside-calculators.js', 'src/supplementary-calculator-definitions.js',
  'src/reference/acute-topics.json', 'src/reference/clinic-topics.json', 'src/reference/expanded-care.json', 'src/reference/expanded-vascular.json',
  'src/app.jsx', 'app.js'
];
const texts = Object.fromEntries(CONTENT_FILES.map((f) => [f, read(f)]));
const linesOf = Object.fromEntries(CONTENT_FILES.map((f) => [f, texts[f].split('\n')]));
const sentinel = (...parts) => parts.join('_');

// Line-by-line scan (keeps `.` from spanning newlines; fast even on the built app.js).
function offendingLines(pattern, { allow } = {}) {
  const hits = [];
  for (const f of CONTENT_FILES) {
    linesOf[f].forEach((line, i) => {
      if (pattern.test(line) && !(allow && allow.test(line))) {
        hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 160)}`);
      }
    });
  }
  return hits;
}

describe('2026 protocol-currency safety guards', () => {
  it('never describes standard-window thrombolysis as given "after 4.5h"', () => {
    // Extended-window phrasing ("beyond 4.5 hours", "4.5-24h", "4.5-9h") is legitimate;
    // the banned regression is a standard-window lytic framed as given AFTER 4.5h
    // (the pocket-card page-12 error the review flagged).
    const hits = offendingLines(/\bafter\s+4\.?5\s*(h\b|hours?\b)/i);
    expect(hits, `Standard-window "after 4.5h" phrasing found:\n${hits.join('\n')}`).toEqual([]);
  });

  it('never implies routine tenecteplase up to 24h', () => {
    const hits = offendingLines(/\b(routine|routinely|standard|default)\b[^\n]{0,40}(tnk|tenecteplase)[^\n]{0,40}\b(up to |to |through )?24\s*h/i);
    expect(hits, `Routine-TNK-to-24h phrasing found:\n${hits.join('\n')}`).toEqual([]);
  });

  it('never encodes a ">100 mL tissue-at-risk" DISTAL/M2 EVT eligibility threshold', () => {
    // The known error: porting the internal algorithm's "dominant proximal M2 perfusion
    // deficit >100 cc" (or a DISTAL ">100 mL tissue at risk") as an M2/MeVO EVT gate.
    // Large-core anterior EVT correctly uses core "<=70-100 mL" — that is NOT this pattern.
    const hits = [
      ...offendingLines(/\bM2\b[^\n]{0,80}>\s*100\s*(ml|cc)\b/i),
      ...offendingLines(/\bDISTAL\b[^\n]{0,80}>\s*100\s*(ml|cc)\b/i),
      ...offendingLines(/>\s*100\s*(ml|cc)\b[^\n]{0,40}tissue at risk/i)
    ];
    expect(hits, `Erroneous >100 mL M2/DISTAL eligibility threshold found:\n${hits.join('\n')}`).toEqual([]);
  });

  it('never recommends ranitidine (only a withdrawn-from-market caveat is allowed)', () => {
    // Ranitidine was withdrawn (FDA, 2020, NDMA). It may appear ONLY inside a negative/
    // withdrawal caveat, never as a recommended H2 blocker for angioedema.
    const allow = /withdrawn|ndma|no longer|removed|do not use|not (be )?(used|available|recommended)/i;
    const hits = offendingLines(/\branitidine\b/i, { allow });
    expect(hits, `Ranitidine used outside a withdrawn-drug caveat:\n${hits.join('\n')}`).toEqual([]);
  });

  it('keeps service-worker updates explicit on the claim-and-reload path', () => {
    const shell = read('src/app.jsx');
    const controller = read('src/design/sw-controller.js');
    expect(shell).toMatch(/onClick=\{\(\) => acceptUpdate\(\)/);
    expect(shell).toContain('Reload to update');
    expect(shell).toContain('Later');
    expect(controller).toMatch(/postMessage\(\{ type: 'CLAIM_AND_RELOAD' \}\)/);
    expect(controller).toContain('if (!updateAccepted || reloading) return;');
    expect(shell).not.toContain("postMessage({ type: 'SKIP_WAITING' })");
    const worker = read('service-worker.js');
    expect(worker).toMatch(/includeUncontrolled:\s*true/);
    expect(worker).toMatch(/clients\.claim\(\)/);
    expect(worker).toMatch(/sw-claimed-reload/);
  });

  it('keeps the reviewed content files free of private sentinels / PHI-shaped tokens', () => {
    // Belt and braces: the repo-wide leak guard covers the built bundle and all tracked files.
    const banned = [
      new RegExp(sentinel('PRIVATE', 'SERVICE', 'LINE', 'SENTINEL'), 'i'),
      new RegExp(sentinel('PUBLIC', 'PRIVATE', 'INSTITUTION', 'SENTINEL')),
      new RegExp(sentinel('PUBLIC', 'PRIVATE', 'IDENTITY', 'SENTINEL')),
      new RegExp(sentinel('PUBLIC', 'PRIVATE', 'LITERAL', 'SENTINEL')),
      new RegExp(sentinel('PRIVATE', 'SOURCE', 'ATTACHMENT', 'SENTINEL')),
      new RegExp(sentinel('PRIVATE', 'LOCAL', 'CONTACT', 'SENTINEL')),
      /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/ // US phone number
    ];
    for (const f of CONTENT_FILES) {
      for (const re of banned) {
        expect(re.test(texts[f]), `${f} contains banned identifier ${re}`).toBe(false);
      }
    }
  });

  it('keeps the AIS tenecteplase dose at 0.25 mg/kg (max 25 mg) and names 0.4 mg/kg only to advise against it', () => {
    expect(texts['src/supplementary-calculator-definitions.js']).toMatch(/0\.25\s*mg\/kg[^\n]{0,40}max\s*25\s*mg/i);
    const hits = offendingLines(/0\.40?\s*mg\/kg/i, { allow: /do not use|not recommended|no benefit/i });
    expect(hits, `0.4 mg/kg outside advice against it:\n${hits.join('\n')}`).toEqual([]);
  });
});
