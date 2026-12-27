import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {apply} from './apply.mjs';

const old=JSON.parse(readFileSync(process.argv[2]));
const files={...old};
apply(files);
for (const file of ['physics.js','rules.js','audio.js','planner.js'])
  assert.equal(files['billiards/'+file],old['billiards/'+file]);
assert.equal(files['billiards/controls.js'].replace('game.escape(e)','game.escape()'),old['billiards/controls.js']);
const unexpected={...old,'billiards/motion.js':old['billiards/motion.js']+'\n        if (item.fall) {'};
assert.throws(()=>apply(unexpected),/motion.js/);
assert.equal(unexpected['billiards/game.js'],old['billiards/game.js']);
assert.throws(()=>apply(files),/billiards/);
registerHooks({
  resolve(s,context,next) {
    if(s.startsWith('preview:/')||context.parentURL?.startsWith('preview:/'))
      return {url:new URL(s,context.parentURL).href,shortCircuit:true};
    return next(s,context);
  },
  load(url,context,next){
    if(!url.startsWith('preview:/'))return next(url,context);
    const key=new URL(url).pathname.substring(1);
    if(!Object.hasOwn(files,key))throw new Error('Missing DEV file '+key);
    return {format:'module',source:files[key],shortCircuit:true};
  },
});
const {simulate,launch,TrickPhysics}=await import('preview:/next/billiards/solver.js');
const {ShotFilm}=await import('preview:/billiards/motion.js?v=20261220');
const {judge,families}=await import('preview:/next/billiards/adjudicate.js');
const {StudioBook,checkpoint,restore}=await import('preview:/next/billiards/book.js');
const {exampleLayout,cupStages,challenge,monthAt,serialize,parseDesign}=await import('preview:/next/billiards/atlas.js');
let maxSeconds=0,highest=0;
const seen=new Set();
for(let i=1;i<=100;i++){
  const l=exampleLayout(i);
  const shot=l.sample;
  assert.equal(l.kind,families[Math.floor((i-1)/10)].kind);
  assert.ok(Number.isFinite(shot.aim)&&Math.abs(shot.aim)<=180);
  assert.ok(Number.isInteger(shot.power)&&shot.power>=9&&shot.power<=100);
  assert.ok(Number.isInteger(shot.lift)&&shot.lift>=0&&shot.lift<=60);
  assert.ok(Math.hypot(shot.x,shot.y)<=92);
  const key=JSON.stringify(l.balls);
  assert.ok(!seen.has(key));seen.add(key);
  const trial=simulate(l,shot,true);
  const result=judge(l,shot,trial.log,trial.cue);
  assert.equal(result.cleared,true,i+' '+result.why);
  assert.equal(trial.log.miss.length,0);
  if(l.kind==='jump')assert.ok(trial.log.maxY>.1&&trial.log.jumped.includes(2));
  if(l.kind==='bank')assert.ok(trial.log.banks.find(b=>b.id===1));
  if(l.kind==='combo')assert.ok(trial.log.pocketed.some(e=>e.id===2));
  maxSeconds=Math.max(maxSeconds,trial.log.duration);
  // Real game loop with irregular frames vs the 180 Hz reference.
  const film=new ShotFilm();
  const replay=new TrickPhysics(l.balls,{
    onPocket:({id,pocket})=>film.pocket(id,pocket,replay),
    onCollide:({a,b})=>film.collision(a,b,replay),
  });
  film.align(replay.balls,true);
  launch(replay,shot);
  film.begin(replay.balls);
  for(let k=0;replay.inShot&&k<4000;k++)film.advance(replay,[1/60,1/120,.05,.24][k%4]);
  assert.deepEqual(replay.log,trial.log);
  assert.deepEqual(replay.balls,trial.balls);
  assert.ok(film.highlight());
  assert.ok(film.length<=1322);
  for(let j=0;j<film.length;j++)highest=Math.max(highest,film.sample(j/60)[0].y);
  assert.equal(judge(l,shot,{...trial.log,miss:[1]},trial.cue).cleared,false);
  assert.equal(judge(l,shot,{...trial.log,firstHit:2},trial.cue).cleared,false);
}
assert.ok(highest>.18);
console.log('100 layouts cleared, film and solver agree; longest',maxSeconds,'s, highest centre',highest/2,'m');
const code=serialize(exampleLayout(1));
assert.deepEqual(serialize(parseDesign(code)),code);
const inbound=params=>challenge({challenge:()=>({params,mode:'cue-design',seed:1,score:2,better:'high'})});
assert.ok(inbound(code));
for(const input of [{pocket:6},{kind:'banking'},{x1:code.x0,z1:code.z0},{count:8},{z1:2441},{x0:.75},{ball:0},{kind:'jump'}])
  assert.equal(inbound({...code,...input}),null);
assert.equal(monthAt(Date.parse('2026-12-31T14:59:59Z')),202612);
assert.equal(monthAt(Date.parse('2026-12-31T15:00:00Z')),202701);
for(const seed of [1,200005,202701,2147483647]){
  const ids=cupStages(seed);
  assert.equal(ids.length,5);
  assert.deepEqual(ids,cupStages(seed));
  ids.forEach((n,i)=>assert.equal(Math.floor((n-1)/20),i));
}
const map=new Map();
globalThis.localStorage=globalThis.sessionStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
let b=new StudioBook();
b.unlock(1,3);b.unlock(1,1);b.unlock(60,2);
assert.deepEqual(new StudioBook().totals,{cleared:2,stars:5});
b.result(202612,5000);b.result(202612,1000);
assert.equal(new StudioBook().data.cups[202612],5000);
b.design(2,parseDesign(code));
assert.deepEqual(new StudioBook().data.designs[2],code);
const concurrent=new StudioBook();
b.unlock(2,3);concurrent.unlock(3,3);
assert.equal(concurrent.ok,false);
assert.equal(new StudioBook().data.stars[2],3);
const key=map.keys().next().value;
for(const malformed of ['{','{}','{"version":2}','false']){
  map.set(key,malformed);
  b=new StudioBook();b.unlock(1,3);assert.equal(b.ok,false);assert.equal(map.get(key),malformed);
}
const seed=1921,room={index:2,turn:3};
checkpoint({stage:2,attempt:1,results:[1000,0],seed,room});
const cup={seed,room};restore(cup);assert.equal(cup.attempt,1);
const alien={seed,room:{index:1,turn:3}};restore(alien);assert.equal(alien.attempt,undefined);
console.log('save guards, room checkpoints, JST, untrusted design links and atomic patches OK');
// Distinguish a physical cue from success-by-identifier. Changing nothing
// except spin on a plain, open table must alter slip, throw and rebound.
function motion(balls,shot,seconds){
  const world=new TrickPhysics(balls);
  launch(world,{aim:0,power:73,x:0,y:0,lift:0,...shot});
  for(let i=0;i<180*seconds&&world.inShot;i++)world.update(1/180);
  return world;
}
const alone=[{id:0,x:0,z:.6}];
const pair=[...alone,{id:1,x:0,z:.4}];
const high=motion(pair,{y:85},.28);
const low=motion(pair,{y:-85},.28);
assert.ok(high.cue.vz<0 && low.cue.vz>0);
assert.ok(high.log.firstAt>0 && high.find(1).vz<0);
const right=motion(pair,{x:85},.05),left=motion(pair,{x:-85},.05);
assert.ok(Math.abs(right.find(1).wy)>.1);
assert.equal(right.find(1).wy,-left.find(1).wy);
assert.equal(right.find(1).vx,-left.find(1).vx);
const english=motion(alone,{aim:90,x:85},.6);
const plain=motion(alone,{aim:90},.6);
assert.ok(english.log.railHits&&plain.log.railHits);
assert.ok(Math.abs(english.cue.vz-plain.cue.vz)>.2);
const sw=s=>motion(alone,{x:s,lift:29},.22);
assert.ok(Math.abs(sw(80).cue.x)>.035);
assert.equal(sw(-80).cue.x,-sw(80).cue.x);
assert.equal(motion(alone,{x:80,lift:0},.22).cue.x,0);
const hop=motion(alone,{power:95,lift:52},.65);
assert.ok(hop.log.landings.length>0&&hop.log.maxY>.1);
let state=351;
const random=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
for(let i=0;i<160;i++){
  const sample=exampleLayout(1+i%100);
  const shot={aim:360*random()-180,power:9+random()*91,x:random()*180-90,y:random()*180-90,lift:random()*60};
  const result=simulate(sample,shot);
  for(const b of result.balls)assert.ok([b.x,b.y,b.z,b.vx,b.vy,b.vz,b.wx,b.wy,b.wz].every(Number.isFinite));
  assert.ok(result.log.duration<=21.81);
}
console.log('draw/follow, throw, angular transfer, cushion, swerve, jump and 160 off-line strokes OK');
