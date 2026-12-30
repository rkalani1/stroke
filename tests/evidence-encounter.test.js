import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
describe('published data and explicit portal retirement',()=>{
 it('returns explicit null retirement at every old trial/guideline URL',()=>{
  const {endpoints,archiveRef}=read('docs/retired-endpoints.json');expect(endpoints.length).toBeGreaterThan(100);
  for(const endpoint of endpoints){const row=read(endpoint);expect(row._meta.status).toBe('retired');expect(row.data).toBeNull();expect(row.retirement.archiveRef).toBe(archiveRef);expect(row.retirement.replacement).toMatch(/\/data\/sources\.json$/);expect(row._meta.checksum).toMatch(/^sha256:[a-f0-9]{64}$/);}
 });
 it('advertises only maintained routes/tools and preserves review/correction limitations',()=>{
  const api=read('data/index.json');expect(api._meta.schemaVersion).toBe('2.0.0');expect(api.routes.map(r=>r.route)).toContain('#/tools');expect(api.routes.map(r=>r.route)).toContain('#/trials');expect(api.endpoints.some(e=>e.endsWith('/data/trials.json'))).toBe(true);expect(api.routes.some(r=>/education|research|encounter|protocols/.test(r.route))).toBe(false);
  const tools=read('data/calculators-index.json').data;expect(tools).toHaveLength(36);expect(tools.filter(tool=>tool.module==='supplementary-calculators')).toHaveLength(16);expect(tools.filter(tool=>tool.module==='supplementary-calculators-extra')).toHaveLength(9);expect(tools.find(t=>t.id==='tnk-dose').fn).toBe('calculateTNKDoseReviewed');expect(tools.find(t=>t.id==='alteplase-dose').fn).toBe('calculateAlteplaseDoseReviewed');expect(tools.find(t=>t.id==='ich-score').category).toBe('Hemorrhage');
  const sources=read('data/sources.json').data;expect(sources.guidelines).toHaveLength(5);for(const g of sources.guidelines){expect(g.sourceReview.scope).toBeTruthy();expect(g.maintainedProjection.clinicalReviewUnchanged).toBe(true);expect(g.coverage).toBeUndefined();}
  const ais=sources.guidelines.find(g=>g.id==='ais-2026');expect(ais.sourceReview.reviewedAt).toBe('2026-09-30');expect(ais.publicationUpdates.some(u=>u.status==='partially-applied')).toBe(true);
  expect(sources.sources.find(s=>s.id==='crcl').reviewedAt).toBeNull();expect(sources.sources.find(s=>s.id==='dawn').limits).toMatch(/not|does not|Failure/);
 });
});
