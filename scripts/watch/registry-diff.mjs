#!/usr/bin/env node
// Weekly registry check: compares each Trials profile's stored ClinicalTrials.gov status and last-update date
// with the live registry record and writes a Markdown report. It never edits profiles; a maintainer reviews
// any change and re-verifies the eligibility text before updating the catalog.
import fs from 'node:fs';
const trials = JSON.parse(fs.readFileSync(new URL('../../src/evidence/screenerTrials.json', import.meta.url), 'utf8'));
const localStudies = JSON.parse(fs.readFileSync(new URL('../../src/evidence/localStudies.json', import.meta.url), 'utf8'));
const out = process.argv[2] || 'registry-diff.md';
const rows = [], errors = [];
for (const trial of trials) {
  const meta = trial.externalMetadata || {};
  if (!/^NCT\d{8}$/.test(meta.nct || '')) continue;
  try {
    const response = await fetch(`https://clinicaltrials.gov/api/v2/studies/${meta.nct}?fields=protocolSection.statusModule`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const status = (await response.json()).protocolSection.statusModule;
    const live = { status: status.overallStatus, updated: status.lastUpdatePostDateStruct?.date };
    if (live.status !== meta.registryStatus || live.updated !== meta.registryLastUpdatePosted) {
      rows.push(`| ${trial.acronym} | [${meta.nct}](${meta.registryUrl}) | ${meta.registryStatus} → **${live.status}** | ${meta.registryLastUpdatePosted || 'not recorded'} → **${live.updated}** |`);
    }
  } catch (error) { errors.push(`- ${trial.acronym} (${meta.nct}): ${error.message}`); }
  await new Promise(resolve => setTimeout(resolve, 400));
}
const LOCAL_TEXT = { pending: 'not yet open locally', not_enrolling: 'not enrolling locally' };
const local = [...trials.filter(trial => LOCAL_TEXT[trial.externalMetadata?.localActivationStatus]).map(trial => `- ${trial.acronym}: ${LOCAL_TEXT[trial.externalMetadata.localActivationStatus]} (checked ${trial.externalMetadata.localCheckDate || 'date not recorded'})`),
  ...localStudies.map(study => `- ${study.name}: ${study.statusLabel}`)];
const body = [
  `Registry check of ${trials.length} Trials profiles on ${new Date().toISOString().slice(0, 10)}.`, '',
  rows.length ? ['| Study | Registry | Status | Last update posted |', '|---|---|---|---|', ...rows].join('\n') : 'No status or last-update changes.',
  ...(errors.length ? ['', 'Could not check:', ...errors] : []),
  // Local study-team statuses do not come from the registry; list them so they are rechecked with the study team.
  ...(local.length ? ['', 'Local study-team statuses to recheck with the study team:', ...local] : []), '',
  'A changed record needs its full eligibility text re-read before the profile, its verification date and tests are updated. Registry status is not local activation.'
].join('\n');
fs.writeFileSync(out, body + '\n');
console.log(body);
fs.writeFileSync(process.env.GITHUB_OUTPUT || '/dev/null', `changed=${rows.length || errors.length ? 'true' : 'false'}\n`, { flag: 'a' });
