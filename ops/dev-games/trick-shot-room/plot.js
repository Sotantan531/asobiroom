import { HOOK, hangerSegments, rackSegments } from '../../hanger-toss/rig.js?v=20261220';
const tau = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Orthographic projection of the recorded rigid transform, in metres. Use
// the actual collision segments so the mouth of the hook stays open.
export function place(p, [u, v, w]) {
  const [, px, py, pz, x, y, z, q] = p;
  const a = 2 * (y * w - z * v),
    b = 2 * (z * u - x * w),
    c = 2 * (x * v - y * u);
  return [px + u + q * a + y * c - z * b, py + v + q * b + z * a - x * c, pz + w + q * c + x * b - y * a];
}
const pivot = [HOOK.x, HOOK.y, 0];
function nearest(film) {
  const p = place(film.focus, pivot);
  const rod = film.rod;
  const x = film.focus[8],
    q = [clamp(p[0], x - rod.half, x + rod.half), rod.y, rod.z];
  return [p, q];
}
export function plot(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  let film, frames, ghost, linked, w, h, dpr, metre, left, top;
  let yaw = 1.16,
    tilt = 0.28,
    zoom = true;
  let sy, cy, st, ct;
  function measure() {
    sy = Math.sin(yaw);
    cy = Math.cos(yaw);
    st = Math.sin(tilt);
    ct = Math.cos(tilt);
    let lo = Infinity,
      hi = -Infinity,
      bottom = Infinity,
      up = -Infinity;
    function include([x, y, z], r) {
      const a = -x * cy + z * sy,
        b = y * ct + (x * sy + z * cy) * st;
      lo = Math.min(lo, a - r);
      hi = Math.max(hi, a + r);
      bottom = Math.min(bottom, b - r);
      up = Math.max(up, b + r);
    }
    const [hook, point] = nearest(film);
    if (zoom) {
      include(hook, 0.21);
      include(point, 0.15);
      include(film.focus.slice(1, 4), 0.28);
    } else {
      for (const f of frames) include(f, 0.255);
      if (ghost) for (const f of ghost) include(f, 0.255);
      const { half, y, z } = film.rod;
      for (const f of [film.sample(0), film.sample(film.end)])
        for (const side of [-1, 1]) include([f[8] + half * side, y, z], 0.1);
    }
    const width = w - 2 * clamp(0.07 * w, 14, 88),
      height = h - 2 * clamp(0.08 * h, 5, 36);
    metre = Math.min(width / (hi - lo), height / (up - bottom));
    left = (w - (lo + hi) * metre) * 0.5;
    top = (h + (bottom + up) * metre) * 0.5;
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(2200000 / w / h));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    measure();
  }
  function project([x, y, z]) {
    const a = x * sy + z * cy;
    return [left + (-x * cy + z * sy) * metre, top - (y * ct + a * st) * metre, y * st - a * ct];
  }
  function disc([x, y], r, fill) {
    c.beginPath();
    c.arc(x, y, Math.max(0.01, r), 0, tau);
    c.fillStyle = fill;
    c.fill();
  }
  function line([a, b], [x, y], width, color) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(x, y);
    c.stroke();
  }
  const colors = [
    ['#472c25', '#c76432', '#feb859', '#ffe9b0', '#cd7b3b'],
    ['#765022', '#eeac41', '#ffda7a', '#fffce1', '#f19934'],
    ['#193b56', '#367996', '#9cdcec', '#e8ffff', '#4985a5'],
  ];
  function segment({ a, b, r, t }) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1;
    const rad = Math.max(0.8, r * metre),
      nx = (rad * dy) / len,
      ny = (-rad * dx) / len;
    const k = colors[t];
    const g = c.createLinearGradient(a[0] - nx, a[1] - ny, a[0] + nx, a[1] + ny);
    for (let i = 1; i < 5; i++) g.addColorStop([0, 0, 0.5, 0.77, 1][i], k[i]);
    line(a, b, rad * 2, g);
  }
  function drawModels(p) {
    const shapes = [];
    function add(spec, position, kind) {
      for (let i = 0; i < spec.length; i++) {
        const [v, u, r] = spec[i],
          a = project(position(v)),
          b = project(position(u));
        shapes.push({ a, b, r, t: kind === 2 ? 2 : i < 3 ? 0 : 1, z: (a[2] + b[2]) * 0.5 });
      }
    }
    const { y, z } = film.rod;
    add(rackSegments, ([u, v, w]) => [u + p[8], v + y - 1.52, w + z], 2);
    add(hangerSegments, (v) => place(p, v), 0);
    // Split the long bar at short intervals for front/back changes
    // when the hanger turns around it.
    const rod = shapes.shift();
    const slice = (t) => rod.a.map((a, i) => a + (rod.b[i] - a) * t);
    for (let i = 0; i < 36; i++) {
      const a = slice(i / 36),
        b = slice((i + 1) / 36);
      shapes.push({ ...rod, a, b, z: (a[2] + b[2]) * 0.5 });
    }
    shapes.sort((a, b) => a.z - b.z);
    for (const s of shapes) line(s.a, s.b, Math.max(1.6, s.r * metre * 2) + 1.55, colors[s.t][0]);
    for (const s of shapes) segment(s);
  }
  function trail(path, time, prior = false) {
    const points = path.map(project);
    c.save();
    c.lineCap = 'round';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.setLineDash(prior ? [4, 6] : [2, 6]);
    c.lineWidth = prior ? 1.8 : 1.25;
    c.strokeStyle = prior ? '#ff9daaaa' : '#92ffe581';
    c.stroke();
    if (!prior) {
      c.setLineDash([]);
      c.lineWidth = 2.25;
      const count = Math.floor(time * 120);
      c.strokeStyle = '#73f9ce';
      c.beginPath();
      for (let j = 0; j <= count && j < points.length; j++) {
        const [x, y] = points[j];
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
      for (let j = 0; j < points.length; j += 12) disc(points[j], 2, j <= count ? '#ebfff0' : '#b2e1de99');
    }
    c.restore();
  }
  function grid() {
    const g = c.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.hypot(w, h) * 0.64);
    g.addColorStop(0, '#164658');
    g.addColorStop(1, '#061928');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const size = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].find((n) => n * metre >= 19) || 2;
    let step = metre * size;
    for (let i = 0; i < w; i += step) line([i, 0], [i, h], 0.7, '#d1fff514');
    for (let i = 0; i < h; i += step) line([0, i], [w, i], 0.7, '#d1fff514');
    return [size, step];
  }
  function ruler([size, step]) {
    const y = h - 16;
    c.fillStyle = '#061928cc';
    c.beginPath();
    c.roundRect(5, y - 11, step + 57, 22, 5);
    c.fill();
    line([13, y], [13 + step, y], 1.25, '#b9e4e3');
    for (const x of [13, 13 + step]) line([x, y - 3], [x, y + 3], 1, '#b9e4e3');
    c.font = 'bold 11px system-ui';
    c.fillStyle = '#c6dfe5';
    c.fillText(Math.round(size * 100) + ' cm', 19 + step, y + 4);
  }
  function reticle(a, tone, phase) {
    c.strokeStyle = tone;
    c.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const beta = (tau * i) / 4 + 0.23;
      c.beginPath();
      c.arc(a[0], a[1], 11, beta, beta + 1.12);
      c.stroke();
    }
    if (phase < 1) {
      c.globalAlpha = 1 - phase;
      c.beginPath();
      c.arc(a[0], a[1], 12 + phase * 46, 0, tau);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  function paint(t, flash = 1) {
    if (!film || !w || !h) return;
    c.lineCap = 'round';
    const unit = grid();
    const p = film.sample(t);
    if (ghost) trail(ghost, t, true);
    trail(frames, t);
    drawModels(p);
    ruler(unit);
    const a = project(place(p, pivot)),
      b = project([clamp(place(p, pivot)[0], p[8] - film.rod.half, p[8] + film.rod.half), film.rod.y, film.rod.z]);
    const tone = film.success ? '#a5ffe1' : '#ffe37a';
    c.setLineDash([4, 4]);
    line(a, b, 1.6, tone);
    c.setLineDash([]);
    disc(b, 4, '#09162d');
    disc(b, 2.6, '#fffdfa');
    disc(a, 4, '#152634');
    disc(a, 2.35, tone);
    if (Math.abs(t - film.time) < 0.045 || flash < 1) reticle(a, tone, flash);
    // A zoomed camera follows no artificial trajectory. Point to the
    // recorded object when the start of the throw is off screen.
    if (a[0] < 0 || a[0] > w || a[1] < 0 || a[1] > h) {
      const x = clamp(a[0], 12, w - 12),
        y = clamp(a[1], 12, h - 12);
      const beta = Math.atan2(a[1] - y, a[0] - x);
      for (const s of [-1, 1])
        line([x, y], [x - 9 * Math.cos(beta + s * 0.68), y - 9 * Math.sin(beta + s * 0.68)], 3, tone);
    }
  }
  function path(trial) {
    return Array.from({ length: Math.ceil(trial.end * 120) + 1 }, (_, i) =>
      trial.sample(Math.min(trial.end, i / 120)).slice(1, 4),
    );
  }
  return {
    load(current, previous) {
      film = current;
      frames = path(film);
      linked = previous ? path(previous) : null;
      ghost = null;
      yaw = 1.16;
      tilt = 0.28;
      zoom = true;
      resize();
    },
    close() {
      film = ghost = frames = linked = null;
      canvas.width = canvas.height = 1;
    },
    rotate(dx, dy) {
      yaw += dx * 0.012;
      tilt = clamp(tilt + dy * 0.011, -1.4, 1.55);
      measure();
    },
    preset(side) {
      yaw = side ? Math.PI / 2 : 1.16;
      tilt = side ? 0 : 0.28;
      measure();
    },
    compare(on) {
      ghost = on ? linked : null;
      measure();
    },
    magnify(on) {
      zoom = on;
      measure();
    },
    resize,
    paint,
  };
}
