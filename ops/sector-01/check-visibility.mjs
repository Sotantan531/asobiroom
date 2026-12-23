// Independent camera-space reference for the "in sight" rule. The regular
// implementation clips in local object space through a BVH. Here every
// triangle is tested against the same shader eye space, without traversing
// the hierarchy: vertex, segment/frustum, then frustum-edge/triangle tests.
// Run with node ops/sector-01/check-visibility.mjs [samplesPerView].
import assert from 'node:assert/strict';
import { createVision, playCamera, FOCAL, NEAR, FAR } from '../../sector-01/vision.js';
import { stone } from '../../sector-01/stone.js';
import { clearLine, fitsAt } from '../../sector-01/layout.js';
import { lens } from '../../sector-01/scene.js';
let noise = 1337;
function rand() {
  noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
  return noise / 2 ** 32;
}
function between(a, b) {
  return a + (b - a) * rand();
}
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = ([a, b, c], [d, e, f]) => a * d + b * e + c * f;
const sub = ([a, b, c], [d, e, f]) => [a - d, b - e, c - f];
function edgeTriangle(start, end, a, b, c) {
  const axis = sub(end, start),
    e1 = sub(b, a),
    e2 = sub(c, a);
  const h = cross(axis, e2),
    det = dot(e1, h);
  if (Math.abs(det) < 1e-15) return false;
  const s = sub(start, a),
    x = dot(s, h) / det;
  if (x < 0 || x > 1) return false;
  const q = cross(s, e1),
    y = dot(axis, q) / det;
  if (y < 0 || x + y > 1) return false;
  const t = dot(e2, q) / det;
  return t >= 0 && t <= 1;
}
function segment(u, v) {
  let a = 0,
    b = 1;
  for (let i = 0; i < 6; i++) {
    if (u[i] >= 0 && v[i] >= 0) continue;
    if (u[i] < 0 && v[i] < 0) return false;
    const s = u[i] / (u[i] - v[i]);
    if (u[i] < 0) a = Math.max(a, s);
    else b = Math.min(b, s);
    if (a > b) return false;
  }
  return true;
}
const corners = Array.from({ length: 8 }, (_, i) => {
  const z = i & 4 ? FAR : NEAR;
  return [i & 1 ? z : -z, i & 2 ? z : -z, z];
});
const edges = [];
for (let i = 0; i < 8; i++) for (const m of [1, 2, 4]) if (!(i & m)) edges.push([corners[i], corners[i | m]]);
const X = new Float64Array(65536),
  Y = new Float64Array(65536),
  Z = new Float64Array(65536),
  out = new Uint8Array(65536);
const vec = (i) => [X[i], Y[i], Z[i]];
const half = (i) => [Z[i] - NEAR, FAR - Z[i], X[i] + Z[i], Z[i] - X[i], Y[i] + Z[i], Z[i] - Y[i]];
function meshHit(mesh, actor, angle, cam, yaw, aspect) {
  const { vertices: v, index } = mesh;
  const m = Math.cos(angle),
    n = Math.sin(angle),
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const ct = Math.cos(cam.pitch),
    st = Math.sin(cam.pitch);
  const [ex, ey, ez] = cam.pos;
  let all = 63;
  for (let i = 0, j = 0; i < v.length; i += 7, j++) {
    const u = actor.x + v[i] * m + v[i + 2] * n - ex,
      w = actor.z - v[i] * n + v[i + 2] * m - ez,
      up = v[i + 1] - ey;
    const forward = u * s + w * c;
    const x = (FOCAL * (u * c - w * s)) / aspect,
      y = FOCAL * (up * ct - forward * st),
      z = forward * ct + up * st;
    const mask =
      (z < NEAR ? 1 : 0) |
      (z > FAR ? 2 : 0) |
      (x < -z ? 4 : 0) |
      (x > z ? 8 : 0) |
      (y < -z ? 16 : 0) |
      (y > z ? 32 : 0);
    if (!mask) return 'vertex';
    X[j] = x;
    Y[j] = y;
    Z[j] = z;
    out[j] = mask;
    all &= mask;
  }
  if (all) return false;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];
    if ((out[a] & out[b] & out[c]) !== 0) continue;
    const A = half(a),
      B = half(b),
      C = half(c);
    if (segment(A, B) || segment(B, C) || segment(A, C)) return 'segment';
    for (const [p, q] of edges) if (edgeTriangle(p, q, vec(a), vec(b), vec(c))) return 'corner';
  }
  return false;
}
let maxRadius = 0;
for (const key of ['smallpose', 'smallhead'])
  for (let i = 0; i < 4; i++) {
    const { vertices: v } = stone(key + i);
    for (let j = 0; j < v.length; j += 7) {
      const r = Math.hypot(v[j], v[j + 2]);
      maxRadius = Math.max(maxRadius, r);
      assert(r <= 0.49 && Math.abs(v[j + 1] - 0.56) < 0.65, 'Actor geometry extends past culling box');
    }
  }
const omitted = [];
const counts = { vertex: 0, segment: 0, corner: 0, false: 0 };
const test = createVision();
// Subtract the space occupied by the control bar for the mobile cameras.
for (const aspect of [390 / (844 - 50), 844 / (390 - 42), 1366 / 768, 1]) {
  for (let i = 0; i < (Number(process.argv[2]) || 1024); i++) {
    const p = { x: between(1, 42), z: between(1, 36) },
      yaw = between(-Math.PI, Math.PI);
    const camera = playCamera(p, yaw, between(-0.61, 0.61), rand(), between(0, 11), rand());
    const distance = [between(0.06, 0.68), between(0.5, 5), between(6, 29), between(35, 44)][i % 4];
    const arc =
      i % 3 === 0
        ? between(-Math.PI, Math.PI)
        : (i % 2 ? 1 : -1) * Math.atan(aspect / FOCAL) + between(-0.29, 0.29) / distance;
    const angle = yaw + arc;
    const actor = {
      x: camera.pos[0] + distance * Math.sin(angle),
      z: camera.pos[2] + distance * Math.cos(angle),
      heading: between(-3, 3),
      face: between(-3, 3),
      pose: Math.floor(i / 4) % 4,
      expression: Math.floor(i / 16) % 4,
    };
    const hit =
      meshHit(stone('smallpose' + actor.pose), actor, actor.heading, camera, yaw, aspect) ||
      meshHit(stone('smallhead' + actor.expression), actor, actor.face, camera, yaw, aspect);
    counts[hit]++;
    test.setCamera(camera, yaw, aspect);
    assert.equal(test.visible(actor), Boolean(hit), JSON.stringify({ i, aspect, camera, yaw, actor, hit }));
    if (hit && !lens({ ...camera, yaw, fog: 20 }, aspect).seen(actor.x, 0.56, actor.z, 0.49, 0.65, 0.49, FAR))
      omitted.push({
        i,
        aspect,
        camera,
        yaw,
        actor,
        distance,
        hit,
        dx: Math.abs(actor.x - camera.pos[0]),
        dz: Math.abs(actor.z - camera.pos[2]),
      });
  }
}
for (const k of omitted) {
  assert(Math.max(k.dx, k.dz) > FAR + 0.49, 'Closer than center cutoff');
  const p = { x: k.camera.pos[0], z: k.camera.pos[2] };
  assert(
    !fitsAt(p.x, p.z) || !fitsAt(k.actor.x, k.actor.z) || !clearLine(p, k.actor),
    'Possible uncovered long corridor',
  );
}
console.log('Unrendered actors beyond draw distance (all outside bounds or behind walls)', omitted.length);
console.log('PASS exact silhouette, four aspect ratios', counts, { maxRadius });
