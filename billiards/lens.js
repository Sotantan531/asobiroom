import * as T from './vendor/three.module.min.js';
import { TABLE, R } from './physics.js?v=20261220';
const pi = Math.PI;
const delta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const point = new T.Vector3(),
  plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
  picker = new T.Raycaster();

function fromEye(key, x, z, y, azimuth, behind, height, ahead, fov) {
  return {
    key,
    x: x - ahead * Math.sin(azimuth),
    z: z - ahead * Math.cos(azimuth),
    y,
    distance: Math.hypot(behind + ahead, height - y),
    pitch: Math.atan2(height - y, behind + ahead),
    azimuth,
    fov,
  };
}
export function overhead(aspect, bar = 0) {
  // Place the long axis along the longest screen dimension and fit both
  // axes, including the cushions. Keep a slight tilt to define the up vector.
  const across = aspect > 1.12;
  const width = (across ? TABLE.halfL : TABLE.halfW) + 0.37;
  const height = (across ? TABLE.halfW : TABLE.halfL) + 0.39;
  const fov = 42;
  // Leave room for the camera and replay controls, including pocket
  // letters on a short landscape display. Center whenever there is space.
  const halfSpan = Math.max(width / aspect, height / (1 - bar)) * 1.048;
  const shift = Math.min(bar * halfSpan, Math.max(0, 2 * bar * halfSpan - (halfSpan - height)));
  return {
    key: 'top',
    x: across ? -shift : 0,
    z: across ? 0 : -shift,
    y: 0,
    azimuth: across ? pi / 2 : 0,
    pitch: pi / 2 - 0.043,
    distance: halfSpan / Math.tan((fov * pi) / 360),
    fov,
  };
}
export function composeCamera(data, aspect, height = 750) {
  if (data.phase === 'title') {
    const wide = aspect > 1.4;
    const eight = data.mode === '8';
    const range = Math.max(eight ? 0.94 : 0.785, (eight ? 0.886 : 0.76) / aspect);
    return fromEye(
      'title',
      eight ? -0.06 : 0,
      eight ? -1.515 : -1.48,
      0.053,
      -0.48,
      range,
      ((wide ? 0.356 : 0.38) * range) / 0.93,
      (wide ? 0.19 : 0.22) * range,
      wide ? 32 : 39,
    );
  }
  if (data.replay) {
    const { hit } = data.replay;
    const b = data.pose[hit.id];
    const weight = b?.visible ? 0.48 : 0;
    const x = hit.x + Math.max(-0.52, Math.min(0.52, b.x - hit.x)) * weight;
    const z = hit.z + Math.max(-0.52, Math.min(0.52, b.z - hit.z)) * weight;
    const dist = Math.max(1, 1 / aspect);
    const yaw = Math.atan2(-hit.x, -hit.z) + (hit.index === undefined ? 0.7 : 0.14);
    return fromEye('replay', x, z, 0.033, yaw, 0.885 * dist, 0.74 * dist, 0, 45);
  }
  if (data.view === 'overhead' || data.moving || !data.pose[0].visible)
    return overhead(aspect, Math.min(0.25, 49 / height));
  const cue = data.pose[0],
    close = data.view === 'close',
    small = aspect < 1;
  const range = close ? (small ? 0.7 : 0.825) : small ? 1.03 : 1.255;
  const eye = close ? (small ? 0.491 : 0.54) : small ? 0.856 : 0.973;
  return fromEye(close ? 'close' : 'player', cue.x, cue.z, R, data.aim, range, eye, 1.46, small ? 62 : 51);
}
export class Lens {
  constructor() {
    this.camera = new T.PerspectiveCamera(51, 1, 0.013, 48);
    this.pose = null;
    this.w = 1;
    this.h = 1;
  }
  resize(width, height) {
    this.w = width;
    this.h = height;
    this.camera.aspect = width / height;
    this.pose = null;
  }
  look(data, dt, snap) {
    const camera = this.camera;
    const end = composeCamera(data, this.w / this.h, this.h);
    if (!this.pose || snap || data.reduced || end.key === 'title' || this.pose.key === 'title') this.pose = end;
    const current = this.pose;
    const f = 1 - Math.exp(-dt * (end.key === 'top' ? 12 : styleRate(end.key)));
    let changing = false;
    for (const key of ['x', 'y', 'z', 'distance', 'pitch', 'azimuth', 'fov']) {
      let change = end[key] - current[key];
      if (key === 'azimuth') change = delta(change);
      if (Math.abs(change) < 0.00015) current[key] = end[key];
      else {
        current[key] += change * f;
        changing = true;
      }
    }
    current.key = end.key;
    const { x, y, z, distance, pitch, azimuth, fov } = current;
    const offset = Math.cos(pitch) * distance;
    camera.position.set(
      x + offset * Math.sin(azimuth),
      y + distance * Math.sin(pitch),
      z + offset * Math.cos(azimuth),
    );
    camera.lookAt(x, y, z);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return changing;
  }
  screen(x, y, z) {
    point.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const distance = -point.z;
    point.applyMatrix4(this.camera.projectionMatrix);
    return {
      x: ((point.x + 1) * this.w) / 2,
      y: ((1 - point.y) * this.h) / 2,
      distance,
      radius: (R * this.h * this.camera.projectionMatrix.elements[5]) / (2 * distance),
    };
  }
  hit(x, y) {
    picker.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera);
    const p = picker.ray.intersectPlane(plane, point);
    return p ? [p.x, p.z] : null;
  }
}
function styleRate(key) {
  return key === 'replay' ? 24 : 19;
}
