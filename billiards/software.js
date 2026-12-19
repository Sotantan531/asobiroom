// Project the same metre-scale table, poses and cue if WebGL2 isn't
// available, or while the browser restores a lost GPU context.
import { TABLE, POCKETS, COLORS, POCKET_SPEC } from './physics.js?v=20261220';
import { clothOutline, pocketOutline, pocketMetalLip } from './plan.js?v=20261220';
import { lineOfCue } from './club.js?v=20261220';

export function software(ctx, lens, data) {
  const w = TABLE.halfW,
    l = TABLE.halfL;
  const screen = (a, b, h = 0) => lens.screen(a, h, b);
  function shape(points, height, fill, stroke = null, thickness = 1) {
    // Clip against the near plane, even when aiming along a cushion.
    const path = points.map(([a, b]) => ({ a, b, ...screen(a, b, height) }));
    let prev = path[path.length - 1],
      start = true;
    ctx.beginPath();
    const emit = (p) => {
      if (start) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      start = false;
    };
    for (const cur of path) {
      if (cur.distance > 0.04 !== prev.distance > 0.04) {
        const t = (0.04 - prev.distance) / (cur.distance - prev.distance);
        emit(screen(prev.a + (cur.a - prev.a) * t, prev.b + (cur.b - prev.b) * t, height));
      }
      if (cur.distance > 0.04) emit(cur);
      prev = cur;
    }
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = thickness;
      ctx.stroke();
    }
  }
  function box(x1, z1, x2, z2, h, fill) {
    shape(
      [
        [x1, z1],
        [x2, z1],
        [x2, z2],
        [x1, z2],
      ],
      h,
      fill,
    );
  }
  const grad = ctx.createLinearGradient(0, 0, 0, lens.h);
  grad.addColorStop(0, '#4c382f');
  grad.addColorStop(0.31, '#211915');
  grad.addColorStop(1, '#0c1516');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, lens.w, lens.h);
  const rail = ctx.createLinearGradient(0, 0, lens.w, 0);
  ['#48271a', '#a36640', '#613323', '#ab7441', '#442315'].forEach((color, i) =>
    rail.addColorStop(i * 0.25, color),
  );
  box(-w - 0.27, -l - 0.27, w + 0.27, l + 0.27, -0.12, '#291f1a');
  box(-w - 0.25, -l - 0.25, w + 0.25, l + 0.25, 0, rail);
  const cloth = ctx.createRadialGradient(
    lens.w * 0.49,
    lens.h * 0.54,
    0,
    lens.w * 0.5,
    lens.h * 0.5,
    Math.max(lens.w, lens.h) * 0.7,
  );
  cloth.addColorStop(0, '#219783');
  cloth.addColorStop(1, '#084b46');
  shape(clothOutline(), 0, cloth);
  const r = POCKET_SPEC.cornerReach,
    s = POCKET_SPEC.sideHalf;
  for (const k of [-1, 1]) {
    for (const m of [-1, 1]) {
      const pts = [
        [w, s],
        [w, l - r],
        [w + 0.119, l - r + 0.088],
        [w + 0.119, s + 0.018],
      ].map(([a, b]) => [a * k, b * m]);
      shape(pts, 0, '#003c3c');
      shape(pts, 0.076, '#0b5b52', '#85b7a477');
    }
    const pts = [
      [-w + r, l],
      [w - r, l],
      [w - r + 0.085, l + 0.12],
      [-w + r - 0.085, l + 0.12],
    ].map(([a, b]) => [a, k * b]);
    shape(pts, 0, '#003c3c');
    shape(pts, 0.076, '#0b5b52', '#85b7a477');
    for (let i = -3; i <= 3; i++) {
      const a = k * (w + 0.18),
        b = (l * i) / 4;
      if (i) box(a - 0.015, b - 0.015, a + 0.015, b + 0.015, 0.066, '#ffd993');
      if (Math.abs(i) < 2)
        box(b - 0.015, k * (l + 0.18) - 0.015, b + 0.015, k * (l + 0.18) + 0.015, 0.066, '#ffd993');
    }
  }
  for (const p of POCKETS) {
    shape(pocketOutline(p), 0.003, '#060e0f', '#311e13', 2);
    shape(pocketMetalLip(p), 0.057, null, '#ddba79', 1.5);
  }
  const balls = data.pose
    .filter((b) => b.visible && b.y > -0.03)
    .map((b) => ({
      ...b,
      p: screen(b.x, b.z, b.y),
    }))
    .filter((b) => b.p.distance > 0.04)
    .sort((a, b) => b.p.distance - a.p.distance);
  for (const b of balls) {
    const p = screen(b.x, b.z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.radius * 1.72, p.radius * 1.18);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, '#001212ef');
    shadow.addColorStop(0.46, '#00141686');
    shadow.addColorStop(1, '#00141200');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  for (const b of balls) {
    const { p, id } = b;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.radius, p.radius);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = id > 8 ? '#fff9e9' : COLORS[id];
    ctx.fill();
    const q = b.rotation;
    const axis = Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
    ctx.save();
    ctx.rotate(axis);
    if (id > 8) {
      ctx.fillStyle = COLORS[id];
      ctx.fillRect(-1, -0.67, 2, 1.34);
    }
    if (id) {
      ctx.beginPath();
      ctx.arc(0.08, 0, 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#fffdf1';
      ctx.fill();
      ctx.fillStyle = '#131519';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 10px Arial';
      ctx.scale(0.058, 0.058);
      ctx.fillText(String(id), 1, 1);
    }
    ctx.restore();
    const shade = ctx.createRadialGradient(-0.31, -0.43, 0.02, 0, 0, 1);
    shade.addColorStop(0, '#ffffffee');
    shade.addColorStop(0.19, '#ffffff25');
    shade.addColorStop(0.55, '#ffffff03');
    shade.addColorStop(1, '#0513128c');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const cue = lineOfCue(data);
  if (!cue) return;
  const at = (t) => screen(cue.x + cue.direction.x * t, cue.z + cue.direction.z * t, cue.y + cue.direction.y * t);
  let a = at(0);
  for (let i = 0; i < 147; i++) {
    const b = at(0.02 * (i + 1));
    if (b.distance < 0.05) break;
    ctx.lineWidth = Math.max(1, b.radius * (0.45 + i * 0.004));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle =
      i === 0 ? '#284e57' : i < 4 ? '#f7eede' : i < 76 ? '#eabf87' : i < 85 ? '#ece3cf' : '#583322';
    ctx.stroke();
    a = b;
  }
}
