// Structural/source-access validation only; this does not certify clinical currency.
import { validCalculatorDefinitions, validRecommendations } from '../src/reference-search.js';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';

const SETTINGS = new Set(['on-call', 'hospital', 'clinic']);
const SOURCE_TYPES = new Set(['Guideline', 'Scientific statement', 'Science advisory', 'Clinical policy', 'Randomized trial', 'Observational study', 'Meta-analysis', 'Drug label', 'Practice advisory', 'Consensus statement', 'Report', 'Educational resource', 'Policy statement', 'Position statement', 'Performance measures', 'Practice update', 'Correction']);
const text = value => typeof value === 'string' && value.trim().length > 0;
const COR_VALUES = /^(?:1|2a|2b|3: (?:No Benefit|Harm)|Strong|Conditional|Weak|Statement)$/;
const slug = value => text(value) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const strings = value => Array.isArray(value) && value.every(text);

export function publicSourceUrl(value) {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(url.hostname) &&
      !/(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(url.hostname);
  } catch { return false; }
}

// supersededBy on a guideline source: the PMID or DOI of the edition that replaced it as a whole (see check-currency.mjs).
export const supersedingId = value => typeof value === 'string' && /^(?:[1-9]\d{5,8}|10\.\d{4,9}\/\S+)$/.test(value);

function checkedDate(value, now) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= now;
}

export function validateClinicalReference(data, { now = new Date() } = {}) {
  const errors = [];
  if (!data || !['topics', 'studies'].every(key => Array.isArray(data[key]) && data[key].length)) {
    return ['Clinical reference requires nonempty topics and studies arrays'];
  }
  if (!validCalculatorDefinitions(data.calculators)) errors.push('Invalid calculator presentation definitions');
  const ids = new Set();
  const topicIds = new Set(data.topics.map(record => record?.id));
  const studyIds = new Set(data.studies.map(record => record?.id));
  const validYear = value => Number.isInteger(value) && value >= 1900 && value <= now.getUTCFullYear();
  for (const kind of ['topics', 'studies']) for (const record of data[kind]) {
    const name = `${kind}/${record?.id || '(missing id)'}`;
    const fail = message => errors.push(`${name}: ${message}`);
    if (!record || typeof record !== 'object' || Array.isArray(record)) { fail('record must be an object'); continue; }
    if (!slug(record.id)) fail('invalid slug id');
    if (ids.has(record.id)) fail('duplicate id');
    ids.add(record.id);
    if (kind === 'topics' && !text(record.category)) fail('clinical category required');
    if (!text(record.title) || !strings(record.keywords)) fail('title and keyword strings required');
    if (!Array.isArray(record.settings) || !record.settings.length || record.settings.some(setting => !SETTINGS.has(setting)) || new Set(record.settings).size !== record.settings.length) fail('invalid or duplicate care settings');
    if (!Array.isArray(record.sources) || !record.sources.length) fail('at least one source required');
    else for (const source of record.sources) {
      if (!source || !['title', 'access'].every(field => text(source[field])) || !SOURCE_TYPES.has(source.type) || !validYear(source.year)) fail('incomplete source identity, type, year or access scope');
      if (!publicSourceUrl(source?.url)) fail('source URL must be public HTTPS without credentials');
      if (!checkedDate(source?.checkedAt, now)) fail('source checkedAt must be a valid, nonfuture date');
      if (source?.supersededBy !== undefined && !supersedingId(source.supersededBy)) fail('source supersededBy must be a PMID or DOI');
    }
    if (kind === 'topics') {
      if (record.atAGlance !== undefined && (!Array.isArray(record.atAGlance) || record.atAGlance.length < 3 || record.atAGlance.length > 8 || !record.atAGlance.every(row => row && ['situation', 'action', 'grade'].every(field => text(row[field])) && Object.keys(row).length === 3))) fail('atAGlance must be 3–8 rows of situation, action and grade');
      if (record.alerts !== undefined && (!Array.isArray(record.alerts) || !record.alerts.length || !record.alerts.every(alert => alert && ['text', 'label', 'url'].every(field => text(alert[field])) && Object.keys(alert).length === 3 && record.sources?.some(source => source?.url === alert.url)))) fail('alerts must be a nonempty list of text, label and url, each url one of this card\'s sources');
      if (record.doses !== undefined) {
        // Every dose names its limits and cites a source that is on this card.
        const { basis, rows } = record.doses || {}, urls = new Set((record.sources || []).map(source => source?.url));
        const complete = row => row && ['drug', 'use', 'dose', 'limits'].every(field => text(row[field])) && Object.keys(row).length === 5 && Array.isArray(row.cites) && row.cites.length > 0 && row.cites.every(cite => text(cite?.label) && urls.has(cite.url));
        if (!text(basis) || !Array.isArray(rows) || !rows.length || !rows.every(complete) || new Set(rows.map(row => `${row.drug} ${row.use}`)).size !== rows.length) fail('doses must have a basis and unique rows of drug, use, dose, limits and cites from this card\'s sources');
      }
      if (!['summary', 'caution'].every(field => text(record[field])) || !strings(record.consider) || record.consider.length < 2 || record.consider.length > 4) fail('summary, caution and 2–4 review questions required');
      if (!validRecommendations(record.recommendations)) fail('recommendations must be a nonempty list of {text, cor, loe, source, id} with unique ids');
      if (record.recommendations?.some(rec => !COR_VALUES.test(rec.cor))) fail('recommendation class must be ACC/AHA 1/2a/2b/3, GRADE Strong/Conditional, ICAA/WSO Strong/Weak or Statement');
      if (!Array.isArray(record.related)) fail('related routes must be an array');
      else for (const link of record.related) {
        const href = link?.href;
        // Constrain complete paths before parsing; legacy parsers accept some extra segments.
        const shape = typeof href === 'string' && /^#\/(?:tools(?:\/[a-z0-9-]+)?|evidence(?:\/[a-z0-9-]+)?|trials(?:\/(?:screener|tables|database|completed(?:\/[a-z0-9-]+)?))?)$/.test(href);
        const route = shape ? parseWorkspaceRoute(href) : null;
        if (!text(link?.label) || !route || route.surface === 'retired' || (route.surface === 'evidence' && route.focusId && !topicIds.has(route.focusId) && !studyIds.has(route.focusId)) || (route.surface === 'trials' && route.focusId && !studyIds.has(route.focusId))) fail(`unknown or unsafe related route ${String(href)}`);
      }
    } else {
      if (!['question', 'population', 'comparison', 'result', 'limits'].every(field => text(record[field])) || !validYear(record.year)) fail('study year, population, comparison, result and limits required');
      if (record.headline !== undefined && !text(record.headline)) fail('study headline must be text when present');
      // Later evidence from the same trial, or a participant-level pooling that includes it.
      if (record.later !== undefined && !text(record.later)) fail('study later data must be nonempty text when present');
      if (typeof record.relatedTopic !== 'string' || (record.relatedTopic !== '' && !topicIds.has(record.relatedTopic))) fail('relatedTopic must identify a topic or be empty');
    }
  }
  return errors;
}
