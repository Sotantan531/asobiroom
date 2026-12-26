import * as T from 'three';
import { Batch, Skin, axisZ, v, type V } from './mesh';
import { at, pennants, pick, woods, post } from './island';
import { banner, fire, torch } from './sun';
import { shards } from './lava';
import type { Stage } from './common';
import { CART_LENGTH, trackX, trackY } from '../sim/cart';

export const stops = [38, 132, 259, 358, 449, 540, 619];
const tunnels = stops.filter((_, i) => i % 2 === 1);
const wood = 0xb9611c,
  rock = [0x5c3b40, 0x4f343b, 0x452d36, 0x664046];
const roofHeight = (half: number) => 6.17 + half * 0.281;
function portal(r: number) {
  const b = new Batch(308 + Math.round(r * 100));
  const h = roofHeight(r);
  const timber = (a: V, end: V, w: number, n: number, c = wood) =>
    b.beam(a, end, w, n, c, Skin.Bark, 0.056, axisZ);
  // Separate beams, cross braces, copper fittings and hammered bolt heads.
  for (let j = 0; j < 3; j++) {
    const z = -j * 3.57;
    for (const side of [-1, 1]) {
      const x = side * r;
      const p = (u: number, y: number, w = 0) => v(x - u * side, y, z + w);
      timber(p(-0.43, -0.77), p(0, h + 0.28), 0.63, 0.58, pick(b, woods));
      timber(p(0.06, h - 1.84, 0.34), p(1.78, h - 0.04, 0.34), 0.47, 0.49, 0xd07a2b);
      b.box(p(-0.38, 0.02), 1.21, 1.4, 1.36, 0x613c3c, Skin.Stone, 0.074);
      b.box(p(-0.03, h, 0.21), 1.15, 0.93, 0.86, 0xd57d1c, Skin.Steel, 0.055);
      if (j === 0) {
        for (const dy of [-0.283, 0.283])
          for (const dx of [-0.279, 0.279])
            b.rod(p(dx, h + dy, 0.59), p(dx, h + dy, 0.72), 0.093, 0xffd047, Skin.Steel, 8);
        const torchO = p(0.06, 2.17, 1.05);
        timber(p(-0.18, 1.73, 0.14), at(torchO, 0, -0.23, 0), 0.28, 0.31);
        torch(b, torchO, 1.29);
        banner(b, p(-1.08, 2.73, 0.38), 1.24, 2.21);
      }
      if (j < 2) {
        const lamp = p(0.44, h - 1.04, -0.57);
        b.rod(p(0.44, h - 0.31, -0.57), lamp, 0.043, 0x44323d, Skin.Steel, 6);
        b.rod(at(lamp, 0, -0.26, 0), lamp, 0.16, 0xffac1e, Skin.Melt, 9);
        b.ring(lamp, 0.174, 0.05, 0x78412e, Skin.Steel, 9);
      }
    }
    b.box(v(0, h, z), 2 * r + 1.66, 0.84, 0.73, wood, Skin.Wood, 0.058);
    if (j === 0) {
      b.box(v(0, h, 0.45), 1.86, 1.61, 0.31, 0x974117, Skin.Deck, 0.08, 0.07);
      b.seal(v(0, h, 0.76), 1.2, 8);
      pennants(b, v(-r + 1.81, h - 0.28, 0.48), v(r - 1.81, h - 0.28, 0.48), 0.56, Math.round(r * 2.6));
    }
  }
  for (const side of [-1, 1]) {
    b.box(v(side * (r + 1.67), 2, -3.72), 2.53, h + 2.82, 8.42, 0x432735, Skin.Crags, 0.305);
    b.beam(v(side * r, h + 0.13, 0.92), v(side * r, h + 0.13, -7.89), 0.71, 0.63, 0x613623, Skin.Bark, 0.056);
    for (let i = 0; i < 19; i++) {
      const x = side * (r + 2.56 + b.random() * 3.38);
      const p = v(x, -5.46, 1.2 - b.random() * 11.71);
      const height = 5.68 + b.random() * 7.67;
      b.rock(p, 1.38 + b.random() * 0.95, height, 2.2 + b.random(), pick(b, rock), Skin.Crags, 7);
      if (i % 5 === 0) shards(b, at(p, 0, height * 0.88, 0.17), 1.11);
    }
    shards(b, v(side * (r + 1.3), -0.84, 1.23), 1.65);
  }
  b.box(v(0, h + 1.17, -3.92), 2 * r + 1.1, 1.87, 6.72, 0x4a2934, Skin.Crags, 0.24);
  for (let i = 0; i < 17; i++) {
    const x = (b.random() - 0.5) * r * 2.7;
    b.rock(
      v(x, h + 0.21, -2.33 - b.random() * 2.34),
      3.75,
      2.45 + b.random() * 3.05,
      2.92,
      pick(b, rock),
      Skin.Crags,
    );
  }
  return b;
}
function posts(finish: boolean) {
  const b = new Batch(6864);
  for (const side of [-1, 1]) {
    const x = side * 6.174;
    post(b, v(x, -2.2), 10.02, 0.175);
    b.seal(v(x, 7.8), 0.51, 8);
    b.box(v(x, -0.22), 1.73, 0.67, 1.73, 0x724028, Skin.Wood, 0.13);
    banner(b, v(side * 6.89, 1.61, 0.09), 0.83, 2.24);
  }
  if (finish) {
    for (let i = 0; i < 29; i++)
      for (let j = 0; j < 2; j++) {
        b.box(
          v(-5.96 + i * 0.425, 7.16 + j * 0.43),
          0.43,
          0.437,
          0.065,
          (i + j) % 2 ? 0x16121b : 0xfffdda,
          Skin.Cloth,
        );
      }
  }
  pennants(b, v(-6.16, 7.56, 0.16), v(6.16, 7.56, 0.16), 0.76, 21);
  return b;
}

export class Mine {
  private readonly wide: T.Mesh;
  private readonly narrow: T.Mesh[];
  private readonly banner: T.Mesh;
  private readonly finale: T.Mesh;
  constructor(private readonly stage: Stage) {
    this.wide = portal(6.4).mesh(stage.root, stage.material);
    this.narrow = [portal(3.87).mesh(stage.root, stage.material)];
    const twin = this.narrow[0].clone();
    stage.root.add(twin);
    this.narrow.push(twin);
    this.banner = posts(false).mesh(stage.root, stage.material);
    this.finale = posts(true).mesh(stage.root, stage.material);
  }
  private place(mesh: T.Mesh, d: number, lane: number) {
    const x = trackX(d, lane),
      y = trackY(d);
    mesh.position.set(x, y, -d);
    const x0 = trackX(d - 1, lane),
      x1 = trackX(d + 7, lane);
    mesh.rotation.y = -Math.atan((x1 - x0) / 8);
    mesh.visible = true;
  }
  update(d: number, t: number) {
    this.wide.visible = this.banner.visible = this.finale.visible = false;
    for (const m of this.narrow) m.visible = false;
    const glow = this.stage.spray;
    for (const distance of stops) {
      if (distance < d - 16 || distance > d + 92) continue;
      const narrow = tunnels.includes(distance);
      const r = narrow ? 3.87 : 6.4;
      for (const sign of narrow ? [-1, 1] : [0]) {
        const mesh = narrow ? this.narrow[sign < 0 ? 0 : 1] : this.wide;
        this.place(mesh, distance, sign);
        mesh.castShadow = Math.abs(distance - d) < 18;
        for (const side of [-1, 1]) {
          const p = v(side * (r - 0.06), 2.17, 1.05)
            .applyQuaternion(mesh.quaternion)
            .add(mesh.position);
          fire(glow, p.x, p.y, p.z, 1.26, t);
          glow.add(p.x, p.y + 0.44, p.z + 1.33, 3.61, 3.57, 0xff6b03, 0.25);
        }
      }
    }
    for (const mark of [8, 93, 200, 289, 420, 499, 594]) {
      if (mark > d - 10 && mark < d + 69) {
        this.place(this.banner, mark, 0);
        break;
      }
    }
    if (d > CART_LENGTH - 94) this.place(this.finale, CART_LENGTH, 0);
  }
}
