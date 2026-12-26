// The same constrained grip, nock, recoil and follow-through drive live
// practice, the player at a tournament, and both sides of a network duel.
import { formFor } from './shooting-profile.js?v=kyudo20261227';
import { T,vec,smooth } from './engine.js?v=kyudo20261227';
import { prepareBow, sparePose } from './yatsugae.js?v=kyudo20261227';
import { FORWARD } from './gear.js?v=kyudo20261227';
import { toriyumi } from './toriyumi.js?v=kyudo20261227';
import { poseHuman } from './archers.js?v=kyudo20261227';
import { releaseForm } from './form.js?v=kyudo20261227';
import { letDown, lowering } from './shitsu.js?v=kyudo20261227';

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
export function poseShooter({ human, gear, pose, phase, kind, age, clock, blend, flight, quiet, step = 1, yaw=pose.yaw||0 }) {
  const turn=yaw ? new T.Quaternion().setFromAxisAngle(axis,-yaw) : null;
  human.g.rotation.y=yaw;
  if(turn) pose=rotatePose(pose,human.g.position,turn);
  const dropAge = flight?.fault ? clock - flight.releasedAt : 0;
  const f=formFor(human.person);
  const start=1.05+.16*f.linger;
  const t=Math.max(0,Math.min(1,(age-start)/(2.1-start)));
  const lower = flight?.fault ? lowering(dropAge) : phase === 'aftermath'
    ? smooth(t+.35*f.lower*t*(1-t)) : phase === 'review' ? 1 : 0;
  const p = flight?.fault ? letDown(human,pose,dropAge,lower) : phase === 'prep'
    ? prepareBow(human, pose, kind, age, pose.base.x, pose.base.y)
    : flight
      ? releaseForm(pose, flight, clock, lower, quiet, lower ? toriyumi(human) : undefined)
      : { ...pose, palm: pose.nock, alignment: pose.rotation, nocked: 1, snap: 0, bodyStretch: pose.stretch };
  // Keep the palm fixed in space as a few millimetres of grip leather
  // slip down through it after the arrow has left the string.
  gear.bow.position.copy(p.grip);
  gear.bow.quaternion.copy(p.rotation);
  gear.draw(p.stretch, p.snap, p.nocked);
  gear.fade(smooth((blend - 0.36) / 0.49));
  if (gear.spareArrow) gear.spareArrow.visible = false;
  if (human.g.visible) {
    const motion = { phase, kind, age, since: p.since, carry: lower, ...p.hands };
    poseHuman(
      human, gear.bow, p.alignment, p.palm, clock, p.bodyStretch, lower,
      p.turn ?? 1, step, blend > 0.74, motion,
    );
    if (gear.spareArrow && blend <= 0.74) {
      const spare = sparePose(human, motion, lower);
      if (spare) {
        gear.spareArrow.visible = true;
        gear.spareArrow.position.copy(spare.nock).add(human.g.position);
        gear.spareArrow.quaternion.setFromUnitVectors(FORWARD, spare.dir);
      }
    }
  }
  let world=p;
  if(turn){
    turn.invert();
    world=rotatePose(p,human.g.position,turn);
    gear.bow.position.copy(world.grip);
    gear.bow.quaternion.copy(world.rotation);
    if(gear.spareArrow?.visible) {
      gear.spareArrow.position.sub(human.g.position).applyQuaternion(turn).add(human.g.position);
      gear.spareArrow.quaternion.premultiply(turn);
    }
  }
  if(p.slide) gear.bow.translateY(-p.slide);
  return world;
}
