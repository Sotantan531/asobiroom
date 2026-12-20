import * as T from './vendor/three.module.min.js';
import { buildTable } from './table.js?v=20261220b';
import { buildLounge } from './lounge.js?v=20261220';
import { makeSet, makeCue } from './equipment.js?v=20261220b';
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
// A privacy setting may reject getContext with an exception instead
// of returning null. Build the room independently of that decision.
function createRenderer(canvas) {
  try {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const renderer = new T.WebGLRenderer({
      canvas,
      context: gl,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = T.SRGBColorSpace;
    return renderer;
  } catch {
    return null;
  }
}

export class Club {
  constructor(canvas) {
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x101718);
    this.renderer = createRenderer(canvas);
    const sky = new T.HemisphereLight(0xfff7e5, 0x6c9390, 1.48);
    const key = new T.DirectionalLight(0xffe7c3, 1.34);
    key.position.set(-3, 7.4, 3.1);
    const rim = new T.DirectionalLight(0xb6dfff, 1.05);
    rim.position.set(4, 3, -5);
    this.scene.add(sky, key, rim);
    this.room = new T.Group();
    this.scene.add(this.room);
    // Occlude the floor and far wall before shading their texels.
    this.table = buildTable(this.room);
    this.fixtures = buildLounge(this.room);
    this.set = makeSet(this.scene);
    this.cue = makeCue(this.scene);
  }
  resize(w, h, dpr) {
    this.renderer?.setDrawingBufferSize(w, h, dpr);
  }
  pose(data, camera) {
    this.set.update(data.pose);
    const stick = lineOfCue(data);
    this.cue.visible = !!stick;
    if (stick) {
      this.cue.position.set(stick.x, stick.y, stick.z);
      this.cue.quaternion.setFromUnitVectors(stem, stick.direction);
    }
    this.fixtures.visible = camera.position.y < 2.41;
  }
}
