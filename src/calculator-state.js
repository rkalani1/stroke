// The Calculators entries: age, sex, weight and height once for every worksheet (`note`), and each worksheet's own
// answers (`supplementary`). Held in memory only: moving to another tab and back keeps them, a reload clears them,
// and nothing is stored or sent.
export const newCalculatorState = () => ({ note: { age: '', sex: '', weight: '', heightCm: '' }, weightUnit: 'kg', supplementary: {} });
const answered = value => value && typeof value === 'object' ? Object.values(value).some(answered) : (value ?? '') !== '';
export const hasCalculatorEntries = state => answered(state.note) || answered(state.supplementary);
// Entries this old may belong to an earlier patient, whose weight would otherwise set the next one's dose.
export const STALE_ENTRIES_MS = 2 * 3600000;
