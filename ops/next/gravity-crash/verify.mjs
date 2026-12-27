// Deterministic checks in the exact build's module graph. Only the nominated
// isolated DEV fixture is read. The trial guide never ships with the game.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {localModules} from '../dependencies.mjs';
import {apply} from './apply.mjs';
const source=JSON.parse(readFileSync(process.argv[2],'utf8'));
const deps=localModules(process.env.NEXT_VENDOR);
const files=Object.assign({},source,deps);
apply(files);
const check={...source,'gravity-crash/arena.js':''};
assert.throws(()=>apply(check));
assert.deepEqual(Object.keys(check),Object.keys(source));
assert.throws(()=>apply(files));
registerHooks({
  resolve(k,c,next){
    if(k.startsWith('dev:')||c.parentURL?.startsWith('dev:'))
      return {url:new URL(k,c.parentURL).href,shortCircuit:true};
    return next(k,c);
  },
  load(url,c,next){
    const {protocol,pathname}=new URL(url);
    if(protocol!=='dev:')return next(url,c);
    const source=files[pathname.slice(1)];
    assert.equal(typeof source,'string',url);
    return {format:'module',source,shortCircuit:true};
  },
});
const T=await import('dev:/next/vendor/three-0.160.1.js');
const C=await import('dev:/next/vendor/cannon-es-0.20.0.js');
const module=name=>import('dev:/next/gravity-crash/'+name+'.js');
const {course,build,event,pack,invite,month,league,crew,duel,params,points,poseChoices}=await module('catalog');
const {Strip}=await module('strip');
const {Rig,field}=await module('rig');
const {centroid,hull,margin,victims}=await module('statics');
const {Ledger,stars,badges,key,decode}=await module('ledger');
const {Relay}=await module('relay');
const {sheet}=await module('results');
const routes=JSON.parse(readFileSync(new URL('solutions.json',import.meta.url)));
assert.equal(month(Date.parse('2026-12-31T14:59:59Z')),202612);
assert.equal(month(Date.parse('2026-12-31T15:00:00Z')),202701);
assert.deepEqual(centroid([{b:{position:{x:1,y:2,z:2},mass:1}},{b:{position:{x:5,y:2,z:6},mass:3}}]),{x:4,y:2,z:5,mass:4});
const square=hull([{x:1,z:1},{x:-1,z:-1},{x:1,z:-1},{x:-1,z:1},{x:0,z:0}]);
assert.equal(square.length,4);assert.equal(margin(square,{x:0,z:0}),1);assert.equal(margin(square,{x:1.5,z:0}),-.5);
for(const [name,value] of Object.entries({pose:99,wind:21,quake:4,slide:4,moon:3,ice:-1,tower:5,blast:4,dir:8})){
  assert.throws(()=>pack({pose:0,[name]:value}));
}
for(const s of [course(3),build({pose:2,ice:1,slide:2},94),event(league,month())]){
  const base={mode:s.mode,params:params(s),seed:s.seed,score:500,better:'high'};
  assert.equal(invite(base)?.target,500);
  for(const data of [{score:-1},{score:4000},{mode:duel},{params:{v:2}},{seed:0},{better:'low'}]){
    assert(!invite({...base,...data}));
  }
}
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
for(const saved of ['not-json','{}','[]','{"v":2}',JSON.stringify({...decode(null),style:4})]){
  store.set(key,saved);
  const bad=new Ledger();assert(bad.locked);
  bad.finish(course(0),1600,true);assert.equal(store.get(key),saved);
}
store.clear();
const card=new Ledger(),other=new Ledger();
assert(card.save(0,{pose:0},321));
assert(!other.save(0,{pose:1},12));assert.equal(decode(store.get(key)).slots[0].seed,321);
let steps=0,maxBytes=0;
const checkBody=b=>{
  for(const q of [b.position,b.quaternion,b.velocity,b.angularVelocity])
    assert(q.toArray().every(Number.isFinite));
  assert(b.velocity.length()<160);
};
function play(s,seq,trace=false){
  const marks=[];
  const rig=new Rig(T,C,s,e=>marks.push(e));
  const strip=new Strip(rig.stage);
  maxBytes=Math.max(strip.pixels.byteLength,maxBytes);
  assert.equal(rig.live.length,s.count);
  assert.equal(rig.stage.rack.length,2*s.tower);
  assert.equal(rig.frame.gravity,[9.82,3.71,1.62][s.moon]);
  assert(Math.abs(rig.loads.reduce((a,x)=>a+x,0)/(rig.initial.center.mass*rig.frame.gravity)-1)<.14);
  assert.equal(rig.live.filter(p=>p.charge).length,s.blast);
  assert(!rig.begin(-1));
  const limit=s.goal*1200;
  let count=0;
  for(const id of seq){
    if(rig.done)break;
    strip.clear();
    const p=rig.stage.posts[id];
    const lost=victims(rig.live,p);
    const after=rig.preview(p);
    assert(rig.begin(id),'cannot select '+id);
    assert.deepEqual(after,rig.current.after);
    assert(!rig.begin(id));
    assert(lost.every(p=>p.gone));
    while(rig.step()){
      count++;
      assert(count<limit);
      if(trace)strip.push(rig.current.tilt,rig.state==='fall'?'crash':'run',rig.floor);
      if(count%6===0)for(const r of rig.stage.robot.concat(rig.stage.rack))checkBody(r.b);
    }
    if(trace){
      assert(strip.duration>0);
      for(const t of [0,strip.duration/2,strip.duration]){
        const snap=strip.read(t);assert(Number.isFinite(snap.com.x));
        for(const p of strip.parts)assert(Math.abs(p.g.quaternion.length()-1)<.00001);
      }
      strip.restore();
      for(const part of strip.parts)assert(part.g.position.distanceTo(part.b.position)<1e-6);
    }
  }
  steps+=count;
  return {rig,marks};
}
for(let i=0;i<24;i++){
  const s=course(i);
  const {rig}=play(s,routes[i],true);
  const record=sheet(rig);
  assert.equal(rig.state,'pass',s.name);
  assert.equal(rig.safe,s.goal);
  assert(record.won&&record.score>=900+s.goal*200);
  assert.equal(badges(s,record.score),3);
  card.finish(s,record.score,true);
  const first=card.v.marks[i];
  card.finish(s,0,false);
  card.finish({...s,target:1},record.score+2,true);
  assert.equal(card.v.pb[i],record.score);assert.equal(card.v.marks[i],first);
}
assert.equal(stars(new Ledger().v),72);
assert(maxBytes<1e6);
const stress=course(23);
const initial=new Rig(T,C,stress);
const first=initial.live.filter(p=>p.charge).sort((a,b)=>a.i-b.i)[0];
const seq=[first.i,...initial.live.filter(p=>!victims(initial.live,first).includes(p)&&!p.charge).map(p=>p.i).sort((a,b)=>a-b)];
const fall=play(stress,seq,true);
assert(fall.marks.includes('blast'));assert(fall.marks.includes('crash'));
assert(fall.rig.frame.split);
assert(fall.rig.world.constraints.some(c=>c instanceof C.ConeTwistConstraint));
assert(fall.rig.stage.rack.every(r=>r.b.world===fall.rig.world));
const st=course(2);
const rolling=new Strip(new Rig(T,C,st).stage);
for(let i=0;i<1600;i++)rolling.push(i*.01,'run',{x:.2,z:0});
assert.equal(rolling.duration,10);
assert(Math.abs(rolling.read(0).angle-3.98)<.0001);
assert(Math.abs(rolling.read(10).angle-15.98)<.0001);
for(const pose of poseChoices){
  const s=build({pose},555);
  const rig=new Rig(T,C,s);
  assert.equal(rig.live.length,10);
}
for(const count of [2,3,4]){
  const s=event(duel,185,count);
  const each=Array.from({length:s.goal},()=>300);
  for(let i=0;i<count;i++){
    assert.equal(points(s,s.goal,each,i),1000);
    for(let j=0;j<count;j++)assert.equal(points(s,count+j,each,i,j),j===i?0:400);
  }
}
const mixed=build({pose:0,wind:20,dir:0,quake:3,slide:3,moon:2,ice:1,tower:3,blast:3},180);
const pulse=field(mixed,94);
assert(pulse.x>.3&&pulse.speed>19);
assert(field(mixed,260).speed<1e-12);
const shared=event(crew,555,4);
const lab=new Rig(T,C,shared);
const info={seed:shared.seed,count:4,index:0,turn:1};
const queued=[];
const relay=new Relay({move:m=>queued.push(m)},info,lab,()=>{});
const id=lab.live.find(p=>!p.charge).i;
assert(relay.choose(id));assert(!relay.choose(id));
const announce=(index,move)=>relay.receive({index,move});
announce(1,queued[0]);assert.equal(relay.history.length,0);
announce(0,queued[0]);announce(0,queued[0]);assert.equal(relay.history.length,1);
assert.equal(relay.progress(),'play');lab.begin(id);while(lab.step()){}
assert.equal(relay.progress(),'confirm');
assert.equal(queued.length,2);announce(0,queued[1]);announce(1,{...queued[1],safe:1-queued[1].safe});
assert(relay.stopped);
console.log('24 x 3 stars,',steps,'fixed steps, max trace',maxBytes,'bytes, crash, replay, saves and relay OK');
