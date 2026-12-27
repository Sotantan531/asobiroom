import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measure,monthly,schedule,total,contestMonth,quantize,ranking,poseAt,jst,proofValid,targetDate} from './solstice.js';
const rules=readFileSync(process.argv[2],'utf8');
const orig=await import('data:text/javascript;base64,'+Buffer.from(rules).toString('base64'));
let tested=0;
for(let n=-11800;n<=1230;n+=1){
  const tap=n*.1;
  const a=measure(tap),b=orig.evaluate(tap);
  assert.equal(b.ok,a.ok);
  assert.equal(b.ms,a.ms);
  const {h}=poseAt(0,tap);
  assert(Math.abs(h-b.height)<1e-12);
  tested++;
}
for(let n=1;n<=12000;n++){
  const target=schedule(n);
  assert(target.month>=0&&target.month<12&&target.cut<=4900&&target.length>=8500);
  const taps=[-n/10,-300,quantize(-290.7896)];
  const now=Date.UTC(2030+(n%4),n%12,1),month=contestMonth(now);
  assert.equal(proofValid({taps,month},total(taps),now),taps[0]>=-monthly(month)[0].length);
  assert(!proofValid({taps,month},total(taps)+1,now));
  assert(!proofValid({taps,month:month-1},total(taps),now));
}
assert.deepEqual(ranking([-306,-294,null,-100]).map(r=>r.rank),[1,1,3,4]);
assert.equal(total([-300,-300,-300]),3000);
assert.equal(total([0,null,-600]),0);
assert.equal(targetDate(Date.parse('2027-12-31T23:59:59.999+09:00'),'year'),Date.parse('2028-01-01T00:00:00+09:00'));
assert.equal(jst(targetDate(Date.parse('2027-12-31T23:59:59.999+09:00'),'day')),'2028-01-01T00:00:00');
assert.equal(jst(targetDate(Date.parse('2028-02-29T08:00:00+09:00'),'hour')),'2028-02-29T09:00:00');
console.log('PASS original arcs',tested,'leagues 12000, proof, JST dates, tie and strict endpoints');
