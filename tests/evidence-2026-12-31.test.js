// Evidence update 8.3.0. FDA pages, PubMed abstracts and AHA summaries read 2026-12-31.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateClinicalReference } from '../scripts/validate-reference.mjs';
import { referenceText, searchReference } from '../src/reference-search.js';

const { data } = JSON.parse(readFileSync(new URL('../data/clinical-reference.json', import.meta.url), 'utf8'));
const topic = id => data.topics.find(record => record.id === id);
const cites = (id, fragment) => expect(topic(id).sources.some(source => source.url.includes(fragment)), `${id} cites ${fragment}`).toBe(true);

describe('evidence update of December 31, 2026', () => {
  it('names which appendage devices to stop using, and which are not affected', () => {
    const [watchman, ecliptis] = topic('left-atrial-appendage-closure').alerts.map(alert => alert.text);
    expect(watchman).toMatch(/^WATCHMAN FLX: stop using the affected lots .*could cause a stroke or TIA during the procedure/);
    expect(watchman).toContain('The implant itself and WATCHMAN FLX Pro are not affected');
    expect(ecliptis).toMatch(/^ECLIPTIS .*stop using it; all lots are recalled/);
    for (const page of ['removes-watchman-flx', 'removes-ecliptis']) cites('left-atrial-appendage-closure', page);
  });
  it('keeps the two Philips alerts and their counts apart', () => {
    const [live, roadmap] = topic('neurointerventional-care').alerts.map(alert => alert.text);
    expect(live).toMatch(/Confirm the Live symbol in each view.*1 serious injury and 2 deaths reported with this issue\.$/);
    expect(roadmap).toMatch(/live, unsubtracted fluoroscopy.*3 serious injuries and 1 death reported with this issue\.$/);
    for (const page of ['allura-and-azurion-systems', 'azurion-interventional-fluoroscopic']) cites('neurointerventional-care', page);
  });
  it('copies an alert first, and refuses one that links to no source on its card', () => {
    expect(referenceText(topic('left-atrial-appendage-closure')).split('\n\n')[1]).toMatch(/^ALERT: WATCHMAN FLX: .*\(FDA early alert, December 2026\)$/);
    const copy = structuredClone(data); copy.topics.find(record => record.id === 'left-atrial-appendage-closure').alerts[0].url = 'https://www.fda.gov/';
    expect(validateClinicalReference(copy, { now: new Date('2027-01-01') }).filter(error => error.includes('alerts'))).toHaveLength(1);
  });
  it('says the new blood pressure drugs were tested on BP, not on stroke', () => {
    const line = topic('bp-prevention').consider.at(-1);
    expect(line).toMatch(/8\.7 mmHg \(1 mg\) and 9\.8 mmHg \(2 mg\) at 12 weeks with baxdrostat, and by 9\.1 mmHg \(50 mg\) at 6 weeks with lorundrostat/);
    expect(line).toMatch(/raise potassium, lower sodium and reduce kidney function/);
    expect(line).toContain('not stroke; not graded');
  });
  it('gives the AHA rehabilitation summaries no class, and says the guideline was not read', () => {
    for (const id of ['poststroke-dysphagia', 'aphasia', 'motor-recovery']) expect(topic(id).consider.at(-1), id).toMatch(/no class given\)\.$/);
    for (const id of ['aphasia', 'motor-recovery']) expect(topic(id).caution, id).toContain('the guideline itself was not read');
  });
  it('discloses the MEMBRANE correction where the figures are', () => {
    expect(topic('chronic-subdural-hematoma').caution).toMatch(/correction to MEMBRANE’s results.*could not be read/);
  });
  it.each([['WATCHMAN FLX recall', 'left-atrial-appendage-closure'], ['ECLIPTIS', 'left-atrial-appendage-closure'], ['Azurion', 'neurointerventional-care'], ['baxdrostat', 'bp-prevention'], ['Widaplik', 'bp-prevention'], ['mirror therapy', 'motor-recovery'], ['swallowing therapy', 'poststroke-dysphagia']])('finds "%s"', (query, id) => {
    expect(searchReference(data.topics, query)[0]?.id).toBe(id);
  });
});
