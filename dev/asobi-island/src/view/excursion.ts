import { Vector3, MathUtils } from 'three';
import type { Motion } from '../contracts';
import { cap } from '../game/random';
import type { Travel } from '../game/state';
import { moveDuration } from '../game/timing';
import { boardCurve } from '../world';
export const smooth = (n: number, low = 0, high = 1) => MathUtils.smoothstep(n, low, high);
export const yawTo = (a: Vector3, b: Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
export const rotateTo = (x: number, y: number, t: number) =>
  x + t * Math.atan2(Math.sin(y - x), Math.cos(y - x));
export const heroSize = 2.4;
export function locate(spots: Vector3[], mv: Travel, elapsed: number) {
  const { via, from, to } = mv,
    length = moveDuration(mv);
  const start = spots[from],
    goal = spots[to],
    u = cap(elapsed / length, 0, 1);
  let t = u;
  if (via !== 'step') t = smooth(u);
  else {
    // Only ease the ends. The stride is continuous across intermediate tiles.
    const e = 0.105;
    t = (u < e ? (0.5 * u * u) / e : u > 1 - e ? 1 - e - (0.5 * (1 - u) * (1 - u)) / e : u - e * 0.5) / (1 - e);
  }
  let dir = yawTo(start, goal),
    n = from;
  let action: Motion = 'run',
    phase = elapsed;
  const foot = new Vector3().lerpVectors(start, goal, t);
  const arc = 4 * t * (1 - t);
  let height = 0,
    scale = 1;
  if (from !== to) {
    if (via === 'step') {
      let walked = 0,
        weight = 0;
      const segments = [];
      let index = from;
      for (; index < to; index++) {
        const len = spots[index].distanceTo(spots[index + 1]);
        weight += len;
        segments.push(len);
      }
      if (segments.length) {
        const dist = t * weight;
        index = 0;
        while (index < segments.length - 1 && walked + segments[index] < dist) walked += segments[index++];
        n = from + index;
        const frac = cap((dist - walked) / segments[index], 0, 1);
        foot.copy(boardCurve(spots, n, frac));
        dir = yawTo(
          boardCurve(spots, n, Math.max(0, frac - 0.12)),
          boardCurve(spots, n, Math.min(1, frac + 0.12)),
        );
        n += Number(frac >= 0.5);
        phase = dist / (heroSize * 2.8);
      }
    } else {
      n = t > 0.5 ? to : from;
      switch (via) {
        case 'dolphin':
          foot.z += arc * 11.5;
          foot.y = MathUtils.lerp(foot.y, 0.17 + 0.55 * Math.sin(3 * Math.PI * t), Math.pow(arc, 0.29));
          height = 1.46 + 0.5 * Math.sin(t * Math.PI * 5);
          dir = Math.atan2(goal.x - start.x, goal.z - start.z + 46 * (1 - 2 * t));
          action = 'ride';
          break;
        case 'portal':
          action = 'surprise';
          scale = cap(Math.abs(t - 0.5) * 3, 0.005, 1);
          height = 3 * arc;
          dir += Math.PI * 4 * u;
          break;
        case 'vine':
          foot.x += 4 * arc;
          foot.z += 2 * arc;
          height = 6.4 * arc;
          action = 'jump';
          break;
        case 'slide':
        case 'slip':
          height = 1.1 * arc;
          action = 'trip';
          break;
        case 'fly':
          height = 5.1 * arc;
          action = 'jump';
          break;
        case 'spring':
          height = 10.5 * arc;
          action = 'jump';
          break;
        case 'fall':
          height = 2.9 * arc;
          action = 'fall';
          break;
        case 'cart':
          height = 1.32;
          foot.x += arc * 5;
          foot.z -= arc * 2.5;
          action = 'ride';
          break;
      }
    }
  }
  if (u === 1) {
    n = to;
    foot.copy(goal);
    height = 0;
    action = via === 'step' ? 'stop' : 'land';
    phase = elapsed - length;
  }
  return { u, t, foot, n, height, action, phase, dir, scale };
}
