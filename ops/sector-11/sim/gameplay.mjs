import assert from 'node:assert/strict';
import { createSimulation, prewarm, ticker } from '../../../sector-11/sim/index.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { controller } from '../../../sector-11/sim/player.js';
import { mechanisms } from '../../../sector-11/sim/mechanisms.js';
import { assignRoles } from '../../../sector-11/sim/tactics.js';
import { reachable, verifySites } from '../../../sector-11/sim/placement.js';
import { DT, PLAYER, STATUE, LEVELS, MECHANISM, distance, enemySpeed } from '../../../sector-11/sim/tuning.js';
import { geometry } from './sculpture.mjs';
import { doorShape } from '../../../sector-11/sim/shapes.js';
import { obstructs } from '../../../sector-11/sim/bodies.js';

const point = (x,z,y=0) => ({ x, y, z });
const room = 'hall';
const oneHall = {
  rooms: [{ id: room, name: '大聖堂' }],
  floors: [{ ...point(0,0), w: 36, d: 44, room }],
  spawn: point(0,0), boxes: [], gates: [], doors: [],
  hunters: [point(0,-8),point(-5,-11),point(5,-11)],
  sites: ['key','gear','lever','altar','dial','exit','shard','shard','shard','shard','shard'].map((type,i) => ({
    ...point(i*2-10,13,1.1), type, id: String(i), room, group:i-6,
  })),
};
const options = { geometry, seed:11, level:'normal' };
const warm = [...prewarm(oneHall,geometry)];
assert.equal(warm.at(-1),1);
assert.deepEqual([...warm].sort((a,b)=>a-b),warm);
assert.deepEqual(verifySites(oneHall).missing,[]);
const impossible = { ...oneHall, sites:oneHall.sites.map(q=>q.type==='key'?{...q,x:50}:q) };
assert(verifySites(impossible).missing.includes('0'));
assert.throws(() => createSimulation(impossible,options),/Unreachable/);
assert.throws(() => createSimulation({ ...oneHall,hunters:oneHall.hunters.slice(1) },options),/three/);

for (const [level,spec] of Object.entries(LEVELS)) {
  const s = { level, tick:0, time:0, altarAt:-Infinity, escapeAt:-Infinity, dashCount:0 };
  const events = [];
  const c = controller(oneHall,s,createSpace(oneHall),options,k=>events.push(k));
  const start = { ...s.player };
  function walk(n) {
    for (let i=0;i<n;i++) {
      s.tick++;
      s.time += DT;
      c.move({ keys:{ KeyW:true } });
    }
  }
  walk(12);
  c.dash();
  assert.equal(s.stamina,1);
  assert(s.fast);
  assert.equal(s.dashWait,spec.dash + spec.recovery);
  const before = { ...s.player };
  walk(60 * spec.dash);
  assert(!s.fast);
  assert.equal(s.stamina,0);
  assert.equal(s.dashWait,spec.recovery);
  assert(Math.abs(distance(before,s.player) - 4.5*spec.dash) < 0.001);
  c.dash();
  assert.equal(s.dashCount,1);
  walk(60 * spec.recovery - 1);
  assert(s.stamina<1);
  walk(1);
  assert.equal(s.stamina,1);
  assert.equal(s.dashWait,0);
  c.dash();
  assert.equal(s.dashCount,2);
  assert.equal(events.filter(t=>t==='recharged').length,1);
  assert.equal(enemySpeed(0,spec),spec.near);
  assert.equal(enemySpeed(80,spec),spec.far);
  c.configure({ reduce:true,sensitivity:50,invert:true });
  c.look(100,100);
  const cam=c.camera(16/9);
  assert(Math.abs(cam.yaw-0.2)<1e-6);
  assert(Math.abs(cam.pitch-0.1)<1e-6);
  assert.equal(cam.fov,68);
  assert.equal(cam.y,s.player.y+PLAYER.eye);
  assert(c.camera(0.6).fov>cam.fov);
  assert(!createSpace(oneHall).collision(start.x,start.y,start.z,PLAYER));
}
assert.equal(enemySpeed(5,LEVELS.normal),2.95);
console.log('PASS motion and stamina curves at every difficulty, camera, invalid missions');

{
  const sim = createSimulation(oneHall,options);
  const initial = sim.state.hunters.map(q=>({ ...q }));
  for (let i=0;i<90;i++) sim.step({});
  for (const h of sim.state.hunters) {
    assert(h.frozen && h.visible);
    assert.equal(distance(initial[h.id],h),0);
    assert.equal(h.pose,initial[h.id].pose);
  }
  sim.look(Math.PI/0.004,0);
  for(let i=0;i<4;i++)sim.step({});
  assert(sim.state.hunters.every(q=>q.frozen));
  for(let i=0;i<14;i++)sim.step({});
  assert(sim.state.hunters.every(q=>!q.frozen));
  assert(sim.state.hunters.every(q=>distance(initial[q.id],q)>0));
  assert.deepEqual(new Set(sim.state.hunters.map(q=>q.role)),new Set(['chase','flank','ambush']));
  while (!sim.state.outcome && sim.state.time<10) sim.step({});
  assert.equal(sim.state.outcome,'caught');
  assert(distance(sim.state.player,sim.state.killer)<0.52);
  const tick = sim.state.tick;
  sim.step({y:1});
  assert.equal(sim.state.tick,tick);
}
for(const [z,expected] of [[-0.399,'caught'],[-0.401,null],[0.54,'caught']]) {
  const sim=createSimulation({...oneHall,hunters:[point(0,z),point(-5,-11),point(5,-11)]},options);
  sim.step({});
  assert.equal(sim.state.outcome,expected);
  assert.equal(sim.state.touched,z===-0.399);
}
const order = [{id:0,score:2},{id:1,score:1.75},{id:2,score:10}];
assert.equal(assignRoles(order,0).lead.id,0);
order[1].score=1;
assert.equal(assignRoles(order,0).lead.id,1);
console.log('PASS all three freeze, exit hysteresis, role assignment, contact before/after movement, finish latch');

function replay(fps) {
  const sim = createSimulation(oneHall,options), s = sim.state;
  let input = {}, paused = 0;
  const timer = ticker(()=>sim.step(input),()=>paused++);
  timer.start(0);
  const actions = [
    [49,()=>{ input={x:0.7,y:0.4}; }],
    [180,()=>sim.act('run')],
    [405,()=>sim.look(378,45)],
    [691,()=>{ input = {keys:{KeyA:true,ArrowRight:true}}; }],
    [869,()=>sim.look(-108,-46)],
    [1262,()=>{ input = {}; }],
    [1654,()=>sim.look(-476,-23)],
    [2019,()=>sim.act('use')],
    [2468,()=>{ input={x:0.2,y:-0.73}; }],
  ];
  for (let frame=1;frame<=4*fps;frame++) {
    const now=frame * 1000/fps;
    while (actions.length && actions[0][0] <= now) {
      const [at,fn]=actions.shift();
      timer.advance(at);
      fn();
    }
    timer.advance(now);
  }
  assert.equal(s.tick,240);
  timer.advance(9001);
  assert.equal(s.tick,240);
  assert.equal(paused,1);
  timer.start(10000);
  timer.advance(10050);
  assert.equal(s.tick,243);
  return structuredClone(s);
}
const baseline = replay(60);
for(const fps of [12,15,24,30,50,90,120,144,240]) assert.deepEqual(replay(fps),baseline,'clock at '+fps);
console.log('PASS deterministic simulation at 12, 15, 24, 30, 50, 60, 90, 120, 144, 240 rendered frames/s and interrupted/resumed clock');

const hardware = {
  floors:[{ ...point(0,0),w:18,d:18,room }],
  boxes:[ { ...point(-3.9,0),w:6,d:0.32,h:4 },{ ...point(3.9,0),w:6,d:0.32,h:4 }],
  doors:[{ ...point(-0.9,0),w:1.8,d:0.1,h:2.6,id:'gate',lock:'key' }],
  gates:[
    { ...point(-4,-5),w:2,d:0.4,h:2.5,dx:3,dy:0,id:'slab',lock:'altar' },
    { ...point(3,-5),w:2,d:0.3,h:2.5,dy:-2.8,id:'grate',lock:'lever',bars:9,opaque:false },
  ],
};
const space = createSpace(hardware);
const nav = createNavigation(hardware,space);
const actor = space.ground(point(0,1.4),PLAYER);
const statue = space.ground({ ...point(0,-3),pose:0,frozen:false },STATUE);
const s = { time:0,hunters:[statue],player:actor };
const log = [];
const devices = mechanisms(hardware,s,space,nav,(kind,data)=>log.push([kind,data.action,data.by]));
const door = s.doors[0], slab=s.gates[0], grate=s.gates[1];
function wait(seconds) {
  for (let i = 0; i < seconds * 60; i++) {
    s.time+=DT;
    devices.tick();
    for (const p of [actor,statue]) assert(!space.collision(p.x,p.y,p.z,p===actor?PLAYER:STATUE));
  }
}
const a = point(0,1,1.45),b = point(0,-1,1.45);
assert(space.hit(a,b));
assert(!reachable(space,a,{...b,z:-0.8}));
devices.request(door,actor);
wait(0.4);
assert(door.locked);
assert.equal(door.angle,0);
s.key = true;
devices.request(door,actor,'peek');
wait(0.5);
assert(!door.locked);
assert.equal(door.angle,MECHANISM.crack);
assert(space.hit(a,b));
devices.request(door,actor);
wait(1.2);
assert.equal(door.angle,MECHANISM.swing);
assert(!space.hit(a,b));
devices.request(door,actor);
wait(1);
assert.equal(door.angle,0);
statue.frozen=true;
devices.request(door,statue);
wait(1);
assert.equal(door.angle,0);
statue.frozen=false;
devices.request(door,statue);
wait(1.2);
assert(door.angle<0 && Math.abs(door.angle)<MECHANISM.swing, 'actor stops swing');
space.move(actor,0,2,PLAYER);
wait(1);
assert.equal(door.angle,-MECHANISM.swing);
devices.request(door,actor);
wait(1);
assert.equal(door.angle,0);
devices.request(door,actor,'pull');
wait(1);
assert.equal(door.angle,-MECHANISM.swing);
space.move(actor,0,2,PLAYER);
space.move(statue,0,-1,STATUE);
wait(7);
devices.wind();
wait(1);
assert.equal(door.angle,0);
assert(log.some(e=>e[0]==='door'&&e[2]==='wind'));
assert(log.some(e=>e[0]==='door'&&e[2]==='hunter'));
assert(log.some(e=>e[0]==='unlock'));
assert(log.some(e=>e[0]==='slam'));

const railA = point(3.11,-4,1.1), railB=point(3.11,-6,1.1);
assert(!space.hit(railA,railB));
assert(space.hit(railA,railB,true));
assert(space.hit({ ...railA,y:0.60 },{ ...railB,y:0.60 }));
assert(space.hit({ ...railA,x:2.049 },{ ...railB,x:2.049 }));
devices.activate('lever');
wait(3);
assert.equal(grate.progress,1);
assert(!space.hit(railA,railB,true));
assert(!space.hit({ ...railA,y:0.60 },{ ...railB,y:0.60 }));
assert(!space.hit({ ...railA,x:2.049 },{ ...railB,x:2.049 }));
space.move(statue,-1.3,0,STATUE);
space.move(statue,0,-1,STATUE);
devices.activate('altar');
wait(5);
assert(slab.progress>0 && slab.progress<1,'automatic interlock');
space.move(statue,0,2,STATUE);
wait(5);
assert.equal(slab.progress,1);
console.log('PASS locked, unlocked, peek, push, pull, invisible enemy, wind, slab interlock, iron grille transparency');

// Library leaf held partway open by a hunter behind it. The timber must
// stop against the statue, then give it time to walk clear under ordinary
// steering. Nothing gets displaced while watched, even after a long jam.
for(const sign of [-1,1])for(const [u,v] of [[.192,1.028],[.104,1.684]]){
  const x=-.9+u;
  const pin={
    ...oneHall,boxes:hardware.boxes,
    spawn:{...point(x,-sign*5.7),yaw:sign===1?Math.PI:0},
    doors:[{...hardware.doors[0],lock:null}],
    hunters:[point(x,-sign*v),point(-12,-12),point(12,-12)],
  };
  const sim=createSimulation(pin,options),s=sim.state;
  const h=s.hunters[0],start={...h},d=s.doors[0];
  d.target=sign*MECHANISM.swing;
  d.by='player';
  for(let i=0;i<110;i++){
    sim.step();
    assert(h.visible&&h.frozen);
    assert.equal(distance(h,start),0);
    assert.equal(h.pose,start.pose);
    assert.equal(h.yaw,start.yaw);
    assert(!obstructs(doorShape(d),h));
  }
  assert(d.stalled>.5&&Math.abs(d.angle)>.42&&Math.abs(d.angle)<MECHANISM.swing);
  sim.look(Math.PI/.004,0);
  for(let i=0;i<120&&d.angle!==d.target;i++){
    const before={...h};
    sim.step();
    assert(distance(before,h)<=DT*LEVELS.normal.far+1e-6);
    assert(!obstructs(doorShape(d),h));
    if(i<LEVELS.normal.releaseTicks-1)assert.equal(distance(h,start),0);
  }
  assert.equal(d.angle,sign*MECHANISM.swing);
  assert(distance(h,start)>.3);
}
console.log('PASS jammed hinge held on sight, cleared on foot from both sides');
