// Sample rigid poses at 120 Hz. Keep the contact window even if the
// pendulum takes several seconds to establish a legal catch.
const rate = 120,
  frames = 181,
  stride = 8;
const mix = (a, b, s) => a + (b - a) * s;
export class Clip {
  constructor() {
    this.data = new Float32Array(frames * stride);
    this.reset();
  }
  reset() {
    this.tick = 0;
    this.count = 0;
    this.hit = null;
  }
  contact() {
    if (this.hit === null) this.hit = this.count - 1;
  }
  capture(body, rodX) {
    if (this.tick++ % 4 || (this.hit !== null && this.count - this.hit > 90)) return;
    const p = body.position,
      q = body.quaternion,
      d = this.data;
    let k = (this.count++ % frames) * stride;
    d[k++] = p.x;
    d[k++] = p.y;
    d[k++] = p.z;
    d[k++] = q.x;
    d[k++] = q.y;
    d[k++] = q.z;
    d[k++] = q.w;
    d[k] = rodX;
  }
  get duration() {
    return Math.min(this.count - 1, frames - 1) / rate;
  }
  get contactTime() {
    return (this.hit - Math.max(0, this.count - frames)) / rate;
  }
  sample(seconds) {
    const f = Math.max(0, Math.min(this.duration, seconds)) * rate + Math.max(0, this.count - frames);
    const a = Math.floor(f),
      u = f - a;
    const i = (a % frames) * stride,
      j = (Math.min(a + 1, this.count - 1) % frames) * stride,
      d = this.data;
    const sign =
      d[i + 3] * d[j + 3] + d[i + 4] * d[j + 4] + d[i + 5] * d[j + 5] + d[i + 6] * d[j + 6] < 0 ? -1 : 1;
    const x = mix(d[i + 3], d[j + 3] * sign, u),
      y = mix(d[i + 4], d[j + 4] * sign, u);
    const z = mix(d[i + 5], d[j + 5] * sign, u),
      w = mix(d[i + 6], d[j + 6] * sign, u);
    const length = Math.hypot(x, y, z, w) || 1;
    return {
      position: { x: mix(d[i], d[j], u), y: mix(d[i + 1], d[j + 1], u), z: mix(d[i + 2], d[j + 2], u) },
      quaternion: { x: x / length, y: y / length, z: z / length, w: w / length },
      rodX: mix(d[i + 7], d[j + 7], u),
    };
  }
  playback(ms, offset, rod) {
    if (ms >= 1990) return null;
    // Use the actual 120 Hz recording, including rotation and rack travel.
    // Briefly hold the frame at first contact, then let the swing play out.
    const approach = 1 - Math.min(1, ms / 780);
    const elapsed =
      ms < 780
        ? -0.226 * (0.44 * approach + 0.56 * approach * approach)
        : ms < 895
          ? 0
          : 0.475 * Math.pow((ms - 895) / 1095, 1.35);
    const pose = this.sample(this.contactTime + elapsed);
    const point = { x: pose.rodX + offset, y: rod.y, z: rod.z };
    return { pose, point, phase: Math.min(1, ms / 1990), hit: ms >= 780 };
  }
}
