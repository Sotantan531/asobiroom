import assert from 'node:assert/strict';
import {port,career,duet,cup,sun,custom,practice,date,tour} from './port.js';
import {coach} from './coach.js';
import {ready,drive,replay,command,proof,verified,monthly} from './physics.js';
import {record,read,save,key,marks,comparison} from './logbook.js';
function journey(spec){
  const s=ready(spec);
  while(!s.done){
    const cmd=coach(s);
    for(let i=0;i<3&&!s.done;i++)drive(s,cmd);
  }
  return s;
}
function compare(spec){
  const s=journey(spec);
  assert.equal(s.done,true);
  assert.equal(s.finish,true);
  const ghost=replay(spec,s.controls);
  assert.equal(ghost.score,s.score);
  assert.equal(JSON.stringify(ghost.rows),JSON.stringify(s.rows));
  assert.equal(ghost.tick,s.tick);
  assert.equal(ghost.x,s.x);
  assert.equal(ghost.z,s.z);
  assert.equal(ghost.stars,s.stars);
  assert.equal(replay(spec,s.controls+'A'),null);
  assert.equal(replay(spec,'&'),null);
  return s;
}
const state=new Map();
globalThis.localStorage={getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v)};
if(!globalThis.navigator)Object.defineProperty(globalThis,'navigator',{value:{}});
let min=1e9,max=0;
for(let i=1;i<=tour.length;i++){
  const spec=port(career,i);
  const s=compare(spec);
  assert.equal(s.stars,3);
  assert.equal(s.penalty,0);
  const id=i.toString(16).padStart(20,'0');
  const write=await record(s,id);
  assert.equal(write.data.medals[i-1],3);
  assert.equal(write.improved,true);
  assert.equal((await record(s,id)).repeat,true);
  assert.equal(comparison(read(),spec).score,s.score);
  min=Math.min(min,s.score);
  max=Math.max(max,s.score);
}
assert.equal(marks(read()),72);
assert.equal(read().recent.length,8);
assert.equal((await save(d=>{d.color=6;})).color,6);
console.log('Harbour tour',tour.length,'courses, 72 stars, sampled control every 100ms, elapsed ms',min,max,'book size',state.get(key).length);
const now=Date.parse('2026-12-31T15:00:00.000Z');
assert.equal(date(cup,now-1),202612);
assert.equal(date(cup,now),202701);
assert.equal(date(sun,now),20270101);
const sprint=compare(port(cup,202701));
assert(monthly(proof(sprint),sprint.score,now));
assert(!monthly(proof(sprint),sprint.score,now-1));
assert(!monthly(proof(sprint),sprint.score+1,now));
let largest=0;
for(let i=1;i<=300;i++){
  const s=compare(port(i%2?duet:cup,i));
  assert(verified(s.spec.mode,i,proof(s),s.score));
  assert(!verified(s.spec.mode,i,{...proof(s),t:s.controls.slice(1)},s.score));
  assert(!verified(s.spec.mode,i,{...proof(s),v:2},s.score));
  assert(!verified(s.spec.mode,i,{...proof(s),invalid:true},s.score));
  largest=Math.max(largest,s.controls.length);
}
assert(largest<=540);
const lost=ready(port(duet,47));
while(!lost.done)drive(lost,command(1));
assert(!lost.finish);
assert(!verified(duet,47,proof(lost),99999));
assert(verified(duet,47,proof(lost),99999,true));
assert.equal(JSON.stringify({token:'q'.repeat(32),game:'gymkhana',mode:cup,action:'submit',proof:proof(lost),score:99999}).length<=800,true);
console.log('300 race/league replays match all splits. Timeouts, extra moves and invalid scores rejected, max',largest);
for(const edit of ['1000iii','1320igkmecaig','1112mimim']){
  const spec=port(custom,1,edit);
  compare(spec);
}
for(const invalid of ['1111qaa','1555iii','2000iii','1000','1000iaq','1000xxx'])assert.throws(()=>port(custom,1,invalid));
assert.equal(await record(journey(port(practice,3)),'f'.repeat(20)),null);
for(const value of ['{','null','false',JSON.stringify({...read(),v:2})]){
  state.set(key,value);
  assert.equal(read(),null);
  assert.equal(await save(d=>{d.color=0;}),null);
  assert.equal(state.get(key),value);
}
console.log('Editor, unscored lesson, unchanged damaged and future saves PASS');
