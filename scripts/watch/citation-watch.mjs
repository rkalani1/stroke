#!/usr/bin/env node
// Monthly literature, retraction and label watch. Reports only; content changes still go through review.
//  1. Literature: stroke randomized trials, meta-analyses and guidelines from the last 35 days in major
//     journals that the Evidence data do not yet cite.
//  2. Retractions: cited PMIDs that PubMed now types as retracted, or that carry an expression of concern.
//  3. Labels: DailyMed versions of the drug labels cited in Evidence (compared with the previous report).
import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
const out = process.argv[2] || 'citation-watch.md';
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const corpus = ['src/reference/acute-topics.json', 'src/reference/clinic-topics.json', 'src/reference/expanded-vascular.json', 'src/reference/expanded-care.json', 'src/reference/studies.json', 'src/reference/coverage.json', 'src/reference/study-sources.json'].map(read).join('\n');
const cited = [...new Set([...corpus.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{6,9})/g)].map(match => match[1]))];
const eutils = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const pause = () => new Promise(resolve => setTimeout(resolve, 400));
async function json(url) { for (let attempt = 0; attempt < 4; attempt++) { const response = await fetch(url); if (response.ok) return response.json(); await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1))); } throw new Error(`PubMed request failed: ${url}`); }
const journals = ['N Engl J Med', 'Lancet', 'JAMA', 'BMJ', 'Lancet Neurol', 'JAMA Neurol', 'Stroke', 'Eur Stroke J'].map(name => `"${name}"[ta]`).join(' OR ');
const term = `(stroke[tiab] OR "intracerebral hemorrhage"[tiab] OR "subarachnoid hemorrhage"[tiab] OR "transient ischemic attack"[tiab]) AND (randomized controlled trial[pt] OR meta-analysis[pt] OR guideline[pt] OR practice guideline[pt]) AND (${journals}) AND ("last 35 days"[edat])`;
const search = await json(`${eutils}/esearch.fcgi?db=pubmed&retmode=json&retmax=200&term=${encodeURIComponent(term)}`);
const fresh = search.esearchresult.idlist.filter(id => !cited.includes(id));
const summaries = async ids => { const result = {}; for (let i = 0; i < ids.length; i += 150) { await pause(); Object.assign(result, (await json(`${eutils}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.slice(i, i + 150).join(',')}`)).result); } return result; };
const newRecords = fresh.length ? await summaries(fresh) : {};
const flagged = [];
const citedRecords = await summaries(cited);
for (const id of cited) {
  const record = citedRecords[id]; if (!record) continue;
  const types = record.pubtype || [];
  if (types.some(type => /Retracted Publication|Expression of Concern/i.test(type))) flagged.push(`- [PMID ${id}](https://pubmed.ncbi.nlm.nih.gov/${id}/) ${record.title} — ${types.join(', ')}`);
}
const labels = [...new Set([...corpus.matchAll(/dailymed\.nlm\.nih\.gov\/dailymed\/(?:drugInfo|lookup)\.cfm\?setid=([0-9a-f-]{36})/g)].map(match => match[1]))];
const labelRows = [];
for (const setid of labels) {
  await pause();
  try {
    const response = await fetch(`https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${setid}/history.json`);
    const history = response.ok ? (await response.json()).data || [] : [];
    const latest = history[0];
    labelRows.push(`| [${setid}](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${setid}) | ${latest ? `version ${latest.spl_version}, published ${latest.published_date}` : 'unavailable'} |`);
  } catch (error) { labelRows.push(`| ${setid} | ${error.message} |`); }
}
const body = [
  `Citation watch on ${new Date().toISOString().slice(0, 10)} (${cited.length} cited PMIDs).`, '',
  '## New stroke trials, meta-analyses and guidelines not yet cited (last 35 days)',
  fresh.length ? fresh.map(id => newRecords[id] ? `- [PMID ${id}](https://pubmed.ncbi.nlm.nih.gov/${id}/) ${newRecords[id].source} ${newRecords[id].pubdate}: ${newRecords[id].title}` : `- PMID ${id}`).join('\n') : 'None found.', '',
  '## Retraction or expression-of-concern flags on cited PMIDs', flagged.length ? flagged.join('\n') : 'None.', '',
  '## DailyMed label versions cited in Evidence', labelRows.length ? ['| Set ID | Latest |', '|---|---|', ...labelRows].join('\n') : 'No DailyMed labels cited.', '',
  'Triage each item against its primary source before any content change. Label versions are listed every month for comparison with the dates recorded in each source access note (and with last month\'s report); "unavailable" means the DailyMed lookup failed.'
].join('\n');
fs.writeFileSync(out, body + '\n');
console.log(body);
// The label table has no stored baseline to diff against, so the monthly report is always published (with any lookup failures).
fs.writeFileSync(process.env.GITHUB_OUTPUT || '/dev/null', `changed=${fresh.length || flagged.length || labelRows.length ? 'true' : 'false'}\n`, { flag: 'a' });
