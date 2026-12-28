// The same constrained grip, nock, recoil and follow-through drive live
// practice, the player at a tournament, and both sides of a network duel.
import { formFor } from './shooting-profile.js?v=kyudo20261229';
import { T,vec,smooth } from './engine.js?v=kyudo20261229';
import { prepareBow, poseArrows } from './yatsugae.js?v=kyudo20261229';
import { FORWARD } from './gear.js?v=kyudo20261229';
import { toriyumi } from './toriyumi.js?v=kyudo20261229';
import { poseHuman } from './archers.js?v=kyudo20261229';
import { releaseForm } from './form.js?v=kyudo20261229';
import { letDown, lowering } from './shitsu.js?v=kyudo20261229';

const axis=vec(0,1,0);
// The reference points in pose are in world space. Work in the lane
// frame for the entire hand-off and release, then take the gear back
// to world space. Never rotate an already computed projectile.
function rotatePose(p,origin,turn){
  const copy={...p};
  for(const key of ['nock','grip','palm','origin']) if(p[key])
    copy[key]=p[key].clone().sub(origin).applyQuaternion(turn).add(origin);
  if(p.dir)copy.dir=p.dir.clone().applyQuaternion(turn);
  for(const key of ['rotation','alignment']) if(p[key])copy[key]=p[key].clone().premultiply(turn);
  return copy;
}
export function poseShooter({ human, gear, pose, phase, kind, age, clock, blend, flight, quiet, row, goal, priorTurn, entry, step = 1, yaw=pose.yaw||0 }) {
  const turn=yaw ? new T.Quaternion().setFromAxisAngle(axis,-yaw) : null;
  human.g.rotation.y=yaw;
  if(turn) pose=rotatePose(pose,human.g.position,turn);
  const dropAge = flight?.fault ? clock - flight.releasedAt : 0;
  const f=formFor(human.person);
  const start=1.05+.16*f.linger;
  const t=Math.max(0,Math.min(1,(age-start)/(2.1-start)));
  const lower = flight?.fault ? lowering(dropAge) : phase === 'aftermath'
    ? smooth(t+.35*f.lower*t*(1-t)) : phase === 'review' ? 1 : 0;
  const entering=phase==='enter';
  const p = entering ? {...toriyumi(human)} : flight?.fault ? letDown(human,pose,dropAge,lower) : phase === 'prep'
    ? prepareBow(human, pose, kind, age, pose.base.x, pose.base.y,{row,goal,priorTurn})
    : flight
      ? releaseForm(pose, flight, clock, lower, quiet, lower ? toriyumi(human) : undefined)
      : { ...pose, palm: pose.nock, alignment: pose.rotation, nocked: 1, snap: 0, bodyStretch: pose.stretch };
  if (entering) {
    for(const key of ['grip','palm','nock'])p[key]=p[key].clone().add(human.g.position);
  }
  // Keep the palm fixed in space as a few millimetres of grip leather
  // slip down through it after the arrow has left the string.
  gear.bow.position.copy(p.grip);
  gear.bow.quaternion.copy(p.rotation);
  gear.draw(p.stretch, p.snap, p.nocked);
  gear.fade(smooth((blend - 0.36) / 0.49));
  const extras=gear.reserves||[];
  for(const o of extras)o.visible=false;
  if (gear.spareArrow) gear.spareArrow.visible = false;
  if (human.g.visible) {
    const motion = { ...entry, phase, kind, row, goal, age, priorTurn, since: p.since,
      carry: entering?1:lower, ...p.hands };
    poseHuman(human, gear.bow, p.alignment, p.palm, clock, p.bodyStretch, lower,
      p.turn ?? 1, step, blend > .74, motion);
    const loaded=!flight;
    poseArrows(human,{arrow:loaded,dir:p.dir,nock:loaded?p.nock.clone().sub(human.g.position):null},motion,lower);
    const current=human.shaft;
    if(loaded && current.visible){
      p.nock=current.position.clone().add(human.g.position);
      p.dir=FORWARD.clone().applyQuaternion(current.quaternion);
    }
    // Every non-flying shaft has an independent local transform. The
    // GPU batch takes its world matrix, just as for an instanced teammate.
    let n=0;
    for(const node of human.quiver){
      if(!node.visible || node===current || blend>.74) continue;
      const out=node===human.spare && kind==='haya'?gear.spareArrow:extras[n++];
      if(!out)continue;
      out.owner=human.g;
      out.visible=true;
      out.otoya=node.userData.kind==='otoya';
      out.position.copy(node.position).applyQuaternion(human.g.quaternion).add(human.g.position);
      out.quaternion.copy(human.g.quaternion).multiply(node.quaternion);
    }
  }
  let world=p;
  if(turn){
    turn.invert();
    world=rotatePose(p,human.g.position,turn);
    gear.bow.position.copy(world.grip);
    gear.bow.quaternion.copy(world.rotation);
  }
  if(p.slide) gear.bow.translateY(-p.slide);
  return world;
}
