import { describe, expect, it } from 'vitest';
import { newCalculatorState } from '../src/calculator-state.js';
import { calculateReviewedModifiedFisher as fisher, describeReviewedMTICI as mtici, calculateReviewedNASCET as nascet, supplementaryResult, updateSupplementaryField as edit } from '../src/supplementary-calculators.js';
import { calculatorDefinitions } from '../src/supplementary-calculator-definitions.js';
import { reviewedCalculatorText, matchesCalculatorSearch } from '../src/calculator-utilities.js';

const FISHER = { aneurysmalSah:true, bloodThickness:'absent', ivh:false };
const NASCET = { side:'left', minimumDiameterMm:'1.5', distalDiameterMm:'5', patentExtracranialICA:true, nearOcclusion:false };
const answer = (id,fields) => Object.entries(fields).reduce((value,[key,entry]) => edit(value,id,key,entry), newCalculatorState());
const definition = id => calculatorDefinitions.find(item => item.id === id);

describe('restored source-bound grades and diameter arithmetic', () => {
  it.each([null,undefined,[],false,'',{}])('withholds all new outputs for incomplete or malformed input %j', input => {
    for (const fn of [fisher,mtici,nascet]) expect(fn(input)).toBeNull();
  });
  it.each([['absent',false,'0'],['thin',false,'1'],['absent',true,'2'],['thin',true,'2'],['thick',false,'3'],['thick',true,'4']])('matches modified Fisher Table 1 for %s / IVH %s', (bloodThickness,ivh,grade) => {
    expect(fisher({ ...FISHER,bloodThickness,ivh })).toMatchObject({grade});
  });
  it.each([{aneurysmalSah:false},{bloodThickness:''},{bloodThickness:'1mm'},{ivh:undefined},{ivh:'false'}])('does not assign a modified Fisher grade for %j', change => {
    expect(fisher({ ...FISHER,...change })).toBeNull();
  });
  it.each(['0','1','2a','2b','2c','3'])('describes a recorded mTICI %s', grade => {
    expect(mtici({grade})).toMatchObject({grade,description:expect.any(String)});
  });
  it('keeps the 2c definition distinct from partial and complete reperfusion', () => {
    expect(mtici({grade:'2a'}).description).toContain('less than half');
    expect(mtici({grade:'2b'}).description).toContain('half or more');
    expect(mtici({grade:'2c'}).description).toContain('delayed flow or small emboli');
  });
  it.each(['',undefined,null,0,'2','2b50','2B','3x','constructor'])('rejects a missing or non-mTICI grade %j', grade => {
    expect(mtici({grade})).toBeNull();
  });
  it.each([[5,5,0],[2.5,5,50],[1.5,5,70],[0.9,3,70],[1,3,66.7],[0.001,5,'>99.9']])('calculates NASCET from %s / %s mm as %s%%', (minimumDiameterMm,distalDiameterMm,score) => {
    expect(nascet({ ...NASCET,minimumDiameterMm,distalDiameterMm })).toEqual({score,max:100,unit:'%'});
  });
  it.each(['',' ',null,undefined,NaN,Infinity,'Infinity',true,'1.5mm','0x1',0,-1])('rejects invalid or zero residual/reference diameter %j', value => {
    expect(nascet({ ...NASCET,minimumDiameterMm:value })).toBeNull();
    expect(nascet({ ...NASCET,distalDiameterMm:value })).toBeNull();
  });
  it.each([{side:''},{side:'bilateral'},{patentExtracranialICA:false},{patentExtracranialICA:undefined},{nearOcclusion:true},{nearOcclusion:undefined},{nearOcclusion:'false'},{minimumDiameterMm:6}])('does not calculate outside NASCET measurement conditions %j', change => {
    expect(nascet({ ...NASCET,...change })).toBeNull();
  });
});

describe('worksheet results and focused copies', () => {
  it('needs aneurysmal SAH confirmed for a modified Fisher grade', () => {
    const value = answer('modified-fisher',{...FISHER,bloodThickness:'thin',ivh:true});
    expect(supplementaryResult(value,'modified-fisher')).toMatchObject({grade:'2'});
    for (const answered of [false,undefined]) expect(supplementaryResult(edit(value,'modified-fisher','aneurysmalSah',answered),'modified-fisher')).toBeNull();
  });
  it('takes its own mTICI grade, zero included, and copies its meaning', () => {
    const text = grade => reviewedCalculatorText(answer('mtici',{grade}),definition('mtici'));
    expect(definition('mtici').fields.map(field => field.key)).toEqual(['grade']);
    expect(text('0')).toContain('mTICI reperfusion grade: 0 — No forward flow past the occlusion.');
    expect(text('2c')).toContain('mTICI reperfusion grade: 2c — Almost complete reperfusion');
    expect(text('')).toBe('');
  });
  it('copies percentage, side and source only', () => {
    const value = answer('nascet',NASCET), text = reviewedCalculatorText({ ...value,note:{...value.note,age:'71'} },definition('nascet'));
    expect(text).toContain('NASCET carotid stenosis: 70% (left ICA).');
    expect(text).toContain('https://pubmed.ncbi.nlm.nih.gov/16418349/');
    expect(text).not.toContain('70/100'); expect(text.split('\n')[0]).not.toContain('71');
    expect(reviewedCalculatorText(edit(value,'nascet','side','right'),definition('nascet'))).toContain('NASCET carotid stenosis: 70% (right ICA).');
    expect(reviewedCalculatorText(edit(value,'nascet','side',''),definition('nascet'))).toBe('');
  });
  it('exposes searchable routes and actual scoped source checks', () => {
    for (const [id,query] of [['modified-fisher','IVH'],['mtici','TICI'],['nascet','carotid']]) {
      expect(matchesCalculatorSearch(definition(id),query)).toBe(true);
      expect(definition(id)).toMatchObject({route:`#/tools/${id}`,reviewedAt:'2026-10-01',reviewScope:expect.any(String)});
      expect(supplementaryResult(newCalculatorState(),id)).toBeNull();
    }
  });
});
