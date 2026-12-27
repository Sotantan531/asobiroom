// node ops/next/sector-common/test-zero.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as z from './zero/case.js';
import {editChapter} from './build.mjs';
import {reports,episodes} from './archive.js';
import {entries,encode,decode} from './passport.js';

const yes=()=>true,no=()=>false;
const missing=x=>id=>id!==x;
assert.equal(entries.length,40);
assert.deepEqual(new Set(entries),new Set([...episodes.map(([id])=>'clear.'+id),...reports.map(([key])=>key)]));
for(const [id,_,key,n] of z.pipes){
  assert(!z.allowed(missing('clear.'+id)));
  assert(!z.originals(missing(key)));
  const page=reports.find(([entry])=>entry===key);
  assert(page[3].includes('〇一二三四五六七八九'[n]),page[3]);
}
assert(z.allowed(yes)&&z.originals(yes));
for(const id of ['00.relay','00.ending','00.voice'])assert.deepEqual(decode(encode(x=>x===id)),[id]);

// Independently find every reachable position and compare the actual shortest
// distance to the circulation heuristic. No use of the hint in this search.
const all=[[4,4,4,4,4]],dist=new Map([['44444',0]]);
for(const values of all){
  const distance=dist.get(values.join(''));
  for(let i=0;i<5;i++)for(const amount of [1,-1]){
    const changed=values.slice();
    changed[i]+=amount;changed[(i+1)%5]-=amount;
    const code=changed.join('');
    if(changed.some(v=>v<0||v>8)||dist.has(code))continue;
    dist.set(code,distance+1);all.push(changed);
  }
}
for(let v=0;v<9**5;v++){
  const water=[...v.toString(9).padStart(5,'0')].map(Number);
  if(water.reduce((a,b)=>a+b,0)!==20)continue;
  const d=dist.get(water.join(''));
  assert.equal(z.cost(water),d);
  const hint=z.aid(water);
  if(!d){assert.equal(hint,undefined);continue;}
  const run={...z.begin(11),water:water.slice(),slot:hint.i};
  assert(z.rotate(run,hint.delta)&&z.valid(run));
  assert.equal(z.cost(run.water),d-1);
  if(d===1)assert.equal(run.phase,1);
  else{assert(z.undo(run));assert.deepEqual(run.water,water);}
}
console.log(dist.size,'valid pressure states checked against breadth-first distances, hints and undo PASS');

for(let seed=0;seed<5000;seed++){
  const deep=seed%2===1;
  const run=z.begin(seed,deep),d=z.cost(run.water);
  assert(d>=(deep?9:5)&&d<=(deep?11:7));
  assert.deepEqual(run,z.begin(seed,deep));
  assert(z.valid(run));
  while(run.phase===0){
    const hint=z.aid(run.water);z.select(run,hint.i);z.rotate(run,hint.delta);
    assert(z.valid(run));
  }
  assert.equal(run.turns,d);
  const selected=new Set();
  for(let i=0;i<3;i++){
    const trial=z.tapes(run.seed,i);
    assert.deepEqual(trial,z.tapes(run.seed,i));
    assert.equal(trial.filter(r=>r.diff).length,1);
    const count=a=>a.filter(Boolean).length;
    for(const channel of trial){
      assert.equal(count(channel.record),4);
      assert.equal(count(channel.sound),channel.diff?[5,3,4][i]:4);
      assert.equal(channel.record.filter((v,j)=>v!==channel.sound[j]).length,channel.diff?(i===2?2:1):0);
    }
    assert.equal(z.reply(run),'unheard');
    const correct=trial.findIndex(t=>t.diff);
    selected.add(correct);
    z.select(run,(correct+1)%5);z.heard(run);
    assert.equal(z.reply(run),'same');
    z.select(run,correct);z.heard(run);
    assert.equal(z.reply(run),i===2?'open':'next');
    assert(z.valid(run));
  }
  assert.equal(selected.size,3);
  assert(!z.depart(run,false,no));
  assert(!z.depart(run,true,yes));
  const regular=structuredClone(run);
  assert(z.depart(regular,false,missing('01.tape')));
  assert.equal(regular.phase,3);
  for(const [i,pipe] of z.pipes.entries()){
    z.select(run,i);
    for(let n=0;n<pipe[3];n++)assert(z.rotate(run,1));
  }
  assert(!z.depart(run,true,missing('03.reel')));
  assert(z.depart(run,true,yes));
  assert(!z.depart(run,true,yes));
  assert.equal(run.phase,4);assert(z.valid(run));
  assert(!z.select(run,0)&&!z.rotate(run,-1)&&!z.undo(run));
}
console.log('5000 routes with both endings, seeded puzzles, clue gates, footstep script and repeat presses PASS');

const key='asobiroom.sector.dev.v1.00.waterclock';
let raw=null,writes=0;
globalThis.localStorage={
  getItem(k){assert.equal(k,key);return raw;},
  setItem(k,v){assert.equal(k,key);raw=v;writes++;}
};
const used=z.begin(80);
const one=z.checkpoint();
assert.equal(one.run,null);
assert(one.save(used)&&one.save(used)&&writes===1);
const two=z.checkpoint();
assert.deepEqual(two.run,used);
assert(one.save(z.begin(82)));
const recent=raw;
assert(!two.save(used)&&!two.available);
assert.equal(raw,recent);
const broken=['{','null','[]',JSON.stringify({...used,v:3}),JSON.stringify({...used,water:[4,4,4,4,4]}),
  ...[{slot:-3},{seed:2**32},{deep:1},{phase:1},{round:2},{digits:[1]},{heard:9},{turns:1,steps:[9]}]
    .map(change=>JSON.stringify({...used,...change}))];
for(const value of broken){
  raw=value;
  const store=z.checkpoint();
  assert.equal(store.run,null);assert(!store.available&&!store.save(used));assert.equal(raw,value);
}
raw=null;assert(z.checkpoint().save(used));
localStorage.setItem=()=>{throw Error('quota');};
const store=z.checkpoint();assert(!store.save(z.begin(90))&&!store.available);
localStorage.getItem=()=>{throw Error('privacy');};
assert(!z.checkpoint().save(used));
console.log('Checkpoints, malformed records, duplicate writes, stale tabs, denied and full storage PASS');

const files={};
const kit=editChapter(files,'sector-01',import.meta.url);
kit.common('spatial.js');
assert.equal(Object.keys(files).length,0);
kit.finish();
assert.equal(files['next/sector-common/zero/mesh.js'],readFileSync(new URL('../../../asobi-mesh.js',import.meta.url),'utf8'));
for(const path of Object.keys(files)){
  const fixture={[path]:'prior work'};
  assert.throws(()=>editChapter(fixture,'sector-01',import.meta.url).common('spatial.js'),/collision/);
  assert.deepEqual(fixture,{[path]:'prior work'});
}
console.log('DEV-only atomic overlay, first-party geometry and collision checks PASS');
