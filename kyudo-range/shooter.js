// The same constrained grip, nock, recoil and follow-through drive live
// practice, the player at a tournament, and both sides of a network duel.
import { smooth } from './engine.js?v=20261224r1';
import { TEMPO } from './flight.js?v=20261224r1';
import { toriyumi, prepareBow } from './toriyumi.js?v=20261224r1';
import { poseHuman } from './archers.js?v=20261224r1';
import { releaseForm } from './form.js?v=20261224r1';

export function poseShooter({ human, gear, pose, phase, age, clock, blend, flight, quiet, step = 1 }) {
  const lower = phase === 'aftermath' ? smooth((age - 1.05) / 1.05) : phase === 'review' ? 1 : 0;
  const p = phase === 'prep'
    ? prepareBow(human, pose, age / TEMPO.prep, pose.base.x, pose.base.y)
    : flight
      ? releaseForm(pose, flight, clock, lower, quiet, lower ? toriyumi(human) : undefined)
      : { ...pose, palm: pose.nock, alignment: pose.rotation, nocked: 1, snap: 0, bodyStretch: pose.stretch };
  gear.bow.position.copy(p.grip);
  gear.bow.quaternion.copy(p.rotation);
  gear.draw(p.stretch, p.snap, p.nocked);
  gear.fade(smooth((blend - 0.36) / 0.49));
  if (!human.g.visible) return p;
  poseHuman(
    human, gear.bow, p.alignment, p.palm, clock, p.bodyStretch, lower,
    p.turn ?? 1, step, blend > 0.74, { phase, age, since: p.since, carry: p.carry ?? lower },
  );
  return p;
}
