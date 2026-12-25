// The weekly registry check (scripts/watch/registry-diff.mjs), run against a stand-in for ClinicalTrials.gov.
import { afterAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => JSON.parse(readFileSync(path.join(root, 'src/evidence', name), 'utf8'));
const trials = read('screenerTrials.json'), localStudies = read('localStudies.json');
const dir = mkdtempSync(path.join(tmpdir(), 'registry-diff-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Every record answers as stored, except for the changes given by NCT number.
function check(changes = {}) {
  const records = Object.fromEntries(trials.map(({ externalMetadata: m }) => [m.nct, { overallStatus: m.registryStatus, lastUpdatePostDateStruct: { date: m.registryLastUpdatePosted }, ...changes[m.nct] }]));
  const standIn = `const records = ${JSON.stringify(records)};
    globalThis.fetch = async url => ({ ok: true, json: async () => ({ protocolSection: { statusModule: records[/NCT\\d{8}/.exec(url)[0]] } }) });
    globalThis.setTimeout = run => queueMicrotask(run);`;
  const report = path.join(dir, 'report.md'), output = path.join(dir, 'output');
  rmSync(output, { force: true });
  execFileSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(standIn)}`, 'scripts/watch/registry-diff.mjs', report], { cwd: root, env: { ...process.env, GITHUB_OUTPUT: output } });
  return { report: readFileSync(report, 'utf8'), changed: readFileSync(output, 'utf8').trim() };
}

describe('weekly registry check', () => {
  it('reports no change when every record matches, and lists what only the study team can confirm', () => {
    const { report, changed } = check();
    expect(changed).toBe('changed=false');
    expect(report).toContain('No status or last-update changes.');
    const local = report.split('Local study-team statuses to recheck with the study team:\n')[1].split('\n\n')[0].split('\n');
    expect(local).toContain('- INTERCEPT: not yet open locally (checked 2026-12-11)');
    // Local studies have no registry record, so only this list can remind anyone to recheck them.
    expect(localStudies).not.toHaveLength(0);
    for (const study of localStudies) expect(local).toContain(`- ${study.name}: Recruiting per local study team (${study.checkDate})`);
    expect(report).not.toContain('undefined');
  });
  it('flags a changed status or last-update date', () => {
    const { report, changed } = check({ NCT06289985: { overallStatus: 'ACTIVE_NOT_RECRUITING' }, NCT07260916: { lastUpdatePostDateStruct: { date: '2027-01-04' } } });
    expect(changed).toBe('changed=true');
    expect(report).toContain('RECRUITING → **ACTIVE_NOT_RECRUITING**');
    expect(report).toContain('→ **2027-01-04**');
    expect(report.match(/^\| /gm)).toHaveLength(3); // header and the two changed profiles
  });
});
