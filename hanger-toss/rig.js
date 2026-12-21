import { Clip } from './replay.js?v=20261220';

// Y-axis cylinders are oriented from endpoint a to endpoint b. These
// exact same segment transforms are used to assemble a tapered visual
// rack and the original collision cylinders.
function segment(C, a, b) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2];
  const len = Math.sqrt(x * x + y * y + z * z),
    inv = 1 / len;
  const mid = new C.Vec3((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
  const u = z * inv,
    v = -x * inv,
    r = 1 + y * inv;
  const k = 1 / Math.sqrt(u * u + v * v + r * r);
  const q = r < Number.EPSILON ? new C.Quaternion(0, 0, 1, 0) : new C.Quaternion(u * k, 0, v * k, r * k);
  return { mid, q, len };
}
export const HOOK = Object.freeze({ x: 0, y: 0.19, r: 0.063, wire: 0.007 });
export const hookPoints = Array.from({ length: 21 }, (_, i) => {
  const a = ((-90 - i * 13) * Math.PI) / 180;
  return [HOOK.r * Math.cos(a), HOOK.y + HOOK.r * Math.sin(a), 0];
});
export const hangerSegments = [
  [[-0.19, -0.09, 0], [0, 0.085, 0], 0.012],
  [[0, 0.085, 0], [0.19, -0.09, 0], 0.012],
  [[-0.19, -0.09, 0], [0.19, -0.09, 0], 0.009],
  [[0, 0.085, 0], [0, HOOK.y - HOOK.r, 0], HOOK.wire],
  ...hookPoints.slice(1).map((p, i) => [hookPoints[i], p, HOOK.wire]),
];
export const rackSegments = [
  [[-0.59, 1.52, 0], [0.59, 1.52, 0], 0.013],
  ...[-0.59, 0.59].flatMap((x) => [
    [[x, 0.06, 0], [x, 1.52, 0], 0.019],
    [[x, 0.055, -0.32], [x, 0.055, 0.32], 0.019],
    ...[-0.32, 0.32].map((z) => [[x, 0.025, z], [x, 0.08, z], 0.032]),
  ]),
  [[-0.59, 0.11, 0], [0.59, 0.11, 0], 0.014],
];
export function rack(C, material) {
  const bodies = rackSegments.map(([a, b, r]) => {
    const { mid, q, len } = segment(C, a, b);
    // The rack is a welded fixture. Only the hangers (group 2) can
    // interact with its parts, even when all ten parts move together.
    const body = new C.Body({ mass: 0, material, collisionFilterMask: 2, shape: new C.Cylinder(r, r, len, 16) });
    body.position.copy(mid);
    body.quaternion.copy(q);
    return body;
  });
  return { bodies, rod: bodies[0], base: bodies.map((b) => b.position.clone()), x: 0, y: 0, z: 0, on: false };
}
export function hanger(C, material) {
  const body = new C.Body({
    mass: 0.085,
    material,
    linearDamping: 0.045,
    angularDamping: 0.18,
    collisionFilterGroup: 2,
    collisionFilterMask: 1,
  });
  const hookShapes = new Set();
  for (const [i, [a, b, r]] of hangerSegments.entries()) {
    const { mid, q, len } = segment(C, a, b);
    const cylinder = new C.Cylinder(r, r, len, 8),
      cap = new C.Sphere(r);
    body.addShape(cylinder, mid, q);
    body.addShape(cap, new C.Vec3(...b));
    if (i > 3) {
      hookShapes.add(cylinder);
      hookShapes.add(cap);
    }
  }
  return { body, hookShapes, clip: new Clip() };
}
