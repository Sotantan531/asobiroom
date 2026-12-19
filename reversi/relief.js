// Canvas relief is available during the library download or after a GPU
// reset. Use the exact same board, coordinates, poses, controls and timing.
import { half, spot, pose } from './motion.js?v=20261220';

// Resample onto a device-sized strip once before the perspective sweep.
// Sampling the full-resolution source at each row aliases the inlays.
function imageOnPlane(a, view, image, r, y, plane) {
  const dpr = a.getTransform().a;
  plane.width = Math.ceil(view.scale * r * 2 * dpr);
  const rows = (plane.height = Math.ceil(view.scale * r * 2 * view.s * dpr));
  const b = plane.getContext('2d', { willReadFrequently: true });
  b.imageSmoothingQuality = 'high';
  b.drawImage(image, 0, 0, plane.width, rows);
  for (let j = 0; j < rows; j++) {
    const z = ((2 * j) / rows - 1) * r;
    const [x, top] = view.xy(-r, z, y),
      [x2, bottom] = view.xy(r, z + (2 * r) / rows, y);
    a.drawImage(plane, 0, j, plane.width, 1, x, top, x2 - x, bottom - top + 0.76 / dpr);
  }
}
function base(a, view, art, plane) {
  const { w, h, xy } = view;
  a.clearRect(0, 0, w, h);
  a.beginPath();
  for (const [i, v] of [
    [-4.5, 0],
    [4.5, 0],
    [4.49, -0.28],
    [4.3, -0.43],
    [-4.3, -0.43],
    [-4.49, -0.28],
  ]) {
    a.lineTo(...xy(i, 4.49, v));
  }
  a.closePath();
  a.fillStyle = '#4c2314';
  a.fill();
  imageOnPlane(a, view, art.wood, 4.5, 0.03, plane);
  imageOnPlane(a, view, art.felt, 4, 0, plane);
}
export function relief(canvas, art) {
  const a = canvas.getContext('2d'),
    layer = document.createElement('canvas'),
    b = layer.getContext('2d', { willReadFrequently: true });
  let prior = null;
  const plane = document.createElement('canvas');
  function draw(view, board, seq, time) {
    const { w, h, s, c, scale, xy } = view;
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    if (!prior || w !== prior.w || h !== prior.h) {
      canvas.width = layer.width = Math.round(w * dpr);
      canvas.height = layer.height = Math.round(h * dpr);
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (!prior || scale !== prior.scale || prior.s !== s || w !== prior.w || h !== prior.h)
      base(b, view, art, plane);
    prior = view;
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalCompositeOperation = 'copy';
    a.drawImage(layer, 0, 0);
    a.globalCompositeOperation = 'source-over';
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < 64; i++) {
      if (!board[i]) continue;
      const p = pose(i, board[i], seq, time);
      if (!p) continue;
      const [x, z] = spot(i),
        [px, py] = xy(x, z, p.y),
        [sx, sy] = xy(x, z),
        r = xy(x + 0.41, z, p.y)[0] - px;
      a.fillStyle = '#03191180';
      a.beginPath();
      a.ellipse(sx + r * 0.09, sy + r * 0.12, r * 1.09, r * s, 0, 0, Math.PI * 2);
      a.fill();
      const sin = Math.sin(p.tilt),
        cos = Math.cos(p.tilt),
        dp = cos * s + p.dz * sin * c;
      const theta = Math.atan2(p.dz * sin * s - c * cos, p.dx * sin);
      const squash = Math.max(0.025, Math.abs(dp)),
        dark = (dp >= 0 ? 1 : -1) * p.face === 1;
      a.save();
      a.translate(px, py);
      a.rotate(theta - Math.PI / 2);
      const thickness = half * 2 * scale * Math.sqrt(1 - dp * dp);
      const offset = thickness / 2;
      a.beginPath();
      a.ellipse(0, -offset, r, r * squash, 0, 0, Math.PI * 2);
      a.fillStyle = '#44453c';
      a.fill();
      a.fillRect(-r, -offset, 2 * r, thickness);
      a.translate(0, offset);
      const g = a.createRadialGradient(-r * 0.35, -r * 0.43, 0, 0, 0, r);
      for (const [t, col] of dark
        ? [
            [0, '#60666a'],
            [0.31, '#263033'],
            [0.79, '#101618'],
            [0.94, '#212a29'],
            [1, '#040907'],
          ]
        : [
            [0, '#ffffff'],
            [0.88, '#fff4d9'],
            [1, '#bbaf94'],
          ])
        g.addColorStop(t, col);
      a.fillStyle = g;
      a.beginPath();
      a.ellipse(0, 0, r, r * squash, 0, 0, Math.PI * 2);
      a.fill();
      a.restore();
    }
  }
  return { draw };
}
