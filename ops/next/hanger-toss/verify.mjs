import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {apply} from './apply.mjs';

const old=JSON.parse(readFileSync(process.argv[2]));
const files={...old};
const clash={...old,'hanger-toss/audio.js':old['hanger-toss/audio.js']+'    get enabled() {'};
assert.throws(()=>apply(clash),/audio.js/);
assert.equal(clash['hanger-toss/game.js'],old['hanger-toss/game.js']);
apply(files);
assert.throws(()=>apply(files),/hanger-toss/);
for(const key of Object.keys(old)){
  if(!key.startsWith('hanger-toss/')||/\/(rig|hook|replay|flight|stages|records|layout|gestures|panels)\.js$/.test(key))
    assert.equal(files[key],old[key]);
}
registerHooks({
  resolve(s,c,next){
    if(/^(base|dev):/.test(s)||/^(base|dev):/.test(c.parentURL))
      return {url:new URL(s,c.parentURL).href,shortCircuit:true};
    return next(s,c);
  },
  load(url,c,next){
    const {protocol,pathname}=new URL(url);
    if(!['base:','dev:'].includes(protocol))return next(url,c);
    return {format:'module',source:(protocol==='dev:'?files:old)[pathname.slice(1)],shortCircuit:true};
  },
});
const {createSimulation}=await import('dev:/hanger-toss/simulation.js?v=20261222quick');
const {createSimulation:before}=await import('base:/hanger-toss/simulation.js?v=20261222quick');
const {layout}=await import('dev:/hanger-toss/layout.js?v=20261220');
const {Journal,decode,restore,checkpoint,dataKey}=await import('dev:/next/hanger-toss/journal.js');
const {course,month,rally,parse,examples,invitation}=await import('dev:/next/hanger-toss/catalog.js');
const {courseSpec,breeze,rail}=await import('dev:/next/hanger-toss/wire.js');
const {Chronicle}=await import('dev:/next/hanger-toss/chronicle.js');
const {roomFor}=await import('dev:/next/hanger-toss/diorama.js');
const C=await import('dev:/bowling/cannon-es.js');
const heading=degrees=>[-Math.sin(Math.PI/180*degrees),Math.cos(Math.PI/180*degrees)];
const shots=new Set();
let max=0,shirtHits=0,frameHits=0;
const film=new Chronicle();
const sig=[];
const sim=createSimulation(C,(k,b)=>{
  film.event(k,b);
  if(k==='clear')sig.push(k);
});
function load(r){
  film.clear();
  const data=roomFor(r);
  const n=courseSpec(r).level;
  sim.load(n,data.boxes,r);
  sim.reset();
  assert.equal(sim.clothes.length,sim.world.constraints.length);
}
function settle(k=4000){
  for(let i=0;i<k&&sim.active.length&&!sim.winner;i++){
    sim.step();film.capture(sim);
  }
}
function cast(a,p){
  const shot=sim.launch(Math.round(p*10)*.1,heading(a),300);
  assert.ok(shot);
  settle();return shot;
}
assert.equal(examples.length,27);
for(const [id,[a,p]] of examples.entries()){
  const r=course(id);
  assert.deepEqual(r,parse(r));
  assert.equal(JSON.stringify(r).length<=450,true);
  assert.equal(shots.has(JSON.stringify(r)),false);
  shots.add(JSON.stringify(r));
  load(r);
  const shot=cast(a,p);
  assert.ok(sim.winner,'course '+id+' '+JSON.stringify(shot.closest));
  assert.equal(shot,sim.winner);
  assert.ok(shot.entered||shot.lastSupport>0);
  assert.equal(shot.hitFloor,false);
  assert.equal(shot.shot,1);
  if(shot.garmentHit)shirtHits++;
  const clip=film.end(sim);
  assert.ok(clip?.main.won);
  assert.ok(clip.contact>0&&clip.contact<=clip.seconds);
  assert.ok(clip.seconds>0&&clip.seconds<=10);
  assert.ok(film.data.byteLength<=181*1024);
  assert.equal(clip.sample(0).all.filter(Boolean).length,1+sim.clothes.length);
  assert.ok(Number.isFinite(clip.sample(clip.contact).pose.position.y));
  assert.ok(Math.abs(clip.sample(clip.seconds).pose.position.y-shot.body.position.y)<.065);
  const initial=clip.sample(0).pose;
  assert.ok(Math.abs(initial.position.z-sim.START.z)<.05);
  assert.ok(Math.hypot(...Object.values(initial.quaternion))-1<.00001);
  max=Math.max(max,shot.age);
}
assert.ok(shirtHits>0);
assert.equal(sig.length,27);
console.log('27 real courses, hanger/garment contacts in',shirtHits,'winning shots, longest',max,'seconds');
// Repeated starts must not keep constraints around, including after rapid
// launches into a collision and after returning to traditional time attack.
for(const [a,b] of [[17,0],[0,21],[-20,-8],[0,0],[0,4],[78,82]]){
  load(course(0));
  const x=sim.launch(18,heading(a),100);
  for(let i=0;i<126;i++){sim.step();film.capture(sim)}
  const y=sim.launch(225,heading(b),365);
  assert.ok(x&&y);
  settle();
  if(x.frameHit||y.frameHit)frameHits++;
  assert.ok(sim.slots<=5);
  assert.ok(film.end(sim));
}
assert.ok(frameHits>0,'two hangers should collide');
console.log('Frame collisions',frameHits);
const effects=layout(1);
sim.load(1,effects.boxes);
assert.equal(sim.world.constraints.length,0);
assert.equal(sim.clothes.length,0);
assert.equal(sim.tour,null);
const values=[0,134.4,176.8,159.2,176.4,185.2,171.6,218,164,157,202.8];
for(let i=1;i<=10;i++){
  const fire=(S)=>{
    const events=[];
    const x=S(C,(k,b)=>events.push([k,b.shot]));
    x.load(i,layout(i).boxes);
    const b=x.launch(values[i],[0,1],0);
    let steps=0;
    while(steps++<4000&&x.active.length&&!x.winner)x.step();
    return [events,steps,[...b.body.position.toArray()],b.clip.contactTime,b.clip.duration,x.throws,!!x.winner];
  };
  const result=fire(createSimulation);
  assert.deepEqual(result,fire(before));
}
console.log('10 legacy courses agree with original event log, step and position');
for(const seed of [1,202612,202701,2147483647]){
  const ids=rally(seed);
  assert.equal(ids.length,3);
  assert.deepEqual(ids.map(v=>v%3),[0,1,2]);
  assert.deepEqual(rally(seed),ids);
}
for(const p of [{distance:99},{distance:520},{spin:.25},{wind:NaN},{venue:9},{v:2},{gravity:15},{side:110,span:97},{clothes:-1}]){
  assert.equal(parse({...course(0),...p}),null);
}
const extreme={...course(14),gravity:18,wind:90,span:86,cycle:32,trunk:180,boxX:-4,distance:510};
assert.ok(parse(extreme));
load(extreme);
const extremeShot=cast(175,229);
assert.ok(Number.isFinite(extremeShot.crest));
assert.ok(!sim.active.length||sim.winner);
assert.equal(month(Date.parse('2026-12-31T14:59:59Z')),202612);
assert.equal(month(Date.parse('2026-12-31T15:00:00Z')),202701);
const incoming=params=>invitation({challenge:()=>({params,mode:'rack-maker',score:2,seed:1})});
assert.ok(incoming(course(1)));
assert.equal(incoming({}),undefined);
const store=new Map();
globalThis.localStorage=globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const book=new Journal();
book.mark(6,2);book.mark(6,1);
book.best(202701,2500);book.best(202612,3000);
book.save(0,course(12));
const ref=decode(store.get(dataKey));
assert.equal(ref.marks[6],2);
assert.equal(ref.score,2500);
assert.deepEqual(ref.slots[0],course(12));
const otherTab=new Journal();
assert.equal(book.save(0,course(9)),true);
assert.equal(otherTab.save(0,course(10)),false);
assert.deepEqual(decode(store.get(dataKey)).slots[0],course(9));
for(const raw of ['{','false','{"v":2}','{"v":1,"marks":[]}']){
  store.set(dataKey,raw);
  const corrupt=new Journal();
  corrupt.mark(0,3);
  assert.equal(corrupt.readonly,true);
  assert.equal(store.get(dataKey),raw);
}
const seat={seed:5,index:2,turn:1};
const d=restore(seat);
d.left=2;d.scores=[1000];
assert.ok(checkpoint(d));
assert.deepEqual(restore(seat),d);
assert.equal(restore({...seat,index:1}).scores.length,0);
assert.equal(checkpoint({...d,scores:[123]}),false);
console.log('Bounds, new and malformed storage and reconnect checkpoint OK');
