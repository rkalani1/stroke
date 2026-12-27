// Six phase groups, projected from the canonical study profiles. Full stored
// criteria are shared with Database; reference-only profiles (not screened)
// appear here when recruiting. Profiles that are not enrolling are Database-only.
import { screenerTrials } from './screenerTrials.js';
// Sentence case, as the phase headings and every other label outside the protected Protocols content
// are: these are the names the table's accessible name and the copy label are built from, so a
// screen-reader user and a sighted colleague hear and read the same group name. They must stay
// identical to PHASE_DISPLAY in src/components/EligibilityTables.jsx, which renders the heading.
export const PHASE_LABELS = {"acute": "Acute (onset ≤ 24 hours)", "inpatient": "Inpatient (admission to day 30)", "outpatient": "Outpatient (day 14 onward)"};
export const CATEGORY_LABELS = {"ischemic": "Ischemic stroke", "ich": "Intracerebral hemorrhage (ICH)"};
const groups = [
  {
    "id": "ischemic-acute",
    "category": "ischemic",
    "phase": "acute",
    "title": "Ischemic stroke — Acute (onset ≤ 24 hours)",
    "trials": [
      "STEP",
      "PICASSO",
      "ESTER-DOAC",
      "EVEREST",
      "ORION",
      "ReMEDy2",
      "Autologous mitochondria"
    ]
  },
  {
    "id": "ischemic-inpatient",
    "category": "ischemic",
    "phase": "inpatient",
    "title": "Ischemic stroke — Inpatient (admission to day 30)",
    "trials": [
      "VERIFY",
      "TESTED",
      "SCOUTS-3",
      "CLARITY",
      "INTERCEPT"
    ]
  },
  {
    "id": "ischemic-outpatient",
    "category": "ischemic",
    "phase": "outpatient",
    "title": "Ischemic stroke — Outpatient (day 14 onward)",
    "trials": [
      "CLARITY",
      "TELE-REHAB-2",
      "MR-PICS",
      "INTERCEPT",
      "HARNESS"
    ]
  },
  {
    "id": "ich-acute",
    "category": "ich",
    "phase": "acute",
    "title": "Intracerebral hemorrhage (ICH) — Acute (onset ≤ 24 hours)",
    "trials": [
      "MINUTE",
      "SATURN"
    ]
  },
  {
    "id": "ich-inpatient",
    "category": "ich",
    "phase": "inpatient",
    "title": "Intracerebral hemorrhage (ICH) — Inpatient (admission to day 30)",
    "trials": [
      "SATURN",
      "SCOUTS-3",
      "ASPIRE"
    ]
  },
  {
    "id": "ich-outpatient",
    "category": "ich",
    "phase": "outpatient",
    "title": "Intracerebral hemorrhage (ICH) — Outpatient (day 14 onward)",
    "trials": [
      "ASPIRE",
      "TELE-REHAB-2"
    ]
  }
];

const profileByAcronym = new Map(screenerTrials.map(trial => [trial.acronym, trial]));
const referenceTrial = acronym => {
  const profile = profileByAcronym.get(acronym);
  if (!profile) throw new Error(`Missing trial reference profile: ${acronym}`);
  if (!['enrolling', 'soon'].includes(profile.status)) throw new Error(`Criteria tables list enrolling profiles only: ${acronym}`);
  return {
    acronym, nct: profile.externalMetadata.nct || '', href: profile.externalMetadata.registryUrl || '',
    status: profile.status, registryStatus: profile.externalMetadata.registryStatus || null,
    localActivationStatus: profile.externalMetadata.localActivationStatus || 'not_assessed', localCheckDate: profile.externalMetadata.localCheckDate || null, referenceOnly: Boolean(profile.referenceOnly), summary: profile.conciseBedsideSummary,
    eligibility: profile.exactInclusionCriteria, exclusions: profile.exactExclusionCriteria,
    sourceDate: profile.externalMetadata.verificationDate || null,
    phase: profile.externalMetadata.phase || null, studyType: profile.externalMetadata.studyType || null,
    sourceGaps: profile.sourceGaps
  };
};
export const eligibilityTables = groups.map(group => ({ ...group, trials: group.trials.map(referenceTrial) }));
export const ELIGIBILITY_COMPLIANCE_NOTE = 'These tables summarize dated first-pass ClinicalTrials.gov checks; they are not complete eligibility protocols. Confirm the current registry record, approved local study materials and local activation before referral.';
export default eligibilityTables;
