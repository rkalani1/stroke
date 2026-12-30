// The monthly watch must report a cited paper that PubMed links to a retraction or an expression of concern.
// PubMed types the notice, not the paper, so the paper's own publication types never show it. It must also list
// linked pages that are gone, without failing on hosts that refuse, drop or never answer an automated request.
// No internet: fetch is a stub.
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
// LINKED: PMIDs with a notice. FAIL: how the first PubMed requests fail. PAGES: status, "drop" or "hang" per host.
const stub = String.raw`
const linked = (process.env.LINKED || '').split(','), fail = (process.env.FAIL || '').split(',').filter(Boolean), pages = JSON.parse(process.env.PAGES || '{}');
const wait = globalThis.setTimeout;
globalThis.setTimeout = (run, ms, ...rest) => wait(run, 0, ...rest); // pauses between requests take no time
AbortSignal.timeout = () => { const limit = new AbortController(); wait(() => limit.abort(new Error('time limit')), 100); return limit.signal; };
const never = signal => new Promise((resolve, reject) => signal ? signal.addEventListener('abort', () => reject(signal.reason)) : setInterval(() => {}, 1000));
globalThis.fetch = async (address, { signal } = {}) => {
  const url = new URL(address), reply = body => ({ ok: true, status: 200, json: async () => body });
  if (url.hostname === 'eutils.ncbi.nlm.nih.gov') {
    const failure = fail.shift();
    if (failure === 'drop') throw new TypeError('fetch failed');
    if (failure === 'hang') return never(signal);
    if (failure === 'cut') return { ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected end of JSON input'); } };
    if (failure === 'error') return reply({ esearchresult: { ERROR: 'Search Backend failed' } });
    if (failure) return { ok: false, status: Number(failure) };
    if (url.pathname.endsWith('/esearch.fcgi')) {
      const ids = url.searchParams.get('term').match(/\(([\d,]+)\[uid\]\)/)?.[1].split(',') || [];
      return reply({ esearchresult: { idlist: ids.filter(id => linked.includes(id)) } });
    }
    return reply({ result: Object.fromEntries(url.searchParams.get('id').split(',').map(id => [id, { title: 'Title ' + id, pubtype: ['Journal Article'] }])) });
  }
  if (url.pathname.startsWith('/dailymed/services/')) return reply({ data: [] });
  const answer = pages[url.hostname] ?? 200;
  if (answer === 'drop') throw new TypeError('fetch failed');
  return answer === 'hang' ? never(signal) : { ok: answer === 200, status: answer };
};`;
const watch = (env = {}) => {
  const folder = mkdtempSync(path.join(tmpdir(), 'citation-watch-'));
  try {
    writeFileSync(path.join(folder, 'stub.mjs'), stub);
    const report = path.join(folder, 'report.md');
    const run = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(folder, 'stub.mjs')).href, 'scripts/watch/citation-watch.mjs', report], { cwd: root, env: { ...process.env, GITHUB_OUTPUT: '', ...env }, encoding: 'utf8', timeout: 45000 });
    return { status: run.status, stderr: run.stderr, report: run.status === 0 ? readFileSync(report, 'utf8') : '' };
  } finally { rmSync(folder, { recursive: true, force: true }); }
};
const section = (report, heading) => report.split(`## ${heading}\n`)[1].split('\n\n')[0].split('\n');
const flags = report => section(report, 'Retraction or expression-of-concern flags on cited PMIDs');
const gone = report => section(report, 'Linked pages that no longer exist (HTTP 404 or 410)');
// Everything the site shows: the sources of the app (Calculators and Trials name sources too) and the published data.
const appFiles = readdirSync(path.join(root, 'src'), { recursive: true }).filter(file => /\.(jsx?|json)$/.test(file) && !file.includes('__tests__')).map(file => path.join('src', file));
const publishedText = [...appFiles, 'data/clinical-reference.json', 'data/sources.json', 'data/trials.json'].map(file => readFileSync(path.join(root, file), 'utf8')).join('\n');
const publishedPmids = [...new Set([...publishedText.matchAll(/(?:pubmed\.ncbi\.nlm\.nih\.gov\/|"pmid":\s*")(\d{6,9})/g)].map(match => match[1]))];
const publishedPages = host => [...new Set([...publishedText.matchAll(/(["'])(https?:\/\/[^"'\s]+)\1/g)].map(match => match[2]))].filter(url => new URL(url).hostname === host);

describe('monthly citation watch', { timeout: 60000 }, () => {
  it('reports cited papers that PubMed links to a notice, and only those', () => {
    const linked = publishedPmids.slice(0, 2);
    const { report } = watch({ LINKED: [...linked, '1'].join(',') });
    expect(flags(report).map(line => line.match(/PMID (\d+)/)[1]).sort()).toEqual(linked.sort());
    expect(flags(watch().report)).toEqual(['None.']);
  });

  it('covers every PubMed record the site publishes', () => {
    const { report } = watch({ LINKED: publishedPmids.join(',') });
    const reported = flags(report).map(line => line.match(/PMID (\d+)/)[1]);
    expect(publishedPmids).not.toEqual([]);
    expect(publishedPmids.filter(id => !reported.includes(id))).toEqual([]);
  });

  it('covers the sources that Calculators names, such as the tenecteplase label behind its dose', () => {
    const calculators = readFileSync(path.join(root, 'src/supplementary-calculator-definitions.js'), 'utf8');
    const labels = [...new Set([...calculators.matchAll(/drugInfo\.cfm\?setid=([0-9a-f-]{36})/g)].map(match => match[1]))];
    const papers = [...new Set([...calculators.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/g)].map(match => match[1]))];
    expect([labels.length > 0, papers.length > 0]).toEqual([true, true]);
    const { report } = watch({ LINKED: papers.join(',') });
    expect(flags(report).map(line => line.match(/PMID (\d+)/)[1]).sort()).toEqual(papers.sort());
    for (const label of labels) expect(section(report, 'Versions of the cited DailyMed labels').some(row => row.includes(label)), label).toBe(true);
  });

  it('retries a PubMed request that is dropped, cut off, hanging or answered with an error', () => {
    expect(watch({ FAIL: 'drop,cut,hang' }).status).toBe(0);
    expect(watch({ FAIL: '503,429,error' }).status).toBe(0);
    const down = watch({ FAIL: 'drop,drop,drop,drop' });
    expect(down.status).toBe(1);
    expect(down.stderr).toContain('PubMed request failed');
  });

  it('lists linked pages that answer 404 or 410, and only those', () => {
    const guideline = publishedPages('professional.heart.org'), label = publishedPages('dailymed.nlm.nih.gov');
    const { status, report } = watch({ PAGES: JSON.stringify({
      'professional.heart.org': 404, 'dailymed.nlm.nih.gov': 410, // gone
      'www.aan.com': 403, 'www.saem.org': 503, 'doi.org': 'drop', 'journals.sagepub.com': 'hang', // not a verdict
      'pubmed.ncbi.nlm.nih.gov': 404, 'clinicaltrials.gov': 404 // covered by the PMID and registry checks
    }) });
    expect(status).toBe(0);
    expect(guideline).not.toEqual([]);
    expect(label).not.toEqual([]);
    expect(gone(report)).toEqual(expect.arrayContaining([...guideline.map(url => `- HTTP 404: ${url}`), ...label.map(url => `- HTTP 410: ${url}`)]));
    expect(new Set(gone(report).map(line => new URL(line.split(': ')[1]).hostname))).toEqual(new Set(['professional.heart.org', 'dailymed.nlm.nih.gov']));
    const silent = ['www.aan.com', 'www.saem.org', 'doi.org', 'journals.sagepub.com'].flatMap(publishedPages);
    expect(Number(report.match(/; (\d+) refused the request or did not answer/)[1])).toBeGreaterThanOrEqual(silent.length);
    expect(gone(watch().report)).toEqual(['None found.']);
  });
});
