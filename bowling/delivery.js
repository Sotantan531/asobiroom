import { PIN_Z } from './physics.js?v=20261220';

export const tick = 1 / 120;
const clamp = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, f) => a + (b - a) * f;
const body = () => ({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, visible: false, down: false });
const poses = () => Array.from({ length: 11 }, body);
const stride = 9;

function pose(dest, b, alpha, visible, down = false) {
  dest.visible = visible;
  dest.down = down;
  if (!visible) return;
  const p = b.position,
    q = b.quaternion;
  const from = b.previousPosition,
    r = b.previousQuaternion;
  dest.x = lerp(from.x, p.x, alpha);
  dest.y = lerp(from.y, p.y, alpha);
  dest.z = lerp(from.z, p.z, alpha);
  const w = r.x * q.x + r.y * q.y + r.z * q.z + r.w * q.w < 0 ? -1 : 1;
  dest.qx = lerp(r.x, q.x * w, alpha);
  dest.qy = lerp(r.y, q.y * w, alpha);
  dest.qz = lerp(r.z, q.z * w, alpha);
  dest.qw = lerp(r.w, q.w * w, alpha);
  const s = 1 / Math.hypot(dest.qx, dest.qy, dest.qz, dest.qw);
  dest.qx *= s;
  dest.qy *= s;
  dest.qz *= s;
  dest.qw *= s;
}
export class Delivery {
  constructor() {
    this.live = poses();
    this.clip = poses();
    // Four seconds by the pin deck. Replays never step a second world.
    this.record = new Float32Array(241 * 11 * stride);
    this.reset();
  }
  reset() {
    this.acc = 0;
    this.step = 0;
    this.length = 0;
    this.hit = null;
    this.freeze = 0;
    this.gutterEntry = null;
    this.started = false;
  }
  align(p, alpha = 1) {
    const ball = this.live[0];
    pose(ball, p.ball, alpha, !!p.ball);
    if (this.gutterEntry && ball.visible) {
      const f = clamp((p.elapsed - this.gutterEntry.time) / 0.105);
      ball.x = lerp(this.gutterEntry.x, ball.x, f * (2 - f));
    }
    for (const pin of p.pins) pose(this.live[pin.id], pin.body, alpha, !pin.removed, pin.fallen);
    return this.live;
  }
  // Vary only the conversion between presentation and simulation time.
  // The solver, stop thresholds and pinfall tests all run at 120 Hz.
  advance(p, dt, reduced, onHit, onDown) {
    this.acc += dt;
    let cost = tick;
    while (p.active) {
      if (this.freeze > 0) {
        const held = Math.min(this.freeze, this.acc);
        this.acc -= held;
        this.freeze -= held;
      }
      const age = this.hit ? p.elapsed - this.hit.time : -1;
      const speed = reduced || age < 0 ? 1 : 0.34 + 0.66 * clamp((age - 0.073) / 0.222);
      cost = tick / speed;
      if (this.acc + 1e-10 < cost) break;
      this.acc -= cost;
      this.step++;
      const x = p.ball.position.x;
      p.step(tick);
      if (!this.gutterEntry && p.gutter) this.gutterEntry = { time: p.elapsed, x };
      if (!this.hit && p.impactStrength > 0) {
        this.hit = {
          time: p.elapsed,
          x: p.ball.position.x,
          z: p.ball.position.z,
          strength: p.impactStrength,
          sample: this.length,
        };
        if (!reduced) this.freeze = 0.038;
        onHit(this.hit);
      }
      for (const pin of p.pins)
        if (!pin.removed && pin.fallen && !this.live[pin.id].down) {
          this.live[pin.id].down = true;
          onDown(pin.id, pin.body.position);
        }
      if (!this.started && p.ball.position.z < PIN_Z + 2.35) this.started = true;
      if (this.started && this.step % 2 === 0 && this.length < 241) this.capture(this.align(p));
    }
    this.align(p, p.active ? clamp(this.acc / cost) : 1);
    return !p.active;
  }
  capture(array) {
    let k = this.length * 11 * stride;
    for (const v of array) {
      const r = this.record;
      r[k++] = v.visible ? 1 : 0;
      r[k++] = v.down ? 1 : 0;
      r[k++] = v.x;
      r[k++] = v.y;
      r[k++] = v.z;
      r[k++] = v.qx;
      r[k++] = v.qy;
      r[k++] = v.qz;
      r[k++] = v.qw;
    }
    this.length++;
  }
  sample(time) {
    const f = Math.max(0, Math.min(this.length - 1, time * 60));
    let i = Math.floor(f) * 11 * stride,
      j = Math.min(this.length - 1, Math.floor(f) + 1) * 11 * stride;
    const r = this.record,
      blend = f - Math.floor(f);
    for (const b of this.clip) {
      b.visible = !!r[i];
      b.down = !!r[i + 1];
      b.x = lerp(r[i + 2], r[j + 2], blend);
      b.y = lerp(r[i + 3], r[j + 3], blend);
      b.z = lerp(r[i + 4], r[j + 4], blend);
      const sign =
        r[i + 5] * r[j + 5] + r[i + 6] * r[j + 6] + r[i + 7] * r[j + 7] + r[i + 8] * r[j + 8] < 0 ? -1 : 1;
      b.qx = lerp(r[i + 5], sign * r[j + 5], blend);
      b.qy = lerp(r[i + 6], sign * r[j + 6], blend);
      b.qz = lerp(r[i + 7], sign * r[j + 7], blend);
      b.qw = lerp(r[i + 8], sign * r[j + 8], blend);
      const n = Math.hypot(b.qx, b.qy, b.qz, b.qw) || 1;
      b.qx /= n;
      b.qy /= n;
      b.qz /= n;
      b.qw /= n;
      i += stride;
      j += stride;
    }
    return this.clip;
  }
}
