// Deterministic difficulty probes. Each policy drives ordinary simulation
// inputs. The route-aware policy has a map and perfect unoccluded bearings.
// The local policies only get the delayed, coarse cues in senses.mjs.
// The east/west comparisons additionally recognise the transept inlay.
// None constitutes a predicted human win rate or median completion time.
import assert from 'node:assert/strict';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { HZ, LEVELS, angle, clamp, distance, facing } from '../../../sector-11/sim/tuning.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { footfall } from '../../../sector-11/interface/captions.js';
import { geometry } from './packed.mjs';
import { followAisle } from './aisle.mjs';
import { chartReader } from './inset.mjs';
import { walker } from './walker.mjs';
import { senses } from './senses.mjs';
import { pilot } from './pilot.mjs';
import { deliberate } from './deliberate.mjs';
import { familiar, recollection } from './familiar.mjs';

const level=process.argv[2]||'normal';
assert(Object.hasOwn(LEVELS,level));
const seeds=process.argv.length>3?process.argv.slice(3).map(Number):[1,2,3,4,5,6];
const policies=(process.env.POLICIES||'listen sidestep map').split(' ');
const aspect=Number(process.env.ASPECT)||16/9;
const map=buildMap();
const fmt=v=>v==null?null:+v.toFixed(3);
const deg=Math.PI/180;
assert.equal([...prewarm(map,geometry)].at(-1),1);

function local(sim,env,seed,mode){
  const side=mode==='west'?-1:mode==='east'?1:0;
  const aisle=side ? followAisle(sim,aspect,seed,side) : null;
  const chart=mode==='inset'?chartReader(sim.state,seed,map):null;
  const brain=walker(seed,aisle||chart?'sidestep':mode);
  const s=sim.state,p=s.player;
  const turn=156*deg/HZ,pitch=87*deg/HZ;
  let task;
  return {
    tested:aisle?.mark,chart:chart?.state,
    decide(){
      if(s.tick%12===0){
        const v=env.observe();
        task=brain.choose(v);
        if(aisle)task=aisle.steer(v,task);
        if(chart)task=chart.steer(v,task);
        if(task.run)sim.act('run');
        if(task.use)sim.act('use');
      }
      sim.look(clamp(angle(task.heading-p.yaw),-turn,turn)/.004,-clamp(task.pitch-p.pitch,-pitch,pitch)/.002);
      const side=task.go==null?0:clamp(angle(task.go-p.yaw),-1.47,1.47);
      sim.step({x:task.walk*Math.sin(side),y:task.walk*Math.cos(side)},aspect);
      return true;
    }
  };
}
function trial(seed,mode){
  const memory=['deliberate','familiar','silent','recall','captions'].includes(mode);
  const plan=memory||mode==='map'||mode==='survey'||mode==='speed';
  const footsteps=[-Infinity,-Infinity,-Infinity],lastSeen=[...footsteps];
  const heardAt=[null,null,null],lastQuiet=[0,0,0];
  let lastInteraction=-Infinity, interaction, firstDanger, firstSighting, sighted=0;
  const cues=[...footsteps];
  const inLastHall=new Set();
  let firstCaption, firstCrisis, lastGap=Infinity, lastSight=Infinity, firstSeenEscape;
  let closedIn=0, flanked=0, support=0, crossing=0;
  let env;
  const inputs=[],trace=[];
  const emit=(kind,q,s)=>{
    env?.note(kind,q);
    const p=s.player;
    if(kind==='stoneFoot'&&footfall(p,q,sim.blocked)){
      firstCaption??=s.time;
      cues[q.id]=s.time;
    }
    if(kind==='stoneFoot'&&distance(p,q)<9){
      if(distance(p,q)<4||!sim.blocked(sim.camera(aspect),{x:q.x,y:q.y+.2,z:q.z})){
        if(s.time-footsteps[q.id]>1.25)heardAt[q.id]=s.time;
        footsteps[q.id]=s.time;
      }
    }
    if(['record','key','shard','gear','secret','lever','altar','dial','escape','bell'].includes(kind)||
      kind==='door'&&q.by==='player'){
      interaction=kind;
      lastInteraction=s.time;
      inputs.push([fmt(s.time),kind,q.id]);
    }
    if(kind==='area')inputs.push([fmt(s.time),kind,q.id]);
  };
  const sim=createSimulation(map,{seed,level,geometry,emit});
  const s=sim.state,p=s.player;
  if(!plan)env=senses(map,sim,aspect,mode!=='forward');
  if(memory)env=recollection(sim,aspect,Number(process.env.DELAY||.22),
    mode==='captions'?mode:mode!=='silent');
  const controls=mode==='deliberate'?deliberate(sim,aspect):null;
  const agent=plan?pilot(map,sim,{aspect,controls,recall:memory?env:null,
    stops:memory&&mode!=='recall'?familiar(map,level,seed):null,
    withdraw:process.env.WITHDRAW==='1',watch:process.env.WATCH==='1',
    survey:mode==='survey',turn:
    mode==='speed'?.22:Number(process.env.TURN_DEG||(controls?148:174))*deg/HZ}):local(sim,env,seed,mode);
  const max=Number(process.env.SECONDS_MAX)||(plan?600:180);
  let touch=0,multi=0,split=0,rear=0,engaged=0,continuous=0,longest=0,noisy=0,wait=0;
  let at=0,metres=0,together=0;
  const close=new Set();
  while(!s.outcome&&s.time<max){
    if(agent.status?.().stuck>600)break;
    const prev={x:p.x,y:p.y,z:p.z};
    if(!agent.decide())break;
    metres+=distance(p,prev);
    assert.equal(s.hunters.length,3);
    if(s.tick%6!==0&&!s.outcome)continue;
    const period=s.time-at;
    at=s.time;
    const near=[];
    let alert=0,back=false,seen=false;
    for(const h of s.hunters){
      const d=distance(h,p);
      if(h.visible){lastSeen[h.id]=s.time;seen=true;firstSighting??=s.time;}
      if(s.escape){
        // Straight-line distance can look threatening on opposite sides
        // of the same wall. Count a confrontation only with a clear ray.
        if(h.room==='escape')inLastHall.add(h.id);
        if(h.visible && h.room==='escape'){
          firstSeenEscape??=s.time-s.escapeAt;
          lastSight=Math.min(lastSight,d);
        }
        if(h.room==='escape'&&p.room==='escape'&&
          !sim.blocked({x:h.x,y:h.y+1.39,z:h.z},sim.camera(aspect)))lastGap=Math.min(lastGap,d);
      }
      if(h.mode==='intercept'){
        support+=period;
        assert.notEqual(h.role,'chase','support needs a separate lead');
        if(h.room==='undercroft'&&h.x>4)crossing+=period;
      }
      if(h.mode==='wait')wait+=period;
      if(h.mode==='hunt')alert++;
      if(d>6||Math.abs(h.y-p.y)>2.1){lastQuiet[h.id]=s.time;continue;}
      if(d>1.5&&sim.blocked({x:h.x,y:h.y+1.39,z:h.z},sim.camera(aspect)))continue;
      close.add(h.id);
      const a=angle(facing(p,h)-p.yaw);
      near.push(a);
      if(!h.frozen&&Math.abs(a)>1.75)back=true;
    }
    if(seen)sighted+=period;
    if(alert)engaged+=period;
    if(near.length){
      firstDanger??=s.time;
      if(s.escape){
        firstCrisis??=s.time-s.escapeAt;
        closedIn+=period;
        if(back)flanked+=period;
      }
      touch+=period;
      continuous+=period;
      longest=Math.max(continuous,longest);
      if(back)rear+=period;
      if(near.length>=2){
        multi+=period;
        if(near.some(a=>near.some(b=>Math.abs(angle(a-b))>1.75)))split+=period;
        if(near.length===3)together+=period;
      }
    }else continuous=0;
    if(footsteps.some(t=>s.time-t<1.25))noisy+=period;
    if(process.env.TRACE&&(s.tick%30===0||s.outcome)){
      trace.push([fmt(s.time),p.room,fmt(p.x),fmt(p.y),fmt(p.z),fmt(p.yaw),
        ...s.hunters.map(h=>[fmt(distance(h,p)),fmt(angle(facing(p,h)-p.yaw)),h.role,h.mode,h.visible,h.room])]);
    }
  }
  const id=s.killer?.id;
  const age=t=>Number.isFinite(t)?fmt(s.time-t):null;
  return {seed,level,mode,outcome:s.outcome??(s.time>=max?'timeout':'stalled'),time:fmt(s.time),
    paving:agent.tested?.(),chart:agent.chart,progress:[s.found,s.key,s.gear,s.lever,s.altar,s.escape],rooms:s.visited.size,room:p.room,
    dashes:s.dashCount,checked:controls?.checked.size,
    objective:agent.status?.().target,metres:fmt(metres),records:s.records.size,
    firstSighting:fmt(firstSighting),firstDanger:fmt(firstDanger),sighted:fmt(sighted),
    near:fmt(touch),overlap:fmt(multi),crossfire:fmt(split),total:fmt(together),behind:fmt(rear),
    alert:fmt(engaged),noisy:fmt(noisy),wait:fmt(wait),longest:fmt(longest),threats:close.size,
    firstCaption:fmt(firstCaption),captionAgo:age(cues[id]),
    lastHall:s.escape?{withdraw:process.env.WITHDRAW==='1',watch:process.env.WATCH==='1',
      time:age(s.escapeAt),near:fmt(closedIn),rear:fmt(flanked),
      firstSight:fmt(firstSeenEscape),firstDanger:fmt(firstCrisis),hunters:inLastHall.size,
      closest:Number.isFinite(lastGap)?fmt(lastGap):null,
      visible:Number.isFinite(lastSight)?fmt(lastSight):null}:null,
    supporting:fmt(support),inCrossing:fmt(crossing),
    killer:id,bearing:id==null?null:fmt(angle(facing(p,s.killer)-p.yaw)/deg),
    seenAgo:age(lastSeen[id]),heardAgo:age(footsteps[id]),heardSince:age(heardAt[id]),
    inReach:age(lastQuiet[id]),usedAgo:age(lastInteraction),interaction,inputs,trace};
}
for(const seed of seeds)for(const mode of policies)console.log(JSON.stringify(trial(seed,mode)));
