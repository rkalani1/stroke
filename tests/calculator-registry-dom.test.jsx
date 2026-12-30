import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as calculators from '../src/calculators.js';
import * as calculatorsExtended from '../src/calculators-extended.js';
import * as supplementary from '../src/supplementary-calculators.js';
import * as supplementaryExtra from '../src/supplementary-calculators-extra.js';
import * as bedside from '../src/bedside-calculators.js';
import * as inputs from '../src/calculator-inputs.js';
import { CalculatorDirectory } from '../src/Tools.jsx';
import { newCalculatorState } from '../src/calculator-state.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';

const registry = JSON.parse(readFileSync(new URL('../content/calculators/registry.json', import.meta.url), 'utf8'));
const modules = { calculators, 'calculators-extended': calculatorsExtended, 'supplementary-calculators': supplementary, 'supplementary-calculators-extra': supplementaryExtra, 'bedside-calculators': bedside, 'calculator-inputs': inputs };
const toolsHtml = renderToStaticMarkup(<CalculatorDirectory definitions={calculatorDefinitions} state={newCalculatorState()} update={() => {}} />);

describe('maintained calculator registry describes mounted tools', () => {
  it.each(registry)('$id advertises an actual exported function and a retained, rendered destination', entry => {
    expect(typeof modules[entry.module]?.[entry.fn]).toBe('function');
    const route = parseWorkspaceRoute(entry.route);
    expect(route.surface).toBe('tools');
    expect(route.tool).toBeTruthy();
    expect(toolsHtml.includes(`id="calc-${route.tool}"`), `${entry.id}: no actual retained destination`).toBe(true);
  });
  it('advertises only explicitly maintained calculator destinations', () => {
    expect(registry.length).toBeGreaterThan(0);
    expect(new Set(registry.map(entry => entry.id)).size).toBe(registry.length);
    for (const entry of registry) expect(entry.route).toMatch(/^#\/tools\//);
    for (const id of ['rcvs2', 'stroke-prognosis', 'evd', 'npi']) expect(registry.map(entry => entry.id)).not.toContain(id);
  });
  it.each(['rcvs2', 'stroke-prognosis', 'evd', 'npi', 'pcc-dose', 'andexanet', 'enoxaparin', 'doac-start', 'select', 'edema', 'func'])('%s resolves to an explicit retirement surface instead of an unrelated retained calculator', id => {
    for (const route of [`#/encounter/${id}`, `#/calculators/${id}`, `#/research/calculators/${id}`, `#/protocols/calculators/${id}`]) expect(parseWorkspaceRoute(route)).toMatchObject({ surface: 'retired' });
  });
  it('does not export the withdrawn arithmetic and prognosis directory under hidden helper names', () => {
    for (const name of ['calculateRCVS2Score', 'calculatePCCDose', 'calculateAndexanetDose', 'calculateEnoxaparinDose', 'calculateDOACStart', 'calculateABCD2Score', 'calculateROPEScore']) expect(calculators[name]).toBeUndefined();
    for (const name of ['calculateSeLECTScore', 'calculateEDEMAScore', 'evaluateCRAOTreatment', 'getAIConfiguration']) expect(calculatorsExtended[name]).toBeUndefined();
  });
});
