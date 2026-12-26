// Resolve a previously scheduled tachi state to a pose. No archer infers a
// turn from a neighbour, or advances its own draw while waiting off screen.
import { vec, smooth, clamp } from './engine.js?v=kyudo20261227';
import { ARROWS, TEMPO } from './flight.js?v=kyudo20261227';
import { anchorAlong } from './anchor.js?v=kyudo20261227';
import { launchStats } from './bows.js?v=kyudo20261227';
import { toriyumi, residual, carryRoll } from './toriyumi.js?v=kyudo20261227';
import { prepareBow, prepTime } from './yatsugae.js?v=kyudo20261227';
import { drawPath, releaseForm } from './form.js?v=kyudo20261227';

function fromFraction(progress) {
  if (progress <= 0) return { phase: 'waiting', progress: 0 };
  if (progress < 0.21) return { phase: 'prep', progress: progress / 0.21 };
  if (progress < 0.48) return { phase: 'uchi', progress: (progress - 0.21) / 0.27 };
  if (progress < 1) return { phase: 'hiki', progress: (progress - 0.48) / 0.52 };
  return { phase: 'kai', progress: 1 };
}

export function poseFromMotion(actor, t, state) {
  let motion = state;
  // Legacy spectator recordings carry a normalized draw and release stamp.
  if (typeof state === 'number') {
    const since = t - actor.releasedAt;
    motion = since >= 0 && since < 1.72
      ? { phase: since > 0.85 ? 'lower' : 'zanshin', since, progress: (since - 0.85) / 0.82 }
      : fromFraction(state);
  }
  const { phase = 'waiting', direction, sway } = motion || {};
  if (['waiting', 'enter', 'exit', 'done'].includes(phase)) {
    const arrow = (phase === 'enter' || phase === 'waiting') && motion?.kind !== 'empty' && motion?.hasArrow !== false;
    const rest=toriyumi(actor);
    const angle=motion.row%4?residual(actor.person,motion.priorTurn):0;
    return { ...rest, rotation:angle?carryRoll(rest,angle):rest.rotation, motion: { ...motion, carry: 1 }, step: motion?.step ?? 1, arrow };
  }
  const span = phase === 'prep' ? prepTime(motion.kind) : TEMPO[phase] || 1;
  const progress = clamp(motion?.progress ?? (motion?.age || 0) / span, 0, 1);
  const age = motion?.progress == null ? motion?.age || 0 : progress * span;
  const after = ['flight', 'aftermath', 'zanshin', 'lower', 'review'].includes(phase);
  const cfg = actor.person || {};
  const scale = actor.scale;
  let anchor;
  if (phase === 'hiki' || phase === 'kai' || after) {
    const dir = vec(direction?.x || 0, direction?.y ?? 0.008, direction?.z ?? -1);
    // Shot directions are in world space but the actor group already
    // turns from its lane toward the common target.
    if (direction && actor.g.rotation.y) dir.applyAxisAngle(vec(0,1,0),-actor.g.rotation.y);
    dir.x += sway?.x || 0;
    dir.y += sway?.y || 0;
    anchor = anchorAlong(dir.normalize(), 0, 0, scale);
  }
  const pose = drawPath(cfg, after ? 'kai' : phase, age, 0, 0, scale, anchor);
  if (after) {
    const since = Math.max(0, motion.since ?? (phase === 'lower' ? 0.85 + progress * 0.82 : t - actor.releasedAt));
    const lower = phase === 'review' ? 1 : phase === 'lower' ? smooth(progress) : 0;
    pose.load = launchStats(cfg, ARROWS[cfg.arrow] || ARROWS.dural, pose.stretch);
    const p = releaseForm(pose, {
      releasedAt: t - since, shot: motion.shot, turn: motion.turn,
      snap: motion.snap, base: { x: 0, y: 0 },
    }, t, lower, motion.reduced, toriyumi(actor));
    return { ...p, lower, arrow: false, step: 1, turn: 1, motion: { ...motion, since, carry: lower } };
  }
  if (phase === 'prep') {
    const p = prepareBow(actor, pose, motion.kind, age,0,0,motion);
    return { ...p, arrow: true, lower: 0, step: 1, motion: { ...motion, ...p.hands } };
  }
  return {
    ...pose, arrow: true, lower: 0, turn: 1, step: 1, motion,
    palm: pose.nock, alignment: pose.rotation, bodyStretch: pose.stretch,
  };
}
