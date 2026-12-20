// A cached perspective board with two-tone discs for the time before
// WebGL is ready or while its context is being restored.
import { boardLayer } from '../asobi-board.js?v=1';
import { discAxis, section } from './lens.js?v=1';
import { half, spot, pose } from './motion.js?v=20261220';
import { surface, makeShadow } from './surface.js?v=20261220';

const tau = 2 * Math.PI;
function base(a, view, plate, art) {
  const { xy } = view;
  for (const [y, r, tone] of [
    [-0.445, 4.3, '#301509'],
    [-0.34, 4.38, '#421d0a'],
    [-0.27, 4.46, '#843f1f'],
    [-0.215, 4.45, '#d98e4f'],
    [-0.175, 4.47, '#2e190f'],
    [-0.155, 4.49, '#793017'],
    [0, 4.49, '#c57530'],
  ]) {
    a.beginPath();
    for (const [x, z] of [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ])
      a.lineTo(...xy(x, z, y));
    a.closePath();
    a.fillStyle = tone;
    a.fill();
  }
  plate(art.wood, 4.49, 4.49, 0.06);
  plate(art.felt, 4, 4, 0);
}
function fill(a, r, colour) {
  a.beginPath();
  a.ellipse(r.x, r.y, r.major, r.minor, r.angle, 0, tau);
  a.fillStyle = colour;
  a.fill();
}
function band(a, from, to, colour) {
  // Join the two rims across their common wide diameter, leaving a visible
  // light/dark seam at the equator when the face is almost invisible.
  const u = Math.cos(from.angle),
    v = Math.sin(from.angle);
  a.beginPath();
  a.moveTo(from.x - u * from.major, from.y - v * from.major);
  a.lineTo(from.x + u * from.major, from.y + v * from.major);
  a.lineTo(to.x + u * to.major, to.y + v * to.major);
  a.lineTo(to.x - u * to.major, to.y - v * to.major);
  a.closePath();
  a.fillStyle = colour;
  a.fill();
  fill(a, to, colour);
}
function stone(a, view, axis, face) {
  const front = axis.front;
  const dark = front * face === 1;
  const seam = section(view, axis, 0, 0.41);
  const lower = section(view, axis, -front * 0.077, 0.396);
  const upper = section(view, axis, front * 0.077, 0.396);
  // The pale underside catches less light as the black face settles.
  const tone = Math.min(1, Math.max(0, (Math.abs(axis.W) - 0.42) * 1.86));
  const back = dark
      ? 'rgb(' +
        Math.round(218 - 71 * tone) +
        ' ' +
        Math.round(203 - 67 * tone) +
        ' ' +
        Math.round(173 - 53 * tone) +
        ')'
      : '#101619',
    side = dark ? '#091116' : '#ae9e80';
  fill(a, lower, back);
  band(a, lower, seam, back);
  band(a, seam, upper, side);
  const cap = section(view, axis, front * 0.092, 0.368);
  const { x, y, major: r } = cap;
  const light = a.createRadialGradient(x - 0.4 * r, y - 0.35 * r, 0.05 * r, x, y, 1.09 * r);
  const edge = dark ? '#4d5b65' : '#f3e2c4';
  if (dark) {
    light.addColorStop(0, '#37414a');
    light.addColorStop(0.75, '#1a2129');
    light.addColorStop(0.94, '#11191e');
    light.addColorStop(1, edge);
  } else {
    light.addColorStop(0, '#fffdf0');
    light.addColorStop(0.86, '#fff5db');
    light.addColorStop(1, '#cbbfa6');
  }
  fill(a, upper, light);
  if (cap.minor > 1.2) {
    fill(a, cap, light);
    a.lineWidth = Math.max(0.45, 0.021 * r);
    a.strokeStyle = dark ? '#9fadc37a' : '#fffcef';
    a.stroke();
    // A stationary lamp sweeps across the moving lacquer.
    a.beginPath();
    a.ellipse(x, y, cap.major * 0.986, cap.minor * 0.986, cap.angle, -2.9 - cap.angle, -1.95 - cap.angle);
    a.lineWidth = Math.max(0.6, 0.038 * r);
    a.strokeStyle = dark ? '#e7f6ff9e' : '#ffffffeb';
    a.stroke();
  }
}
function pieces(a, view, board, seq, time, moving, shade) {
  const stones = [];
  for (let i = 0; i < 64; i++) {
    if (!board[i] || Boolean(seq && (seq.i === i || seq.byIndex[i])) !== moving) continue;
    const p = pose(i, board[i], seq, time);
    if (!p) continue;
    const [x, z] = spot(i);
    const axis = discAxis(view, x, z, p.y, p.dx, p.dz, p.tilt);
    const h = p.y - half;
    const [u, v] = view.xy(x + 0.04 + h * 0.17, z + 0.046 + h * 0.11, 0.003);
    const r = ((0.59 - 0.155 * h) * view.scale * view.d) / (axis.Z + view.s * p.y);
    a.drawImage(shade, u - r, v - r * view.s, r * 2, r * 2 * view.s);
    stones.push({ axis, face: p.face });
  }
  stones.sort((a, b) => b.axis.Z - a.axis.Z);
  for (const { axis, face } of stones) stone(a, view, axis, face);
}
export function relief(canvas, art) {
  const a = canvas.getContext('2d');
  const still = document.createElement('canvas');
  const clear = boardLayer(still, 1.75, (ctx, view, plate) => base(ctx, view, plate, art));
  const shade = surface(96, makeShadow);
  let prev = null;
  function draw(view, board, seq, time) {
    const { w, h, s, yaw, scale, cx, cy } = view;
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    if (!prev || prev.w !== w || prev.h !== h || prev.dpr !== dpr) {
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      prev = null;
    }
    // A replay has its own board and sequence. Only the placement and
    // captured rays move. The remaining stones stay fixed to the felt.
    if (!prev || !seq || prev.board !== board || prev.seq !== seq || prev.s !== s || prev.yaw !== yaw) {
      const layer = clear({ ...view, distance: view.d });
      pieces(layer, view, board, seq, time, false, shade);
      prev = { w, h, s, yaw, cx, cy, scale, dpr, board, seq };
    }
    // Camera impact changes scale and centre, not the camera angle.
    // Transform the cached plate by the exact same projection difference.
    const k = scale / prev.scale;
    a.setTransform(k, 0, 0, k, (cx - prev.cx * k) * dpr, (cy - prev.cy * k) * dpr);
    a.globalCompositeOperation = 'copy';
    a.drawImage(still, 0, 0);
    a.globalCompositeOperation = 'source-over';
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (seq) pieces(a, view, board, seq, time, true, shade);
  }
  function release() {
    prev = null;
    clear.release();
    canvas.width = canvas.height = 1;
  }
  return { draw, release };
}
