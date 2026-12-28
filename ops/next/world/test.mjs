import {strict as assert} from 'node:assert';
import {parks,season,today} from './atlas.js';
import {passport,notebook} from './book.js';
import {points,roads,route,walker,landing,surface,distance} from './walk.js';
import {flight} from './tour.js';
import {roster} from './pack.mjs';
import {readFileSync} from 'node:fs';

const [input,reference]=process.argv.slice(2);
const registered=roster(input);
if(reference)assert.deepEqual(Object.fromEntries(Object.entries(registered).map(([id,g])=>[id,g.href])),
  JSON.parse(readFileSync(reference)).pages);
assert.equal(Object.keys(registered).length,48);
const t=Date.parse('2026-12-31T14:59:59.999Z');
assert.equal(season(t).key,'2026-12');
assert.equal(season(t+1).key,'2027-01');
for(let k=0;k<365;k++){
  const at=t+k*86400000;
  const chain=today(at);
  assert.equal(new Set(chain.map(p=>p.i)).size,4);
  const f=flight(at);
  assert(!f.arrive(chain.at(-1).i,at));
  for(const {i,game} of chain){
    assert(parks[i].ids.includes(game));
    assert(f.arrive(i,at));
    assert(!f.arrive(i,at));
    assert.deepEqual(flight(at,f.save()).next,f.next);
  }
  assert(f.complete);
  assert.equal(flight(at+1,f.save()).count,0);
}
for(const a of points)for(const b of points){
  const me=walker(landing(a.i));
  me.travel(b.i);
  for(let k=0;k<250&&me.goal!==null;k++){
    me.tick(1/50,0,0);
    assert(distance(me.pos,surface(me.pos))<1e-6);
  }
  assert.equal(me.goal,null);
  assert(distance(me.pos,landing(b.i))<.001);
}
for(const [a,b] of roads){
  const x=(points[a].x+points[b].x)/2,z=(points[a].z+points[b].z)/2;
  for(const q of points)assert(route({x,z},q.i).length);
}
const me=walker();
for(let i=0;i<3000;i++){
  if(i%300===0)me.travel(i/300%9);
  me.tick(.033,Math.cos(i/80),Math.sin(i/80));
  assert.equal(me.goal,null);
  assert(distance(me.pos,surface(me.pos))<.0001);
}
const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
const set=(k,v)=>storage.setItem(k,JSON.stringify(v));
const nw=notebook(storage);
assert(nw.safe&&nw.save());
const second=notebook(storage);
nw.state.visits.push(0);nw.state.settings.volume=21;nw.save();
second.state.visits.push(3);second.save();
assert.deepEqual(notebook(storage).state.visits,[0,3]);
assert.equal(notebook(storage).state.settings.volume,21);
for(const damaged of ['{','false','""','{"v":2}','{"v":1,"visits":[]}']){
  values.set('asobiroom:world:v1',damaged);
  const doc=notebook(storage);
  assert(!doc.safe&&!doc.save());
  assert.equal(storage.getItem('asobiroom:world:v1'),damaged);
}
set('asobiroom:next:v1:chess',{v:1,n:1,wins:1,history:[],months:{'2026-12':1},badges:{},best:{}});
set('asobiroom.dev.progress.v2',{games:{chess:{start:1,clear:1},kyudo:{start:1}}});
set('asobiroom-player-v1',{games:{'sector-09':3,kyudo:1},journey:{best:{'sector-09.clear':1}}});
set('asobiroom.island.dev.v1.airmail.v1.game.7',{v:1,data:{played:true,joint:true,won:false}});
const before=[...values];
assert.deepEqual(passport(t,storage).grand,{played:4,clear:2,month:1,distinction:0});
assert.equal(passport(t+1,storage).lights,0);
assert.deepEqual([...values],before);
assert.equal(passport(t,{getItem:()=>{throw Error('Blocked');}}).grand.played,0);
console.log('48 destinations, 365 JST dates, 81 walks, 16 bridge midpoints, concurrent updates and damaged notebooks PASS');
