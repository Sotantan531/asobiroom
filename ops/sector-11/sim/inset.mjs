// QA steering exercise for the optional miniature. The reader can see the
// jambs and the floor washes, including the difference between the
// current room and an unvisited floor. It cannot inspect routes, AI,
// unpainted items, gates, door state or even the name of the next room.
import {story,survey} from '../../../sector-11/interface/survey.js';
import {angle,clamp} from '../../../sector-11/sim/tuning.js';

export function readInset(map) {
  const memory=survey(map), pixel=25/74;
  let n,page,last='',paint;
  const round=v=>Math.round(v/pixel)*pixel;
  function update(s){
    memory.trace(s);
    const p=s.player;
    n=story(p.y);
    const key=[p.room,n,s.visited.size,s.altar,s.escape].join('/');
    if(last!==key){
      page=memory.leaf(n);
      last=key;
      paint=page.passages.filter(v=>v.a===p.room||v.b===p.room);
    }
    const items=[];
    for(const {x,z,w,rot,a,b} of paint){
      const dx=x-p.x,dz=z-p.z,h=w*.5;
      const u=Math.cos(rot),v=-Math.sin(rot);
      if(Math.max(Math.hypot(dx+h*u,dz+h*v),Math.hypot(dx-h*u,dz-h*v))>12.22)continue;
      items.push({x:round(dx),z:round(dz),vertical:Math.abs(v)>.5,
        dark:!page.seen.has(p.room===a?b:a)});
    }
    return items;
  }
  return update;
}

// Look at the chart at most twice a second. Estimate a sidestep
// by lining up with the pair of posts before attempting the crossing.
// Normal obstacle avoidance and the existing delayed cues still apply.
export function chartReader(s,seed,map) {
  const read=readInset(map);
  const state={glances:0,selections:0,openings:0};
  let previous=-1,goal;
  const stale=[];
  return {state,
    steer(v,task){
      if(goal){
        const signed=goal.sign*(goal.vertical?v.x-goal.x:v.z-goal.z);
        if(signed>1.32||v.time-goal.since>8.5){
          if(signed>1.32)state.openings++;
          stale.push({...goal,until:v.time+15});
          goal=null;
        }
      }
      if(v.time-previous>=.49){
        const options=read(s);
        state.glances++;
        previous=v.time;
        if(!goal&&v.time>1.6){
          let highest=-Infinity;
          for(const q of options){
            const x=q.x+v.x,z=q.z+v.z;
            if(stale.some(b=>b.until>v.time&&Math.hypot(x-b.x,z-b.z)<1.25))continue;
            const d=Math.hypot(q.x,q.z);
            const diff=Math.abs(angle(Math.atan2(q.x,-q.z)-v.yaw));
            if(diff>1.91||d<.9)continue;
            const score=(q.dark?12:0)-d*.47-diff*1.9+
              ((seed%2?1:-1)*Math.sign(q.x))*.14;
            if(score<highest)continue;
            highest=score;
            goal={x,z,since:v.time,vertical:q.vertical,sign:Math.sign(q.vertical?q.x:q.z)||1};
          }
          if(goal)state.selections++;
        }
      }
      if(!goal||task.use||task.walk<.1||v.targets.some(q=>q.gap<2.4&&q.type!=='door'))return task;
      const {x,z,vertical,sign}=goal;
      const dx=x-v.x,dz=z-v.z;
      const off=vertical?dz:dx,d=sign*(vertical?dx:dz);
      // Tall shelves and benches obscure the route. Approach the centre
      // line first and only then turn to cross the indicated opening.
      const across=sign*Math.max(.95,d+1.45);
      const lead=Math.abs(off)>1.37&&d>3.1?.1:1;
      const a=vertical?across*lead:off,b=vertical?off:across*lead;
      const yaw=Math.atan2(a,-b);
      const facing=angle(yaw-v.yaw);
      const target=v.threats[0];
      let gaze=yaw;
      if(target&&target.gap<18){
        gaze=angle(target.heading+clamp(angle(yaw-target.heading),-.62,.62));
      }
      const reach=v.paths.reduce((a,b)=>Math.abs(angle(b.heading-yaw))<Math.abs(angle(a.heading-yaw))?b:a);
      if(Math.abs(angle(reach.heading-yaw))<.22&&reach.gap<.67)return task;
      return {heading:gaze,go:yaw,pitch:-.061,walk:Math.abs(facing)>1.7?.48:1,run:task.run};
    }
  };
}
