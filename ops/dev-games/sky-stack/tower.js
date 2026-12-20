import { orb, line, box, bloom, vertical, glint, dice, TAU, gemStar, fitText } from '../life-jackpot/paint.js';
import { H, BASE, clamp, mix, ease, zone, position, debris, effectiveBounds } from './floors.js';
import { panorama } from './horizon.js';
const faces = [
  ['#8beeda', '#3bcca8', '#169797', '#0a6e81'],
  ['#9bedff', '#56c9f1', '#307acc', '#235093'],
  ['#b9beff', '#9a92fa', '#7857cc', '#454699'],
  ['#eebfff', '#d084fb', '#a457d6', '#753594'],
  ['#ffb3cf', '#ff7493', '#ee486e', '#a6336a'],
  ['#ffcf91', '#ffad5b', '#e06247', '#b64449'],
  ['#fff4a7', '#ffd44d', '#f28a3c', '#ab5b3d'],
  ['#c4ffbb', '#8ae788', '#28aa91', '#156b70'],
];
const navy = '#092e65',
  ivory = '#fff7d2';
const air = panorama();
const q3 = Math.sqrt(3) / 2;
function poly(c, vertices, fill, stroke, l = 1) {
  c.beginPath();
  vertices.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = l;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function segments(c, corner, far, bottom, s, hue, n, full) {
  const [x, y] = corner,
    [a, b] = far;
  const dx = a - x,
    dy = b - y;
  const h = bottom[1] - y;
  const width = Math.hypot(dx, dy);
  if (width < 10 || h < 5) return;
  c.save();
  c.transform(dx / width, dy / width, 0, 1, x, y);
  box(c, 0, h * 0.76, width, h * 0.18, 0, '#06294640');
  box(c, 0, h * 0.076, width, h * 0.14, 0, '#f9fffc6b');
  const bays = Math.min(9, Math.floor((width / s) * 0.55 * 4.2));
  if (full && bays >= 2 && h > 8) {
    const step = (width - 4) / bays;
    for (let j = 0; j < bays; j++) {
      if (step < 4) break;
      const lit = (j + n * 3) % 4 === 0;
      box(
        c,
        2 + j * step + step * 0.12,
        h * 0.31,
        step * 0.72,
        h * 0.32,
        Math.min(1, h * 0.11),
        lit ? hue : '#071e545d',
      );
      if (lit) box(c, 2 + j * step + step * 0.12, h * 0.31, step * 0.72, h * 0.081, 0.5, ivory);
    }
  }
  c.restore();
}
function rotate(q) {
  if (!q.angle) return (x, y, z) => [x, y, z];
  const cs = Math.cos(q.angle),
    sn = Math.sin(q.angle);
  const axis = q.axis === 'x';
  return (x, y, z) => {
    const d = axis ? x - q.x - q.a / 2 : z - q.z - q.b / 2,
      u = y - q.y - H / 2;
    const v = (cs - 1) * d + sn * u;
    return [axis ? x + v : x, y - d * sn + (cs - 1) * u, axis ? z : z + v];
  };
}
function tile(c, p, o, s, kind = 'solid', detail = true, glow = 0) {
  const { x, y, z, a, b, number } = o;
  const [lt, base, shade, deep] = faces[number % faces.length];
  const rot = rotate(o);
  const pt = (i, j, k) => p(...rot(x + i * a, y + H * j, z + k * b));
  const A = pt(0, 1, 0),
    B = pt(1, 1, 0),
    C = pt(1, 1, 1),
    D = pt(0, 1, 1);
  const L = pt(0, 0, 0),
    R = pt(1, 0, 0),
    S = pt(1, 0, 1),
    T = pt(0, 0, 1);
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const border = kind === 'active' ? '#153d77bf' : '#072a5868';
  const rim = Math.min(2, s * 0.025);
  if (o.angle) {
    // Draw only outward-facing quads. The fragment rolls freely after the cut.
    const face = (a, b, c0, d, fill) => {
      const determinant = (b[0] - a[0]) * (c0[1] - a[1]) - (c0[0] - a[0]) * (b[1] - a[1]);
      if (determinant > 0) poly(c, [a, b, c0, d], fill, border, rim);
    };
    face(A, L, R, B, deep);
    face(A, D, T, L, shade);
    face(D, C, S, T, shade);
    face(C, B, R, S, deep);
    face(A, B, C, D, lt);
    face(L, T, S, R, deep);
    c.restore();
    return;
  }
  const left = vertical(c, D[1], S[1] - D[1], base, shade, deep);
  const right = vertical(c, B[1], S[1] - B[1], shade, deep);
  poly(c, [D, C, S, T], left, border, rim);
  poly(c, [C, B, R, S], right, border, rim);
  if (detail) {
    segments(c, D, C, T, s, '#ffe280', number, true);
    segments(c, B, C, R, s, lt, number + 2, true);
  }
  line(c, ...C, ...S, '#f0ffff59', rim);
  const inset = (u) => [pt(u, 1, u), pt(1 - u, 1, u), pt(1 - u, 1, 1 - u), pt(u, 1, 1 - u)];
  const t = vertical(c, A[1], Math.max(1, C[1] - A[1]), lt, base, lt);
  poly(c, [A, B, C, D], t, border, rim * 0.89);
  if (detail && Math.min(a, b) * s > 12) {
    poly(c, inset(0.024), null, '#f5ffffce', Math.max(1, rim * 1.28));
    poly(c, inset(0.062), null, '#06488b28', Math.max(0.7, rim * 0.79));
    poly(c, [pt(0.13, 1, 0.93), pt(0.42, 1, 0.93), pt(0.73, 1, 0.07), pt(0.44, 1, 0.07)], '#ffffff2e');
    poly(c, [pt(0.49, 1, 0.93), pt(0.57, 1, 0.93), pt(0.88, 1, 0.07), pt(0.8, 1, 0.07)], '#ffffff1e');
    if (kind === 'active' || kind === 'roof') {
      const mid = pt(0.5, 1, 0.5);
      poly(c, inset(0.34), null, '#ffffff98', rim);
      poly(c, inset(0.412), null, '#f4ffffdc', rim);
      orb(c, ...mid, s * 0.037, ivory);
    }
  }
  if (glow) {
    c.globalAlpha *= glow;
    poly(c, [A, B, C, D], '#fffbd697', ivory, s * 0.064);
  }
  c.restore();
}
function diamond(p, q, extension, dy = 0) {
  const { x, z, a, b, y } = q,
    u = extension;
  return [
    [x - u, z - u],
    [x + a + u, z - u],
    [x + a + u, z + b + u],
    [x - u, z + b + u],
  ].map(([xx, zz]) => p(xx, y + H + dy, zz));
}
function connection(c, p, m, top, s) {
  const x = Math.max(m.x, top.x),
    z = Math.max(m.z, top.z);
  const a = Math.min(m.x + m.a, top.x + top.a) - x,
    b = Math.min(m.z + m.b, top.z + top.b) - z;
  if (a <= 0 || b <= 0) return;
  poly(c, diamond(p, { x, z, y: top.y, a, b }, 0), '#03153959');
  if (Math.abs(m[m.axis] - top[m.axis]) < 0.2) {
    c.save();
    c.globalAlpha = clamp((0.2 - Math.abs(m[m.axis] - top[m.axis])) / 0.1);
    poly(c, diamond(p, top, 0.023), null, '#fffaaf', s * 0.077);
    c.restore();
  }
}
function pulse(c, p, s, e, age, reduced) {
  if (!e || age < 0 || age >= 1.09 || reduced) return;
  const q = e.q || e.cut;
  const [cx, cy] = p(q.x + q.a / 2, q.y + H, q.z + q.b / 2);
  const big = e.bonus || (!e.miss && q.number % 15 === 0);
  const coef = Math.min(1, age / 0.73);
  const drop = 1 - (1 - coef) ** 3;
  c.save();
  c.globalAlpha = (1 - coef) ** 1.45;
  if (e.perfect || big) {
    for (let i = 0; i < (big ? 4 : 2); i++) {
      const phase = drop - i * 0.17;
      if (phase <= 0) continue;
      poly(
        c,
        diamond(p, q, phase * (big ? 1.65 : 0.94), i * 0.126),
        null,
        [ivory, '#93ffff', '#ffd658', '#ffbdaf'][i],
        s * 0.106 * (1 - coef),
      );
    }
    bloom(c, cx, cy, s * (1.5 + drop) * (big ? 1.81 : 1.08), '#ffef97', big ? 0.47 : 0.31);
  }
  const rng = dice((e.q || e.cut).number * 719);
  const count = big ? 57 : e.perfect ? 23 : 10;
  for (let j = 0; j < count; j++) {
    const a = rng() * TAU,
      speed = (rng() * 2 + 2.5) * (big ? 1.57 : 1);
    const xx = cx + Math.cos(a) * (speed * age + 0.75) * s,
      yy = cy + (Math.sin(a) * (0.61 + age * speed * 0.42) - age * speed * 0.74 + age * age * 5.16) * s;
    const r = (0.05 + rng() * 0.104) * s * (big ? 1.2 : 1);
    c.globalAlpha = clamp(1.52 - age * 1.73 - rng() * 0.43);
    if (j % 5 === 0 && big) gemStar(c, xx, yy, r * 1.16, ivory, '#ffdb64', '#dc7742', age * 7);
    else if (j % 2 === 0) glint(c, xx, yy, r, j % 4 ? ivory : '#ffffff');
    else {
      c.save();
      c.translate(xx, yy);
      c.rotate(a + age * 6);
      box(c, -r * 0.38, -r * 0.74, r * 0.76, r * 1.5, 1, big ? faces[j % 8][0] : ivory);
      c.restore();
    }
  }
  c.restore();
}

export function makeTower() {
  let x = 0,
    z = 0,
    y = 0,
    w = 0,
    h = 0,
    last = 0,
    mode = '',
    climate = -1,
    arrived = -1e5;
  return function draw(view, opts) {
    const { c, w: W, h: Hh } = view;
    const { s, state, t, at, reduced, cover = false } = opts;
    const title = state === 'menu' || state === 'records';
    const wide = W / Hh >= 1.18;
    const replay = state === 'replay',
      ended = state === 'end',
      top = s.stack.at(-1);
    const impact = s.log.at(-1),
      age = impact ? (at - impact.at) * 0.001 : 100;
    const scene = zone(s.floor);
    const tick = t * 0.001;
    if (scene !== climate) {
      climate = scene;
      arrived = s.floor && s.floor % 15 === 0 && !reduced ? tick : -1e5;
    }
    air(view, scene, tick - arrived, tick, reduced);
    const dt = last ? Math.max(0, (t - last) * 0.001) : 0;
    last = t;
    const blend = mode !== state || W !== w || Hh !== h || reduced ? 1 : 1 - Math.exp(-dt * 9.7);
    const target = effectiveBounds(s);
    x = mix(x, target.x, blend);
    z = mix(z, target.z, blend);
    y = mix(y, target.y, blend);
    mode = state;
    w = W;
    h = Hh;
    const vis = title || ended;
    const film = replay || opts.film;
    const portrait = !wide;
    const center = title ? (wide ? W * 0.714 : W * 0.5) : ended && wide ? W * 0.735 : W * 0.5;
    const titleBase = cover ? (wide ? 0.438 : 0.546) : wide ? 0.377 : 0.426;
    const level = title ? titleBase : ended ? (wide ? 0.35 : 0.55) : replay ? 0.53 : Hh < 436 ? 0.536 : 0.55;
    let scale = vis
      ? Math.min(W / (wide ? 13.8 : 10.77), Hh / (wide ? 8.89 : 14.55), 102)
      : Math.min(W / 11.48, Hh / (Hh < 410 ? 10.6 : 11.31), 108);
    const motion = !reduced && !replay && impact?.q;
    const recoil = motion ? Math.sin(age * 32) * clamp(1 - age * 4) * (impact.bonus ? 0.055 : 0.026) : 0;
    scale *= 1 + recoil;
    const moving = s.moving && !s.ended ? position(s.moving, at) : null;
    if (title && moving) moving[moving.axis] = moving.anchor + (reduced ? 1.15 : 1.51 * Math.cos(tick * 1.41));
    let cx = center,
      cy = Hh * level;
    if (moving && !vis) {
      // The camera follows only on the approach to the far limits. Keep a
      // stable, centered area over the exact matching point.
      const px = (moving.x + moving.a * 0.5 - x - (moving.z + moving.b * 0.5 - z)) * q3 * scale;
      const need = Math.abs(px) + (moving.a + moving.b) * 0.5 * q3 * scale - W * 0.473;
      if (need > 0) cx -= Math.sign(px) * need * ease(need / (scale * 0.45));
    }
    if (title && !reduced) cy += Math.sin(tick * 1.29) * Math.min(8, Hh * 0.009);
    const pt = (a, v, b) => [cx + (a - x - (b - z)) * q3 * scale, cy + ((a - x + (b - z)) * 0.5 - (v - y)) * scale];
    const back = [],
      front = [];
    for (let i = s.log.length - 1; !ended && i >= 0; i--) {
      const row = s.log[i],
        age = (at - row.at) * 0.001;
      if (age > 2.2) break;
      const f = debris(row, age);
      if (!f) continue;
      (row.cut[row.axis] < row.cut.anchor ? back : front).push(f);
    }
    function piece(q) {
      if (!q) return;
      const alt = { ...q };
      if (reduced) {
        alt.angle = 0;
        alt.life *= clamp(1 - (at - impact.at) * 0.004);
      }
      c.globalAlpha = alt.life;
      tile(c, pt, alt, scale, 'cut');
      c.globalAlpha = 1;
    }
    back.forEach(piece);
    if (!title && s.stack.length < 8) {
      const bottom = s.stack[0];
      const base = pt(bottom.x + bottom.a / 2, bottom.y, bottom.z + bottom.b / 2);
      c.save();
      c.translate(...base);
      c.scale(1, 0.36);
      bloom(c, 0, 19, scale * 4, '#3366d3', 0.45);
      c.restore();
    }
    for (let i = 0; i < s.stack.length; i++) {
      let q = s.stack[i];
      if (cy - (q.y - y) * scale > h + 4.6 * scale) continue;
      if (motion && impact.bonus && q === top && age < 0.185 && i > 0) {
        const prev = s.stack[i - 1],
          u = ease(age / 0.185);
        q = {
          ...q,
          x: mix(prev.x, q.x, u),
          z: mix(prev.z, q.z, u),
          a: mix(prev.a, q.a, u),
          b: mix(prev.b, q.b, u),
        };
      }
      const isTop = i === s.stack.length - 1;
      tile(
        c,
        pt,
        q,
        scale,
        isTop ? 'roof' : 'solid',
        isTop || i >= s.stack.length - 13,
        isTop && motion ? clamp(1 - age * 4.8) : 0,
      );
    }
    if (moving) {
      connection(c, pt, moving, top, scale);
      tile(c, pt, moving, scale, 'active');
    }
    front.forEach(piece);
    if (!title && !ended) {
      pulse(c, pt, scale, impact, age, reduced);
      if (film) {
        c.save();
        c.setLineDash([7, 5]);
        poly(c, diamond(pt, top, 0.022, H), null, '#fff7a2', 2.5);
        c.restore();
      }
    }
    if (title || ended) {
      const g = vertical(c, h * 0.59, h * 0.41, '#122e6b00', '#1c529433', '#0b2d6775');
      box(c, 0, 0, w, h, 0, g);
    }
    if (
      !title &&
      !ended &&
      !replay &&
      impact &&
      age < 0.985 &&
      !impact.miss &&
      (impact.perfect || impact.q.number % 15 === 0)
    ) {
      const big = impact.bonus,
        level = impact.q.number % 15 === 0;
      const pulse = reduced ? 0 : Math.sin(age * 14) * clamp(1 - age * 2.4);
      const font = Math.floor(Math.min(49, w * 0.071, h * 0.065) * (1 + 0.21 * pulse));
      const roomy = w / h >= 1.54;
      const baseline = roomy ? h * 0.46 : portrait ? Math.min(h * 0.278, Math.max(h * 0.235, 110)) : h * 0.162;
      const label = big ? 'SIZE UP!' : impact.perfect ? 'PERFECT!' : 'ZONE UP!';
      c.save();
      c.translate(roomy ? w * 0.142 : w * 0.5, baseline - (reduced ? 0 : age * 16));
      c.lineJoin = 'round';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = clamp((0.985 - age) * 3);
      c.font = `italic 1000 ${font}px "Arial Black",sans-serif`;
      fitText(c, label, 0, 2, w * (roomy ? 0.229 : 0.68), navy, navy, font * 0.23);
      fitText(
        c,
        label,
        0,
        0,
        w * (roomy ? 0.229 : 0.68),
        big ? '#ffde51' : '#efffff',
        big ? '#ff8657' : '#749cba',
        font * 0.035,
      );
      if (big || level) {
        c.font = '900 ' + Math.max(12, font * 0.48) + 'px sans-serif';
        fitText(
          c,
          big ? (impact.q.a === BASE && impact.q.b === BASE ? '最大サイズ！' : 'ブロック回復') : '新しい空に到達',
          0,
          font * 0.95,
          w * (roomy ? 0.226 : 0.66),
          ivory,
          navy,
          4,
        );
      }
      c.restore();
    }
    return { cx, cy, scale };
  };
}
