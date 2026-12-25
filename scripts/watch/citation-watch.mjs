#!/usr/bin/env node
// Monthly literature, retraction, label and link watch. Reports only; content changes still go through review.
//  1. Literature: stroke randomized trials, meta-analyses and guidelines from the last 35 days in major
//     journals that the Evidence data do not yet cite.
//  2. Retractions: cited PMIDs that PubMed links to a retraction or an expression of concern.
//  3. Labels: DailyMed versions of the cited drug labels (compared with the previous report).
//  4. Links: guideline, label and other linked pages that answer 404 or 410. PubMed records are covered by 2,
//     ClinicalTrials.gov by the weekly registry check.
// It reads every source file of the app, so sources named in Encounter and Protocols are watched like those in Evidence.
import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
const out = process.argv[2] || 'citation-watch.md';
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const sources = fs.readdirSync(new URL('src/', root), { recursive: true }).filter(file => /\.(jsx?|json)$/.test(file) && !file.includes('__tests__')).map(file => `src/${file}`);
const corpus = [...sources, 'data/clinical-reference.json', 'data/sources.json', 'data/trials.json'].map(read).join('\n');
const cited = [...new Set([...corpus.matchAll(/(?:pubmed\.ncbi\.nlm\.nih\.gov\/|"pmid":\s*")(\d{6,9})/g)].map(match => match[1]))];
const eutils = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const pause = () => new Promise(resolve => setTimeout(resolve, 400));
async function json(url) {
  let cause;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      if (!body.esearchresult?.ERROR) return body; // a failed search can come with HTTP 200
      throw new Error(body.esearchresult.ERROR);
    } catch (error) { cause = error; }
    await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
  }
  throw new Error(`PubMed request failed: ${url}`, { cause });
}
const journals = ['N Engl J Med', 'Lancet', 'JAMA', 'BMJ', 'Lancet Neurol', 'JAMA Neurol', 'Stroke', 'Eur Stroke J'].map(name => `"${name}"[ta]`).join(' OR ');
// PubMed adds the publication type weeks after the record, when this window has moved on, so title and abstract count too.
const design = '(randomized controlled trial[pt] OR meta-analysis[pt] OR guideline[pt] OR practice guideline[pt] OR randomized[tiab] OR randomised[tiab] OR "randomly assigned"[tiab] OR "meta-analysis"[tiab] OR guideline[ti])';
const term = `(stroke[tiab] OR "intracerebral hemorrhage"[tiab] OR "subarachnoid hemorrhage"[tiab] OR "transient ischemic attack"[tiab]) AND ${design} AND (${journals}) AND ("last 35 days"[edat])`;
const search = await json(`${eutils}/esearch.fcgi?db=pubmed&retmode=json&retmax=200&term=${encodeURIComponent(term)}`);
const fresh = search.esearchresult.idlist.filter(id => !cited.includes(id));
const summaries = async ids => { const result = {}; for (let i = 0; i < ids.length; i += 150) { await pause(); Object.assign(result, (await json(`${eutils}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.slice(i, i + 150).join(',')}`)).result); } return result; };
const newRecords = fresh.length ? await summaries(fresh) : {};
// PubMed types the notice, not the paper, as "Expression of Concern", so ask which cited papers are linked to one.
const flagged = [];
for (let i = 0; i < cited.length; i += 150) {
  await pause();
  const notices = `(hasretractionin OR hasexpressionofconcernin OR "Retracted Publication"[pt]) AND (${cited.slice(i, i + 150).join(',')}[uid])`;
  const { idlist } = (await json(`${eutils}/esearch.fcgi?db=pubmed&retmode=json&retmax=200&term=${encodeURIComponent(notices)}`)).esearchresult;
  const records = idlist.length ? await summaries(idlist) : {};
  for (const id of idlist) flagged.push(`- [PMID ${id}](https://pubmed.ncbi.nlm.nih.gov/${id}/) ${records[id]?.title || ''}`);
}
const labels = [...new Set([...corpus.matchAll(/dailymed\.nlm\.nih\.gov\/dailymed\/(?:drugInfo|lookup)\.cfm\?setid=([0-9a-f-]{36})/g)].map(match => match[1]))];
const labelRows = [];
for (const setid of labels) {
  await pause();
  try {
    const response = await fetch(`https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${setid}/history.json`, { signal: AbortSignal.timeout(15000) });
    const history = response.ok ? (await response.json()).data || [] : [];
    const latest = history[0];
    labelRows.push(`| [${setid}](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${setid}) | ${latest ? `version ${latest.spl_version}, published ${latest.published_date}` : 'unavailable'} |`);
  } catch (error) { labelRows.push(`| ${setid} | ${error.message} |`); }
}
// Only 404 and 410 say that a page is gone. Several of these hosts refuse automated readers, so any other
// failure is counted, not listed. Eight at a time, 15 seconds each: minutes at most, even if no host answers.
const pages = [...new Set([...corpus.matchAll(/(["'])(https?:\/\/[^"'\s]+)\1/g)].map(match => match[2]))].filter(url => !/^https?:\/\/(pubmed\.ncbi\.nlm\.nih\.gov|(www\.)?clinicaltrials\.gov|www\.w3\.org)\//.test(url));
const gone = [], queue = [...pages];
let unanswered = 0;
const pageStatus = async url => { const response = await fetch(url, { signal: AbortSignal.timeout(15000) }); response.body?.cancel().catch(() => {}); return response.status; };
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let url; (url = queue.shift());) {
    const status = await pageStatus(url).catch(() => null);
    if (status === 404 || status === 410) gone.push(`- HTTP ${status}: ${url}`);
    else if (status !== 200) unanswered++;
  }
}));
const body = [
  `Citation watch on ${new Date().toISOString().slice(0, 10)} (${cited.length} cited PMIDs).`, '',
  '## New stroke trials, meta-analyses and guidelines not yet cited (last 35 days)',
  fresh.length ? fresh.map(id => newRecords[id] ? `- [PMID ${id}](https://pubmed.ncbi.nlm.nih.gov/${id}/) ${newRecords[id].source} ${newRecords[id].pubdate}: ${newRecords[id].title}` : `- PMID ${id}`).join('\n') : 'None found.', '',
  '## Retraction or expression-of-concern flags on cited PMIDs', flagged.length ? flagged.join('\n') : 'None.', '',
  '## Versions of the cited DailyMed labels', labelRows.length ? ['| Set ID | Latest |', '|---|---|', ...labelRows].join('\n') : 'No DailyMed labels cited.', '',
  '## Linked pages that no longer exist (HTTP 404 or 410)', gone.length ? gone.sort().join('\n') : 'None found.', '',
  `Asked for ${pages.length} linked pages outside PubMed and ClinicalTrials.gov; ${unanswered} refused the request or did not answer, so nothing is known about those.`, '',
  'Triage each item against its primary source before any content change. Label versions are listed every month for comparison with the dates recorded in each source access note (and with last month\'s report); "unavailable" means the DailyMed lookup failed.'
].join('\n');
fs.writeFileSync(out, body + '\n');
console.log(body);
// The label table has no stored baseline to diff against, so the monthly report is always published (with any lookup failures).
fs.writeFileSync(process.env.GITHUB_OUTPUT || '/dev/null', `changed=${fresh.length || flagged.length || labelRows.length || gone.length ? 'true' : 'false'}\n`, { flag: 'a' });
