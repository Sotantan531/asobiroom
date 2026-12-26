// The same constrained grip, nock, recoil and follow-through drive live
// practice, the player at a tournament, and both sides of a network duel.
import { smooth } from './engine.js?v=kyudo20261227';
import { prepareBow, sparePose } from './yatsugae.js?v=kyudo20261227';
import { FORWARD } from './gear.js?v=kyudo20261227';
import { toriyumi } from './toriyumi.js?v=kyudo20261227';
import { poseHuman } from './archers.js?v=kyudo20261227';
import { releaseForm } from './form.js?v=kyudo20261227';
import { letDown, lowering } from './shitsu.js?v=kyudo20261227';

export function poseShooter({ human, gear, pose, phase, kind, age, clock, blend, flight, quiet, step = 1 }) {
  const dropAge = flight?.fault ? clock - flight.releasedAt : 0;
  const lower = flight?.fault ? lowering(dropAge) : phase === 'aftermath' ? smooth((age - 1.05) / 1.05) : phase === 'review' ? 1 : 0;
  const p = flight?.fault ? letDown(human,pose,dropAge,lower) : phase === 'prep'
    ? prepareBow(human, pose, kind, age, pose.base.x, pose.base.y)
    : flight
      ? releaseForm(pose, flight, clock, lower, quiet, lower ? toriyumi(human) : undefined)
      : { ...pose, palm: pose.nock, alignment: pose.rotation, nocked: 1, snap: 0, bodyStretch: pose.stretch };
  gear.bow.position.copy(p.grip);
  gear.bow.quaternion.copy(p.rotation);
  gear.draw(p.stretch, p.snap, p.nocked);
  gear.fade(smooth((blend - 0.36) / 0.49));
  if (gear.spareArrow) gear.spareArrow.visible = false;
  if (!human.g.visible) return p;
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
  return p;
}
