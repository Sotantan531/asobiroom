// Browser event contract and session-only totals. No real identities.
import {strict as assert} from 'node:assert';
import {identity,manifest,nextPair,prepare,persist} from './records.mjs';
import {historyKey,historyRows,journal} from '../../../grand-prix/lobby-records.mjs';
import {catalogue} from '../../../grand-prix/lobby-games.mjs';
const room={members:Array.from({length:5},(_,i)=>({
  name:i<4?'P'+(i+1):'観戦1',id:crypto.randomUUID(),token:crypto.randomUUID(),
  online:true,watch:i===4,ready:false
}))};
const members=room.members;
const hub=identity(room);
assert.equal(catalogue.length,31);
assert.equal(new Set(catalogue.map(q=>q.game).filter(Boolean)).size,27);
assert.equal(new Set(catalogue.map(q=>q.path).filter(Boolean)).size,19);
assert.deepEqual(nextPair(room),[1,2]);
assert(!prepare(room,{rev:0,key:'chess',seats:[3,5]}));
assert(!prepare(room,{rev:0,key:'chess',seats:[1,1]}));
assert(prepare(room,{rev:0,key:'chess',seats:[3,2]}));
assert.deepEqual(nextPair(room),[3,2]);
hub.active={slots:[3,2],board:{},ended:Date.now()};
assert(prepare(room,{key:'shogi',rev:1}));
assert.deepEqual(nextPair(room),[1,4]);

globalThis.document=new EventTarget();
let membersChanged=0,awarded=0,exited=0;
const saves=new Map();
const legacy='{"v":1,"future":{"keep":true}}';
saves.set('asobiroom.gp.room.session.v1',legacy);
const memory={
  getItem:k=>saves.get(k)??null,
  setItem:(k,v)=>saves.set(k,v)
};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:memory});
const packet=()=>({code:'308520',members,host:members[0].id,you:members[0].id,hall:manifest(room)});
const checkKeys=(obj,keys)=>assert.deepEqual(Object.keys(obj).sort(),keys.split(' ').sort());
const signals=[];
document.addEventListener('asobi-lobby-members',e=>{
  if(e.detail===null)exited++;
  else membersChanged++;
  signals.push(e);
});
document.addEventListener('asobi-lobby-result',e=>{
  awarded++;
  signals.push(e);
});
const book=journal();
book.update(packet());book.update(packet());
assert.equal(membersChanged,1);
book.update(packet(),true);
assert.equal(membersChanged,2);
members[4].online=false;
book.update(packet());
assert.equal(membersChanged,3);
function match(kind='table',complete=true,custom,id=crypto.randomUUID()){
  const actors=custom??[[1,1,0],[2,2,0]];
  persist(hub,id,kind,[kind==='coop'?'choice-ten':kind==='series'?'darts':'shogi'],
    actors.map(([slot,rank,team])=>({slot,rank,score:rank===1?3:0,team})),complete);
  book.update(packet());
  return id;
}
match('table',true,[[2,1,0],[3,1,0]]);
assert.equal(awarded,0);
assert.deepEqual(book.past(),[]);
const first=match();
match('table',true,null,first);
assert.equal(awarded,1);
assert.equal(book.past().length,1);
match('coop',true);
match('table',false);
match('series',true,[[1,1,1],[2,2,2],[3,1,1],[4,2,2]]);
assert.deepEqual(hub.points.find(p=>p.slot===1),{slot:1,games:2,wins:2,points:200,coops:1});
assert.deepEqual(hub.points.find(p=>p.slot===2),{slot:2,games:3,wins:0,points:238,coops:1});
assert.deepEqual(hub.points.find(p=>p.slot===3),{slot:3,games:2,wins:1,points:188,coops:0});
for(let i=0;i<65;i++)match();
assert.equal(awarded,69);
assert.equal(hub.results.length,12);
assert.equal(book.past().length,60);
assert.equal(new Set(book.past().map(r=>r.id)).size,60);
assert(!book.past().some(v=>v.id===first));
book.exit();
assert.equal(exited,1);
const restored=journal();
restored.update(packet(),true);
assert.equal(restored.past().length,60);
for(const {type,detail} of signals){
  if(!detail)continue;
  if(type==='asobi-lobby-result'){
    checkKeys(detail,'v id party kind games self players complete');
    for(const p of detail.players)checkKeys(p,'slot rank score team');
  }else{
    checkKeys(detail,'v party code self host slots');
    for(const p of detail.slots)checkKeys(p,'slot watch online');
  }
  assert(!members.some(m=>JSON.stringify(detail).includes(m.id)||JSON.stringify(detail).includes(m.token)));
}
for(const item of restored.past())checkKeys(item,'kind id games complete count at rank score team');
assert.equal(saves.get('asobiroom.gp.room.session.v1'),legacy);
const prior=JSON.parse(memory.getItem(historyKey));
for(const broken of ['bad',JSON.stringify([]),JSON.stringify({...prior,version:2}),
    JSON.stringify({...prior,records:[prior.records[0],prior.records[0]]}),
    JSON.stringify({version:1,records:[{...prior.records[0],games:['unknown']}]}),
    JSON.stringify({version:1,records:[{...prior.records[0],at:1e20}]})]){
  assert.throws(()=>historyRows(broken));
  memory.setItem(historyKey,broken);
  const guard=journal();
  guard.update(packet());
  assert(!guard.available);
  assert.equal(memory.getItem(historyKey),broken);
}
memory.setItem(historyKey,JSON.stringify({...prior,future:17}));
match();
assert.equal(JSON.parse(memory.getItem(historyKey)).future,17);
members.splice(1,1);
members.push({id:crypto.randomUUID(),name:'P2',watch:false});
identity(room);
assert.equal(members.at(-1).slot,6);
assert(!hub.points.some(row=>row.slot===2));
console.log('PASS stable slots, role-safe event contract, session totals, stale and corrupt records, 60-record retention');
