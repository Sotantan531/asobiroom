import { gradient, disk, glow, gleam } from './art.js';
const TAU = Math.PI * 2;
export function fit(el, budget = 2100000) {
  const width = el.clientWidth,
    height = el.clientHeight;
  if (!width || !height) return false;
  const r = Math.min(2, devicePixelRatio || 1, Math.sqrt(budget / (width * height)));
  const w = Math.round(width * r),
    h = Math.round(height * r);
  if (w === el.width && h === el.height) return false;
  el.width = w;
  el.height = h;
  el.getContext('2d').setTransform(w / width, 0, 0, h / height, 0, 0);
  return true;
}
// An enamel-and-brass arch around a carpeted arcade. The lights are painted
// once on resize. No frame loop runs while the start screen is idle.
export function theater(canvas, menu = false) {
  fit(canvas);
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    c = canvas.getContext('2d');
  if (!w || !h) return;
  const k = Math.min(w, h),
    gold = '#efb756',
    wine = '#701a3c';
  let seed = 9156;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  c.save();
  c.fillStyle = gradient(c, 0, h, '#160e29', '#321432', '#1f1739', '#101428');
  c.fillRect(0, 0, w, h);
  const x = w * (menu && w / h >= 1.05 ? 0.712 : 0.5),
    y = h * 0.48;
  glow(c, x, y, h * 0.68, '#642649');
  c.save();
  c.translate(x, y);
  c.rotate(0.23);
  for (let j = 0; j < 49; j++) {
    c.rotate(TAU / 49);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(h, 0);
    c.lineTo(h, h * 0.062);
    c.fillStyle = '#ffbd6709';
    c.fill();
  }
  c.restore();
  const ground = h * 0.63;
  c.fillStyle = gradient(c, ground, h - ground, '#140e22', '#221838', '#251229');
  c.fillRect(0, ground, w, h - ground);
  c.save();
  c.translate(w * 0.5, ground);
  c.lineWidth = 1.4;
  for (let i = 0; i < 19; i++) {
    const y = (i / 18) ** 2 * h * 0.41;
    c.strokeStyle = i < 4 ? '#f569861c' : '#c535723d';
    c.beginPath();
    c.moveTo(-w, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let i = -23; i < 24; i++) {
    c.beginPath();
    c.moveTo(i * h * 0.039, 0);
    c.lineTo(i * h * 0.25, h * 0.41);
    c.stroke();
  }
  c.restore();
  function strip(x, y, z, bulb) {
    c.strokeStyle = bulb;
    c.lineWidth = z;
    c.beginPath();
    c.moveTo(x, 0.26 * h);
    c.lineTo(x, y);
    c.stroke();
  }
  c.save();
  for (const dir of [-1, 1]) {
    c.save();
    c.translate(dir < 0 ? 0 : w, 0);
    c.scale(-dir, 1);
    const r = k * 0.085,
      side = dir < 0 ? '#e31e5e' : '#1876bd';
    glow(c, 0.03 * w, 0.29 * h, 0.33 * h, side);
    c.globalAlpha = 0.63;
    for (const dx of [-r * 0.9, r * 1.1, r * 3.5]) {
      const y = 0.573 * h;
      c.fillStyle = gradient(c, y - 0.3 * h, 0.3 * h, side, '#29122f', '#110e22');
      c.beginPath();
      c.roundRect(dx - r * 0.74, y - 0.3 * h, r * 1.48, 0.3 * h, r * 0.23);
      c.fill();
      c.fillStyle = '#221526';
      c.fillRect(dx - r * 0.5, y - 0.23 * h, r, 0.077 * h);
      c.fillStyle = side;
      c.fillRect(dx - r * 0.48, y - 0.122 * h, r * 0.96, 0.014 * h);
      for (let i = -3; i < 4; i++) disk(c, dx + i * r * 0.16, y - 0.257 * h, r * 0.033, i % 2 ? gold : '#e2cb82');
    }
    c.globalAlpha = 1;
    strip(r * 0.3, ground, k * 0.045, '#190f25');
    strip(r * 0.3, ground, k * 0.018, '#772040');
    const p = new Path2D();
    p.moveTo(0, h * 0.058);
    p.lineTo(w * 0.5, h * 0.058);
    p.moveTo(w * 0.49, h * 0.058);
    p.lineTo(k * 0.158, h * 0.058);
    p.lineTo(k * 0.052, h * 0.058 + k * 0.113);
    p.lineTo(k * 0.052, h * 0.57);
    c.lineJoin = 'round';
    for (const [color, line] of [
      [wine, 0.043],
      [gold, 0.035],
      ['#8e2146', 0.031],
      ['#2c1534', 0.022],
    ]) {
      c.lineWidth = k * line;
      c.strokeStyle = color;
      c.stroke(p);
    }
    c.globalAlpha = 0.8;
    const spacing = Math.max(12, k * 0.045);
    const bulb = (u, v, a) => {
      glow(c, u, v, spacing * 0.48, a ? '#fa475f' : '#ffb539');
      disk(c, u, v, spacing * 0.136, a ? '#ffec9d' : '#ffffdd');
    };
    for (let i = 0; i * spacing < w * 0.5 - k * 0.165; i++) bulb(w * 0.5 - i * spacing, h * 0.058, i % 2);
    for (let i = 0; i < 4; i++) bulb(k * (0.052 + 0.027 * i), h * 0.058 + k * (0.113 - 0.028 * i), i % 2);
    for (let i = 1; i * spacing < h * 0.51 - k * 0.115; i++)
      bulb(k * 0.052, h * 0.058 + k * 0.113 + i * spacing, i % 2);
    c.globalAlpha = 0.65;
    for (let i = 0; i < 64; i++) {
      const u = random() * 0.3 * w,
        v = 0.22 * h + random() * 0.52 * h,
        a = random(),
        r = (a * a + 0.17) * 0.019 * k;
      c.globalAlpha = 0.16 + a * 0.28;
      disk(c, u, v, r, i % 4 ? side : '#ffc155');
    }
    c.restore();
  }
  c.restore();
  c.fillStyle = gradient(c, 0, h, '#100b1c4a', '#110b2026', '#100d21a3', '#0f0b1eb3');
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(x, 0.84 * h);
  c.scale(1, 0.213);
  glow(c, 0, 0, k * 0.42, '#af2450');
  c.restore();
  if (menu) {
    const mx = w * (w / h >= 1.05 ? 0.24 : 0.5),
      my = w / h >= 1.05 ? 0.38 * h : 0.18 * h;
    glow(c, mx, my, k * 0.42, '#8b203b');
    for (let j = 0; j < 28; j++) {
      const u = mx + (random() - 0.5) * k * 0.99,
        v = my + (random() - 0.5) * k * 0.54;
      const r = (random() ** 2 + 0.21) * k * 0.012;
      glow(c, u, v, r * 3, '#d47f43');
      gleam(c, u, v, r);
    }
  }
  c.restore();
}
