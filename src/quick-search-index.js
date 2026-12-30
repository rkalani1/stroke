// Global quick search. Pure and deterministic: the index is built from the
// shipped navigation targets and the versioned reference download. Queries
// stay in memory; nothing here reads or writes calculator entries.
import { NAMES, STOPWORDS, normalizeSearch as normalize, searchReference, hasTerm, wordStart, oneSlip } from './reference-search.js';

// Bedside wording → the terms the records use. A synonym-only match ranks below every literal match.
const TERM_SYNONYMS = {
  __proto__: null,
  alteplase: ['thrombolysis'], tenecteplase: ['thrombolysis'], thrombolytic: ['thrombolysis'], lytic: ['thrombolysis'], reverse: ['reversal'], reversing: ['reversal'], bleed: ['hemorrhage'],
  febrile: ['fever', 'temperature'], fever: ['temperature'], pyrexia: ['fever'], hypotension: ['hypovolemia', 'vasopressor'],
  a1c: ['diabetes'], hba1c: ['diabetes'], enoxaparin: ['lmwh'], dalteparin: ['lmwh'], warfarin: ['anticoagulation'],
  // The records say "anticoagulant" and "restart"; a clinician may type the other form.
  anticoagulation: ['anticoagulant'], anticoagulated: ['anticoagulant'], resumption: ['restart'], resume: ['restart'], resuming: ['restart']
};
// Whole phrases asked in other words than the records use; one without a record of its own keeps its name as one word
// that nothing matches, so the answer is marked as a closest match. "Aspirin vs clopidogrel" is not DAPT.
const PHRASES = [
  [/\b1 3 6 12\b/, 'anticoagulation timing'], [/^lytic$/, 'thrombolytic'], [/\b(?:thrombolysis|thrombolytic|alteplase|tenecteplase) (?:eligibility|exclusions?|exclusion criteria|checklist|criteria)\b/, 'thrombolysis contraindications'], [/\b(?:restart|resume)(?:ing)? (?:warfarin|apixaban|rivaroxaban|edoxaban|dabigatran|direct oral anticoagulant)\b/, 'restart anticoagulation'],
  [/\b(?:aspirin (?:and |plus )?clopidogrel|clopidogrel (?:and |plus )?aspirin)\b/, 'dapt'],
  [/\b(?:anticoagulation reversal|revers(?:e|al of|ing) anticoagulation)\b/, 'anticoagulant reversal'],
  [/\b(?:su?b?q heparin|heparin su?b?q)\b/, 'heparin prophylaxis'], [/\b(?:cardiac|event|heart) monitor(?:ing)?\b/, 'rhythm monitoring'], [/\bgroin puncture\b/, 'groinpuncture thrombectomy'], [/\bspot sign\b/, 'spotsign hematoma expansion'], [/\b(?:k centra|(?:4f|(?:4|four) factor) pcc)\b/, 'pcc'], [/\beye stroke\b/, 'retinal stroke']
];

export const SEARCH_GROUPS = ['Go to', 'Calculators', 'Evidence', 'Studies', 'Trials', 'External'];
const NAVIGATION_GROUPS = SEARCH_GROUPS.slice(0, 2);

const NAVIGATION = [
  { title: 'Trials · screener', href: '#/trials', keywords: 'study enrollment enrolling open recruiting research' },
  { title: 'Trials · eligibility tables', href: '#/trials/tables', keywords: 'inclusion exclusion criteria' },
  { title: 'Trials · database', href: '#/trials/database', keywords: 'registry NCT' },
  { title: 'Evidence', href: '#/evidence', keywords: 'guidelines statements topics studies' },
  { title: 'Calculators', href: '#/tools', keywords: 'calculator score scales tools' },
  { title: 'FTE calculator', href: '#/fte', keywords: 'faculty effort cFTE staffing shifts consult weeks clinic sessions' }
];

const EXTERNAL = [
  { title: 'Telestroke Map', href: 'https://rkalani1.github.io/telestroke-expansion-map/', keywords: 'sites hospitals network map' },
  { title: 'UpToDate Expert AI', href: 'https://ai.uptodate.com/', keywords: 'reference AI uptodate' },
  { title: 'OpenEvidence', href: 'https://www.openevidence.com/', keywords: 'reference AI' }
];

// Words that ask for the kind of record.
const KIND = { Calculators: 'score calculator', Studies: 'trial', Trials: 'trial' };

export function buildSearchIndex(reference) {
  const records = [];
  NAVIGATION.forEach(item => records.push({ ...item, group: 'Go to', id: `nav:${item.title}` }));
  (reference?.calculators || []).forEach(calc => records.push({ id: `calc:${calc.id}`, group: 'Calculators', title: calc.name, subtitle: calc.category, href: `#/tools/${calc.id}`, keywords: [calc.id, calc.category, ...(calc.aliases ? [calc.aliases] : [])].join(' ') }));
  (reference?.topics || []).forEach(topic => records.push({ id: `topic:${topic.id}`, group: 'Evidence', title: topic.title, subtitle: topic.category, href: `#/evidence/${topic.id}`, keywords: [topic.id, ...(topic.keywords || [])].join(' '), body: [topic.summary, ...(topic.atAGlance || []).flatMap(row => [row.situation, row.action])].join(' ') }));
  (reference?.studies || []).forEach(study => records.push({ id: `study:${study.id}`, group: 'Studies', title: study.title, subtitle: String(study.year || ''), href: `#/evidence/${study.id}`, keywords: [study.id, ...(study.keywords || [])].join(' '), body: [study.question, study.population, study.result, study.later].join(' ') }));
  // A trial opens the Database filtered to it.
  (reference?.trials || []).forEach(trial => records.push({ id: `trial:${trial.acronym}`, group: 'Trials', title: trial.acronym, subtitle: trial.subtitle || '', href: `#/trials/database?q=${encodeURIComponent(trial.acronym)}`, keywords: [trial.nct, trial.keywords].filter(Boolean).join(' '), body: trial.body }));
  EXTERNAL.forEach(item => records.push({ ...item, group: 'External', id: `ext:${item.title}`, external: true }));
  // The Evidence normalizer and name table, so both searches agree.
  const index = records.map(record => ({ ...record, _title: normalize(record.title), _keys: normalize(`${record.keywords} ${KIND[record.group] || ''}`), _body: normalize(record.body) }));
  return Object.assign(index, { topics: reference?.topics, studies: reference?.studies });
}

// Filler words never have to match. A number keeps its range and unit ("21 days", "185 110", "0.25 mg").
const termsOf = phrase => (phrase.match(/[\d.]+[a-z]?\b(?: [\d.]+[a-z]?\b)*(?: (?:h|days?|weeks?|months?|years?(?: old)?|k?g|lbs?|[cm]m|m[gl]|dl|mmhg|units)\b)*|\S+/g) || [])
  .filter((term, _, all) => all.length === 1 || !STOPWORDS.has(term));
// Joined and split spellings are one word ("stopbang", "FAST-ED", "INTERACT 2", "open evidence").
const spaced = text => [...text.replace(/ /g, '')].join(' ?');
// Whole word, word start or part of a word, in the title, the keywords or the text. A number counts whole, and in
// the text only with its unit or range. `keyed`: the word or its synonym is in the title or keywords.
function matcher(term) {
  const number = /^\d/.test(term), start = `${number ? '(?:^|[^\\d.])' : '(?:^| )'}${number || wordStart(term) ? term : spaced(term)}${/^\S*\d$/.test(term) ? '(?![\\w.])' : ''}`;
  const begins = new RegExp(start), whole = new RegExp(`${start}(?= |$)`), inside = text => number ? term.includes(' ') && begins.test(text) : hasTerm(text, term);
  return ({ _title, _keys, _body }) => ({
    score: whole.test(_title) ? 6 : begins.test(_title) ? 5 : inside(_title) ? 3 : begins.test(_keys) ? 3 : inside(_keys) ? 2 : inside(_body) ? 1 : 0,
    whole: whole.test(_title) || whole.test(_keys)
  });
}
function scorer(term) {
  const own = matcher(term), related = (TERM_SYNONYMS[term] || []).map(matcher);
  return record => {
    const { score, whole } = own(record), best = score || Math.max(0, ...related.map(match => match(record).score));
    // A synonym counts like the text.
    return { score: score || Math.min(best, 1), whole, keyed: best > 1, literal: score > 0 };
  };
}
// Every term must match the title, keywords or summary text. Records whose every
// term is a whole word of the name or an alias ("ABC/2" for ICH volume) come first
// (exact), then the score favours exact names, title prefixes, title words, keywords
// and body text. Short letter-only terms match at word starts (hasTerm).
function strictMatches(index, phrase) {
  // A bare number belongs to the word before it ("CHANCE 2"), so a patient's value ("mRS 2") does not match a number elsewhere in a name.
  const terms = termsOf(phrase).reduce((list, term) => /^[\d.]+[a-z]?$/.test(term) && list.length ? [...list.slice(0, -1), list.at(-1) + term] : [...list, term], []), scorers = terms.map(scorer);
  const opening = new RegExp(`^${spaced(phrase)}(.*)`), wording = new RegExp(`(?:^| )${terms.map(spaced).join(' ')}(?= |$)`);
  // A comparison ("tnk vs tpa") asks for evidence: a tool or card that names both does not lead.
  const comparison = / vs /.test(phrase);
  const scored = [];
  for (const record of index) {
    const held = [];
    // Stops at the first word that the record lacks.
    if (!scorers.every(score => held[held.push(score(record)) - 1].score)) continue;
    const rest = record._title.match(opening)?.[1], exact = rest === '' || held.every(({ whole }) => whole);
    let score = held.reduce((sum, term) => sum + term.score, exact && !comparison ? 100 : 0);
    if (rest !== undefined) score += rest ? 8 : 20;
    if (` ${record._title}`.startsWith(` ${terms[0]} `)) score += 1;
    if (NAVIGATION_GROUPS.includes(record.group)) score += comparison ? -20 : 1;
    // A topic answers the question; on an equal match it comes before a study card that names the same term.
    if (record.group === 'Evidence') score += 1;
    // A thrombolytic drug name also finds records written in IVT terms; such a record ranks below every literal match.
    if (!held.every(({ literal }) => literal)) score -= 50;
    // Named: the title is the query or begins with it as whole words ("DIRECT-MT", "CT perfusion").
    // Phrase: the title or keywords hold the query's words in order, filler words aside.
    scored.push([score, { ...record, exact, named: comparison || /^(?: |$)/.test(rest), phrase: !comparison && (wording.test(record._title) || wording.test(record._keys)) }]);
  }
  return scored.sort((a, b) => b[0] - a[0] || b[1].phrase - a[1].phrase || a[1].title.localeCompare(b[1].title)).map(([, record]) => record);
}

// Said beside the question: these words only break ties, and only where a title or keyword holds them.
const ASIDE = /^(?:h|goals?|targets?|limit|high|low|max|drip|gtt|new|screen|exam|stroke|patients?|treatment|therapy|eligib(?:le|ility)|dos(?:e|es|ing|age)|scores?|scales?|calculator|trial|study|criteria|indications?|syndrome|admission|post|reduction|mix(?:ing)?|reconstitution|vial|pump|rate)$/;

const REPERFUSION = 'topic:acute-reperfusion', LYTIC = /^(?:alteplase|tenecteplase|thrombolysis)$/;

// No record holds every word. First the full Evidence cards, for a word used nowhere else (a drug in one recommendation).
// Then leave out numbers, read an unknown word as the one it starts or misses by a letter, and search for the words that the
// best record holds; `closest` names them, and the caller must say that this is not an exact match.
function closestMatches(index, phrase) {
  const typed = termsOf(phrase), words = typed.filter(term => !/^\d/.test(term));
  const uses = term => TERM_SYNONYMS[term] || index.some(({ _title, _keys, _body }) => ` ${_title} ${_keys} ${_body} `.includes(` ${term} `));
  const known = words.every(term => uses(term));
  const cards = known && !words.some(term => LYTIC.test(term)) ? [] : [index.topics, index.studies].flatMap(list => list?.[0]?.sources ? searchReference(list, words.join(' ')) : []).map(({ id }) => id);
  if (!known) {
    // slice: without "topic:" or "study:".
    if (cards.length) return index.filter(({ id }) => cards.includes(id.slice(6))).map(record => words.length < typed.length ? { ...record, closest: words.join(' ') } : record);
  }
  const vocabulary = [...Object.keys(NAMES), ...index.flatMap(({ _title, _keys }) => `${_title} ${_keys}`.split(' '))];
  // The first letter is right. Short words are left alone: their neighbors are other words ("coreg", "core").
  const meant = term => /^[a-z]{3,}$/.test(term) && vocabulary.find(word => term.length > (NAMES[word] ? 2 : 4) && word.startsWith(term) || term.length > 3 && word[0] === term[0] && word.length > (NAMES[word] ? 4 : 6) && oneSlip(term, word)) || '';
  const read = term => uses(term) ? term : meant(term);
  // A dose or a weight asks about the dose; other numbers are the patient's.
  const terms = [...new Set(normalize(typed.map(term => /^\d/.test(term) ? / (?:k?g|lbs?|m[gl]|units)\b(?! dl)/.test(term) ? 'dose' : '' : read(term)).join(' ')).split(' '))].filter(Boolean);
  // The more words a record holds the better, then the rarer they are ("evt cancer" is about cancer); a word that no title or keyword uses says less.
  const columns = terms.map(term => {
    const held = index.map(scorer(term));
    return { term, held, weight: ASIDE.test(term) ? 0 : held.some(({ keyed }) => keyed) ? 100 + 100 / held.filter(({ score }) => score).length : 1 };
  });
  let closest = '', most = 0;
  index.forEach((record, row) => {
    const matched = columns.filter(({ held, weight }) => weight ? held[row].score : held[row].keyed), weight = matched.reduce((sum, column) => sum + column.weight + column.held[row].score, 0);
    if (weight > most && matched.some(column => column.weight)) { most = weight; closest = matched.map(({ term }) => term).join(' '); }
  });
  // The question is about the thrombolytic when no Evidence card speaks of it together with the other words ("dialysis tnk").
  const lytic = terms.find(term => LYTIC.test(term));
  if (lytic && closest && !cards.length && !closest.split(' ').includes(lytic)) closest = lytic;
  if (!closest) return [];
  // "sbp bp" is said as "sbp".
  const found = strictMatches(index, closest).map(record => ({ ...record, closest: closest.replace(/(\w+) \1\b/g, '$1') }));
  // Another word beside a thrombolytic may be a reason against it ("glioma tpa"): the overview leads, not the dose.
  if (LYTIC.test(closest) && words.some(term => !ASIDE.test(term) && !LYTIC.test(read(term)))) found.sort((a, b) => (b.id === REPERFUSION) - (a.id === REPERFUSION))[0].first = true;
  return found;
}

export function searchIndex(index, query, limit = 40) {
  // A question fits in 200 characters. A whole pasted chart would hold up every keystroke, and a very long word cannot be a pattern.
  const phrase = PHRASES.reduce((text, [pattern, words]) => text.replace(pattern, words), normalize(query.slice(0, 200)));
  if (!phrase) return [];
  const found = strictMatches(index, phrase);
  return (found.length ? found : closestMatches(index, phrase)).slice(0, limit);
}

// Groups keep the predictable SEARCH_GROUPS order. The lead group holds the best
// navigation match (Go to, Calculators) when there is one, otherwise the
// best match overall, so Enter opens it. A navigation match never leads a better one:
// partial words over exact ones, or scattered words over a record the query names
// ("DIRECT-MT"). Long result sets show the top few per group and report how many are hidden
// ([group, shown, hiddenCount]).
export function groupResults(results, { perGroup = 5, expanded = [] } = {}) {
  const top = results[0];
  const lead = (top?.first ? top : results.find(record => NAVIGATION_GROUPS.includes(record.group) && (record.exact || !top.exact) && (record.phrase || !top.named)) || top)?.group;
  const capped = results.length > 12;
  return SEARCH_GROUPS.map(group => [group, results.filter(record => record.group === group)])
    .filter(([, items]) => items.length)
    .sort(([a], [b]) => (b === lead) - (a === lead))
    .map(([group, items]) => {
      const shown = capped && !expanded.includes(group) ? items.slice(0, perGroup) : items;
      return [group, shown, items.length - shown.length];
    });
}
