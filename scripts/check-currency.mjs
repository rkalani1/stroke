// Currency applies to maintained clinical records, never retirement/build timestamps.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { claims } from '../src/evidence/claims.js';
import { recommendations } from '../src/evidence/recommendations.js';
import { readClinicalReference } from './reference-data.mjs';
import { supersedingId } from './validate-reference.mjs';

// Every quoted guideline recommendation with the coverage.json record of its guideline. A topic recommendation's id starts
// with that record's id ("ich-2022-22" belongs to "ich-2022"); a projection in src/guidelines carries the record's id.
export function guidelineQuotes(coverage, topics, projections) {
  const guidelines = coverage.map(record => record.id).sort((a, b) => b.length - a.length);
  return [
    ...topics.flatMap(topic => (topic.recommendations || []).map(rec => ({ guideline: guidelines.find(id => rec.id.startsWith(`${id}-`)), where: topic.id, id: rec.id }))),
    ...projections.flatMap(({ file, id, recommendations: recs }) => recs.map(rec => ({ guideline: id, where: file, id: rec.id || rec.section })))
  ];
}

// A review date cannot show that a guideline was replaced. When a whole edition is, a reviewer adds supersededBy (the PMID
// or DOI of the new edition) to its coverage.json record, and this lists the recommendations that still quote the old one.
export function supersededQuotes(coverage, quotes) {
  return coverage.filter(record => record.supersededBy !== undefined).map(({ id, supersededBy }) => {
    if (!supersedingId(supersededBy)) throw new Error(`${id}: supersededBy must be a PMID or DOI`);
    return { id, supersededBy, quotedIn: quotes.filter(quote => quote.guideline === id).map(quote => ({ where: quote.where, id: quote.id })) };
  }).filter(record => record.quotedIn.length);
}

// These name an edition in free text, so a reviewer has to search them.
const NOT_SEARCHED = 'Card prose, claims and Protocols text are not searched.';

function main() {
  const args = process.argv.slice(2), value = (flag, fallback) => args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
  const now = new Date(value('--now', new Date().toISOString().slice(0, 10)) + 'T00:00:00Z'), months = Number(value('--months', 12));
  if (!Number.isFinite(months) || months <= 0 || Number.isNaN(now.getTime())) throw new Error('Invalid currency date/threshold');
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const projections = fs.readdirSync('src/guidelines').filter(name => name.endsWith('.json')).map(name => ({ file: `src/guidelines/${name}`, ...read(`src/guidelines/${name}`) }));
  const records = [...claims, ...recommendations, ...read('src/clinical/claims.json'), ...read('src/clinical/workspace-sources.json'), ...projections.map(g => ({ id: g.id, lastReviewed: g.sourceReview?.reviewedAt, reviewScope: g.sourceReview?.scope }))];
  const missing = [], stale = [];
  for (const r of records) {
    const date = r.lastReviewed || r.reviewedAt;
    if (!date) { missing.push({ id: r.id, reason: r.reviewScope || 'No genuine clinical review date recorded' }); continue; }
    const d = new Date(date + 'T00:00:00Z');
    const ageMonths = (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + now.getUTCMonth() - d.getUTCMonth();
    if (Number.isNaN(d.getTime()) || ageMonths > months) stale.push({ id: r.id, lastReviewed: date, ageMonths, sourceUrl: r.sourceUrl || r.url || null });
  }
  const coverage = read('src/reference/coverage.json');
  const superseded = supersededQuotes(coverage, guidelineQuotes(coverage, readClinicalReference().topics, projections));
  const result = { scope: `Review dates: maintained Encounter/protocol source closure only. Superseded guidelines: topic recommendations and src/guidelines only. ${NOT_SEARCHED}`, asOf: now.toISOString().slice(0, 10), thresholdMonths: months, records: records.length, stale, missingReviewDates: missing, superseded };
  if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`Maintained currency: ${stale.length} stale, ${missing.length} without a recorded clinical review date. No build date counts as review.`);
    stale.forEach(r => console.log(`${r.id}: ${r.lastReviewed} (${r.ageMonths} months)`));
    missing.forEach(r => console.log(`${r.id}: ${r.reason}`));
    console.log(`Superseded guidelines still quoted in topic recommendations or src/guidelines: ${superseded.length || 'none'}. ${NOT_SEARCHED}`);
    for (const r of superseded) {
      console.log(`${r.id}: replaced by ${r.supersededBy}, still quoted in`);
      for (const [where, quotes] of Object.entries(Object.groupBy(r.quotedIn, quote => quote.where))) console.log(`  ${where}: ${quotes.map(quote => quote.id).join(', ')}`);
    }
  }
  if (args.includes('--strict') && (stale.length || superseded.length)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
