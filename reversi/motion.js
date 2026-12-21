const clamp = (t) => Math.max(0, Math.min(1, t));
export const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
export const spot = (i) => [(i & 7) - 3.5, (i >> 3) - 3.5];
export const coord = (i) => String.fromCharCode(65 + (i % 8)) + ((i >> 3) + 1);
export const sideName = (s) => (s === 1 ? '黒' : '白');
export const half = 0.104;

// The view and the inverse used for picking share a pinhole camera. Centre
// the projected *bounds* including the foot, so both near corners stay in view.
export function projection(w, h, pitch, yaw, kick = 0) {
  const d = 24,
    s = Math.sin(pitch),
    c = Math.cos(pitch);
  const a = Math.sin(yaw),
    b = Math.cos(yaw);
  let scale = 1,
    cx = 0,
    cy = 0;
  function xy(x, z, y = 0) {
    const u = b * x + a * z,
      v = -a * x + b * z;
    const k = (scale * d) / (d - s * y - c * v);
    return [cx + u * k, cy + (s * v - c * y) * k];
  }
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0;
  for (const x of [-4.52, 4.52])
    for (const z of [-4.52, 4.52])
      for (const y of [-0.46, 0.105]) {
        const [u, v] = xy(x, z, y);
        left = Math.min(left, u);
        right = Math.max(right, u);
        top = Math.min(top, v);
        bottom = Math.max(bottom, v);
      }
  scale = Math.min((w - 4) / (right - left), (h - 8) / (bottom - top)) * (1 + kick * 0.013);
  cx = 0.5 * (w - (left + right) * scale);
  cy = 0.5 * (h - (bottom + top) * scale);
  function hit(X, Y) {
    const v = (Y - cy) / scale,
      z = v / (s + (c * v) / d),
      x = ((X - cx) * (1 - (c * z) / d)) / scale;
    const col = Math.floor(b * x - a * z + 4),
      row = Math.floor(a * x + b * z + 4);
    return col >= 0 && col < 8 && row >= 0 && row < 8 ? row * 8 + col : -1;
  }
  return { w, h, d, s, c, yaw, cx, cy, scale, xy, hit };
}

// Each rank rises as a wave. Flips at the same distance land together,
// regardless of the order in which the eight directions were searched.
export function sequence(i, side, flips, reduced = false) {
  const [x, z] = spot(i),
    corner = [0, 7, 56, 63].includes(i);
  const beats = new Map(),
    byIndex = [];
  for (const j of flips) {
    const [xx, zz] = spot(j),
      dx = xx - x,
      dz = zz - z,
      length = Math.hypot(dx, dz);
    const rank = Math.max(Math.abs(dx), Math.abs(dz));
    const start = reduced ? 32 : 105 + (rank - 1) * 56;
    const end = start + (reduced ? 58 : 313);
    const f = { j, start, end, dx: dx / length, dz: dz / length, rank };
    byIndex[j] = f;
    if (!beats.has(rank)) beats.set(rank, { rank, at: end, items: [] });
    beats.get(rank).items.push(f);
  }
  const landings = [...beats.values()].sort((a, b) => a.rank - b.rank);
  const last = landings.at(-1).at;
  const accent = corner || flips.length >= 4;
  return {
    i,
    side,
    byIndex,
    landings,
    corner,
    accent,
    count: flips.length,
    drop: reduced ? 20 : 102,
    reduced,
    last,
    duration: last + (reduced ? 0 : accent ? 165 : 62),
  };
}

// board is the committed position. During a flip, rotate the actual disc
// from its previous face around the axis perpendicular to the captured ray.
export function pose(i, side, seq, time) {
  let y = half,
    tilt = 0,
    dx = 0,
    dz = 1,
    face = side;
  if (seq) {
    const f = seq.byIndex[i];
    if (i === seq.i && time < seq.drop) {
      if (!seq.reduced) y += 0.78 * (1 - (time / seq.drop) ** 2);
      else return null;
    } else if (i === seq.i && !seq.reduced) {
      const t = (time - seq.drop) / 85;
      if (t < 1) y += 0.06 * 4 * t * (1 - t);
    } else if (f && time < f.end) {
      const p = clamp((time - f.start) / (f.end - f.start));
      if (seq.reduced) face = p < 0.5 ? -side : side;
      else {
        face = -side;
        dx = f.dx;
        dz = f.dz;
        tilt = Math.PI * smooth(p);
        y += 0.58 * 4 * p * (1 - p);
      }
    } else if (f && !seq.reduced) {
      const t = (time - f.end) / 60;
      if (t < 1) y += 0.034 * 4 * t * (1 - t);
    }
  }
  return { face, dx, dz, tilt, y };
}
