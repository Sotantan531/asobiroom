/**
 * Offline cosine-weighted contact lighting. It is intentionally independent of the renderer
 * and requires no artist workstation software. Regenerate after modifying any body or hair.
 *
 * node --import tsx tools/characters/occlusion.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { BufferGeometry } from 'three';
import { makeBody, reliefName } from '../../src/art/sculpt.ts';
import { TAU } from '../../src/art/geometry.ts';

const dir = 'public/models';
const clean = process.argv.includes('--clean');
const verify = process.argv.includes('--check');
const draft = process.argv.includes('--draft');
const rays = draft ? 24 : 112;
const distance = 0.153;

interface Node {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  start: number;
  end: number;
  next: number;
  leaf: boolean;
}

/** Build a small linear bounding volume hierarchy once for each bind mesh. */
function makeSampler(geometry: BufferGeometry) {
  const p = geometry.getAttribute('position').array;
  const index = geometry.getIndex()!.array;
  const centers = new Float32Array(index.length);
  const points = Float32Array.from({ length: index.length * 3 });
  const order: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3;
    for (let k = 0; k < 3; k++) {
      points[i * 3 + k] = p[a + k];
      points[i * 3 + k + 3] = p[b + k] - p[a + k];
      points[i * 3 + k + 6] = p[c + k] - p[a + k];
      centers[i + k] = (p[a + k] + p[b + k] + p[c + k]) / 3;
    }
    order.push(i);
  }
  const nodes: Node[] = [];
  function subdivide(start: number, end: number) {
    const box: Node = { x0: 10, y0: 10, z0: 10, x1: -10, y1: -10, z1: -10, start, end, next: 0, leaf: false };
    nodes.push(box);
    for (let i = start; i < end; i++) {
      for (let k = 0; k < 3; k++) {
        const j = index[order[i] + k] * 3;
        box.x0 = Math.min(box.x0, p[j]);
        box.x1 = Math.max(box.x1, p[j]);
        box.y0 = Math.min(box.y0, p[j + 1]);
        box.y1 = Math.max(box.y1, p[j + 1]);
        box.z0 = Math.min(box.z0, p[j + 2]);
        box.z1 = Math.max(box.z1, p[j + 2]);
      }
    }
    if (end - start <= 8) box.leaf = true;
    else {
      const dx = box.x1 - box.x0,
        dy = box.y1 - box.y0,
        dz = box.z1 - box.z0;
      const axis = dx > dy && dx > dz ? 0 : dy > dz ? 1 : 2;
      const entries = order.slice(start, end).sort((a, b) => centers[a + axis] - centers[b + axis]);
      for (let i = start; i < end; i++) order[i] = entries[i - start];
      const mid = (start + end) >> 1;
      subdivide(start, mid);
      subdivide(mid, end);
    }
    box.next = nodes.length;
  }
  subdivide(0, order.length);
  // Möller–Trumbore intersections against only the leaf triangles within local range.
  return (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) => {
    let nearest = distance;
    const invx = 1 / (dx || 1e-8),
      invy = 1 / (dy || 1e-8),
      invz = 1 / (dz || 1e-8);
    for (let i = 0; i < nodes.length;) {
      const n = nodes[i];
      const a = (n.x0 - ox) * invx,
        b = (n.x1 - ox) * invx,
        c = (n.y0 - oy) * invy,
        d = (n.y1 - oy) * invy,
        e = (n.z0 - oz) * invz,
        f = (n.z1 - oz) * invz;
      const near = Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f), 0);
      const far = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f), nearest);
      if (near > far) {
        i = n.next;
        continue;
      }
      i++;
      if (!n.leaf) continue;
      for (let q = n.start; q < n.end; q++) {
        const k = order[q] * 3;
        const ax = points[k + 3],
          ay = points[k + 4],
          az = points[k + 5],
          bx = points[k + 6],
          by = points[k + 7],
          bz = points[k + 8];
        const hx = dy * bz - dz * by,
          hy = dz * bx - dx * bz,
          hz = dx * by - dy * bx;
        const det = ax * hx + ay * hy + az * hz;
        if (Math.abs(det) < 1e-10) continue;
        const inv = 1 / det;
        const sx = ox - points[k],
          sy = oy - points[k + 1],
          sz = oz - points[k + 2];
        const u = inv * (sx * hx + sy * hy + sz * hz);
        if (u < 0 || u > 1) continue;
        const qx = sy * az - sz * ay,
          qy = sz * ax - sx * az,
          qz = sx * ay - sy * ax;
        const v = inv * (dx * qx + dy * qy + dz * qz);
        if (v < 0 || u + v > 1) continue;
        const along = inv * (bx * qx + by * qy + bz * qz);
        if (along > 1e-5 && along < nearest) nearest = along;
      }
    }
    return 1 - nearest / distance;
  };
}

function bake(geometry: BufferGeometry) {
  const test = makeSampler(geometry);
  const p = geometry.getAttribute('position').array;
  const n = geometry.getAttribute('normal').array;
  const indices = geometry.getIndex()!.array;
  const count = p.length / 3;
  const visibility = new Float32Array(count);
  const directions = [];
  for (let j = 0; j < rays; j++) {
    const angle = TAU * 0.61803398875 * j;
    const r = (j + 0.5) / rays;
    directions.push([Math.sqrt(r) * Math.cos(angle), Math.sqrt(r) * Math.sin(angle), Math.sqrt(1 - r)]);
  }
  for (let i = 0; i < count; i++) {
    const id = i * 3,
      nx = n[id],
      ny = n[id + 1],
      nz = n[id + 2];
    // Offset by less than a stitch width so thin trims cast a short, local shadow.
    const ox = p[id] + nx * 0.0017,
      oy = p[id + 1] + ny * 0.0017,
      oz = p[id + 2] + nz * 0.0017;
    const s = nz < 0 ? -1 : 1;
    const a = -1 / (s + nz),
      b = nx * ny * a;
    const tx = 1 + s * nx * nx * a,
      ty = s * b,
      tz = -nx * s;
    const ux = b,
      uy = s + ny * ny * a,
      uz = -ny;
    let hits = 0;
    for (const d of directions) {
      const x = d[0],
        y = d[1],
        z = d[2];
      const value = test(
        ox,
        oy,
        oz,
        tx * x + ux * y + nx * z,
        ty * x + uy * y + ny * z,
        tz * x + uz * y + nz * z,
      );
      hits += value * value;
    }
    visibility[i] = 1 - hits / rays;
  }
  // Blur only across topologically connected points. Never spread shadows between clothes and skin.
  const sum = new Float32Array(count),
    frequency = new Int32Array(count);
  for (let j = 0; j < indices.length; j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[j + k],
        b = indices[j + ((k + 1) % 3)],
        c = indices[j + ((k + 2) % 3)];
      sum[a] += visibility[b] + visibility[c];
      frequency[a] += 2;
    }
  }
  return Uint8Array.from(visibility, (v, i) =>
    Math.round(255 * (0.77 * v + (0.23 * sum[i]) / (frequency[i] || 1))),
  );
}

if (!verify) mkdirSync(dir, { recursive: true });
const artist = process.argv.find((s) => /^--id=/.test(s));
const keep = new Set();
for (const detail of [true, false])
  for (const id of [0, 1, 2, 3]) {
    if (artist && Number(artist.slice(5)) !== id) continue;
    const g = makeBody(id, detail);
    const name = reliefName(id, detail, g);
    keep.add(name);
    const out = join(dir, name);
    const count = g.getAttribute('position').count;
    if (verify) {
      if (!existsSync(out) || readFileSync(out).length !== count) throw new Error('Missing or stale ' + out);
    } else {
      console.time(name);
      writeFileSync(out, bake(g));
      console.timeEnd(name);
    }
    g.dispose();
  }
if (!verify && clean && !artist)
  for (const path of readdirSync(dir)) {
    if (/^relief-[0-3]-[a-z0-9]+\.bin$/.test(path) && !keep.has(path)) unlinkSync(join(dir, path));
  }
