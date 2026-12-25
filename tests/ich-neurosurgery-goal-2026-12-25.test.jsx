// The neurosurgery list follows the ICH score itself and names the time goal (synthetic data).
// AHA/ASA 2026 ICH guideline, AHA slide set, §2.2: Code ICH goals from ED arrival include neurosurgical consultation
// within 60 minutes (COR 2a, C-EO).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Encounter from '../src/Encounter.jsx';
import { newEncounter } from '../src/workspace-state.js';

const NOW = new Date('2026-12-25T10:00:00').getTime();
const render = patch => {
  const s = newEncounter();
  const state = { ...s, consultationType: 'video', ...patch, note: { ...s.note, diagnosisCategory: 'ich', age: '71', lkwDate: '2026-12-25', lkwTime: '07:30', ...patch.note }, details: { ...s.details, ...patch.details } };
  return renderToStaticMarkup(<Encounter state={state} update={() => {}} now={NOW} onGenerate={() => {}} onCopy={() => {}} onNew={() => {}} />);
};
const GOAL = 'consultation within 60 min of ED arrival, a Code ICH time goal (AHA/ASA 2026; protocol COR 2a, C-EO)';

describe('ICH neurosurgery list', () => {
  it('stands directly under the score, above its source limits, and gives the time goal', () => {
    const html = render({ details: { ichLocation: 'Cerebellar' } });
    const score = html.indexOf('id="calc-ich-score"'), list = html.indexOf(GOAL), limits = html.indexOf('source-limits', score);
    expect(score).toBeGreaterThan(-1);
    expect(list).toBeGreaterThan(score);
    expect(limits).toBeGreaterThan(list);
    expect(html.split(GOAL)).toHaveLength(2);
  });
  it('shows no goal without a trigger or in follow-up', () => {
    expect(render({})).not.toContain(GOAL);
    expect(render({ context: 'follow-up', details: { ichLocation: 'Cerebellar' } })).not.toContain(GOAL);
  });
});
