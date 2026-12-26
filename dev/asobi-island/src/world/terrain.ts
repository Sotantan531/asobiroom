import * as T from 'three';
import { tiles } from '../game/board';
import { cullGround } from './cells';
import { huts } from './sites';
import { Clay, clamp, lerp, smooth, mix, v, noise, hash, type Point } from './mesh';
import type { Workshop } from './workshop';

// Camera-space X is a direct conversion of the source's 1536px span. Only the
// north ridge gets extra depth, so a viaduct fits between the falls and the mine.
const grade = [
  [0, 1.88],
  [2, 1.88],
  [4, 1.96],
  [7, 1.85],
  [10, 2.04],
  [12, 1.81],
  [14, 1.91],
  [17, 1.83],
  [21, 2.22],
  [23, 2.6],
  [25, 2.85],
  [26, 3.75],
  [27, 4.7],
  [29, 5.6],
  [30, 5.83],
  [32, 7.5],
  [35, 8.4],
  [38, 9.9],
  [41, 10.48],
  [42, 10.2],
  [43, 9.88],
  [44, 8.56],
  [45, 8.12],
  [46, 8.56],
  [47, 9.88],
  [49, 10.14],
  [51, 10.87],
  [53, 12.3],
  [55, 13.54],
  [57, 15.38],
  [61, 16.54],
  [64, 17.12],
  [67, 18.68],
  [69, 20.13],
  [71, 21.77],
  [74, 23.65],
  [76, 25.23],
  [78, 26.98],
  [79, 27.77],
  [80, 28.71],
];
export function elevation(n: number) {
  const i = grade.findIndex((pair) => pair[0] >= n);
  if (i < 1) return grade[Math.max(0, i)][1];
  const [lo, a] = grade[i - 1],
    [hi, b] = grade[i];
  return lerp(a, b, (n - lo) / (hi - lo));
}
const bridgeAnchors = [
  [11.54, -1.63],
  [5.133, 2.63],
  [-0.54, 4.1],
  [-6.214, 3.41],
  [-12.771, 1.267],
];
export function placeTiles() {
  return tiles.map(({ x, y, n }) => {
    const stretch = n < 56 ? 0 : 6.3 * smooth(55, 60, n) + 11 * smooth(66, 73, n);
    // Redistribute the five anchors along the suspension span. The very
    // long spans on the diagram otherwise put the entry and exit on land.
    const span = bridgeAnchors[n - 43];
    if (span) return v(span[0], elevation(n), span[1]);
    return v((x - 768) * 0.078, elevation(n), (y - 512) * 0.078 - stretch);
  });
}
const half = 67,
  north = 70,
  south = 45,
  stride = 0.625;
export const sizeX = Math.ceil((half * 2) / stride) + 1,
  sizeZ = Math.ceil((north + south) / stride) + 1;
const total = sizeX * sizeZ;
const position = (x: number, z: number) => z * sizeX + x;
const worldX = (i: number) => -half + i * stride;
const worldZ = (j: number) => -north + j * stride;

// Nearest shoreline sculpt, with a low sandy spit in front of the lagoon.
function bed(x: number, z: number) {
  const erosion = (noise(x * 0.18, z * 0.18) - 0.45) * 2.55 + (noise(x * 0.5 + 43, z * 0.5) - 0.5) * 0.77;
  const swell = (noise(x * 0.063, z * 0.05) - 0.46) * 6;
  const inland = z + Math.min(11, Math.max(0, -z - 25) * 0.47);
  const coast = Math.hypot(x / 56, (inland + 5.8) / 39.5) + (erosion + swell * 0.54) * 0.021;
  const land = smooth(1.024, 0.876, coast);
  let h = lerp(-2.45, 1.16 + swell * 0.1 + erosion * 0.13, land);
  h +=
    smooth(1, 0.79, coast) *
    (6.55 * smooth(15.7, 5.4, z + erosion + swell * 0.47) +
      2.5 * smooth(6, -6, z) +
      6.85 * smooth(-9, -23, z + swell * 0.8 + erosion) +
      3.5 * smooth(-5, -23, z + erosion) * smooth(35, 45, Math.abs(x)) +
      0.55 * swell +
      0.47 * erosion) *
    smooth(19, 12, z);
  const summit = Math.hypot(x / 36, (inland + 32) / 21);
  h += 13.8 * smooth(1.09, 0.12, summit + erosion * 0.02) * smooth(0.963, 0.82, coast);
  h += 4.3 * smooth(1, 0.25, Math.hypot((Math.abs(x) - 25) / 12, (inland + 25) / 12));
  for (const [cx, cz, , s] of huts) {
    const near = smooth(5.25 * s, 2.85 * s, Math.hypot(cx - x, cz - z));
    h = lerp(h, 1.41 + 0.027 * erosion, near);
  }
  // Sheer walls of the central gorge. The ridge narrows into a stream upstream.
  const cx = -1.5 + Math.sin(z * 0.26) * 1.48;
  const gorge = Math.abs(x - cx) + erosion * 0.65;
  const flare = smooth(-4, 15, z);
  const wall = smooth(8.8 + flare * 4.6, 5.55 + flare * 1.3, gorge);
  const back = smooth(-12.2, -9.4, z + erosion * 0.17);
  const mouth = smooth(21 + erosion, 17, z - gorge * 0.14);
  h = lerp(h, -2.4 + erosion * 0.12, wall * back * mouth);
  // Raise the two sandy spits supporting the canvas and deck chairs.
  for (const [u, w] of [
    [-9.653, 20.548],
    [6.057, 18.19],
    [16.6, 15.76],
  ]) {
    const d = Math.hypot((x - u) * 0.758, z - w - 0.17);
    h = lerp(h, (u === 16.6 ? 1.48 : 1.218) + erosion * 0.036, smooth(u === 16.6 ? 4.5 : 3.45, 1.51, d));
  }
  // Ledge feeding the waterfall beyond the ravine.
  const lip = smooth(6, 4, gorge) * smooth(-18, -15, z) * (1 - back);
  h = lerp(h, 12.25, lip);
  // Caldera floor. Only the viaduct and main trail cross this basin.
  const ravine = smooth(1, 0.65, Math.hypot((x - 1) / 26, (z + 27) / 9) + 0.032 * erosion);
  h = lerp(h, 11.83 + 0.34 * erosion, ravine);
  if (x > 4.2 && x < 15.61 && z < -28.1 && z > -37.533) {
    // Rail adit. Its sloping roof is provided by the actual shoring mesh.
    const a = x - 8.034,
      b = z + 30.487;
    const localX = 0.775 * a + 0.632 * b,
      localZ = -0.632 * a + 0.775 * b;
    const mask =
      smooth(3.151, 2.326, Math.abs(localX)) * smooth(0.724, -0.133, localZ) * smooth(-5.816, -4.813, localZ);
    h = lerp(h, Math.min(17.23, h), mask);
  }
  // Make room for the central sanctuary.
  const plateau = smooth(10.5, 6.5, Math.abs(x)) * smooth(-42, -46, z) * smooth(-60, -54, z);
  h = lerp(h, 27.4, plateau);
  return h;
}

export class Terrain {
  readonly spots = placeTiles();
  readonly heights = new Float32Array(total);
  readonly distances = new Float32Array(total).fill(99);
  readonly pathIndex = new Float32Array(total);
  readonly rect = new T.Vector4(-half, -north, 1 / ((sizeX - 1) * stride), 1 / ((sizeZ - 1) * stride));
  constructor() {
    const weights = new Float32Array(total);
    const sum = new Float32Array(total);
    // Rasterise narrow path corridors instead of evaluating all 80 curves
    // at every terrain vertex. Independent routes are blended at the seams.
    this.spots.slice(1).forEach((b, n) => {
      if ((n >= 43 && n <= 46) || n < 2) return;
      const a = this.spots[n];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        len2 = dx * dx + dz * dz;
      const loX = Math.max(Math.floor((Math.min(a.x, b.x) + half - 7) / stride), 0);
      const hiX = Math.min(Math.ceil((Math.max(a.x, b.x) + half + 7) / stride), sizeX - 1);
      const loZ = Math.max(Math.floor((Math.min(a.z, b.z) + north - 7) / stride), 0);
      const hiZ = Math.min(Math.ceil((Math.max(a.z, b.z) + north + 7) / stride), sizeZ - 1);
      for (let j = loZ; j <= hiZ; j++) {
        for (let i = loX; i <= hiX; i++) {
          const x = worldX(i) - a.x,
            z = worldZ(j) - a.z;
          const f = clamp((x * dx + z * dz) / len2, 0, 1);
          const dist = Math.sqrt((x - f * dx) ** 2 + (z - f * dz) ** 2);
          if (dist > 7) continue;
          const k = position(i, j);
          if (dist < this.distances[k]) {
            this.distances[k] = dist;
            this.pathIndex[k] = n + f;
          }
          const y = lerp(a.y, b.y, smooth(0.25, 0.75, f)) - 0.8;
          const weight = Math.pow(1 - dist / 7, 6);
          sum[k] += y * weight;
          weights[k] += weight;
        }
      }
    });
    for (let j = 0; j < sizeZ; j++) {
      for (let i = 0; i < sizeX; i++) {
        const x = worldX(i),
          z = worldZ(j),
          idx = position(i, j);
        const raw = bed(x, z),
          d = this.distances[idx];
        const pathY = weights[idx] ? sum[idx] / weights[idx] : 0;
        const radius = raw < 0 ? 5.65 : 6.65;
        let surface = lerp(raw, pathY + (0.095 * hash(i, j) - 0.065), smooth(radius, 2.54, d));
        if (this.pathIndex[idx] >= 2 && this.pathIndex[idx] < 24 && z > 18) {
          const spit = 0.849 + 0.073 * noise(0.67 * x, 0.73 * z);
          surface = lerp(surface, Math.max(surface, spit), smooth(6.547, 3.88, d));
        }
        if (z < 8 && z > -7 && Math.abs(x) < 15) {
          // Keep the suspended planks clear of both abutments.
          const t = x < -0.54 ? -(x + 0.54) / 11.36 : (x + 0.54) / 11.74;
          const q = 1 - smooth(2.39, 3.74, Math.abs(z - (4.1 - (x < 0 ? 2.54 : 5.01) * t * t)));
          const soffit = 7.05 + 1.74 * t * t;
          surface = lerp(surface, Math.min(soffit, surface), q);
        }
        this.heights[idx] = surface;
      }
    }
  }
  private at(field: Float32Array, x: number, z: number) {
    const a = clamp((x + half) / stride, 0, sizeX - 1.01),
      b = clamp((z + north) / stride, 0, sizeZ - 1.01);
    const k = position(a | 0, b | 0);
    return lerp(
      lerp(field[k], field[k + 1], a % 1),
      lerp(field[k + sizeX], field[k + sizeX + 1], a % 1),
      b % 1,
    );
  }
  y(x: number, z: number) {
    return this.at(this.heights, x, z);
  }
  p(x: number, z: number, dy = 0) {
    return v(x, this.y(x, z) + dy, z);
  }
  clearance(x: number, z: number) {
    return this.at(this.distances, x, z);
  }
  near(p: Point) {
    return this.at(this.pathIndex, p.x, p.z);
  }
  slope(x: number, z: number) {
    return Math.hypot(this.y(x + 0.5, z) - this.y(x - 0.5, z), this.y(x, z + 0.5) - this.y(x, z - 0.5));
  }
  readonly ao = new Float32Array(total).fill(1);
  shade(x: number, z: number, r: number, weight: number) {
    const cx = (x + half) / stride,
      cz = (z + north) / stride,
      range = r / stride;
    for (let j = Math.max(0, Math.floor(cz - range)); j <= Math.min(sizeZ - 1, cz + range); j++)
      for (let i = Math.max(0, Math.floor(cx - range)); i <= Math.min(sizeX - 1, cx + range); i++) {
        const k = position(i, j);
        const d = Math.sqrt((i - cx) ** 2 + (j - cz) ** 2) / range;
        this.ao[k] = Math.max(0.18, this.ao[k] * (1 - weight * smooth(1, 0.1, d)));
      }
  }
  private bathymetry = new Float32Array(total).fill(-4);
  reef(x: number, z: number, r: number, submerged = 0) {
    const cx = (x + half) / stride,
      cz = (z + north) / stride;
    const range = (r + 2.66) / stride;
    for (let k = Math.max(0, Math.floor(cz - range)); k <= Math.min(sizeZ - 1, cz + range); k++)
      for (let i = Math.max(0, Math.floor(cx - range)); i <= Math.min(sizeX - 1, cx + range); i++) {
        const j = position(i, k);
        const h = Math.min(-submerged, -(Math.hypot(k - cz, i - cx) * stride - r) * 0.74 - submerged);
        this.bathymetry[j] = Math.max(this.bathymetry[j], h);
      }
  }
  depthMap() {
    const data = new Uint8Array(total * 4);
    for (let i = 0; i < total; i++) {
      data[i * 4] = clamp(Math.max(this.heights[i], this.bathymetry[i]) / 7 + 0.5, 0, 1) * 255;
      data[i * 4 + 3] = 255;
    }
    const tex = new T.DataTexture(data, sizeX, sizeZ);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }
}

export function shapeTerrain(ws: Workshop) {
  const field = ws.terrain;
  const sand = 0xffe1a2,
    rock = 0x69635e,
    grass = 0x56ad24;
  const geo = new Clay();
  for (let j = 0; j < sizeZ; j++)
    for (let i = 0; i < sizeX; i++) {
      const idx = position(i, j);
      const x = worldX(i),
        z = worldZ(j),
        y = field.heights[idx],
        d = field.distances[idx];
      const f = field.slope(x, z);
      const n = noise(x * 0.56, z * 0.56);
      const summit = smooth(12.6, 16.2, y - 0.25 * n);
      const green = smooth(1.6, 4.6, y + n * 0.9) * smooth(2, 3, d);
      const coast = mix(0x63cfd0, sand, smooth(-2, 0.12, y));
      const base = mix(coast, grass, green);
      base.lerp(new T.Color(rock), smooth(0.55, 1.4, f));
      base.lerp(new T.Color(0x584959), Math.max(summit, smooth(-15, -21, z)));
      if (y > 2 && y < 13) base.lerp(new T.Color(0x3c7530), 0.55 * smooth(0.56, 0.13, f));
      let ao = 0;
      for (const [dx, dz] of [
        [2, 0],
        [0, 2],
        [-2, 0],
        [0, -2],
      ]) {
        ao += clamp((field.y(x + dx, z + dz) - y) * 0.48, 0, 1);
      }
      const light =
        field.ao[idx] *
        (0.734 + 0.248 * n + 0.173 * hash(i, j)) *
        (1 - 0.158 * ao) *
        (0.33 + smooth(1.91, 2.94, d) * 0.67);
      geo.vertex(v(x, y, z), base, 'raw', (x + y * 0.415) / 7.4, (z + y * 0.652) / 7.4, light);
      if (j && i) geo.quad(idx - sizeX - 1, idx - 1, idx, idx - sizeX);
    }
  const grain = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256,
      z = i >> 8;
    const r = hash(i, 621);
    const line = Math.sin(0.29 * x + 1.74 * Math.sin(z * 0.062) + 1.3 * Math.sin(z * 0.012 + x * 0.041));
    const g = clamp(
      181 + hash(i, 529) * 73 + 16 * noise(x * 0.17, z * 0.17) + line * 7 - (r < 0.043 ? 83 : 0),
      0,
      255,
    );
    grain[4 * i] = grain[4 * i + 1] = grain[4 * i + 2] = g;
    grain[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(grain, 256, 256);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    bumpMap: map,
    bumpScale: 0.051,
    roughness: 0.88,
  });
  cullGround(
    ws,
    geo.finish(ws.root, mat, 'Sand, riverbed, forest floor and volcanic ridge', false, true),
    8,
    0.65,
  );
}
