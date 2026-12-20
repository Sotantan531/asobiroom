import { maxHP } from './adventure.js';
import { box, orb, path, line, bloom, linear, vertical, glint, dice, TAU } from '../life-jackpot/paint.js';
import { ink, gold, white, blue, jade, red, violet, knight, shadow, foe, gem } from './sprites.js';
import { backdrop, rune, word } from './vault.js';
export { sky, place, logo, vista, card } from './vault.js';
const sat = (t) => Math.max(0, Math.min(1, t));
const slide = (t) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const between = (p, start, end) => slide((p - start) / (end - start));
function shower(c, x, y, r, p, hue, crit) {
  if (p < 0 || p > 1) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha *= 1 - p ** 2;
  const rand = dice(124),
    k = 0.25 + 0.86 * (1 - (1 - p) ** 3);
  orb(c, 0, 0, r * k * 0.78, null, hue, Math.max(0.1, 9 - 9 * p));
  bloom(c, 0, 0, r * (1 - p * 0.13), hue, 0.77);
  for (let i = 0; i < (crit ? 36 : 19); i++) {
    const a = rand() * TAU,
      dist = (0.23 + rand()) * r * k,
      sz = (1 - p) * (rand() * 12 + 5);
    c.save();
    c.rotate(a);
    c.translate(dist, 0);
    if (i % 6 === 0) glint(c, 0, 0, sz, hue);
    else path(c, `M-${sz * 2} 0L0 4L${sz * 2} 0L0 -5Z`, i % 3 ? white : hue);
    c.restore();
  }
  c.restore();
}
function slash(c, x, y, p, hue, crit) {
  if (p < 0 || p >= 1) return;
  const k = 1 - (1 - p) ** 3;
  c.save();
  c.translate(x, y);
  for (let j = 0; j < (crit ? 2 : 1); j++) {
    c.save();
    c.rotate(j ? 2.15 : 0.64);
    c.globalAlpha *= sat(1.85 - 1.9 * p);
    c.scale(0.14 + k, 0.45 + 0.55 * Math.sin(Math.PI * p));
    const q = 'M-167 -11Q-52 48 174 -15Q31 8 -167 -11Z';
    path(c, q, hue, hue, 11);
    path(c, q, white, white, 1.8);
    glint(c, 147 * k - 51, 2, 42 * (1 - p));
    c.restore();
  }
  c.restore();
}
function roll(c, x, y, m, p) {
  c.save();
  c.translate(x, y);
  box(c, -66, -30, 132, 60, 9, '#190d2d', gold, 3);
  c.save();
  c.beginPath();
  c.rect(-59, -25, 118, 50);
  c.clip();
  if (!m) word(c, '＋？', 0, 0, 34, 108, gold);
  else {
    const t = sat(p / 0.385),
      v = (60 + m.n - 1) * (t + 0.62 * t * (1 - t));
    for (let i = Math.floor(v) - 1; i <= Math.ceil(v) + 1; i++) {
      word(
        c,
        '+' + (((i + 20) % 20) + 1),
        0,
        (i - v) * 56,
        42,
        106,
        m.crit && p > 0.385 ? gold : white,
        ink,
        3,
        'Georgia',
      );
    }
  }
  c.restore();
  c.restore();
}
function hp(c, x, y, w, current, max, from, col) {
  box(c, x - w / 2, y, w, 15, 7, ink, '#aea3cc', 1);
  if (from > 0) box(c, x - w / 2 + 3, y + 3, ((w - 6) * from) / max, 9, 4, white);
  if (current > 0) box(c, x - w / 2 + 3, y + 3, ((w - 6) * current) / max, 9, 4, col);
}
function clash(c, s, w, h, p, reduce) {
  const d = s.duel,
    e = d.e,
    m = d.move;
  const isLive = s.phase === 'live',
    win = s.phase === 'verdict' && d.hp === 0;
  const strike = m && m.act === 'strike',
    block = m && m.act === 'guard',
    magic = m && m.act === 'magic',
    pot = m && m.act === 'potion';
  const t = isLive ? (reduce ? 0 : p) : 0;
  const attack = between(t, 0.21, 0.385),
    retreat = between(t, 0.48, 0.7);
  const jump = attack - retreat,
    wind = between(t, 0.04, 0.19) - attack;
  const cut = between(t, 0.27, 0.385) - retreat;
  const death = win ? 1 : m?.enemy === 0 ? between(t, 0.49, 0.94) : 0;
  const counter = m?.enemy > 0 ? between(t, 0.54, 0.744) - between(t, 0.775, 0.979) : 0;
  const parry = block ? between(t, 0.43, 0.675) - between(t, 0.83, 1) : 0;
  const hurt = m?.received && t > 0.744 ? Math.sin((t - 0.744) * 94) * 14 * sat(1 - (t - 0.744) * 4.6) : 0;
  const enemyRecoil = m?.damage && t > 0.385 ? Math.sin((t - 0.385) * 92) * 17 * sat(1 - (t - 0.385) * 6) : 0;
  const targetX = w * 0.737,
    targetY = h * 0.807;
  const scale = Math.min(1.3, h / 439);
  const ratio = e.shape === 'dragon' ? 1.02 : e.boss ? 1.28 : e.elite ? 1.17 : 1;
  const actorScale = Math.min(ratio * scale, e.shape === 'dragon' ? Math.min(h / 507, 0.924) : h / 385);
  const x = w * 0.234 + (strike || block ? jump * w * 0.218 : 0) - wind * 21 + hurt - (m?.dodge ? counter * 93 : 0);
  const y = targetY - Math.sin(jump * Math.PI) * 18;
  const enemyX = targetX + enemyRecoil - (e.mag || e.shape === 'dragon' ? 0 : counter * w * 0.24);
  const enemyY = targetY - Math.sin(counter * Math.PI) * 14;
  const foeY = targetY - 107 * actorScale,
    heroY = y - 97 * scale;
  const zoom = 1 + 0.072 * jump + (m?.crit ? 0.041 : 0) * jump;
  c.save();
  c.translate(w * 0.5, h * 0.54);
  c.scale(zoom, zoom);
  c.translate(-w * 0.5, -h * 0.54);
  if (death < 1) {
    shadow(c, enemyX, enemyY, 142 * actorScale);
    c.save();
    c.translate(enemyX, enemyY);
    c.scale(actorScale, actorScale);
    c.globalAlpha = 1 - death;
    c.rotate(0.12 * death);
    c.scale(1 + 0.16 * death, 1 - 0.53 * death);
    if (e.boss) bloom(c, 0, -154, 235, red, 0.42);
    else if (e.elite) bloom(c, 0, -108, 176, violet, 0.58);
    foe(c, e, Math.sin(t * 9));
    c.restore();
  }
  const fallen = s.phase === 'verdict' && !s.hp;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  shadow(c, 0, 0, 122);
  if (fallen) {
    c.translate(-28, 0);
    c.rotate(-0.97);
    c.globalAlpha = 0.65;
  }
  knight(c, { stride: jump, wind, arc: strike || block ? cut : 0, block: parry, cast: magic ? jump : 0 });
  c.restore();
  if (m && !reduce) {
    if (magic && t < 0.55) {
      const fire = between(t, 0.165, 0.385);
      const px = x + (targetX - x) * fire + 67 * (1 - fire),
        py = heroY - 64 - 104 * Math.sin(Math.PI * fire) + (foeY - heroY + 64) * fire;
      c.save();
      c.globalAlpha = sat((0.56 - t) * 6);
      rune(c, x, heroY, 126 * between(t, 0, 0.18), t * 4, violet);
      bloom(c, px, py, 82, violet, 0.9);
      rune(c, px, py, 38 + 12 * fire, -t * 4, white);
      gem(c, px, py, 27, violet);
      c.restore();
    }
    if (pot) {
      const up = between(t, 0.03, 0.53);
      c.save();
      c.globalAlpha = Math.sin(Math.PI * up);
      bloom(c, x, heroY, 172, jade, 0.87);
      rune(c, x, heroY, 115, -t * 3, jade);
      for (let j = 0; j < 8; j++) {
        const u = x + Math.sin(j * 16) * 91,
          v = y - 26 - ((up * 248 + j * 35) % 241);
        line(c, u - 9, v, u + 9, v, white, 5);
        line(c, u, v - 11, u, v + 11, white, 5);
      }
      c.restore();
    }
    if (strike || block) slash(c, targetX - 65, foeY, (t - 0.301) / 0.232, m.crit ? gold : blue, m.crit);
    const color = pot ? jade : m.crit ? gold : magic ? violet : blue;
    shower(c, pot ? x : targetX, pot ? heroY : foeY, m.crit ? 216 : 147, (t - 0.385) / 0.267, color, m.crit);
    if (m.enemy > 0 && t > 0.5) {
      if (e.mag || e.shape === 'dragon') {
        const span = between(t, 0.564, 0.744);
        const ux = targetX - (targetX - x) * span;
        const uy = foeY + (heroY - foeY) * span;
        if (t < 0.76) {
          bloom(c, ux, uy, 132, red, 0.9);
          rune(c, ux, uy, 46, -8 * t, red);
          orb(c, ux, uy, 19, gold);
        }
      }
      if (!m.dodge) shower(c, x + 38, heroY, 111, (t - 0.744) / 0.206, block ? blue : red, false);
      if (!m.dodge && !block) slash(c, x, heroY, (t - 0.694) / 0.225, red, false);
    }
  }
  if (death) {
    if (!reduce) shower(c, targetX, foeY, 248, (death - 0.07) / 0.96, gold, true);
    if (death > 0.54) {
      c.save();
      c.globalAlpha = sat((death - 0.54) * 3);
      bloom(c, targetX, foeY, 146, gold, 0.56);
      gem(c, targetX, foeY, 54, gold, '#e5632b');
      glint(c, targetX - 9, foeY - 29, 28);
      c.restore();
    }
  }
  c.restore();

  const punch = m && p >= 0.385,
    reply = m && p >= 0.744;
  const curr = punch ? m.enemy : d.hp;
  hp(c, targetX, 24, w * 0.36, curr, e.max, d.hp, e.boss ? red : violet);
  const max = maxHP(s);
  const hero = reply ? m.hp : punch ? s.hp + m.heal : s.hp;
  hp(c, w * 0.22, 24, w * 0.36, hero, max, s.hp, hero <= max * 0.3 ? red : jade);
  if (isLive) roll(c, w * 0.48, 58, m, t);
  if (punch) {
    const phase = sat((t - 0.385) * 3.6);
    const size = 48 + (m.crit ? 18 : 0) + Math.sin(Math.PI * phase) * 19;
    const amount = pot ? '＋' + m.heal : '−' + m.damage;
    const xx = pot ? w * 0.22 : targetX,
      yy = h * 0.38 - 48 * phase;
    word(c, amount, xx, yy, size, 208, pot ? jade : m.crit ? gold : white, ink, 9, 'Georgia');
    if (m.crit) word(c, 'CRITICAL', xx, yy + size * 0.71, 28, 183, gold, ink, 5, 'Georgia');
  }
  if (reply && m.enemy) {
    const msg = m.dodge ? '回避！' : (block ? '防御 ' : '') + '−' + m.received;
    word(
      c,
      msg,
      w * 0.22,
      h * 0.48 - 58 * sat((t - 0.744) * 5),
      48,
      238,
      block || m.dodge ? blue : '#ffab7f',
      ink,
      9,
    );
  }
  if (win || fallen)
    word(c, win ? 'VICTORY' : 'DEFEAT', w / 2, h * 0.39, 76, w * 0.67, win ? gold : '#ffa9ad', ink, 12, 'Georgia');
}
function vial(c, hue) {
  path(
    c,
    'M-18 -91H18V-44C105 0 50 104 -28 69Q-99 22 -18 -44Z',
    vertical(c, -89, 164, '#ffffcf', '#6688cf', '#c8ffff'),
    ink,
    5,
  );
  path(
    c,
    'M-46 1Q-36 -9 -14 -4Q14 2 44 -9Q61 42 21 57Q-37 77 -45 23Z',
    vertical(c, -15, 82, hue, '#c72767'),
    ink,
    3,
  );
  box(c, -21, -108, 42, 33, 4, '#b46e41', ink, 4);
  box(c, -28, -82, 56, 15, 3, gold, ink, 4);
  glint(c, -23, 0, 18);
}
function chest(c, p) {
  box(c, -92, -16, 184, 91, 11, vertical(c, -22, 97, '#cc6431', '#662732'), ink, 6);
  for (const x of [-77, 63]) box(c, x, -16, 15, 91, 3, gold, ink, 3);
  box(c, -94, 55, 188, 16, 4, gold, ink, 3);
  box(c, -18, -14, 36, 35, 5, gold, ink, 4);
  orb(c, 0, 0, 7, ink);
  c.save();
  c.translate(0, -73 * p);
  c.scale(1, 1 - p * 0.57);
  box(c, -97, -81, 194, 69, 19, vertical(c, -81, 65, '#f48f44', '#852539'), ink, 5);
  box(c, -101, -34, 202, 24, 6, gold, ink, 5);
  c.restore();
  bloom(c, 0, -35, 126, gold, 0.9 * p);
  if (p > 0.4) gem(c, 0, -54, 38 * (p - 0.4) * 1.66, blue);
}
function flame(c) {
  for (let i of [-1, 1]) {
    line(c, -75, 48 * i, 65, -30 * i, ink, 31);
    line(c, -75, 48 * i, 65, -30 * i, '#7e3d38', 24);
  }
  path(
    c,
    'M-52 0Q-83 -37 -42 -95Q-49 -72 -30 -70Q-5 -120 -16 -155Q32 -121 27 -69Q42 -82 48 -94Q74 -48 45 0Q-8 26 -52 0Z',
    '#e24135',
    ink,
    4,
  );
  path(c, 'M-37 0Q-45 -34 -18 -56Q-20 -42 -11 -41Q9 -80 7 -96Q53 -10 17 4Z', gold);
  bloom(c, 0, -42, 148, '#ff8c36', 0.88);
}
function explore(c, s, w, h, p) {
  const kind = s.duel.event,
    failed = kind === 'trap' && !s.duel.escaped;
  const t = between(p, 0, 0.6),
    k = Math.min(h / 410, 1.27);
  c.save();
  c.translate(w * 0.5, h * 0.58);
  c.scale(k, k);
  shadow(c, 0, 93, 187);
  const color = failed ? red : kind === 'rest' ? jade : kind === 'treasure' ? gold : violet;
  rune(c, 0, -33, 145 + t * 18, t * 1.1, color + '91');
  bloom(c, 0, -17, 184, color, 0.31);
  if (kind === 'treasure') chest(c, t);
  else if (kind === 'merchant' || kind === 'shrine') vial(c, kind === 'shrine' ? violet : red);
  else if (kind === 'rest') flame(c);
  else {
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 34,
        y = 58 + (1 - t) * 126;
      path(c, `M${x - 18} ${y}l19 -149 17 149Z`, linear(c, x - 15, 0, x + 16, 0, '#56619a', white, ink), ink, 3);
    }
    if (!failed) glint(c, 0, -15, 74, jade);
  }
  shower(c, 0, -24, 142, (p - 0.34) / 0.61, color, true);
  c.restore();
  if (t > 0.95)
    word(
      c,
      failed
        ? 'TRAP'
        : { merchant: 'SUPPLIES', rest: 'REST', treasure: 'TREASURE', trap: 'DODGE', shrine: 'BLESSING' }[kind],
      w * 0.5,
      h * 0.841,
      52,
      450,
      color,
      ink,
      8,
      'Georgia',
    );
}
export function field({ c, w: width, h: height }, s, p, reduced) {
  // Letterbox into the room when the phone screen is unusually tall.
  const w = 900,
    h = (height * w) / width;
  c.save();
  c.scale(width / w, width / w);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  backdrop({ c, w, h }, s);
  box(c, 0, 0, w, h, 0, vertical(c, 0, h, ink + '77', ink + '35', ink + '69'));
  const y = Math.min(835, h);
  if (y < h) c.translate(0, (h - y) * 0.5);
  if (s.duel.event) explore(c, s, w, y, reduced ? 1 : p);
  else clash(c, s, w, y, p, reduced);
  c.restore();
}
