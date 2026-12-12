// Global quick search. Pure and deterministic: the index is built from the
// shipped navigation targets and the versioned reference download. Queries
// stay in memory; nothing here reads or writes Encounter values.
import { ENCOUNTER_TOOLS } from './calculator-utilities.js';
import { PROTOCOL_TARGETS } from './protocol-navigation.js';
import { STOPWORDS, normalizeSearch as normalize, hasTerm, wordStart } from './reference-search.js';

// The Evidence normalizer and alias table (afib, rt-PA, DOAC, LVO, ABC/2…), so both searches agree.
const compact = value => normalize(value).replace(/ /g, '');

// Bedside wording → the terms the records use. A synonym-only match ranks below every literal match.
const TERM_SYNONYMS = {
  alteplase: ['thrombolysis'], tenecteplase: ['thrombolysis'], tpa: ['alteplase', 'thrombolysis'], tnk: ['tenecteplase'],
  lkw: ['last known well', 'onset', 'wake'], febrile: ['fever', 'temperature'], fever: ['temperature'], pyrexia: ['fever'],
  hypotension: ['hypovolemia', 'vasopressor'], wakeup: ['wake'], bleed: ['hemorrhage'], haemorrhage: ['hemorrhage'],
  sich: ['symptomatic intracranial hemorrhage', 'post lytic', 'heidelberg']
};

export const SEARCH_GROUPS = ['Go to', 'Protocols', 'Calculators', 'Evidence', 'Studies', 'Trials', 'External'];
const NAVIGATION_GROUPS = SEARCH_GROUPS.slice(0, 3);

const NAVIGATION = [
  { title: 'Encounter', href: '#/encounter', keywords: 'consult case workspace note' },
  { title: 'Context, baseline & timing', href: '#/encounter', focus: 'context-title', keywords: 'LKW last known well onset age weight diagnosis mRS' },
  { title: 'Examination & imaging', href: '#/encounter', focus: 'exam-title', keywords: 'NIHSS BP blood pressure glucose CT CTA perfusion ASPECTS vessel' },
  { title: 'Safety & decision review', href: '#/encounter', focus: 'safety-title', keywords: 'contraindications anticoagulant DOAC thrombolysis decision EVT IVT' },
  { title: 'Documentation & handoff', href: '#/encounter', focus: 'handoff-title', keywords: 'note Pulsara Epic summary copy handoff consent disposition' },
  { title: 'Protocols · Ischemic stroke / TIA', href: '#/protocols/ischemic', keywords: 'pathway algorithm AIS' },
  { title: 'Protocols · Intracerebral hemorrhage', href: '#/protocols/ich', keywords: 'ICH hemorrhage pathway algorithm' },
  { title: 'Trials · screener', href: '#/trials', keywords: 'study enrollment research' },
  { title: 'Trials · eligibility tables', href: '#/trials/tables', keywords: 'inclusion exclusion criteria' },
  { title: 'Trials · database', href: '#/trials/database', keywords: 'registry NCT' },
  { title: 'Evidence', href: '#/evidence', keywords: 'guidelines statements topics studies' },
  { title: 'Calculators', href: '#/tools', keywords: 'scores scales tools' }
];

const EXTERNAL = [
  { title: 'Telestroke Map', href: 'https://rkalani1.github.io/telestroke-expansion-map/', keywords: 'sites hospitals network map' },
  { title: 'UpToDate Expert AI', href: 'https://ai.uptodate.com/', keywords: 'reference AI uptodate' },
  { title: 'OpenEvidence', href: 'https://www.openevidence.com/', keywords: 'reference AI' }
];

const PROTOCOL_KEYWORDS = {
  'qr-dose': 'tenecteplase alteplase TNK tPA thrombolytic dose weight table bolus infusion mL',
  'qr-bp': 'blood pressure SBP DBP targets goal post-IVT 185/110 180/105 labetalol nicardipine clevidipine post-EVT ICH SAH hypertension hypertensive HTN',
  'qr-reversal': 'anticoagulant reversal ICH DOAC NOAC INR 4F-PCC PCC Kcentra idarucizumab Praxbind protamine vitamin K warfarin Coumadin Jantoven apixaban Eliquis rivaroxaban Xarelto edoxaban Savaysa dabigatran Pradaxa heparin enoxaparin Lovenox dalteparin fondaparinux argatroban bivalirudin andexanet antiplatelet',
  'qr-sich': 'symptomatic hemorrhage after thrombolysis sICH tnk tenecteplase alteplase tpa lytic bleed bleeding cryoprecipitate tranexamic acid TXA aminocaproic Amicar fibrinogen headache vomiting nausea neurological neuro deterioration decline worsening acute hypertension',
  'qr-angioedema': 'orolingual angioedema tongue lip swelling intubation icatibant epinephrine methylprednisolone diphenhydramine airway ACE inhibitor thrombolysis',
  'qr-ich-surgery': 'ICH surgery neurosurgery evacuation craniotomy cerebellar hemorrhage EVD ventriculostomy IVH hydrocephalus minimally invasive MIS ENRICH deterioration decline worsening neurological',
  'qr-sah': 'subarachnoid hemorrhage SAH aneurysm thunderclap headache lumbar puncture xanthochromia nimodipine coil clip EVD',
  evt: 'thrombectomy EVT eligibility LVO ASPECTS anterior ICA M1 M2 DAWN DEFUSE',
  posterior: 'basilar BAO vertebral posterior circulation pc-ASPECTS ATTENTION BAOCHE thrombectomy EVT',
  'large-core': 'large core ASPECTS 3-5 SELECT2 ANGEL-ASPECT TENSION thrombectomy',
  mevo: 'medium distal vessel occlusion MeVO DISTAL ESCAPE-MeVO M3 ACA PCA',
  swallow: 'dysphagia swallow screen aspiration NPO',
  'ivt-card': 'IVT eligibility thrombolysis wake-up extended window decision',
  contraindications: 'IVT contraindications exclusions thrombolysis absolute relative',
  'safety-pause': 'safety pause time-out timeout pre-thrombolytic checklist IVT',
  ivh: 'intraventricular hemorrhage IVH hydrocephalus EVD ventriculostomy',
  'qr-edema': 'malignant MCA edema hemicraniectomy decompression cerebellar infarct suboccipital EVD osmotherapy',
  'qr-supportive': 'supportive care oxygen glucose temperature fever dysphagia swallow VTE seizure prophylaxis',
  reversal: 'anticoagulant reversal 4F-PCC PCC Kcentra idarucizumab Praxbind protamine vitamin K warfarin apixaban rivaroxaban dabigatran heparin',
  'post-lytic': 'symptomatic hemorrhage sICH cryoprecipitate tranexamic acid TXA bleeding after thrombolysis headache vomiting nausea neurological deterioration decline worsening',
  angioedema: 'orolingual angioedema airway icatibant thrombolysis',
  bp: 'blood pressure SBP DBP targets goal post-IVT labetalol nicardipine clevidipine 185/110 180/105 hypertension hypertensive HTN',
  'post-evt': 'after thrombectomy blood pressure reperfusion TICI'
};

// Quick-reference cards render on both protocol tabs; `protocolSub` keeps an ICH
// encounter on its own tab when a card is opened from search.
export function buildSearchIndex(reference, { protocolSub = 'ischemic' } = {}) {
  const records = [];
  NAVIGATION.forEach(item => records.push({ ...item, group: 'Go to', id: `nav:${item.title}` }));
  Object.entries(PROTOCOL_TARGETS).forEach(([key, target]) => records.push({
    id: `protocol:${key}`, group: 'Protocols', title: target.label || target.heading || key,
    subtitle: target.quick ? 'Quick reference' : target.sub === 'ich' ? 'ICH protocol' : 'Ischemic protocol',
    href: `#/protocols/${target.quick ? target.only || protocolSub : target.sub}/${key}`, keywords: PROTOCOL_KEYWORDS[key] || ''
  }));
  ENCOUNTER_TOOLS.forEach(tool => records.push({ id: `tool:${tool.id}`, group: 'Calculators', title: tool.name, subtitle: 'Encounter', href: `#/encounter/${tool.id}`, keywords: tool.aliases }));
  (reference?.calculators || []).forEach(calc => records.push({ id: `calc:${calc.id}`, group: 'Calculators', title: calc.name, subtitle: calc.category, href: `#/tools/${calc.id}`, keywords: [calc.id, calc.category, ...(calc.aliases ? [calc.aliases] : [])].join(' ') }));
  (reference?.topics || []).forEach(topic => records.push({ id: `topic:${topic.id}`, group: 'Evidence', title: topic.title, subtitle: topic.category, href: `#/evidence/${topic.id}`, keywords: [topic.id, ...(topic.keywords || [])].join(' '), body: topic.summary }));
  (reference?.studies || []).forEach(study => records.push({ id: `study:${study.id}`, group: 'Studies', title: study.title, subtitle: String(study.year || ''), href: `#/evidence/${study.id}`, keywords: [study.id, ...(study.keywords || [])].join(' '), body: [study.question, study.population, study.result].join(' ') }));
  // A trial opens the Database filtered to it.
  (reference?.trials || []).forEach(trial => records.push({ id: `trial:${trial.acronym}`, group: 'Trials', title: trial.acronym, subtitle: trial.subtitle || '', href: `#/trials/database?q=${encodeURIComponent(trial.acronym)}`, keywords: [trial.nct, trial.keywords].filter(Boolean).join(' '), body: trial.body }));
  EXTERNAL.forEach(item => records.push({ ...item, group: 'External', id: `ext:${item.title}`, external: true }));
  return records.map(record => ({ ...record, _title: normalize(record.title), _titleCompact: compact(record.title), _keys: normalize(record.keywords), _keysCompact: compact(record.keywords), _body: normalize(record.body) }));
}

// Every term must match the title, keywords or summary text. Records whose every
// term is a whole word of the name or an alias ("ABC/2" for ICH volume) come first
// (exact), then the score favours exact names, title prefixes, title words, keywords
// and body text. Short letter-only terms match at word starts (hasTerm).
export function searchIndex(index, query, limit = 40) {
  const phrase = normalize(query);
  if (!phrase) return [];
  // Filler words never have to match ("when to start anticoagulation").
  const terms = phrase.split(' ').filter((term, _, all) => all.length === 1 || !STOPWORDS.has(term));
  const phraseCompact = phrase.replace(/ /g, ''), wording = ` ${terms.join(' ')} `;
  const scored = [];
  for (const record of index) {
    let score = 0, exact = true, viaSynonym = false;
    for (const term of terms) {
      const scoreOf = word => {
        const anywhere = !wordStart(word);
        return ` ${record._title} `.includes(` ${word} `) ? 6
          : ` ${record._title}`.includes(` ${word}`) ? 5
            : anywhere && (record._title.includes(word) || record._titleCompact.includes(word)) ? 3
              : ` ${record._keys} `.includes(` ${word} `) || anywhere && record._keysCompact.includes(word) ? 3
                : hasTerm(record._keys, word) ? 2
                  : hasTerm(record._body, word) ? 1 : 0;
      };
      let termScore = scoreOf(term), literal = termScore > 0;
      // A thrombolytic drug name also finds records written in IVT terms; such a record ranks below every literal match.
      if (!termScore) for (const alternative of TERM_SYNONYMS[term] || []) { const alt = scoreOf(alternative); if (alt) { termScore = 1; viaSynonym = true; break; } }
      if (!termScore) { score = 0; break; }
      exact &&= literal && ` ${record._title} ${record._keys} `.includes(` ${term} `);
      score += termScore;
    }
    if (!score) continue;
    if (record._title === phrase || record._titleCompact === phraseCompact) { score += 20; exact = true; }
    else if (record._title.startsWith(phrase)) score += 8;
    if (NAVIGATION_GROUPS.includes(record.group)) score += 1;
    // A topic answers the question; on an equal match it comes before a study card that names the same term.
    if (record.group === 'Evidence') score += 1;
    // Named: the title is the query or begins with it as whole words ("DIRECT-MT", "CT perfusion").
    // Phrase: the title or keywords hold the query's words in order, filler words aside.
    scored.push([score + (exact ? 100 : 0) - (viaSynonym ? 50 : 0), { ...record, exact, named: record._titleCompact === phraseCompact || `${record._title} `.startsWith(`${phrase} `), phrase: [record._title, record._keys].some(text => ` ${text} `.includes(wording)) }]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title)).slice(0, limit).map(([, record]) => record);
}

// Groups keep the predictable SEARCH_GROUPS order. The lead group holds the best
// navigation match (Go to, Protocols, Calculators) when there is one, otherwise the
// best match overall, so Enter opens it. A navigation match never leads a better one:
// partial words over exact ones, or scattered words over a record the query names
// ("DIRECT-MT"). A study or topic that only holds the query in its keywords ("ICH blood
// pressure") does not displace a protocol that matches every word.
// Long result sets show the top few per group and report how many are hidden
// ([group, shown, hiddenCount]).
export function groupResults(results, { perGroup = 5, expanded = [] } = {}) {
  const top = results[0];
  const lead = (results.find(record => NAVIGATION_GROUPS.includes(record.group) && (record.exact || !top.exact) && (record.phrase || !top.named)) || top)?.group;
  const capped = results.length > 12;
  return SEARCH_GROUPS.map(group => [group, results.filter(record => record.group === group)])
    .filter(([, items]) => items.length)
    .sort(([a], [b]) => (b === lead) - (a === lead))
    .map(([group, items]) => {
      const shown = capped && !expanded.includes(group) ? items.slice(0, perGroup) : items;
      return [group, shown, items.length - shown.length];
    });
}
