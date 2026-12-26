import * as T from 'three';
import { Batch, Skin, tau, v, type V } from './mesh';
import { applyLight } from './light';
import { at, bush, crown, hibiscus, palm, pick, stone } from './island';
import { banner, fire, solar, torch } from './sun';
import type { Stage } from './common';
import { waterfall } from './weather';

export const CHUNK = 16;
const pathColors = [0xe9cfa4, 0xcead84, 0xd5b489, 0xe8c494, 0xd7b187, 0xccaa81];
const carved = [0x947557, 0xa27e62, 0xa98262, 0xb8a181, 0xb89161];
const moss = [0x93b226, 0x719715, 0x438612, 0xa1bf31, 0x9fab2c];
function rubble(b: Batch, point: V, size: number, count = 4) {
  for (let i = 0; i < count; i++) {
    const r = (0.34 + b.random() * 0.78) * size;
    b.rock(
      at(point, (b.random() - 0.5) * r * 7, -r * 0.27, (b.random() - 0.5) * r * 6),
      r,
      r * (0.43 + b.random()),
      r * 0.86,
      pick(b, carved),
      Skin.Stone,
      5,
    );
  }
}
export function tuft(b: Batch, p: V, r: number, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const spread = r * (0.49 + b.random() * 0.39),
      dy = r * (0.18 + b.random() * 0.53);
    const dx = Math.sin(a) * spread,
      dz = Math.cos(a) * spread;
    const mid = at(p, dx * 0.51, dy, dz * 0.51);
    const color = pick(b, moss);
    b.tri(at(p, -dz * 0.12, 0, dx * 0.12), at(p, dz * 0.12, 0, -dx * 0.12), mid, color, Skin.Leaf, 0.38, 1.02);
    b.tri(
      at(mid, dz * 0.12, 0, -dx * 0.12),
      at(mid, -dz * 0.12, 0, dx * 0.12),
      at(p, dx, dy * 0.62, dz),
      color,
      Skin.Leaf,
      1.02,
      1.63,
    );
  }
}
function vine(b: Batch, p: V, length: number, r: number) {
  const path: V[] = [];
  const count = Math.ceil(length / 0.29);
  for (let i = 0; i <= count; i++)
    path.push(at(p, Math.sin(i * 0.69) * r, (-length * i) / count, r * 0.75 * Math.cos(i * 0.829)));
  b.sweep(path, r * 0.39, 0x394111, Skin.Leaf, 4, false);
  for (let i = 1; i <= count; i++) {
    const origin = path[i],
      d = i % 2 ? 1 : -1;
    const w = r * (2 + b.random());
    const end = at(origin, d * w, -w * 1.47, 0.65 * w);
    const mid = origin.clone().lerp(end, 0.5);
    b.quad(
      origin,
      at(mid, 0.65 * w, 0.19 * d * w, 0),
      end,
      at(mid, -0.65 * w, -0.19 * d * w, 0),
      pick(b, moss),
      Skin.Leaf,
      0.54,
      1.31,
    );
  }
}
function paving(b: Batch) {
  const span = CHUNK / 9;
  for (let i = 0; i < 9; i++) {
    const z = -CHUNK * 0.5 + i * span;
    const n = i % 2 === 0 ? 7 : 6;
    const cells = Array.from({ length: n + 1 }, (_, j) =>
      j === 0 ? -5.08 : j === n ? 5.08 : -5.08 + (10.16 * (j + (b.random() - 0.5) * 0.37)) / n,
    );
    for (let j = 0; j < n; j++) {
      const x0 = cells[j] + 0.007,
        x1 = cells[j + 1] - 0.007,
        z0 = z + 0.01,
        z1 = z + span - 0.01;
      const w = () => 0.025 + b.random() * 0.068;
      const h = () => -0.018 + b.random() * 0.023;
      const points = [
        v(x0 + w(), h(), z0 + w()),
        v(x0 + w(), h(), z1 - w()),
        v(x1 - w(), h(), z1 - w()),
        v(x1 - w(), h(), z0 + w()),
      ];
      const color = pick(b, pathColors);
      const shade = 0.82 + b.random() * 0.28;
      b.quad(points[0], points[1], points[2], points[3], color, Skin.Stone, shade * 1.12, shade * 0.98);
      const bottom = [v(x0, -0.067, z0), v(x0, -0.068, z1), v(x1, -0.068, z1), v(x1, -0.068, z0)];
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4;
        b.quad(points[k], bottom[k], bottom[l], points[l], color, Skin.Crags, 0.54, 0.83);
      }
      if (j === 0 || j === n - 1 || b.random() < 0.17) {
        const edge = at(points[j === 0 ? 0 : 2], 0, -0.08, 0);
        b.rock(edge, 0.21 + b.random() * 0.24, 0.112, 0.16, pick(b, moss), Skin.Crown, 5);
        if (j === 0 || j === n - 1) tuft(b, edge, 0.43);
      }
    }
  }
  b.box(v(0, -0.17, 0), 10.32, 0.156, CHUNK, 0x442f20, Skin.Grit);
  for (const side of [-1, 1]) {
    const x = side * 5.35;
    for (let j = 0; j < 7; j++) {
      const z = -CHUNK * 0.5 + ((j + 0.5) * CHUNK) / 7;
      b.box(v(x, -0.1, z), 0.85, 0.7, CHUNK / 7 - 0.022, pick(b, carved), Skin.Crags, 0.074);
      b.box(
        v(x, 0.26, z),
        0.88,
        0.13,
        CHUNK / 7 - 0.045,
        pick(b, carved),
        j % 2 === 0 ? Skin.Glyph : Skin.Stone,
        0.028,
      );
      rubble(b, v(side * 4.77, 0.01, z), 0.12, 3);
      if (j % 3 === 1) bush(b, v(x, 0.31, z), 0.64);
      else tuft(b, v(x, 0.32, z), 0.47);
    }
    for (let j = 0; j < 58; j++) {
      const x = side * (2.72 + b.random() * 2.09),
        z = b.random() * 16 - 8;
      const a = b.random() * tau,
        r = 0.051 + b.random() * 0.13;
      const d = v(Math.sin(a) * r, 0.014, Math.cos(a) * r);
      const o = v(x, 0.017, z);
      b.quad(
        o.clone().sub(d),
        at(o, d.z * 0.39, 0.045, -d.x * 0.39),
        o.clone().add(d),
        at(o, -d.z * 0.33, 0.012, d.x * 0.33),
        pick(b, [0xd4a238, 0x9fad1a, 0x9aac1f, 0xdf7a0b]),
        Skin.Leaf,
      );
    }
  }
}

function pillar(b: Batch, base: V, h: number, width: number, detail: boolean) {
  const point = (x: number, y: number, z: number) => at(base, x, y, z);
  const steps = detail ? 6 : 4;
  for (let j = 0; j < steps; j++) {
    const band = j === 0 || j === steps - 1;
    const r = width * (band ? 1.28 : 0.98);
    const y = ((j + 0.5) * h) / steps;
    const dy = h / steps - 0.036;
    b.box(
      point(0, y, 0),
      r,
      dy,
      r,
      pick(b, carved),
      j % 3 === 2 ? Skin.Glyph : Skin.Stone,
      0.092,
      0.016 * Math.sin(j * 1.99),
    );
    if (band) {
      b.box(point(0, y + dy * 0.32, 0), r * 1.13, 0.19, r * 1.13, 0xc49757, Skin.Glyph, 0.034);
      b.box(point(0, y + dy * 0.17, 0), r * 1.04, 0.086, r * 1.04, 0xfabd48, Skin.Steel, 0.029);
    }
    if (j === 0 || j === steps - 2) {
      for (let k = 0; k < 7; k++) {
        const x = (b.random() - 0.5) * r;
        const p = point(x, y + dy * 0.43, r * 0.51);
        b.rock(p, 0.19, 0.21, 0.2, pick(b, moss), Skin.Crown, 5);
        if (k % 3 === 0) vine(b, p, 0.58 + b.random() * 0.88, 0.064);
      }
    }
  }
  b.box(point(0, h + 0.05, 0), width * 1.47, 0.19, width * 1.47, 0xbd9871, Skin.Stone, 0.069);
  if (detail) {
    b.box(point(0, h * 0.55, width * 0.51), width * 0.73, h * 0.58, 0.2, 0x5a3e25, Skin.Glyph, 0.04);
    banner(b, point(0, h * 0.3, width * 0.76), width * 0.67, h * 0.47);
  }
}

function temple(b: Batch, z: number) {
  for (const side of [-1, 1]) {
    const x = side * 6.24;
    pillar(b, v(x, -0.36, z), 8.11, 1.86, true);
    b.beam(v(x, 5.77, z), v(x * 0.65, 8.05, z), 1.09, 1.1, 0xb8885c, Skin.Glyph, 0.071);
    tuft(b, v(x * 0.82, 6.65, z + 0.79), 0.98);
  }
  for (let j = 0; j < 4; j++)
    b.box(
      v(0, 7.64 + 0.46 * j, z),
      15.01 + 0.51 * j,
      0.48,
      2.16 + 0.12 * j,
      j === 1 ? 0xd78627 : pick(b, carved),
      j % 2 === 1 ? Skin.Glyph : Skin.Stone,
      0.054,
    );
  b.box(v(0, 8.47, z + 1.53), 4.27, 2.1, 0.79, 0x8e5b32, Skin.Glyph, 0.14);
  solar(b, v(0, 8.77, z + 1.98), 1.94);
  for (let i = 0; i < 17; i++) {
    const x = (b.random() - 0.5) * 15.4;
    const point = v(x, 9.21, z - 0.34);
    if (i % 3 === 0) crown(b, point, 0.9 + b.random() * 0.54, 5, true);
    else bush(b, point, 1.79);
    if (Math.abs(x) > 2) vine(b, v(x, 9.12, z + 1.34), 0.82 + b.random() * 2.45, 0.095);
  }
}

const torchPoints = [
  [-5.67, 2.51, 4.9],
  [5.67, 2.51, 4.9],
];
export function road(index: number) {
  const b = new Batch(2657 + index * 411);
  paving(b);
  if (index === 0) temple(b, -3.2);
  for (const side of [-1, 1]) {
    const x = side * 6.28;
    const z = 4.9;
    pillar(b, v(side * 5.67, -0.23, z), 2.58, 1.08, false);
    torch(b, v(side * 5.67, 2.51, z), 1.05);
    if (index === 1 && side === 1) continue;
    if (index > 0) {
      pillar(b, v(x, -0.31, -3.72), 3.53 + index * 1.42, 1.55, true);
      if (index === 2) solar(b, v(x, 5.17, -2.68), 0.94, false);
    }
    for (let j = 0; j < 6; j++) {
      const pt = v(side * (6.14 + b.random() * 1.9), -0.28, b.random() * 14 - 7);
      const r = 1.08 + b.random() * 0.98;
      b.rock(pt, r, 1.62 + b.random(), r, pick(b, stone), Skin.Crags, 7, pick(b, moss));
      bush(b, at(pt, 0, 1.49, 0), r);
      if (j % 3 === 0) hibiscus(b, at(pt, 0, 2, 0.54), 0.45);
    }
    if (index !== 2 || side < 0) {
      const origin = v(side * 8.72, -0.53, 0.89);
      palm(b, origin, 8.02, -side * 0.33, 1, 0);
      const top = v(x, 7.91, 1.33);
      crown(b, top, 3.19, 5);
      for (let i = 0; i < 3; i++)
        vine(b, at(top, side * (i - 1.24), 0.09, -0.43 + i * 0.36), 2.71 + b.random() * 1.72, 0.092);
    }
  }
  return b;
}
const baked = [
  new URL('./jungle-0.bin', import.meta.url).href,
  new URL('./jungle-1.bin', import.meta.url).href,
  new URL('./jungle-2.bin', import.meta.url).href,
];
type Cliff = { root: T.Group; fall: { value: number }[] };
function hinterland(stage: Stage, low: boolean): Cliff {
  const root = new T.Group(),
    b = new Batch(7778);
  const fall: { value: number }[] = [];
  for (const side of [-1, 1]) {
    const x = side * 21;
    for (let i = 0; i < 20; i++) {
      const z = -24 + 48 * b.random();
      const h = 6.3 + b.random() * 10;
      const q = v(x + 3 * (b.random() - 0.5), -2, z);
      b.rock(q, 4.62, h, 4.76, pick(b, stone), Skin.Crags, 7, 0x699d19);
      if (i % 3 === 0) crown(b, at(q, 0, h, 0), 4.73, low ? 3 : 6, true);
      if (i % 4 === 0) palm(b, at(q, -side * 3, h - 1, 0), 6.34, -0.2 * side, 1, 0);
    }
    for (let i = 0; i < 13; i++) {
      const z = -24 + 48 * b.random();
      const point = v(side * (10.53 + b.random() * 4.1), -0.78, z);
      const h = 3.3 + b.random() * 4;
      if (side === 1 && Math.abs(z) < 9) continue;
      b.rock(point, 3.8, h, 4.2, pick(b, stone), Skin.Crags, 6, 0x409907);
      crown(b, at(point, 0, h - 0.67, 0), 2.82, low ? 3 : 6, false);
      if (i % 2 === 0) bush(b, at(point, 0, h + 0.4, 0), 2.3);
    }
    if (side === 1) {
      for (let i = -1; i <= 1; i++) {
        const q = v(14.89 - i * 0.86, -0.8, i * 3.25);
        const h = 11.42 - 0.81 * i;
        b.rock(at(q, 3, 0, 0), 3.14, h, 5.91, 0x485355, Skin.Crags, 9, 0x629723);
        fall.push(waterfall(root, q, h - 0.14, 4.02, -Math.PI * 0.446));
      }
    }
  }
  b.mesh(root, stage.material, false, false);
  stage.root.add(root);
  return { root, fall };
}

export class Temple {
  private tiles: T.Mesh[];
  private cliff: Cliff;
  private mist: T.Group;
  private rainbow: T.Mesh;
  constructor(private stage: Stage) {
    const rocks = stage.ctx.quality === 0;
    this.tiles = [0, 1, 2].map((i) => {
      const mesh = road(i).mesh(stage.root, stage.material, true, true);
      applyLight(mesh.geometry, baked[i]);
      return mesh;
    });
    // One duplicate per segment behind the fog, reusing the same buffers.
    for (const tile of this.tiles.slice()) {
      const mesh = tile.clone();
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      stage.root.add(mesh);
      this.tiles.push(mesh);
    }
    this.cliff = hinterland(stage, rocks);
    this.mist = this.cliff.root.clone();
    stage.root.add(this.mist);
    const arc = new T.RingGeometry(7, 8.74, 58, 2, 0.12, 2.54);
    const film = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
       varying vec2 p;
       void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
     `,
      fragmentShader: `
       varying vec2 p;
       void main(){
         float d=(length(p)-7.)/1.74;
         vec3 light=.52+.51*cos(6.283*(d+vec3(.0,.338,.67)));
         float a=.34*sin(3.142*d)*smoothstep(.27,4.4,p.y);
         gl_FragColor=vec4(light,a);
         #include <colorspace_fragment>
       }`,
    });
    this.rainbow = new T.Mesh(arc, film);
    this.rainbow.position.set(9.34, -2.77, 3.69);
    this.cliff.root.add(this.rainbow);
    this.mist.add(this.rainbow.clone());
  }
  update(d: number, t: number) {
    const n = Math.floor((d + CHUNK * 0.5 + 7.0) / CHUNK);
    for (let k = 0; k < 6; k++) {
      const id = (((n - k) % 6) + 6) % 6,
        slot = this.tiles[id];
      const z = (n - k) * CHUNK;
      slot.position.z = z;
      slot.castShadow = Math.abs(z - d) < 17 && this.stage.ctx.quality > 0;
      slot.receiveShadow = Math.abs(z - d) < 23;
      slot.visible = k < 5;
      if (!slot.visible) continue;
      for (const p of torchPoints) {
        if (z + p[2] < d + 0.46 && z + p[2] > d - 32) fire(this.stage.spray, p[0], p[1], z + p[2], 0.92, t);
      }
    }
    const front = Math.floor((d + 27) / 48) * 48;
    this.cliff.root.position.z = front;
    this.mist.position.z = front - 48;
    for (const u of this.cliff.fall) u.value = t;
    for (let i = 0; i < 22; i++) {
      const age = (100 + t * 0.62 + i * 0.618) % 1;
      const x = 11.2 + Math.sin(i * 7.39) * 1.72;
      this.stage.spray.add(
        x,
        -0.34 + age * 2.01,
        Math.sin(i * 2.12) * 5 + front - 48,
        4.1,
        3.37,
        0xb2f5ff,
        0.29 * (1 - age),
      );
    }
  }
}
