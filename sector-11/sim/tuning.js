// Metres, seconds, radians. The movement and range curves are taken from
// sector-01/layout.js. Avoid loading the garden and its graph in this game.
export const HZ = 60, DT = 1 / HZ;
export const WALK = 2.4, DASH = 4.5;
export const PLAYER = Object.freeze({ r: 0.235, height: 1.76, eye: 1.62 });
export const STATUE = Object.freeze({ r: 0.428, height: 2.005 });
export const NAV = Object.freeze({ r: 0.443, height: STATUE.height, step: 0.28 });
export const REACH = Object.freeze({ contact: 0.4, attack: 0.52, use: 1.9, exit: 1.35 });
export const LEVELS = Object.freeze({
  easy:      { releaseTicks: 14, dash: 3, recovery: 4, near: 1.9, far: 2.9, start: 3, end: 10, memory: 3, flank: 0.55, notice: 9, observe: 0.85, rounds: 3 },
  normal:    { releaseTicks: 5, dash: 3, recovery: 6, near: 2.4, far: 3.5, start: 2, end: 8, memory: 5, flank: 1, notice: 13, observe: 0.52, rounds: 2 },
  hard:      { releaseTicks: 5, dash: 3, recovery: 6, near: 2.4, far: 3.5, start: 2, end: 8, memory: 8, flank: 1.35, notice: 20, observe: 0.23, rounds: 1 },
  nightmare: { releaseTicks: 5, dash: 2.5, recovery: 7, near: 2.4, far: 4.15, start: 1.25, end: 6.5, memory: 12, flank: 1.6, notice: 28, observe: 0, rounds: 0 },
});
export const MECHANISM = Object.freeze({
  swing: Math.PI / 2, crack: 0.24, speed: 2.35, acceleration: 13,
  jam: 0.16, yieldTime: 0.65,
  lever: 2.4, altar: 3.25, seal: 3.8, click: 0.51, bell: 40, lure: 14,
});
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = t => t * t * (3 - 2 * t);
export const angle = x => Math.atan2(Math.sin(x), Math.cos(x));
export const facing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
export const horizontal = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function enemySpeed(gap, spec) {
  return spec.near + (spec.far - spec.near) * smooth(clamp((gap - spec.start) / (spec.end - spec.start)));
}

// Each system gets its own stream. Sound options, draw rate or a new piece
// of scenery must not change where a seed puts its five fragments.
export function randomStream(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Settle elapsed time with the old controls before a press, release or turn,
// as in sector-01. Long interruptions pause, they do not advance the chase.
export function ticker(step, interrupted) {
  let last = 0, debt = 0;
  return {
    start(now) {
      last = now;
      debt = 0;
    },
    advance(now) {
      const delta = now - last;
      if (!(delta > 0) || !Number.isFinite(delta)) return;
      last = now;
      if (delta > 3000) {
        debt = 0;
        interrupted();
        return;
      }
      debt += delta * HZ;
      while (debt >= 1000 - 1e-7) {
        debt -= 1000;
        if (step() === false) {
          debt = 0;
          return;
        }
      }
    },
  };
}
