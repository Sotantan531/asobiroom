import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {apply} from './apply.mjs';
import {catalog,lesson,vessels} from './creatures.js';
import {localHistory} from './classic.js';
import * as repo from './records.js';

const files=JSON.parse(readFileSync(process.argv[2]));
apply(files);
const page=files['zero-dive/index.html'];
assert(!page.includes('api/zero-ranking'));
assert(!files['zero-dive/cockpit.css'].includes('googleapis'));
const context=vm.createContext({window:{}});
const section=(from,to)=>page.slice(page.indexOf(from),page.indexOf(to,page.indexOf(from)));
vm.runInContext(files['zero-dive/trivia-expansion.js'],context);
const {questions,topics}=vm.runInContext([
  section('const questionPool = [','const TOTAL_ROUNDS'),
  section('const triviaPool = [','function buildQuestionSet('),
  '({questions:questionPool.filter(q=>!q.archived),topics})'
].join('\n'),context);
assert.equal(questions.length,561);
if(process.argv.includes('--list')){
  console.log(JSON.stringify(Object.fromEntries(questions.map(q=>[q.id,{q:q.q,z:q.zeros}]))));
  process.exit(0);
}
const map=new Map(questions.map(q=>[q.id,q]));
const store=new Map();
let ro=false;
globalThis.localStorage={
  getItem:k=>store.get(k)??null,
  setItem:(k,v)=>{if(ro)throw Error('No space');store.set(k,v);}
};
for(let seed=1;seed<=500;seed++){
  const left=repo.draw(questions,topics,seed);
  const right=repo.draw(questions,topics,seed);
  assert.deepEqual(left,right);
  assert.equal(new Set(left.map(q=>topics.get(q.id)??q.id)).size,10);
}
const day='2026-12-27';
const voyage=(mode,s)=>repo.expedition(mode,questions,topics,day,s);
const sample=voyage('daily');
assert.deepEqual(sample.ids,voyage('challenge',sample.seed).ids);
assert.notEqual(repo.voyageSeed(day),repo.voyageSeed('2026-12-28'));
assert(await repo.checkpoint(sample));
assert.equal(await repo.checkpoint(voyage('survey')),false);
const old=structuredClone(sample);
for(const [i,id] of sample.ids.entries()){
  assert.deepEqual(repo.resumable(repo.log.read(),map),sample);
  sample.attempts.push(map.get(id).zeros);
  assert.equal(repo.depth(sample,map),i+1);
  assert.equal(await repo.commitAnswer(sample,map),true);
  if(!i){
    old.attempts.push(5);
    assert.equal(await repo.commitAnswer(old,map),false);
  }
}
assert.equal(repo.log.read().dives,1);
assert.equal(repo.log.read().pause,null);
assert.equal(await repo.commitAnswer(sample,map),false);
assert.equal(repo.log.read().dives,1);
const units=voyage('units');
for(const [i,[qid,n]] of lesson.entries()){
  assert.equal(units.ids[i],qid);
  units.attempts.push(i===1?4:map.get(qid).zeros);
  assert(await repo.commitAnswer(units,map));
  assert.equal(repo.log.read().dives,1);
}
assert.deepEqual([...repo.missed(questions,{}).map(q=>q.id)],[22]);
assert.equal(map.get(22).zeros,5);
assert.equal(map.get(574).zeros,8);
assert(await repo.answer(22,true));
assert.equal(repo.missed(questions,{}).length,0);
assert.equal(repo.missed(questions,{perQuestion:{197:{tries:1,right:0}}}).length,0);
for(const row of catalog){
  assert.equal(await repo.select(2),row.index>=vessels[2].goal);
  assert.equal(await repo.select(1),row.index>=vessels[1].goal);
  for(const grade of [1,3,2])assert(await repo.photograph(row.id,grade));
  const rec=repo.log.read().shots[row.id];
  assert.equal(rec.frames,3);assert.equal(rec.best,3);
}
assert.equal(repo.amount(repo.log.read()),22);
assert.equal(await repo.photograph('__proto__',3),false);
const legacy=JSON.stringify({plays:6,answered:53,correct:42,best:8,perQuestion:{116:{tries:4,right:1,extra:'abc'}},misc:1234});
store.set('stats',legacy);
const get=()=>localHistory('stats','used');
const a=get(),b=get(),x=a.read(),y=b.read();
x.answered++;x.correct++;x.perQuestion['116'].tries++;x.perQuestion['116'].right++;
assert(a.write(x));
y.answered++;y.perQuestion[116].tries++;assert(b.write(y));
assert.equal(y.answered,55);
assert.deepEqual(y.perQuestion[116],{tries:6,right:2,extra:'abc'});
assert.equal(y.misc,1234);
for(const broken of ['{','[]','null','{"v":4}','{"best":11}','{"perQuestion":{"12":{"tries":1,"right":2}}}']){
  store.set('stats',broken);store.set('used',broken);
  const v=get();assert.equal(v.write(v.read()),false);
  v.used();v.store([4,5]);
  assert.equal(store.get('used'),broken==='[]'?'[4,5]':broken);assert.equal(store.get('stats'),broken);
}
store.set('stats',legacy);ro=true;
const c=get();assert.equal(c.write(c.read()),false);
assert.equal(store.get('stats'),legacy);
assert.equal(await repo.answer(22,false),false);
assert(repo.log.problem);
console.log('PASS 561 active, 500 paired voyages, guide, all 22 photos, 3 vessels, checkpoint, 2 tabs, malformed, offline quota');
