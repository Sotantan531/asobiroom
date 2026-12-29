// Deliberately map-blind policy for a complementary difficulty probe. This
// is a deterministic stress test, never a substitute for a human playtest.
// There is no route oracle, future knowledge or movement while looking back.
import assert from 'node:assert/strict';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { angle, clamp, randomStream, HZ } from '../../../sector-11/sim/tuning.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { geometry } from './packed.mjs';
import { senses } from './senses.mjs';
import { monitor } from './monitor.mjs';

const radians=Math.PI/180;
const period=12; // make decisions at 5 Hz
const aspect=16/9;
const fmt=x=>Number(x.toFixed(2));

// This function gets local sensory input only, never the map or world
// state. Remember a coarse trail. Prefer open, new directions and nearby
// objects. Glance towards a noisy footstep after a delay, then continue.
function walker(id, mode) {
  const listen=mode!=='forward',strafe=mode==='sidestep';
  const random=randomStream(57+id*11);
  const memory=new Map();
  let turnBias=random()>.5?1:-1;
  let intent=[-.91,0,.91][Math.abs(id)%3];
  let bend=0, until=0, lastAction=-1, glance, time=0;
  const history=(x,y,z)=>[Math.round(x/1.31),Math.round(y/2),Math.round(z/1.31)].join(',');
  const state={glances:0,views:0,steps:0};
  function choose(v) {
    const here=history(v.x,v.y,v.z);
    memory.set(here,(memory.get(here)||0)+1);
    time=v.time;
    if(time<1.4)return {heading:0,pitch:0,walk:0};
    const things=v.targets.sort((a,b)=>a.gap-b.gap);
    const threat=v.threats.sort((a,b)=>a.gap-b.gap)[0];
    if(threat)state.views++;
    if(v.sound&&listen && time>until && Math.abs(angle(v.sound.heading-v.yaw))>1) {
      glance=v.sound.heading;
      until=time+(v.sound.near?1.45:1.05);
      state.glances++;
    }
    const look=typeof glance==='number' && time<until;
    const attention=look && !threat && !(strafe && (v.fast || v.sound?.near));
    const urgent=threat?.gap<5 || v.sound?.near;
    const run=urgent && v.ready;
    const lock=v.focus?.type==='door' && !v.focus.available;
    const target=things.find(t=>['shard','key','gear','record'].includes(t.type)) ||
      (!lock && things.find(t=>t.type==='door' && t.gap<3.7));
    const canAct=v.focus?.available && time>lastAction+.72 && !attention &&
      (!(v.focus.type==='door') || things.some(t=>t.type==='door' && t.gap<2.2));
    if(canAct) {
      lastAction=time;
      return {heading:v.yaw,pitch:v.pitch,walk:0,use:true};
    }
    if(time<lastAction+.36)return {heading:v.yaw,pitch:v.pitch,walk:0};
    if(attention) return {heading:glance,pitch:0,walk:0,run};
    if(target && target.gap<1.87 && Math.abs(angle(target.heading-v.yaw))<.56 &&
        (memory.get(here)<17 || v.focus?.available) &&
        (!urgent || target.type==='door')) {
      return {heading:target.heading,pitch:target.pitch,walk:target.gap>1.48 ? .61 : 0};
    }
    let score=-Infinity,best;
    for(const q of v.paths) {
      const yaw=q.heading, reach=Math.min(q.gap,3.5);
      if(reach<.5)continue;
      const novelty=d=>memory.get(history(v.x+Math.sin(yaw)*d,v.y,v.z-Math.cos(yaw)*d))||0;
      const historyCost=Math.min(4,novelty(reach)*.55+novelty(reach*.63)*.17);
      let value = reach*.88 - historyCost - Math.abs(angle(intent-yaw))*.84 - Math.abs(angle(v.yaw-yaw))*.17;
      if(target && !urgent) value-=2.3*Math.abs(angle(target.heading-yaw));
      for(const h of v.threats) {
        const diff=Math.abs(angle(h.heading-yaw));
        if(diff<1.1 && h.gap<q.gap+1.7)
          value-=Math.max(0,1.13-diff)*(h.gap<3?8:3);
      }
      if(time<2.8)value-=1.2*Math.abs(angle(intent-yaw));
      value+=random()*.19;
      if(value>score) {score=value;best=q;}
    }
    if(!best || (memory.get(here)>12 && bend<time && !urgent)) {
      if(bend<time) {
        turnBias=random()<.25?-turnBias:turnBias;
        bend=time+2.3;
      }
      intent=angle(v.yaw+turnBias*1.15);
      return {heading:intent,pitch:-.08,walk:0};
    }
    intent=best.heading;
    const t=angle(intent-v.yaw);
    const stride=v.fast ? .88 : .50;
    let walk=best.gap>stride+.11?1:.55;
    if(Math.abs(t)>.65)walk=.42;
    if(strafe && threat?.gap<8) {
      // Face the near threat while stepping obliquely along a direction
      // just observed to be clear. Never walk towards an unseen rear.
      const delta=angle(intent-threat.heading);
      const gaze=angle(threat.heading+clamp(delta,-.41,.41));
      const move=angle(gaze+clamp(angle(intent-gaze),-1.43,1.43));
      const danger=Math.abs(angle(threat.heading-move));
      if(threat.gap<1.38 && danger<.73) walk=0;
      else if(best.gap>stride+.15) walk=1;
      return {heading:gaze,go:move,pitch:threat.pitch,walk,run};
    }
    if(v.threats.some(h=>h.gap<1.24 && Math.abs(angle(h.heading-v.yaw))<.46))walk=0;
    state.steps+=walk>0;
    return {heading:intent,pitch:-.09,walk,run};
  }
  return {choose,state};
}

const level=process.argv[2]||'normal';
const seeds=process.argv.length>3?process.argv.slice(3).map(Number):[1,2,3];
const duration=Number(process.env.SECONDS_MAX)||180;
const map=buildMap();
for(const value of prewarm(map,geometry))assert(value<=1);
const logs=[];
const modes=process.env.POLICY?[process.env.POLICY]:['forward','listen','sidestep'];
for(const seed of seeds) for(const mode of modes) {
  const brain=walker(seed,mode);
  const cues=[], rolls=[];
  let env, touches=0;
  const emit=(kind,data,s)=>{
    env?.note(kind,data);
    if(kind==='door'&&data.by==='player') touches++;
    if(['area','dash','shard','record','finish'].includes(kind))cues.push([fmt(s.time),kind,data.id||'']);
  };
  const sim=createSimulation(map,{seed,level,geometry,emit});
  const s=sim.state,p=s.player;
  env=senses(map,sim,aspect,mode!=='forward');
  const audit=monitor(map,sim,geometry,false,aspect);
  let task;
  const turn=156*radians/HZ,pitch=87*radians/HZ;
  while(!s.outcome && s.time<duration) {
    if(s.tick%period===0) {
      const view=env.observe();
      task=brain.choose(view);
      if(task.run)sim.act('run');
      if(task.use)sim.act('use');
      if(process.env.TRACE && s.tick%60===0)
        rolls.push([fmt(s.time),fmt(p.x),fmt(p.y),fmt(p.z),p.room,fmt(p.yaw),view.focus?.type,fmt(task.walk)]);
    }
    assert(task.walk>=0 && task.walk<=1);
    sim.look(clamp(angle(task.heading-p.yaw),-turn,turn)/.004,-clamp(task.pitch-p.pitch,-pitch,pitch)/.002);
    const side = task.go==null ? 0 : clamp(angle(task.go-p.yaw),-1.47,1.47);
    const input = {x:task.walk*Math.sin(side),y:task.walk*Math.cos(side)};
    assert(input.y>=0);
    sim.step(input,aspect);
    audit.check();
  }
  const log={
    seed,mode,result:s.outcome??'timeout',seconds:fmt(s.time),room:s.player.room,areas:s.visited.size,
    metres:fmt(audit.stats.distance),glances:brain.state.glances,doors:touches,runs:s.dashCount,
    seen:fmt(brain.state.views*period/HZ),shards:s.found,notes:s.records.size,freezes:audit.stats.freeze,
  };
  if(process.env.TRACE)console.table(rolls);
  if(process.env.VERBOSE)console.log(cues);
  if(process.env.EACH)console.log(log);
  logs.push(log);
  assert.equal(audit.stats.overStride,0);
  assert.equal(s.hunters.length,3);
}
console.table(logs);
for(const mode of modes) {
  const group=logs.filter(q=>q.mode===mode), numbers=group.map(q=>q.seconds).sort((a,b)=>a-b);
  const avg=key=>fmt(group.reduce((a,v)=>a+v[key],0)/group.length);
  const n=numbers.length;
  console.log({level,mode,n,median:fmt((numbers[(n-1)>>1]+numbers[n>>1])*.5),
    meanSeconds:avg('seconds'),meanMetres:avg('metres'),meanAreas:avg('areas'),
    meanRuns:avg('runs'),captures:group.filter(q=>q.result==='caught').length});
}
