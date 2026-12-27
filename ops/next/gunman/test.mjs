import assert from 'node:assert/strict';
import {ticket,route,hit,monthSeed,monthStation,verifyExpress,position,isSave,defaults,storeRun} from './line.js';
import {verify,tally,streamFor,winner} from './duel.js';
import {readBest} from './classic.js';

let hands=0,frames=0,birds=0,wait=0,rotations=0;
for(let n=1;n<=2200;n++)for(let station=0;station<6;station++){
  const run=[];
  for(let i=0;i<5;i++){
    const p=route(n,station,i);
    assert.deepEqual(p,route(n,station,i));
    for(const x of p.feints){
      assert(x.at+x.duration<p.delay);
      if(x.bird)birds++;else wait++;
    }
    for(const t of [0,120,975,1560,2410,3199]){
      const s=position(p,t);
      assert.equal(s.marks[s.lane],p.mark);
      assert.equal(s.marks.filter(x=>x===p.mark).length,1);
      frames++;
    }
    if(p.swap){
      assert(!hit(p,{ms:p.swap+69,lane:p.base}).miss);
      assert(hit(p,{ms:p.swap+70,lane:p.base}).miss);
      rotations++;
    }
    const ms=400+i*211;
    run.push({ms,lane:position(p,ms).lane});hands++;
  }
  const t=ticket(n,station,run);
  assert.equal(t.n,5);assert.equal(t.stars,3);
}
console.log({hands,frames,rotations,birds,wait});
for(let y=2025;y<2038;y++)for(let m=1;m<=12;m++){
  const month=y+'-'+String(m).padStart(2,'0'),seed=monthSeed(month),i=monthStation(month);
  const shots=Array.from({length:5},(_,j)=>[288,position(route(seed,i,j),288).lane]);
  assert(verifyExpress(month,shots,4060));
  assert(!verifyExpress(month,shots,4061));
  assert(!verifyExpress(month,shots.slice(1),3200));
  assert(!verifyExpress(month,[['288',0],...shots.slice(1)],4060));
}
const a=defaults();
const run={id:crypto.randomUUID(),mode:'route',seed:37,station:1,at:1200000,month:'2026-12',shots:[]};
for(let i=0;i<5;i++){
  const p=route(run.seed,1,i);
  run.shots.push({ms:232,lane:p.base});
  assert(storeRun(a,structuredClone(run)));
  assert(!storeRun(a,structuredClone(run)));
  assert(isSave(a));
}
assert.equal(a.stars[1],3);assert.deepEqual(a.partial,[]);
assert.equal(a.history.length,1);
assert(!isSave({...a,history:[{...run,shots:[{ms:-100000,lane:2}]}]}));
assert(!isSave({...a,stars:Array(7).fill(1)}));
assert.equal(winner(123,123),-1);assert.equal(winner(-2,-1),-1);
for(let i=0;i<9;i++){
  const log=[];
  for(let j=0;j<=i;j++){
    for(const ms of [0,116])for(const index of [0,1]){
      const msg={type:'move',move:{round:j,ms}};
      const state={log,seed:4532,cued:200};
      assert(verify(state,index,msg,ms?7000:200));
      log.push({index,move:msg.move});
      assert(!verify(state,index,msg,7000));
      assert.equal(streamFor(log,1-index).length,ms&&index===0?log.length-1:log.length);
    }
  }
  assert.equal(tally(log).done,i===8);
}
const memory=new Map();
globalThis.localStorage={getItem(k){return memory.get(k)??null;},setItem(k,v){memory.set(k,v);}};
assert(readBest('reaction',140).better);
assert.equal(readBest('reaction',160).best,140);
assert(readBest('survival',1).better);
assert(readBest('survival',8).better);
for(const raw of ['{','[]','null','{"version":3}','"221"','0','-1']){
  memory.set('gunman-best-reaction',raw);
  assert(readBest('reaction',117).problem);
  assert.equal(memory.get('gunman-best-reaction'),raw);
}
console.log('156 monthly boards, route updates, old numeric keys, malformed saves, tie cutoff, redaction PASS');
