import { realpathSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// Validate the maintained citation records directly; the historical review table is archived.
const citationsJsUrl = new URL('../src/evidence/citations.js', import.meta.url);
const yearMin = 2001; // Retained original ICH Score report, not only recent trials.
const yearMax = new Date().getUTCFullYear() + 1; // allows next-year issue dates of online-first articles

export const NETWORK_LIMITS = {
  timeoutMs: 10000, // one try, response body included
  retryDelaysMs: [3000, 10000, 30000, 60000], // shortest waits between the five tries of a lookup
  totalMs: 180000, // all lookups of one run, so no wait goes beyond it
  concurrency: 4
};

function parseTableRows(markdown) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line.trim().startsWith('| Domain | Evidence tag | Title | Year | Journal/Source | URL | PMID / DOI / NCT |'));
  if (start === -1) return [];

  const rows = [];
  for (let i = start + 2; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line.startsWith('|')) break;
    if (/^\|[-\s|]+\|$/.test(line)) continue;
    rows.push(line);
  }
  return rows;
}

function splitRow(row) {
  const cols = row.split('|').slice(1, -1).map((item) => item.trim());
  return {
    raw: row,
    cols,
    domain: cols[0] || '',
    tag: cols[1] || '',
    title: cols[2] || '',
    year: cols[3] || '',
    source: cols[4] || '',
    url: cols[5] || '',
    id: cols[6] || ''
  };
}

function extractIdentifiers(idField) {
  const pmids = [...idField.matchAll(/PMID\s*:\s*(\d+)/gi)].map((match) => match[1]);
  const dois = [...idField.matchAll(/DOI\s*:\s*([^;\s]+)/gi)].map((match) => match[1]);
  const ncts = [...idField.matchAll(/NCT\s*:?\s*(NCT\d{8})/gi)].map((match) => match[1].toUpperCase());
  return { pmids, dois, ncts };
}

function validateRows(parsedRows) {
  const errors = [];
  const seenTitles = new Set();
  const seenPmids = new Map();
  const seenDois = new Map();
  const seenNcts = new Map();

  parsedRows.forEach((item, index) => {
    const rowNum = index + 1;

    if (item.cols.length < 7) {
      errors.push(`row ${rowNum}: expected 7 columns, got ${item.cols.length}`);
      return;
    }

    if (!item.domain) errors.push(`row ${rowNum}: missing domain`);
    if (!item.tag) errors.push(`row ${rowNum}: missing evidence tag`);
    if (!item.title) errors.push(`row ${rowNum}: missing title`);
    if (!item.source) errors.push(`row ${rowNum}: missing journal/source`);

    const year = Number.parseInt(item.year, 10);
    if (Number.isNaN(year) || year < yearMin || year > yearMax) {
      errors.push(`row ${rowNum}: year '${item.year}' outside ${yearMin}-${yearMax}`);
    }

    if (!/^https?:\/\//i.test(item.url) || !URL.canParse(item.url)) {
      errors.push(`row ${rowNum}: invalid URL '${item.url}'`);
    }

    if (!/(PMID\s*:\s*\d+|DOI\s*:\s*[^;\s]+|NCT\s*:?\s*NCT\d{8})/i.test(item.id)) {
      errors.push(`row ${rowNum}: missing PMID/DOI/NCT metadata in '${item.id}'`);
    }

    const { pmids, dois, ncts } = extractIdentifiers(item.id);

    for (const pmid of pmids) {
      if (!/^\d{6,9}$/.test(pmid)) {
        errors.push(`row ${rowNum}: invalid PMID format '${pmid}'`);
      }
      const prior = seenPmids.get(pmid);
      if (prior && prior !== item.title) {
        errors.push(`row ${rowNum}: PMID '${pmid}' duplicated across titles ('${prior}' and '${item.title}')`);
      } else {
        seenPmids.set(pmid, item.title);
      }
    }

    for (const doi of dois) {
      if (!/^10\.\d{4,9}\/\S+$/i.test(doi)) {
        errors.push(`row ${rowNum}: invalid DOI format '${doi}'`);
      }
      const normalized = doi.toLowerCase();
      const prior = seenDois.get(normalized);
      if (prior && prior !== item.title) {
        errors.push(`row ${rowNum}: DOI '${doi}' duplicated across titles ('${prior}' and '${item.title}')`);
      } else {
        seenDois.set(normalized, item.title);
      }
    }

    for (const nct of ncts) {
      if (!/^NCT\d{8}$/i.test(nct)) {
        errors.push(`row ${rowNum}: invalid NCT format '${nct}'`);
      }
      const normalized = nct.toUpperCase();
      const prior = seenNcts.get(normalized);
      if (prior && prior !== item.title) {
        errors.push(`row ${rowNum}: NCT '${nct}' duplicated across titles ('${prior}' and '${item.title}')`);
      } else {
        seenNcts.set(normalized, item.title);
      }
    }

    const dedupeKey = `${item.title.toLowerCase()}::${item.year}`;
    if (seenTitles.has(dedupeKey)) {
      errors.push(`row ${rowNum}: duplicate title/year '${item.title}' (${item.year})`);
    }
    seenTitles.add(dedupeKey);
  });

  return errors;
}

// ── Network checks ──────────────────────────────────────────────────────────
//
// The daily audit asks hosts we do not control, so every lookup ends as one of:
//   ok           The host confirms it.
//   failed       The citation is wrong: 404, 410 or another client error, a link to
//                a domain that does not exist, an unregistered DOI, or a PMID
//                without a record or with another paper's title.
//   refused      HTTP 401 or 403: the host turns automated readers away.
//   unreachable  No usable answer after the retries: 408, 425, 429, 5xx, a
//                timeout or a network error.
// The last two say nothing about the citation, so they are warnings unless too much
// went unchecked (see tooLittleChecked). A "not found" page sent with HTTP 200 counts
// as ok here; the identifier check still looks up the PMID and DOI of that citation.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failed = (reason) => ({ state: 'failed', reason });
const unreachable = (reason, extra) => ({ state: 'unreachable', reason, ...extra });

function retryAfterMs(response) {
  const value = response.headers.get('retry-after') || '';
  const ms = /^\s*\d+\s*$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return ms > 0 ? ms : 0;
}

function judgePage(response) {
  const { status } = response;
  if (status >= 500 || [408, 425, 429].includes(status)) {
    return unreachable(`HTTP ${status}`, { retryAfterMs: retryAfterMs(response) });
  }
  if (status === 401 || status === 403) return { state: 'refused', reason: `HTTP ${status}` };
  return status >= 400 ? failed(`HTTP ${status}`) : { state: 'ok' };
}

// fetch() reports "fetch failed" and puts the reason at the end of the cause chain.
function judgeError(error) {
  let cause = error;
  while (cause?.cause) cause = cause.cause;
  const proxyStatus = /^Proxy response \((\d+)\)/.exec(cause?.message)?.[1];
  if (proxyStatus === '403' || proxyStatus === '407') {
    // A proxy that blocks a host by policy blocks it every time, so do not retry.
    return unreachable(`blocked by this network's proxy, HTTP ${proxyStatus}`, { retry: false });
  }
  return unreachable(cause?.message || cause?.code || 'network error', { code: cause?.code });
}

export function createNetwork({ fetchImpl = fetch, pause = sleep, now = Date.now, limits = {} } = {}) {
  const { timeoutMs, retryDelaysMs, totalMs, concurrency } = { ...NETWORK_LIMITS, ...limits };
  const deadline = now() + totalMs;
  const answered = new Set(); // hosts that have answered a lookup
  const down = new Set(); // hosts that never have, although a lookup used up its tries

  async function tryOnce(url, lookup, attempt) {
    const ms = Math.min(timeoutMs, deadline - now());
    if (ms <= 0) return unreachable('time limit for this run reached');
    const controller = new AbortController();
    const request = (options) => fetchImpl(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'stroke-citation-validator/1.0' },
      ...options,
      signal: controller.signal
    });
    let timer;
    const timedOut = new Promise((resolve) => {
      timer = setTimeout(() => resolve(unreachable(`no answer in ${Math.ceil(ms / 1000)} s`)), ms);
    });
    try {
      return await Promise.race([lookup(request, attempt), timedOut]);
    } catch (error) {
      return judgeError(error);
    } finally {
      clearTimeout(timer);
      controller.abort(); // also drops a body that nobody read
    }
  }

  async function ask(url, lookup) {
    const { host } = new URL(url);
    if (down.has(host)) return { host, ...unreachable('not tried after earlier lookups failed') };
    let result;
    let attempt = 0;
    for (; ; attempt += 1) {
      result = await tryOnce(url, lookup, attempt);
      if (result.state !== 'unreachable' || result.retry === false) break;
      const wait = Math.max(retryDelaysMs[attempt] ?? Infinity, result.retryAfterMs || 0);
      if (now() + wait >= deadline) break;
      await pause(wait);
    }
    const noTriesLeft = result.retry === false || attempt === retryDelaysMs.length;
    if (result.state !== 'unreachable') answered.add(host);
    else if (noTriesLeft && !answered.has(host)) down.add(host);
    return { host, ...result };
  }

  return { ask, concurrency };
}

async function mapConcurrently(items, limit, work) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index]);
    }
  }));
  return results;
}

function pushRef(map, key, ref) {
  const existing = map.get(key) || [];
  existing.push(ref);
  map.set(key, existing);
}

async function checkPage(net, url) {
  const answer = await net.ask(url, async (request, attempt) => {
    if (attempt === 0) {
      // Some servers mishandle or refuse HEAD, so it can clear a link but not condemn it.
      const head = judgePage(await request({ method: 'HEAD' }));
      if (head.state === 'ok' || head.state === 'unreachable') return head;
    }
    return judgePage(await request());
  });
  // An outage does not delete a domain name, so this address is dead or mistyped.
  return answer.code === 'ENOTFOUND' ? { ...answer, ...failed(`no such domain: ${answer.reason}`) } : answer;
}

function checkLinks(rows, net) {
  const citationsByUrl = new Map();
  rows.forEach((row) => {
    if (URL.canParse(row.url)) pushRef(citationsByUrl, row.url, row.citation);
  });
  return mapConcurrently([...citationsByUrl], net.concurrency, async ([url, citations]) => (
    { what: url, citations, ...await checkPage(net, url) }
  ));
}

function checkDoi(net, doi) {
  const url = `https://doi.org/api/handles/${encodeURIComponent(doi).replace(/%2F/g, '/')}`;
  return net.ask(url, async (request) => {
    const response = await request();
    // Response code 1 is a registered DOI; 100 (sent with HTTP 404) is an unknown one.
    const code = Number(/"responseCode"\s*:\s*(\d+)/.exec(await response.text())?.[1]);
    const answer = judgePage(response);
    if (code === 1) return { state: 'ok' };
    if (code && answer.state !== 'unreachable') {
      return failed(code === 100 ? 'not registered at doi.org' : `doi.org response code ${code}`);
    }
    // Without a code, a web page neither confirms nor denies the DOI.
    return answer.state === 'ok' ? unreachable('unexpected answer') : answer;
  });
}

function normalizeTitleTokens(title) {
  const stopwords = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'after', 'before',
    'over', 'under', 'between', 'among', 'acute', 'stroke', 'patients', 'patient',
    'guideline', 'guidelines', 'statement', 'trial', 'study', 'management'
  ]);
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !stopwords.has(token));
}

function computeTitleOverlap(aTitle, bTitle) {
  const a = normalizeTitleTokens(aTitle);
  const b = normalizeTitleTokens(bTitle);
  if (a.length === 0 || b.length === 0) return 1;
  const bSet = new Set(b);
  let matches = 0;
  for (const token of a) {
    if (bSet.has(token)) matches += 1;
  }
  return matches / a.length;
}

function truncate(text, max = 96) {
  const value = String(text || '').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

async function checkPmids(net, rowsByPmid) {
  const pmids = [...rowsByPmid.keys()];
  if (pmids.length === 0) return [];
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmids.join(',')}&retmode=json`;
  let records = {};
  const batch = await net.ask(url, async (request) => {
    const response = await request();
    const answer = judgePage(response);
    if (answer.state === 'failed') return failed(`PubMed lookup answered ${answer.reason}`);
    if (answer.state !== 'ok') return answer;
    const result = (await response.json().catch(() => null))?.result;
    // A wrong PMID comes back without a title. If none has one, the service failed.
    if (!pmids.some((pmid) => result?.[pmid]?.title)) return unreachable('no records in the answer');
    records = result;
    return answer;
  });

  return pmids.map((pmid) => {
    const rows = rowsByPmid.get(pmid);
    const lookup = { what: `PMID ${pmid}`, citations: rows.map((row) => row.citation), ...batch };
    if (batch.state !== 'ok') return lookup;
    const title = records[pmid]?.title;
    if (!title) return { ...lookup, ...failed('no PubMed record') };
    if (computeTitleOverlap(rows[0].title, title) < 0.2) {
      return { ...lookup, ...failed(`PubMed lists another paper: "${truncate(title)}"`) };
    }
    return lookup;
  });
}

async function checkIdentifiers(rows, net) {
  const pmids = new Map();
  const dois = new Map();
  const ncts = new Map();
  rows.forEach((row) => {
    const ids = extractIdentifiers(row.id);
    ids.pmids.forEach((pmid) => pushRef(pmids, pmid, row));
    ids.dois.forEach((doi) => pushRef(dois, doi.toLowerCase(), row));
    ids.ncts.forEach((nct) => pushRef(ncts, nct, row));
  });

  const lookups = [
    ...[...dois].map(([doi, refs]) => ({ what: `DOI ${doi}`, refs, check: () => checkDoi(net, doi) })),
    ...[...ncts].map(([nct, refs]) => ({ what: nct, refs, check: () => checkPage(net, `https://clinicaltrials.gov/study/${nct}`) }))
  ];
  const results = await Promise.all([
    checkPmids(net, pmids),
    mapConcurrently(lookups, net.concurrency, async ({ what, refs, check }) => (
      { what, citations: refs.map((row) => row.citation), ...await check() }
    ))
  ]);
  return results.flat();
}

// ── Verdict on a set of lookups ─────────────────────────────────────────────

// An outage is a warning, but a run that checked almost nothing must not pass. The
// limit is one half, counted by host and by citation, because hosts alone cannot
// decide it: 42 of the 43 links are on PubMed and 1 is on Springer. Losing Springer
// (2026-12-24) is half of the hosts but 2% of the citations, and must pass. Losing
// PubMed is also half of the hosts but 98% of the citations, and must fail. In the
// identifier check each citation has a PMID (PubMed) and a DOI (doi.org), so losing
// either service still leaves every citation checked once, and passes. A host that
// refuses has answered, so it counts only by its citations, which nobody checked.
function tooLittleChecked(results) {
  const missing = (namesOf, states) => {
    const asked = new Set(results.flatMap(namesOf));
    const settled = new Set(results.filter((result) => !states.includes(result.state)).flatMap(namesOf));
    return { count: asked.size - settled.size, of: asked.size };
  };
  const hosts = missing((result) => [result.host], ['unreachable']);
  const citations = missing((result) => result.citations, ['unreachable', 'refused']);
  if (hosts.count * 2 <= hosts.of && citations.count * 2 <= citations.of) return null;
  return `${citations.count} of ${citations.of} citations not checked, ${hosts.count} of ${hosts.of} hosts without an answer; with more than half missing, this run cannot pass`;
}

function listCitations(ids, shown = 5) {
  const unique = [...new Set(ids)];
  const rest = unique.length - shown;
  return unique.slice(0, shown).join(', ') + (rest > 0 ? ` and ${rest} more` : '');
}

function reviewLookups(label, results) {
  const errors = [];
  const lookupsByHost = { refused: new Map(), unreachable: new Map() };
  const notes = new Map(); // one warning per host and reason, not one per citation

  results.forEach(({ state, host, what, citations, reason }) => {
    if (state === 'ok') return;
    if (state === 'failed') {
      errors.push(`${listCitations(citations)}: ${what} (${reason})`);
      return;
    }
    pushRef(lookupsByHost[state], host, what);
    const why = state === 'refused' ? `${host} refuses automated readers` : `no usable answer from ${host}`;
    citations.forEach((citation) => pushRef(notes, `not checked, ${why} (${reason})`, citation));
  });

  const count = (state) => results.filter((result) => result.state === state).length;
  const tally = (state) => {
    const hosts = [...lookupsByHost[state]].map(([host, lookups]) => `${host} ${lookups.length}`).join(', ');
    return `${count(state)} ${state}${hosts ? ` (${hosts})` : ''}`;
  };
  const unchecked = count('refused') + count('unreachable');
  const summary = [
    `${label}: ${results.length - unchecked} of ${results.length} checked`,
    `${count('failed')} failed`,
    ...(count('refused') ? [tally('refused')] : []),
    `${tally('unreachable')}.`
  ].join(', ');
  const gap = tooLittleChecked(results);
  if (gap) errors.push(`${label}: ${gap}`);
  return {
    summary,
    errors,
    warnings: [...notes].map(([text, citations]) => `${text}: ${listCitations(citations)}`),
    incomplete: unchecked > 0
  };
}

// ── citations.js cross-check ────────────────────────────────────────────────
//
// The registry PMIDs render as clickable "PMID" links, so a pmid or url that
// points at an unrelated article is a wrong citation on screen. Two guards:
//   1. STATIC (default, no network): every entry's `url` PMID must equal its
//      `pmid` field.
//   2. NETWORK (--check-identifiers): PubMed's title for each PMID must match the
//      registry title (see checkPmids).
function citationEntries(citations) {
  return citations
    .filter((c) => c && c.pmid)
    .map((c) => ({
      id: String(c.id || ''),
      title: String(c.title || ''),
      pmid: String(c.pmid),
      url: String(c.url || '')
    }));
}

function validateCitationsJsStatic(entries) {
  const errors = [];
  const seenPmid = new Map();
  for (const c of entries) {
    if (!/^\d{6,9}$/.test(c.pmid)) {
      errors.push(`citations.js ${c.id}: invalid PMID format '${c.pmid}'`);
    }
    const urlMatch = c.url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/i);
    if (c.url && /pubmed\.ncbi\.nlm\.nih\.gov/i.test(c.url)) {
      if (!urlMatch) {
        errors.push(`citations.js ${c.id}: PubMed url has no PMID ('${c.url}')`);
      } else if (urlMatch[1] !== c.pmid) {
        errors.push(
          `citations.js ${c.id}: url PMID '${urlMatch[1]}' does not match pmid field '${c.pmid}'`
        );
      }
    }
    const prior = seenPmid.get(c.pmid);
    if (prior && prior !== c.title) {
      errors.push(
        `citations.js ${c.id}: PMID '${c.pmid}' duplicated across titles ('${prior}' and '${c.title}')`
      );
    } else {
      seenPmid.set(c.pmid, c.title);
    }
  }
  return errors;
}

export async function validateCitations(citations, { links = false, identifiers = false, network } = {}) {
  const rows = citations.map(c => `| maintained | ${c.verificationStatus} | ${c.title.replaceAll('|', '/')} | ${c.year} | ${c.journal || c.type} | ${c.url || (c.doi ? 'https://doi.org/' + c.doi : '')} | ${[c.pmid ? 'PMID: ' + c.pmid : '', c.doi ? 'DOI: ' + c.doi : ''].filter(Boolean).join('; ')} |`)
    .map((row, index) => ({ ...splitRow(row), citation: citations[index].id || `row ${index + 1}` }));
  const errors = [...validateRows(rows), ...validateCitationsJsStatic(citationEntries(citations))];
  const net = network || createNetwork();
  const reviews = [];
  if (links) reviews.push(reviewLookups('Citation links', await checkLinks(rows, net)));
  if (identifiers) reviews.push(reviewLookups('Citation identifiers', await checkIdentifiers(rows, net)));
  return {
    errors: [...errors, ...reviews.flatMap((review) => review.errors)],
    warnings: reviews.flatMap((review) => review.warnings),
    summaries: reviews.map((review) => review.summary),
    incomplete: reviews.filter((review) => review.incomplete).map((review) => review.summary)
  };
}

async function main(args) {
  const { citations } = await import(citationsJsUrl.href);
  if (citations.length === 0) {
    console.error('No citation metadata table found.');
    return 1;
  }

  const { errors, warnings, summaries, incomplete } = await validateCitations(citations, {
    links: args.includes('--check-links'),
    identifiers: args.includes('--check-identifiers')
  });

  summaries.forEach((summary) => console.log(summary));
  if (warnings.length > 0) {
    console.warn(`Citation check warnings, advisory (${warnings.length}):`);
    warnings.forEach((warning) => console.warn(`- ${warning}`));
  }
  // A passing run is rarely opened, so show the gap on the workflow run page too.
  if (process.env.GITHUB_ACTIONS === 'true') {
    incomplete.forEach((summary) => console.log(`::warning title=Citation check incomplete::${summary}`));
  }

  if (errors.length > 0) {
    console.error(`Citation validation failed with ${errors.length} issue(s):`);
    errors.forEach((error) => console.error(`- ${error}`));
    return 1;
  }

  console.log(`Citation validation passed: ${citations.length} rows, years ${yearMin}-${yearMax}; citations.js static-checked (${citationEntries(citations).length} PMIDs: pmid/url consistency).`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Exit explicitly so a half-open connection cannot hold the process.
  main(process.argv.slice(2)).then((code) => process.exit(code), (error) => {
    console.error(error?.stack || String(error));
    process.exit(1);
  });
}
