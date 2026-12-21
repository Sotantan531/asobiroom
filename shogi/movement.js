import { point, dimensions, row, radius, half, seat } from './craft.js?v=20261220';
import { base } from './rules.js?v=20261220';
export const clamp = (t) => Math.max(0, Math.min(1, t));
export const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));

export function camera(w, h, angle, yaw, impact = 0, orthographic = false) {
  const distance = orthographic ? 1e8 : 34,
    c = Math.cos(angle),
    s = Math.sin(angle),
    a = Math.sin(yaw),
    b = Math.cos(yaw);
  let scale = 1,
    cx = 0,
    cy = 0;
  function xy(x, z, y = 0) {
    const u = x * b + z * a,
      v = z * b - x * a,
      k = scale / (1 - (v * c + y * s) / distance);
    return [cx + u * k, cy + (s * v - c * y) * k];
  }
  let left = 0,
    right = 0,
    low = 0,
    high = 0;
  const max = radius + 0.07;
  for (const x of [-max, max])
    for (const z of [-max * row, max * row])
      for (const y of [-0.54, 0.13]) {
        const [u, v] = xy(x, z, y);
        left = Math.min(left, u);
        right = Math.max(right, u);
        low = Math.min(low, v);
        high = Math.max(high, v);
      }
  scale = Math.min((w - 4) / (right - left), (h - 6) / (high - low)) * (1 + impact * 0.011);
  cx = (w - (left + right) * scale) / 2;
  cy = (h - (high + low) * scale) / 2 + impact * scale * 0.037;
  function hit(px, py) {
    let u = (px - cx) / scale,
      v = (py - cy) / scale;
    const z = v / (s + (v * c) / distance),
      x = u * (1 - (z * c) / distance);
    const col = Math.floor(b * x - a * z + 4.5),
      r = Math.floor((a * x + b * z) / row + 4.5);
    return col >= 0 && col < 9 && r >= 0 && r < 9 ? r * 9 + col : -1;
  }
  return { w, h, distance, c, s, cx, cy, scale, yaw, xy, hit };
}
export function plan(prior, m, check, reduced) {
  const side = prior.turn,
    dest = point(m.to),
    source = m.drop ? [4.48 * side, 4.6 * side] : point(m.from);
  const gone = prior.b[m.to],
    dim = Math.hypot(source[0] - dest[0], source[1] - dest[1]);
  const contact = reduced ? 50 : Math.round((m.promote ? 402 : m.drop ? 270 : 220) + Math.min(100, dim * 15));
  const duration = contact + (reduced ? 32 : check || m.promote ? 234 : gone ? 155 : 63);
  return { m, side, gone, check, source, dest, duration, contact, reduced };
}
export function pieceAt(p, i, anim, t, selection = 0) {
  let [x, z] = point(i);
  const size = dimensions[base(p.t)],
    back = p.t.startsWith('+');
  let y = half * size,
    roll = back ? Math.PI : 0,
    tilt = seat;
  if (anim?.m.to === i && !anim.reduced) {
    const { source, dest, m, contact } = anim;
    const u = clamp(t / contact);
    const drift = smooth(clamp(u / 0.97));
    x = source[0] + (dest[0] - source[0]) * drift;
    z = source[1] + (dest[1] - source[1]) * drift;
    if (m.promote) roll = Math.PI * smooth((u - 0.11) / 0.75);
    // Carry the piece over occupied squares before the short wrist snap.
    const arc = 4 * u * (1 - u);
    const toe = Math.sin(u * Math.PI) * 0.16 * Math.sin(3.3 * u + 0.31);
    const hop = (m.promote ? 0.95 : 0.62) * arc + (m.drop ? 0.8 * (1 - u) : 0);
    const tap = (t - contact) / 60;
    tilt += toe;
    y += hop + (tap >= 0 && tap < 1 ? tap * (1 - tap) * 0.086 : 0);
  } else if (selection) {
    y += selection * 0.151;
    tilt += selection * 0.095;
  }
  return { x, z, y, size, roll, tilt, side: p.s };
}
