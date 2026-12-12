// src/evidence/localStudies.js
//
// Local studies reported by the stroke study team that have no public
// registry record, so they cannot carry a screener profile (every profile is
// sourced from ClinicalTrials.gov). They are listed for reference only, never
// screened, and stay institution-clean: no investigator, site or contact
// names. Each status names its source and date.

import localStudiesData from './localStudies.json' with { type: 'json' };

export const localStudies = localStudiesData;
export const LOCAL_STUDY_PATHWAY = 'Ask the stroke research coordinator.';
export const localStudyNames = list => {
  const names = list.map(study => study.name);
  return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

export default localStudies;
