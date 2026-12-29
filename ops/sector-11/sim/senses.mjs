// QA only. A deliberately restricted input to an exploration policy.
// No floor graph, destination list, internal enemy AI, random stream, or
// coordinates of concealed objects cross this boundary. Movement is sensed
// only as forward clearance within the *current* horizontal viewing angle.
import { createSpace } from '../../../sector-11/sim/space.js';
import { doorShape, gateShape, grilleShapes, alignGrille } from '../../../sector-11/sim/shapes.js';
import { PLAYER, distance, angle, facing, horizontal } from '../../../sector-11/sim/tuning.js';

export function senses(map,sim,aspect,ears) {
  const s = sim.state;
  const doors = s.doors.map(q=>doorShape(q));
  const gates = s.gates.map(q=>gateShape(q));
  const bars = s.gates.map(grilleShapes);
  const space=createSpace(map,[...doors,...gates,...bars.flat()]);
  let cue;
  const note = (kind,h) => {
    if (!ears || kind!=='stoneFoot') return;
    const p=s.player, eye=sim.camera(aspect), gap=distance(p,h);
    if(gap>9 || (gap>4 && sim.blocked(eye,{x:h.x,y:h.y+.2,z:h.z})))return;
    // Approximate stereo bearing, deliberately coarse and delayed. Drops
    // depth, identity, urgency beyond a near/far split, and vertical sign.
    const sector=Math.PI/4;
    const now={heading:Math.round(facing(p,h)/sector)*sector,near:gap<4.8,at:s.time+.24};
    if(!cue || cue.at<s.time-.18 || (now.near && !cue.near)) cue=now;
  };
  function observe() {
    s.doors.forEach((d,i)=>doorShape(d,d.angle,doors[i]));
    s.gates.forEach((g,i)=>alignGrille(bars[i],gateShape(g,g.progress,gates[i])));
    const p=s.player, eye=sim.camera(aspect);
    const extent=Math.tan(eye.fov*Math.PI/360);
    const horizon=Math.atan(extent*aspect)*.94;
    const view = q => {
      const gap = horizontal(eye,q), heading = facing(eye,q);
      const axis = angle(heading-eye.yaw);
      const pitch = Math.atan2(q.y-eye.y,gap);
      const z = gap*Math.cos(axis), x = gap*Math.sin(axis);
      const forward = z*Math.cos(eye.pitch)+(q.y-eye.y)*Math.sin(eye.pitch);
      const up = (q.y-eye.y)*Math.cos(eye.pitch)-z*Math.sin(eye.pitch);
      if(forward<eye.near || Math.abs(x)>forward*extent*aspect || Math.abs(up)>forward*extent) return null;
      if(sim.blocked(eye,q))return null;
      return {heading,pitch,gap};
    };
    const targets=[];
    for(const q of s.sites) {
      if(q.taken || distance(eye,q)>5.8)continue;
      const seen=view(q);
      if(seen)targets.push({...seen,type:q.type});
    }
    for(let i=0;i<s.doors.length;i++){
      const o=doors[i], d=s.doors[i];
      if(Math.abs(d.angle)>.1 || distance(eye,o)>5.8)continue;
      const side=((eye.x-o.x)*o.s+(eye.z-o.z)*o.c>0?1:-1)*(o.v+.01);
      const seen=view({x:o.x+o.s*side,y:o.y+1.27,z:o.z+o.c*side});
      if(seen)targets.push({...seen,type:'door'});
    }
    const threats=s.hunters.filter(h=>h.visible).map(h=>({
      heading:facing(p,h), gap:distance(p,h), pitch:Math.atan2(h.y+1.34-eye.y,horizontal(eye,h)),
    }));
    const paths=[];
    for(let j=-6;j<=6;j++) {
      const heading=angle(eye.yaw+horizon*j/6);
      const dx=.135*Math.sin(heading),dz=-.135*Math.cos(heading);
      let start=p, gap=0;
      for(let k=0;k<36;k++) {
        const end={};
        if(!space.probe(start,dx,dz,PLAYER,end))break;
        // Forbid using the clearance of an unseen corridor behind a panel.
        if(k%4===0 && sim.blocked(eye,{x:end.x,y:end.y+1.24,z:end.z}))break;
        gap+=.135; start=end;
      }
      paths.push({heading,gap});
    }
    const sound=cue && cue.at<s.time && cue.at>s.time-.65?cue:null;
    if(sound)cue=null;
    return {
      time:s.time, x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch, paths,targets,threats,sound,
      ready:s.dashWait===0, fast:s.fast, focus:s.focus && {type:s.focus.type,available:s.focus.available},
    };
  }
  return {observe,note};
}
