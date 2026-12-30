// Route identities of the worksheets scored in supplementary-calculators-extra.js and bedside-calculators.js, which
// load with the Calculators surface. Kept separate so routing stays in the initial graph without them.
export const BEDSIDE_IDS = ['nihss', 'gcs', 'ich-volume', 'ich-score', 'crcl', 'tnk', 'dawn', 'defuse3', 'large-core', 'dapt'];
export const EXTRA_SUPPLEMENTARY_IDS = [...BEDSIDE_IDS, 'chadsva', 'canadian-tia', 'race', 'lams', 'fast-ed', 'boston-v2', 'evt-2026', 'doac-label', 'heidelberg-bleeding'];
