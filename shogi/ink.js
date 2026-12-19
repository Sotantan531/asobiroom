import { point, radius, row, outline, front, uvIndex } from './craft.js?v=20261220';
import { pieceAt, clamp } from './movement.js?v=20261220';
import { file, rank } from './notation.js?v=20261220';
const tau = Math.PI * 2;
export function layer(canvas) {
  const ctx = canvas.getContext('2d');
  let width, height;
  return (w, h) => {
    if (width !== w || height !== h) {
      const r = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * r);
      canvas.height = Math.round(h * r);
      ctx.setTransform(r, 0, 0, r, 0, 0);
      width = w;
      height = h;
    }
    ctx.clearRect(0, 0, w, h);
    return ctx;
  };
}
function polygon(a, shape) {
  a.beginPath();
  for (const [x, y] of shape) a.lineTo(x, y);
  a.closePath();
}
export function makePrint(canvas, art) {
  const clear = layer(canvas);
  return function draw(view, b, anim, t, selected, lift) {
    const { w, h, scale, c, s, cx, cy, yaw } = view,
      a = clear(w, h);
    a.save();
    a.translate(cx, cy);
    a.scale(scale, scale * s);
    a.translate(0, c * 0.5);
    a.rotate(-yaw);
    const frontEdge = radius * row;
    a.fillStyle = '#855028';
    a.fillRect(-radius, -frontEdge, 2 * radius, 2 * frontEdge);
    a.rotate(yaw);
    a.translate(0, -c * 0.5);
    a.rotate(-yaw);
    a.imageSmoothingQuality = 'high';
    a.drawImage(art.board, -radius, -frontEdge, 2 * radius, 2 * frontEdge);
    for (let i = 0; i < 81; i++) {
      const item = b[i];
      if (!item) continue;
      const isSelected = selected === i;
      const p = pieceAt(item, i, anim, t, isSelected ? lift : 0);
      const direction = item.s === 1 ? 0 : Math.PI;
      const flip = Math.cos(p.roll),
        face = flip < 0 ? item.t : front(item);
      const glyph = uvIndex(face);
      a.save();
      a.translate(p.x, p.z);
      a.rotate(yaw);
      a.save();
      a.translate(0.04, 0.072);
      a.rotate(direction - yaw);
      a.scale(p.size, p.size);
      polygon(a, outline);
      a.fillStyle = '#50270078';
      a.fill();
      a.restore();
      a.translate(0, (-(p.y + 0.075) * c) / s);
      a.rotate(direction - yaw);
      a.scale(p.size * Math.max(0.1, Math.abs(flip)), p.size);
      polygon(a, outline);
      a.fillStyle = '#744528';
      a.fill();
      a.strokeStyle = '#753e1b';
      a.lineWidth = 0.041;
      a.stroke();
      a.clip();
      a.drawImage(art.chips, (glyph % 4) * 256, Math.floor(glyph / 4) * 288, 256, 288, -0.5, -0.54, 1, 1.08);
      a.strokeStyle = '#fff0b5';
      a.lineWidth = 0.043;
      a.stroke();
      a.restore();
    }
    a.restore();
  };
}
function cell(a, view, i, color, line, fill) {
  const [x, z] = point(i);
  const bounds = [
    [-0.47, -0.47],
    [0.47, -0.47],
    [0.47, 0.47],
    [-0.47, 0.47],
  ];
  polygon(
    a,
    bounds.map(([dx, dz]) => view.xy(x + dx, z + dz * row, 0.012)),
  );
  if (fill) {
    a.fillStyle = fill;
    a.fill();
  }
  a.strokeStyle = color;
  a.lineWidth = line;
  a.lineJoin = 'round';
  a.stroke();
}
function beam(a, view, i, j, color) {
  const [x0, y0] = view.xy(...point(i), 0.04),
    [x1, y1] = view.xy(...point(j), 0.04);
  const n = Math.hypot(x1 - x0, y1 - y0);
  if (n <= 1) return;
  a.save();
  a.translate(x0, y0);
  a.rotate(Math.atan2(y1 - y0, x1 - x0));
  a.scale(n, n);
  a.fillStyle = color;
  const r = view.scale / n;
  const end = 1 - 0.28 * r;
  a.beginPath();
  a.moveTo(0.26 * r, -0.031 * r);
  a.lineTo(end - 0.17 * r, -0.031 * r);
  a.lineTo(end - 0.17 * r, -0.098 * r);
  a.lineTo(end, 0);
  a.lineTo(end - 0.17 * r, 0.098 * r);
  a.lineTo(end - 0.17 * r, 0.031 * r);
  a.lineTo(0.26 * r, 0.031 * r);
  a.fill();
  a.restore();
}
function fan(a, view, anim, t) {
  if (anim.reduced) return;
  const { m, gone, check, dest, contact } = anim;
  const p = clamp((t - contact) / 220);
  const [x, y] = view.xy(...dest, 0.09);
  const r = view.scale;
  if (m.promote && t < contact) {
    const k = t / contact;
    const theta = k * Math.PI * 2;
    const [u, v] = anim.source;
    const [cx, cy] = view.xy(u + (dest[0] - u) * k, dest[1] * k + v * (1 - k), 1);
    a.save();
    a.globalAlpha = Math.sin(k * Math.PI) * 0.82;
    a.strokeStyle = '#fff5ab';
    a.lineWidth = Math.max(1.2, 0.024 * r);
    a.beginPath();
    a.arc(cx, cy, 0.56 * r, theta, theta + Math.PI * 1.25);
    a.stroke();
    a.restore();
  }
  if (t <= contact || p >= 1) return;
  const strong = m.promote || check || gone;
  a.save();
  a.translate(x, y);
  a.scale(r, r * view.s);
  a.globalAlpha = 1 - p;
  a.lineWidth = 0.041 * (1 - p * 0.48);
  a.beginPath();
  a.arc(0, 0, 0.36 + 0.47 * (1 - (1 - p) ** 2), 0, tau);
  a.strokeStyle = strong ? '#fff5ac' : '#fff6d9';
  a.stroke();
  if (strong)
    for (let i = 0; i < (check ? 24 : 15); i++) {
      const angle = 2.39996 * i + m.to;
      const d = 0.44 + ((i % 4) * 0.24 + 0.32) * p,
        len = 0.024 + 0.18 * (1 - p);
      a.save();
      a.rotate(angle);
      a.translate(d, 0);
      a.fillStyle = i % 3 === 0 ? '#a61716' : i % 2 ? '#fffce2' : '#ffe174';
      a.beginPath();
      a.moveTo(0, -0.022);
      a.lineTo(len, 0);
      a.lineTo(0, 0.022);
      a.closePath();
      a.fill();
      a.restore();
    }
  a.restore();
}

export function makeInk(canvas) {
  const clear = layer(canvas);
  return (view, ui, anim, t) => {
    const { w, h, xy, scale } = view;
    const a = clear(w, h),
      line = Math.max(1.6, scale * 0.035);
    a.save();
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    a.fillStyle = '#4e2813';
    a.font = '700 ' + Math.max(8, scale * 0.222) + 'px serif';
    for (let i = 0; i < 9; i++) {
      a.fillText(file[i], ...xy(i - 4, -4.67 * row * ui.near));
      a.fillText(rank[i], ...xy(4.67 * ui.near, (i - 4) * row));
    }
    if (!anim && ui.last) {
      if (ui.last.from != null) cell(a, view, ui.last.from, '#864619a6', line * 0.71, '#bf4e011f');
      cell(a, view, ui.last.to, '#ad4c11', line, '#f4841822');
    }
    if (ui.selected >= 0) cell(a, view, ui.selected, '#143f73', line * 1.4, '#437bac2b');
    if (ui.check >= 0) {
      cell(a, view, ui.check, '#bc1812', line * 1.6, '#e1251c30');
      const [px, py] = xy(...point(ui.check), 0.22);
      a.strokeStyle = '#ab2319';
      a.lineWidth = line * 0.9;
      a.beginPath();
      a.ellipse(px, py, scale * 0.49, scale * 0.54 * view.s, 0, 0, tau);
      a.stroke();
    }
    for (const i of ui.moves) {
      if (ui.b[i]) {
        cell(a, view, i, '#982417', line * 1.32, '#df483121');
      } else {
        const [px, py] = xy(...point(i), 0.018);
        a.beginPath();
        a.arc(px, py, scale * 0.137, 0, tau);
        a.fillStyle = '#194b56';
        a.fill();
        a.lineWidth = line * 0.56;
        a.strokeStyle = '#fff3ce';
        a.stroke();
      }
    }
    if (ui.target >= 0) {
      if (ui.selected >= 0 && ui.moves.includes(ui.target)) beam(a, view, ui.selected, ui.target, '#144f68c9');
      cell(a, view, ui.target, '#123d5b', line, '#fffde645');
    }
    if (anim) fan(a, view, anim, t);
    a.restore();
  };
}
