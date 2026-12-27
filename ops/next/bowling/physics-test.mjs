// node --experimental-vm-modules ops/next/bowling/physics-test.mjs ../scratch/games5.json
// Exercises both actual Cannon exports, without network, DOM or save fixtures in deploy.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SourceTextModule,createContext} from 'node:vm';
import {apply} from './apply.mjs';

const original=JSON.parse(readFileSync(process.argv[2],'utf8'));
const patched={...original};
apply(patched);
const stale={...original,'bowling/view.js':'moved'};
assert.throws(()=>apply(stale),/differs/);
assert.equal(stale['bowling/game.js'],original['bowling/game.js']);
assert.throws(()=>apply(patched));

async function modules(files) {
  const saved=new Map();
  const context=createContext({performance,console,localStorage:{
    getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),
  }});
  const cache=new Map();
  function load(ref,base) {
    const path=new URL(ref,base?.identifier||'https://test.invalid/').pathname.slice(1);
    if(!cache.has(path)) cache.set(path,new SourceTextModule(files[path],{
      identifier:'https://test.invalid/'+path,context,
    }));
    return cache.get(path);
  }
  async function evaluate(path) {
    const source=load(path);
    if (source.status==='unlinked') await source.link(load);
    if (source.status==='linked') await source.evaluate();
    return source.namespace;
  }
  return {physics:await evaluate('bowling/physics.js'), delivery:await evaluate('bowling/delivery.js'),
    match:await evaluate('bowling/match.js'), saved,evaluate};
}
const before=await modules(original);
const after=await modules(patched);
const {splits,courses,Drill,Locker}=await after.evaluate('next/bowling/modes.js');
const {OilTrack}=await after.evaluate('next/bowling/equipment.js');

function shot(p,[x=0,d=0,speed=7.4,weight=15,spin=0,oil='house',bumpers=false],film) {
  assert(p.throw({x:x/100,angle:d*Math.PI/180,speed:speed*after.physics.BALLS[weight].speed,weight,spin,oil,bumpers}));
  assert.equal(p.throw({}),false);
  let frames=0;
  while(p.active) {
    if (film) film.advance(p,1/60,false,()=>{},()=>{});
    else p.step(1/120);
    assert(++frames<1400);
  }
  return Array.from(p.knocked(),q=>q.id);
}
const p=new after.physics.LanePhysics();
const q=new before.physics.LanePhysics();
for(const input of [[],[21,-.5,7.7,13,-.2],[-21,.5,6,10,.8,'short'],[-35,-3,5.2,13,-1,'long'],[35,4,7,15,.5,'house',true]]) {
  q.rack();p.rack();
  assert.deepEqual(shot(p,input),shot(q,input));
  assert.equal(JSON.stringify(p.trail),JSON.stringify(q.trail));
  assert.equal(p.elapsed,q.elapsed);
}
console.log('PASS identical regulation trajectories / pinfall / timing in five configurations');
for (const [i,pose] of [[32,.25],[-32,-.25],[29],[-29],[0,0,5.2,13],[15],[-17],[24],[-35,0,9.6],[13,1,9.6]].entries()) {
  const {pins,posts}=splits[i];
  p.setDrill(false,posts);p.rack(pins);
  assert.equal(shot(p,pose).length,pins.length,splits[i].title);
}
const drill=new Drill('trick');
for(const [i,pose] of [[5],[32,-.75],[-34,1],[19,-.75],[2,-.25]].entries()) {
  const {pins,posts}=courses[i];
  p.setDrill(false,posts);p.rack(pins);
  const ids=shot(p,pose);
  assert.equal(p.blocked,false);
  assert(drill.resolve(ids).success,courses[i].title);
}
assert.equal(drill.cleared,5);
p.setDrill(false,courses[1].posts);
p.rack();
shot(p,[]);
assert(p.blocked);
console.log('PASS all 10 coached layouts including 7–10 and 5 gate courses are solvable / direct post collision detected');

const film=new after.delivery.Delivery();
p.setDrill(true);
p.rack();
assert.equal(p.knocked().length,0);
film.align(p);
const ids=shot(p,[-4,0,9.6],film);
assert(ids.length>=70 && ids.length<=100);
assert.equal(p.pins.length,100);
assert.equal(film.sample(.15).length,101);
const clip=film.duplicate();
const frame=JSON.stringify(clip.sample(.3));
film.reset();
p.setDrill(false);p.rack();film.align(p);
assert.equal(film.live.length,11);
assert.equal(JSON.stringify(clip.sample(.3)),frame);
console.log('PASS 100 resting bodies / collisions / replay isolation / 10-pin restore',ids.length,clip.record.byteLength,'bytes');

const wear=p.wear=new OilTrack();
const pose=[14,-.5,7.4,13,.32];
p.rack();shot(p,pose);
const first=p.entry.x;
for(let n=0;n<7;n++) wear.pass(p.trail,11.6);
p.rack();shot(p,pose);
assert(Math.abs(p.entry.x-first)>.001);
assert(wear.field.some(n=>n<0) && wear.field.some(n=>n>0));
assert.equal(wear.passes,7);
console.log('PASS carrydown / wear / trajectory changed',first,p.entry.x);
const key='asobiroom.dev.bowling.club.v1';
after.saved.set(key,'{damaged');
const damaged=new Locker();
damaged.save();
assert(!damaged.persisted && after.saved.get(key)==='{damaged');
after.saved.delete(key);
const current=new Locker(),staleLocker=new Locker();
current.commit('tour',110,[110],0);
staleLocker.commit('tour',187,[187],0);
assert(!staleLocker.persisted);
const resumed=new Locker();
assert.equal(resumed.data.resume[0],110);
resumed.commit('tour',288,[110,178],0);
resumed.commit('tour',489,[110,178,201],0);
const done=new Locker();
assert.equal(done.data.resume.length,0);
assert.equal(done.data.best.tour,489);
assert.deepEqual([...done.data.unlocked],[4,5]);
console.log('PASS corrupt / competing tab preservation / tour save and resume / trophy collection');
const lab=new after.physics.LanePhysics();
lab.lab={rpm:360,axis:45};
for (const sign of [-1,1]) {
  lab.rack();
  shot(lab,[0,0,7.4,13,sign*.35]);
  assert(Math.abs(lab.release.rpm-360)<.001);
  assert(Math.abs(lab.release.axis-sign*15.75)<.001);
  assert(lab.entry.x*sign>0);
  assert(lab.entry.speed<lab.release.speed);
}
console.log('PASS practice-only spin lab / launch angular velocity / mirrored hook / kinetic loss');
const {DeliveryBudget}=await after.evaluate('next/bowling/equipment.js');
const cap=new DeliveryBudget();
for(let i=0;i<8;i++) cap.update(true,i===1 ? .15 : .017,1440);
assert.equal(cap.scale,1);
for(let i=0;i<8;i++) cap.update(true,.12,1440);
assert.equal(cap.scale,.6);
assert.equal(cap.update(false,.2,1440),1);
console.log('PASS adaptive renderer ignores isolated spikes / restores native after delivery');
