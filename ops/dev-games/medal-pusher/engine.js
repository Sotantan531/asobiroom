import { table } from './physics.js';
import { MAX } from './layout.js';
export const stride = 15;
const bytes = (MAX + 3) * stride * 4;
export const maxSteps = 6;
// A snapshot owns its buffer until the renderer returns it. Only the previous
// and current transforms cross the worker boundary, never contact manifolds.
export function engine(CANNON) {
  let world = null;
  const events = [],
    pending = [],
    pool = [];
  function emit(type, n, at) {
    events.push({ type, n, at });
  }
  function apply({ command, i, value }) {
    if (command === 'angle') world.angle(i, value);
    if (command === 'tap') world.drop(i);
    if (command === 'hold') world.launchers[i].held = value;
    if (command === 'fill') world.refill();
  }
  function frame() {
    const body = new Float32Array(pool.pop() || new ArrayBuffer(bytes));
    let count = 0;
    function write({ kind, b }, base) {
      const offset = stride * count++;
      body[offset] = base + kind;
      for (let i = 0; i < 2; i++) {
        const k = offset + 1 + i * 7,
          p = i ? b.position : b.previousPosition,
          q = i ? b.quaternion : b.previousQuaternion;
        body[k] = p.x;
        body[k + 1] = p.y;
        body[k + 2] = p.z;
        body[k + 3] = q.x;
        body[k + 4] = q.y;
        body[k + 5] = q.z;
        body[k + 6] = q.w;
      }
    }
    for (const coin of world.coins) write(coin, 0);
    for (const ball of world.balls) write(ball, 2);
    const s = world.slots;
    return {
      body,
      count,
      events: events.splice(0),
      info: world.summary(),
      full: world.full,
      rails: world.launchers.map((l) => ({ angle: l.angle, flight: l.flight?.t ?? -1, wait: l.cooldown })),
      slot: {
        queued: s.queued,
        waiting: s.waiting,
        active: s.active,
        reach: s.reach,
        style: s.style,
        stop: s.outcome,
        hold: s.hold,
        wheel: s.wheel ? { ...s.wheel } : null,
        digits: s.reels.map((r) => ({ a: r.a, done: r.done })),
      },
    };
  }
  return function run(request) {
    const { reset, steps, inputs, buffers } = request;
    for (const b of buffers) if (b.byteLength === bytes && pool.length < maxSteps * 3) pool.push(b);
    if (reset) {
      world?.dispose();
      events.length = pending.length = 0;
      world = table(CANNON, emit);
      return [frame()];
    }
    const frames = [];
    pending.push(...inputs);
    for (let n = 0; n < steps; n++) {
      while (pending.length && pending[0].at <= world.phase + 1e-7) apply(pending.shift());
      world.tick();
      frames.push(frame());
    }
    return frames;
  };
}
