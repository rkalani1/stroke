// Two Trials findings from the 2026-12-26 review (T2, T5). Synthetic screens only.
//
// T2: a study in the "Later" group renders a full card — what is met, what remains to confirm, the
// pathway — but the copied screening summary used to print one head line per study and nothing else.
// A coordinator who reads the pasted note was told less about a study that opens later than about one
// listed now. These specs compare the copied note against the rendered cards for the SAME patient.
//
// T5: the overview said "Not enrolling: DISCOVERY." DISCOVERY's registry record reads RECRUITING; only
// the local site is closed, so the sentence has to carry the label that says "locally".
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { screenerTrials } from '../src/evidence/screenerTrials.js';
import { createInitialScreenerState, evaluateAll, enrollmentLabel, toConfirm } from '../src/evidence/screener-eval.js';
import { TrialScreener } from '../src/components/TrialScreener.jsx';

// The rendered text a clinician reads, with the entities React escapes decoded. Tags become spaces so
// two adjacent elements never read as one word; each criterion lives in a single element, so a
// criterion line stays contiguous.
const rendered = element => renderToStaticMarkup(element)
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

// A TIA 200 days from onset: outside every screened window, which leaves INTERCEPT (not yet open at the
// local check of 2026-12-11) as the only study in the Later group.
const laterState = { ...createInitialScreenerState(), classification: 'tia', onsetVal: 200, onsetUnit: 'days' };

describe('the copied summary carries what a Later card shows (T2)', () => {
  const results = evaluateAll(laterState);
  const screen = rendered(<TrialScreener initialState={laterState} />);

  it('screens this patient into a Later group with detail on the card', () => {
    expect(results.soon.map(item => item.trial.acronym)).toEqual(['INTERCEPT']);
    // The card's disclosure summary counts them; the engine is the source of both numbers.
    expect(toConfirm(results.soon[0])).toHaveLength(14);
    expect(results.soon[0].matchedCriteria).toEqual(['Ischemic stroke or TIA classification selected (positive neuroimaging still required)']);
    expect(screen).toContain('14 to confirm · 1 met');
  });

  it('repeats every criterion and pathway the card shows for the same patient', () => {
    for (const item of results.soon) {
      for (const line of toConfirm(item)) {
        expect(screen, `card: ${item.trial.acronym}`).toContain(line);
        expect(results.briefingNote, `note: ${item.trial.acronym}`).toContain(line);
      }
      expect(screen).toContain(item.trial.pathway);
      expect(results.briefingNote).toContain(`  Pathway: ${item.trial.pathway}`);
    }
  });

  it('writes the Later group with the same shape as the groups above it', () => {
    const note = results.briefingNote;
    expect(note).toContain('LATER (1) — before window or not yet open');
    expect(note).toContain('- INTERCEPT (NCT05723926) · Not yet open locally (registry: recruiting) · Phase N/A · window < 6 weeks (any OAC status) or 6–52 weeks if on OAC at index stroke');
    expect(note).toContain('  To confirm (14): Confirm age ≥ 18; Confirm timing group:');
    // Only a candidate carries its registry link into the note: the groups a coordinator is not acting on
    // today stay short enough to read (tests/trials-2026-10-21.test.jsx pins the count).
    expect(note).not.toContain('  Registry record: https://clinicaltrials.gov/study/NCT05723926');
  });

  it('still names a study that is both before its window and not yet recruiting', () => {
    // TELE-REHAB-2 opens 24 h to 7 d after onset and is not yet open locally: at 2 h both are true, and
    // the status label can only carry one of them.
    const early = { ...createInitialScreenerState(), classification: 'ischemic', onsetVal: 2, onsetUnit: 'hours', age: 60 };
    const note = evaluateAll(early).briefingNote;
    expect(note).toMatch(/- TELE-REHAB-2 \(NCT06682429\) · Not yet open locally \(registry: recruiting\).* · before study window\n/);
  });
});

describe('the overview labels the closed group (T5)', () => {
  it('says "locally" for DISCOVERY, whose registry record still reads recruiting', () => {
    const discovery = screenerTrials.find(trial => trial.acronym === 'DISCOVERY');
    expect([discovery.status, discovery.externalMetadata.registryStatus, discovery.externalMetadata.localActivationStatus])
      .toEqual(['closed', 'RECRUITING', 'not_enrolling']);
    expect(enrollmentLabel(discovery)).toBe('Not enrolling locally (registry: recruiting)');

    // With no classification chosen the results column is the overview.
    const screen = rendered(<TrialScreener />);
    expect(screen).toContain('Not enrolling locally (registry: recruiting): DISCOVERY.');
    expect(screen).not.toMatch(/Not enrolling: DISCOVERY/);
  });
});
