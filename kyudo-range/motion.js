// Resolve a previously scheduled tachi state to a pose. No archer infers a
// turn from a neighbour, or advances its own draw while waiting off screen.
import { vec, smooth, clamp } from './engine.js?v=20261224r1';
import { ARROWS, TEMPO } from './flight.js?v=20261224r1';
import { anchorAlong } from './anchor.js?v=20261224r1';
import { launchStats } from './bows.js?v=20261224r1';
import { drawPath, releaseForm } from './form.js?v=20261224r1';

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
  // Nearly every visible member of a tachi is waiting. Their neutral bow
  // and hand targets depend only on stature. The body still breathes and
  // shifts its weight each frame, independently of this cached pose.
  if (phase === 'waiting') {
    if (actor.waitingPose?.scale !== actor.scale) {
      const neutral = drawPath({}, phase, 0, 0, 0, actor.scale);
      actor.waitingPose = {
        ...neutral, scale: actor.scale, arrow: false, turn: 0, step: 0,
        lower: 0, palm: neutral.nock, alignment: neutral.rotation,
        bodyStretch: neutral.stretch, motion: { phase },
      };
    }
    return actor.waitingPose;
  }
  const span = TEMPO[phase] || 1;
  const progress = clamp(motion?.progress ?? (motion?.age || 0) / span, 0, 1);
  const age = motion?.progress == null ? motion?.age || 0 : progress * span;
  const after = ['flight', 'aftermath', 'zanshin', 'lower', 'review'].includes(phase);
  const cfg = actor.person || {};
  const scale = actor.scale;
  let anchor;
  if (phase === 'hiki' || phase === 'kai' || after) {
    const dir = vec(direction?.x || 0, direction?.y ?? 0.008, direction?.z ?? -1);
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
      snap: motion.snap, base: { x: 0, y: 0.934 * (scale - 1) },
    }, t, lower, motion.reduced);
    return { ...p, lower, arrow: false, step: 1 - smooth((lower - 0.62) / 0.38), turn: 1, motion: { ...motion, since } };
  }
  const waiting = ['enter', 'done', 'exit'].includes(phase);
  const step = phase === 'prep' ? smooth(age / 0.65) : waiting ? 0 : 1;
  const turn = phase === 'prep' ? smooth((age - 0.3) / 1.1) : waiting ? 0 : 1;
  return {
    ...pose, arrow: !waiting, lower: 0, turn, step, motion,
    palm: pose.nock, alignment: pose.rotation, bodyStretch: pose.stretch,
  };
}
