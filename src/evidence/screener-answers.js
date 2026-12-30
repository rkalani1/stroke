// How an answer on the Trials screener changes its state.

// Facts implied by "anticoagulant at onset". undefined clears a fact to unknown.
// LMWH is parenteral, so it says nothing about oral anticoagulant use.
export function anticoagulantFacts(kind) {
  switch (kind) {
    case 'none': return { takingOac: false, exclusions: { exDoacLmwhAtOnset: false } };
    case 'doac': return { takingOac: true, exclusions: { exDoacLmwhAtOnset: true } };
    case 'vka': return { takingOac: true, exclusions: { exDoacLmwhAtOnset: false } };
    case 'lmwh': return { takingOac: 'unselected', exclusions: { exDoacLmwhAtOnset: true } };
    default: return { takingOac: 'unselected', exclusions: { exDoacLmwhAtOnset: undefined } };
  }
}

// Every edit: merge the patch; an undefined exclusion is cleared.
export function answerFacts(state, patch) {
  const exclusions = { ...state.exclusions };
  for (const [id, value] of Object.entries(patch.exclusions || {})) {
    if (typeof value === 'boolean') exclusions[id] = value; else delete exclusions[id];
  }
  return { ...state, ...patch, exclusions };
}

// The anticoagulant choice also answers the facts it implies.
export const applyAnticoagulant = (state, kind) => answerFacts(state, { anticoagulant: kind || 'unselected', ...anticoagulantFacts(kind) });
