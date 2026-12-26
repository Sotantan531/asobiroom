// The six windows share one optical layer. All coordinates are local to the
// bank. Painted on demand, with the same pausable clock as the brake cams.
const tau = Math.PI * 2;
const sin = Math.sin,
  cos = Math.cos;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
const points = Array.from({ length: 6 }, (_, i) => [160 + 320 * (i % 3), 174 + 260 * Math.floor(i / 3)]);
const seeds = Array.from({ length: 96 }, (_, i) => ({
  a: i * 2.39996,
  r: ((i * 53) % 97) / 97,
  z: ((i * 31) % 101) / 101,
}));
const spectrum = ['#ff5174', '#ffab25', '#fff663', '#62ffba', '#3ae6ff', '#9088ff', '#ff6dea'];
const gold = ['#763000', '#f6a238', '#fff391', '#fffdf1', '#df8c22', '#763015', '#ffd674', '#fffec4'];
const ice = ['#053769', '#3888fb', '#91faff', '#ffffff', '#459fff', '#1e3668', '#73c3ff', '#dfffff'];
function metal(g, x, y, colors) {
  const v = g.createLinearGradient(0, x, 0, y);
  colors.forEach((s, i) => v.addColorStop(i / (colors.length - 1), s));
  return v;
}
function circle(g, r) {
  g.beginPath();
  g.arc(0, 0, r, 0, tau);
}
function sprite(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.translate(w / 2, h / 2);
  fn(g);
  return c;
}
function dial(colors) {
  return sprite(520, 520, (g) => {
    const rim = metal(g, -250, 236, colors);
    circle(g, 225);
    g.lineWidth = 48;
    g.strokeStyle = '#160c21';
    g.stroke();
    for (const [radius, width] of [
      [248, 5],
      [239, 8],
      [213, 4],
      [204, 7],
    ]) {
      circle(g, radius);
      g.lineWidth = width;
      g.strokeStyle = rim;
      g.stroke();
    }
    for (let i = 0; i < 96; i++) {
      g.rotate(tau / 96);
      g.fillStyle = i % 4 === 0 ? '#ffffeb' : colors[i % 2 ? 2 : 4];
      g.fillRect(-1.7, -234, 3.4, i % 4 === 0 ? 15 : 7);
      if (i % 8 === 0) {
        g.beginPath();
        g.moveTo(-12, -244);
        g.lineTo(0, -255);
        g.lineTo(12, -244);
        g.lineTo(0, -232);
        g.closePath();
        g.fillStyle = colors[3];
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = colors[1];
        g.stroke();
        g.fillStyle = colors[4];
        g.fillRect(-3, -246, 6, 6);
      }
    }
  });
}
function wing(colors) {
  return sprite(400, 450, (g) => {
    g.translate(-196, 0);
    g.lineJoin = 'round';
    for (let i = 5; i >= 0; i--) {
      g.save();
      g.translate(0, i * 33);
      g.scale(1 - i * 0.084, 1 - i * 0.05);
      const shape = new Path2D('M8 -19 Q174 -84 390 -210 L336 -115 Q251 -48 77 42 L4 54Z');
      g.lineWidth = 10;
      g.strokeStyle = '#210d2a';
      g.stroke(shape);
      g.fillStyle = metal(g, -191, 31, colors);
      g.fill(shape);
      g.strokeStyle = colors[3];
      g.lineWidth = 3;
      g.stroke(shape);
      g.fillStyle = colors[5];
      g.fill(new Path2D('M18 11 L370 -185 L316 -113 L48 32Z'));
      g.fillStyle = metal(g, -113, 15, colors.slice(1, 5));
      g.fill(new Path2D('M47 10 L344 -157 L315 -119 L86 12Z'));
      g.restore();
    }
  });
}
let art;
function ornaments() {
  if (art) return art;
  art = {
    halo: sprite(160, 160, (g) => {
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 80);
      ['#fff', '#fff9acb0', '#ffb24b43', '#ff860000'].forEach((s, i) => f.addColorStop(i / 3, s));
      g.fillStyle = f;
      g.fillRect(-80, -80, 160, 160);
    }),
    star: sprite(140, 140, (g) => {
      g.fillStyle = '#fffedc';
      for (let n = 0; n < 4; n++) {
        g.rotate(tau / 4);
        g.beginPath();
        g.moveTo(-12, 0);
        g.quadraticCurveTo(-2, -5, 0, -68);
        g.quadraticCurveTo(2, -5, 12, 0);
        g.fill();
      }
    }),
    metal: [dial(ice), dial(gold)],
    wings: [wing(ice), wing(gold)],
  };
  return art;
}
function streak(g, x, y, size, angle = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(art.halo, -size, -size, size * 2, size * 2);
  g.drawImage(art.star, -size * 0.68, -size * 0.68, size * 1.36, size * 1.36);
  g.restore();
}
function arc(g, x, y, xx, yy, t, color, amplitude = 17) {
  g.beginPath();
  g.moveTo(x, y);
  const phase = Math.floor(t / 55) * 1.71;
  for (let k = 1; k < 14; k++) {
    const a = k / 14;
    g.lineTo(
      x + (xx - x) * a + amplitude * sin(phase + k * 24.53),
      y + (yy - y) * a + amplitude * cos(phase + k * 11.79),
    );
  }
  g.lineTo(xx, yy);
  g.lineJoin = 'round';
  g.lineWidth = 11;
  g.strokeStyle = color;
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#fff';
  g.stroke();
}
function burst(g, x, y, u, grade, light) {
  g.save();
  g.translate(x, y);
  const p = ease(u),
    size = [110, 210, 360][grade];
  g.globalAlpha *= 1 - u * u;
  const count = [11, 24, 66][grade];
  for (let k = 0; k < count; k += light ? 2 : 1) {
    const { a, r, z } = seeds[k];
    const d = (0.3 + 0.95 * r) * size * p + 39;
    const sx = cos(a) * d * 1.21,
      sy = sin(a) * d + u * u * 52;
    if (k % 6 === 1) {
      streak(g, sx, sy, 13 + z * 33, a + u);
      continue;
    }
    g.save();
    g.translate(sx, sy);
    g.rotate(a + u * u * (k % 3 ? 0 : 5));
    g.fillStyle = grade === 2 && k % 3 ? spectrum[k % 7] : k % 2 ? '#ffbf43' : '#fffedc';
    const len = (grade + 1) * (6 + z * 21) * (1 - u);
    g.beginPath();
    g.moveTo(-len, 0);
    g.lineTo(0, 3 + grade);
    g.lineTo(16, -1);
    g.lineTo(1, -4);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();
}
function rail(g, i, u, ink) {
  const [x, y] = points[i];
  g.save();
  g.translate(x, y - 37);
  g.globalAlpha *= sin(Math.PI * clamp(u)) ** 0.44;
  const route = [
    [-150, -118],
    [150, -118],
    [150, 118],
    [-150, 118],
    [-150, -118],
  ];
  for (let s = 0; s < 4; s++) {
    const [x0, y0] = route[s],
      [x1, y1] = route[s + 1];
    const p = clamp(u * 2.1 - (s % 2) * 0.32);
    const dx = (x1 - x0) * p,
      dy = (y1 - y0) * p;
    g.strokeStyle = ink;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + dx, y0 + dy);
    g.stroke();
    g.strokeStyle = '#ffffee';
    g.lineWidth = 3;
    g.stroke();
    if (s % 2 === 0) streak(g, x0 + dx, y0 + dy, 33);
  }
  g.restore();
}
// Lift the actual moving drum into the clock. There is no second list of
// outcomes and no intermediate fake award. The brake provides the reveal.
function focus(g, f, t, landed, small) {
  const { slot } = f;
  const [x, y] = points[slot.i];
  const u = landed ? t - f.land : 0,
    d = t - f.start;
  const out = clamp((u - 1110) / 335) ** 2;
  const m = ease(d / 365) * (1 - out);
  const power = f.value === 20;
  const color = landed ? 1 : 0;
  const shift = landed ? 1 - ease(u / 240) : 0;
  const scale = 0.48 + 0.52 * m + 0.18 * shift;
  const phase = landed ? f.land - f.start : d;
  const rot = phase * 0.003 + 3.6 * ease(phase / 730) + sin(u * 0.007) * 0.3;
  g.save();
  g.globalAlpha *= m;
  const sky = g.createRadialGradient(480, 260, 0, 480, 260, 500);
  sky.addColorStop(0, landed ? '#ffbd45' : '#55e9ff');
  sky.addColorStop(0.55, landed ? '#9c1834' : '#032988');
  sky.addColorStop(1, '#07091c');
  g.fillStyle = sky;
  g.fillRect(0, 0, 960, 520);
  g.save();
  g.translate(480, 260);
  for (let i = 0; i < 76; i += small ? 2 : 1) {
    const { a, r, z } = seeds[i];
    const ang = a + d * 0.00017;
    const pin = landed ? u / 560 : 1 - ((d / 660) % 1);
    const dist = 120 + ((pin + z) % 1) * 410;
    g.globalAlpha = m * (0.16 + r * 0.58);
    g.fillStyle = landed && power ? spectrum[i % 7] : i % 2 ? '#fffbd7' : landed ? '#fdaf43' : '#36d8ff';
    g.beginPath();
    g.moveTo(cos(ang) * dist, sin(ang) * dist);
    g.lineTo(cos(ang + 0.018) * dist * 1.6, sin(ang + 0.018) * dist * 1.6);
    g.lineTo(cos(ang - 0.019) * dist * 1.6, sin(ang - 0.019) * dist * 1.6);
    g.fill();
  }
  g.restore();
  g.translate(x + (480 - x) * m, y + (260 - y) * m);
  g.scale(scale, scale);
  if (!landed) {
    for (const sign of [-1, 1]) arc(g, sign * 530, 105 * cos(d * 0.012), sign * 198, 55 * sin(d * 0.01), d, '#5393ff');
  } else burst(g, 0, 0, clamp(u / 800), 2, small);
  const opening = landed ? ease(u / 310) : ease(d / 440) * 0.5;
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    g.rotate(0.68 * (1 - opening));
    g.scale(0.52 + 0.48 * opening, 0.65 + 0.35 * opening);
    g.drawImage(art.wings[color], 118, -223, 389, 435);
    g.restore();
  }
  g.save();
  g.rotate(landed ? rot + u * 0.00069 : rot);
  g.drawImage(art.metal[color], -260, -260);
  g.restore();
  // Spinning internal scale with four luminous index marks.
  circle(g, 199);
  g.fillStyle = landed ? '#5a1b25' : '#030f2b';
  g.fill();
  g.save();
  g.rotate(-rot * 0.45);
  for (let i = 0; i < 4; i++) {
    g.rotate(tau / 4);
    g.beginPath();
    g.arc(0, 0, 190, 0.12, 1.38);
    g.lineWidth = 6;
    g.strokeStyle = landed ? '#ffec6b' : '#1edbff';
    g.stroke();
    streak(g, 188, 16, 38);
  }
  g.restore();
  const colors = landed ? gold : ice;
  const rim = metal(g, -128, 121, colors);
  const frame = new Path2D('M-221 -133 L221 -133 L253 -90 L253 90 L221 133 L-221 133 L-253 90 L-253 -90Z');
  g.strokeStyle = '#060618';
  g.lineWidth = 29;
  g.stroke(frame);
  g.strokeStyle = rim;
  g.lineWidth = 20;
  g.stroke(frame);
  g.save();
  g.clip(frame);
  const glass = g.createLinearGradient(0, -134, 0, 134);
  const stops = landed
    ? ['#bd4428', '#fff689', '#fffef3', '#ffea7d', '#cf5c1a']
    : ['#021742', '#79d5ff', '#fff', '#9cbcf3', '#072554'];
  stops.forEach((v, i) => glass.addColorStop(i / 4, v));
  g.fillStyle = glass;
  g.fillRect(-258, -145, 516, 290);
  const kick = landed ? 1 + 0.16 * (1 - ease(u / 185)) : 1;
  g.scale(kick, kick);
  g.drawImage(slot.g.canvas, -239, -135, 478, 270);
  if (landed && u < 500) {
    const sheen = g.createLinearGradient(-120, 0, 120, 58);
    sheen.addColorStop(0, '#fff0');
    sheen.addColorStop(0.5, '#ffffffe0');
    sheen.addColorStop(1, '#fff0');
    g.translate(-560 + 2.2 * u, 0);
    g.fillStyle = sheen;
    g.fillRect(-224, -160, 448, 320);
  }
  g.restore();
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    g.strokeStyle = '#43180c';
    g.lineWidth = 5;
    const wedge = new Path2D('M242 0 L285 -35 L336 -35 L302 0 L336 35 L285 35Z');
    g.fillStyle = metal(g, -36, 36, colors);
    g.stroke(wedge);
    g.fill(wedge);
    g.fillStyle = landed ? '#f40e21' : '#0af';
    g.fill(new Path2D('M261 0 L303 -21 L290 0 L303 21Z'));
    g.restore();
  }
  function banner(label, yy, width, accent) {
    g.save();
    g.translate(0, yy);
    g.beginPath();
    g.moveTo(-width, -40);
    g.lineTo(width, -40);
    g.lineTo(width - 29, 40);
    g.lineTo(29 - width, 40);
    g.closePath();
    g.lineWidth = 11;
    g.strokeStyle = '#060314';
    g.stroke();
    g.strokeStyle = metal(g, -40, 40, colors);
    g.lineWidth = 6;
    g.stroke();
    const bg = g.createLinearGradient(0, -41, 0, 40);
    bg.addColorStop(0, accent ? '#ff5329' : '#3063af');
    bg.addColorStop(0.52, accent ? '#840b22' : '#06143e');
    bg.addColorStop(1, accent ? '#cd1244' : '#243280');
    g.fillStyle = bg;
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 1000 54px "Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif';
    g.strokeStyle = '#16122b';
    g.lineWidth = 7;
    g.strokeText(label, 0, -1, width * 2 - 72);
    g.fillStyle = accent ? metal(g, -30, 36, ['#fff', '#fffbbd', '#ffc244', '#fff6af']) : '#fff';
    g.fillText(label, 0, -1, width * 2 - 72);
    g.restore();
  }
  banner(slot.label, -171, 156, false);
  banner(landed ? (power ? '限 界 突 破' : '大 成 長') : '逆 回 転', 170, 209, landed);
  if (landed) {
    if (power) {
      g.save();
      g.rotate(0.14 * sin(u / 250));
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.lineWidth = 7;
        g.strokeStyle = spectrum[i];
        g.arc(0, 0, 248, (i * tau) / 7, ((i + 1) * tau) / 7);
        g.stroke();
      }
      g.restore();
    }
    streak(g, -232, -128, 64 + 29 * sin(u * 0.013));
    streak(g, 238, 125, 92 - 23 * sin(u * 0.012));
    if (u < 540) burst(g, 0, 0, clamp(u / 540), 1, small);
  }
  g.restore();
}

// The middle tier stays in its window. Two bands approach the axle from
// opposite ends. Their speed follows the brake instead of a screen flash.
function lock(g, slot, t, since) {
  const [x, y] = points[slot.i];
  const u = clamp((t - since) / 810);
  g.save();
  g.translate(x, y - 33);
  g.globalAlpha = sin(Math.PI * u) ** 0.42;
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, sign);
    const s = 144 + 165 * (1 - ease(u));
    g.drawImage(art.halo, s - 60, -134, 120, 268);
    g.lineWidth = 12;
    g.strokeStyle = '#ff9400';
    g.beginPath();
    g.moveTo(s + 23, -116);
    g.lineTo(s, -75);
    g.lineTo(s, 75);
    g.lineTo(s + 23, 116);
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = '#fff9c9';
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = s + 16 + i * 36 + 40 * cos(11 * u + i * 0.8);
      const d = 45 * (1 - i * 0.12);
      g.fillStyle = metal(g, -d, d, gold);
      g.beginPath();
      g.moveTo(a, 0);
      g.lineTo(a + 30, -d);
      g.lineTo(a + 48, -d);
      g.lineTo(a + 19, 0);
      g.lineTo(a + 48, d);
      g.lineTo(a + 30, d);
      g.closePath();
      g.fill();
    }
    const k = 190 * u - 95;
    streak(g, s, k, 70);
    g.restore();
  }
  for (let i = 0; i < 18; i++) {
    const a = seeds[i].a + u * 3;
    const r = 120 + ((i % 3) + 1) * 104 * (1 - u);
    streak(g, cos(a) * r * 1.53, sin(a) * r, 12 + 10 * seeds[i].r, a);
  }
  g.restore();
}
export function constellation(root, clock, settings, speed) {
  const canvas = document.createElement('canvas');
  canvas.id = 'reel-fx';
  canvas.setAttribute('aria-hidden', 'true');
  root.after(canvas);
  const g = canvas.getContext('2d');
  const now = clock.performance.now;
  let frame,
    rate = 1,
    begin,
    hero,
    held,
    sweep;
  const strikes = Array(6).fill(null);
  const at = () => now() * rate;
  const wrap = () => {
    frame = 0;
    canvas.hidden = true;
    delete canvas.dataset.scene;
  };
  function reset() {
    clock.cancelAnimationFrame(frame);
    wrap();
    begin = hero = held = sweep = null;
    strikes.fill(null);
  }
  const disabled = () => settings.calm || settings.dim || settings.still || speed() > 2;
  function wake() {
    if (frame || disabled()) return;
    ornaments();
    const width = settings.quality === 1 ? 576 : 960;
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = (width * 520) / 960;
    }
    g.setTransform(width / 960, 0, 0, width / 960, 0, 0);
    canvas.hidden = false;
    frame = clock.requestAnimationFrame(tick);
  }
  function tick() {
    if (disabled()) return reset();
    const t = at(),
      small = settings.quality === 1;
    g.clearRect(0, 0, 960, 520);
    let active = false;
    if (begin !== null && t - begin < 810) {
      for (let i = 0; i < 6; i++) {
        const u = (t - begin - i * 58) / 520;
        if (u > 0 && u < 1) rail(g, i, u, '#449aff');
      }
      active = true;
    }
    if (held) {
      active = true;
      const a = t - held.time,
        lit = held.n,
        hot = lit === 6,
        ink = hot ? '#ff9700' : '#8164ff';
      for (let i = 0; i < lit; i++) {
        const [x, y] = points[i];
        const d = (a / 700 + (6 - i) * 0.15) % 1;
        rail(g, i, d, ink);
        if (!small) {
          const k = ((i % 3) - 1) * 129;
          streak(g, x + k, y + 74, 18 + 21 * d, d * 4);
        }
      }
      if (hot) {
        for (const sign of [-1, 1]) {
          arc(g, 480, 518, 480 + sign * 460, 482, a, ink, 12);
        }
        for (let i = 0; i < 28; i++) {
          const p = seeds[i],
            u = (a / 690 + p.r) % 1;
          streak(g, 960 * p.z, 527 - u * 530, 5 + 14 * sin(Math.PI * u), u);
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const hit = strikes[i];
      if (!hit) continue;
      const { start, grade, prev } = hit,
        u = (t - start) / (360 + grade * 120);
      if (u >= 1) continue;
      active = true;
      const [x, y] = points[i];
      rail(g, i, u, grade ? '#ffae23' : '#6bdeff');
      if (prev != null && u < 0.58 && grade) {
        const [a, b] = points[prev];
        g.save();
        g.globalAlpha = 0.9 * (1 - u / 0.58);
        arc(g, a, b, x, y, t, grade === 2 ? '#ff8829' : '#327af4');
        g.restore();
      }
      burst(g, x, y, u, grade, small);
      g.save();
      g.globalAlpha = 1 - u;
      g.translate(x, y);
      g.scale(1, 0.68);
      circle(g, 46 + ease(u) * 135);
      g.strokeStyle = grade ? '#ffd851' : '#c8f7ff';
      g.lineWidth = (1 - u) * 12;
      g.stroke();
      g.restore();
      streak(g, x - 127 + ease(u) * 253, y - 58, 48 * (1 - u) + grade * 16, u * 2);
    }
    if (hero) {
      if (hero.land !== null && (hero.value < 15 || t - hero.land > 1450)) {
        hero = null;
        delete canvas.dataset.scene;
      } else {
        active = true;
        const scene = hero.value < 15 ? 'lock' : hero.land === null ? 'reverse' : 'breakthrough';
        if (canvas.dataset.scene !== scene) canvas.dataset.scene = scene;
        if (hero.value >= 15) focus(g, hero, t, hero.land !== null, small);
        else lock(g, hero.slot, t, hero.start);
      }
    }
    if (sweep !== null && t - sweep < 1070) {
      active = true;
      const a = t - sweep;
      for (let i = 0; i < 6; i++) {
        const k = i < 3 ? i : 8 - i,
          u = (a - k * 70) / 705;
        if (u < 0 || u > 1) continue;
        const [x, y] = points[i],
          p = ease(u);
        rail(g, i, u, '#ffd96f');
        const xx = x + p * (480 - x);
        const yy = y - p * (y + 100);
        g.save();
        g.globalAlpha = sin(Math.PI * u) ** 0.5;
        g.translate(xx, yy);
        g.rotate(Math.atan2(-y - 100, 480 - x));
        g.drawImage(art.halo, -135, -14, 164, 28);
        g.restore();
        streak(g, xx, yy, 36, u);
      }
    }
    if (active) frame = clock.requestAnimationFrame(tick);
    else wrap();
  }
  function start() {
    reset();
    rate = speed() / (settings.fast ? 0.42 : 1);
    begin = at();
    wake();
  }
  function charge(n) {
    held = n ? { n, time: held?.time ?? at() } : null;
    if (held) wake();
  }
  function lift(slot, value) {
    if (disabled()) return;
    hero = { slot, value, start: at(), land: null };
    wake();
  }
  function hit(slot, value) {
    const start = at();
    const grade = value >= 15 ? 2 : value >= 10 ? 1 : 0;
    const prev = strikes.findIndex((h) => h && h.pitch === slot.pitch - 1 && h.grade > 0);
    strikes[slot.i] = { start, grade, pitch: slot.pitch, prev: prev < 0 ? null : prev };
    if (hero?.slot === slot) hero.land = start;
    wake();
  }
  function collect() {
    sweep = at();
    wake();
  }
  reset();
  return { start, reset, charge, lift, hit, collect };
}
