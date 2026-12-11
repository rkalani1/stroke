// Trials review 2026-12-10: every remaining profile re-read on ClinicalTrials.gov (full records).
// CAPTIVA (NCT05047172) and CAPPRICORN-1 (NCT06393712), both active and not recruiting, were removed at the
// owner's request. CLARITY (NCT07174414) now reads RECRUITING (last update posted 2026-11-18).
import { describe, expect, it } from 'vitest';
import { screenerTrials } from '../screenerTrials.js';
import { createInitialScreenerState, evaluateAll, evaluateTrialEligibility, buildScreenerParams, toConfirm } from '../screener-eval.js';

const trial = acronym => screenerTrials.find(t => t.acronym === acronym);
const evaluate = (acronym, facts) => {
  const state = { ...createInitialScreenerState(), ...facts };
  return evaluateTrialEligibility(trial(acronym), buildScreenerParams(state));
};

describe('catalog after the 2026-12-10 review', () => {
  // 7.14.0 adds eleven reference profiles (still none closed).
  it('keeps 24 profiles, only DISCOVERY closed (locally), and no trace of the removed studies', () => {
    expect(screenerTrials).toHaveLength(24);
    // DISCOVERY closed locally on 2026-12-11 (study-team report); nothing else is closed.
    expect(screenerTrials.filter(t => t.status === 'closed').map(t => t.acronym)).toEqual(['DISCOVERY']);
    const text = JSON.stringify(screenerTrials);
    for (const gone of ['CAPTIVA', 'NCT05047172', 'CAPPRICORN', 'NCT06393712', 'ALN-APP']) expect(text).not.toContain(gone);
  });
  it('drops the ahead-of-registry caveats from CLARITY', () => {
    const c = trial('CLARITY');
    expect(c.externalMetadata).toMatchObject({ registryStatus: 'RECRUITING', registryLastUpdatePosted: '2026-11-18', verificationDate: '2026-12-10' });
    expect(JSON.stringify(c)).not.toMatch(/NOT_YET_RECRUITING|maintainer/);
  });
});

describe('CLARITY wording', () => {
  it('names the ischemic-stroke pathway when it is the one met', () => {
    const r = evaluate('CLARITY', { classification: 'ischemic', onsetVal: 30, onsetUnit: 'days', age: 65 });
    expect(r.matchedCriteria).toContain('Ischemic stroke (qualifying event)');
    expect(trial('CLARITY').eligibility.criteria.filter(c => c.operator === 'or').flatMap(c => c.branches).every(b => b.label)).toBe(true);
  });
  it('states 180 days as the randomization window and a lower risk of the time-to-first-event composite', () => {
    // NCT07174414 inclusion 3 ("Can be randomized within 180 days") and the primary outcome (time to first MACE, up to 5 years).
    const h = trial('CLARITY').sourceHypothesisText;
    expect(h).toMatch(/randomized within 180 days after ischemic stroke or high-risk TIA/);
    expect(h).toMatch(/lowers the risk of ischemic stroke, acute myocardial infarction or ischemic vascular death \(time to first event, up to 5 years of follow-up\)/);
    expect(h).not.toMatch(/reduces the time to first|started within 180 days/);
  });
});

describe('VERIFY registry exclusions 7, 10 and 11 (NCT05338697)', () => {
  it('stores them and asks for them', () => {
    const ex = trial('VERIFY').exactExclusionCriteria.join(' ');
    expect(ex).toMatch(/Co-enrollment in a trial of an intervention targeting the incident stroke/);
    expect(ex).toMatch(/substantially affect functional status/);
    expect(ex).toMatch(/unlikely survival at 90 days/);
    const c = toConfirm(evaluate('VERIFY', { classification: 'ischemic' })).join(' ');
    expect(c).toMatch(/no co-enrollment in a trial of an acute-treatment or rehabilitation\/recovery intervention/);
    expect(c).toMatch(/survival to 90 days unlikely/);
  });
});

describe('labels and pathways', () => {
  it('uses the registry term for STEP branch 2', () => {
    const r = evaluateAll({ ...createInitialScreenerState(), classification: 'ischemic', onsetVal: 3, onsetUnit: 'hours', age: 70, nihss: 10, aspects: 8, preMrs: 0, vessel: 'm2_m3_nd' });
    const step = [...r.eligible, ...r.pending].find(i => i.trial.acronym === 'STEP');
    expect(step.matchedCriteria).toContain('Meets Branch 2 (Medium/distal vessel occlusion: NIHSS ≥ 8 + non-dominant/co-dominant M2 or M3)');
    expect(JSON.stringify(trial('STEP'))).not.toContain('Severe MVO');
  });
  it('uses generic consult pathways', () => {
    expect(trial('SCOUTS-3').pathway).toBe('Consult Stroke Research Coordinator / Inpatient Rehab Team');
    expect(trial('TELE-REHAB-2').pathway).toBe('Consult Rehab Research Coordinator');
    expect(screenerTrials.map(t => t.pathway).join(' ')).not.toMatch(/EPIC/);
  });
  it('starts every stored criterion with a capital letter or a lowercase abbreviation', () => {
    for (const t of screenerTrials) for (const line of [...t.exactInclusionCriteria, ...t.exactExclusionCriteria]) {
      expect(/^[^a-z]/.test(line) || /^(mRS|eGFR)\b/.test(line), `${t.acronym}: ${line}`).toBe(true);
    }
  });
});
