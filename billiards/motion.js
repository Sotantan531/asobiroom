// The multiplayer worker runs BilliardsPhysics.update(1/180). Use the same
// clock locally, even when the browser paints faster or slower than 60 Hz.
import { Quaternion, Vector3, Euler } from './vendor/three.module.min.js';
import { R } from './physics.js?v=20261220';
import { pocketCenter } from './plan.js?v=20261220';

export const STEP = 1 / 180;
const STRIDE = 8,
  BALLS = 16,
  FREQUENCY = 60;
const empty = () =>
  Array.from({ length: BALLS }, (_, id) => ({
    id,
    x: 0,
    y: R,
    z: 0,
    rotation: new Quaternion(),
    visible: false,
    fall: null,
  }));
const spinAxis = new Vector3(),
  increment = new Quaternion(),
  turn = new Quaternion();
const lerp = (a, b, t) => a + (b - a) * t;
const firstPose = (item, id) =>
  item.rotation.setFromEuler(
    new Euler(-0.25 - (id % 3) * 0.095, (((id * 13) % 9) - 4) * 0.099, ((id % 5) - 2) * 0.145, 'YXZ'),
  );

export class ShotFilm {
  constructor() {
    this.live = empty();
    this.previous = empty();
    this.view = empty();
    // 22 s simulation limit, one starting frame and one final sample.
    this.frames = new Float32Array((22 * FREQUENCY + 2) * BALLS * STRIDE);
    this.reset();
  }
  reset() {
    this.ticks = 0;
    this.accumulator = 0;
    this.length = 0;
    this.contact = null;
    this.pots = [];
  }
  get time() {
    return this.ticks * STEP;
  }
  align(balls, newRack = false) {
    for (const v of this.live) {
      v.visible = false;
      v.fall = null;
    }
    for (const b of balls) {
      const item = this.live[b.id];
      item.visible = !b.pocketed;
      item.x = b.x;
      item.y = R;
      item.z = b.z;
      if (newRack) firstPose(item, b.id);
    }
  }
  begin(balls) {
    this.reset();
    this.align(balls);
    this.remember();
    this.capture();
  }
  collision(a, b, physics) {
    if (this.contact) return;
    const first = physics.find(a),
      second = physics.find(b);
    this.contact = {
      time: this.time,
      x: (first.x + second.x) / 2,
      z: (first.z + second.z) / 2,
      id: a === 0 ? b : a,
    };
  }
  pocket(id, index, physics) {
    const [x, z] = pocketCenter(index),
      ball = physics.find(id);
    const action = { id, index, time: this.time, x, z, fromX: ball.x, fromZ: ball.z };
    this.pots.push(action);
    this.live[id].fall = action;
  }
  advance(physics, seconds) {
    if (!physics.inShot) return false;
    this.accumulator += seconds;
    while (this.accumulator + 1e-10 >= STEP) {
      this.accumulator -= STEP;
      if (this.accumulator < STEP) this.remember();
      this.ticks++;
      const done = physics.update(STEP);
      for (const b of physics.balls) {
        const item = this.live[b.id];
        if (!item.visible) continue;
        let x = b.x,
          z = b.z;
        if (item.fall) {
          // The simulation already accepted the pocket. Continue only the
          // visual ball over the liner and down the throat under gravity.
          const f = item.fall,
            t = this.time - f.time;
          if (t > 0.215) {
            item.visible = false;
            continue;
          }
          const blend = 1 - Math.pow(1 - Math.min(1, t / 0.148), 2);
          x = lerp(f.fromX, f.x, blend);
          z = lerp(f.fromZ, f.z, blend);
          item.y = R - 9.81 * t * t;
        }
        const dx = x - item.x,
          dz = z - item.z,
          travel = Math.hypot(dx, dz);
        if (travel > 1e-8 || Math.abs(b.spinX) > 0.01) {
          // World rotation follows displacement. A sliding ball has not
          // yet picked up its full roll. Draw and follow remain visible.
          const d = (travel * (b.slipTime > 0 ? 0.36 : 1) + b.spinY * STEP) / R;
          spinAxis.set((dz / (travel || 1)) * d, (b.spinX * STEP) / R, (-dx / (travel || 1)) * d);
          const angle = spinAxis.length();
          if (angle > 1e-8)
            item.rotation
              .premultiply(increment.setFromAxisAngle(spinAxis.multiplyScalar(1 / angle), angle))
              .normalize();
        }
        item.x = x;
        item.z = z;
      }
      if (this.ticks % 3 === 0 || done) this.capture();
      if (done) return true;
    }
    return false;
  }
  remember() {
    for (const b of this.live) {
      const item = this.previous[b.id];
      item.visible = b.visible;
      item.x = b.x;
      item.y = b.y;
      item.z = b.z;
      item.rotation.copy(b.rotation);
    }
  }
  // Paint between adjacent clock ticks. Even 144 or 240 Hz screens
  // see continuous motion without extrapolating through a rail.
  interpolate() {
    const f = Math.max(0, Math.min(1, this.accumulator / STEP));
    for (const b of this.view) {
      const a = this.previous[b.id],
        c = this.live[b.id];
      b.visible = a.visible;
      b.x = lerp(a.x, c.x, f);
      b.y = lerp(a.y, c.y, f);
      b.z = lerp(a.z, c.z, f);
      b.rotation.copy(a.rotation).slerp(c.rotation, f);
    }
    return this.view;
  }
  capture() {
    let k = this.length * BALLS * STRIDE;
    for (const item of this.live) {
      const a = this.frames;
      a[k++] = item.visible ? 1 : 0;
      a[k++] = item.x;
      a[k++] = item.y;
      a[k++] = item.z;
      item.rotation.toArray(a, k);
      k += 4;
    }
    this.length++;
  }
  highlight() {
    if (this.length <= 1) return null;
    const hit = this.pots.findLast((p) => p.id !== 0) || this.pots.at(-1) || this.contact;
    if (!hit) return null;
    return { from: Math.max(0, hit.time - 0.92), to: Math.min(this.time, hit.time + 0.54), hit };
  }
  sample(time) {
    const f = Math.min(this.length - 1, Math.max(0, time * FREQUENCY));
    const start = Math.floor(f),
      mix = f - start,
      span = STRIDE * BALLS;
    let i = start * span,
      j = Math.min(start + 1, this.length - 1) * span;
    const a = this.frames;
    for (const b of this.view) {
      b.visible = !!a[i];
      b.x = lerp(a[i + 1], a[j + 1], mix);
      b.y = lerp(a[i + 2], a[j + 2], mix);
      b.z = lerp(a[i + 3], a[j + 3], mix);
      b.rotation
        .fromArray(a, i + 4)
        .slerp(turn.fromArray(a, j + 4), mix)
        .normalize();
      i += STRIDE;
      j += STRIDE;
    }
    return this.view;
  }
}
