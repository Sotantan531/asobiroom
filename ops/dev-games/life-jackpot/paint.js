// Reusable canvas geometry. Decorative randomness never advances the game draw.
export const TAU = Math.PI * 2;
export function dice(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function fit(canvas, cap = 2, limit = 2600000) {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  if (w < 1 || h < 1) return;
  const d = Math.min(devicePixelRatio || 1, cap, Math.sqrt(limit / (w * h)));
  const W = Math.max(1, Math.round(w * d)),
    H = Math.max(1, Math.round(h * d));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const c = canvas.getContext('2d');
  c.setTransform(W / w, 0, 0, H / h, 0, 0);
  return { c, w, h, d };
}
export function ramp(g, colors) {
  colors.forEach((color, i) =>
    Array.isArray(color) ? g.addColorStop(...color) : g.addColorStop(i / Math.max(1, colors.length - 1), color),
  );
  return g;
}
export function linear(c, x, y, x2, y2, ...a) {
  return ramp(c.createLinearGradient(x, y, x2, y2), a);
}
export function vertical(c, y, h, ...a) {
  return linear(c, 0, y, 0, y + h, ...a);
}
export function bloom(c, x, y, r, color, intensity = 1) {
  if (r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  ramp(g, [color, [0.4, color + '60'], color + '00']);
  c.save();
  c.globalAlpha *= intensity;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
export function box(c, x, y, w, h, r, fill, stroke, l = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  colorPath(c, fill, stroke, l);
}
export function orb(c, x, y, r, fill, stroke, l = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  colorPath(c, fill, stroke, l);
}
function colorPath(c, fill, stroke, l) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = l;
    c.stroke();
  }
}
export function path(c, d, fill, stroke, l = 1) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = l;
    c.stroke(p);
  }
}
export function line(c, x, y, u, v, col, l = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = col;
  c.lineWidth = l;
  c.stroke();
}
export function glint(c, x, y, r, col = '#fff7dd') {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, 'M0 -1Q.08 -.08 .76 0Q.08 .08 0 1Q-.08 .08 -.76 0Q-.08 -.08 0 -1', col);
  c.restore();
}
export function gemStar(c, x, y, r, light = '#ffffcd', body = '#ffce40', shade = '#e66d0c', a = 0) {
  const vertices = Array.from({ length: 10 }, (_, i) => {
    const rad = i % 2 ? 0.48 * r : r,
      t = a + (i * TAU) / 10;
    return [x + Math.sin(t) * rad, y - Math.cos(t) * rad];
  });
  const star = new Path2D();
  for (const [u, v] of vertices) star.lineTo(u, v);
  star.closePath();
  c.save();
  c.lineJoin = 'round';
  path(c, star, body, shade, 0.12 * r);
  for (let i = 0; i < 10; i++) {
    const p = new Path2D();
    p.moveTo(x, y);
    p.lineTo(...vertices[i]);
    p.lineTo(...vertices[(i + 1) % 10]);
    path(c, p, [body, light, body, shade, body, shade, body, shade, light, light][i]);
  }
  path(c, star, null, light, 0.032 * r);
  c.restore();
}
export function fitText(c, t, x, y, max, fill, stroke, l = 1) {
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = l;
    c.strokeText(t, x, y, max);
  }
  c.fillStyle = fill;
  c.fillText(t, x, y, max);
}
export function stamp(c, x, y, size, icon, ink = '#fff', weight = 1.9) {
  const p = icons[icon];
  if (!p) return;
  c.save();
  c.translate(x - size * 0.5, y - size * 0.5);
  c.scale(size / 24, size / 24);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  path(c, p, null, ink, weight);
  c.restore();
}
export const symbols = ['jewel', 'scholar', 'bolt', 'chat', 'wallet', 'clover'];
export const icons = {
  movie: 'M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM3 8H21M3 16H21M8 3V8M8 16V21M16 3V8M16 16V21',
  send: 'M12 15V2L7 7M12 2L17 7M6 10H4V21H20V10H18',
  jewel: 'M2 9L6 4H18L22 9L12 21ZM2 9H22 M12 4L8 9L12 21L16 9L12 4',
  scholar: 'M1 9L12 4L23 9L12 14ZM5 11V17Q12 22 19 17V11 M22 10V16',
  bolt: 'M14 2L4 14H11L10 22L20 9H13Z',
  chat: 'M4 17L2 21L8 19C17 22 23 16 21 10C19 2 7 1 3 8Q1 13 4 17M7.5 11.8h.2m4.1 0h.2m4.1 0h.2',
  wallet: 'M3 8V6L17 3L18 7M4 7H19Q21 7 21 9V19Q21 21 19 21H5Q3 21 3 19V8Q3 7 4 7 M20 12H16C12 12 12 17 16 17H20',
  clover:
    'M12 12C2 13 2 22 8 19C12 24 14 18 12 12C14 22 24 21 20 16C25 12 18 10 12 12C22 10 21 0 16 4C11 0 10 6 12 12C10 2 0 4 4 8C0 12 6 14 12 12 M12 12Q8 18 3 22',
  star: 'M12 2L15 8.6L22 9.4L17 14.3L18.4 21L12 17.5L5.6 21L7 14.3L2 9.4L9 8.6Z',
  heart: 'M12 21C9 18 2 14 2 8C2 2 9 1 12 6C15 1 22 2 22 8C22 14 15 18 12 21Z',
  home: 'M2 12L12 3L22 12 M5 10V21H10V15H14V21H19V10',
  sun: 'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',
  bag: 'M8 6V5Q8 2 12 2Q16 2 16 5V6 M5 6H19Q21 6 21 9V19Q21 21 19 21H5Q3 21 3 19V9Q3 6 5 6M3 12Q12 16 21 12M12 13V16',
  cup: 'M6 3H18V7Q18 14 12 15Q6 14 6 7Z M6 5H2Q2 11 7 11M18 5H22Q22 11 17 11M12 15V20M7 21H17',
  ring: 'M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12 M12 5V19M5 12H19M7 7Q12 12 7 17M17 7Q12 12 17 17',
  book: 'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V20',
  album: 'M7 3H20V18H7ZM9 14L12 10L15 13L17 11L20 15M3 7V22H16 M15.5 7h.1',
  history: 'M3 10A9 9 0 1 1 4 16M3 5V10H8M12 7V12L16 14',
  school: 'M4 20H20M2 8L12 3L22 8V9H2ZM5 9V20 M10 9V20 M14 9V20 M19 9V20',
  pen: 'M3 21L5 15L17 3Q18 2 19 3L21 5Q22 6 21 7L9 19ZM15 5L19 9M5 15L9 19',
  planet: 'M18 6A8.5 8.5 0 1 1 6 18A8.5 8.5 0 1 1 18 6 M5 13C-6 25 23 13 22 6Q22 4 18 6',
  compass: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M16 8L14 14L8 16L10 10Z',
  sign: 'M12 2V22 M3 5V11H18L21 8L18 5Z M21 13V19H6L3 16L6 13Z',
  leaf: 'M4 18C-2 7 12 8 20 2C23 15 16 23 6 19M2 22L14 11',
  arrow: 'M4 12H20M13 5L20 12L13 19',
  watch: 'M6 4L20 12L6 20Z',
  hold: 'M7 5H9V19H7Z M15 5H17V19H15Z',
  prior: 'M15 5L8 12L15 19',
  next: 'M9 5L16 12L9 19',
  replay: 'M3 11A9 9 0 1 1 6 19 M3 4V11H10',
  bolt2: 'M3 5L10 12L3 19 M12 5L19 12L12 19',
  music:
    'M8 17V6L20 3V14M8 10L20 7 M8 17A3.5 3 0 1 1 1 17A3.5 3 0 1 1 8 17 M20 14A3.5 3 0 1 1 13 14A3.5 3 0 1 1 20 14',
  crown: 'M4 16L2 6L8 10L12 3L16 10L22 6L20 16ZM5 20H19',
  moon: 'M20 16A9 9 0 1 1 8 4Q6 17 20 16Z',
  lock: 'M7 11V8C7 1 17 1 17 8V11 M4 11H20V21H4ZM12 15V17',
  save: 'M12 3V16 M7 11L12 16L17 11M4 15V21H20V15',
  plus: 'M3 12H21M12 3V21',
  check: 'M3 12L9 18L21 5',
  target: 'M20 12A8 8 0 1 1 12 4M16 12A4 4 0 1 1 12 8M12 12L18 6V3L21 2V5L22 6L19 7',
  pin: 'M6 4H18L16 6V11L19 15H5L8 11V6ZM12 15V22',
  cross: 'M6 6L18 18M18 6L6 18',
  info: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 11V16M12 7v.4',
};
export function iconElement(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS(svg.namespaceURI, 'path');
  p.setAttribute('d', icons[name]);
  svg.append(p);
  return svg;
}
