import { SPEC, BALL_R } from './physics.js?v=20261220';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const shot = (key, eye, look, fov) => ({ key, eye, look, fov });

function shotFor(data, aspect) {
  const { state, opts, x, pose, replay } = data;
  const ball = pose[0],
    narrow = aspect < 0.84;
  const offset = data.lane * SPEC.lanePitch;
  const at = (x, y, z) => [x + offset, y, z];
  if (state === 'menu') {
    const dist = Math.max(0.79, 0.745 / aspect);
    return shot('menu', [0.055, 0.262, dist + 0.42], [0, 0.222, 0.42], 37);
  }
  if (replay) {
    const side = replay.x < 0 ? -1 : 1;
    const dist = Math.max(1, 0.98 / aspect);
    return shot('replay', at(-side * 0.66, 0.291, -18.61 + 1.72 * dist), at(0, 0.145, -18.62), 41);
  }
  if (state === 'returning') return shot('return', [0.52, 0.53, 3.93], [0.95, 0.225, 2.513], 45);
  if (['machine', 'settling', 'ended'].includes(state)) {
    return shot('deck', at(0.34, 0.55, -18.58 + 1.84 * Math.max(1, 0.99 / aspect)), at(0, 0.293, -18.64), 47);
  }
  if (state === 'rolling' && opts.camera === 'wide')
    return shot('wide', at(narrow ? 0.48 : 1.21, 3.06, 3.2), at(0, 0.01, -4), 59);
  if (state === 'rolling' && opts.camera === 'follow' && ball.visible) {
    const distance = data.distance;
    const lead = ease(clamp(distance / 3.4, 0, 1));
    const focus = ease(clamp((distance - 12) / 6.1, 0, 1));
    const d = Math.max(1, 0.94 / aspect);
    const easeStop = -18.655 + 1.96 * d;
    // Ease into a dolly stop independently of the ball reversing or
    // travelling behind the pins. No oscillation when a body rebounds.
    const travel = Math.min(data.distance, 18.3);
    const z = mix(1.236 - travel + lead * 0.6, easeStop, focus);
    const targetX = clamp(ball.x, -0.65, 0.65);
    return shot(
      'follow',
      at(mix(targetX * 0.54, 0.105, focus), mix(0.491 + 0.16 * lead, 0.352, focus), z),
      at(mix(targetX * 0.33, 0, focus), mix(0.09, 0.15, focus), mix(z - 4.31, -18.65, focus)),
      mix(51, 42, focus),
    );
  }
  const dist = Math.max(1, 0.82 / aspect);
  return shot('stance', at(x * 0.54, 0.491, 1.235 * dist), at(x * 0.26, 0.115, -4.25 * dist), 51);
}

export class CameraRig {
  constructor() {
    this.resize(1, 1);
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    this.current = null;
  }
  update(data, dt) {
    const desired = shotFor(data, this.w / this.h);
    const cut = !this.current || this.current.key !== desired.key;
    let moving = false;
    if (cut || data.reduced || desired.key === 'follow') this.current = desired;
    else {
      const k = 1 - Math.exp(-dt * 17);
      for (const key of ['eye', 'look'])
        for (let i = 0; i < 3; i++) {
          const delta = desired[key][i] - this.current[key][i];
          if (Math.abs(delta) > 0.0001) {
            moving = true;
            this.current[key][i] += delta * k;
          } else this.current[key][i] = desired[key][i];
        }
    }
    const { eye, look, fov } = this.current;
    this.eye = [...eye];
    this.look = look;
    this.fov = fov;
    if (!data.reduced && data.kick > 0 && data.opts.camera === 'follow') {
      const a = 0.017 * data.kick * data.kick;
      this.eye[0] += Math.sin(data.kick * 19) * a;
      this.eye[1] -= Math.sin(data.kick * 13) * a * 0.54;
    }
    const dx = look[0] - this.eye[0],
      dy = look[1] - this.eye[1],
      dz = look[2] - this.eye[2];
    const dist = Math.hypot(dx, dy, dz),
      flat = Math.hypot(dx, dz);
    this.fx = dx / dist;
    this.fy = dy / dist;
    this.fz = dz / dist;
    this.rx = -dz / flat;
    this.rz = dx / flat;
    this.ux = -this.rz * this.fy;
    this.uy = this.rz * this.fx - this.rx * this.fz;
    this.uz = this.rx * this.fy;
    this.zoom = this.h / (2 * Math.tan((Math.PI * fov) / 360));
    return moving;
  }
  project(x, y, z) {
    const a = x - this.eye[0],
      b = y - this.eye[1],
      c = z - this.eye[2];
    const depth = a * this.fx + b * this.fy + c * this.fz;
    const scale = this.zoom / Math.max(0.018, depth);
    return {
      x: this.w / 2 + (a * this.rx + c * this.rz) * scale,
      y: this.h / 2 - (a * this.ux + b * this.uy + c * this.uz) * scale,
      depth,
      scale,
    };
  }
}

export function ballPosition(data) {
  if (data.replay) return data.pose[0].visible ? data.pose[0] : null;
  if (data.state === 'menu') return { x: 0, y: BALL_R, z: 0.42 };
  if (data.state === 'ready') return { x: data.x, y: BALL_R + 0.003, z: 0.1 };
  if (data.state === 'returning') {
    const k = clamp(data.returning / 0.66, 0, 1);
    return { x: 0.95, y: 0.266 + 0.018 * k, z: 1.703 + 1.471 * (1 - (1 - k) ** 1.5), roll: k };
  }
  if ((data.state === 'rolling' || data.replay || data.state === 'settling') && data.pose[0].visible)
    return data.pose[0];
  return null;
}
