import { reviewedNumber } from '../reviewed-number.js';
import { calculateTNKDoseReviewed, calculateAlteplaseDoseReviewed } from '../calculators.js';

// A recorded IV thrombolytic dose checked against the agent maximum and the dose for the recorded weight. TNK matches
// either reference the Encounter offers (weight-based, or the US label bands). The 10% tolerance is a design choice that
// allows for rounding and preparation; it is not a guideline number. `differsFrom` lists the calculated doses (mg) when
// the recorded one matches none of them; it is empty when it matches one or no usable weight is recorded.
const AGENTS = {
  TNK: { max: 25, calculated: weight => ['guideline', 'fda-label'].map(authority => calculateTNKDoseReviewed(weight, authority)?.calculatedDose) },
  Alteplase: { max: 90, calculated: weight => [calculateAlteplaseDoseReviewed(weight)?.totalDose] }
};
export function reviewAdministeredDose({ drug, weight, dose }) {
  const agent = AGENTS[drug], given = reviewedNumber(dose);
  if (!agent || !(given > 0)) return { aboveMax: 0, differsFrom: [] };
  const calculated = [...new Set(agent.calculated(weight).map(Number).filter(mg => mg > 0))];
  // The margin keeps an exact 10% (64.8 mg for 72 mg) inside the tolerance despite binary rounding.
  return { aboveMax: given > agent.max ? agent.max : 0, differsFrom: calculated.every(mg => Math.abs(given - mg) > mg * 0.1 + 1e-9) ? calculated : [] };
}
