// src/evidence/screenerTrials.js
//
// Canonical study profiles used by the bedside Trial Screener
// (src/components/TrialScreener.jsx), the criteria tables and the study
// database, and evaluated by the pure engine in src/evidence/screener-eval.js.
//
// COMPLIANCE: every object is institution-clean — zero identifiers, every
// trial carries `noContactInfo: true`, pathways are generic ("Consult Stroke
// Research Coordinator …"). `localActivationStatus` stays `not_assessed`
// unless the local study team has reported otherwise; then it is `pending`
// (not yet open) or `not_enrolling`, with `localCheckDate` and a sourceGaps
// note, and the label says "locally" so it is never read as registry status.
// Profiles flagged `referenceOnly` (criteria-table/Database references) and
// profiles that are not enrolling are never offered as screening candidates.

import trialsData from './screenerTrials.json' with { type: 'json' };

export const CTGOV_FIRST_PASS_NOTE =
  'First-pass ClinicalTrials.gov summary: not all registry criteria, protocol details, local activation requirements, or consent rules are encoded in this screening summary.';

// The shared first-pass note is stored once and leads every profile's sourceGaps.
export const screenerTrials = trialsData.map(trial => ({ ...trial, sourceGaps: [CTGOV_FIRST_PASS_NOTE, ...(trial.sourceGaps || [])] }));

export default screenerTrials;
