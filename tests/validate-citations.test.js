// tests/validate-citations.test.js
//
// The daily Live Smoke Audit asks PubMed, doi.org and publishers whether the
// citations still resolve. On 2026-12-24 one HTTP 503 from link.springer.com failed
// it and skipped every check of the site itself. These tests pin what may fail the
// audit (a broken link, a wrong identifier, a run that checked almost nothing) and
// what may not (somebody else's outage or block on automated readers).
//
// Nothing here uses the internet: links go to servers on 127.0.0.1, identifier
// lookups go to a stub, and the command line runs with fetch replaced.

import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { citations as registry } from '../src/evidence/citations.js';
import { NETWORK_LIMITS, createNetwork, validateCitations } from '../scripts/validate-citations.mjs';

const script = fileURLToPath(new URL('../scripts/validate-citations.mjs', import.meta.url));
const workflow = readFileSync(new URL('../.github/workflows/live-smoke.yml', import.meta.url), 'utf8');

// ── Fixtures ────────────────────────────────────────────────────────────────

const servers = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  })));
});

// One local port stands for one outside host. `answer` also gets how many times
// the path has been asked for.
async function outsideHost(answer) {
  const seen = [];
  const server = createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    answer(req, res, seen.filter((entry) => entry.endsWith(` ${req.url}`)).length);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const host = `127.0.0.1:${server.address().port}`;
  return { host, seen, links: (count) => Array.from({ length: count }, (_, i) => `http://${host}/${i + 1}`) };
}

const answers = (status, headers) => (req, res) => { res.writeHead(status, headers); res.end(); };

const cite = (urls) => urls.map((url, i) => ({
  id: `cit-${i + 1}`,
  title: `Synthetic paper number${i + 1} about reperfusion`,
  year: 2024,
  type: 'trial',
  verificationStatus: 'verified',
  pmid: String(10000001 + i),
  doi: `10.1000/paper-${i + 1}`,
  url
}));

// Real limits, but the waits between tries are recorded instead of slept.
function recordedNetwork(options = {}) {
  const waits = [];
  return { waits, network: createNetwork({ pause: async (ms) => { waits.push(ms); }, ...options }) };
}

const checkLinks = (urls, network) => validateCitations(cite(urls), { links: true, network });

// ── Links ───────────────────────────────────────────────────────────────────

describe('citation links', () => {
  it('passes with a warning when one of two hosts is down (2026-12-24: 42 PubMed links, 1 Springer link)', async () => {
    const pubmed = await outsideHost(answers(200));
    const springer = await outsideHost(answers(503));
    const { waits, network } = recordedNetwork();

    const result = await checkLinks([...pubmed.links(42), ...springer.links(1)], network);

    expect(result.errors).toEqual([]);
    expect(result.summaries).toEqual([`Citation links: 42 of 43 checked, 0 failed, 1 unreachable (${springer.host} 1).`]);
    expect(result.warnings).toEqual([`not checked, no usable answer from ${springer.host} (HTTP 503): cit-43`]);
    expect(springer.seen).toEqual(['HEAD /1', 'GET /1', 'GET /1', 'GET /1', 'GET /1']);
    expect(waits).toEqual(NETWORK_LIMITS.retryDelaysMs);
  });

  it.each([408, 425, 429, 500, 502, 503, 504, 520])('retries HTTP %i and passes cleanly once the host is back', async (status) => {
    const flaky = await outsideHost((req, res, nth) => answers(nth < 3 ? status : 200)(req, res));
    const { waits, network } = recordedNetwork();

    const result = await checkLinks(flaky.links(1), network);

    expect(result).toMatchObject({ errors: [], warnings: [], incomplete: [] });
    expect(result.summaries).toEqual(['Citation links: 1 of 1 checked, 0 failed, 0 unreachable.']);
    expect(waits).toEqual(NETWORK_LIMITS.retryDelaysMs.slice(0, 2));
  });

  it('treats a timeout, a dropped connection and a refused connection as unreachable, and says which', async () => {
    const up = await Promise.all(Array.from({ length: 3 }, () => outsideHost(answers(200))));
    const silent = await outsideHost(() => {});
    const drops = await outsideHost((req) => req.socket.destroy());
    const closed = await outsideHost(answers(200));
    await new Promise((resolve) => servers.pop().close(resolve));
    const { network } = recordedNetwork({ limits: { timeoutMs: 150 } });

    const result = await checkLinks([...up, silent, drops, closed].flatMap((host) => host.links(1)), network);

    expect(result.errors).toEqual([]);
    expect(result.summaries[0]).toContain('3 of 6 checked, 0 failed, 3 unreachable');
    expect(result.warnings.find((warning) => warning.includes(silent.host))).toContain('(no answer in 1 s): cit-4');
    expect(result.warnings.find((warning) => warning.includes(drops.host))).toMatch(/\((other side closed|read ECONNRESET)\): cit-5$/);
    expect(result.warnings.find((warning) => warning.includes(closed.host))).toMatch(/ECONNREFUSED.*: cit-6$/);
  });

  it.each([404, 410, 400, 451])('fails on HTTP %i at once, naming the citation', async (status) => {
    const host = await outsideHost((req, res) => answers(req.url === '/2' ? status : 200)(req, res));
    const { waits, network } = recordedNetwork();

    const result = await checkLinks(host.links(3), network);

    expect(result.errors).toEqual([`cit-2: http://${host.host}/2 (HTTP ${status})`]);
    expect(result.summaries).toEqual(['Citation links: 3 of 3 checked, 1 failed, 0 unreachable.']);
    expect(host.seen.filter((entry) => entry.endsWith('/2'))).toEqual(['HEAD /2', 'GET /2']);
    expect(waits).toEqual([]);
  });

  it('fails a page that turns out to be gone once its host is back', async () => {
    const host = await outsideHost((req, res, nth) => answers(nth === 1 ? 503 : 404)(req, res));
    const result = await checkLinks(host.links(1), recordedNetwork().network);
    expect(result.errors).toEqual([`cit-1: http://${host.host}/1 (HTTP 404)`]);
  });

  it('still fails a broken link while another host is down', async () => {
    const gone = await outsideHost((req, res) => answers(req.url === '/1' ? 410 : 200)(req, res));
    const down = await outsideHost(answers(503));

    const result = await checkLinks([...gone.links(3), ...down.links(1)], recordedNetwork().network);

    expect(result.errors).toEqual([`cit-1: http://${gone.host}/1 (HTTP 410)`]);
    expect(result.summaries).toEqual([`Citation links: 3 of 4 checked, 1 failed, 1 unreachable (${down.host} 1).`]);
  });

  it.each([403, 404, 405, 501])('does not judge a link by HEAD when that answers %i', async (status) => {
    const host = await outsideHost((req, res) => answers(req.method === 'HEAD' ? status : 200)(req, res));
    const result = await checkLinks(host.links(1), recordedNetwork().network);
    expect(result).toMatchObject({ errors: [], warnings: [] });
  });

  it('finds the broken page behind a server that only refuses HEAD', async () => {
    const host = await outsideHost((req, res) => answers(req.method === 'HEAD' ? 403 : 404)(req, res));
    const result = await checkLinks(host.links(1), recordedNetwork().network);
    expect(result.errors).toEqual([`cit-1: http://${host.host}/1 (HTTP 404)`]);
  });

  it.each([401, 403])('only warns when a publisher refuses automated readers with HTTP %i', async (status) => {
    const pubmed = await outsideHost(answers(200));
    const publisher = await outsideHost(answers(status));
    const { waits, network } = recordedNetwork();

    const result = await checkLinks([...pubmed.links(2), ...publisher.links(2)], network);

    expect(result.errors).toEqual([]);
    expect(result.summaries).toEqual([`Citation links: 2 of 4 checked, 0 failed, 2 refused (${publisher.host} 2), 0 unreachable.`]);
    expect(result.warnings).toEqual([`not checked, ${publisher.host} refuses automated readers (HTTP ${status}): cit-3, cit-4`]);
    expect(result.incomplete).toEqual(result.summaries);
    expect(waits).toEqual([]);
  });

  it('fails a link to a domain that does not exist, once the retries confirm it', async () => {
    // What Node's fetch raises when the DNS has no such name.
    const noSuchName = () => new TypeError('fetch failed', {
      cause: Object.assign(new Error('getaddrinfo ENOTFOUND mistyped.invalid'), { code: 'ENOTFOUND' })
    });
    const { waits, network } = recordedNetwork({
      fetchImpl: async (url) => {
        if (url.includes('mistyped')) throw noSuchName();
        return new Response(null);
      }
    });

    const result = await checkLinks(['https://up.invalid/1', 'https://mistyped.invalid/2'], network);

    expect(result.errors).toEqual(['cit-2: https://mistyped.invalid/2 (no such domain: getaddrinfo ENOTFOUND mistyped.invalid)']);
    expect(waits).toEqual(NETWORK_LIMITS.retryDelaysMs);
  });

  it('fails an address that cannot be parsed, without asking for it', async () => {
    const host = await outsideHost(answers(200));
    const result = await checkLinks([...host.links(1), 'https://not a host/2'], recordedNetwork().network);
    expect(result.errors).toEqual(["row 2: invalid URL 'https://not a host/2'"]);
    expect(host.seen).toEqual(['HEAD /1']);
  });

  it('gives up on a redirect loop with a warning, because a cookie wall looks the same', async () => {
    const up = await outsideHost(answers(200));
    const loop = await outsideHost(answers(302, { location: '/1' }));
    const result = await checkLinks([...up.links(1), ...loop.links(1)], recordedNetwork().network);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([`not checked, no usable answer from ${loop.host} (redirect count exceeded): cit-2`]);
  });

  it('waits as long as Retry-After asks, but gives up when that is too long', async () => {
    const patient = await outsideHost((req, res, nth) => (nth === 1 ? answers(429, { 'retry-after': '120' }) : answers(200))(req, res));
    const soon = recordedNetwork();
    expect((await checkLinks(patient.links(1), soon.network)).summaries[0]).toContain('1 of 1 checked');
    expect(soon.waits).toEqual([120000]);

    const closedForHours = await outsideHost(answers(503, { 'retry-after': '7200' }));
    const late = recordedNetwork();
    expect((await checkLinks(closedForHours.links(1), late.network)).summaries[0]).toContain('1 unreachable');
    expect(late.waits).toEqual([]);
    expect(closedForHours.seen).toEqual(['HEAD /1']);
  });
});

describe('a run that checked too little', () => {
  it('fails when the host of most links is down, and leaves that host alone', async () => {
    const pubmed = await outsideHost(answers(503));
    const springer = await outsideHost(answers(200));

    const result = await checkLinks([...pubmed.links(42), ...springer.links(1)], recordedNetwork().network);

    expect(result.summaries).toEqual([`Citation links: 1 of 43 checked, 0 failed, 42 unreachable (${pubmed.host} 42).`]);
    expect(result.errors).toEqual([
      'Citation links: 42 of 43 citations not checked, 1 of 2 hosts without an answer; with more than half missing, this run cannot pass'
    ]);
    // The four links in flight use up their tries; the other 38 are never requested.
    expect(pubmed.seen.length).toBe(NETWORK_LIMITS.concurrency * (NETWORK_LIMITS.retryDelaysMs.length + 1));
    expect(result.warnings).toEqual([
      `not checked, no usable answer from ${pubmed.host} (HTTP 503): cit-1, cit-2, cit-3, cit-4`,
      `not checked, no usable answer from ${pubmed.host} (not tried after earlier lookups failed): cit-5, cit-6, cit-7, cit-8, cit-9 and 33 more`
    ]);
  });

  it('fails when the host of most links refuses automated readers', async () => {
    const pubmed = await outsideHost(answers(403));
    const springer = await outsideHost(answers(200));

    const result = await checkLinks([...pubmed.links(42), ...springer.links(1)], recordedNetwork().network);

    expect(result.summaries).toEqual([`Citation links: 1 of 43 checked, 0 failed, 42 refused (${pubmed.host} 42), 0 unreachable.`]);
    expect(result.errors).toEqual([
      'Citation links: 42 of 43 citations not checked, 0 of 2 hosts without an answer; with more than half missing, this run cannot pass'
    ]);
  });

  it.each([
    ['one page stays broken', ['/1'], undefined],
    ['four pages in a row stay broken', ['/5', '/6', '/7', '/8'], undefined],
    ['one page asks to be left alone for an hour', ['/1'], { 'retry-after': '3600' }]
  ])('keeps asking a host that answers its other links when %s', async (_, broken, headers) => {
    const host = await outsideHost((req, res) => (broken.includes(req.url) ? answers(503, headers) : answers(200))(req, res));
    const result = await checkLinks(host.links(30), recordedNetwork().network);
    expect(result.errors).toEqual([]);
    expect(result.summaries).toEqual([
      `Citation links: ${30 - broken.length} of 30 checked, 0 failed, ${broken.length} unreachable (${host.host} ${broken.length}).`
    ]);
  });

  it('fails when most hosts are down, even if most links were checked', async () => {
    const up = await outsideHost(answers(200));
    const down = [await outsideHost(answers(503)), await outsideHost(answers(503))];
    const result = await checkLinks([...up.links(10), ...down.flatMap((host) => host.links(1))], recordedNetwork().network);
    expect(result.errors).toEqual([
      'Citation links: 2 of 12 citations not checked, 2 of 3 hosts without an answer; with more than half missing, this run cannot pass'
    ]);
  });

  it('does not fail at exactly half', async () => {
    const up = await outsideHost(answers(200));
    const down = await outsideHost(answers(503));
    expect((await checkLinks([...up.links(2), ...down.links(2)], recordedNetwork().network)).errors).toEqual([]);
  });

  it('asks a host blocked by a proxy once per link, without retrying', async () => {
    // The error Node's fetch raises when a proxy answers CONNECT with 403.
    const refusal = () => new TypeError('fetch failed', {
      cause: new Error('Request was cancelled.', { cause: new Error('Proxy response (403) !== 200 when HTTP Tunneling') })
    });
    let requests = 0;
    const { waits, network } = recordedNetwork({ fetchImpl: async () => { requests += 1; throw refusal(); } });

    const result = await checkLinks(Array.from({ length: 20 }, (_, i) => `https://blocked.invalid/${i}`), network);

    expect(result.warnings[0]).toContain("no usable answer from blocked.invalid (blocked by this network's proxy, HTTP 403)");
    expect(result.errors[0]).toContain('20 of 20 citations not checked');
    expect(requests).toBeLessThanOrEqual(NETWORK_LIMITS.concurrency);
    expect(waits).toEqual([]);
  });

  it('ends within its time limit even if every host hangs and ignores the abort', async () => {
    const urls = Array.from({ length: 60 }, (_, i) => `https://host-${i}.invalid/`);
    const network = createNetwork({
      fetchImpl: () => new Promise(() => {}),
      limits: { totalMs: 400, timeoutMs: 100, retryDelaysMs: [20, 20, 20] }
    });
    const started = performance.now();

    const result = await checkLinks(urls, network);

    expect(performance.now() - started).toBeLessThan(2000);
    expect(result.summaries[0]).toContain('0 of 60 checked, 0 failed, 60 unreachable');
    expect(result.warnings.some((warning) => warning.includes('time limit for this run reached'))).toBe(true);
  });
});

// ── Identifiers ─────────────────────────────────────────────────────────────

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const papers = cite(['https://a.invalid/1', 'https://a.invalid/2', 'https://a.invalid/3']);
const pubmedKnows = (ids) => json({ result: Object.fromEntries(ids.map((id) => [id, { uid: id, title: papers.find((paper) => paper.pmid === id)?.title }])) });
const doiKnows = (doi) => json({ responseCode: 1, handle: doi, values: [] });

function checkIdentifiers({ pubmed = pubmedKnows, doi = doiKnows, ...options } = {}) {
  const { waits, network } = recordedNetwork({
    fetchImpl: async (url) => {
      const { host, pathname, searchParams } = new URL(url);
      if (host === 'eutils.ncbi.nlm.nih.gov') return pubmed(searchParams.get('id').split(','));
      if (host === 'doi.org') return doi(decodeURIComponent(pathname.replace('/api/handles/', '')));
      throw new Error(`unexpected request to ${url}`);
    },
    ...options
  });
  return validateCitations(papers, { identifiers: true, network }).then((result) => ({ ...result, waits }));
}

describe('citation identifiers', () => {
  it('counts each PMID and DOI once', async () => {
    let batches = 0;
    const result = await checkIdentifiers({ pubmed: (ids) => { batches += 1; return pubmedKnows(ids); } });
    expect(result).toMatchObject({ errors: [], warnings: [] });
    expect(result.summaries).toEqual(['Citation identifiers: 6 of 6 checked, 0 failed, 0 unreachable.']);
    expect(batches).toBe(1);
  });

  it('fails an unregistered DOI', async () => {
    // doi.org sends response code 100 with HTTP 404; the check used to read 100 as success.
    const result = await checkIdentifiers({
      doi: (doi) => (doi === '10.1000/paper-2' ? json({ responseCode: 100, handle: doi }, 404) : doiKnows(doi))
    });
    expect(result.errors).toEqual(['cit-2: DOI 10.1000/paper-2 (not registered at doi.org)']);
    expect(result.waits).toEqual([]);
  });

  it('fails a PMID without a record and a PMID that belongs to another paper', async () => {
    const result = await checkIdentifiers({
      pubmed: () => json({ result: {
        10000001: { uid: '10000001', title: papers[0].title },
        10000002: { uid: '10000002', error: 'cannot get document summary' },
        10000003: { uid: '10000003', title: 'Dietary zinc in laying hens' }
      } })
    });
    expect(result.errors).toEqual([
      'cit-2: PMID 10000002 (no PubMed record)',
      'cit-3: PMID 10000003 (PubMed lists another paper: "Dietary zinc in laying hens")'
    ]);
    expect(result.summaries).toEqual(['Citation identifiers: 6 of 6 checked, 2 failed, 0 unreachable.']);
  });

  it.each([
    ['PubMed is down', { pubmed: () => json({}, 503) }, 'eutils.ncbi.nlm.nih.gov (HTTP 503)'],
    ['PubMed limits the rate', { pubmed: () => json({ error: 'API rate limit exceeded' }, 429) }, 'eutils.ncbi.nlm.nih.gov (HTTP 429)'],
    ['PubMed answers with a web page', { pubmed: () => new Response('<html>\nMaintenance</html>') }, 'eutils.ncbi.nlm.nih.gov (no records in the answer)'],
    ['PubMed answers without records', { pubmed: () => json({ result: { uids: [] } }) }, 'eutils.ncbi.nlm.nih.gov (no records in the answer)'],
    ['doi.org is down', { doi: () => json({ responseCode: 2 }, 500) }, 'doi.org (HTTP 500)'],
    ['doi.org answers with a web page', { doi: () => new Response('<html>Maintenance</html>') }, 'doi.org (unexpected answer)']
  ])('only warns when %s, because the other service still checked every citation', async (_, services, source) => {
    const result = await checkIdentifiers(services);
    expect(result.errors).toEqual([]);
    expect(result.summaries[0]).toMatch(/^Citation identifiers: 3 of 6 checked, 0 failed, 3 unreachable/);
    expect(result.warnings).toEqual([`not checked, no usable answer from ${source}: cit-1, cit-2, cit-3`]);
    expect(result.waits.slice(0, 1)).toEqual(NETWORK_LIMITS.retryDelaysMs.slice(0, 1));
  });

  it.each([
    ['PubMed', { pubmed: () => json({}, 403) }, 'eutils.ncbi.nlm.nih.gov'],
    ['doi.org', { doi: () => new Response('<html>Forbidden</html>', { status: 403 }) }, 'doi.org']
  ])('only warns when %s refuses automated readers, for the same reason', async (_, services, host) => {
    const result = await checkIdentifiers(services);
    expect(result.errors).toEqual([]);
    expect(result.summaries).toEqual([`Citation identifiers: 3 of 6 checked, 0 failed, 3 refused (${host} 3), 0 unreachable.`]);
    expect(result.warnings).toEqual([`not checked, ${host} refuses automated readers (HTTP 403): cit-1, cit-2, cit-3`]);
  });

  it.each([
    ['are down', 503, '2 of 2 hosts without an answer'],
    ['refuse automated readers', 403, '0 of 2 hosts without an answer']
  ])('fails when both services %s', async (_, status, hosts) => {
    const result = await checkIdentifiers({ pubmed: () => json({}, status), doi: () => json({}, status) });
    expect(result.errors).toEqual([
      `Citation identifiers: 3 of 3 citations not checked, ${hosts}; with more than half missing, this run cannot pass`
    ]);
  });

  it('does not call a DOI wrong because doi.org itself cannot be found', async () => {
    const result = await checkIdentifiers({
      doi: () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo ENOTFOUND doi.org'), { code: 'ENOTFOUND' }) }); }
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual(['not checked, no usable answer from doi.org (getaddrinfo ENOTFOUND doi.org): cit-1, cit-2, cit-3']);
  });

  it('counts an answer whose body never arrives as a timeout', async () => {
    const stalled = await outsideHost((req, res) => { res.writeHead(200, { 'content-length': '1000' }); res.write('{'); });
    const result = await checkIdentifiers({
      fetchImpl: (url, options) => (url.startsWith('https://doi.org/') ? doiKnows() : fetch(`http://${stalled.host}/`, options)),
      limits: { timeoutMs: 100, retryDelaysMs: [] }
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual(['not checked, no usable answer from eutils.ncbi.nlm.nih.gov (no answer in 1 s): cit-1, cit-2, cit-3']);
  });
});

// ── Command line ────────────────────────────────────────────────────────────

// Runs the real script on the real registry with fetch replaced and waits shortened.
function cli(flags, fetchBody, env = {}) {
  const preload = `
    const wait = globalThis.setTimeout;
    globalThis.setTimeout = (run, ms, ...rest) => wait(run, ms / 1000, ...rest);
    globalThis.fetch = async (url) => { ${fetchBody} };
  `;
  return spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(preload)}`, script, ...flags], {
    encoding: 'utf8', timeout: 20000, env: { ...process.env, GITHUB_ACTIONS: '', ...env }
  });
}

const linkCount = new Set(registry.map((citation) => citation.url)).size;

describe('command line', { timeout: 60000 }, () => {
  it('makes no request without a network flag', () => {
    const result = cli([], "console.log('UNEXPECTED REQUEST ' + url); throw new Error('no network');");
    expect(result.stdout).toMatch(/^Citation validation passed: \d+ rows/);
    expect(result.stdout).not.toContain('UNEXPECTED REQUEST');
    expect(result.status).toBe(0);
  });

  it('exits 0 with a summary when every link answers', () => {
    const result = cli(['--check-links'], 'return new Response(null);');
    expect(result.stdout).toContain(`Citation links: ${linkCount} of ${linkCount} checked, 0 failed, 0 unreachable.`);
    expect(result.stdout).toContain('Citation validation passed');
    expect(result.stderr).not.toContain('Citation');
    expect(result.status).toBe(0);
  });

  it('exits 1 on one broken link', () => {
    const [broken] = registry;
    const result = cli(['--check-links'], `return new Response(null, { status: url === ${JSON.stringify(broken.url)} ? 404 : 200 });`);
    expect(result.stderr).toContain(`- ${broken.id}: ${broken.url} (HTTP 404)`);
    expect(result.stdout).not.toContain('Citation validation passed');
    expect(result.status).toBe(1);
  });

  it('exits 1 when nothing could be checked, and marks the gap on the workflow run page', () => {
    const everythingIsDown = 'return new Response(null, { status: 503 });';
    const result = cli(['--check-links'], everythingIsDown, { GITHUB_ACTIONS: 'true' });
    expect(result.stderr).toContain('this run cannot pass');
    expect(result.stdout).toMatch(new RegExp(`^::warning title=Citation check incomplete::Citation links: 0 of ${linkCount} checked`, 'm'));
    expect(result.status).toBe(1);
    expect(cli(['--check-links'], everythingIsDown).stdout).not.toContain('::warning');
  });
});

// ── Workflow ────────────────────────────────────────────────────────────────

const steps = workflow.split(/^ {6}- name: /m).slice(1).map((block) => ({
  name: block.slice(0, block.indexOf('\n')).trim(),
  condition: /^ {8}if: (.+)$/m.exec(block)?.[1] || '',
  minutes: Number(/^ {8}timeout-minutes: (\d+)$/m.exec(block)?.[1]),
  advisory: /^ {8}continue-on-error: true$/m.test(block)
}));

// GitHub's rule: a step without a status function in its condition runs only while
// no earlier step has failed.
function runJob(failing = []) {
  const ran = [];
  let jobFailed = false;
  for (const step of steps) {
    const runs = /always\(\)|!cancelled\(\)/.test(step.condition)
      || (/failure\(\)/.test(step.condition) ? jobFailed : !jobFailed);
    if (!runs) continue;
    ran.push(step.name);
    if (failing.includes(step.name) && !step.advisory) jobFailed = true;
  }
  return { ran, jobFailed };
}

const OUTSIDE = ['Validate citation URL health', 'Validate citation identifier endpoints'];
const SITE = [
  'Run hard structural QA validators',
  'Stage allowlisted public artifact for local QA',
  'Verify live Pages artifact parity',
  'Run adaptive QA smoke (local + live)',
  'Run adaptive latency threshold advisory (local + live)'
];
const ALERT = 'Open or update failure alert issue';
const RESOLVE = 'Resolve open failure alert issue on success';

describe('Live Smoke Audit workflow', () => {
  it.each(OUTSIDE)('still checks the site, fails the job and opens the alert when "%s" fails', (step) => {
    const { ran, jobFailed } = runJob([step]);
    expect(ran).toEqual(expect.arrayContaining([...SITE, ...OUTSIDE, ALERT]));
    expect(ran).not.toContain(RESOLVE);
    expect(jobFailed).toBe(true);
  });

  it('checks the citations even when the site itself fails', () => {
    const { ran, jobFailed } = runJob(['Verify live Pages artifact parity']);
    expect(ran).toEqual(expect.arrayContaining([...OUTSIDE, ALERT]));
    expect(jobFailed).toBe(true);
  });

  it('closes the alert only when every step passed', () => {
    const { ran, jobFailed } = runJob();
    expect(ran).toEqual(expect.arrayContaining([...SITE, ...OUTSIDE, RESOLVE]));
    expect(ran).not.toContain(ALERT);
    expect(jobFailed).toBe(false);
  });

  it('gives a hanging host all its tries, the script its time limit and the step a margin on top', () => {
    const { timeoutMs, retryDelaysMs, totalMs } = NETWORK_LIMITS;
    const allTries = (retryDelaysMs.length + 1) * timeoutMs + retryDelaysMs.reduce((sum, wait) => sum + wait, 0);
    expect(totalMs).toBeGreaterThan(allTries);
    for (const step of steps.filter(({ name }) => OUTSIDE.includes(name))) {
      expect(step.minutes * 60000).toBeGreaterThan(totalMs);
    }
  });

  it('breaks the lines of the alert text', () => {
    // The YAML block does not process escapes, so '\\n' would print as a literal \n.
    expect(workflow).toContain("].join('\\n');");
    expect(workflow).not.toContain('\\\\n');
  });
});
