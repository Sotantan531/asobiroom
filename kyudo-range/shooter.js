// The same constrained grip, nock, recoil and follow-through drive live
// practice, the player at a tournament, and both sides of a network duel.
import { smooth } from './engine.js?v=20261224r1';
import { poseHuman } from './archers.js?v=20261224r1';
import { releaseForm } from './form.js?v=20261224r1';

export function poseShooter({ human, gear, pose, phase, age, clock, blend, flight, quiet }) {
  const lower = phase === 'aftermath' ? smooth((age - 1.05) / 1.05) : phase === 'review' ? 1 : 0;
  const p = flight
    ? releaseForm(pose, flight, clock, lower, quiet)
    : { ...pose, palm: pose.nock, alignment: pose.rotation, nocked: 1, snap: 0, bodyStretch: pose.stretch };
  gear.bow.position.copy(p.grip);
  gear.bow.quaternion.copy(p.rotation);
  gear.draw(p.stretch, p.snap, p.nocked);
  gear.fade(smooth((blend - 0.36) / 0.49));
  if (!human.g.visible) return;
  const step = phase === 'prep' ? smooth(age / 0.65) : 1;
  const turn = phase === 'prep' ? smooth((age - 0.3) / 1.1) : 1;
  poseHuman(
    human, gear.bow, p.alignment, p.palm, clock, p.bodyStretch, lower,
    turn, step, blend > 0.74, { phase, age, since: p.since },
  );
}
