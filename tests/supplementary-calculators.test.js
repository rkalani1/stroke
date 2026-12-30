import { beforeAll, afterAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import * as baseCalculators from '../src/supplementary-calculators.js';
import * as extraCalculators from '../src/supplementary-calculators-extra.js';
import * as bedsideCalculators from '../src/bedside-calculators.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import sources from '../data/sources.json';
import { supplementaryResult } from '../src/calculator-utilities.js';

const calculators = { ...baseCalculators, ...extraCalculators, ...bedsideCalculators };
const { calculateReviewedABCD2:abcd, calculateReviewedCHADS2VASc:chads, calculateReviewedHASBLED:hasBled, calculateReviewedRoPE:rope, classifyReviewedPASCAL:pascal, calculateReviewedPHASES:phases, calculateReviewedWFNS:wfns, calculateReviewedPHQ2:phq2, calculateReviewedSTOPBANG:stopBang, updateSupplementaryField:edit } = calculators;
const ABCD = { tiaConfirmed:true, age:59, bp:'139/89', initialSystolic:'139', initialDiastolic:'89', clinicalFeatures:'other', duration:'under10', diabetes:false };
const CHADS = { afConfirmed:true, age:64, sex:'M', chf:false, hypertension:false, diabetes:false, strokeTia:false, vascular:false };
const HAS = { afConfirmed:true, age:65, uncontrolledHypertension:false, renal:false, liver:false, stroke:false, bleeding:false, labileINR:false, drugs:false, alcohol:false };
const ROPE = { cryptogenicStrokeWithPfo:true, age:29, hypertension:false, diabetes:false, priorStrokeTia:false, smoker:false, corticalInfarct:true };
const PHASES = { unrupturedSaccular:true, age:69, population:'northAmericaEurope', hypertension:false, sizeMm:6.9, earlierSAH:false, site:'ica' };
const STOP = { age:50, sex:'F', weight:140, heightCm:200, neckCm:40, sb_snoring:false, sb_tired:false, sb_observed:false, sb_pressure:false };
const regionInput = regions => ({ hemisphere:'left', regions:Object.fromEntries(regions.map(region => [region.key,false])) });
const caseState = () => ({ note:{ age:'59', sex:'M' }, supplementary:{} });
const answered = (state,id,values) => Object.entries(values).reduce((next,[key,value]) => edit(next,id,key,value),state);

describe('reviewed point assignments without outcome or treatment inference', () => {
  it.each([null,undefined,[],false,'',{}])('withholds every instrument for missing/malformed input %j', input => {
    for(const fn of [abcd,chads,hasBled,rope,pascal,phases,wfns,phq2,stopBang,calculators.calculateReviewedRegionalASPECTS,calculators.calculateReviewedRegionalPCASPECTS,calculators.describeReviewedHuntHess]) expect(fn(input)).toBeNull();
  });
  it.each(['',' ','60years','0x3c','NaN','Infinity',true,NaN,17,121,59.5])('does not coerce invalid age %j', age => {
    for(const [fn,input] of [[abcd,ABCD],[chads,CHADS],[hasBled,HAS],[rope,ROPE],[phases,PHASES],[stopBang,STOP]]) expect(fn({...input,age})).toBeNull();
  });
  it('never treats missing booleans as explicitly negative', () => {
    for(const [fn,input,key] of [[abcd,ABCD,'diabetes'],[chads,CHADS,'chf'],[hasBled,HAS,'renal'],[rope,ROPE,'smoker'],[phases,PHASES,'earlierSAH'],[stopBang,STOP,'sb_pressure']]) {
      expect(fn(input)).not.toBeNull();
      expect(fn({...input,[key]:undefined})).toBeNull();expect(fn({...input,[key]:'false'})).toBeNull();
    }
    expect(calculators.describeReviewedHuntHess({sahConfirmed:true,grade:2})).toMatchObject({grade:2});
    expect(calculators.calculateReviewedRegionalPCASPECTS({regions:Object.fromEntries(calculators.PC_ASPECTS_REGIONS.map(region => [region.key,false]))})).toEqual({score:10,max:10});
  });
  it('hand-checks ABCD², CHA₂DS₂-VASc and HAS-BLED point totals', () => {
    // ABCD²: age ≥60 1, BP ≥140/90 1, weakness 2 / speech 1, ≥60 min 2 / 10–59 min 1, diabetes 1.
    expect(abcd({...ABCD,age:72,bp:'150/80',clinicalFeatures:'speech',duration:'10to59',diabetes:true})).toEqual({score:5,max:7});
    expect(abcd({...ABCD,age:45,bp:'120/95',clinicalFeatures:'weakness',duration:'60plus'})).toEqual({score:5,max:7});
    expect(abcd({...ABCD,age:60,clinicalFeatures:'weakness',duration:'10to59',diabetes:true})).toEqual({score:5,max:7});
    // CHA₂DS₂-VASc: female 1, age 65–74 1, hypertension 1, prior stroke 2.
    expect(chads({...CHADS,age:70,sex:'F',hypertension:true,strokeTia:true})).toEqual({score:5,max:9});
    expect(chads({...CHADS,age:80,chf:true,diabetes:true,vascular:true})).toEqual({score:5,max:9});
    // HAS-BLED: age >65 1, stroke 1, labile INR 1, drugs 1.
    expect(hasBled({...HAS,age:70,stroke:true,labileINR:true,drugs:true})).toEqual({score:4,max:9});
  });
  it('calculates ABCD² boundaries and mutually exclusive symptom points', () => {
    expect(abcd(ABCD)).toEqual({score:0,max:7});
    expect(abcd({...ABCD,age:60})).toEqual({score:1,max:7});
    expect(abcd({...ABCD,bp:'140/89'}).score).toBe(1);expect(abcd({...ABCD,bp:'139/90'}).score).toBe(1);
    expect(abcd({...ABCD,clinicalFeatures:'speech',duration:'10to59'}).score).toBe(2);
    expect(abcd({...ABCD,age:60,bp:'140/90',clinicalFeatures:'weakness',duration:'60plus',diabetes:true})).toEqual({score:7,max:7});
    for(const bp of ['','140','140/','/90','140/90/80','140x/90','0/0','80/90']) expect(abcd({...ABCD,bp})).toBeNull();
    expect(abcd({...ABCD,tiaConfirmed:false})).toBeNull();
  });
  it('scores CHA₂DS₂-VASc age bands without double-counting age', () => {
    expect(chads(CHADS)).toEqual({score:0,max:9});expect(chads({...CHADS,age:65}).score).toBe(1);expect(chads({...CHADS,age:74}).score).toBe(1);expect(chads({...CHADS,age:75}).score).toBe(2);
    expect(chads({...CHADS,age:75,sex:'F',chf:true,hypertension:true,diabetes:true,strokeTia:true,vascular:true})).toEqual({score:9,max:9});
    expect(chads({...CHADS,sex:''})).toBeNull();expect(chads({...CHADS,afConfirmed:false})).toBeNull();
  });
  it('retains original HAS-BLED age >65 and separate renal/liver/drugs/alcohol points', () => {
    expect(hasBled(HAS)).toEqual({score:0,max:9});expect(hasBled({...HAS,age:66}).score).toBe(1);
    expect(hasBled({...HAS,renal:true,liver:true,drugs:true,alcohol:true}).score).toBe(4);
    expect(hasBled({...HAS,age:66,uncontrolledHypertension:true,renal:true,liver:true,stroke:true,bleeding:true,labileINR:true,drugs:true,alcohol:true})).toEqual({score:9,max:9});
  });
  it.each([[29,10],[30,9],[39,9],[40,8],[49,8],[50,7],[59,7],[60,6],[69,6],[70,5]])('scores RoPE age %i independently as %i', (age,score) => expect(rope({...ROPE,age}).score).toBe(score));
  it('gives explicit zero for complete RoPE and withholds unknown smoking/history', () => {
    expect(rope({...ROPE,age:70,hypertension:true,diabetes:true,priorStrokeTia:true,smoker:true,corticalInfarct:false})).toEqual({score:0,max:10});
    expect(rope({...ROPE,smoker:undefined})).toBeNull();
  });
  it.each([[6,false,false,'Unlikely'],[6,true,false,'Possible'],[7,false,false,'Possible'],[7,false,true,'Probable']])('classifies PASCAL %i/%s/%s as %s', (ropeScore,largeShunt,atrialSeptalAneurysm,category) => {
    expect(pascal({age:60,cryptogenicStrokeWithPfo:true,ropeScore,largeShunt,atrialSeptalAneurysm})).toEqual({category,ropeScore});
  });
  it('withholds PASCAL for out-of-source age, unknown anatomy, blank or malformed RoPE', () => {
    const input={age:60,cryptogenicStrokeWithPfo:true,ropeScore:7,largeShunt:true,atrialSeptalAneurysm:false};
    for(const change of [{age:61},{largeShunt:undefined},{atrialSeptalAneurysm:undefined},{ropeScore:''},{ropeScore:'7x'},{ropeScore:7.5},{ropeScore:11},{cryptogenicStrokeWithPfo:false}]) expect(pascal({...input,...change})).toBeNull();
  });
  it.each([[6.99,0],[7,3],[9.99,3],[10,6],[19.99,6],[20,10]])('scores PHASES diameter %s as %i', (sizeMm,score) => expect(phases({...PHASES,sizeMm}).score).toBe(score));
  it('requires explicit PHASES population/site and produces no rupture-risk table', () => {
    expect(phases(PHASES)).toEqual({score:0,max:22});expect(phases({...PHASES,population:'japanese'}).score).toBe(3);
    expect(phases({...PHASES,age:70,population:'finnish',hypertension:true,sizeMm:20,earlierSAH:true,site:'acaPcommPosterior'})).toEqual({score:22,max:22});
    expect(phases({...PHASES,site:'mca'}).score).toBe(2);
    for(const change of [{population:''},{site:''},{sizeMm:''},{sizeMm:0},{sizeMm:'10mm'},{unrupturedSaccular:false}]) expect(phases({...PHASES,...change})).toBeNull();
  });
  it('describes mRS explicit zero and Hunt–Hess manual grades without assigning an examination', () => {
    expect(calculators.describeReviewedMRS({grade:'0'})).toMatchObject({score:0});for(const score of ['',true,'0x0',6.5,7]) expect(calculators.describeReviewedMRS({grade:score})).toBeNull();
    expect(calculators.describeReviewedHuntHess({sahConfirmed:true,grade:3})).toMatchObject({grade:3});expect(calculators.describeReviewedHuntHess({grade:3})).toBeNull();
  });
  it.each([[15,false,1],[14,false,2],[14,true,3],[12,true,4],[6,false,5]])('derives WFNS from the GCS total', (gcsTotal,motorDeficit,grade) => expect(wfns({sahConfirmed:true,gcsTotal,motorDeficit})).toMatchObject({grade}));
  it('does not manufacture WFNS for an unusable GCS or the original-table gap', () => {
    for(const gcsTotal of [null,'','NT',2,16,14.5]) expect(wfns({sahConfirmed:true,gcsTotal,motorDeficit:false})).toBeNull();
    expect(wfns({sahConfirmed:true,gcsTotal:15,motorDeficit:true})).toBeNull();
  });
  it('requires every imaging region and handles weighted pc-ASPECTS subtraction', () => {
    const anterior=regionInput(calculators.ASPECTS_REGIONS), posterior=regionInput(calculators.PC_ASPECTS_REGIONS);
    expect(calculators.calculateReviewedRegionalASPECTS(anterior)).toEqual({score:10,max:10});anterior.regions.C=true;expect(calculators.calculateReviewedRegionalASPECTS(anterior).score).toBe(9);delete anterior.regions.M6;expect(calculators.calculateReviewedRegionalASPECTS(anterior)).toBeNull();
    expect(calculators.calculateReviewedRegionalPCASPECTS(posterior).score).toBe(10);posterior.regions.pons=true;posterior.regions.midbrain=true;posterior.regions.thalamusLeft=true;expect(calculators.calculateReviewedRegionalPCASPECTS(posterior).score).toBe(5);
    for(const region of calculators.PC_ASPECTS_REGIONS) posterior.regions[region.key]=true;expect(calculators.calculateReviewedRegionalPCASPECTS(posterior)).toEqual({score:0,max:10});posterior.regions.pons=undefined;expect(calculators.calculateReviewedRegionalPCASPECTS(posterior)).toBeNull();
  });
  it('preserves complete-zero PHQ-2 and rejects partial/invalid frequencies', () => {
    expect(phq2({phq2_q1:'0',phq2_q2:0})).toEqual({score:0,max:6});expect(phq2({phq2_q1:3,phq2_q2:3})).toEqual({score:6,max:6});
    for(const change of [{phq2_q1:''},{phq2_q2:undefined},{phq2_q2:4},{phq2_q2:1.5}]) expect(phq2({phq2_q1:0,phq2_q2:0,...change})).toBeNull();
  });
  it('uses strict shared STOP-BANG thresholds without re-entering age/sex/BMI', () => {
    expect(stopBang(STOP)).toEqual({score:0,max:8,bmi:35,bang:{bmi:false,age:false,neck:false,male:false}});
    expect(stopBang({...STOP,age:51,sex:'M',weight:140.01,neckCm:40.01,sb_snoring:true,sb_tired:true,sb_observed:true,sb_pressure:true})).toMatchObject({score:8,max:8});
    for(const change of [{heightCm:''},{weight:''},{neckCm:''},{sb_tired:undefined},{sex:''}]) expect(stopBang({...STOP,...change})).toBeNull();
  });
});

describe('worksheet definitions and live results', () => {
  it('has unique callable definitions and matching source IDs; never generates management or prognosis', () => {
    expect(new Set(calculatorDefinitions.map(item=>item.id)).size).toBe(calculatorDefinitions.length);
    const published=new Set([...sources.data.sources,...sources.data.clinicalClaims].map(source=>source.id));
    for(const item of calculatorDefinitions) { expect(typeof calculators[item.fn]).toBe('function');for(const id of item.sourceIds) expect(published.has(id),`${item.id}: ${id}`).toBe(true); }
    for(const output of [abcd(ABCD),chads(CHADS),hasBled(HAS),rope(ROPE),phases(PHASES)]) expect(Object.keys(output).sort()).toEqual(['max','score']);
  });
  it('scores live from explicit answers and the shared age', () => {
    const empty=caseState();expect(supplementaryResult(empty,'abcd2')).toBeNull();expect(empty.supplementary).toEqual({});
    const live=answered(empty,'abcd2',ABCD);
    expect(supplementaryResult(live,'abcd2')).toEqual({score:0,max:7});
    expect(supplementaryResult(edit(live,'abcd2','diabetes',undefined),'abcd2')).toBeNull();
    expect(supplementaryResult({...live,note:{...live.note,age:'60'}},'abcd2')).toEqual({score:1,max:7});
    expect(supplementaryResult({...live,note:{...live.note,age:''}},'abcd2')).toBeNull();
  });
  it('PASCAL uses only the live RoPE worksheet total, never a manually entered RoPE', () => {
    const state={...caseState(),note:{...caseState().note,age:'29'}};
    const morph=answered(state,'pascal',{largeShunt:true,atrialSeptalAneurysm:false,ropeScore:10});expect(supplementaryResult(morph,'pascal')).toBeNull();
    const ropeComplete=answered(morph,'rope',ROPE);expect(supplementaryResult(ropeComplete,'pascal')).toEqual({category:'Probable',ropeScore:10});
    expect(supplementaryResult(edit(ropeComplete,'rope','corticalInfarct',false),'pascal')).toEqual({category:'Probable',ropeScore:9});
    expect(supplementaryResult(edit(ropeComplete,'rope','smoker',undefined),'pascal')).toBeNull();
  });
});

describe('mounted calculator controls', { timeout: 30000 }, () => {
  let browser,page,script;
  const radio=(scope,label,text)=>scope.getByRole('radiogroup',{name:label,exact:true}).getByRole('radio',{name:text,exact:true});
  const answer=(scope,label,yes)=>radio(scope,label,yes?'Yes':'No').check();
  beforeAll(async () => {
    const bundled=await build({bundle:true,write:false,format:'iife',platform:'browser',stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),loader:'jsx',contents:`
      import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
      import SupplementaryCalculators from './src/components/SupplementaryCalculators.jsx';
      import {calculatorDefinitions} from './src/supplementary-calculator-definitions.js';
      const root=createRoot(document.getElementById('root'));window.calls=0;
      const draw=()=>root.render(<SupplementaryCalculators definitions={calculatorDefinitions} state={window.model} tool={window.tool} update={update=>{window.calls++;window.model=update(window.model);draw();}}/>);
      window.renderTools=(state,tool)=>{window.model=state;window.tool=tool;flushSync(draw)};
      window.editShared=(key,value)=>{window.model={...window.model,note:{...window.model.note,[key]:value}};flushSync(draw)};
    `}});script=bundled.outputFiles[0].text;browser=await chromium.launch({headless:true});
  },30000);
  beforeEach(async()=>{page=await browser.newPage();await page.setViewportSize({width:1000,height:800});await page.setContent('<div id="root"></div>');await page.addScriptTag({content:script});});
  afterEach(async()=>{await page?.close();});afterAll(async()=>{await browser?.close();});
  it('mounts all definitions with no invented score or initialization callbacks',async()=>{
    await page.evaluate(state=>window.renderTools(state),caseState());
    for(const item of calculatorDefinitions) expect(await page.locator(`#calc-${item.id}`).count()).toBe(1);
    expect(await page.evaluate(()=>window.calls)).toBe(0);
    // Nothing is answered for the clinician; the one checked control in the page is the weight unit.
    expect(await page.locator(':checked:not(option)').evaluateAll(nodes=>[...new Set(nodes.map(node=>node.closest('fieldset')?.querySelector('legend')?.textContent))])).toEqual(['Weight unit']);
    expect(await page.locator('#calc-chadsvasc .calc-result').textContent()).toBe('CHA₂DS₂-VASc: Pending — 6 items unanswered');
    expect(await page.locator('#calc-aspects-regions .calc-result').textContent()).toContain('11 items unanswered');
    expect(await page.locator('#calc-mrs-descriptors .calc-result').textContent()).toBe('Modified Rankin scale descriptors: Pending — 1 item unanswered');
    expect(await page.locator('#calc-chadsvasc .calc-summary-score').count()).toBe(0);
  });
  it('lists every worksheet beside one open pane on a wide screen', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(state => window.renderTools(state), caseState());
    expect(await page.locator('.calc-index button').count()).toBe(calculatorDefinitions.length);
    expect(await page.locator('.calc-split .tool-target').count()).toBe(1);
    await page.locator('.calc-index button', { hasText: 'CHA₂DS₂-VASc' }).click();
    expect(await page.locator('#calc-chadsvasc').count()).toBe(1);
    expect(await page.locator('.calc-split .tool-target').count()).toBe(1);
    await page.evaluate(state => window.renderTools(state, 'bad]route'), caseState());
    expect(await page.getByRole('status').textContent()).toBe('Calculator unavailable.');
    expect(await page.locator('.calc-split').count()).toBe(0);
  });
  it('opens/focuses a lazy-mounted target, preserves input focus, and withdraws the result when the shared age is cleared',async()=>{
    await page.evaluate(state=>window.renderTools(state,'abcd2'),caseState());
    const sheet=page.locator('#calc-abcd2'),result=sheet.locator('.calc-result');
    expect(await sheet.evaluate(node=>node.open)).toBe(true);
    expect(await page.evaluate(()=>document.activeElement.getAttribute('aria-label'))).toBe('Age (years)');
    const applicable=radio(sheet,'Clinical TIA diagnosis confirmed','Yes');
    await applicable.check();expect(await applicable.evaluate(node=>node===document.activeElement)).toBe(true);
    const initialSystolic=sheet.getByLabel('First BP after TIA: systolic (mmHg)'),initialDiastolic=sheet.getByLabel('First BP after TIA: diastolic (mmHg)');
    expect(await initialSystolic.inputValue()).toBe('');expect(await initialDiastolic.inputValue()).toBe('');
    await initialSystolic.fill('139');await initialDiastolic.fill('89');
    await sheet.getByLabel('TIA clinical features').selectOption('other');await sheet.getByLabel('TIA symptom duration').selectOption('under10');
    expect(await result.textContent()).toBe('ABCD²: Pending — 1 item unanswered');
    await answer(sheet,'History of diabetes (+1)',false);
    expect(await result.textContent()).toContain('ABCD²: 0/7');expect(await sheet.locator('.calc-summary-score').textContent()).toBe(': 0/7'); // the leading separator is sr-only, for the collapsed summary's name
    await page.evaluate(()=>window.editShared('age',''));expect(await result.textContent()).toBe('ABCD²: Pending — 1 item unanswered');
    await page.evaluate(()=>window.editShared('age','59'));expect(await result.textContent()).toContain('ABCD²: 0/7');
  });
  it('handles an unknown malformed route safely',async()=>{
    await page.evaluate(state=>window.renderTools(state,'bad]route'),caseState());expect(await page.getByRole('status').textContent()).toBe('Calculator unavailable.');
  });
  it('renders mTICI grade zero and withdraws the result when the grade is cleared',async()=>{
    await page.evaluate(state=>window.renderTools(state,'mtici'),caseState());
    const sheet=page.locator('#calc-mtici'),result=sheet.locator('.calc-result'),grade=sheet.getByLabel('Recorded mTICI grade'),copy=sheet.getByRole('button',{name:'Copy result'});
    await grade.selectOption('0');
    expect(await result.textContent()).toContain('mTICI reperfusion grade: 0 — No forward flow');expect(await copy.isEnabled()).toBe(true);
    await grade.selectOption('2c');
    expect(await result.textContent()).toContain('mTICI reperfusion grade: 2c — Almost complete reperfusion');
    await grade.selectOption('');
    expect(await result.textContent()).toBe('mTICI reperfusion grade: Pending — 1 item unanswered');expect(await copy.isDisabled()).toBe(true);
  });
  it('renders modified Fisher zero and NASCET percent without treating zero as missing',async()=>{
    const result=id=>page.locator(`#calc-${id} .calc-result`).textContent();
    await page.evaluate(state=>window.renderTools(state,'modified-fisher'),caseState());
    await answer(page,'Aneurysmal SAH confirmed',true);
    await page.getByLabel('Admission CT subarachnoid blood').selectOption('absent');
    await answer(page,'Admission CT intraventricular blood present',false);
    expect(await result('modified-fisher')).toContain('Modified Fisher grade: 0 — No subarachnoid blood visible');
    await page.evaluate(state=>window.renderTools(state,'nascet'),caseState());
    await page.getByLabel('Measured ICA side').selectOption('left');
    await page.getByLabel('Minimum residual lumen diameter (mm)').fill('1.5');
    await page.getByLabel('Normal distal ICA diameter (mm)').fill('5');
    await answer(page,'Patent extracranial ICA and suitable distal reference confirmed',true);
    await answer(page,'Near-occlusion suspected or present',false);
    expect(await result('nascet')).toBe('NASCET carotid stenosis: 70% — Left ICA');
    await answer(page,'Near-occlusion suspected or present',true);
    expect(await result('nascet')).toBe('NASCET carotid stenosis: Pending — Not scored: Near-occlusion suspected or present — Yes.');
  });
  it('hand-checks live CHA₂DS₂-VASc and HAS-BLED totals in the mounted worksheets',async()=>{
    const state=caseState();Object.assign(state.note,{age:'70',sex:'F'});
    await page.evaluate(state=>window.renderTools(state,'chadsvasc'),state);
    const chads=page.locator('#calc-chadsvasc');
    for(const [label,value] of [['Nonvalvular atrial fibrillation confirmed',true],['Heart failure / LV dysfunction (+1)',false],['History of hypertension (+1)',true],['History of diabetes (+1)',false],['History of stroke / TIA / systemic thromboembolism (+2)',true]]) await answer(chads,label,value);
    expect(await chads.locator('.calc-result').textContent()).toBe('CHA₂DS₂-VASc: Pending — 1 item unanswered');
    await answer(chads,'Vascular disease: prior MI, peripheral arterial disease or aortic plaque (+1)',false);
    expect(await chads.locator('.calc-result').textContent()).toBe('CHA₂DS₂-VASc: 5/9');
    await page.evaluate(state=>window.renderTools(state,'has-bled'),state);
    const bled=page.locator('#calc-has-bled');
    for(const no of await bled.getByRole('radio',{name:'No',exact:true}).all()) await no.check();
    expect(await bled.locator('.calc-result').textContent()).toBe('HAS-BLED: Pending — Not scored: Atrial fibrillation confirmed — No.');
    for(const label of ['Atrial fibrillation confirmed','History of stroke (+1)','Labile INR / time in therapeutic range below 60% (+1)','Concomitant antiplatelet or NSAID use (+1)']) await answer(bled,label,true);
    expect(await bled.locator('.calc-result').textContent()).toBe('HAS-BLED: 4/9');
  });
});
