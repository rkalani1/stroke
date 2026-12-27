// The acute trial prompt when its screen does not run (UNCOV-1). Synthetic data only.
//
// The prompt loads the screener's modules on demand and then screens the Encounter
// facts. Both steps used to fail silently — the rejected dynamic import into an empty
// `.catch(() => {})`, a throw from the screen into `catch { return []; }` — leaving a
// clinician with exactly what a screen that ran and matched nothing shows: no row.
//
// RULE: the row is absent only when the screen RAN and ruled everything out. When the
// screen did not run, the row appears and says so. These cases drive the real component;
// the matching browser case (chunks/screener-eval-*.js answering 404) is in
// tests/app-shell-dom.test.jsx.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import AcuteTrialPrompt from '../src/components/AcuteTrialPrompt.jsx';
import { newEncounter } from '../src/workspace-state.js';
import * as evaluation from '../src/evidence/screener-eval.js';
import * as prefill from '../src/evidence/screener-prefill.js';

const DAY = '2026-12-25', NOW = new Date(`${DAY}T10:00:00`).getTime();
const working = { ...evaluation, ...prefill };
const acute = (patch = {}) => {
  const s = newEncounter();
  return { ...s, ...patch, note: { ...s.note, diagnosisCategory: 'ischemic', age: '70', premorbidMRS: '1', lkwDate: DAY, lkwTime: '08:00', ...patch.note } };
};
// Renders with the hook state the component would hold: [modules, loadFailed].
const renderWith = (moduleState, loadFailedState, props = {}) => {
  const useState = vi.spyOn(React, 'useState')
    .mockReturnValueOnce([moduleState, () => {}])
    .mockReturnValueOnce([loadFailedState, () => {}]);
  try { return renderToStaticMarkup(<AcuteTrialPrompt state={acute()} now={NOW} {...props} />); }
  finally { useState.mockRestore(); }
};

describe('a trial screen that did not run says so', () => {
  it('reports a screener download that never arrived', () => {
    const html = renderWith(null, true);
    expect(html).toContain('data-acute-trials');
    expect(html).toContain('Screen unavailable in this tab');
    expect(html).toContain('href="#/trials/screener"');
    expect(html).not.toContain('Not ruled out so far');
  });

  it('reports a screen that threw rather than returning an empty list', () => {
    const broken = { ...working, createInitialScreenerState: () => { throw new Error('screener state unavailable'); } };
    const html = renderWith(broken, false);
    expect(html).toContain('Screen unavailable in this tab');
    expect(html).not.toContain('Not ruled out so far');
  });

  it('says the same thing in the code-stroke strip, where the row is compact', () => {
    expect(renderWith(null, true, { compact: true })).toContain('Screen unavailable in this tab');
  });

  it('stays silent when the screen ran: the row then names studies, or is absent', () => {
    const ran = renderWith(working, false);
    expect(ran).toContain('Not ruled out so far');
    expect(ran).not.toContain('Screen unavailable');
    // Not an acute consultation: nothing is loaded, nothing is screened, nothing is claimed.
    const notAcute = renderWith(null, true, { state: { ...acute(), context: 'clinic' } });
    expect(notAcute).toBe('');
  });

  it('does not report a stale failure once the modules have loaded', () => {
    const html = renderWith(working, true);
    expect(html).not.toContain('Screen unavailable');
    expect(html).toContain('Not ruled out so far');
  });
});
