// Shared deterministic search. Queries stay in memory and never form URLs.
// Self-contained (no imports): the service worker bundles validReferenceData from this file.
// Filler words dropped from multi-word searches so a whole question still matches.
export const STOPWORDS = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'in', 'on', 'and', 'or', 'with', 'when', 'what', 'how', 'is', 'after', 'do', 'i', 'vs', 'by', 'at', 'can', 'should', 'give', 'within', 'too', 'ago']);
export const CARE_SETTINGS = [['all', 'All settings'], ['on-call', 'On call'], ['hospital', 'Hospital'], ['clinic', 'Clinic']];
// Brand names and shorthand → the words the records use for the same drug, test or condition, never a different one.
// Where the site only has a neighbor (TCAR, CHADS2, Amulet), the name keeps its own word too: nothing matches it, and the
// global search offers the neighbor as a closest match.
export const NAMES = {
  __proto__: null,
  activase: 'alteplase', actilyse: 'alteplase', metalyse: 'tenecteplase', txa: 'tranexamic acid', htn: 'hypertension', cardene: 'nicardipine', cleviprex: 'clevidipine',
  eliquis: 'apixaban', xarelto: 'rivaroxaban', zarelto: 'rivaroxaban', pradaxa: 'dabigatran', savaysa: 'edoxaban', lixiana: 'edoxaban', coumadin: 'warfarin', jantoven: 'warfarin', lovenox: 'enoxaparin', clexane: 'enoxaparin', fragmin: 'dalteparin', arixtra: 'fondaparinux', angiomax: 'bivalirudin',
  kcentra: 'pcc', balfaxar: 'pcc', beriplex: 'pcc', octaplex: 'pcc', praxbind: 'idarucizumab', andexxa: 'andexanet', ondexxya: 'andexanet', ffp: 'plasma', plt: 'platelets', cryo: 'cryoprecipitate', phytonadione: 'vitamin k', ac: 'anticoagulation', oac: 'anticoagulation', resume: 'restart',
  plavix: 'clopidogrel', brilinta: 'ticagrelor', brilique: 'ticagrelor', integrilin: 'eptifibatide', sunharbo: 'asundexian', lipitor: 'atorvastatin', crestor: 'rosuvastatin', zetia: 'ezetimibe', repatha: 'evolocumab', ozempic: 'semaglutide',
  keppra: 'levetiracetam', aed: 'asm', leqembi: 'lecanemab', kisunla: 'donanemab', botox: 'botulinum', sugar: 'glucose', ga: 'general anesthesia', ppx: 'prophylaxis', scds: 'ipc', hob: 'head of bed', dido: 'door in door out',
  iph: 'ich', sdh: 'subdural hematoma', cvt: 'cerebral venous thrombosis', cvst: 'cerebral venous thrombosis', dvst: 'cerebral venous thrombosis', csvt: 'cerebral venous thrombosis', icad: 'sicas', icas: 'sicas', lacune: 'lacunar', nih: 'nihss', nihs: 'nihss', dizzy: 'dizziness', dysphasia: 'aphasia', dnr: 'dnar', peds: 'pediatric',
  chadsvasc: 'cha2ds2 vasc', chads2vasc: 'cha2ds2 vasc', chads2: 'chads2 cha2ds2 vasc', tcar: 'tcar carotid', amulet: 'amulet laao', ef: 'lvef', tte: 'echo', tee: 'echo', ilr: 'loop recorder', holter: 'rhythm monitoring', zio: 'rhythm monitoring',
  ii: '2', iii: '3', trials: 'trial'
};
// Whole-word clinical aliases, applied to queries and records alike so either spelling matches.
// One table for Evidence, global search and the Calculators filter. NFKD turns subscript and superscript digits (CHA\u2082DS\u2082, ABCD\u00b2) into plain ones.
const ALIASES = [
  // Spelling first: British forms (haemorrhage, anaesthesia, oedema, paediatric, embolisation), the usual slips in
  // "hemorrhage", "non-disabling" as one word, "82kg" or "24 hours" as "82 kg" and "24 h", and "130 to 150" as "130-150".
  [/a(?=em|esth|etiol|ediat)|o(?=esoph|ea\b)/g, ''],
  [/(\b|l)oed/g, '$1ed'],
  [/isation\b/g, 'ization'],
  [/\bhem+or+h?a[gh]+e/g, 'hemorrhage'],
  [/\bnon (?=[a-z])/g, 'non'],
  [/\b(?:versus|v)\b/g, 'vs'],
  [/(\d) to (?=\d)/g, '$1 '],
  [/(\d) ?(?:hours?|hrs?|h)\b/g, '$1 h'],
  [/(\d)(k?g|lbs?|[cm]m|m[gl])\b/g, '$1 $2'],
  // One word form for queries and records alike, so a plural or a verb form still finds the same records.
  // Only these clinical words: the normalized text is read elsewhere, so "nondisabling" keeps its form.
  [/\bstatins\b/g, 'statin'],
  [/\bthrombectomies\b/g, 'thrombectomy'],
  [/\bscreen(?:ing|ings|ed|s)\b/g, 'screen'],
  [/\bbleed(?:ing|s)\b/g, 'bleed'],
  [/\bseizures\b/g, 'seizure'],
  [/\baneurysms\b/g, 'aneurysm'],
  // "ASA" is aspirin, except in "AHA/ASA".
  [/\b(aha )?asa\b/g, (match, aha) => aha ? match : 'aspirin'],
  [/\bdual antiplatelets?(?: therapy)?\b/g, 'dual antiplatelet therapy dapt'],
  [/\b(?:(?:3|23\.4|hypertonic) saline|hypertonic|mannitol)\b|^23\.4$/g, 'osmotherapy'],
  [/\bhemorrhagic conversion\b/g, 'hemorrhagic transformation'],
  [/\bclot busters?\b/g, 'thrombolytic'],
  [/\bamaurosis fugax\b/g, 'amaurosis'],
  [/\b(?:t?lkw|lkn|lsn|last (?:known|seen) (?:normal|well))\b/g, 'last known well'],
  [/\bw[ao]ke ?up\b/g, 'wake up'],
  [/\bwork up\b/g, 'workup'],
  [/\b(?:a ?fib|af)\b/g, 'atrial fibrillation'],
  [/\b(?:rt ?pa|t ?pa)\b/g, 'alteplase'],
  [/\btnk(?:ase)?\b/g, 'tenecteplase'],
  [/\b(?:doac|noac|direct oral anticoagulant)s?\b/g, 'direct oral anticoagulant'],
  [/\blvos?\b/g, 'large vessel occlusion'],
  [/\bmevos?\b/g, 'medium vessel occlusion'],
  [/\b(?:mechanical thrombectomy|evt|mt)\b/g, 'thrombectomy'],
  [/\b(?:(?:iv|intravenous) thrombolysis|ivt)\b/g, 'thrombolysis'],
  [/\b(?:thrombo)?lytics\b/g, 'thrombolytic'],
  [/\b(?:thrombo)?lysed?\b/g, 'thrombolysis'],
  [/\breversal agents?\b/g, 'reversal'],
  [/\bdeep vein thrombosis\b/g, 'dvt'],
  [/\bvenous thromboembolism\b/g, 'vte'],
  [/\b(?:obstructive )?sleep apnea\b|\bosa\b/g, 'sleep apnea'],
  [/\babc (?:over )?2\b/g, 'abc2'],
  [/\bafter (thromb(?:olysis|ectomy)|alteplase|tenecteplase)\b/g, 'post $1'],
  // Intra-arterial, except in the trial name EXTEND-IA.
  [/\b(extend )?ia (?=alteplase|tenecteplase)/g, (match, extend) => extend ? match : 'intra arterial '],
  // Prefixed forms keep their own word and add the base one, so ICH, SAH, BP, CT, BNP, MCA, DCS and TICI (which
  // match only at word starts) still find sICH, aSAH, SBP/DBP, NCCT, NT-proBNP, HMCAS, tDCS and mTICI, and "sICH" stays specific.
  [/\b(?:s(ich)|a(sah)|[sd](bp)|nc(ct)|pro(bnp)|h(mca)s|t(dcs)|m(tici))\b/g, '$& $1$2$3$4$5$6$7$8']
];
// Decimals stay whole ("0.25").
export const normalizeSearch = value => ALIASES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), String(value || '').normalize('NFKD').replace(/['\u2019]s\b|[\u0300-\u036f]/g, '').toLowerCase().replace(/(?:[^a-z0-9.]|\.(?!\d))+/g, ' ').trim())
  .replace(/\w+/g, word => NAMES[word] || word);
// A letter-only term of up to four letters ("TIA", "DAPT") matches only at a word start, so "TIA"
// skips "initiation"; identifiers with digits ("tr2") and longer terms match anywhere.
export const wordStart = term => /^[a-z]{1,4}$/.test(term);
export const hasTerm = (text, term) => wordStart(term) ? ` ${text}`.includes(` ${term}`) : text.includes(term);
// Records never change after the reference load, so each records array keeps its identifier patterns and
// each record its normalized search and rank texts; a keystroke then costs a substring test per record.
const prepared = new WeakMap();
function prepare(records) {
  let entry = prepared.get(records);
  if (!entry) {
    // Join digit boundaries only for known identifiers, not clinical phrases such as "DAPT 21 days".
    const identifiers = records.filter(record => /\d/.test(record.id)).map(record => {
      const parts = normalizeSearch(record.id).match(/[a-z]+|\d+/g);
      return new RegExp(`\\b${parts.map(part => /^\d+$/.test(part) ? '\\d+' : part).join(' *')}\\b`, 'g');
    });
    const searchableText = value => identifiers.reduce((text, pattern) => text.replace(pattern, name => name.replace(/ /g, '')), normalizeSearch(value));
    entry = { searchableText, texts: new WeakMap() };
    prepared.set(records, entry);
  }
  return entry;
}
export function searchReference(records, query = '', setting = 'all') {
  const { searchableText, texts } = prepare(records);
  const textOf = record => {
    let cached = texts.get(record);
    if (!cached) {
      cached = {
        searchable: searchableText([record.id, record.title, record.category || '', record.question || '', record.summary || '', ...(record.atAGlance || []).flatMap(row => [row.situation, row.action]), ...(record.alerts || []).map(alert => alert.text), ...(record.doses?.rows || []).flatMap(row => [row.drug, row.use, row.dose, row.limits]), ...(record.consider || []), record.caution || '', ...(record.recommendations || []).flatMap(rec => [rec.text, rec.id]), record.headline || '', record.population || '', record.comparison || '', record.result || '', record.later || '', ...record.keywords, ...record.sources.map(source => source.title)].join(' ')),
        exact: [record.id, record.title, ...record.keywords, ...(record.recommendations || []).map(rec => rec.id)].map(searchableText),
        title: ` ${searchableText(record.title)} `
      };
      texts.set(record, cached);
    }
    return cached;
  };
  const phrase = searchableText(query), words = phrase.split(' ').filter(Boolean);
  // A whole question ('what is the bp target for ich') matches like its content words, and 'ELAN trial' like 'ELAN'.
  const content = words.filter(term => !STOPWORDS.has(term) && !/^(?:trials?|study)$/.test(term)), terms = words.length > 1 && content.length ? content : words;
  // Best match first: every word in the title, then the whole query as an id, title or keyword, then its words
  // among those names. Earlier names are more central; a record that only mentions the words in its text ranks last.
  const holds = (text, term) => text.includes(wordStart(term) ? ` ${term} ` : ` ${term}`), place = at => at < 0 ? 0 : 1 + 1 / (at + 1);
  const rank = record => {
    const { exact, title } = textOf(record), names = exact.slice(0, 2 + record.keywords.length).map(name => ` ${name} `);
    return (terms.every(term => holds(title, term)) ? 2 : 0) + Math.max(place(exact.indexOf(phrase)), place(exact.indexOf(terms.join(' '))) / 2) + terms.reduce((sum, term) => sum + place(names.findIndex(name => holds(name, term))), 0) / terms.length;
  };
  const matched = records.filter(record => (setting === 'all' || record.settings.includes(setting)) && terms.every(term => hasTerm(textOf(record).searchable, term)));
  if (!terms.length) return matched;
  // Rank each match once; the stable sort keeps the data order within a rank.
  return matched.map(record => ({ record, rank: rank(record) })).sort((a, b) => b.rank - a.rank).map(item => item.record);
}
// Whether the query is the study's own name, however it is spaced ("chance 2", "ELAN trial"); "HOPE (post-EVT BP)" is HOPE.
const bareName = value => normalizeSearch(value).replace(/ (?:trial|study)$| /g, '');
export const namesStudy = (study, query) => [study.id, study.title.split(/ [—(]/)[0]].some(name => bareName(name) === bareName(query));
// Whether a word of the query is in the topic's title or keywords. A topic that only mentions the words somewhere in
// its text ("dapt duration" in the dissection topic) is listed, but not called the best match.
export const namesTopic = ({ id, title, keywords }, query) => query.split(/\s+/).some(word => word && !STOPWORDS.has(word.toLowerCase()) && searchReference([{ id, title, keywords, sources: [] }], word).length > 0);
// One slip of the hand: a wrong, missing, extra or swapped letter. Two slips can turn one drug into another
// (nifedipine and nimodipine), so they are never read as a typo.
export function oneSlip(typed, word) {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i += 1;
  const a = typed.slice(i), b = word.slice(i);
  return a.slice(1) === b.slice(1) || a === b.slice(1) || a.slice(1) === b || a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2);
}
// What to try when nothing matches: the query with each unknown word read as the title word or keyword one slip
// away ("tenectaplase dose"), or else its known words one at a time ("dapt duration" → dapt, duration).
export function alternativeQueries({ topics, studies }, query) {
  const found = words => words.length > 0 && [topics, studies].some(records => searchReference(records, words.join(' ')).length > 0);
  const names = [...topics, ...studies].flatMap(record => `${record.title.split(' — ')[0]} ${record.keywords.join(' ')}`.match(/[A-Za-z][A-Za-z0-9-]{3,}/g) || []);
  const words = query.trim().split(/\s+/).filter(word => word.length > 2 && !STOPWORDS.has(word.toLowerCase())).map(word => found([word]) ? word : word.length > 3 && names.find(name => oneSlip(word.toLowerCase(), name.toLowerCase()))).filter(Boolean);
  return found(words) ? [words.join(' ')] : [...new Set(words)];
}
// A topic's bedside bottom line: the opening sentence of its summary, shown verbatim in the
// collapsed Evidence row. A sentence ends at . ! or ? followed by a space and a capital, digit or
// opening bracket, outside parentheses, and not after an abbreviation or a one-letter initial,
// in any case ("U.S. label", "e.g. DOAC", "vs. 4.1%", "Approx. 40%", "Dec. 22, 2025"); an
// all-capital acronym still ends one ("before MT. Then"). Decimals never split ("0.25 mg/kg").
const ABBREVIATION_END = /\b(?:vs|e\.g|i\.e|etc|approx|al|dr|no|fig|ca|cf|ref|pts?|inj|min|max|mo|yrs?|wks?|h|hrs?|st|mt|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|[a-z])$/i;
export function bottomLine(text) {
  return summarySentences(text)[0] || '';
}
// The summary split at the same sentence boundaries as bottomLine, each sentence verbatim, so a
// long topic summary can be read as a scannable list. Joining the parts with one space restores
// the stored text exactly (whitespace between sentences is normalized to a single space).
export function summarySentences(text) {
  const value = String(text || '').trim();
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === '(' || char === '[') depth += 1;
    else if ((char === ')' || char === ']') && depth > 0) depth -= 1;
    else if (depth === 0 && '.!?'.includes(char) && /^\s+["'“(\[]?[A-Z0-9]/.test(value.slice(i + 1)) && (/\b[A-Z]{2,}$/.test(value.slice(0, i)) || !ABBREVIATION_END.test(value.slice(0, i)))) {
      parts.push(value.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  const rest = value.slice(start).trim();
  if (rest) parts.push(rest);
  return parts;
}
// The quick-answer cells break no line between a number and its unit ("within 1 h"), COR and its class, or before a dot.
export const unbroken = value => value.replace(/(COR) (?=\d)|(\d) (?=(?:h|min|mL|mg|units)\b)| (?=·)/g, '$1$2\u00a0');
// A grade or source line without this library's record ids: "AHA 2026 · COR 1 · ais-2026-98, -84" shows as
// "AHA 2026 · COR 1". Pages, sections, PICO questions and a guideline's own numbers ("Rec 1-1") stay.
export const displaySource = value => unbroken(value.replace(/ · [a-z-]+-20\d\d-[\w.-]+(?:, -[\w.-]+)*/g, ''));
// Stable in-page id for an Evidence section heading (section index targets).
export const sectionId = name => `evidence-section-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
// ACC/AHA class (1, 2a, 2b, 3), GRADE strength or an ungraded statement. "Not stated" marks a class whose source
// gives no level of evidence (some AHA slides for the 2026 ICH guideline), so no LOE is shown.
export function recommendationLabels(rec) {
  if (/^[123]/.test(rec.cor)) return { cor: `COR ${rec.cor}`, loe: rec.loe === 'Not stated' ? '' : `LOE ${rec.loe}`, tone: rec.cor.startsWith('3') ? /no benefit/i.test(rec.cor) ? 'cor-neutral' : 'cor-3' : `cor-${rec.cor}` };
  // GRADE strength with certainty; ICAA/WSO native Strong/Weak strength carries no certainty grade ("Ungraded").
  if (['Strong', 'Conditional', 'Weak'].includes(rec.cor)) return { cor: rec.cor, loe: rec.loe === 'Ungraded' ? '' : `${rec.loe} certainty`, tone: rec.cor === 'Strong' ? 'cor-1' : 'cor-2b' };
  return { cor: rec.cor === 'Statement' ? 'Ungraded statement' : rec.cor, loe: rec.loe === 'Ungraded' ? '' : rec.loe, tone: 'cor-neutral' };
}
// Ungraded scientific-statement items (labelled "Ungraded statement") are counted and headed
// apart from graded guideline recommendations, so a statement is never presented as graded.
export function recommendationGroups(recs = []) {
  const ungraded = recs.filter(rec => rec.cor === 'Statement').length, graded = recs.length - ungraded;
  return { graded, ungraded, heading: graded ? `Guideline recommendations${ungraded ? ' and statements' : ''}` : 'Ungraded statements' };
}
export function referenceText(record) {
  const recommendation = rec => { const label = recommendationLabels(rec); return `• ${rec.text} (${[label.cor, label.loe].filter(Boolean).join(', ')}; ${rec.source})`; };
  const recs = (record.recommendations || []).map(recommendation);
  const glance = (record.atAGlance || []).map(row => `• ${row.situation}: ${row.action} (${row.grade})`);
  // A copied dose keeps its limits and source, and the note above it.
  const doses = record.doses ? [`Doses: ${record.doses.basis}\n${record.doses.rows.map(row => `• ${row.drug} (${row.use}): ${row.dose.replaceAll('\n', '; ')}. ${row.limits} [${row.cites.map(cite => cite.label).join('; ')}]`).join('\n')}`] : [];
  const alerts = (record.alerts || []).map(alert => `ALERT: ${alert.text} (${alert.label})`);
  const body = record.summary ? [...alerts, ...(glance.length ? [`At a glance:\n${glance.join('\n')}`] : []), ...doses, record.summary, ...(recs.length ? [`${recommendationGroups(record.recommendations).heading}:\n${recs.join('\n')}`] : []), ...record.consider.map(item => `• ${item}`), `Limits: ${record.caution}`] : [...(record.headline ? [`Key result: ${record.headline}`] : []), `Question: ${record.question}`, `Population: ${record.population}`, `Comparison: ${record.comparison}`, `Result: ${record.result}`, ...(record.later ? [`Later data: ${record.later}`] : []), `Limits: ${record.limits}`];
  return [record.title, ...body, ...record.sources.map(source => `${source.title} (${source.year}; ${source.type}). ${source.url}\nSource checked ${source.checkedAt}: ${source.access}`)].join('\n\n');
}
const text = value => typeof value === 'string' && value.trim().length > 0;
const strings = value => Array.isArray(value) && value.every(text);
const id = value => text(value) && /^[a-z0-9-]+$/.test(value);
const https = value => typeof value === 'string' && /^https:\/\/[^\s]+$/.test(value);
// Optional guideline recommendations on topics: quoted, or paraphrased where the source may not be reproduced.
export const validRecommendations = value => value === undefined || Array.isArray(value) && value.length > 0 && value.every(rec => rec && ['text', 'cor', 'loe', 'source', 'id'].every(field => text(rec[field]))) && new Set(value.map(rec => rec.id)).size === value.length;
export function validCalculatorDefinitions(definitions) {
  return Array.isArray(definitions) && definitions.length > 0 && new Set(definitions.map(record => record?.id)).size === definitions.length && definitions.every(record => record && id(record.id) && ['name', 'category', 'limits', 'sourceLabel', 'reviewScope'].every(key => text(record[key])) && https(record.sourceUrl) && (!record.verificationUrl || https(record.verificationUrl)) && Array.isArray(record.fields) && record.fields.every(field => field && text(field.key) && text(field.label) && ['truth', 'select', 'choice', 'number'].includes(field.type) && (!['select', 'choice'].includes(field.type) ? field.options === undefined : Array.isArray(field.options) && field.options.length > 0 && field.options.every(option => Array.isArray(option) && option.length === 2 && option.every(text)))) && (!record.shared || Array.isArray(record.shared) && record.shared.every(key => ['age','sex','weight','height'].includes(key))) && (!record.regions || Array.isArray(record.regions) && record.regions.every(region => region && text(region.key) && text(region.label) && [1,2].includes(region.weight))));
}
export function validReferenceData(envelope, version) {
  const data = envelope?.data;
  return envelope?._meta?.appVersion === version && envelope?._meta?.schemaVersion === '2.0.0' && validCalculatorDefinitions(data?.calculators) &&
    ['topics', 'studies'].every(key => Array.isArray(data?.[key]) && data[key].length > 0 && new Set(data[key].map(record => record?.id)).size === data[key].length && data[key].every(record => record && id(record.id) && text(record.title) && strings(record.keywords) && strings(record.settings) && record.settings.length && record.settings.every(setting => ['on-call','hospital','clinic'].includes(setting)) && Array.isArray(record.sources) && record.sources.length && record.sources.every(source => source && ['title','type','checkedAt','access'].every(field => text(source[field])) && Number.isInteger(source.year) && typeof source.url === 'string' && /^https:\/\/[^\s]+$/.test(source.url)) && (key === 'topics' ? text(record.category) && ['summary','caution'].every(field => text(record[field])) && strings(record.consider) && record.consider.length && validRecommendations(record.recommendations) && Array.isArray(record.related) && record.related.every(link => text(link.label) && /^#\/(?:encounter|tools|protocols|evidence|trials)(?:\/[a-z0-9-]+){0,2}$/.test(link.href)) : ['question','population','comparison','result','limits'].every(field => text(record[field])) && (record.headline === undefined || text(record.headline)) && (record.later === undefined || text(record.later)) && Number.isInteger(record.year) && (record.relatedTopic === '' || id(record.relatedTopic))))) && data.studies.every(study => !data.topics.some(topic => topic.id === study.id)) && data.studies.every(study => study.relatedTopic === '' || data.topics.some(topic => topic.id === study.relatedTopic));
}
