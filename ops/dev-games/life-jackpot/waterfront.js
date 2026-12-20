import { TAU, glint, bloom, orb, box, gemStar, fit, line, dice } from './paint.js';
import { water, metropolis, bulb } from './seaside.js';
import { locate, pier, width, height } from './districts.js';
import { ink, poly, oval } from './foundry.js';
import { profession } from './stars.js';

function layer(w, h, x, y, ratio, paint) {
  const a = document.createElement('canvas');
  a.width = Math.ceil(w * ratio);
  a.height = Math.ceil(h * ratio);
  const c = a.getContext('2d');
  c.scale(a.width / w, a.height / h);
  c.translate(-x, -y);
  paint(c);
  return {
    draw(out) {
      out.drawImage(a, x, y, w, h);
    },
    release() {
      a.width = a.height = 1;
    },
  };
}
const clip = (k, a = 0, b = 1) => Math.min(b, Math.max(a, k));
const sceneHeight = 1094,
  sceneWidth = 1172;
const middleX = width / 2,
  middleY = height / 2 + 20;
const inks = ['#ffbb78', '#fff39a', '#8af4f7', '#95beff', '#ff93b2', '#ffb0d9'];
function ferry(c, t, active) {
  // The two docks only touch the tips of the water route.
  const f = 0.5 - 0.5 * Math.cos(t * 0.00037),
    right = Math.sin(t * 0.00037) > 0 ? 1 : -1;
  const x = 325 + 118 * f,
    y = 984 + 23 * Math.sin(f * Math.PI);
  c.save();
  c.translate(x, y);
  c.scale(right, 1);
  for (let j = 1; j <= 3; j++)
    for (const s of [-1, 1]) {
      line(c, -11 - j * 10, s * j * 4, -33 - j * 10, s * j * 4 + 1, '#cdf6ffbb', 1.86);
    }
  poly(
    c,
    [
      [-22, -12],
      [-14, 0],
      [15, 0],
      [25, -12],
    ],
    '#ef5a62',
    ink,
  );
  box(c, -18, -24, 35, 11, 4, '#b8dcff', ink, 1.54);
  for (let i = 0; i < 4; i++) box(c, -14 + i * 7.9, -21, 5, 4, 0.5, '#26326e');
  box(c, -12, -33, 9, 9, 1, '#f59263', ink);
  box(c, -12, -33, 9, 3, 0, ink);
  line(c, 8, -23, 8, -37, ink, 2.4);
  if (active) bloom(c, 8, -37, 15, '#fff19f', 0.99);
  orb(c, 8, -37, 2.65, '#fff4c2');
  for (let i = 0; i < 3; i++) {
    const k = (i / 3 + t * 0.00084) % 1;
    orb(c, -9 - 17 * k, -34 - 12 * k, 2 + 3 * k, '#e1efff68');
  }
  c.restore();
}
function firework(c, x, y, age, tint, k = 1) {
  if (age < 0 || age > 1) return;
  const t = 1 - (1 - age) ** 3;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.globalAlpha = (1 - age * age) * 0.94;
  bloom(c, 0, 0, 71, tint, 0.49 * (1 - age));
  for (let i = 0; i < 29; i++) {
    const a = i * 2.4,
      b = i % 2 ? 111 : 67,
      r = b * t;
    const dx = Math.sin(a),
      dy = Math.cos(a),
      h = age * age * 48;
    const X = r * dx,
      Y = r * dy + h;
    const col = i % 3 ? tint : '#ffffd1';
    line(c, X - dx * 17 * (1 - age), Y - dy * 17 * (1 - age) - 4, X, Y, col, 3.25);
    if (i % 4 === 0) glint(c, X, Y, 10 * (1 - age), col);
    else orb(c, X, Y, 2.3, col);
  }
  c.restore();
}
function voyage(c, dest, t, origin) {
  const f = clip(t / 885);
  c.save();
  const point = (s) => [
    origin[0] + (dest[0] - origin[0]) * s,
    origin[1] + (dest[1] - origin[1]) * s - Math.sin(Math.PI * s) * 119,
  ];
  if (t < 1100) {
    for (let j = 1; j < 21; j++) {
      const v = clip((t - j * 12) / 885);
      if (v >= 1 || v <= 0) continue;
      const [x, y] = point(v);
      glint(c, x + Math.cos(j * 43) * j * 0.58, y + Math.sin(j * 19) * j * 0.58, 18 * (1 - j / 21), '#fff596');
    }
    const [x, y] = point(f),
      s = 1 - clip((t - 885) / 215);
    bloom(c, x, y, 89, '#ffbc41', 0.82 * s);
    if (s > 0) gemStar(c, x, y, (34 + 12 * Math.sin(f * Math.PI)) * s, '#ffffc9', '#ffd023', '#ee830d', f * TAU);
  }
  const age = (t - 885) / 1360;
  if (age >= 0 && age < 1) {
    const [x, y] = dest;
    orb(c, x, y, 18 + 102 * age, null, 'rgba(255,248,145,' + (1 - age) ** 2 + ')', 7 * (1 - age));
    firework(c, x - 50, y - 77, age, '#ffdd6f', 1);
    firework(c, x + 61, y - 101, age - 0.17, '#98fff3', 0.8);
    bloom(c, x, y, 70, '#ffdc53', 0.68 * (1 - age));
  }
  c.restore();
}
const amount = (arr) => arr.reduce((n, p) => n + p.n, 0);
export function panorama(surface, overlay, clock, reduced, onLight) {
  let base, lights, waterLayer, village, density, selectedJob;
  let places,
    at = 0,
    ticket = null,
    elapsed = 0,
    focusPoint = null;
  let scene = 0,
    frame = 0,
    lastTick = 0,
    move = null,
    zoom = 1,
    cx = middleX,
    cy = middleY;
  let blocked = 0,
    active = false;
  const camera = () => ({ x: cx, y: cy, z: zoom });
  const time = () => clock.performance.now();
  const rands = dice(80);
  const sparkles = Array.from({ length: 41 }, (_, i) => [
    rands() * width,
    rands() * height,
    rands() * TAU,
    i % 3 === 0 ? 8 : 5,
  ]);
  function snap(z = zoom) {
    // Margins allow the first and last row to be centred while zoomed.
    if (!base) return;
    const s = density * z;
    const nx = clip((sceneWidth - base.w / s) * 0.5 + 100, 0, middleX - 40);
    const ny = clip((sceneHeight - base.h / s) * 0.5 + 96, 0, middleY - 95);
    cx = clip(cx, middleX - nx, middleX + nx);
    cy = clip(cy, middleY - ny, middleY + ny);
    if (z <= 1) {
      cx = middleX;
      cy = middleY;
    }
  }
  function transform(view) {
    const { c, w, h } = view;
    c.save();
    c.translate(w * 0.5, h * 0.5);
    c.scale(density * zoom, density * zoom);
    c.translate(-cx, -cy);
    return c;
  }
  function bake() {
    village?.release();
    const ratio = clip(Math.max(0.87, density * base.d * 1.74), 0.87, 1.91);
    village = layer(1190, 1010, -35, 130, ratio, (c) => metropolis(c, places, ticket?.id));
  }
  function background() {
    if (!base) return;
    const { c, w, h } = base;
    c.fillStyle = '#080e3a';
    c.fillRect(0, 0, w, h);
    const lower = h / 2 + (184 - cy) * density * zoom;
    c.fillStyle = '#0f306f';
    c.fillRect(0, lower, w, h - lower);
    transform(base);
    waterLayer.draw(c);
    village.draw(c);
    c.restore();
  }
  function size() {
    if (!active) return;
    base = fit(surface, 2, 2080000);
    lights = fit(overlay, 2, 1650000);
    if (!base || !lights) return;
    density = Math.min(base.w / sceneWidth, base.h / sceneHeight);
    snap();
    const aspect = base.w / base.h;
    const sw = clip(Math.max(Math.round(aspect * sceneHeight) + 4, 1480), 1480, 2530);
    const sh = clip(Math.max(Math.round(sceneWidth / aspect) + 4, 1410), 1410, 2151);
    const q = clip(density * base.d, 0.52, Math.min(0.97, Math.sqrt(2690000 / (sw * sh))));
    waterLayer?.release();
    waterLayer = layer(sw, sh, middleX - sw / 2, middleY - sh / 2, q, water);
    bake();
    background();
    kick();
  }
  function animate(t) {
    if (!move) return;
    const f = clip((t - move.start) / move.span);
    const k = f * f * (3 - 2 * f);
    const { a, b } = move;
    cx = a.x + (b.x - a.x) * k;
    cy = a.y + (b.y - a.y) * k;
    zoom = a.z + (b.z - a.z) * k;
    snap();
    background();
    if (f === 1) move = null;
  }
  function resolve() {
    if (!ticket) return;
    ticket = null;
    bake();
    background();
    onLight();
  }
  function draw(t) {
    const c = lights.c;
    c.clearRect(0, 0, lights.w, lights.h);
    const k = reduced ? 0 : t;
    const age = t - elapsed;
    if (ticket && age >= 885) resolve();
    transform(lights);
    ferry(c, k, places[19].full);
    for (const [x, y, phase, r] of sparkles) {
      const q = Math.sin(phase + k * 0.0023);
      if (q > 0.76) glint(c, x, y, (q - 0.75) * 4 * r, '#ffffd2');
    }
    const p = places[at],
      s = density * zoom;
    const pulse = (Math.sin(k * 0.004) + 1) * 0.5;
    c.save();
    c.translate(p.x, p.y);
    c.lineWidth = 2;
    oval(c, 0, 2, 106, 57, null, '#101339ae', 9);
    oval(c, 0, 2, 106, 57, null, '#fff6ad', 5.4);
    c.setLineDash([23, 11]);
    c.lineDashOffset = -k * 0.058;
    oval(c, 0, 2, 106, 57, null, '#ef7339', 2.48);
    c.restore();
    if (focusPoint && age < 2330) voyage(c, focusPoint, age, [middleX, 118]);
    if (focusPoint && p.full && !reduced) {
      firework(c, centered(p.x - 146), p.y - 125, (age - 1250) / 1450, '#ff9bc6', 0.77);
      firework(c, centered(p.x + 140), p.y - 150, (age - 1590) / 1370, '#fff69b', 1.11);
    }
    if (scene === 100 && !reduced) {
      for (let j = 0; j < 3; j++) {
        const time = ((t + j * 1870) % 6600) / 1500;
        firework(c, [210, 602, 954][j], 76, time, inks[(j + Math.floor(t / 6600)) % 6], 0.51);
      }
    }
    if (!focusPoint || age >= 1250) {
      const j = p.jobs.find((j) => j.id === selectedJob) || p.jobs.find((_, i) => p.lit[i]);
      const size = clip(26 / s, 32, 78),
        top = clip(40 / s, 74, 108);
      c.save();
      c.translate(p.x, p.y - top - pulse * 5);
      c.scale(size / 66, size / 66);
      poly(
        c,
        [
          [-10, 31],
          [0, 44],
          [10, 31],
        ],
        '#ffd36b',
        ink,
        2,
      );
      orb(c, 0, 0, 35, '#242752', ink, 6);
      orb(c, 0, 0, 35, '#2b3471', '#ffe682', 4);
      if (j && p.lit[p.jobs.indexOf(j)]) profession(c, j, 0, 0, 54);
      else gemStar(c, 0, 0, 23);
      c.restore();
    }
    c.restore();
  }
  function centered(x) {
    return clip(x, 96, width - 96);
  }
  function tick() {
    frame = 0;
    if (!active || !base || !lights || clock.paused) return;
    const t = time(),
      moving = move || t - elapsed < 3040;
    if (moving || t - lastTick >= 37 || reduced || blocked) {
      lastTick = t;
      blocked = 0;
      animate(t);
      draw(t);
    }
    if (!reduced || move || ticket) kick();
  }
  function kick() {
    if (active && !frame) frame = clock.requestAnimationFrame(tick);
  }
  function go(x, y, z, duration = 380) {
    if (reduced || !duration) {
      move = null;
      cx = x;
      cy = y;
      zoom = z;
      snap();
      background();
      blocked = 1;
      kick();
      return;
    }
    move = { a: camera(), b: { x, y, z }, span: duration, start: time() };
    blocked = 1;
    kick();
  }
  function center(index, near = false) {
    const p = places[index];
    if (!p) return;
    go(near ? p.x : middleX, near ? p.y - 35 : middleY, near ? Math.max(zoom, 2.44) : 1);
  }
  function select(index, id) {
    resolve();
    focusPoint = null;
    at = index;
    selectedJob = id;
    if (zoom > 1.01 || move?.b.z > 1) center(index, true);
    blocked = 1;
    kick();
  }
  function point(x, y) {
    const s = density * zoom;
    return { x: cx + (x - base.w / 2) / s, y: cy + (y - base.h / 2) / s };
  }
  function hit(x, y) {
    const q = point(x, y),
      p = places[at];
    const deck = pier(q.x, q.y);
    if (deck >= 0) return deck;
    const arrow = clip(40 / (density * zoom), 74, 108);
    if (Math.hypot(q.x - p.x, q.y - p.y + arrow) < 38) return at;
    return locate(q.x, q.y);
  }
  function motion(x, y, current, dx, dy, ratio = 1) {
    const old = current.z,
      newZ = clip(old * ratio, 1, 3.65);
    const u = x - base.w / 2,
      v = y - base.h / 2;
    go(
      current.x + u / (density * old) - (u + dx) / (density * newZ),
      current.y + v / (density * old) - (v + dy) / (density * newZ),
      newZ,
      0,
    );
  }
  function begin(list, index, id, reward) {
    places = list;
    scene = amount(list);
    at = index;
    selectedJob = id;
    elapsed = time();
    focusPoint = null;
    ticket = null;
    if (reward && !reduced) {
      const p = list[index];
      const j = p.jobs.findIndex((job) => job.id === id);
      if (j >= 0 && p.lit[j]) {
        ticket = p.jobs[j];
        focusPoint = bulb(p, j);
      }
    }
    cx = middleX;
    cy = middleY;
    zoom = 1;
    move = null;
    active = true;
    size();
  }
  function end() {
    active = false;
    move = null;
    clock.cancelAnimationFrame(frame);
    frame = 0;
    village?.release();
    waterLayer?.release();
    base = lights = village = waterLayer = ticket = focusPoint = null;
    for (const a of [surface, overlay]) a.width = a.height = 1;
  }
  const observer = new ResizeObserver(size);
  observer.observe(surface);
  document.addEventListener('asobi:resume', kick);
  return {
    camera,
    hit,
    motion,
    center,
    select,
    begin,
    end,
    get close() {
      return (move?.b.z ?? zoom) > 1.01;
    },
  };
}
