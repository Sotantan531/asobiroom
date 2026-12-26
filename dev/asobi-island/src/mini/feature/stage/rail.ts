import * as T from 'three';
import { Batch, Skin, axisY, axisZ, v } from './mesh';
import { at, pick } from './island';
import type { Stage } from './common';
import { wheelGauge } from './wagon';
import { CART_LENGTH, gapSize, occupied, trackX, trackY, type Cart } from '../sim/cart';

export const rails = [-1.5, -0.5, 0.5, 1.5];
const iron = 0x764e3e;
const brass = 0xffac26;

function tie(detailed: boolean) {
  const b = new Batch(52);
  b.box(v(0, -0.216, 0), 2.27, 0.203, 0.548, 0xc97642, Skin.Wood, detailed ? 0.029 : 0);
  for (const sign of [-1, 1]) {
    const x = sign * wheelGauge;
    b.box(v(x, -0.417, 0), 0.352, 0.312, 1.015, 0x6b3221, Skin.Bark);
    b.box(v(x, -0.082, 0), 0.149, 0.156, 1.028, iron, Skin.Steel);
    b.box(v(x, -0.022, 0), 0.214, 0.078, 1.027, 0xf2ebda, Skin.Steel, detailed ? 0.021 : 0);
    if (detailed) {
      b.box(v(x, 0.019, 0), 0.083, 0.012, 1.024, 0xfff4da, Skin.Steel);
      b.box(v(x, -0.101, 0), 0.396, 0.064, 0.351, 0x824629, Skin.Steel, 0.013);
      for (const side of [-1, 1]) {
        const p = v(x + side * 0.156, -0.0885, 0);
        b.rod(p, at(p, 0, 0.109, 0), 0.051, 0x9a6c44, Skin.Steel, 5);
      }
    }
  }
  return b.geometry();
}
function trestle() {
  const b = new Batch(901);
  b.box(v(0, -0.621, 0), 2.37, 0.285, 0.536, 0x733d27, Skin.Bark, 0.027);
  for (const side of [-1, 1]) {
    const p = v(side * 0.88, -0.73, 0),
      end = v(side * 1.07, -11.06, 0);
    b.beam(end, p, 0.396, 0.38, 0x793624, Skin.Bark, 0.041, axisZ);
    b.beam(at(p, 0, -0.71, 0), v(-side * 0.94, -3.19, 0), 0.219, 0.23, 0x925129, Skin.Bark, 0.024, axisZ);
    b.beam(p, at(p, 0, -5.93, 5.83), 0.29, 0.247, 0xb25525, Skin.Bark, 0.024);
    b.box(at(p, 0, -0.26, 0), 0.445, 0.41, 0.44, 0x874420, Skin.Steel, 0.027);
    b.rod(at(p, 0, -0.27, 0.203), at(p, 0, -0.27, 0.27), 0.073, brass, Skin.Steel, 6);
  }
  return b.geometry();
}
function boost() {
  const b = new Batch();
  for (let i = 0; i < 4; i++) {
    const p = v(0, 0.053, 1.61 - i * 0.973);
    b.box(at(p, 0, -0.052, 0), 1.2, 0.066, 0.973, 0x03baae, Skin.Steel, 0.021);
    for (const sign of [-1, 1]) {
      b.quad(
        at(p, 0.62 * sign, 0, 0.26),
        at(p, 0, 0, -0.14),
        at(p, 0, 0, -0.48),
        at(p, 0.62 * sign, 0, -0.097),
        0xffbf0c,
        Skin.Melt,
        1.83,
      );
      b.box(at(p, sign * 0.933, -0.062, 0), 0.128, 0.146, 0.95, 0x24ebfa, Skin.Melt, 0.023);
    }
  }
  return b.geometry();
}
function rubble() {
  const b = new Batch(239);
  for (let k = 0; k < 8; k++) {
    const x = -0.83 + k * 0.25;
    b.rock(
      v(x, -0.104, Math.sin(k * 3.21) * 0.36),
      0.38,
      0.59 + b.random() * 0.44,
      0.41,
      pick(b, [0x514344, 0x6b4e4e, 0x5e4c49]),
      Skin.Crags,
    );
  }
  b.box(v(0, 0.51, 0.65), 2.13, 0.41, 0.11, 0xab281a, Skin.Wood, 0.026);
  for (let k = 0; k < 5; k++) {
    const x = k * 0.39 - 0.89;
    b.quad(
      v(x - 0.11, 0.33, 0.721),
      v(x + 0.14, 0.33, 0.721),
      v(x + 0.34, 0.69, 0.721),
      v(x + 0.07, 0.69, 0.721),
      0xffdb21,
      Skin.Melt,
    );
  }
  for (const side of [-1, 1]) {
    b.beam(v(0.98 * side, -0.11, 0.67), v(0.98 * side, 0.85, 0.67), 0.142, 0.135, 0x98522d, Skin.Wood, 0.033);
    b.ball(v(0.98 * side, 0.9, 0.67), 0.116, 0.13, 0.114, 0xff4a0b, Skin.Melt, 8, 5);
  }
  return b.geometry();
}
function warning() {
  const b = new Batch();
  for (const sign of [-1, 1]) {
    b.box(v(sign * 1.019, 0.174, 0), 0.163, 0.692, 0.189, 0x9b5826, Skin.Bark);
    b.ball(v(sign * 1.019, 0.581, 0), 0.118, 0.157, 0.119, 0xe60c08, Skin.Melt, 7, 5);
  }
  b.box(v(0, -0.071, 0), 2.34, 0.157, 0.34, 0xf62a12, Skin.Melt, 0.024);
  for (let j = 0; j < 7; j++)
    b.box(v((j - 3) * 0.321, 0.021, 0), 0.199, 0.051, 0.326, 0xf8c848, Skin.Melt, 0.01, 0.39);
  return b.geometry();
}
function brakeSign() {
  const b = new Batch();
  b.rod(v(0, -0.42), v(0, 2.15), 0.105, 0x6a3b22, Skin.Bark, 8);
  b.rod(v(0, 1.78, -0.168), v(0, 1.78), 0.87, 0xe12216, Skin.Melt, 24);
  b.rod(v(0, 1.78, 0.008), v(0, 1.78, 0.068), 0.701, 0x132033, Skin.Plain, 24);
  b.ring(v(0, 1.78, 0.064), 0.844, 0.046, 0xffc031, Skin.Steel, 28, axisZ);
  const digit = (x: number, bars: number[]) => {
    const p = (u: number, w: number) => v(x + u * 0.177, 1.78 + w * 0.322, 0.091);
    const points = [p(-1, 1), p(1, 1), p(-1, 0), p(1, 0), p(-1, -1), p(1, -1)];
    for (const k of bars) {
      const [a, c] = [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
        [2, 4],
        [3, 5],
        [4, 5],
      ][k];
      b.beam(points[a], points[c], 0.1, 0.069, 0xfff6af, Skin.Melt, 0.019, axisZ);
    }
  };
  digit(-0.246, [0, 2, 5]);
  digit(0.246, [0, 1, 3, 4, 5, 6]);
  return b.geometry();
}

function batched(stage: Stage, geometry: T.BufferGeometry, capacity: number, shadow = true) {
  const draw = new T.InstancedMesh(geometry, stage.material, capacity);
  draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
  draw.frustumCulled = false;
  draw.count = 0;
  draw.castShadow = shadow;
  draw.receiveShadow = shadow;
  stage.root.add(draw);
  return draw;
}
const a = v(),
  b = v(),
  x = v(),
  y = v(),
  z = v(),
  matrix = new T.Matrix4();
// Adjacent pieces share the same cross-center at each metre. Elevation,
// heading and split offset all derive from the simulation's rail functions.
function place(mesh: T.InstancedMesh, d: number, lane: number) {
  a.set(trackX(d - 0.5, lane), trackY(d - 0.5), -d + 0.5);
  b.set(trackX(d + 0.5, lane), trackY(d + 0.5), -d - 0.5);
  z.copy(a).sub(b);
  x.crossVectors(axisY, z).normalize();
  y.crossVectors(z, x).normalize();
  matrix.makeBasis(x, y, z);
  matrix.setPosition(a.lerp(b, 0.5));
  mesh.setMatrixAt(mesh.count++, matrix);
}
export class RailLine {
  private near: T.InstancedMesh;
  private far: T.InstancedMesh;
  private timber: T.InstancedMesh;
  private boost: T.InstancedMesh;
  private debris: T.InstancedMesh;
  private ledge: T.InstancedMesh;
  private brake: T.InstancedMesh;
  private meshes: T.InstancedMesh[];
  private first = -100;
  private seed?: number;
  private readonly tint = new T.Color();
  constructor(private stage: Stage) {
    this.near = batched(stage, tie(true), 4 * 47);
    this.far = batched(stage, tie(false), 4 * 74, false);
    this.timber = batched(stage, trestle(), 4 * 22, false);
    this.boost = batched(stage, boost(), 16);
    this.debris = batched(stage, rubble(), 16);
    this.ledge = batched(stage, warning(), 32);
    this.brake = batched(stage, brakeSign(), 8);
    this.meshes = [this.near, this.far, this.timber, this.boost, this.debris, this.ledge, this.brake];
  }
  update(s: Cart, d: number) {
    const start = Math.floor(d / 9) * 9 - 13;
    if (this.first === start && this.seed === s.seed) return;
    this.first = start;
    this.seed = s.seed;
    for (const inst of this.meshes) inst.count = 0;
    const gaps = s.gates.filter((g) => g.kind === 'gap');
    const close = this.stage.ctx.quality === 0 ? 29 : 46;
    const end = Math.min(start + (this.stage.ctx.quality === 0 ? 84 : 113), CART_LENGTH + 24);
    for (let k = start; k < end; k++) {
      for (const lane of rails) {
        if (gaps.some((g) => Math.abs(k - g.d) < gapSize * 0.5 && occupied(g, lane))) continue;
        const inst = k < start + close ? this.near : this.far;
        const f = 0.84 + 0.19 * Math.cos(k * 2.393 + lane * 3.4);
        this.tint.setRGB(f, f * 0.995, f * 0.93);
        place(inst, k, lane);
        inst.setColorAt(inst.count - 1, this.tint);
        if (k % 6 === 0) place(this.timber, k, lane);
      }
    }
    for (const g of s.gates) {
      if (g.d < start || g.d > end) continue;
      if (g.kind === 'curve') {
        for (const side of [-1, 1]) {
          place(this.brake, g.d - 13, side * 2.12);
          place(this.brake, g.d, side * 2.12);
        }
        continue;
      }
      for (const lane of rails) {
        if (!occupied(g, lane)) continue;
        if (g.kind === 'speed') place(this.boost, g.d, lane);
        if (g.kind === 'rubble') place(this.debris, g.d, lane);
        if (g.kind === 'gap') {
          place(this.ledge, g.d - gapSize * 0.5 - 0.22, lane);
          place(this.ledge, g.d + gapSize * 0.5 + 0.22, lane);
        }
      }
    }
    for (const inst of this.meshes) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  }
}
