// Live Smoke Audit workflow: what stops the daily audit, and when its alert opens and closes.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/live-smoke.yml', import.meta.url), 'utf8');

const steps = workflow.split(/^ {6}- name: /m).slice(1).map((block) => ({
  name: block.slice(0, block.indexOf('\n')).trim(),
  condition: /^ {8}if: (.+)$/m.exec(block)?.[1] || '',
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
  it('fails the job and opens the alert when a check of the site fails', () => {
    const { ran, jobFailed } = runJob(['Verify live Pages artifact parity']);
    expect(ran).toContain(ALERT);
    expect(ran).not.toContain(RESOLVE);
    expect(jobFailed).toBe(true);
  });

  it('closes the alert only when every step passed', () => {
    const { ran, jobFailed } = runJob();
    expect(ran).toEqual(expect.arrayContaining([...SITE, RESOLVE]));
    expect(ran).not.toContain(ALERT);
    expect(jobFailed).toBe(false);
  });

  it('breaks the lines of the alert text', () => {
    // The YAML block does not process escapes, so '\\n' would print as a literal \n.
    expect(workflow).toContain("].join('\\n');");
    expect(workflow).not.toContain('\\\\n');
  });
});
