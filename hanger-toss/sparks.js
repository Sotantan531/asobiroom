import { STEP, G } from './flight.js?v=20261220';

const cream = '#fff8dc',
  gold = '#ffbe47',
  green = '#22d5a4',
  navy = '#0d4240',
  tangerine = '#ee602a';
const tau = Math.PI * 2;
export function effects(canvas, sim, lens, reduce) {
  const ctx = canvas.getContext('2d'),
    { project } = lens;
  const sparks = [],
    waves = [];
  let W = 1,
    H = 1;
  function resize(w, h, dpr) {
    W = w;
    H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    clear();
  }
  function clear() {
    sparks.length = waves.length = 0;
    ctx.clearRect(0, 0, W, H);
  }
  function inside([x, y, z]) {
    return z < 1 && z > -1 && x > -40 && x < W + 40 && y > -40 && y < H + 40;
  }
  function dot(x, y, r, fill, edge, lw = 1.5) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (edge) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }
  function line(x, y, u, v, width, colour) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  function pulse(point, kind, at) {
    if (reduce.matches) return;
    const pos = project(point);
    if (!inside(pos)) return;
    const [x, y] = pos;
    const small = kind === 'tap',
      large = kind === 'clear';
    if (waves.length < 14)
      waves.push({
        x,
        y,
        at,
        r: large ? 120 : small ? 28 : 65,
        color: kind === 'swing' ? green : gold,
        life: large ? 650 : 340,
      });
    for (let i = 0, total = large ? 52 : small ? 5 : 15; i < total && sparks.length < 128; i++) {
      const a = (tau * (i + 0.72 * Math.random())) / total,
        v = (56 + Math.random() * 135) * (large ? 2 : small ? 0.48 : 1);
      sparks.push({
        x,
        y,
        at,
        dx: Math.cos(a) * v,
        dy: Math.sin(a) * v - (large ? 122 : 42),
        colour: [gold, cream, tangerine, green][i % 4],
        spin: a,
        size: Math.random() * 3.5 + 2.8,
        life: large ? 1070 : small ? 260 : 520,
        large,
      });
    }
  }
  function scatter(now) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const q = waves[i],
        u = Math.max(0, (now - q.at) / q.life);
      if (u >= 1) {
        waves.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = 1 - u;
      dot(q.x, q.y, q.r * (1 - (1 - u) ** 3), null, q.color, 2.1);
      dot(q.x, q.y, q.r * (1 - (1 - u) ** 3) * 0.75, null, cream, 1.45);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i],
        u = Math.max(0, (now - p.at) / p.life),
        s = u * p.life * 0.001;
      if (u >= 1) {
        sparks.splice(i, 1);
        continue;
      }
      const x = p.x + s * p.dx,
        y = p.y + s * p.dy + s * s * 245;
      ctx.save();
      ctx.globalAlpha = Math.min(1, 3 * (1 - u));
      ctx.fillStyle = p.colour;
      ctx.translate(x, y);
      ctx.rotate(p.spin + s * (p.large ? 13 : 3));
      ctx.scale(p.size * (1 - 0.38 * u), p.size * (1 - 0.51 * u));
      if (p.large) ctx.fillRect(-1, -0.45, 2, 0.9);
      else {
        ctx.beginPath();
        ctx.moveTo(-1, 0);
        ctx.lineTo(0, 0.4);
        ctx.lineTo(1, 0);
        ctx.lineTo(0, -0.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function aimGuide(aim) {
    const { heading, power, swipe } = aim;
    const v = sim.flight.hangerLaunchVelocity(heading, power),
      { x, y, z } = sim.START;
    let px = x,
      py = y,
      pz = z;
    const damp = Math.pow(0.955, STEP);
    // A short free-flight preview. Deliberately ends before obstacles or a catch.
    for (let i = 1; i <= 156; i++) {
      v.x *= damp;
      v.z *= damp;
      v.y = v.y * damp - G * STEP;
      px += v.x * STEP;
      py += v.y * STEP;
      pz += v.z * STEP;
      if (i % 13) continue;
      const p = project([px, py, pz]);
      if (!inside(p)) break;
      ctx.globalAlpha = 1 - (0.62 * i) / 156;
      dot(p[0], p[1], 4.4 - i / 54, cream, navy, 1.5);
    }
    ctx.globalAlpha = 1;
    if (!swipe) return;
    const { sx, sy, x: ex, y: ey } = swipe;
    const a = Math.atan2(ey - sy, ex - sx);
    line(sx, sy, ex, ey, 6, navy);
    line(sx, sy, ex, ey, 3, cream);
    dot(sx, sy, 5, cream, navy);
    dot(ex, ey, 15, null, cream);
    for (const dir of [-1, 1])
      line(ex, ey, ex - Math.cos(a + dir * 0.58) * 11, ey - Math.sin(a + dir * 0.58) * 11, 3.5, cream);
  }
  function marker(r, index) {
    const target = index === sim.target;
    if (!target && sim.level !== 9) return;
    const pos = project([r.x, r.y + 1.52, r.z]);
    if (!inside(pos)) return;
    const [x, y] = pos;
    const valid = !!sim.tracked,
      colour = target ? (valid ? '#087961' : '#c4481d') : index < sim.target ? '#0b7164' : navy;
    const text = sim.level === 9 ? (index < sim.target ? '✓' : String(index + 1)) : valid ? '✓' : '';
    ctx.save();
    ctx.translate(x, y);
    if (target) {
      ctx.beginPath();
      ctx.moveTo(-7, -14);
      ctx.lineTo(0, -5);
      ctx.lineTo(7, -14);
      ctx.closePath();
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.strokeStyle = cream;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (text) {
      dot(0, -28, 11, colour, cream, 1.6);
      ctx.font = '900 13px system-ui';
      ctx.fillStyle = cream;
      ctx.textAlign = 'center';
      ctx.fillText(text, 0, -23.7);
    }
    if (valid && target) {
      const { halves = 0, rest = 0 } = sim.tracked.swing || {};
      const progress = Math.max(halves / sim.SWING_HALVES, rest / sim.REST_VERIFY);
      ctx.beginPath();
      ctx.arc(0, -28, 15, -tau * 0.25, tau * (Math.min(1, progress) - 0.25));
      ctx.lineWidth = 3;
      ctx.strokeStyle = gold;
      ctx.stroke();
    }
    ctx.restore();
  }
  function streak(b) {
    if (reduce.matches || b.caught || b.failed || b.age > 1.42) return;
    let prev;
    for (let j = 0; j < 9; j++) {
      const t = b.age - j * 0.018;
      if (t < 0) break;
      const { position: p } = b.clip.sample(t);
      const pt = project([p.x, p.y, p.z]);
      if (!inside(pt)) break;
      if (prev) {
        ctx.globalAlpha = 0.81 * (1 - j / 10);
        line(...prev, ...pt.slice(0, 2), 6.6 - 0.61 * j, '#ff962c');
        line(...prev, ...pt.slice(0, 2), 3.1 - 0.31 * j, cream);
      }
      prev = pt.slice(0, 2);
    }
    ctx.globalAlpha = 1;
  }
  function paint(now, aim, live) {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    if (live) {
      sim.racks.forEach((r, i) => {
        if (r.on) marker(r, i);
      });
      if (aim) aimGuide(aim);
      for (const b of sim.active) streak(b);
    }
    scatter(now);
  }
  return {
    paint,
    clear,
    pulse,
    resize,
    get active() {
      return sparks.length + waves.length > 0;
    },
  };
}
