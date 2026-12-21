// A five-letter fanfare for LIFE JACKPOT. The clock is the existing 1550 ms
// reveal, shared by the title, the player's hero and the rising arpeggio.
import { mascot } from './stars.js';
import { letters } from './catalog.js';
import { bloom, box, dice, fitText, glint, gemStar, line, orb, path, TAU, vertical } from './paint.js';
const { sin, cos, abs, max, min, PI } = Math;
const ink = '#361341',
  snow = '#fffdeb',
  honey = '#ffbe34',
  indigo = '#241249',
  colors = ['#ff5182', '#ffbd48', '#6aefc8', '#60caff', '#c693ff'];
const clamp = (v) => max(0, min(1, v));
const part = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (p) => p * p * (3 - 2 * p);
const lift = (p) => 1 - (1 - p) ** 3;
const note = 0.048;
export const lastBeat = 7 * note;
export function fanfareBeat(p) {
  const pop = part(p, 0.017, 0.442),
    jump = sin(PI * pop),
    exit = smooth(part(p, 0.844, 1)),
    band = smooth(part(p, 0.026, 0.202));
  return {
    start: smooth(part(p, 0, 0.118)),
    rise: lift(pop),
    impact: sin(PI * part(p, lastBeat, 0.58)),
    width: band * (1 + jump * 0.116),
    jump,
    beam: smooth(part(p, lastBeat, 0.52)) * (1 - exit),
    exit,
  };
}
const confetti = (() => {
  const d = dice(554);
  return Array.from({ length: 52 }, () => ({
    side: d() < 0.5 ? -1 : 1,
    delay: d() * 0.23,
    speed: 300 + d() * 620,
    thrust: -320 - d() * 528,
    tilt: d() * 9,
    length: 9 + 12 * d(),
    color: colors[Math.floor(d() * 5)],
  }));
})();

function burst(c, W, H, p) {
  const limit = Math.hypot(W, H) * 0.6;
  c.save();
  c.translate(0, -58);
  c.rotate(p * 0.47);
  c.fillStyle = vertical(c, -H * 0.72, H * 1.32, '#faa74930', '#ff6a8250', '#ffd17246', '#53026430');
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    c.moveTo(0, 0);
    c.lineTo(cos(a) * limit, sin(a) * limit);
    c.lineTo(cos(a + 0.114) * limit, sin(a + 0.114) * limit);
    c.closePath();
  }
  c.fill();
  c.restore();
  const t = part(p, lastBeat - 0.062, 1.04);
  for (const piece of confetti) {
    const u = t - piece.delay;
    if (u <= 0) continue;
    const x = piece.side * (117 + piece.speed * u + 22 * sin(piece.tilt + u * 7));
    const y = 37 + piece.thrust * u + 880 * u * u;
    if (abs(x) > W / 2 + 23 || y > H / 2 + 17) continue;
    c.save();
    c.translate(x, y);
    c.rotate(piece.tilt + u * 8 * piece.side);
    c.scale(cos(piece.tilt + 15 * u), 1);
    c.fillStyle = piece.color;
    c.fillRect(-6, 0, 12, piece.length);
    c.fillStyle = '#ffffbfab';
    c.fillRect(-6, 0, 2, piece.length);
    c.restore();
  }
}

function stage(c, p, q) {
  if (!q.width) return;
  c.save();
  c.translate(0, -39);
  c.scale(q.width, q.width);
  // The five enamel stripes use the same palette as the fast stop.
  orb(c, 0, 0, 271, vertical(c, -272, 540, '#fffabb', '#ffbd37', '#a62152'), indigo, 9);
  orb(c, 0, 0, 261, indigo);
  colors.forEach((color, i) => orb(c, 0, 0, 250 - i * 14, color));
  orb(c, 0, 0, 186, vertical(c, -190, 380, '#5b195f', '#de2269', '#fe731e'), ink, 7);
  orb(c, 0, 0, 175, null, '#ffd699', 4);
  for (let i = 0; i < 40; i++) {
    const a = (TAU * i) / 40;
    const x = cos(a) * 264,
      y = sin(a) * 264;
    const s = sin(i * PI * 0.5 - p * 23);
    orb(c, x, y, 4.9, s > 0 ? snow : '#ee992a', '#ab4130', 1.7);
    if (s > 0.64) glint(c, x, y, 15, snow);
  }
  c.restore();
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const t = part(p, 0.054 * i + 0.16, 0.462 + i * 0.061);
      if (t <= 0) continue;
      const x = k * (144 + (119 - i * 6) * lift(t));
      const y = -91 + 109 * i - 146 * lift(t) + 13 * sin(p * TAU * 1.7 + i * 0.6 + k);
      const r = (32 + i * 7) * (lift(t) + sin(t * PI) * 0.24);
      bloom(c, x, y, 2.1 * r, '#ffae24', 0.77);
      gemStar(c, x, y, r, snow, honey, '#d95220', k * (p * 3.22 - 1.36 - i * 0.3));
      glint(c, x + 0.31 * r, y - 0.43 * r, r * (0.6 + 0.45 * cos(p * 19 + i)), snow);
    }
  }
}

function word(c, p, final) {
  const badge = smooth(part(p, 0.298, 0.472));
  if (badge) {
    c.save();
    c.translate(0, 250 + 40 * (1 - badge));
    c.globalAlpha *= badge;
    for (const k of [-1, 1]) {
      c.save();
      c.scale(k, 1);
      path(
        c,
        'M175 -18L304 -9L278 23L292 61L165 40Z',
        vertical(c, -36, 90, '#f93a63', '#c31345', '#601442'),
        ink,
        6,
      );
      path(c, 'M177 -19L229 -10L175 39Z', '#6e1432');
      line(c, 248, 40, 276, 45, honey, 4);
      c.restore();
    }
    box(c, -231, -42, 462, 84, 29, vertical(c, -44, 82, '#fff4ab', '#ef821d', '#fff974'), ink, 7);
    box(c, -222, -33, 444, 66, 21, vertical(c, -33, 68, '#bd1e4d', '#750c42'), ink, 3);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 44px system-ui,sans-serif';
    fitText(c, final ? '最後の成長ラッシュ！' : '継続率 75%', 0, 0, 352, snow, '#5b1644', 4);
    for (const k of [-1, 1]) gemStar(c, k * 193, 0, 17, snow, honey, '#d54726');
    c.restore();
  }
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'italic 1000 166px Arial,system-ui,sans-serif';
  for (const [i, ch] of letters.entries()) {
    const t = part(p, (i + 2) * note, (i + 2) * note + 0.156);
    if (t <= 0) continue;
    const land = sin(t * PI);
    const x = (i - 2) * 117;
    const arch = 5.5 * (i - 2) ** 2;
    const bottom = 124 + arch + 188 * (1 - lift(t)) - 29 * land;
    const z = lift(t) + 0.114 * land;
    c.save();
    c.translate(x, bottom);
    c.rotate((i - 2) * 0.072 + 0.18 * land);
    c.scale(z * min(1.21, 114 / max(32, c.measureText(ch).width)), z * 1.25);
    fitText(c, ch, 0, 8, 196, '#a82722', ink, 29);
    fitText(c, ch, 0, 4, 196, '#ce3a28', vertical(c, -65, 136, '#fffda0', '#ffab07', '#a93114', '#ffd43e'), 20);
    fitText(
      c,
      ch,
      0,
      0,
      196,
      vertical(c, -56, 119, '#ffffed', '#fff9ab', '#ffd63e', '#ff6d19', '#c41843'),
      '#880d3a',
      9,
    );
    fitText(
      c,
      ch,
      0,
      0,
      196,
      vertical(c, -67, 126, '#fff9ef', '#ff9580', '#ff2729', '#d00d4e', '#fd693e'),
      snow,
      3.6,
    );
    c.restore();
    const shine = part(p, 0.385 + i * 0.057, 0.596 + i * 0.057);
    glint(c, x + 14 - 47 * shine, bottom - 55 + 16 * shine, 36 * sin(shine * PI), snow);
  }
  c.restore();
}

export function spotlight(hero, final, audio) {
  let rang = false;
  return {
    gap: (milliseconds) => (note * milliseconds) / 1000,
    paint(c, w, h, p) {
      const q = fanfareBeat(p);
      if (!rang && p >= lastBeat) {
        rang = true;
        audio.finaleBell();
      }
      const scale = min(w, h) / 720,
        W = w / scale,
        H = h / scale;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      c.globalAlpha = q.start * (1 - q.exit);
      c.translate(w / 2, h / 2);
      c.scale(scale, scale);
      c.fillStyle = vertical(c, -H / 2, H, '#200c3ff7', '#6f1b6af5', '#c2385dfb', '#471347f7', '#100d3de8');
      c.fillRect(-W / 2, -H / 2, W, H);
      burst(c, W, H, p);
      if (q.impact) {
        orb(c, 0, -56, 196 + 247 * part(p, lastBeat, 0.58), null, '#fffdb5bc', 15 * q.impact);
      }
      stage(c, p, q);
      c.save();
      c.translate(0, -93 + 293 * (1 - q.rise) - 48 * q.jump + 14 * q.impact + 5 * sin(p * 13));
      c.rotate(0.123 * sin(p * 10) - 0.44 * (1 - q.rise));
      const u = 0.2 + 0.8 * q.rise + 0.046 * q.impact + 0.097 * q.jump;
      c.scale(u, u);
      mascot(c, 0, 0, 389, 'crown', hero.prop, hero.id, p * TAU * 1.58, {
        cheer: p >= lastBeat,
        wave: 1.54 + 0.51 * sin(p * TAU * 2.65),
        look: cos(p * 7.82) * 0.53,
        gait: sin(p * TAU * 2.41),
      });
      c.restore();
      word(c, p, final);
      if (q.beam > 0) {
        const a = part(p, 0.41, 0.79);
        const b = 0.38 * q.beam * sin(PI * a);
        if (b > 0) {
          c.save();
          c.translate(-462 + 924 * a, 0);
          c.transform(1, 0, -0.35, 1, 0, 0);
          c.globalAlpha *= b;
          c.fillStyle = '#fff7b4';
          c.fillRect(-34, -H / 2, 56, H);
          c.fillRect(32, -H / 2, 12, H);
          c.restore();
        }
      }
      c.restore();
    },
  };
}

// A manual brake can finish before the main FEVER film would begin.
// Light the five letters in place while the player's fingers are in motion.
export function lightRail(g, w, h, p) {
  const rail = document.getElementById('feverstrip').getBoundingClientRect();
  const machine = g.canvas.getBoundingClientRect();
  if (!machine.width || !rail.width) return;
  const dx = w / machine.width,
    dy = h / machine.height;
  const x = (rail.x - machine.x) * dx,
    y = (rail.y - machine.y) * dy;
  const span = (rail.width * dx) / 5,
    r = min(span * 0.47, rail.height * dy * 0.67);
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const t = part(p, 0.08 * i, 0.65 + 0.08 * i);
    if (t === 0 || t === 1) continue;
    const cx = x + (i + 0.5) * span,
      cy = y + rail.height * dy * 0.5;
    g.save();
    g.globalAlpha = 1 - t;
    orb(g, cx, cy, r * (0.42 + t * 0.91), null, colors[i], r * 0.086);
    bloom(g, cx, cy, r * 2, colors[i], 0.75);
    for (let j = 0; j < 7; j++) {
      const a = (TAU * j) / 7 + i * 0.4;
      const f = r * (0.53 + t * 1.19);
      glint(g, cx + f * cos(a), cy + f * sin(a), max(2, r * (0.4 - t * 0.28)), j % 2 ? snow : colors[i]);
    }
    g.restore();
  }
  for (const d of [1, -1]) {
    const m = p * (2 - p),
      x0 = w * 0.5 + d * w * 0.47 * m;
    g.globalAlpha = 1 - p;
    line(g, x0 - 42 * d, y + 2, x0, y + 2, '#fff5cd', 3);
    glint(g, x0, y + 2, r * 0.75, snow);
    gemStar(g, x0, y + 2, r * (0.54 - p * 0.32), snow, '#ffd641', '#b64d27', p * d * 4.38);
  }
  g.restore();
}
