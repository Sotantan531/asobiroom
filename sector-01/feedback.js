import { clearLine, levels, walls, originalHedges, hedgeHeight, outerHeight } from './layout.js?v=20261223garden';
import { TAU } from './metalwork.js?v=20261223garden';

// Additive light only where the player really sees the object. The final seal flies in HUD space.
function light(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, color + 'f0');
  fill.addColorStop(0.16, color + '78');
  fill.addColorStop(0.42, color + '2b');
  fill.addColorStop(1, color + '00');
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const unit = (x) => Math.max(0, Math.min(1, x));
// A lamp sits above the clipped hedges. Trace the inclined ray to the
// flame, so a halo disappears at the same corner as the light source.
function visibleLamp(eye, lamp) {
  const [x, y, z] = eye,
    dx = lamp.x - x,
    dz = lamp.z - z;
  for (let i = 0; i < walls.length; i++) {
    const r = walls[i];
    if (
      Math.min(lamp.x, x) > r[2] ||
      Math.min(lamp.z, z) > r[3] ||
      Math.max(lamp.x, x) < r[0] ||
      Math.max(lamp.z, z) < r[1]
    )
      continue;
    const ax = (r[0] - x) / (dx || 1e-9),
      az = (r[1] - z) / (dz || 1e-9),
      bx = (r[2] - x) / (dx || 1e-9),
      bz = (r[3] - z) / (dz || 1e-9);
    const t = Math.max(0, Math.min(ax, bx), Math.min(az, bz));
    if (t > Math.min(1, Math.max(ax, bx), Math.max(az, bz))) continue;
    if (y + (lamp.y - y) * t < (i < originalHedges.length ? hedgeHeight : outerHeight) + 0.01) return false;
  }
  return true;
}
// These halos are composited above the 3D scene. Mask a distant source
// as it slips behind a figure, or the detector would light its chest.
// This depth test has no effect on the solid item or on the hunt.
export function haloVisibility(eye, hunters, s, height) {
  const dx = s.x - eye[0],
    dz = s.z - eye[2],
    span = dx * dx + dz * dz;
  if (span < 0.0001) return 1;
  let visibility = 1;
  for (const actor of hunters) {
    const x = actor.x - eye[0],
      z = actor.z - eye[2];
    const t = (dx * x + dz * z) / span;
    if (t <= 0 || t >= 1) continue;
    const y = eye[1] + (height - eye[1]) * t;
    const up = Math.max(0, y - 1.014);
    const gap = Math.hypot(x - dx * t, z - dz * t, up);
    const radius = y > 0.887 ? 0.162 : 0.242;
    visibility = Math.min(visibility, unit((gap - radius) / (0.037 + 0.077 * t)));
  }
  return visibility;
}

export function feedback(canvas) {
  const g = canvas.getContext('2d');
  const gold = light('#ffab37'),
    cyan = light('#4af2f2');
  const events = [];
  let w = 0,
    h = 0,
    scale = 1;
  function clear() {
    events.length = 0;
    g.clearRect(0, 0, w, h);
  }
  function resize(width, height) {
    w = width;
    h = height;
    scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1200000 / (w * h)));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    g.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function bloom(pic, x, y, r, a) {
    g.globalAlpha = unit(a);
    g.drawImage(pic, x - r, y - r, 2 * r, 2 * r);
  }
  function add(kind, data, game, camera, slot) {
    if (kind !== 'scan' && kind !== 'picked' && kind !== 'seal') return;
    const time = game.clock;
    if (events.length >= 12) events.shift();
    if (kind === 'seal') {
      const q = camera.project(data.x, 0.43, data.z);
      const x = q && q.x > 0 && q.x < 1 ? q.x : 0.5,
        y = q ? Math.max(0.12, Math.min(0.83, q.y)) : 0.73;
      const r = slot.getBoundingClientRect();
      events.push({
        kind,
        time,
        x,
        y,
        dx: (r.left + r.width / 2) / w,
        dy: (r.top + r.height / 2) / h,
        last: game.unlocked,
      });
    } else events.push({ kind, time });
  }
  function ring(x, y, r, color, a, width = 1.7) {
    g.strokeStyle = color;
    g.globalAlpha = unit(a);
    g.lineWidth = width;
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    g.stroke();
  }
  function star(x, y, r, alpha) {
    g.save();
    g.translate(x, y);
    g.globalAlpha = unit(alpha);
    g.fillStyle = '#ffebbf';
    g.beginPath();
    g.moveTo(0, -r * 1.42);
    g.lineTo(0.67 * r, 0);
    g.lineTo(0, r * 1.42);
    g.lineTo(-0.67 * r, 0);
    g.fill();
    g.restore();
  }
  function seal(e, age, reduce) {
    const t = unit(age / 0.41),
      ease = t * t * (3 - 2 * t),
      u = e.x * w,
      v = e.y * h;
    const x = u + (w * e.dx - u) * ease,
      y = v + (h * e.dy - v) * ease - h * 0.096 * Math.sin(Math.PI * t);
    const a = unit(age / 0.48);
    if (!reduce && a < 1) {
      for (let j = 0; j < 18; j++) {
        const q = (j * TAU) / 18 + 0.18 * Math.cos(1.7 * j),
          r = (0.22 + (j % 5) * 0.036) * Math.min(w, h) * (1 - (1 - a) ** 3);
        star(u + Math.cos(q) * r, v + Math.sin(q) * r + a * a * 66, 1.7 + (j % 3), 1 - a);
      }
      ring(u, v, Math.min(w, h) * (0.04 + 0.31 * Math.sqrt(a)), '#ffe4a1', (1 - a) * 0.58);
      for (let j = 0; j < 8; j++) {
        const k = unit(t - j * 0.018),
          s = k * k * (3 - 2 * k);
        bloom(
          gold,
          u + (w * e.dx - u) * s,
          v + (h * e.dy - v) * s - h * 0.096 * Math.sin(k * Math.PI),
          21 - j,
          0.37 - 0.043 * j,
        );
      }
      bloom(gold, x, y, 48, 0.87);
      star(x, y, 11 - 0.4 * t, 1);
    }
    if (t < 1) return;
    const k = unit((age - 0.41) / 0.55);
    bloom(e.last ? cyan : gold, x, y, (e.last ? 83 : 51) * (1 + k), 0.79 * (1 - k));
    if (!reduce) ring(x, y, 7 + 39 * k, '#ffd77c', 1 - k);
  }
  function glow(camera, eye, hunters, s, y, pic, amount) {
    const q = camera.project(s.x, y, s.z);
    if (!q || q.depth < 0.084 || q.x < -0.03 || q.x > 1.03 || q.y < -0.03 || q.y > 1.03) return;
    amount *= haloVisibility(eye, hunters, s, y);
    if (amount <= 0) return;
    const r = Math.min(0.29 * h, (h * 0.32) / q.depth);
    bloom(pic, w * q.x, h * q.y, r, amount);
    bloom(pic, w * q.x, h * q.y, r * 0.47, 0.43 * amount);
  }
  function draw(camera, game, reduce, lamps) {
    const time = game.clock;
    g.clearRect(0, 0, w, h);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const eye = game.camera.pos;
    for (const lamp of lamps) {
      if (
        !camera.seen(lamp.x, lamp.y, lamp.z, 0.2, 0.2, 0.2, Math.min(9, levels[game.level].fog)) ||
        !visibleLamp(eye, lamp)
      )
        continue;
      glow(camera, eye, game.hunters, lamp, lamp.y, gold, 0.31 + 0.032 * Math.sin(4.1 * time + lamp.z));
    }
    for (const s of game.switches) {
      if (
        !s.on &&
        Math.hypot(s.x - game.p.x, s.z - game.p.z) < levels[game.level].fog &&
        clearLine(game.p, s)
      ) {
        glow(
          camera,
          eye,
          game.hunters,
          s,
          0.43 + 0.033 * Math.sin(time * 2.59 + s.x),
          gold,
          0.43 + 0.14 * Math.cos(time * 4 + s.z),
        );
      }
    }
    const d = game.detector;
    if (
      d.status === 'ground' &&
      Math.hypot(d.x - game.p.x, d.z - game.p.z) < levels[game.level].fog &&
      clearLine(game.p, d)
    ) {
      glow(camera, eye, game.hunters, d, 0.375, cyan, 0.43);
      glow(camera, eye, game.hunters, d, 0.871, cyan, 0.24 + 0.13 * Math.sin(time * 4));
    }
    for (let j = events.length - 1; j >= 0; j--) {
      const e = events[j],
        age = time - e.time;
      if (age > 1) {
        events.splice(j, 1);
        continue;
      }
      if (e.kind === 'seal') seal(e, age, reduce);
      else if (!reduce && age < 0.61) {
        const t = age / 0.61;
        ring(w * 0.5, h * 0.5, Math.hypot(w, h) * 0.53 * t, '#9dedff', 0.65 - 0.65 * t, 2);
      }
    }
    if (!reduce && game.fast && game.stepWeight > 0.05) {
      const n = game.stepWeight * Math.min(1, (game.dashEnds - game.tick) / 18);
      g.lineWidth = 1.4;
      g.strokeStyle = '#b5e5ed';
      for (let j = 0; j < 24; j++) {
        const angle = (TAU * j) / 24 + 0.16 * Math.sin(j);
        const t = (time * 1.43 + j * 0.379) % 1,
          r = 0.31 + 0.41 * t;
        g.globalAlpha = 0.17 * n * Math.sin(t * Math.PI);
        const x = Math.cos(angle) * w,
          y = Math.sin(angle) * h;
        g.beginPath();
        g.moveTo(w * 0.5 + x * r, h * 0.5 + y * r);
        g.lineTo(w * 0.5 + x * (r + 0.138), h * 0.5 + y * (r + 0.138));
        g.stroke();
      }
    }
    g.restore();
  }
  return { clear, resize, draw, add };
}
