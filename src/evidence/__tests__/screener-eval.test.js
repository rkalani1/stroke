// src/evidence/__tests__/screener-eval.test.js
//
// Unit specs for the native Trial Screener dual-eval engine. Run with
// `npm run test:unit`. Pure functions only — no DOM, no React.

import { describe, it, expect } from 'vitest';
import { screenerTrials, CTGOV_FIRST_PASS_NOTE } from '../screenerTrials.js';
import {
  createInitialScreenerState,
  buildScreenerParams,
  evaluateTrialEligibility,
  evaluateAll,
  patientTimeCategory,
  getTimeSortingScore,
  EXCLUSION_ITEMS,
  ONSET_PRESETS,
  GENERIC_CONFIRMATION
} from '../screener-eval.js';

const sentinel = (...parts) => parts.join('_');
const trialByAcronym = (acr) => screenerTrials.find((t) => t.acronym === acr);

describe('screenerTrials — data integrity & compliance', () => {
  // 2026-10-03 registry audit: the two unregistered placeholders (ESUS, MOCHA)
  // were removed; FASTEST Part 2 and SISTER were added as screenable profiles;
  // PICASSO (recruiting) and CAPTIVA (active, not recruiting) moved from
  // table-only rows into reference-only profiles so Database can find them.
  // 2026-11-01: SISTER and FASTEST Part 2 were removed at the owner's request.
  // 2026-12-10: CAPTIVA and CAPPRICORN-1 (both active, not recruiting) were removed at the owner's request.
  // 2026-12-10 (7.14.0): eleven recruiting or not-yet-recruiting registry references added (none screened).
  it('stores 24 study profiles with thirteen reference-only profiles', () => {
    expect(screenerTrials.length).toBe(24);
    expect(screenerTrials.filter(t => t.referenceOnly).map(t => t.acronym).sort()).toEqual(['Autologous mitochondria', 'BLOCK-SAH', 'CADASIL cohort', 'DISCOVERY', 'ESTER-DOAC', 'EVEREST', 'HARNESS', 'ORION', 'PICASSO', 'REACT-AF', 'ROXI-INCLINE', 'ReMEDy2', 'STAR'].sort());
  });

  it('includes the expected acronyms and no unregistered placeholders', () => {
    const acronyms = screenerTrials.map((t) => t.acronym);
    [
      'STEP', 'TESTED', 'VERIFY', 'ASPIRE', 'SATURN', 'MINUTE', 'CLARITY', 'INTERCEPT',
      'SCOUTS-3', 'MR-PICS', 'TELE-REHAB-2', 'PICASSO', 'DISCOVERY'
    ].forEach((acr) => expect(acronyms).toContain(acr));
    expect(acronyms).not.toContain('CAPTIVA');
    expect(acronyms).not.toContain('CAPPRICORN-1');
    expect(acronyms).not.toContain('ESUS');
    expect(acronyms).not.toContain('MOCHA');
    expect(acronyms).not.toContain('SISTER');
    expect(acronyms).not.toContain('FASTEST-2');
    expect(screenerTrials.filter(t => t.status === 'placeholder')).toEqual([]);
  });

  it('every trial is institution-clean: noContactInfo true + sourceGaps present', () => {
    screenerTrials.forEach((t) => {
      expect(t.noContactInfo).toBe(true);
      expect(Array.isArray(t.sourceGaps)).toBe(true);
      expect(t.sourceGaps.length).toBeGreaterThan(0);
    });
  });

  it('renders no institutional identifiers in any serializable field', () => {
    const banned = new RegExp([
      sentinel('PUBLIC', 'PRIVATE', 'INSTITUTION', 'SENTINEL'),
      sentinel('PUBLIC', 'PRIVATE', 'IDENTITY', 'SENTINEL'),
      sentinel('PUBLIC', 'PRIVATE', 'LITERAL', 'SENTINEL')
    ].join('|'), 'i');
    screenerTrials.forEach((t) => {
      const flat = [
        t.acronym,
        t.exactFullStudyName,
        t.conciseBedsideSummary,
        t.pathway,
        ...(t.exactInclusionCriteria || []),
        ...(t.exactExclusionCriteria || []),
        ...(t.sourceGaps || [])
      ].join(' \n ');
      expect(flat).not.toMatch(banned);
    });
  });

  it('gives every profile a primary registry identity, phase and study type', () => {
    screenerTrials.forEach((t) => {
      expect(t.externalMetadata.nct).toMatch(/^NCT\d{8}$/);
      expect(t.externalMetadata.registryUrl).toBe(`https://clinicaltrials.gov/study/${t.externalMetadata.nct}`);
      expect(['NA', 'PHASE2', 'PHASE3', 'PHASE2/PHASE3']).toContain(t.externalMetadata.phase);
      expect(['INTERVENTIONAL', 'OBSERVATIONAL']).toContain(t.externalMetadata.studyType);
      // Only a dated local study-team report sets a local status (2026-12-11: INTERCEPT, TELE-REHAB-2, DISCOVERY).
      expect(['not_assessed', 'pending', 'not_enrolling']).toContain(t.externalMetadata.localActivationStatus);
      if (t.externalMetadata.localActivationStatus !== 'not_assessed') expect(t.externalMetadata.localCheckDate).toBe('2026-12-11');
    });
  });

  it('exposes the first-pass note constant', () => {
    expect(CTGOV_FIRST_PASS_NOTE).toMatch(/First-pass ClinicalTrials\.gov/);
  });
});

describe('evaluateTrialEligibility — placeholder / soon handling', () => {
  it('still returns placeholder status for an unverified profile without screening it', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    const p = buildScreenerParams(state);
    const r = evaluateTrialEligibility({ acronym: 'UNVERIFIED', status: 'placeholder', eligibility: { criteria: [{ field: 'classification', operator: '==', value: 'ischemic' }] } }, p);
    expect(r.status).toBe('placeholder');
    expect(r.exclusionReasons[0]).toMatch(/Incomplete study profile/);
  });

  it('marks NOT_YET_RECRUITING trials as soon, never eligible; CLARITY now screens as recruiting', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 30;
    state.onsetUnit = 'days';
    state.age = 60;
    const p = buildScreenerParams(state);
    // A not-yet-recruiting profile (CLARITY as stored before 2026-10-31) is listed under Later, never as a match.
    expect(evaluateTrialEligibility({ ...trialByAcronym('CLARITY'), status: 'soon' }, p).status).toBe('soon');
    // CLARITY is marked recruiting on the maintainer's report, ahead of its registry record.
    expect(evaluateTrialEligibility(trialByAcronym('CLARITY'), p).status).toBe('pending');
  });
});

describe('evaluateAll — bucketing on representative patients', () => {
  // PATIENT A — a fully-qualified SCOUTS-3 candidate.
  // Ischemic, 12h onset, age 65, inpatient rehab placement confirmed,
  // English-speaking, no SCOUTS-3 exclusions checked. Because every encoded
  // trial is `first_pass` (sourceCompletenessStatus !== 'complete'), the engine
  // intentionally never returns a green "eligible" verdict — fully-qualified
  // candidates surface in the `pending` (🟡 Possible) bucket carrying a
  // registry-confirmation field.
  it('buckets a SCOUTS-3-qualified patient into the pending candidate list', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 12;
    state.onsetUnit = 'hours';
    state.age = 65;
    state.nihss = 8;
    state.preMrs = 0;
    state.rehab = true;
    state.language = true;

    const res = evaluateAll(state);
    expect(res.ready).toBe(true);
    // Compliance contract: no first-pass trial is ever returned as eligible.
    expect(res.eligible.length).toBe(0);
    const pendingAcr = res.pending.map((i) => i.trial.acronym);
    expect(pendingAcr).toContain('SCOUTS-3');
    // SCOUTS-3 must not appear in the excluded bucket.
    expect(res.excluded.map((i) => i.trial.acronym)).not.toContain('SCOUTS-3');
    const scouts = res.pending.find((i) => i.trial.acronym === 'SCOUTS-3');
    expect(scouts.matchedCriteria.length).toBeGreaterThan(0);
    // Every hard criterion is met, so the registry gate is the only thing left.
    expect(scouts.pendingCriteria).toContain('Full registry/protocol, local activation and consent confirmation required');
    expect(scouts.pendingCriteria.some(s => /pregnan/i.test(s))).toBe(true);
  });

  // PATIENT B — hard-excluded from SCOUTS-3 (onset too late, > 30d).
  it('excludes SCOUTS-3 for a patient outside its onset window', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 60; // > 30d
    state.onsetUnit = 'days';
    state.age = 65;
    state.nihss = 8;
    state.preMrs = 0;
    state.rehab = true;
    state.language = true;

    const res = evaluateAll(state);
    const excludedAcr = res.excluded.map((i) => i.trial.acronym);
    expect(excludedAcr).toContain('SCOUTS-3');
    const scouts = res.excluded.find((i) => i.trial.acronym === 'SCOUTS-3');
    expect(scouts.exclusionReasons.join(' ')).toMatch(/> 30 days ago/);
    // And it is NOT eligible.
    expect(res.eligible.map((i) => i.trial.acronym)).not.toContain('SCOUTS-3');
  });

  // PATIENT C — pending inputs. Ischemic at 12h with only classification +
  // onset set: SCOUTS-3 cannot be confirmed eligible (age / rehab placement /
  // language unselected) so it lands in pending, not eligible nor excluded.
  it('buckets a SCOUTS-3 candidate with missing inputs into pending', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 12;
    state.onsetUnit = 'hours';
    // age/rehab/language deliberately left 'unselected'

    const res = evaluateAll(state);
    const pendingAcr = res.pending.map((i) => i.trial.acronym);
    expect(pendingAcr).toContain('SCOUTS-3');
    const scouts = res.pending.find((i) => i.trial.acronym === 'SCOUTS-3');
    // The unanswered age (≥ 18) and rehab-placement criteria are listed to confirm.
    expect(scouts.pendingCriteria).toEqual(
      expect.arrayContaining(['Confirm age ≥ 18', 'Confirm inpatient rehabilitation placement and anticipated length of stay at least 5 nights'])
    );
    // Not double-counted.
    expect(res.eligible.map((i) => i.trial.acronym)).not.toContain('SCOUTS-3');
    expect(res.excluded.map((i) => i.trial.acronym)).not.toContain('SCOUTS-3');
  });

  it('returns ready=false and empty buckets when classification is unselected', () => {
    const res = evaluateAll(createInitialScreenerState());
    expect(res.ready).toBe(false);
    expect(res.eligible.length).toBe(0);
    expect(res.pending.length).toBe(0);
    expect(res.briefingNote).toBe('');
  });

  it('never screens reference-only profiles and keeps closed profiles out of candidates', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 3;
    state.onsetUnit = 'days';
    const res = evaluateAll(state);
    const all = ['eligible', 'pending', 'soon', 'excluded', 'closed', 'incomplete'].flatMap(k => res[k].map(i => i.trial.acronym));
    expect(all).not.toContain('PICASSO');
    expect(all).not.toContain('DISCOVERY');
    // No stored profile is closed after the 2026-12-10 removals; a closed profile is still never a candidate.
    expect(res.closed).toEqual([]);
    const closed = { ...trialByAcronym('TESTED'), status: 'closed' };
    expect(evaluateAll(state, [closed]).closed.map(i => i.trial.acronym)).toEqual(['TESTED']);
  });
});

describe('time category + onset-window sorting', () => {
  it('maps onset days to the right phase', () => {
    expect(patientTimeCategory(0.5)).toBe('hyperacute');
    expect(patientTimeCategory(10)).toBe('acute_subacute');
    expect(patientTimeCategory(120)).toBe('subacute_chronic');
  });

  it('scores trial/patient category proximity highest on exact match', () => {
    expect(getTimeSortingScore('hyperacute', 'hyperacute')).toBe(3);
    expect(getTimeSortingScore('subacute_chronic', 'hyperacute')).toBe(1);
  });

  it('sorts a result bucket by onset-window proximity (descending score)', () => {
    // Hyperacute patient: hyperacute-category trials should sort ahead of
    // subacute_chronic ones within the same bucket.
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 12;
    state.onsetUnit = 'hours';
    state.age = 65;
    state.nihss = 8;
    state.aspects = 8;
    state.preMrs = 0;
    state.anteriorCirculation = true;
    const res = evaluateAll(state);
    const bucket = res.pending; // first-pass trials surface here
    expect(bucket.length).toBeGreaterThanOrEqual(2);
    const scores = bucket.map((i) =>
      getTimeSortingScore(i.trial.timeCategory, res.timeCategory)
    );
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i]);
    }
  });
});

describe('screening summary generation', () => {
  it('lists inputs, act-now candidates with NCT, status, phase and pathway, then not-met reasons', () => {
    const state = createInitialScreenerState();
    state.classification = 'ischemic';
    state.onsetVal = 12;
    state.onsetUnit = 'hours';
    state.age = 65;
    state.nihss = 8;
    state.aspects = 8;
    state.preMrs = 0;
    state.anteriorCirculation = true;
    const res = evaluateAll(state);
    const text = res.briefingNote;
    // Every profile was rechecked on 2026-12-25 and CLARITY's registry record reads RECRUITING, so no exception is named.
    expect(text).toMatch(/^TRIAL SCREEN — first pass \(registry checked 2026-12-25\)\nStatuses are overall registry statuses at that check, except where marked "locally" \(dated local study-team check\); local site activation is otherwise not confirmed\./);
    expect(text).toContain('- CLARITY (NCT07174414) · Recruiting (registry)');
    expect(text).not.toContain('registry not yet updated');
    expect(text).toContain('Inputs: Ischemic stroke · LKW 12.0 h · age 65 · NIHSS 8 · pre-mRS 0 · ASPECTS 8');
    expect(res.pending.length).toBeGreaterThan(0);
    // Every pending study still has an unknown modeled fact, so none is a potential match.
    expect(res.pending.every(item => item.completeness === 'insufficient-information')).toBe(true);
    expect(text).toContain('POTENTIAL MATCH (0) — every modeled criterion met; not a definitive match\n- None under the entered facts.');
    expect(text).toMatch(new RegExp(`INSUFFICIENT INFORMATION \\(${res.pending.length}\\) — at least one modeled fact unknown`));
    expect(text).toMatch(/- STEP \(NCT06289985\) · Recruiting \(registry\) · Phase N\/A · window Presentation ≤ 24 hours \(app screens ≤ 30 h\) · \d+ modeled facts? unknown/);
    expect(text).toContain('Pathway: Consult Stroke Research Coordinator');
    // Studies for another stroke type are omitted; only informative misses remain.
    expect(text).toContain('DOES NOT MEET DOCUMENTED CRITERIA (1)\n- TESTED: Pre-stroke mRS must be exactly 3 or 4');
    expect(text).not.toMatch(/Requires ICH/);
    expect(text).not.toContain(GENERIC_CONFIRMATION);
    expect(text.trim().split('\n').pop()).toBe('First-pass registry screen — confirm full criteria, local activation and consent. Screening does not determine treatment eligibility.');
  });

  it('reports no matches for an empty parameter set with classification only', () => {
    const state = createInitialScreenerState();
    state.classification = 'tia';
    state.onsetVal = 200;
    state.onsetUnit = 'days'; // outside every TIA window
    const res = evaluateAll(state);
    // CLARITY's window ends at 180 days; INTERCEPT stays possible only if the
    // patient was on OAC at the index event (6–52-week group), which is unknown.
    expect(res.briefingNote).toContain('Inputs: TIA · LKW 6.7 mo');
    // INTERCEPT is not yet open locally (2026-12-11), so it is listed under LATER with its local label.
    // 2026-12-26 (T2): LATER is written with the same group() detail as the groups above it, so the
    // copied note carries the "To confirm" and pathway lines its card shows.
    expect(res.briefingNote).toContain('INSUFFICIENT INFORMATION (0) — at least one modeled fact unknown\n- None under the entered facts.');
    expect(res.briefingNote).toContain('LATER (1) — before window or not yet open\n- INTERCEPT (NCT05723926) · Not yet open locally (registry: recruiting)');
    expect(res.briefingNote.split('\n')[1]).toBe('Statuses are overall registry statuses at that check, except where marked "locally" (dated local study-team check); local site activation is otherwise not confirmed.');
    expect(res.briefingNote).toContain('DOES NOT MEET DOCUMENTED CRITERIA (1)\n- CLARITY: Stroke/TIA occurred > 180 days ago');
  });
});

describe('exported UI metadata', () => {
  it('exposes onset presets and exclusion items', () => {
    expect(ONSET_PRESETS.length).toBe(6);
    expect(EXCLUSION_ITEMS.length).toBeGreaterThan(30);
    EXCLUSION_ITEMS.forEach((it) => {
      expect(it.id).toMatch(/^ex/);
      expect(Array.isArray(it.classifications)).toBe(true);
      expect(Array.isArray(it.trials)).toBe(true);
    });
  });
});
