// node ops/next/sector-03/test-pursuit.mjs /private/sector03-files.json
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {buildEscape} from './escape-build.mjs';
import {retired03} from './retired.mjs';
const base=JSON.parse(readFileSync(process.argv[2],'utf8'));
const files=buildEscape(base);
const url=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
const map=url(files['floor.js']);
const {distance,blocked,sight}=await import(map);
const {createGame,STEP,visible,bearing,angle,LEVELS,clearPath,DASH}=await import(
  url(files['pursuit.js'].replace('./floor.js',map)));
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
assert.throws(()=>buildEscape(files));
assert(!/消灯する|ライト|id="(use|lamp|lives|cue)"/.test(files['index.html']));
assert(!/game\.(use|lamp)|Key[EF]/.test(files['escape-input.js']));
assert(!Object.keys(files).some(retired03));
assert(!Object.hasOwn(files,'broadcast.html'));
assert(!Object.values(files).some(source=>/百貨店|消灯当番|売場|放送室|covers\/play\.webp/.test(source)));
assert.deepEqual((await import(map)).obstacles,(await import(url(base['floor.js']))).obstacles);
assert(!/事件簿|旧作|broadcast\.html|read-case/.test(files['index.html']));
assert(!/read-case|openArchive|archive\.js/.test(files['escape.js']));
const skin=e=>[e.x,e.z,e.yaw,e.pose,e.stride];
for(const l of Object.values(LEVELS))assert(l.speed>DASH);
const pools=new Set();
for(let seed=1;seed<=75;seed++){
  let costumes;
  for(const [name,level] of Object.entries(LEVELS)){
    const {enemies}=createGame(undefined,rng(seed*98571)).start(name);
    assert.equal(enemies.length,56);
    assert(enemies.every(m=>!blocked(m.x,m.z,.43)));
    assert.equal(enemies.filter(e=>e.mode==='waiting').length,level.hunters);
    pools.add(enemies.map(e=>e.mode==='waiting'?1:0).join(''));
    costumes??=enemies.map(skin);
    assert.deepEqual(enemies.map(skin),costumes);
  }
}
assert(pools.size>210);
function fixture(){
  const events=[];
  const game=createGame(type=>events.push(type),rng(123));
  const s=game.start(),p=s.player;
  s.enemies.forEach(e=>e.mode='still');
  const e=s.enemies[0];
  Object.assign(p,{x:0,z:10,yaw:0,pitch:0});
  Object.assign(e,{x:0,z:13,mode:'chasing',stride:.24});
  return {game,s,p,e,events};
}
{
  const {game,s,e,events}=fixture();
  game.update(.18);
  assert(e.z<12&&s.phase==='play');
  assert.deepEqual(events,['start']);
  game.look(Math.PI,0);
  assert.equal(e.mode,'frozen');
  const stopped=skin(e);
  game.look(Math.PI,0);
  for(let i=0;i<100;i++)game.update(.5);
  assert.deepEqual(stopped,skin(e));
  assert.deepEqual(events,['start']);
  assert.equal(s.frozen,1);
}
{
  const {game,s,e,events}=fixture();
  Object.assign(e,{mode:'waiting',stride:0,trigger:2,x:0,z:6,delay:.3,seen:false,armed:false});
  for(let i=0;i<10;i++)game.update(.5);
  assert.equal(e.mode,'waiting');
  game.look(Math.PI,0);game.update(.4);
  assert.equal(e.mode,'chasing');
  for(let i=0;i<8;i++)game.update(.5);
  assert.equal(s.phase,'end');
  assert.equal(s.success,false);
  assert.deepEqual(events,['start','caught','result']);
  game.start();assert(!s.killer&&!s.frozen&&s.enemies.every(e=>!e.stride));
}
{
  const {game,p,e}=fixture();
  Object.assign(e,{mode:'waiting',stride:0,trigger:1,x:-1.3,z:8,delay:.38,closest:Infinity,armed:false});
  game.update(.4,{run:true,forward:1});
  assert.equal(e.mode,'waiting');
  game.update(.5,{run:true,forward:1});
  game.update(.15,{run:true,forward:1});
  assert.equal(e.mode,'chasing');
  assert(p.z<e.z);
}
{
  const {game,s,p,e}=fixture();
  Object.assign(p,{x:0,z:10,yaw:0});
  Object.assign(e,{x:0,z:12.5});
  for(let k=0;k<40&&s.phase==='play';k++)game.update(.1,{run:true,forward:1});
  assert.equal(s.phase,'scare');assert(p.z<5);
}
{
  const p={x:0,z:5,pitch:0,yaw:Math.PI/2},e={x:9,z:5};
  assert(!visible(p,e,1.8));
  const a={x:5,z:1},b={x:5,z:3.22};
  assert(sight(a,b)&&!clearPath(a,b));
  const o={x:0,z:10,yaw:0,pitch:0},r={x:3,z:6};
  assert(visible(o,r,1.8)&&!visible(o,r,.48));
  assert(!visible({...o,pitch:.95},{x:0,z:7},1.8));
}
{
  // A downwards camera can see the shins even when the hips are offscreen.
  // A low crate blocks that sightline, but not an eye-level look.
  const p={x:0,z:-4.8,pitch:-.96,yaw:0},e={x:0,z:-8.4};
  assert(visible(p,e,1.8));
  p.x=e.x=11.45;
  assert(!blocked(p.x,p.z)&&!blocked(e.x,e.z));
  assert(!visible(p,e,1.8));
  assert(visible({...p,pitch:0},e,1.8));
}
for(const gap of [.5,1.25,1.71,2.25]){
  // Looking at a dormant ambusher for several seconds used to consume
  // the entire delay, followed by either an instant hit or a permanent stall.
  const {game,s,e}=fixture();
  Object.assign(e,{z:10-gap,mode:'waiting',stride:0,trigger:0,delay:.9,armed:false});
  for(let i=0;i<6;i++)game.update(.5);
  assert.equal(e.mode,'waiting');
  game.look(Math.PI,0);game.update(.5);game.update(.22);
  assert.equal(s.phase,'play');
  game.update(.5);
  assert.equal(s.phase,'scare');
}
{
  const {game,s,e}=fixture();
  // The chaser must run around an already frozen mannequin in its path.
  const statue=s.enemies[1];
  Object.assign(statue,{x:0,z:11.5,mode:'frozen',stride:1.5});
  const before=skin(statue);
  for(let i=0;i<120&&s.phase==='play';i++){
    game.update(STEP);
    assert(distance(e,statue)>=.45-1e-8);
    assert(!blocked(e.x,e.z,.28999));
  }
  assert.deepEqual(skin(statue),before);
  assert.equal(s.phase,'scare');
}
{
  // Cross-warehouse detours, including the narrow corner by the south shelf.
  const {game,s,p,e}=fixture();
  Object.assign(p,{x:-13.1210543,z:14.16850285});
  for(let i=0;i<700&&s.phase==='play';i++){
    p.yaw=bearing(e,p);
    game.update(STEP);
    assert(!blocked(e.x,e.z,.28999));
    assert(s.enemies.every(other=>other===e||distance(other,e)>=.45-1e-8));
  }
  assert.equal(s.phase,'scare');
}
function route(seed,level,period){
  const game=createGame(undefined,rng(seed)),s=game.start(level),p=s.player;
  let glance=period;
  // Real movement and turn inputs, including detours around the central post.
  for(const [x,z] of [[0,0],[0,-10],[-10,-10],[0,-10],[0,-9.16],[2.5,-9.16],
    [2.5,-10],[10,-10],[2.5,-10],[2.5,-9.16],[0,-9.16],[0,14.55]]){
    const goal={x,z};
    for(let n=0;n<800&&distance(p,goal)>.06&&s.phase==='play';n++){
      if(s.time>=glance){game.look(Math.PI,0);game.look(Math.PI,0);glance+=period;}
      game.look(angle(bearing(p,goal)-p.yaw),0);
      game.update(STEP,{forward:1,run:true});
      assert(!blocked(p.x,p.z,.2899));
    }
    if(s.phase!=='play')break;
  }
  if(s.success)assert.equal(s.count,3);
  return s;
}
for(const level in LEVELS){
  const runs=Array.from({length:20},(_,i)=>(i+1)*98571);
  const escapes=runs.map(seed=>route(seed,level,.9)).filter(s=>s.success&&s.frozen>0);
  const caught=runs.map(seed=>route(seed,level,Infinity)).filter(s=>s.phase==='scare');
  assert(escapes.length>0&&caught.length>0);
  console.log(level,'20 seeds, escapes with glances:',escapes.length,'caught without glances:',caught.length);
}
const trace=hz=>{
  const g=createGame(undefined,rng(182)),s=g.start();
  for(let i=0;i<hz*5;i++)g.update(1/hz,{forward:1,run:true});
  return [s.phase,s.time,s.player,...s.enemies.map(skin)];
};
for(const hz of [15,30,60,120,144])assert.deepEqual(trace(hz),trace(90));
console.log('PASS appearance, sight, passing, silence, freeze, one-hit, escape, retry and frame rates');
