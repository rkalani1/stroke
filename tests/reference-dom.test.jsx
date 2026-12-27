import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { validReferenceData, searchReference, referenceText } from '../src/reference-search.js';
// On screen a checked date reads as prose, as it does on Trials; the data and the copied note keep the ISO value.
import { longDates } from '../src/components/trial-display.js';
import { readClinicalReference } from '../scripts/reference-data.mjs';
const data = readClinicalReference();
const envelope = { _meta: { appVersion: 'test', schemaVersion: '2.0.0' }, data };
let browser, script;
beforeAll(async () => {
  script = (await build({bundle:true,write:false,format:'iife',stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),loader:'jsx',contents:`
    import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import Reference from './src/Reference.jsx'; import Tools from './src/Tools.jsx'; import {newEncounter} from './src/workspace-state.js';
    const root=createRoot(document.getElementById('root')); window.renderReference=(props={})=>flushSync(()=>root.render(<Reference version="test" {...props}/>)); window.renderCalculators=()=>flushSync(()=>root.render(<Tools version="test" state={newEncounter()} update={()=>{}}/>)); window.renderReference();
  `}})).outputFiles[0].text;
  browser=await chromium.launch({headless:true});
},30000);
afterAll(async()=>browser?.close());
async function pageWith(options={}) {
  const page=await browser.newPage();
  await page.setViewportSize(options.viewport || { width: 1000, height: 800 });
  await page.setContent('<div id="root"></div>');
  await page.evaluate(({envelope,options})=>{
    window.envelope=options.envelope||envelope;window.requests=0;
    window.fetch=async()=>{window.requests++;if(options.fail && window.requests===1) throw Error('offline');return {ok:true,json:async()=>options.mismatch && window.requests===1?{...envelope,_meta:{...envelope._meta,appVersion:'old'}}:window.envelope};};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:text=>{window.copied=text;if(options.deferred)return new Promise((resolve,reject)=>{window.resolveCopy=resolve;window.rejectCopy=reject;});if(options.denied)return Promise.reject(Error('denied'));return Promise.resolve();}}});
  },{envelope,options});
  await page.addScriptTag({content:script});
  if(options.routing)await page.evaluate(()=>{
    history.replaceState(null,'','#/evidence');
    window.addEventListener('hashchange',()=>window.renderReference({focusId:location.hash.split('/')[2]}));
  });
  return page;
}
describe('curated reference integrity and interaction',()=>{
  it('rejects incompatible and malformed records before rendering',()=>{
    expect(validReferenceData(envelope,'test')).toBe(true);
    for(const mutate of [e=>e._meta.appVersion='old',e=>e.data.topics[0].consider=null,e=>e.data.studies[0].relatedTopic='missing',e=>e.data.topics[0].related=[{label:'bad',href:'javascript:alert(1)'}],e=>e.data.topics[0].keywords=null,e=>e.data.topics.push(e.data.topics[0]),e=>e.data.studies[0].id=e.data.topics[0].id,e=>e.data.calculators[0].fields=null,e=>e.data.calculators[0].shared=['missing'],e=>e.data.topics[0].category='',e=>e.data.studies[0].later='',e=>e.data.studies[0].later=['At 1 year'],e=>e.data.calculators.find(d=>d.fields.some(f=>f.type==='number')).fields.find(f=>f.type==='number').options={bad:'object'} ]){const next=structuredClone(envelope);mutate(next);expect(validReferenceData(next,'test')).toBe(false);}
    const unrelated=structuredClone(envelope);unrelated.data.studies[0].relatedTopic='';expect(validReferenceData(unrelated,'test')).toBe(true);
    expect(searchReference(data.topics,'PFO','clinic').some(r=>r.id==='pfo')).toBe(true);
    expect(searchReference(data.studies,'ICH','on-call').length).toBeGreaterThan(0);
    expect(referenceText(data.studies[0])).toContain(data.studies[0].sources[0].url);
    expect(referenceText(data.studies[0])).toContain(data.studies[0].limits);
  });
  it.each(['fail','mismatch'])('retries %s downloads without reload',async(kind)=>{
    const page=await pageWith({[kind]:true});try{
      await page.getByRole('button',{name:'Retry reference download'}).waitFor();
      await page.getByRole('button',{name:'Retry reference download'}).click();
      await page.getByLabel('Find a clinical question').waitFor();expect(await page.locator('.reference-card').count()).toBe(data.topics.length);
      expect(await page.evaluate(()=>window.requests)).toBe(2);
    }finally{await page.close();}
  });
  it('filters questions, preserves sources in manual copy and limits related studies',async()=>{
    const page=await pageWith({denied:true});try{
      await page.getByLabel('Find a clinical question').fill('PFO');await page.getByLabel('Care setting').selectOption('clinic');await page.getByLabel('Clinical section').selectOption('Stroke mechanisms and vascular disorders');
      const card=page.locator('[data-reference-id="pfo"]');await card.locator('summary').click();await card.getByRole('button',{name:/^Copy /}).click();
      const fallback=page.getByLabel('Evidence copy fallback');await fallback.waitFor();expect(await fallback.inputValue()).toContain('Limits:');expect(await fallback.inputValue()).toContain('https://');
      await page.getByLabel('Find a clinical question').fill('no matches xyz');expect(await fallback.count()).toBe(0);expect(await page.locator('.reference-card').count()).toBe(0);
      const session=await page.context().newCDPSession(page);await session.send('Emulation.setCPUThrottlingRate',{rate:4});
      await page.evaluate(()=>window.renderReference({focusId:'af-timing'}));
      await page.waitForFunction(()=>document.querySelector('[data-reference-id="af-timing"]')?.open && document.activeElement.closest('[data-reference-id]')?.dataset.referenceId==='af-timing');
      expect(await page.getByLabel('Find a clinical question').inputValue()).toBe('');expect(await page.getByLabel('Clinical section').inputValue()).toBe('all');
      await session.send('Emulation.setCPUThrottlingRate',{rate:1});
      const related=page.locator('[data-reference-id="af-timing"] [data-reference-id]');
      expect(await related.count()).toBe(3);expect(await page.getByText('Reference not found.',{exact:false}).count()).toBe(0);
      await page.evaluate(()=>window.renderReference({focusId:'elan'}));await page.waitForFunction(()=>document.querySelector('[data-reference-id="elan"]').open && document.activeElement.closest('[data-reference-id]')?.dataset.referenceId==='elan');
      expect(await page.evaluate(()=>document.activeElement.closest('[data-reference-id]')?.dataset.referenceId)).toBe('elan');expect(await page.evaluate(()=>window.requests)).toBe(1);
    }finally{await page.close();}
  });
  it('preserves every study under its topic, including outcome text and correction-source limits',async()=>{
    const page=await pageWith();try{
      await page.getByLabel('Find a clinical question').waitFor();
      expect(data.studies.every(study=>data.topics.some(topic=>topic.id===study.relatedTopic))).toBe(true);
      await page.locator('.reference-group > .reference-card').evaluateAll(cards=>cards.forEach(card=>{card.open=true;}));
      await page.waitForFunction(count=>document.querySelectorAll('[data-reference-id]').length===count,data.topics.length+data.studies.length);
      await page.locator('[data-reference-id] [data-reference-id]').evaluateAll(cards=>cards.forEach(card=>{card.open=true;}));
      await page.waitForFunction(count=>document.querySelectorAll('.reference-body').length===count,data.topics.length+data.studies.length);
      const rendered=await page.locator('[data-reference-id] [data-reference-id]').evaluateAll(cards=>cards.map(card=>({id:card.dataset.referenceId,parent:card.parentElement.closest('[data-reference-id]').dataset.referenceId,text:card.innerText,provenance:card.querySelector(':scope > .reference-body > .reference-sources .reference-provenance').textContent,sourcesOpen:card.querySelector(':scope > .reference-body > .reference-sources').open,links:[...card.querySelectorAll('a')].map(a=>a.href)})));
      expect(rendered).toHaveLength(data.studies.length);
      // Sources stay collapsed; provenance remains in the DOM behind its own disclosure.
      for(const study of data.studies){const card=rendered.find(record=>record.id===study.id);expect(card.parent).toBe(study.relatedTopic);expect(card.sourcesOpen).toBe(false);expect(card.text).toContain(study.headline);for(const field of ['question','population','comparison','result','later','limits'])if(field!=='later'||study.later)expect(card.text).toContain(study[field]);for(const source of study.sources){expect(card.links).toContain(source.url);expect(card.provenance).toContain(longDates(source.access));}}
    }finally{await page.close();}
  });
  it('puts later data directly after the result, on the card and in the copied text, only when a study has it',async()=>{
    const followed=data.studies.find(study=>study.id==='sammpris'),primary=data.studies.find(study=>study.id==='elan');
    expect(referenceText(followed)).toContain(`Result: ${followed.result}\n\nLater data: ${followed.later}\n\nLimits: ${followed.limits}`);
    expect(primary.later).toBeUndefined();expect(referenceText(primary)).not.toContain('Later data');
    const page=await pageWith();try{
      const rows=async id=>{await page.evaluate(focusId=>window.renderReference({focusId}),id);const list=page.locator(`[data-reference-id="${id}"] dl`);await list.waitFor();return list.locator('> div').evaluateAll(items=>items.map(item=>[item.querySelector('dt').textContent,item.querySelector('dd').textContent]));};
      expect(await rows('sammpris')).toEqual([['Question',followed.question],['Population',followed.population],['Comparison',followed.comparison],['Result',followed.result],['Later data',followed.later]]);
      expect((await rows('elan')).map(([label])=>label)).toEqual(['Question','Population','Comparison','Result']);
    }finally{await page.close();}
  });
  it('surfaces matching study links before topics, respects filters and prioritizes named studies',async()=>{
    const page=await pageWith();try{
      await page.getByLabel('Find a clinical question').waitFor();
      expect(await page.getByRole('navigation',{name:'Matching study summaries'}).count()).toBe(0);
      await page.getByLabel('Find a clinical question').fill('POINT');
      const matches=page.getByRole('navigation',{name:'Matching study summaries'});
      expect(await matches.getByRole('link').first().getAttribute('href')).toBe('#/evidence/point');
      expect(await page.locator('.reference-body').count()).toBe(0);
      await page.getByLabel('Care setting').selectOption('on-call');
      await page.getByLabel('Clinical section').selectOption('Acute ischemic stroke');
      expect(await matches.getByRole('link',{name:/POINT/}).count()).toBe(1);
      await page.getByLabel('Clinical section').selectOption('Recovery and rehabilitation');
      expect(await page.locator('.reference-study-results a[href="#/evidence/point"]').count()).toBe(0);
      await page.getByRole('button',{name:'Clear filters'}).click();
      expect(await matches.count()).toBe(0);
      expect(await page.getByLabel('Find a clinical question').evaluate(input=>document.activeElement===input)).toBe(true);
      await page.getByLabel('Find a clinical question').fill('ELAN');
      // af-timing only: a four-letter term matches at word starts, so "Ireland" in thunderclap-sah-evaluation is not ELAN.
      expect(await page.getByRole('status').innerText()).toBe('1 topic found.');
      expect(await matches.getByRole('link').first().getAttribute('href')).toBe('#/evidence/elan');
      expect(await matches.getByRole('link').count()).toBe(2);
      await page.evaluate(()=>window.renderReference({focusId:'elan'}));
      await page.waitForFunction(()=>document.querySelector('[data-reference-id="elan"]')?.open);
      await page.locator('[data-reference-id="af-timing"] > summary').click();
      await page.getByLabel('Find a clinical question').fill('ELAN');
      await matches.getByRole('link').first().click();
      await page.waitForFunction(()=>document.querySelector('[data-reference-id="elan"]')?.open && document.activeElement.closest('[data-reference-id]')?.dataset.referenceId==='elan');
      expect(await page.getByLabel('Find a clinical question').inputValue()).toBe('ELAN');
    }finally{await page.close();}
  });
  it.each([{width:390,height:844},{width:1440,height:900}])('preserves filtered result navigation and Back at $width px, with incoming deep links still revealed',async(viewport)=>{
    const page=await pageWith({routing:true,viewport});try{
      const search=page.getByLabel('Find a clinical question'), setting=page.getByLabel('Care setting'), category=page.getByLabel('Clinical section');
      await search.fill('ELAN');await setting.selectOption('hospital');await category.selectOption('Prevention and antithrombotics');
      const filters=async()=>[await search.inputValue(),await setting.inputValue(),await category.inputValue()];
      const expected=['ELAN','hospital','Prevention and antithrombotics'];
      const waitForStudy=async id=>page.waitForFunction(id=>location.hash===`#/evidence/${id}` && document.querySelector(`[data-reference-id="${id}"]`)?.open && document.activeElement.closest('[data-reference-id]')?.dataset.referenceId===id,id);
      await page.locator('.reference-study-results a[href="#/evidence/elan"]').click();await waitForStudy('elan');
      expect(await filters()).toEqual(expected);expect(await page.locator('.reference-group > .reference-card, .reading-pane > .reference-card').count()).toBe(1);
      await page.locator('.reference-study-results a[href="#/evidence/catalyst"]').click();await waitForStudy('catalyst');
      expect(await filters()).toEqual(expected);
      await page.goBack();await waitForStudy('elan');expect(await filters()).toEqual(expected);
      await page.goBack();await page.waitForFunction(()=>location.hash==='#/evidence');expect(await filters()).toEqual(expected);
      expect(await page.locator('.reference-study-results a').count()).toBe(2);
      await page.goForward();await waitForStudy('elan');expect(await filters()).toEqual(expected);
      await page.locator('[data-reference-id="af-timing"] > summary').click();
      await page.locator('.reference-study-results a[href="#/evidence/elan"]').click();await waitForStudy('elan');expect(await filters()).toEqual(expected);
      await search.fill('PFO');await setting.selectOption('clinic');await category.selectOption('Stroke mechanisms and vascular disorders');
      await page.evaluate(()=>location.hash='#/evidence/defuse-3');await waitForStudy('defuse-3');
      expect(await filters()).toEqual(['','all','all']);
      await search.fill('no matches xyz');
      const clear=page.getByRole('button',{name:'Clear filters'});await clear.focus();await page.keyboard.press('Enter');
      expect(await filters()).toEqual(['','all','all']);expect(await search.evaluate(input=>document.activeElement===input)).toBe(true);
      await page.keyboard.press('Tab');expect(await setting.evaluate(select=>document.activeElement===select)).toBe(true);
    }finally{await page.close();}
  });
  it('finds summary-only terms and invalidates delayed study copies when the parent closes',async()=>{
    const page=await pageWith({deferred:true});try{
      const study=data.studies.find(record=>record.id==='restart');
      await page.getByLabel('Find a clinical question').fill('RESTART');
      const topic=page.locator(`[data-reference-id="${study.relatedTopic}"]`);await topic.locator(':scope > summary').click();
      const card=topic.locator('[data-reference-id="restart"]');await card.locator(':scope > summary').click();
      await card.getByRole('button',{name:/^Copy /}).click();expect(await page.evaluate(()=>window.copied)).toBe(referenceText(study));
      await card.locator(':scope > summary').click();await page.evaluate(()=>window.rejectCopy(Error('denied')));
      expect(await topic.evaluate(el=>el.open)).toBe(true);expect(await page.getByLabel('Evidence copy fallback').count()).toBe(0);
      await card.locator(':scope > summary').click();await card.getByRole('button',{name:/^Copy /}).click();await topic.locator(':scope > summary').click();
      await page.evaluate(()=>window.rejectCopy(Error('denied')));await topic.locator(':scope > summary').click();
      expect(await page.getByLabel('Evidence copy fallback').count()).toBe(0);
    }finally{await page.close();}
  });
  it('shares the validated static download with Calculators and keeps collapsed card bodies out of the DOM',async()=>{
    const page=await pageWith();try{
      await page.getByLabel('Find a clinical question').waitFor();expect(await page.locator('.reference-body').count()).toBe(0);
      await page.evaluate(()=>window.renderCalculators());await page.getByRole('heading',{name:'Calculators',exact:true}).waitFor();
      expect(await page.locator('.supplementary-calculators .tool-target').count()).toBe(data.calculators.length);expect(await page.evaluate(()=>window.requests)).toBe(1);
    }finally{await page.close();}
  });
  it('ignores delayed clipboard results after navigation',async()=>{
    const page=await pageWith({deferred:true});try{
      await page.locator('[data-reference-id="pfo"] > summary').click();await page.locator('[data-reference-id="pfo"]').getByRole('button',{name:/^Copy /}).click();
      await page.locator('[data-reference-id="pfo"] > summary').click();await page.evaluate(()=>window.rejectCopy(Error('denied')));
      await page.locator('[data-reference-id="pfo"] > summary').click();expect(await page.getByLabel('Evidence copy fallback').count()).toBe(0);
      await page.locator('[data-reference-id="pfo"]').getByRole('button',{name:/^Copy /}).click();
      await page.evaluate(()=>window.renderReference({active:false}));await page.evaluate(()=>window.rejectCopy(Error('denied')));
      expect(await page.getByLabel('Evidence copy fallback').count()).toBe(0);
      await page.evaluate(()=>window.renderReference({active:true}));expect(await page.getByText('Copied with sources and limits.').count()).toBe(0);
    }finally{await page.close();}
  });

  it('leads with the bottom line, then graded recommendation chips, review points, studies and collapsed sources',async()=>{
    const page=await pageWith({viewport:{width:390,height:844}});try{
      await page.getByLabel('Find a clinical question').waitFor();
      expect(await page.getByText('Guidelines, scientific statements and study summaries',{exact:false}).count()).toBe(0);
      const card=page.locator('[data-reference-id="acute-bp"]');await card.locator(':scope > summary').click();
      const body=card.locator(':scope > .reference-body');
      const order=await body.evaluate(node=>[...node.children].map(child=>child.className||child.tagName));
      // The key points hold the summary; the bedside questions sit in their own headed section (reference-consider)
      // before the study summaries.
      const at=name=>order.findIndex(entry=>String(entry).split(' ').includes(name));
      expect(at('reference-glance')).toBeGreaterThan(at('reference-jumps'));
      expect(at('reference-points')).toBeGreaterThan(at('reference-glance'));
      expect(at('reference-points')).toBeLessThan(at('reference-recs'));
      expect(at('reference-recs')).toBeLessThan(at('reference-consider'));
      // 7.14.0: the study summaries section is classed reference-studies (an in-card jump target).
      expect(at('reference-consider')).toBeLessThan(at('reference-studies'));
      expect(at('reference-studies')).toBeLessThan(at('reference-sources'));
      expect(await body.locator('.reference-consider > h3').innerText()).toBe('At the bedside');
      const topic=data.topics.find(record=>record.id==='acute-bp');
      const chips=await body.locator('.reference-recs .reference-chip:not(.reference-chip-loe)').evaluateAll(nodes=>nodes.map(node=>[node.textContent,node.className]));
      expect(chips).toHaveLength(topic.recommendations.length);
      expect(chips).toContainEqual(['COR 3: Harm','reference-chip cor-3']);
      expect(chips).toContainEqual(['COR 1','reference-chip cor-1']);
      expect(chips).toContainEqual(['COR 2a','reference-chip cor-2a']);
      expect(await body.locator('.reference-recs').innerText()).toContain('AHA/ASA AIS 2026\u00a0· p. 35');
      const sources=body.locator(':scope > .reference-sources');
      expect(await sources.evaluate(node=>node.open)).toBe(false);
      expect(await sources.locator(':scope > summary').innerText()).toBe(`Sources (${topic.sources.length})`);
      await sources.locator(':scope > summary').click();
      expect(await sources.locator(':scope > .reference-provenance').evaluate(node=>node.open)).toBe(false);
      expect(await sources.innerText()).not.toContain(topic.sources[0].access);
      await sources.locator(':scope > .reference-provenance > summary').click();
      expect(await sources.innerText()).toContain(topic.sources[0].access);
      const study=body.locator('[data-reference-id="optimal-bp"] > summary');
      expect(await study.innerText()).toContain(data.studies.find(record=>record.id==='optimal-bp').headline);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    }finally{await page.close();}
  });
});

// Copilot review on PR #274: the summary-list threshold, checked in the DOM. Two sentences stay one paragraph;
// three become a list of exactly those three sentences, verbatim and in order. 7.14.0 adds in-card jumps, a
// sources-checked line and the "What changed" log.
describe('summary rendering threshold and 7.14.0 reading aids', () => {
  const two = 'First sentence of two (AHA 2021, COR 1). Second sentence with 2.5 vs 3.1%.';
  const three = 'Alpha holds a number, 4.6%. Beta cites a trial (TRIAL-1). Gamma closes with a caveat.';
  async function withSummaries() {
    const changed = structuredClone(envelope);
    changed.data.topics.find(topic => topic.id === 'pfo').summary = two;
    changed.data.topics.find(topic => topic.id === 'carotid').summary = three;
    return pageWith({ envelope: changed });
  }
  it('keeps a two-sentence summary as one paragraph', async () => {
    const page = await withSummaries();
    try {
      await page.evaluate(() => window.renderReference({ focusId: 'pfo' }));
      const body = page.locator('[data-reference-id="pfo"] > .reference-body');
      await body.waitFor();
      expect(await body.locator('.reference-points > p.reference-summary').count()).toBe(1);
      expect(await body.locator('.reference-points > p.reference-summary').textContent()).toBe(two);
      expect(await body.locator('.reference-points > ul.reference-summary-list').count()).toBe(0);
    } finally { await page.close(); }
  });
  it('turns a three-sentence summary into a list of the three sentences, verbatim', async () => {
    const page = await withSummaries();
    try {
      await page.evaluate(() => window.renderReference({ focusId: 'carotid' }));
      const list = page.locator('[data-reference-id="carotid"] .reference-points > ul.reference-summary-list');
      await list.waitFor();
      expect(await list.locator(':scope > li').allTextContents()).toEqual(['Alpha holds a number, 4.6%.', 'Beta cites a trial (TRIAL-1).', 'Gamma closes with a caveat.']);
      expect(await page.locator('[data-reference-id="carotid"] .reference-points > p.reference-summary').count()).toBe(0);
    } finally { await page.close(); }
  });
  it('jumps within a long topic, dates its sources and lists recent changes', async () => {
    const page = await pageWith();
    try {
      await page.evaluate(() => window.renderReference({ focusId: 'ich-management' }));
      const body = page.locator('[data-reference-id="ich-management"] > .reference-body');
      await body.waitFor();
      const jumps = body.locator(':scope > nav.reference-jumps button');
      expect(await jumps.allTextContents()).toEqual(['Summary', 'Guidelines', 'Bedside', 'Studies', 'Sources']);
      await jumps.filter({ hasText: 'Bedside' }).click();
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('At the bedside');
      await jumps.filter({ hasText: 'Sources' }).click();
      expect(await body.locator(':scope > .reference-sources').evaluate(node => [node.open, node.querySelector('summary') === document.activeElement])).toEqual([true, true]);
      await jumps.filter({ hasText: 'Summary' }).click();
      expect(await page.evaluate(() => document.activeElement?.matches('[data-reference-id="ich-management"] > summary'))).toBe(true);
      const topic = data.topics.find(record => record.id === 'ich-management');
      const checkedThrough = topic.sources.map(source => source.checkedAt).sort().at(-1);
      expect(await body.locator('.reference-checked').textContent()).toBe(`Sources checked through ${longDates(checkedThrough)}`);
      expect(await body.locator('.reference-checked time').getAttribute('datetime')).toBe(checkedThrough);
      const changes = page.locator('details.reference-changes');
      expect(await changes.evaluate(node => node.open)).toBe(false);
      await changes.locator(':scope > summary').click();
      expect(await changes.locator('h2').first().textContent()).toBe(`${data.changes[0].date} v${data.changes[0].version} — ${data.changes[0].title}`);
    } finally { await page.close(); }
  });
});
