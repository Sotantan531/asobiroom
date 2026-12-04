import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../zero-dive/index.html',import.meta.url),'utf8');
const start=html.indexOf('function buildQuestionSet(){'),end=html.indexOf('function answerString(',start);
assert.ok(start>=0&&end>start);
const q=(id,category)=>({id,category});
const questionPool=Array.from({length:36},(_,i)=>q(i+1,'c'+(i%6)));
const triviaGroups=[[q(1,'c0'),q(2,'c0')],[q(3,'c1'),q(4,'c1')]];
const triviaPool=triviaGroups.flat(),broadcastPool=[q(1,'c0'),q(5,'c2'),q(6,'c3')],practicePool=[q(2,'c0'),q(7,'c4')],generalPool=questionPool;
test('zero-dive selects exactly ten distinct defined question IDs with overlapping pools',()=>{
  let used=[];
  const context=vm.createContext({TOTAL_ROUNDS:10,triviaGroups,triviaPool,broadcastPool,practicePool,generalPool,questionPool,shuffle:a=>[...a],getUsedIds:()=>used,setUsedIds:a=>{used=a}});
  vm.runInContext(html.slice(start,end),context);
  for(let n=0;n<100;n++){const set=context.buildQuestionSet();assert.equal(set.length,10);assert.equal(new Set(set.map(q=>q.id)).size,10);assert.ok(set.every(q=>q&&Number.isInteger(q.id)));}
});
