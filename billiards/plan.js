import { R, TABLE, POCKET_SPEC, POCKETS } from './physics.js?v=20261220';
// A single plan supplies both the WebGL and Canvas2D tables. Its openings
// follow the reference photographs: diagonal corner jaws and a U-shaped
// throat at each side pocket, rather than six circles on top of the cloth.
export function clothOutline() {
  const w = TABLE.halfW,
    l = TABLE.halfL;
  const c = POCKET_SPEC.cornerReach,
    s = POCKET_SPEC.sideHalf;
  return [
    [-w + c, -l],
    [w - c, -l],
    [w, -l + c],
    [w, -s],
    [w - 0.038, -s * 0.66],
    [w - 0.038, s * 0.66],
    [w, s],
    [w, l - c],
    [w - c, l],
    [-w + c, l],
    [-w, l - c],
    [-w, s],
    [-w + 0.038, s * 0.66],
    [-w + 0.038, -s * 0.66],
    [-w, -s],
    [-w, -l + c],
  ];
}

export function pocketOutline(p) {
  const w = TABLE.halfW,
    l = TABLE.halfL;
  const c = POCKET_SPEC.cornerReach,
    s = POCKET_SPEC.sideHalf;
  const sx = Math.sign(p.x);
  if (p.z === 0) {
    const points = [
      [sx * (w - 0.043), -s * 0.66],
      [sx * w, -s],
      [sx * (w + 0.065), -s * 1.09],
    ];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 12;
      points.push([sx * (w + 0.065 + 0.12 * Math.cos(a)), s * 1.09 * Math.sin(a)]);
    }
    return [...points, [sx * w, s], [sx * (w - 0.043), s * 0.66]];
  }
  const sz = Math.sign(p.z);
  return [
    [sx * (w - c), sz * l],
    [sx * (w - c * 0.65), sz * (l + 0.045)],
    [sx * (w - c * 0.28), sz * (l + 0.095)],
    [sx * (w + 0.035), sz * (l + 0.14)],
    [sx * (w + 0.105), sz * (l + 0.13)],
    [sx * (w + 0.135), sz * (l + 0.085)],
    [sx * (w + 0.14), sz * (l + 0.025)],
    [sx * (w + 0.095), sz * (l - c * 0.28)],
    [sx * (w + 0.045), sz * (l - c * 0.65)],
    [sx * w, sz * (l - c)],
  ];
}

export function pocketMetalLip(p) {
  const w = TABLE.halfW,
    l = TABLE.halfL;
  const c = POCKET_SPEC.cornerReach,
    s = POCKET_SPEC.sideHalf;
  const sx = Math.sign(p.x);
  if (p.z === 0) {
    return Array.from({ length: 19 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 18;
      return [sx * (w + 0.069 + 0.115 * Math.cos(a)), s * 1.03 * Math.sin(a)];
    });
  }
  const sz = Math.sign(p.z);
  return [
    [sx * (w - c * 0.96), sz * (l + 0.026)],
    [sx * (w - c * 0.53), sz * (l + 0.095)],
    [sx * (w + 0.015), sz * (l + 0.147)],
    [sx * (w + 0.095), sz * (l + 0.139)],
    [sx * (w + 0.142), sz * (l + 0.09)],
    [sx * (w + 0.147), sz * (l + 0.015)],
    [sx * (w + 0.095), sz * (l - c * 0.53)],
    [sx * (w + 0.026), sz * (l - c * 0.96)],
  ];
}

// Use the actual cushion openings when clipping the short aim guide.
// No bank prediction or automatic pot alignment.
export function aimLine(physics, aim, assist) {
  if (!physics || physics.cue.pocketed) return null;
  const c = physics.cue,
    dx = -Math.sin(aim),
    dz = -Math.cos(aim);
  let distance = 3.1,
    target = null;
  if (Math.abs(dx) > 1e-8) {
    const t = ((TABLE.halfW - R) * Math.sign(dx) - c.x) / dx;
    const z = Math.abs(c.z + t * dz);
    if (t > 0 && z >= POCKET_SPEC.sideHalf && z <= TABLE.halfL - POCKET_SPEC.cornerReach)
      distance = Math.min(distance, t);
  }
  if (Math.abs(dz) > 1e-8) {
    const t = ((TABLE.halfL - R) * Math.sign(dz) - c.z) / dz;
    if (t > 0 && Math.abs(c.x + t * dx) <= TABLE.halfW - POCKET_SPEC.cornerReach) distance = Math.min(distance, t);
  }
  for (const b of physics.balls) {
    if (!b.id || b.pocketed) continue;
    const x = b.x - c.x,
      z = b.z - c.z;
    const along = x * dx + z * dz,
      cross = x * dz - z * dx;
    if (along <= 0 || Math.abs(cross) > 2 * R) continue;
    const t = along - Math.sqrt(Math.max(0, 4 * R * R - cross * cross));
    if (t < distance) {
      distance = Math.max(0, t);
      target = b;
    }
  }
  const x = c.x + dx * distance,
    z = c.z + dz * distance;
  const result = {
    from: [c.x + dx * 0.11, c.z + dz * 0.11],
    point: [x, z],
    target: target?.id,
    length: distance,
    tangent: null,
  };
  if (assist && target) {
    const nx = (target.x - x) / (2 * R),
      nz = (target.z - z) / (2 * R);
    const dot = dx * nx + dz * nz,
      tx = dx - nx * dot,
      tz = dz - nz * dot,
      tlen = Math.hypot(tx, tz);
    const ax = tlen > 0.1 ? tx / tlen : dx,
      az = tlen > 0.1 ? tz / tlen : dz;
    result.tangent = [x + ax * 0.38, z + az * 0.38];
  }
  return result;
}
export function pocketCenter(index) {
  const p = POCKETS[index];
  return p.z === 0 ? [p.x + Math.sign(p.x) * 0.068, 0] : [p.x, p.z];
}
