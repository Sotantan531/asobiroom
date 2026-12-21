// The clock lives on the existing cut-in layer. The clock face and ice
// sheet are baked once on entry; only the mechanism, light and cracks move.
import { dice, TAU, bloom, orb, vertical, glint, linear, line, path, gemStar, fitText } from './paint.js';
const { PI, sin, cos, max, min, abs } = Math;
const clamp = (x) => max(0, min(1, x));
const part = (p, a, b) => clamp((p - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const cold = '#a9f6ff',
  snow = '#f6feff',
  ink = '#0a1b3e',
  amber = '#ffce65';
const angles = Array.from({ length: 12 }, (_, i) => (TAU * i) / 12 - PI / 2);
const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const at = (a, r) => [r * cos(a), r * sin(a)];
const glass = (g, r) =>
  linear(
    g,
    -r * 0.45,
    -r,
    r * 0.27,
    r,
    '#2767a0',
    '#f5feff',
    '#65eefe',
    '#3061ae',
    '#112252',
    '#78eaff',
    '#f4ffff',
  );
const brass = (g, r) =>
  linear(g, -r * 0.4, -r, r * 0.55, r, '#924921', '#ffe69d', '#fffdeb', '#e6a74b', '#864833', '#ffcd62', '#fffcdf');
function poly(g, points, fill, stroke, w = 1) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  if (fill) {
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = w;
    g.stroke();
  }
}
function face(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  // Bow, winding crown and two enamel shoulders.
  orb(g, 0, -229, 21, ink, brass(g, 229), 8);
  orb(g, 0, -229, 14, '#36597d', snow, 2);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    path(g, 'M134 -152L221 -181 200 -128 242 -133 211 -78 179 -52Z', glass(g, 185), ink, 4);
    path(g, 'M153 -112L211 -166 179 -111 226 -125 173 -65Z', ink, amber, 2);
    line(g, 178, -113, 209, -126, cold, 3);
    g.restore();
  }
  orb(g, 0, 7, 214, '#0b1c49', ink, 9);
  orb(g, 0, 0, 214, glass(g, 215), snow, 2);
  orb(g, 0, 0, 206, ink, '#284973', 3);
  orb(g, 0, 0, 194, brass(g, 194), '#8bf4ff', 2);
  orb(g, 0, 0, 188, vertical(g, -187, 374, '#10204a', '#1d457a', '#0c2348', '#143674'), ink, 3);
  orb(g, 0, 0, 130, '#0d2448', cold, 1);
  const enamel = g.createRadialGradient(-18, -35, 5, 0, 0, 131);
  enamel.addColorStop(0, '#319bae');
  enamel.addColorStop(0.62, '#184176');
  enamel.addColorStop(1, '#101f48');
  orb(g, 0, 0, 124, enamel, brass(g, 127), 4);
  for (let i = 0; i < 60; i++) {
    const a = (TAU * i) / 60,
      m = i % 5 === 0;
    line(g, ...at(a, m ? 168 : 173), ...at(a, 181), m ? amber : '#cdfaff', m ? 4.7 : 2.3);
    if (i % 2) orb(g, ...at(a, 200), 2.3, amber);
  }
  g.font = 'bold 23px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = angles[i];
    fitText(g, numerals[i], ...at(a, 150), 50, i % 3 ? snow : '#ffe991', ink, 2);
    const inner = at(a, 115),
      l = at(a - 0.18, 42),
      r = at(a + 0.18, 42);
    poly(g, [[0, 0], l, inner], '#83f6ff28', '#8acfe88a', 0.96);
    poly(g, [[0, 0], r, inner], '#83f6ff12', '#8acfe88a', 0.96);
    if (i % 2 === 0) {
      for (const j of [-1, 1]) {
        line(g, ...at(a, 74), ...at(a + j * 0.19, 102), '#afdffcb0', 3);
        line(g, ...at(a, 60), ...at(a + j * 0.25, 86), '#79cfff9c', 2);
      }
    }
  }
  orb(g, 0, 0, 44, '#1b3964', glass(g, 41), 3);
  orb(g, 0, 0, 38, null, amber, 2);
  // A thin, sloped reflection across the glass.
  path(g, 'M-174 -45 A180 180 0 0 1 171 -58Q-96 -149 -174 -45', '#eeffff22');
  for (const a of [-2.49, -0.59, 1.1, 1.82]) glint(g, ...at(a, 211), 13);
}

function wheel(g, r, count) {
  const m = glass(g, r);
  orb(g, 0, 0, r * 0.92, null, m, r * 0.075);
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    poly(g, [at(a - 0.048, r * 0.91), at(a - 0.033, r), at(a + 0.033, r), at(a + 0.05, r * 0.91)], m);
  }
  for (let i = 0; i < 6; i++) line(g, ...at((i * TAU) / 6, 0), ...at((i * TAU) / 6, r * 0.9), m, r * 0.062);
  orb(g, 0, 0, r * 0.24, ink, m, r * 0.09);
}
function needle(g, a, scale, ice) {
  g.save();
  g.rotate(a);
  g.scale(scale, scale);
  path(g, 'M-5 28L-4 -102 -11 -105 0 -135 11 -105 4 -102 5 28Z', ice ? glass(g, 118) : brass(g, 118), ink, 3.5);
  line(g, 0, -118, 0, -18, ice ? snow : '#fff9ab', 2);
  orb(g, 0, 25, 8, ink, ice ? cold : amber, 4);
  g.restore();
}
function texture(w, h, painter) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  painter(c.getContext('2d'));
  return c;
}
function tools(size) {
  const d = min(1.38, max(0.53, size / 720));
  const bake = (side, fn) =>
    texture(Math.ceil(side * d), Math.ceil(side * d), (g) => {
      g.scale(d, d);
      g.translate(side * 0.5, side * 0.5);
      fn(g);
    });
  return { frame: bake(528, face), cog: bake(248, (g) => wheel(g, 119, 32)) };
}
export function iceTime(p) {
  const start = part(p, 0, 0.195);
  const grip = part(p, 0.185, 0.27);
  const frost = part(p, 0.218, 0.66);
  const impact = ease(part(p, 0.608, 0.774));
  const split = part(p, 0.767, 1);
  const fade = 1 - ease(part(p, 0.776, 0.965));
  const lock = 1 - (1 - start) ** 2.58;
  const overshoot = (1 - grip) * 0.136 * sin(grip * TAU);
  const dots = clamp((p - 0.222) / 0.406) * 6;
  return { start, grip, frost, impact, split, fade, lock, overshoot, dots };
}

function movement(g, art, k, p) {
  const { lock, overshoot, split, impact, frost, dots } = k;
  const pulse = sin(PI * part(p, 0.105, 0.288));
  const zoom = 0.6 + 0.4 * lock + 0.047 * pulse - 0.038 * impact - 0.15 * split;
  g.save();
  g.scale(zoom, zoom);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * 192, 50);
    g.rotate(side * (lock * 2.1 + 0.14 * p + overshoot));
    g.globalAlpha *= 0.71;
    g.drawImage(art.cog, -102, -102, 204, 204);
    g.restore();
  }
  g.drawImage(art.frame, -264, -264, 528, 528);
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const t = clamp(dots - i);
    const [x, y] = at(-TAU / 4 + (TAU * (i + 0.5)) / 6, 201);
    if (t) bloom(g, x, y, 32, amber, t * 0.96);
    orb(g, x, y, 15, t > 0 ? '#965631' : '#102747', t > 0 ? '#ffe49d' : cold, 2.6);
    if (t) gemStar(g, x, y, 11 + sin(t * PI) * 7, snow, '#ffe974', '#eb8412', 0.68 * (1 - t));
    else orb(g, x, y, 7, '#295484', '#89d4ff', 1.5);
  }
  // Wide hands at ten and two. The red second hand overshoots, springs
  // back, then stays pinned until the glass cracks.
  needle(g, -PI / 3 - (1 - lock) * 1.21 + overshoot * 0.2, 0.74, false);
  needle(g, PI / 3 - (1 - lock) * 2.26 + overshoot * 0.35, 0.98, true);
  const a = (lock - 1) * TAU * 1.23 + overshoot;
  g.save();
  g.rotate(a);
  line(g, 0, 26, 0, -180, '#471739', 6);
  line(g, 0, 26, 0, -180, '#ff5373', 3.6);
  poly(
    g,
    [
      [0, -189],
      [-6, -165],
      [6, -165],
    ],
    '#ff7893',
    '#fff6c7',
    1,
  );
  g.restore();
  orb(g, 0, 0, 24, ink, snow, 2);
  gemStar(g, 0, 0, 22 + 3 * frost, snow, '#ffe454', '#de6a19', 0);
  if (pulse) bloom(g, 0, -174, 62, '#fffcd7', pulse);
  glint(g, 0, -188, 9 + 22 * pulse + 10 * impact);
  g.restore();
}

// Irregular radial fractures. Every pane shares its edges with its
// neighbours before the break. Split panes spin about their own centres.
const count = 14;
function sheet() {
  const rng = dice(7491);
  const ray = Array.from({ length: count }, (_, i) => (TAU * (i + rng() * 0.42)) / count);
  const rows = [ray.map(() => [0, 0])];
  for (const [r, jitter] of [
    [65, 47],
    [135, 66],
    [236, 60],
    [406, 78],
    [865, 130],
  ]) {
    rows.push(ray.map((a) => at(a + (rng() - 0.5) * 0.15, r + jitter * rng())));
  }
  const pieces = [],
    edges = [];
  function facet(points, row) {
    const n = points.length,
      x = points.reduce((a, b) => a + b[0], 0) / n,
      y = points.reduce((a, b) => a + b[1], 0) / n;
    const a = Math.atan2(y, x) + (rng() - 0.5) * 0.34;
    pieces.push({
      x,
      y,
      points: points.map(([u, v]) => [u - x, v - y]),
      turn: (rng() - 0.5) * 6.6,
      tilt: (2 + rng() * 6) * (rng() < 0.5 ? -1 : 1),
      size: 0.8 + rng() * 0.67,
      delay: rng() * 0.06,
      speed: 513 + rng() * 553,
      vx: cos(a),
      vy: sin(a),
      shade: rng() * 0.6,
      row,
    });
  }
  rows.slice(1).forEach((ring, k) => {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count,
        a = rows[k][i],
        b = ring[i],
        c = ring[j],
        d = rows[k][j];
      if (k) {
        facet([a, b, c], k);
        facet([a, c, d], k);
      } else facet([a, b, c], k);
      edges.push({ a: b, b: a, delay: (4 - k) * 0.074 + rng() * 0.214, thick: 1.3 + rng() * 1.5 });
      if (k < 4) {
        edges.push({ a: c, b, delay: (4 - k) * 0.064 + rng() * 0.231, thick: 1.35 });
        if (k > 0 && i % 2 === 0) edges.push({ a: c, b: a, delay: 0.22 + rng() * 0.19, thick: 0.85 });
      }
    }
  });
  return { pieces, edges };
}
const { pieces, edges } = sheet();
function ice(g, k) {
  g.save();
  const { split, impact, frost } = k;
  if (!split) {
    // The peripheral frost creeps over the dial first.
    const sheen = linear(g, -248, -115, 218, 271, '#74ebff', '#cdefff', '#84d4ff', '#3c8ac7', '#d3faff');
    for (const stone of pieces) {
      const f = clamp(frost * 1.47 - (4 - stone.row) * 0.11 - stone.shade * 0.4);
      if (f <= 0) continue;
      g.save();
      g.translate(stone.x, stone.y);
      g.globalAlpha *= f * (0.04 + stone.shade * 0.51);
      poly(g, stone.points, sheen, '#e3fdff', 0.75);
      g.restore();
    }
    for (const { a, b, delay, thick } of edges) {
      const d = part(frost, delay, delay + 0.22);
      if (!d) continue;
      const x = a[0] + (b[0] - a[0]) * d,
        y = a[1] + (b[1] - a[1]) * d;
      g.save();
      g.globalAlpha *= min(0.94, 0.28 + 0.35 * frost + 0.28 * impact) * (thick < 2 ? 0.69 : 1);
      line(g, a[0], a[1] + 1.5, x, y + 1.5, '#204476', thick + 1);
      line(g, ...a, x, y, impact > 0.34 ? snow : '#b8f2fd', thick * (1 + 0.53 * impact));
      if (d < 1 && thick > 2) glint(g, x, y, 5 + 7 * sin(d * PI));
      g.restore();
    }
    if (impact) {
      bloom(g, 0, 0, 136 + 189 * impact, '#ffeda6', impact * 0.78);
      gemStar(g, 0, 0, 23 + 31 * impact, snow, amber, '#dc6342', -0.12 * (1 - impact));
      glint(g, 0, -6, 24 + 46 * impact, '#fff5d2');
    }
  } else {
    const fade = 1 - ease(part(split, 0.49, 1));
    g.globalAlpha *= fade;
    for (const piece of pieces) {
      const { x, y, turn, tilt, speed, vx, vy, points, size, delay, shade } = piece;
      const u = max(0, split - delay),
        travel = u * speed * (1 - 0.27 * u);
      const scale = 1 + (size - 1) * u;
      const px = x + vx * travel,
        py = y + vy * travel + u * u * 238;
      if (abs(px) > 1020 || abs(py) > 1050) continue;
      const angle = tilt * u,
        f = cos(angle);
      const fill = f > 0 ? '#69c5ed' : '#f2c35b';
      g.save();
      g.translate(px, py);
      g.rotate(u * turn);
      g.scale(scale, scale * (abs(f) < 0.02 ? 0.02 : f));
      g.globalAlpha *= min(1, 0.3 + shade * 0.55 + abs(sin(angle * 2)) * 0.3);
      poly(g, points, fill, '#c9faff', 2.25);
      g.globalAlpha *= 0.82;
      poly(g, [points[0], points[1], [0, 0]], f > 0 ? snow : '#fff1cb');
      poly(g, [points[1], points[2], [0, 0]], f > 0 ? '#2776ab' : '#c26537');
      g.restore();
      if (piece.row < 4 && shade > 0.28) glint(g, px, py, 4 + 8 * abs(f));
    }
    bloom(g, 0, 0, 380, '#ffea9e', 0.99 * (1 - split));
    gemStar(g, 0, 0, max(1, (1 - split) * 57), snow, '#ffd83e', '#d66021', split * PI);
    glint(g, 0, -5, 81 * (1 - split), snow);
  }
  g.restore();
}
function backdrop(g, w, h) {
  const edge = g.createRadialGradient(0, -h * 0.06, 0, 0, 0, max(w, h) * 0.71);
  edge.addColorStop(0, '#274b8a9c');
  edge.addColorStop(0.58, '#0f204be9');
  edge.addColorStop(0.84, '#195083ed');
  edge.addColorStop(1, '#c6fdffae');
  g.fillStyle = edge;
  g.fillRect(-w * 0.5, -h * 0.5, w, h);
  const rng = dice(953);
  for (let i = 0; i < 64; i++) {
    const x = (rng() - 0.5) * w,
      y = (rng() - 0.5) * h;
    glint(g, x, y, 1 + rng() * 4.4, i % 2 ? '#b3ebff' : '#eee8e7');
  }
  // Feather-like facets at the four corners provide a constant frame
  // even in very tall or very wide cabinet layouts.
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      g.save();
      g.scale(x, y);
      g.translate(-w * 0.5, -h * 0.5);
      for (let j = 0; j < 10; j++) {
        const a = j * 0.167,
          reach = 55 + rng() * 118;
        const p = at(a, reach),
          u = at(a + 0.12, reach * 0.52);
        poly(g, [[0, 0], p, u], '#b5eeff4d', '#9ae7ffce', 1.55);
        poly(g, [[0, 0], at(a - 0.075, reach * 0.67), p], '#47b6e966');
        if (j % 3 === 0) glint(g, ...p, 8, snow);
      }
      g.restore();
    }
}
function caption(g, w, h, k) {
  const s = min(w, h);
  g.save();
  g.translate(0, h * 0.29);
  const bb = min(s * 0.9, 685);
  g.globalAlpha *= ease(part(k.start, 0.31, 0.91)) * (1 - ease(part(k.split, 0.08, 0.86)));
  g.fillStyle = vertical(g, -70, 147, '#05163500', '#071833e6', '#05183ee6', '#08193b00');
  g.fillRect(-w * 0.5, -70, w, 147);
  g.font = 'italic 900 72px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  fitText(g, 'TIME FREEZE', 0, -4, bb - 28, '#21558c', ink, 15);
  fitText(
    g,
    'TIME FREEZE',
    0,
    -11,
    bb - 28,
    vertical(g, -47, 72, '#6fcdf1', '#ffffff', '#d1ffff', '#4988cb', '#d3fcff', '#2270be'),
    ink,
    7,
  );
  g.font = '900 35px system-ui,sans-serif';
  fitText(g, '全能力 ＋10 以上', 0, 58, bb * 0.74, '#ffe694', ink, 7);
  for (const d of [-1, 1]) {
    line(g, d * 163, 56, d * 229, 56, amber, 2);
    glint(g, d * 237, 56, 12, '#fff5c1');
  }
  g.restore();
}
export function frostClock(audio) {
  let art = null,
    started = false,
    last = 0,
    broke = false;
  function reset() {
    art = null;
    started = false;
    last = 0;
    broke = false;
  }
  function paint(g, w, h, t) {
    const k = iceTime(t),
      s = min(w, h);
    if (!art || art.w !== w || art.h !== h) {
      const scale = s / 720;
      const ctx = tools(s);
      ctx.sky = texture(w, h, (c) => {
        c.translate(w / 2, h / 2);
        c.scale(scale, scale);
        backdrop(c, w / scale, h / scale);
      });
      art = { ...ctx, w, h, scale };
    }
    if (!started && t >= 0.17) {
      started = true;
      audio.chill('lock');
    }
    const dots = Math.min(6, Math.floor(k.dots + 0.6));
    if (dots > last) {
      last = dots;
      audio.chill('star', dots - 1);
    }
    if (k.split > 0 && !broke) {
      broke = true;
      audio.chill('crack');
    }
    g.save();
    g.globalAlpha = ease(part(t, 0, 0.13)) * (1 - ease(part(t, 0.885, 1)));
    g.drawImage(art.sky, 0, 0);
    g.translate(w / 2, h / 2);
    g.scale(art.scale, art.scale);
    const W = w / art.scale,
      H = h / art.scale;
    g.save();
    g.translate(0, -H * 0.104);
    g.globalAlpha *= k.fade;
    movement(g, art, k, t);
    g.restore();
    g.save();
    g.translate(0, -H * 0.104);
    if (k.frost > 0) ice(g, k);
    g.restore();
    caption(g, W, H, k);
    g.restore();
  }
  function cut(holding) {
    const chime = holding ? !broke : true;
    if (!holding) audio.chill('lock');
    let rung = !chime;
    return (g, w, h, p) => {
      if (!rung && (holding || p > 0.21)) {
        audio.chill('crack');
        rung = true;
      }
      const s = min(w, h) / 720;
      g.save();
      g.translate(w * 0.5, h * 0.396);
      g.scale(s, s);
      // While touching, leave the centres of all six reels readable.
      if (holding && p < 0.36) {
        g.globalAlpha = 0.62;
        ice(g, { split: 0.03 + p / 0.37, impact: 1, frost: 1 });
      } else if (!holding) {
        g.globalAlpha = 0.88 * (1 - ease(part(p, 0.46, 1)));
        const r = clamp(p / 0.22);
        for (let i = 0; i < 18; i++) {
          const a = (i * TAU) / 18,
            ca = cos(a),
            sa = sin(a);
          const x =
            ca * min((w * 0.487) / s / max(0.001, abs(ca)), (h * (sa < 0 ? 0.38 : 0.59)) / s / max(0.001, abs(sa)));
          const y =
            sa * min((w * 0.487) / s / max(0.001, abs(ca)), (h * (sa < 0 ? 0.38 : 0.59)) / s / max(0.001, abs(sa)));
          const u = part(p, 0.24, 0.79);
          g.save();
          g.translate(x, y);
          g.rotate(a);
          const l = (49 + 24 * sin(i * 2)) * r;
          g.translate(-u * 18, 0);
          g.rotate(u * (i % 2 ? 2 : -2));
          poly(
            g,
            [
              [0, -14],
              [-l, -3],
              [0, 10],
            ],
            '#62c5ed',
            cold,
            2,
          );
          poly(
            g,
            [
              [0, -10],
              [-l * 0.8, -3],
              [0, 0],
            ],
            snow,
          );
          glint(g, -l, -3, 8 + 14 * sin(r * PI), snow);
          g.restore();
        }
      }
      g.restore();
    };
  }
  return { paint, reset, cut };
}
