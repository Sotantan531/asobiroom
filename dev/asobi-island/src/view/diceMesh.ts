import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector2,
  Vector3,
  ShapeUtils,
  Color,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { faces, type Metal } from '../game/dice';
import { normals } from './diceMotion';

const pips = [
  [[0, 0]],
  [[0, 0]],
  [
    [-1, -1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ],
  [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
    [0, 0],
  ],
  [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
];
const samples = 32;
const axis = new Vector3(0, 0, 1);
const point = new Vector3(),
  normal = new Vector3();
class Surface {
  v: number[] = [];
  n: number[] = [];
  index: number[] = [];
  q = new Quaternion();
  add(x: number, y: number, z: number, nx = 0, ny = 0, nz = 1) {
    point.set(x, y, z).applyQuaternion(this.q);
    normal.set(nx, ny, nz).applyQuaternion(this.q);
    this.v.push(point.x, point.y, point.z);
    this.n.push(normal.x, normal.y, normal.z);
    return this.v.length / 3 - 1;
  }
  mesh(mat: Material) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(this.v, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    geo.setIndex(this.index);
    geo.computeBoundingSphere();
    return new Mesh(geo, mat);
  }
}
const circle = (x: number, y: number, r: number, ratio = 1) =>
  Array.from({ length: samples }, (_, i) => {
    const t = (i * 2 * Math.PI) / samples;
    return new Vector2(x + r * Math.cos(t) * ratio, y + r * Math.sin(t));
  });
function hollow(s: Surface, x: number, y: number, r: number, ratio: number, profile: number[][]) {
  let last = -1;
  for (const [k, z, u, v] of profile) {
    const start = s.v.length / 3;
    const denom = Math.sqrt(u * u + v * v);
    for (let i = 0; i < samples; i++) {
      const a = (i * Math.PI * 2) / samples,
        c = Math.cos(a),
        d = Math.sin(a);
      s.add(x + c * k * r * ratio, y + d * k * r, 0.5 - z, (c * u) / denom, (d * u) / denom, v / denom);
      if (last >= 0) {
        const j = (i + 1) % samples;
        s.index.push(last + i, last + j, start + i);
        if (k > 0) s.index.push(last + j, start + j, start + i);
      }
    }
    last = start;
  }
}
// Hollow out the planar faces of a rounded cube. A bevel catches highlights
// around each opening. A separate dark bowl slopes down into the die.
function model(metal: Metal) {
  const s = new Surface(),
    ink = new Surface(),
    box = new RoundedBoxGeometry(1, 1, 1, 6, 0.126);
  const xyz = box.getAttribute('position'),
    n = box.getAttribute('normal');
  let omitted = 0;
  for (let i = 0; i < xyz.count; i += 3) {
    if ([0, 1, 2].some((c) => [0, 1, 2].every((j) => Math.abs(n.getComponent(i + j, c)) > 0.999999))) {
      omitted++;
      continue;
    }
    for (let j = i; j < i + 3; j++)
      s.index.push(s.add(xyz.getX(j), xyz.getY(j), xyz.getZ(j), n.getX(j), n.getY(j), n.getZ(j)));
  }
  box.dispose();
  if (omitted !== 12) throw Error('Rounded cube face topology changed');
  const a = 0.374;
  for (const [i, value] of faces[metal].entries()) {
    s.q.setFromUnitVectors(axis, normals[i]);
    ink.q.copy(s.q);
    const edge = [new Vector2(-a, -a), new Vector2(a, -a), new Vector2(a, a), new Vector2(-a, a)];
    const r = value === 0 ? 0.237 : value === 1 ? 0.118 : 0.101;
    const ratio = value === 0 ? 0.77 : 1;
    const holes = pips[value].map(([x, y]) => circle(x * 0.246, y * 0.233, r, ratio));
    const indices = ShapeUtils.triangulateShape(edge, holes),
      first = s.v.length / 3;
    for (const v of [edge, ...holes].flat()) s.add(v.x, v.y, 0.5);
    for (const f of indices) s.index.push(first + f[0], first + f[1], first + f[2]);
    for (const [x, y] of pips[value]) {
      hollow(s, x * 0.246, y * 0.233, r, ratio, [
        [1, 0, 0, 1],
        [0.94, 0.001, -0.44, 0.93],
        [0.882, 0.006, -0.83, 0.56],
        [0.86, 0.012, -1, 0.23],
      ]);
      if (value) {
        hollow(ink, x * 0.246, y * 0.233, r, ratio, [
          [0.86, 0.012, -1, 0.27],
          [0.82, 0.025, -0.9, 0.53],
          [0.66, 0.043, -0.6, 0.8],
          [0.44, 0.054, -0.36, 0.97],
          [0.2, 0.06, -0.18, 1],
          [0, 0.061, 0, 1],
        ]);
      } else {
        // Bronze zero is an engraved ring, legible even when it is the only upward face.
        hollow(ink, 0, 0, r, ratio, [
          [0.86, 0.012, -1, 0.2],
          [0.78, 0.027, -0.6, 0.8],
          [0.63, 0.035, 0, 1],
          [0.47, 0.022, 0.79, 0.66],
          [0.413, 0.012, 0.98, 0.25],
        ]);
        hollow(s, 0, 0, r, ratio, [
          [0.413, 0.012, 0.98, 0.25],
          [0.385, 0.006, 0.74, 0.65],
          [0.35, 0.001, 0.4, 0.9],
          [0.32, 0, 0, 1],
          [0, 0, 0, 1],
        ]);
      }
    }
  }
  const color = new Color({ white: '#fff3de', gold: '#ffbf08', silver: '#e1f2ff', bronze: '#ee8c53' }[metal]);
  const body = new MeshStandardMaterial({
    color,
    roughness: metal === 'white' ? 0.285 : 0.225,
    metalness: metal === 'white' ? 0.06 : metal === 'gold' ? 0.7 : 0.79,
    envMapIntensity: metal === 'white' ? 0.55 : 1.64,
    emissive: color,
    emissiveIntensity: metal === 'white' ? 0.078 : metal === 'gold' ? 0.42 : 0.16,
  });
  body.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pDie;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pDie=position;');
    shader.fragmentShader =
      'varying vec3 pDie;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     float sand=fract(sin(dot(floor(pDie*175.),vec3(32.89,61.23,13.43)))*4618.32);
     diffuseColor.rgb *= .974+.052*sand;
     `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
       float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.7);
       outgoingLight += rim * vec3(2.1,1.55,.73);
       #include <opaque_fragment>`,
        );
  };
  const flat = new MeshStandardMaterial({
    color: metal === 'gold' ? 0x56230c : 0x311915,
    roughness: 0.46,
    metalness: 0.08,
  });
  const root = new Group();
  root.add(s.mesh(body), ink.mesh(flat));
  root.name = 'DIE • ' + metal;
  return root;
}
const cache = new Map<Metal, Group>();
export function makeDie(metal: Metal) {
  if (!cache.has(metal)) cache.set(metal, model(metal));
  return cache.get(metal)!.clone();
}
export function disposeDice() {
  for (const root of cache.values())
    root.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  cache.clear();
}
