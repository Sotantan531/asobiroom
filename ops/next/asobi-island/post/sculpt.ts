import * as T from 'three';
import { Clay, Finish as F, TAU, v, offset, type Point } from '../world/mesh';

export const ivory = 0xfff3cb,
  white = 0xfffcf6,
  gold = 0xffb728,
  honey = 0xb9681b,
  wood = 0x824321,
  navy = 0x18203c,
  red = 0xe53224,
  ink = 0x241528,
  teal = 0x037e92;

export function group(owner: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  owner.add(g);
  return g;
}

// A camera can frame the live preview in its part of the screen or fill
// the exact print rectangle. Never derive postcard resolution from CSS pixels.
export function frameOf(canvas: HTMLCanvasElement, panel: HTMLElement, print = false) {
  if (print) return { w: canvas.width, h: canvas.height, x: 0, y: 0, W: canvas.width, H: canvas.height };
  const { width: W, height: H, top, left } = canvas.getBoundingClientRect();
  const r = panel.getBoundingClientRect();
  return { w: r.width, h: r.height, x: left - r.left, y: top - r.top, W, H };
}
type Draw = (c: Clay) => void;

// Vertex shading, seam normals, profiles and the same indexed mesh batching
// used by the rest of ASOBI ISLAND. The objects created here are owned by
// one scene layer, never by the main board, heroes or shared environment.
export class Kit {
  readonly root = new T.Group();
  readonly matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.03 });
  readonly gloss = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.095 });
  readonly foil = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.28,
    side: T.DoubleSide,
  });
  readonly lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide });
  private geometry = new Set<T.BufferGeometry>();
  private paints = new Set<T.Material>();
  constructor() {
    this.paints.add(this.matte);
    this.paints.add(this.gloss);
    this.paints.add(this.foil);
    this.paints.add(this.lamp);
  }
  own<A extends T.Material>(material: A) {
    this.paints.add(material);
    return material;
  }
  sculpt(parent: T.Object3D, name: string, draw: Draw, paint: T.Material = this.matte) {
    const clay = new Clay();
    draw(clay);
    const item = clay.finish(parent, paint, name, false, true);
    this.geometry.add(item.geometry);
    return item;
  }
  dispose() {
    this.root.removeFromParent();
    for (const g of this.geometry) g.dispose();
    for (const m of this.paints) m.dispose();
    this.root.clear();
    this.geometry.clear();
    this.paints.clear();
  }
}

export function arc(
  c: Clay,
  pos: Point,
  r: number,
  start: number,
  end: number,
  radius: number,
  paint: number,
  n = 18,
) {
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const a = start + ((end - start) * i) / n;
    return offset(pos, r * Math.cos(a), r * Math.sin(a), 0);
  });
  c.pipe(points, radius, paint, F.Gilt, 7);
}
export function hoop(c: Clay, pos: Point, r: number, radius: number, paint: number, n = 28) {
  arc(c, pos, r, 0, TAU, radius, paint, n);
}
export function letter(c: Clay, pos: Point, width: number, seal = red) {
  c.place(pos, 0, width, () => {
    c.block(v(), 1, 0.602, 0.055, ivory, F.Canvas, 0.03);
    c.sheet(v(-0.45, 0.267, 0.031), v(0, -0.074, 0.04), v(0.45, 0.267, 0.031), v(0, 0.272, 0.032), white);
    c.pipe([v(-0.463, 0.257, 0.037), v(0, -0.074, 0.046), v(0.463, 0.257, 0.037)], 0.012, honey);
    for (const side of [-1, 1])
      c.post(v(0.47 * side, -0.254, 0.031), v(0.13 * side, 0.013, 0.031), 0.008, honey);
    c.oval(v(0, -0.074, 0.054), 0.103, 0.103, 0.034, seal, F.Gilt, 11, 4);
    c.badge(v(0, -0.074, 0.087), 0.069, 0.015, ivory, 5);
  });
}
export function ribbon(c: Clay, a: Point, b: Point, sag: number, count: number, colors: readonly number[]) {
  const at = (t: number) =>
    a
      .clone()
      .lerp(b, t)
      .add(v(0, -4 * t * (1 - t) * sag, 0));
  c.pipe(
    Array.from({ length: count + 1 }, (_, i) => at(i / count)),
    0.016,
    wood,
    F.Cord,
    5,
  );
  for (let i = 0; i < count; i++) {
    const p = at((i + 0.1) / count),
      q = at((i + 0.87) / count),
      tip = at((i + 0.48) / count);
    const w = p.distanceTo(q);
    tip.y -= w * 1.21;
    tip.z += w * (0.29 + 0.12 * Math.sin(i * 1.42));
    const j = c.vertex(p, colors[i % colors.length], F.Canvas, 0.08, 0.95);
    c.vertex(tip, colors[i % colors.length], F.Canvas, 0.5, 0.02, 0.83);
    c.vertex(q, colors[i % colors.length], F.Canvas, 0.94, 0.95);
    c.tri(j, j + 1, j + 2);
    c.post(p, q, 0.014, ivory, F.Cord, 5);
  }
}
