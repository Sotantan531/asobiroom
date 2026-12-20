// Two enamel medallions over the same star chart. Each painted setting and
// profession is rasterised only once per decision. The orbits, clock hands
// and the branching comet are animated in the cabinet's active time.
import { fit, TAU, dice, box, orb, linear, vertical, line, bloom, gemStar, glint, stamp } from './paint.js';
import { profession } from './stars.js';
import { postcard } from './postcard.js';
import { easeInOut, clamp01 } from './rules.js';
const cream = '#ffefbe',
  ice = '#a9fbff',
  dark = '#100c33';
function cameo(job) {
  const v = document.createElement('canvas');
  v.width = v.height = 520;
  const c = v.getContext('2d');
  c.save();
  c.translate(260, 260);
  c.beginPath();
  c.arc(0, 0, 255, 0, TAU);
  c.clip();
  if (job) {
    c.save();
    c.scale(1.11, 1.11);
    c.translate(-418, -252);
    postcard(c, job.id);
    c.restore();
    bloom(c, 0, 30, 312, '#fffdb0', 0.43);
    profession(c, job, 0, 12, 444);
  } else {
    box(c, -268, -268, 536, 536, 0, vertical(c, -260, 520, '#342775', '#53469d', '#163069'));
    for (let i = 0; i < 18; i++) {
      c.rotate(TAU / 18);
      c.beginPath();
      c.moveTo(-5, 0);
      c.lineTo(-17, 270);
      c.lineTo(11, 270);
      c.closePath();
      c.fillStyle = '#f6e7ff12';
      c.fill();
    }
    bloom(c, 0, 0, 245, '#56f6ff', 0.43);
    gemStar(c, 0, 0, 208, '#d5fbff', '#7cafed', '#4739c1', -0.108);
    c.fillStyle = dark;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = '1000 213px sans-serif';
    c.fillText('?', 1, 25);
    glint(c, -161, -116, 28, ice);
    glint(c, 145, 89, 18, cream);
  }
  const shade = c.createRadialGradient(0, 0, 177, 0, 0, 257);
  shade.addColorStop(0, '#11103900');
  shade.addColorStop(1, '#130a4659');
  orb(c, 0, 0, 256, shade);
  c.restore();
  return v;
}
function ring(c, v, side, x, y, r, t, scale, hot) {
  const pale = side > 0 ? ice : cream,
    low = side > 0 ? '#567cea' : '#e7774a',
    full = side > 0 ? '#62eafa' : '#ffd464';
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  bloom(c, 0, 0, r * 1.65, full, 0.39 + hot * 0.5);
  const trim = vertical(c, -r * 1.12, r * 2.24, pale, full, low, pale, full, low, pale);
  orb(c, 0, 0, r * 1.104, dark, trim, r * 0.025);
  c.save();
  c.rotate(t * 0.11 * side);
  for (let i = 0; i < 60; i++) {
    line(
      c,
      0,
      r * 1.055,
      0,
      r * (i % 5 === 0 ? 1.105 : 1.079),
      i % 5 === 0 ? pale : full,
      r * (i % 5 === 0 ? 0.022 : 0.008),
    );
    if (i % 15 === 0) gemStar(c, 0, r * 1.122, r * 0.082, pale, full, low, 0.12);
    c.rotate(TAU / 60);
  }
  c.restore();
  orb(c, 0, 0, r * 1.013, trim);
  c.drawImage(v, -r, -r, 2 * r, 2 * r);
  if (hot > 0) {
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.clip();
    const at = r * (2.4 * hot - 1.2);
    const flash = linear(c, at + r * 0.55, 0, at - r * 0.5, r * 0.53, '#ffffff00', '#ffffec9a', '#ffffff00');
    box(c, -r, -r, r * 2, 2 * r, 0, flash);
    c.restore();
  }
  const u = side * t * 0.48 + 0.82;
  glint(c, Math.cos(u) * 1.02 * r, Math.sin(u) * 1.02 * r, r * 0.112, pale);
  c.restore();
}
function sky(c, w, h, r) {
  box(c, 0, 0, w, h, 0, vertical(c, 0, h, '#111540', '#37225d', '#28417b'));
  const rng = dice(301);
  for (let i = 0; i < 105; i++) {
    const x = rng() * w,
      y = rng() * h,
      d = rng() * r * 0.017;
    if (i % 12 === 0) glint(c, x, y, d * 4.5, '#fff5cda1');
    else orb(c, x, y, d, '#fbe9ffa6');
  }
  const vanishing = h * 0.738;
  for (let j = -3; j <= 3; j++) {
    c.beginPath();
    c.moveTo(0, vanishing + h * j * 0.04);
    c.bezierCurveTo(w * 0.36, 0.88 * h, 0.6 * w, h * 0.02, w, h * 0.27 + j * 0.11 * h);
    c.strokeStyle = j % 2 === 0 ? '#8ae6fa26' : '#fbc5f01a';
    c.lineWidth = 0.7;
    c.stroke();
  }
  c.save();
  c.translate(w * 0.5, h * 0.5);
  for (let j = 0; j < 6; j++) orb(c, 0, 0, h * (0.54 + 0.18 * j), null, j % 2 ? '#8aabf719' : '#f8bbfb14', 1.2);
  c.restore();
}
function trip(c, sign, w, h, r, k, pale, t) {
  const pt = (u) => {
    const v = easeInOut(u);
    return [
      w * 0.5 + sign * w * 0.245 * (0.04 + 0.96 * v),
      h * (0.57 - 0.085 * v) - Math.sin(u * Math.PI) * r * (sign < 0 ? 0.93 : -0.93),
    ];
  };
  c.save();
  for (let n = 1; n <= 42; n++) {
    const q = n / 42;
    c.globalAlpha = q < k ? 0.88 : 0.32;
    line(c, ...pt(q - 1 / 42), ...pt(q), pale, r * (q < k ? 0.022 : 0.009));
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    const q = (i + 1) / 12;
    orb(c, ...pt(q), r * (q < k ? 0.036 : 0.022), q < k ? pale : '#6f6cb0');
  }
  if (k > 0 && k < 1) {
    const [x, y] = pt(k);
    bloom(c, x, y, r * 0.69, pale, 0.81);
    gemStar(c, x, y, r * 0.245, cream, pale, sign > 0 ? '#65cefa' : '#ffb64d', t * 5);
  }
  c.restore();
}

export function mirrors(canvas) {
  let left, unknown, right;
  function clear() {
    left = unknown = right = null;
  }
  function begin(job) {
    clear();
    left = cameo(job);
    unknown = cameo(null);
  }
  function cast(job) {
    right = cameo(job);
  }
  function draw(mode, progress, time) {
    const frame = fit(canvas, 2, 1.55e6);
    if (!frame || !left) return;
    const { w, h, c } = frame;
    const r = Math.min(w * 0.191, h * 0.391);
    const t = time / 1000;
    sky(c, w, h, r);
    const moving = mode === 'flight';
    const approach = moving ? clamp01(progress / 0.68) : 0;
    const revealing = mode === 'reveal' || (moving && progress >= 0.68);
    const pop = moving ? clamp01((progress - 0.68) / 0.32) : 1;
    for (const side of [-1, 1]) {
      const l = side === -1,
        mid = w * (0.5 + side * 0.245);
      const size =
        moving && !l
          ? progress < 0.68
            ? 1 - 0.58 * approach
            : 0.42 + 0.58 * easeInOut(Math.min(1, pop * 2.5)) + 0.12 * Math.sin(pop * 6) * (1 - pop)
          : 1;
      ring(c, l ? left : revealing ? right : unknown, side, mid, h * 0.5, r, t, size, l ? 0 : 1 - pop);
    }
    if (moving) for (const sign of [-1, 1]) trip(c, sign, w, h, r, approach, sign < 0 ? cream : ice, t);
    const mid = w * 0.5,
      y = h * 0.5;
    const badge = r * 0.288;
    bloom(c, mid, y, r * 0.773, ice, 0.35);
    orb(c, mid, y, badge, '#0e1b4a', cream, 1.4);
    if (moving) {
      for (let i = 0; i < 12; i++) {
        const u = (TAU * i) / 12;
        orb(
          c,
          mid + Math.sin(u) * badge * 0.82,
          y - Math.cos(u) * badge * 0.82,
          badge * 0.05,
          i / 12 < approach ? cream : '#6581ce',
        );
      }
      const u = -TAU * (2.4 * approach + 0.24);
      line(c, mid, y, mid + Math.sin(u) * badge * 0.7, y + Math.cos(u) * badge * 0.7, ice, 2);
    } else stamp(c, mid, y, badge * 1.47, mode === 'reveal' ? 'arrow' : 'sign', cream, 2.2);
    if (moving && pop > 0 && pop < 1) {
      c.save();
      const rng = dice(246);
      for (let j = 0; j < 38; j++) {
        const angle = rng() * TAU,
          s = r * (0.48 + pop * (0.58 + rng() * 0.82));
        const hue = [cream, ice, '#f5a6ff'][j % 3];
        c.globalAlpha = 1 - pop ** 1.38;
        glint(c, w * 0.745 + s * Math.cos(angle), h * 0.5 + s * Math.sin(angle), r * (0.024 + rng() * 0.102), hue);
      }
      c.restore();
    }
  }
  return { begin, cast, draw, clear };
}
