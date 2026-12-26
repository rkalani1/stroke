// The TIA disposition review, as note entries.
//
// The Encounter shows this review on screen (src/components/TiaReadiness.jsx): the urgency verdict, how many of the
// high-risk features were explicitly reviewed, which were not, and the workup and follow-up gaps. A TIA note is the
// handover that decides admission against discharge, so the same three statements belong in the note rather than only
// the raw Yes/No selections they are read from.
//
// Takes the projection encounterTiaReadiness(state) returns (null outside an acute TIA encounter) and gives
// [label, value] pairs for the note's own entry() helper, so each line can be filtered by label like every other
// recommendation. Wording follows the screen; the review itself decides nothing.

const sentence = text => /[.!?]$/.test(String(text).trim()) ? String(text).trim() : `${String(text).trim()}.`;

export function tiaReadinessEntries(review) {
  if (!review) return [];
  // Five high-risk features (TIA_RISK_FIELDS); count them from the projection rather than importing the list.
  const total = review.reviewedCount + review.missing.length;
  return [
    ['TIA disposition review', `${sentence(review.text)}${review.concerns.length ? ` Recorded concerns: ${review.concerns.join('; ')}.` : ''}`],
    ['High-risk features reviewed', `${review.reviewedCount}/${total} explicitly reviewed${review.missing.length ? `; not yet reviewed: ${review.missing.join('; ')}` : ''}`],
    // An empty gap list is reached only by recording all three studies as completed and confirming both the same-day
    // workup and rapid follow-up, so it is stated as what was confirmed, never as a bare "none".
    ['TIA workup / follow-up gaps', review.gaps.length ? review.gaps.map(sentence).join(' ')
      : 'none; MRI / DWI, head / neck vascular imaging and ECG / rhythm workup recorded as completed, with same-day workup and rapid follow-up confirmed.']
  ];
}
