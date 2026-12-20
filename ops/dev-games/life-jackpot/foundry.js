// A small isometric construction kit. Coordinates are (east, south, up).
// All fills are local colours, shaded according to the lights on that block.
import { orb, box, line, bloom, TAU, dice } from './paint.js';
export const ink = '#10173f';
const pigments = new Map();
function triplet(s) {
  if (!pigments.has(s))
    pigments.set(
      s,
      [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)),
    );
  return pigments.get(s);
}
export function mix(a, b, k) {
  const l = triplet(a),
    r = triplet(b);
  return 'rgb(' + l.map((v, i) => Math.round(v + (r[i] - v) * k)).join(',') + ')';
}
export function poly(c, points, fill, edge, w = 1.6) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.lineWidth = w;
    c.strokeStyle = edge;
    c.stroke();
  }
}
export function oval(c, x, y, w, h, color, edge = null, n = 1.4) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = n;
    c.stroke();
  }
}
export const at = (x, z, h) => [(x - z) * 0.873, (x + z) * 0.454 - h];
export function build(c, place, lit = place.n > 0) {
  const ceil = place.full;
  const rng = dice(1891 + place.index * 339);
  const glow = lit ? '#ffed9e' : '#6586cc';
  const tinted = lit ? '#ffbe5e' : '#4178b9';
  const dark = lit ? '#111c41' : '#162452';
  const paint = (v) => mix(v, '#152056', lit ? 0.08 : 0.44);
  const face = (points, v, stroke = ink, w = 1.5) =>
    poly(
      c,
      points.map((p) => at(...p)),
      v,
      stroke,
      w,
    );
  const bar = (a, b, color, d = 2) => line(c, ...at(...a), ...at(...b), color, d);
  const add = (x, z, y, color, r = 4) => {
    const p = at(x, z, y);
    if (lit) bloom(c, ...p, 4 * r, color, 0.63);
    orb(c, ...p, r, color, ink, 0.8);
    orb(c, p[0] - 0.17 * r, p[1] - 0.21 * r, 0.42 * r, '#ffffffb0');
  };
  function slab(x, z, y, w, l, h, col, rim = null, stroke = 1.65) {
    const X = x + w,
      Z = z + l,
      Y = y + h;
    face(
      [
        [x, Z, y],
        [X, Z, y],
        [X, Z, Y],
        [x, Z, Y],
      ],
      mix(col, '#252066', lit ? 0.22 : 0.48),
      ink,
      stroke,
    );
    face(
      [
        [X, Z, y],
        [X, z, y],
        [X, z, Y],
        [X, Z, Y],
      ],
      mix(col, '#151e57', lit ? 0.45 : 0.67),
      ink,
      stroke,
    );
    face(
      [
        [x, Z, Y],
        [X, Z, Y],
        [X, z, Y],
        [x, z, Y],
      ],
      paint(col),
      ink,
      stroke,
    );
    if (rim) {
      bar([x, Z, Y], [X, Z, Y], rim, 1.9);
      bar([X, Z, Y], [X, z, Y], rim, 1.45);
    }
  }
  function block(x, z, y, w, l, h, color, cols = 3, rows = 1) {
    slab(x, z, y, w, l, h, color, '#ffffd590');
    const windows = (reverse, length) => {
      const count = Math.max(1, Math.round((cols * length) / w));
      const spacing = length / count;
      for (let row = 0; row < rows; row++) {
        const top = y + h - ((row + 0.18) * h) / rows,
          bottom = top - Math.min((h * 0.55) / rows, 13);
        for (let j = 0; j < count; j++) {
          const A = spacing * (j + 0.2),
            B = spacing * (j + 0.79);
          const plane = (a, b) => (reverse ? [x + w, z + a, b] : [x + a, z + l, b]);
          const seen = rng() < (ceil ? 0.95 : lit ? 0.78 : 0.31);
          const tint = seen ? (rng() > 0.47 ? glow : tinted) : dark;
          face([plane(A, bottom), plane(A, top), plane(B, top), plane(B, bottom)], tint, ink, 1.28);
          if (seen && lit) bar(plane(A, bottom + 0.7), plane(B, bottom + 0.7), '#ffefbc', 1.08);
        }
      }
    };
    windows(false, w);
    windows(true, l);
  }
  function roof(x, z, y, w, l, h, col) {
    const ix = x + w / 2;
    face(
      [
        [x, z + l, y],
        [x + w, z + l, y],
        [ix, z + l, y + h],
      ],
      paint('#ffe8bd'),
    );
    face(
      [
        [x + w, z + l, y],
        [x + w, z, y],
        [ix, z, y + h],
        [ix, z + l, y + h],
      ],
      mix(col, '#241852', lit ? 0.24 : 0.51),
    );
    face(
      [
        [ix, z + l, y + h],
        [ix, z, y + h],
        [x, z, y],
        [x, z + l, y],
      ],
      paint(col),
    );
    bar([ix, z + l, y + h], [ix, z, y + h], '#fff5ce', 1.5);
    for (let k = 1; k < 4; k++) bar([ix, z + (l * k) / 4, y + h], [x + w, z + (l * k) / 4, y], ink + '70', 1.1);
    bar([x, z + l, y], [ix, z + l, y + h], paint(col), 3.5);
    bar([ix, z + l, y + h], [x + w, z + l, y], col, 3.5);
  }
  function hut(x, z, w, l, h, color, cap, door = true, y = 0) {
    block(x, z, y, w, l, h, color, w > 37 ? 3 : 2, h > 38 ? 2 : 1);
    if (door)
      face(
        [
          [x + w * 0.39, z + l, y],
          [x + w * 0.39, z + l, y + 14],
          [x + w * 0.64, z + l, y + 14],
          [x + w * 0.64, z + l, y],
        ],
        '#402848',
      );
    roof(x - 3, z - 3, y + h, w + 6, l + 6, Math.min(w * 0.42, 22), cap);
  }
  function cylinder(x, z, y, r, h, col, litEdge = false) {
    const [X, Y] = at(x, z, y),
      d = r * 0.38;
    oval(c, X, Y, r, d, dark, ink);
    const g = c.createLinearGradient(X - r, Y, X + r, Y);
    g.addColorStop(0, paint(col));
    g.addColorStop(0.25, mix(col, '#fff8cf', lit ? 0.33 : 0.08));
    g.addColorStop(1, mix(col, ink, 0.72));
    c.beginPath();
    c.ellipse(X, Y, r, d, 0, 0, Math.PI);
    c.lineTo(X - r, Y - h);
    c.lineTo(X + r, Y - h);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke();
    oval(c, X, Y - h, r, d, paint(col), litEdge ? glow : ink, 1.6);
  }
  function spire(x, z, y, r, h, col) {
    const [X, Y] = at(x, z, y);
    poly(
      c,
      [
        [X - r, Y],
        [X, Y - h],
        [X + r, Y],
        [X, Y + r * 0.38],
      ],
      paint(col),
      ink,
    );
    poly(
      c,
      [
        [X, Y + r * 0.38],
        [X, Y - h],
        [X + r, Y],
      ],
      mix(col, ink, 0.36),
    );
  }
  function tree(x, z, k = 1, color = '#40b997', pine = false) {
    c.save();
    c.translate(x, z);
    c.scale(k, k);
    oval(c, 2, 1, 11, 4, '#1216436c');
    line(c, 0, 0, 0, -21, '#3b2857', 4.2);
    const side = mix(color, '#181a58', lit ? 0.32 : 0.56);
    if (pine) {
      for (const i of [0, 1]) {
        const r = 13 - 3 * i,
          d = -7 - i * 11;
        poly(
          c,
          [
            [-r, d],
            [0, d - 24],
            [r, d],
            [0, d + 4],
          ],
          side,
          ink,
          1.5,
        );
        poly(
          c,
          [
            [-r + 1, d],
            [0, d - 21],
            [-2, d + 3],
          ],
          paint(color),
        );
      }
    } else {
      orb(c, 0, -17, 12.4, side, ink, 1.7);
      orb(c, -2, -21, 10, paint(color));
      orb(c, -5, -25, 4, mix(color, '#fffca9', 0.37));
    }
    c.restore();
  }
  function fan(x, y, r, angle) {
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate(x, y);
      c.rotate(angle + (Math.PI * k) / 2);
      box(c, -2, -r, 5, r, 2, '#b99485', ink, 1.5);
      box(c, -9, -r, 8, r * 0.67, 1, paint('#fff3c3'), ink, 1.4);
      for (let j = 0; j < 4; j++) line(c, -9, -r + 4 + j * r * 0.16, -2, -r + 4 + j * r * 0.16, '#845e5e', 0.96);
      c.restore();
    }
    orb(c, x, y, 6, '#fe8959', ink, 2);
  }
  return {
    c,
    rng,
    paint,
    face,
    bar,
    add,
    slab,
    block,
    roof,
    hut,
    cylinder,
    spire,
    tree,
    fan,
    glow,
    tinted,
    dark,
    lit,
    ceil,
  };
}
