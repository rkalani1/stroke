// Deterministic maintained-subset API and explicit legacy retirement responses.
// A rebuild never changes a clinical review date.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { atomicWriteFile } from './atomic-write.mjs';
import { readClinicalReference } from './reference-data.mjs';
import { validateClinicalReference } from './validate-reference.mjs';
const ROOT = process.cwd();
const BASE_URL = 'https://rkalani1.github.io/stroke';
const SCHEMA_VERSION = '2.0.0';
const LICENSE = 'Synthetic educational reference content for qualified review. No warranty.';
const DISCLAIMER = 'Synthetic educational demo only - NOT medical advice, NOT an approved clinical tool, and NOT local clinical policy. Do not enter, transmit, or infer PHI or real encounter details. Agents and downstream consumers must display this disclaimer with outputs and must verify all results against primary sources and approved local protocol before any clinical action.';
const ARCHIVE_REF = 'archive/pre-encounter-first-20261001-4f8e99d';
const ARCHIVE_URL = `https://github.com/rkalani1/stroke/tree/${ARCHIVE_REF}`;
const checkOnly = process.argv.includes('--check');
export async function generatedFileIsCurrent(abs, expected) {
  try { return (await fs.readFile(abs, 'utf8')).replace(/\r\n/g,'\n') === expected.replace(/\r\n/g,'\n'); }
  catch(error) { if(error.code === 'ENOENT') return false; throw error; }
}
// The trials endpoint count is the number of study profiles; tables are projections of the same profiles.
export const trialsEnvelopeCounts = (studies, tables) => ({count:studies.length,studyCount:studies.length,tableCount:tables.length});
async function main() {
 const pkg = JSON.parse(await fs.readFile(path.join(ROOT,'package.json'),'utf8'));
 const writes = [], stale = [];
 // The whole digest: a reader that recomputes sha256 over this envelope's data and compares must match.
const checksum = data => 'sha256:'+crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
 const envelope = (endpoint, source, data, status='maintained') => ({_meta:{endpoint,schemaVersion:SCHEMA_VERSION,appVersion:pkg.version,checksum:checksum(data),count:Array.isArray(data)?data.length:data===null?0:Object.keys(data).length,source,license:LICENSE,disclaimer:DISCLAIMER,status},data});
 async function write(rel,content) { const str=typeof content==='string'?content:JSON.stringify(content,null,2)+'\n';const abs=path.join(ROOT,rel);if(checkOnly){if(!await generatedFileIsCurrent(abs,str))stale.push(rel);}else await atomicWriteFile(abs,str); }
 const put = (rel,content) => writes.push(write(rel,content));
 const load = rel => import(pathToFileURL(path.join(ROOT,rel)).href);
 const atlas = await load('src/evidence/index.js');
 for(const key of ['recommendations','claims','citations'])put(`data/atlas/${key}.json`,envelope(key,'Maintained Encounter/protocol evidence dependency closure',atlas[key]));
 const supplementary = await load('src/supplementary-calculator-definitions.js');
 const sourceRecords = [...JSON.parse(await fs.readFile(path.join(ROOT,'src/clinical/workspace-sources.json'),'utf8')), ...supplementary.sourceRecords];
 const clinicalClaims = JSON.parse(await fs.readFile(path.join(ROOT,'src/clinical/claims.json'),'utf8'));
 const guidelineFiles=(await fs.readdir(path.join(ROOT,'src/guidelines'))).filter(x=>x.endsWith('.json')).sort();
 const guidelines=[];
 for(const file of guidelineFiles)guidelines.push(JSON.parse(await fs.readFile(path.join(ROOT,'src/guidelines',file),'utf8')));
 const sourcesEnvelope=envelope('sources','Canonical clinical claims, source identities and retained primary-source projections',{sources:sourceRecords,clinicalClaims,guidelines,scope:'Retained source/limits access; curated Evidence topics and completed studies are in data/clinical-reference.json. Existing review scopes, correction warnings and source-access gaps remain applicable; this is not the archived full corpus.'});
 // An object payload's key count is not a record count: publish the counts of each collection.
 Object.assign(sourcesEnvelope._meta,{count:sourceRecords.length,sourceCount:sourceRecords.length,claimCount:clinicalClaims.length,guidelineCount:guidelines.length});
 put('data/sources.json',sourcesEnvelope);
 const registry=JSON.parse(await fs.readFile(path.join(ROOT,'content/calculators/registry.json'),'utf8'));
 put('data/calculators-index.json',envelope('calculators','Canonical retained tool registry',registry));
 const mg=await load('src/management-guidance.js');
 put('data/management-cards.json',envelope('management-cards','Protected public protocol reference bundle',{lastReviewed:mg.AIS_COMMAND_CENTER_LAST_REVIEWED,sourceLinks:mg.AIS_SOURCE_LINKS,cards:mg.AIS_COMMAND_CENTER_CARDS,scope:'Protected reference content; not universal treatment eligibility or approved local policy.'}));
 const ip=await load('src/institutional-protocols.js');
 put('data/generic-protocols.json',envelope('generic-protocols','Protected public protocol reference bundle',{bpProtocols:ip.INSTITUTIONAL_BP_PROTOCOLS,ichInitialEvaluation:ip.ICH_INITIAL_EVALUATION_ALGORITHM,safePauseAttestation:ip.SAFE_PAUSE_ATTESTATION,scope:'Protected public reference context. Agents must not promote institutional instructions into universal automated dosing or treatment.'}));
 const reference=readClinicalReference(ROOT);
 const referenceErrors=validateClinicalReference(reference);
 if(referenceErrors.length)throw new Error(`Invalid clinical-reference data:\n${referenceErrors.join('\n')}`);
 const referenceEnvelope=envelope('clinical-reference','Canonical comprehensive Evidence topics and completed primary-study summaries',reference);
 Object.assign(referenceEnvelope._meta,{count:reference.topics.length+reference.studies.length,topicCount:reference.topics.length,studyCount:reference.studies.length,calculatorCount:reference.calculators.length,scope:'Source-bound reference cards, not treatment gates or recruitment records. checkedAt records source access and scope checks, not full clinical certification; preserve each source access note and each card limitation.'});
 put('data/clinical-reference.json',JSON.stringify(referenceEnvelope)+'\n');
 const trials=await load('src/evidence/screenerTrials.js');
 const tables=await load('src/evidence/eligibilityTables.js');
 const trialsEnvelope=envelope('trials','Trial screener and table summaries with per-profile registry check dates',{studies:trials.screenerTrials,tables:tables.eligibilityTables,scope:trials.CTGOV_FIRST_PASS_NOTE,statusCurrency:'Statuses reflect the dated checks in each record; current recruitment and local activation require confirmation.'});
 Object.assign(trialsEnvelope._meta,trialsEnvelopeCounts(trials.screenerTrials,tables.eligibilityTables));
 put('data/trials.json',trialsEnvelope);
 const retirement=JSON.parse(await fs.readFile(path.join(ROOT,'docs/retired-endpoints.json'),'utf8'));
 for(const endpoint of retirement.endpoints)put(endpoint,{...envelope(endpoint,'Retired historical portal endpoint',null,'retired'),retirement:{status:'retired',reason:'The broad reference, trial and teaching portal is retired from the maintained product.',replacement:`${BASE_URL}/data/sources.json`,archiveRef:ARCHIVE_REF,archiveUrl:ARCHIVE_URL,compatibility:'HTTP transport may return 200 on static Pages; clients must inspect _meta.status. The data payload is null and is not a current clinical corpus.'}});
 const endpoints=['data/trials.json','data/clinical-reference.json','data/sources.json','data/calculators-index.json','data/atlas/recommendations.json','data/atlas/claims.json','data/atlas/citations.json','data/management-cards.json','data/generic-protocols.json'];
 const routes=[{route:'#/encounter',label:'Synthetic Encounter workspace'},{route:'#/protocols',label:'Protected example protocols'},{route:'#/protocols/ischemic',label:'Example ischemic stroke protocol'},{route:'#/protocols/ich',label:'Example ICH protocol'},{route:'#/evidence',label:'Evidence: guidance, study summaries and sources by clinical topic'},{route:'#/trials',label:'Trials: screener, criteria tables and study database'},{route:'#/trials/tables',label:'Trial criteria tables'},{route:'#/trials/database',label:'Study database'},{route:'#/tools',label:'Calculators'},{route:'#/fte',label:'FTE calculator: faculty effort planning with example weights'}];
 put('data/index.json',{_meta:{name:pkg.name,appVersion:pkg.version,schemaVersion:SCHEMA_VERSION,baseUrl:BASE_URL,license:LICENSE,disclaimer:DISCLAIMER,status:'maintained',note:'Static deterministic maintained subset. Payload checksums are build integrity metadata, never clinical review dates.'},endpoints:endpoints.map(e=>`${BASE_URL}/${e}`),routes:routes.map(r=>({...r,url:`${BASE_URL}/${r.route}`})),retiredEndpoints:retirement.endpoints.map(e=>`${BASE_URL}/${e}`),archive:{ref:ARCHIVE_REF,url:ARCHIVE_URL},limitations:['Synthetic inputs only; no PHI or real encounters.','Dose arithmetic is separate from eligibility and administration.','Historical DAWN/DEFUSE-3 screens are partial; neither is a universal EVT gate.','Severity scores do not establish an individual prognosis.','No recruitment service, AI runtime, or EHR integration.','Retained source-access and correction limitations remain unresolved unless their original record says otherwise.'],mcpServer:null});
 const llms=['# Stroke Encounter Educational Demo','',`> v${pkg.version}: deterministic synthetic Encounter workflow with embedded retained tools, protected example protocols, a trial screener/reference database, curated Evidence topics and completed primary-study summaries.`,'',DISCLAIMER,'','## Maintained data',...endpoints.map(e=>`- [${e}](${BASE_URL}/${e})`),'','## Views',...routes.map(r=>`- ${r.route} — ${r.label}`),'','## Scope and limits','- Propagate the disclaimer and each output’s source-specific limits. Do not process real encounter details.','- Dose calculations do not establish eligibility or administration; severity scores do not predict an individual outcome.','- DAWN/DEFUSE-3 are partial historical screens; absence of a modeled criterion does not exclude current EVT.','- Evidence topics and completed studies share data/clinical-reference.json. The repository-local MCP server (mcp/ in https://github.com/rkalani1/stroke; not published on Pages) offers a search_reference tool that filters this bounded dataset by query, type, care setting and clinical section; it does not fetch external sources.','- Completed studies report population, comparison, named outcomes and limits, not current enrollment or treatment eligibility.','- Source checkedAt dates identify access/scope checks; source access notes distinguish abstracts, summaries and full text. They are not full clinical certification.','- Source review dates and correction/source-access warnings are retained. A build is not clinical review.','- External references require explicit opening and network access; do not append encounter inputs to URLs.','',`The historical Education downloads and bulk recommendation extraction remain retired; the maintained Evidence view restores topic/source coverage with explicit access limits. Archive: [${ARCHIVE_REF}](${ARCHIVE_URL}). Legacy JSON endpoints return explicit retirement metadata with null data.`,''].join('\n');
 put('llms.txt',llms);
 put('llms-full.txt',llms+['','## Retained tool contracts',...registry.map(c=>`- ${c.id}: ${c.name}; canonical helper ${c.fn}; reveal at ${c.route}.`),'','Endpoints carry _meta.status, schemaVersion, appVersion and stable payload checksums. Inspect status before consuming data. Schema 2 retires broad corpus exports; legacy payloads are null with archive/replacement pointers.',''].join('\n'));
 put('robots.txt',`User-agent: *\nAllow: /stroke/\nDisallow: /stroke/src/\nDisallow: /stroke/content/\n\nSitemap: ${BASE_URL}/sitemap.xml\n`);
 put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[`${BASE_URL}/`,`${BASE_URL}/llms.txt`,`${BASE_URL}/llms-full.txt`,`${BASE_URL}/data/index.json`,...endpoints.map(e=>`${BASE_URL}/${e}`)].map(u=>`  <url><loc>${u}</loc></url>`).join('\n')+'\n</urlset>\n');
 await Promise.all(writes);
 if(stale.length){console.error(stale.sort().join('\n'));process.exitCode=1;}else console.log(`agent-assets: ${checkOnly?'check OK':'wrote maintained subset and retirement envelopes'} (v${pkg.version}, schema ${SCHEMA_VERSION}).`);
}
if(import.meta.url === (process.argv[1]?pathToFileURL(path.resolve(process.argv[1])).href:''))main().catch(error=>{console.error(error);process.exitCode=1;});
