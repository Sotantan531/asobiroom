import { angle, clamp, randomStream } from '../../../sector-11/sim/tuning.js';

// This function gets local sensory input only, never the map or world
// state. Remember a coarse trail. Prefer open, new directions and nearby
// objects. Glance towards a noisy footstep after a delay, then continue.
export function walker(id, mode) {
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
