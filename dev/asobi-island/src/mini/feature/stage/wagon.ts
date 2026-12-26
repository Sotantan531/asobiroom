import * as T from 'three';
import { Batch, Skin, v, tau, axisX, axisY } from './mesh';
import { at } from './island';
import { paint, dark, type Stage } from './common';
import { CART_AIR, DERAIL, trackX, trackY, type Cart } from '../sim/cart';
import { clamp, smooth } from '../sim/base';

export const wheelGauge = 0.703;
const brass = 0xffb52f,
  edge = 0xffdd75,
  iron = 0x564045;
const riderScale = 1.29,
  seatHeight = 0.432;

function cabin(i: number) {
  const b = new Batch(43512);
  // Four walls of sawn, stained planks. The lip opens wider than the chassis.
  const fill = [0xf82020, 0x00afff, 0x16c140, 0xffb10c][i];
  b.box(v(0, 0.389, 0), 1.58, 0.213, 1.68, 0x603723, Skin.Wood, 0.053);
  b.box(v(0, 0.506, 0), 1.71, 0.112, 1.76, 0x855025, Skin.Deck, 0.021);
  const point = (dir: number, x: number, h: number, z = 0) => {
    const extent = 0.77 + h * 0.236;
    const w = x * extent,
      l = extent + z;
    return v([w, l, -w, -l][dir], 0.46 + h * 0.793, [l, -w, -l, w][dir]);
  };
  for (let dir = 0; dir < 4; dir++) {
    const p = (x: number, y: number, z = 0) => point(dir, x, y, z);
    const normal = p(0, 1).setY(0).normalize();
    const side = p(1, 1).sub(p(-1, 1)).normalize();
    const wall = (x: number, y: number, z = 0) => p(x, y, z);
    for (let j = 0; j < 3; j++) {
      const y = j / 3 + 0.018,
        h = (j + 1) / 3 - 0.013;
      b.quad(wall(-1, y), wall(1, y), wall(1, h), wall(-1, h), fill, Skin.Wood, 1.24, 1.52);
      b.quad(
        wall(-1, h),
        wall(1, h),
        wall(1, h + 0.027, -0.018),
        wall(-1, h + 0.027, -0.018),
        fill,
        Skin.Wood,
        1.83,
        0.54,
      );
    }
    b.quad(
      p(-1, 0, -0.056),
      p(1, 0, -0.056),
      p(1, 1, -0.056),
      p(-1, 1, -0.056),
      dark[i],
      Skin.Wood,
      0.59,
      0.94,
    );
    b.beam(p(-1.02, 0.048, 0.021), p(1.02, 0.048, 0.021), 0.142, 0.146, 0xb45d1b, Skin.Steel, 0.031);
    b.beam(p(-1.033, 0.982), p(1.033, 0.982), 0.178, 0.147, brass, Skin.Steel, 0.028);
    b.beam(p(-1.028, 1.058), p(1.028, 1.058), 0.166, 0.045, edge, Skin.Steel, 0.014);
    for (const sign of [-1, 1]) {
      const a = p(0.913 * sign, 0.02, 0.031),
        end = p(0.913 * sign, 0.967, 0.034);
      b.beam(a, end, 0.178, 0.129, 0xd27e21, Skin.Steel, 0.024, normal);
      b.beam(
        p(0.806 * sign, 0.854, 0.017),
        p(0.806 * sign, 1.021, 0.042),
        0.302,
        0.176,
        0xffca54,
        Skin.Steel,
        0.02,
        normal,
      );
      for (const j of [0.106, 0.926]) {
        const orig = p(0.881 * sign, j, 0.09),
          spot = p(0.881 * sign, j, 0.146);
        b.rod(orig, spot, 0.064, 0x86501d, Skin.Steel, 8);
        b.ball(spot, 0.062, 0.062, 0.062, edge, Skin.Steel, 8, 5);
      }
      for (const j of [0.291, 0.676])
        b.ball(p(0.903 * sign, j, 0.113), 0.039, 0.039, 0.039, 0x8d4518, Skin.Steel, 7, 5);
    }
    const upright = axisY.clone().addScaledVector(normal, 0.27).normalize();
    b.seal(p(0, 0.479, 0.066), 0.327, 5, side, upright, 0xf8a719);
  }
  for (const side of [-1, 1]) {
    b.rod(v(-0.88, 0.264, side * 0.553), v(0.88, 0.264, side * 0.553), 0.086, iron, Skin.Steel, 10);
    b.beam(v(side * 0.48, 0.266, -0.78), v(side * 0.48, 0.266, 0.78), 0.17, 0.141, 0x56312a, Skin.Bark, 0.022);
  }
  return b;
}

function wheel() {
  const b = new Batch();
  for (const sign of [-1, 1]) {
    const o = v(sign * wheelGauge, 0, 0);
    const p = (x: number, y = 0, z = 0) => at(o, x * sign, y, z);
    b.rod(p(-0.136), p(0.123), 0.267, 0x3e3038, Skin.Steel, 20);
    b.rod(p(0.116), p(0.166), 0.202, 0x715248, Skin.Steel, 20);
    b.ring(p(-0.102), 0.257, 0.052, 0x946244, Skin.Steel, 20, axisX);
    b.ring(p(0.111), 0.237, 0.041, 0xce9966, Skin.Steel, 20, axisX);
    for (let k = 0; k < 5; k++) {
      const a = (k * tau) / 5;
      b.beam(
        p(0.173),
        p(0.173, Math.sin(a) * 0.186, Math.cos(a) * 0.186),
        0.042,
        0.048,
        0x9c785c,
        Skin.Steel,
        0,
        axisX,
      );
    }
    b.rod(p(0.164), p(0.201), 0.085, 0xe6a455, Skin.Steel, 7);
  }
  return b.geometry();
}

function controls(i: number) {
  const b = new Batch();
  const origin = v(0, 0.176, 0.325);
  b.rod(origin, at(origin, 0, 0.42, 0.04), 0.14, iron, Skin.Steel, 10, 0.094);
  for (const side of [-1, 1]) {
    const pivot = at(origin, side * 0.191, 0.03, 0.085);
    const touch = v(side * 0.204, 0.758, 0.34);
    const knob = at(touch, 0, 0.067, 0.017);
    b.rod(pivot, knob, 0.043, 0xa49282, Skin.Steel, 10);
    b.rod(at(touch, 0, -0.205, 0.03), touch, 0.052, 0x382127, Skin.Grit, 9);
    b.ball(knob, 0.079, 0.077, 0.078, paint[i], Skin.Steel, 11, 7);
  }
  return b;
}
export class Wagon {
  readonly root = new T.Group();
  private readonly wheels: T.Mesh[];
  private readonly tilt = new T.Quaternion();
  private readonly axle = v();
  private readonly direction = v();
  private readonly frame = new T.Matrix4();
  private readonly point = v();
  private readonly pose = new T.Quaternion();
  private aim = 0;
  constructor(
    private stage: Stage,
    private i: number,
  ) {
    stage.root.add(this.root);
    cabin(i).mesh(this.root, stage.material);
    const tire = wheel();
    this.wheels = [-1, 1].map((side) => {
      const mesh = new T.Mesh(tire, stage.material);
      mesh.position.set(0, 0.267, side * 0.553);
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
      return mesh;
    });
    const actor = stage.actors[i];
    controls(i).mesh(actor.model, stage.material);
  }
  update(s: Cart, follow: number, dFocus: number, dt: number) {
    const i = this.i,
      p = s.people[i],
      t = s.time,
      stage = this.stage;
    const { root } = this;
    const actor = stage.actors[i],
      post = p.finished ? Math.min(14, (t - p.finished) * p.speed * 0.8) : 0;
    const d = p.distance + post;
    if (!s.enabled[i] || d < dFocus - 3.65 || d > dFocus + 59 || post >= 14) {
      this.root.visible = false;
      actor.hide();
      return;
    }
    this.root.visible = true;
    const x = p.x + (trackX(d, p.lane) - trackX(p.distance, p.lane));
    const height = trackY(d);
    const dx = (trackX(d + 0.56, p.lane) - trackX(d - 0.56, p.lane)) / 1.12 + p.drift * 0.14;
    const slope = (trackY(d + 0.56) - trackY(d - 0.56)) / 1.12;
    this.direction.set(-dx, -slope, 1).normalize();
    this.axle.crossVectors(axisY, this.direction).normalize();
    const vertical = v().crossVectors(this.direction, this.axle);
    this.frame.makeBasis(this.axle, vertical, this.direction);
    this.tilt.setFromRotationMatrix(this.frame);
    root.quaternion.copy(this.tilt);
    const crash = p.stun ? 1 - p.stun / DERAIL : 0;
    const shake = stage.reduced ? 0 : Math.sin(t * 41.3 + i * 0.62) * 0.008 * Math.min(1, p.speed / 11);
    const kick = p.land ? Math.sin((p.land / 0.17) * Math.PI) * 0.087 : 0;
    const arc = Math.sin(crash * Math.PI);
    const side = p.lane > 0 ? 1 : -1;
    root.position.set(x + arc * 0.91 * side, height + p.height + arc * 2.42 - kick + shake, -d);
    const bend = trackX(d + 3.2, p.lane) + trackX(d - 3.2, p.lane) - trackX(d, p.lane) * 2;
    const steer = stage.reduced ? 0 : clamp(-bend * 0.18 - p.drift * 0.036, -0.116, 0.116);
    root.rotateZ(steer + (stage.reduced ? 0 : arc * 0.73 * side));
    root.rotateY(stage.reduced ? 0 : tau * smooth(crash));
    root.rotateX(p.air ? 0.12 * Math.sin((1 - p.air / CART_AIR) * tau) : p.brake ? -0.064 : kick * 0.72);
    for (const w of this.wheels) w.rotation.x = -d / 0.267;
    actor.position(x, height + seatHeight + p.height, -d, 0, riderScale, height + 0.041);
    actor.shadow.scale.set(2.23, 2.39, 1);
    actor.shadow.quaternion.copy(this.tilt);
    actor.shadow.material.opacity = 0.62 / (1 + p.height + arc * 1.9);
    actor.model.position.copy(
      this.point.set(0, seatHeight, 0.051).applyQuaternion(root.quaternion).add(root.position),
    );
    // The cabin is track-aligned. Hips and levers share their own steering
    // pivot so the rider can glance at rivals without releasing the grips.
    const toward = clamp((stage.camera.position.x - x + dx * (stage.camera.position.z + d)) * 1.06, -1, 1);
    const target = Math.abs(toward) < 0.12 ? -side : toward;
    this.aim += (!this.aim || dt > 0.24 ? 1 : Math.min(1, dt * 5.9)) * (target - this.aim);
    const twist = -this.aim * (1.022 + 0.15 * Math.sin(t * 1.26 + i));
    this.pose.setFromAxisAngle(axisY, Math.PI + twist);
    actor.model.quaternion.copy(root.quaternion).multiply(this.pose);
    if (p.stun) actor.setAction(crash < 0.38 ? 'hit' : 'scared', t);
    else if (p.finished) actor.setAction('cheer', t);
    else actor.hero.pose('ride', t, -this.aim);
    actor.label(stage.labels, 1.91, p.stun ? '脱線！' : p.boost && i === follow ? '加速！' : '');
    if (d < dFocus - 2.29 || d > dFocus + 28) return;
    if ((p.air || !p.speed) && !p.stun) return;
    const intense = !!(p.boost || p.brake || p.scrape || p.stun);
    for (const sign of [-1, 1]) {
      const count = intense ? 29 : 12;
      const q = this.point
        .set((wheelGauge + 0.111) * sign, 0.125, 0.724)
        .applyQuaternion(root.quaternion)
        .add(root.position);
      for (let j = 0; j < count; j++) {
        const life = (t * 5.1 + j * 0.618034) % 1,
          seed = j * 1.738 + i;
        const lateral = (0.15 + 0.41 * life) * Math.sin(seed) + sign * life * 0.22;
        const z = life * (intense ? 1.59 : 1.12);
        const dy = (intense ? 0.78 : 0.41) * life * (0.91 + Math.cos(seed));
        const length = (intense ? 0.49 : 0.29) * (0.47 + (j % 3) * 0.44);
        stage.spray.add(
          q.x + lateral - dx * z,
          q.y + dy - slope * z,
          q.z + z,
          0.042 + life * 0.048,
          length,
          p.boost ? (j % 2 ? 0xb0fcff : 0xfbe94e) : j % 3 ? 0xffc310 : 0xfffbe1,
          1 - life * 0.82,
          4,
          sign * 1.09 + Math.sin(seed) * 0.58,
        );
      }
      const color = p.boost ? 0x22eaff : 0xff8514;
      stage.spray.add(
        q.x,
        q.y,
        q.z,
        intense ? 1.42 : 0.82,
        intense ? 0.94 : 0.63,
        color,
        intense ? 0.84 : 0.57,
      );
    }
  }
}
