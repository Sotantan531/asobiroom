import * as T from './vendor/three.module.min.js';
import { buildTable } from './table.js?v=20261220';
import { buildLounge } from './lounge.js?v=20261220';
import { makeSet, makeCue } from './equipment.js?v=20261220';
import { TABLE, R } from './physics.js?v=20261220';

const stem = new T.Vector3(0, 1, 0),
  dir = new T.Vector3();
export function lineOfCue(data) {
  if (data.phase === 'title' || data.moving || data.replay || !data.pose[0].visible) return null;
  const b = data.pose[0],
    s = Math.sin(data.aim),
    c = Math.cos(data.aim);
  const side = R * data.spin.x * 0.81,
    vertical = R * data.spin.y * 0.81;
  const foot = Math.sqrt(R * R - side * side - vertical * vertical);
  const pull = 0.032 + 0.435 * data.power;
  const gap = foot + (data.stroke !== undefined ? pull * (1 - data.stroke) : pull);
  // Elevate the butt enough to clear the closest rail along this line.
  const dx = Math.abs(s) > 0.001 ? (Math.sign(s) * TABLE.halfW - b.x) / s : Infinity;
  const dz = Math.abs(c) > 0.001 ? (Math.sign(c) * TABLE.halfL - b.z) / c : Infinity;
  const tilt = Math.min(
    1.15,
    Math.max(0.064, Math.atan2(0.108 - b.y - vertical, Math.max(0.016, Math.min(dx, dz) - foot))),
  );
  const x = b.x + foot * s + side * c,
    z = b.z + foot * c - side * s;
  dir.set(s * Math.cos(tilt), Math.sin(tilt), c * Math.cos(tilt));
  return {
    x: x + dir.x * (gap - foot),
    y: b.y + vertical + dir.y * (gap - foot),
    z: z + dir.z * (gap - foot),
    direction: dir,
  };
}
export class Club {
  constructor(canvas, gl) {
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x101718);
    this.renderer = new T.WebGLRenderer({
      canvas,
      context: gl,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    const sky = new T.HemisphereLight(0xfff7e5, 0x6c9390, 1.48);
    const key = new T.DirectionalLight(0xffe7c3, 1.34);
    key.position.set(-3, 7.4, 3.1);
    const rim = new T.DirectionalLight(0xb6dfff, 1.05);
    rim.position.set(4, 3, -5);
    this.scene.add(sky, key, rim);
    this.fixtures = buildLounge(this.scene);
    buildTable(this.scene);
    this.apply = makeSet(this.scene);
    this.cue = makeCue(this.scene);
  }
  resize(w, h, dpr) {
    this.renderer.setDrawingBufferSize(w, h, dpr);
  }
  render(data, camera) {
    this.apply(data.pose);
    const stick = lineOfCue(data);
    this.cue.visible = !!stick;
    if (stick) {
      this.cue.position.set(stick.x, stick.y, stick.z);
      this.cue.quaternion.setFromUnitVectors(stem, stick.direction);
    }
    this.fixtures.visible = camera.position.y < 2.41;
    this.renderer.render(this.scene, camera);
  }
}
