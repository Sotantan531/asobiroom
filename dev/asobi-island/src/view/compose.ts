import { Vector3, MathUtils } from 'three';
import type { Match } from '../game/state';
type Shot = { eye: Vector3; target: Vector3; fov: number };
const up = new Vector3(0, 1, 0);

// Fit nearby rivals on horizontal displays without moving anyone off their
// tile. Prefer the existing staged composition and a small change of angle
// before zooming out. Ignore racers around a distant bend.
export function composeCrew(view: Shot, s: Match, spots: Vector3[], aspect: number, peers?: number[]) {
  if (peers) peers.length = 0;
  const n = s.players[s.active].pos;
  if (n === 0 || n >= 71 || aspect < 1.38) return 1;
  const focus = spots[n];
  const party = s.players.filter(
    (p) => p.pos !== n && Math.abs(p.pos - n) <= (n < 20 ? 4 : 2) && spots[p.pos].distanceTo(focus) < 18.5,
  );
  if (!party.length) return 1;
  const tangent = Math.tan(MathUtils.degToRad(view.fov * 0.5)),
    off = view.eye.clone().sub(view.target);
  const back = new Vector3(),
    right = new Vector3(),
    pos = new Vector3(),
    eye = new Vector3();
  let best = Infinity,
    yaw = 0,
    widen = 1;
  // Long shorelines allow a wider arc. In the gorge stay on the near side
  // of the bridge, in front of the cave and the cables.
  const range = n >= 4 && n < 20 ? 8 : 3;
  for (let j = -range; j <= range; j++) {
    const a = j * 0.06;
    back.copy(off).applyAxisAngle(up, a);
    eye.copy(view.target).add(back);
    back.normalize();
    right.crossVectors(up, back).normalize();
    let width = 1;
    for (const p of party) {
      pos.copy(spots[p.pos]).sub(eye);
      pos.y += 2.24;
      const distance = -pos.dot(back);
      width = Math.max(width, (Math.abs(pos.dot(right)) + 1.87) / (Math.max(distance, 1) * tangent * aspect));
    }
    const cost = width + Math.abs(a) * 0.23;
    if (cost < best) {
      best = cost;
      yaw = a;
      widen = width;
    }
  }
  if (widen > 1.32) return 1;
  if (peers) for (const { pos } of party) if (!peers.includes(pos)) peers.push(pos);
  const lens = Math.min(widen, 1.235);
  view.eye.copy(off).applyAxisAngle(up, yaw).add(view.target);
  view.fov = MathUtils.radToDeg(Math.atan(tangent * lens)) * 2;
  view.target.y += (lens - 1) * 2.23;
  return lens;
}
