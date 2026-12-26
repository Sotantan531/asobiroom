import * as T from 'three';
import { rng } from '../sim/base';

export type V = T.Vector3;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const axisY = v(0, 1, 0),
  axisZ = v(0, 0, 1),
  axisX = v(1, 0, 0);
export const tau = Math.PI * 2;
export enum Skin {
  Plain,
  Wood,
  Deck,
  Bark,
  Rope,
  Stone,
  Crags,
  Sand,
  Steel,
  Leaf,
  Crown,
  Thatch,
  Cloth,
  Glyph,
  Melt,
  Grit,
}
const colors = new Map<number, T.Color>();
function rgb(n: number) {
  let c = colors.get(n);
  if (!c) {
    c = new T.Color(n);
    colors.set(n, c);
  }
  return c;
}

export function stageMaterial(quality: number) {
  // Keep the UVs and vertex colours active on the very first frame, including
  // slower connections. An empty Three texture samples as black.
  const map = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
    map,
    side: T.DoubleSide,
  });
  let disposed = false;
  mat.addEventListener('dispose', () => {
    disposed = true;
  });
  new T.TextureLoader().load(new URL('./surface.webp', import.meta.url).href, (atlas) => {
    if (disposed) {
      atlas.dispose();
      return;
    }
    atlas.colorSpace = T.SRGBColorSpace;
    atlas.anisotropy = quality > 1 ? 4 : 2;
    mat.map = atlas;
    map.dispose();
  });
  // The atlas assigns a physical response to each surface in the batch. Tile 8
  // is polished bronze/steel, 14 is self-lit, 1 and 2 are sealed deck planks.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      vec2 tile = floor(vec2(vMapUv.x,1.0-vMapUv.y)*4.0);
      float atlasId = tile.y*4.0+tile.x;
      float isMetal = float(atlasId==8.0);
      roughnessFactor = mix(roughnessFactor,0.35,isMetal);
      if(atlasId==1.0||atlasId==2.0){
        roughnessFactor=0.46;
        vec2 part=fract(vMapUv*4.);
        float edge=min(part.y,1.-part.y);
        float groove=mix(.37,1.,smoothstep(.019,.122,edge));
        float cut=mix(.63,1.,smoothstep(.023,.054,min(part.x,1.-part.x)));
        diffuseColor.rgb*=groove*cut;
        diffuseColor.rgb+=vec3(.07,.036,.019)*(1.-smoothstep(.0,.023,abs(part.y-.114)));
      }
      if(atlasId==10.0||atlasId==9.0){
        diffuseColor.rgb*=vec3(1.12,1.04,.8);
        totalEmissiveRadiance+=diffuseColor.rgb*.041;
      }
      if(atlasId==14.0) {totalEmissiveRadiance=diffuseColor.rgb*1.75;roughnessFactor=.42;}
    `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
      #include <metalnessmap_fragment>
      metalnessFactor=isMetal*0.63;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      if(isMetal>.5){
        vec3 ray=normalize(vViewPosition);
        float rim=pow(1.-max(0.,dot(normal,ray)),2.);
        float band=pow(max(0.,1.-abs(dot(normalize(vec3(.18,.93,.36)),reflect(-ray,normal))+.26)),14.);
        outgoingLight+=diffuseColor.rgb*(.21+.41*rim)+vec3(1.,.84,.57)*band*.52;
      }
      #include <opaque_fragment>
    `,
      );
  };
  return mat;
}

// Model batches reduce submission overhead. Bevels use split vertices at
// ridges, round surfaces share their indexed grid and smooth normals.
export class Batch {
  private readonly xyz: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly indices: number[] = [];
  readonly random: () => number;
  constructor(seed = 113) {
    this.random = rng(seed);
  }
  get size() {
    return this.xyz.length / 3;
  }
  point(p: V, tint: number, skin: Skin, u: number, w: number, light = 1) {
    this.xyz.push(p.x, p.y, p.z);
    const c = rgb(tint);
    this.color.push(c.r * light, c.g * light, c.b * light);
    this.uv.push(
      ((skin % 4) + 0.024 + u * 0.952) * 0.25,
      1 - (Math.floor(skin / 4) + 0.024 + w * 0.952) * 0.25,
    );
  }
  quad(a: V, b: V, c: V, d: V, tint: number, skin = Skin.Plain, light = 1, top = light) {
    const i = this.size;
    this.point(a, tint, skin, 0, 1, light);
    this.point(b, tint, skin, 1, 1, light);
    this.point(c, tint, skin, 1, 0, top);
    this.point(d, tint, skin, 0, 0, top);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a: V, b: V, c: V, tint: number, skin = Skin.Plain, light = 1, top = light) {
    const i = this.size;
    this.point(a, tint, skin, 0, 1, light);
    this.point(b, tint, skin, 1, 1, light);
    this.point(c, tint, skin, 0.5, 0, top);
    this.indices.push(i, i + 1, i + 2);
  }
  grid(
    nx: number,
    ny: number,
    color: number,
    skin: Skin,
    sample: (u: number, w: number, i: number, j: number) => V,
    shade?: (u: number, w: number, i: number, j: number) => number,
  ) {
    const start = this.size;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          w = j / ny,
          p = sample(u, w, i, j);
        this.point(p, color, skin, u, 1 - w, shade ? shade(u, w, i, j) : 1);
        if (i && j) {
          const k = start + (nx + 1) * j + i;
          this.indices.push(k - nx - 2, k - nx - 1, k, k - nx - 2, k, k - 1);
        }
      }
  }
  // A bevelled rectangular extrusion with a tangent frame. Use width
  // across the section, thickness in the local up direction.
  beam(
    a: V,
    b: V,
    width: number,
    height: number,
    color: number,
    skin = Skin.Wood,
    r = 0,
    up = axisY,
    light = 1,
  ) {
    const f = b.clone().sub(a),
      len = f.length();
    if (len < 1e-6) return;
    f.multiplyScalar(1 / len);
    const s = v()
      .crossVectors(f, Math.abs(f.dot(up)) > 0.996 ? axisZ : up)
      .normalize();
    const t = v().crossVectors(s, f).normalize();
    const w = width * 0.5,
      h = height * 0.5;
    r = Math.min(r, w * 0.88, h * 0.88, len * 0.2);
    const outline = r
      ? [
          [-w + r, -h],
          [w - r, -h],
          [w, -h + r],
          [w, h - r],
          [w - r, h],
          [-w + r, h],
          [-w, h - r],
          [-w, -h + r],
        ]
      : [
          [-w, -h],
          [w, -h],
          [w, h],
          [-w, h],
        ];
    const back = outline.map(([x, y]) => a.clone().addScaledVector(s, x).addScaledVector(t, y));
    const front = outline.map(([x, y]) => b.clone().addScaledVector(s, x).addScaledVector(t, y));
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      const ao = light * (0.88 + (0.105 * (outline[i][1] + outline[j][1])) / h);
      this.quad(back[i], front[i], front[j], back[j], color, skin, ao);
      if (i > 0 && j) {
        this.tri(back[0], back[i], back[j], color, skin, light * 0.87);
        this.tri(front[0], front[j], front[i], color, skin, light * 0.87);
      }
    }
  }
  box(
    center: V,
    width: number,
    height: number,
    depth: number,
    tint: number,
    skin = Skin.Wood,
    bevel = 0,
    angle = 0,
  ) {
    const dir = v(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(width * 0.5);
    this.beam(center.clone().sub(dir), center.clone().add(dir), depth, height, tint, skin, bevel);
  }
  // Sweep a taper along any 3D arc, maintaining a parallel cross-section frame.
  sweep(
    path: V[],
    radii: number | number[],
    color: number,
    skin = Skin.Plain,
    sides = 8,
    cap = true,
    light = 1,
  ) {
    const n = path.length;
    if (n < 2) return;
    const X: V[] = [],
      Y: V[] = [];
    for (let j = 0; j < n; j++) {
      const dir = path[Math.min(n - 1, j + 1)]
        .clone()
        .sub(path[Math.max(0, j - 1)])
        .normalize();
      const ref = j === 0 ? (Math.abs(dir.y) < 0.9 ? axisY : axisZ) : X[j - 1];
      const y = v().crossVectors(dir, ref).normalize();
      X.push(v().crossVectors(y, dir));
      Y.push(y);
    }
    const p = (u: number, j: number) => {
      const a = u * tau,
        r = typeof radii === 'number' ? radii : radii[j];
      return path[j]
        .clone()
        .addScaledVector(X[j], r * Math.cos(a))
        .addScaledVector(Y[j], r * Math.sin(a));
    };
    this.grid(
      sides,
      n - 1,
      color,
      skin,
      (u, _w, _i, j) => p(u, j),
      (_u, w) => light * (0.8 + 0.26 * w),
    );
    if (cap) {
      for (let i = 0; i < sides; i++) {
        this.tri(path[0], p((i + 1) / sides, 0), p(i / sides, 0), color, skin, 0.75 * light);
        this.tri(path[n - 1], p(i / sides, n - 1), p((i + 1) / sides, n - 1), color, skin, 1.12 * light);
      }
    }
  }
  rod(a: V, b: V, r: number, color: number, skin = Skin.Plain, sides = 8, r2 = r, cap = true) {
    this.sweep([a, b], [r, r2], color, skin, sides, cap);
  }
  ring(
    center: V,
    rad: number,
    width: number,
    color: number,
    skin = Skin.Steel,
    segments = 32,
    axis = axisY,
    detail = 6,
  ) {
    const x = v()
      .crossVectors(axis, Math.abs(axis.y) < 0.94 ? axisY : axisZ)
      .normalize();
    const z = v().crossVectors(x, axis);
    const path = Array.from({ length: segments + 1 }, (_, i) => {
      const a = (tau * i) / segments;
      return center
        .clone()
        .addScaledVector(x, rad * Math.cos(a))
        .addScaledVector(z, rad * Math.sin(a));
    });
    this.sweep(path, width, color, skin, detail, false);
  }
  ball(center: V, rx: number, ry: number, rz: number, color: number, skin = Skin.Plain, seg = 12, rows = 8) {
    const p = (u: number, w: number) => {
      const a = tau * u,
        b = Math.PI * (w - 0.5);
      return v(
        center.x + rx * Math.cos(a) * Math.cos(b),
        center.y + ry * Math.sin(b),
        center.z - rz * Math.sin(a) * Math.cos(b),
      );
    };
    // Pole fans avoid coincident vertices on degenerate quads.
    this.grid(
      seg,
      rows - 2,
      color,
      skin,
      (u, w) => p(u, (1 + w * (rows - 2)) / rows),
      (_u, w) => 0.61 + w * 0.55,
    );
    for (let i = 0; i < seg; i++) {
      this.tri(
        p((i + 1) / seg, 1 / rows),
        p(i / seg, 1 / rows),
        v(center.x, center.y - ry, center.z),
        color,
        skin,
        0.61,
      );
      this.tri(
        p(i / seg, (rows - 1) / rows),
        p((i + 1) / seg, (rows - 1) / rows),
        v(center.x, center.y + ry, center.z),
        color,
        skin,
        1.15,
      );
    }
  }
  // Interlocking stone, hewn rock or faceted mossy crown with asymmetric faces.
  rock(base: V, rx: number, h: number, rz: number, color: number, skin = Skin.Crags, seg = 8, moss?: number) {
    const random = this.random;
    const phase = random() * tau;
    const jag = skin === Skin.Crown ? 0.36 : 0.22;
    const x = (random() - 0.5) * 0.32,
      z = (random() - 0.5) * 0.32;
    const radii = Array.from({ length: seg }, () => 1 + (random() - 0.5) * jag * 1.4);
    const levels = [0, 0.33 + random() * 0.17, 0.83, 0.975];
    const scale = skin === Skin.Crown ? [0.52, 1, 0.83, 0.41] : [1, 0.95, 0.67, 0.44];
    const rings = levels.map((level, j) =>
      radii.map((r, i) => {
        const a = (tau * i) / seg + phase + random() * 0.09;
        const d = r * scale[j] * (1 + (random() - 0.5) * jag);
        const t = level + (j === 0 ? 0 : (random() - 0.5) * (j === 3 ? 0.042 : 0.16));
        return v(
          base.x + (x * t + d * Math.sin(a)) * rx,
          base.y + t * h,
          base.z + (z * t + d * Math.cos(a)) * rz,
        );
      }),
    );
    const middle = v(base.x + x * rx, base.y + h * 1.04, base.z + z * rz);
    for (let i = 0; i < seg; i++) {
      const k = (i + 1) % seg;
      for (let j = 0; j < 3; j++) {
        const lo = rings[j],
          hi = rings[j + 1];
        const face = 0.82 + random() * 0.3;
        const shade = [0.38, 0.79, 0.96, 1.15];
        const green = moss && j === 2;
        this.quad(
          lo[i],
          lo[k],
          hi[k],
          hi[i],
          green ? moss! : color,
          green ? Skin.Crown : skin,
          shade[j] * face,
          shade[j + 1] * face,
        );
      }
      this.tri(rings[3][i], rings[3][k], middle, moss ?? color, moss ? Skin.Crown : skin, 1.13, 1.19);
    }
  }
  seal(center: V, radius: number, points = 5, planeX = axisX, planeY = axisY, tint = 0xffc234) {
    const forward = v().crossVectors(planeX, planeY).normalize();
    const tip = center.clone().addScaledVector(forward, radius * 0.28);
    const point = (k: number, scale: number) => {
      const a = (k * tau) / points;
      return center
        .clone()
        .addScaledVector(planeX, Math.sin(a) * radius * scale)
        .addScaledVector(planeY, Math.cos(a) * radius * scale);
    };
    for (let i = 0; i < points; i++) {
      const peak = point(i, points === 8 ? (i % 2 ? 0.69 : 1) : 1);
      const left = point(i - 0.5, 0.44),
        right = point(i + 0.5, 0.44);
      this.tri(peak, left, tip, 0xffec7b, Skin.Steel, 1.6, 1.3);
      this.tri(right, peak, tip, tint, Skin.Steel, 1.0, 0.85);
      for (const q of [left, right]) {
        this.quad(
          peak,
          q,
          q.clone().addScaledVector(forward, -radius * 0.105),
          peak.clone().addScaledVector(forward, -radius * 0.105),
          0xac4c10,
          Skin.Steel,
        );
      }
    }
  }
  deform(transform: (p: V) => V, start = 0) {
    const point = v();
    for (let k = start * 3; k < this.xyz.length; k += 3) {
      const q = transform(point.fromArray(this.xyz, k));
      this.xyz[k] = q.x;
      this.xyz[k + 1] = q.y;
      this.xyz[k + 2] = q.z;
    }
    return this;
  }
  geometry() {
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    mesh.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    mesh.setAttribute('color', new T.Float32BufferAttribute(this.color, 3));
    mesh.setIndex(this.indices);
    mesh.computeVertexNormals();
    mesh.computeBoundingSphere();
    return mesh;
  }
  mesh(parent: T.Object3D, material: T.Material, shadow = true, receive = true) {
    const m = new T.Mesh(this.geometry(), material);
    m.castShadow = shadow;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }
}
