import { POCKETS, COLORS, TABLE, R } from './physics.js?v=20261220';
import { aimLine, pocketCenter } from './plan.js?v=20261220';

const tau = Math.PI * 2,
  gold = '#ffdb86';
export const letter = (i) => 'ABCDEF'[i];
const point = (lens, [x, z], h = R) => lens.screen(x, h, z);
function ring(ctx, p, r, stroke, width, fill) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, tau);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function marker(ctx, p, name, r, background, text) {
  ring(ctx, p, r, '#06191bdd', 1.2, background);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + (String(name).length > 1 ? 1.13 : 1.4) * r + 'px Arial';
  ctx.fillStyle = text;
  ctx.fillText(String(name), p.x, p.y + 0.5);
}
function line(ctx, a, b, width, color, dashes = []) {
  if (a.distance < 0.06 || b.distance < 0.06) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.setLineDash(dashes);
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.setLineDash([]);
}
function drawAim(ctx, lens, data) {
  const { physics, aim, assist, hand } = data;
  if (hand === 'kitchen') {
    const a = lens.screen(-TABLE.halfW, 0, TABLE.headString),
      b = lens.screen(TABLE.halfW, 0, TABLE.headString);
    line(ctx, a, b, 1.5, '#ffdf95c9', [8, 5]);
  }
  const guide = aimLine(physics, aim, assist);
  if (!guide) return;
  const a = point(lens, guide.from),
    b = point(lens, guide.point);
  const width = Math.min(3, Math.max(1.65, a.radius * 0.22));
  if (guide.length > 0.11) {
    line(ctx, a, b, width + 1.5, '#06262999', [0.01, width * 3]);
    line(ctx, a, b, width, '#fffef4', [0.01, width * 3]);
  }
  if (b.distance > 0.06)
    ring(ctx, b, Math.max(3.5, b.radius), guide.target ? gold : '#fff9edce', 1.6, '#effff323');
  if (guide.tangent) line(ctx, b, point(lens, guide.tangent), 2.2, '#adfff5', [4, 4]);
  if (hand) {
    const cue = point(lens, [physics.cue.x, physics.cue.z]);
    if (cue.distance > 0) ring(ctx, cue, Math.max(7, cue.radius + 4), '#ffdc92c2', 1.5);
  }
}
function labels(ctx, lens, data) {
  const wide = lens.w > 580;
  const isTop = lens.pose.pitch > 1.28;
  // Preserve true silhouettes in the rack. Label separated balls at
  // overhead scale and keep the intended first contact easy to find.
  const projected = [];
  for (const b of data.pose) {
    if (!b.visible || b.y < R * 0.9 || !b.id) continue;
    const p = lens.screen(b.x, b.y, b.z);
    if (p.distance < 0.05) continue;
    projected.push({ ...p, id: b.id });
  }
  const wanted = data.call?.ball ?? data.target;
  const size = wide ? 9.7 : 8.1;
  for (const p of projected) {
    if (!isTop || (!data.moving && p.id === wanted)) continue;
    const tooClose = projected.some(
      (other) => other !== p && Math.hypot(other.x - p.x, other.y - p.y) < size * 1.85,
    );
    if (tooClose) continue;
    marker(ctx, p, p.id, size, '#fffbee', '#201a17');
    ring(ctx, p, size - 1, COLORS[p.id], 2);
  }
  if (!data.moving) {
    const active = projected.find((p) => p.id === wanted);
    if (active && active.x >= 0 && active.x <= lens.w && active.y >= 0 && active.y <= lens.h) {
      const r = Math.max(5, active.radius);
      ring(ctx, active, r + 2, gold, 1.65);
      const pin = { x: active.x, y: active.y - r - 16 };
      if (pin.y < 14) pin.y = active.y + r + 16;
      if (
        data.call &&
        POCKETS.some((p) => {
          const pos = point(lens, pocketCenter(p.index), 0.065);
          return (
            pos.distance > 0.13 && Math.hypot(pos.x - pin.x, pos.y - pin.y) < Math.max(pos.radius * 2 + 15, 28)
          );
        })
      ) {
        pin.x += active.x > lens.w / 2 ? -r - 17 : r + 17;
        pin.y = active.y;
      }
      const u = Math.atan2(pin.y - active.y, pin.x - active.x);
      line(
        ctx,
        { ...pin, distance: 1 },
        { x: active.x + (r + 2) * Math.cos(u), y: active.y + (r + 2) * Math.sin(u), distance: 1 },
        1,
        gold,
      );
      marker(ctx, pin, active.id, 10.2, gold, '#31220b');
    }
    if (data.call) {
      for (const pocket of POCKETS) {
        const pos = pocketCenter(pocket.index);
        const p = point(lens, pos, 0.065);
        if (p.distance < 0.13 || p.x < 0 || p.x > lens.w || p.y < 0 || p.y > lens.h) continue;
        const selected = pocket.index === data.call.pocket;
        const outer = lens.screen(pos[0] * 1.23, 0.074, pos[1] * 1.11);
        const dx = outer.x - p.x,
          dy = outer.y - p.y;
        const d = (Math.max(p.radius * 1.9, 6) + 12) / Math.max(0.1, Math.hypot(dx, dy));
        const label = {
          distance: 1,
          x: Math.max(12, Math.min(lens.w - 12, p.x + dx * d)),
          y: Math.max(12, Math.min(lens.h - 12, p.y + dy * d)),
        };
        if (selected) ring(ctx, p, Math.max(6, p.radius * 1.9), gold, 2);
        line(ctx, p, label, 1, selected ? gold : '#fff9');
        marker(
          ctx,
          label,
          letter(pocket.index),
          selected ? 11 : 9,
          selected ? gold : '#102522ed',
          selected ? '#231903' : '#ffefca',
        );
      }
    }
  }
}
export function drawInk(ctx, lens, data, effects) {
  if (data.phase === 'title') return;
  ctx.save();
  if (!data.replay) {
    if (!data.moving && data.phase === 'game' && !data.waiting) drawAim(ctx, lens, data);
    labels(ctx, lens, data);
  }
  for (const e of effects) {
    if (data.reduced) break;
    const p = lens.screen(e.x, R, e.z);
    if (p.distance <= 0) continue;
    const t = e.age / e.life;
    const color = e.scratch ? '#ff856b' : e.pot ? gold : '#fffdeb';
    const radius = Math.min(110, Math.max(p.radius * 2, e.pot ? 22 : 9));
    ctx.globalAlpha = Math.max(0, 1 - t) ** 1.45;
    ring(ctx, p, radius * (0.55 + 1.48 * Math.sqrt(t)), color, e.pot ? 2.5 : 1.3);
    if (e.pot) {
      ring(ctx, p, radius * (0.13 + 1.25 * t), color, 1.4);
      for (let i = 0; i < 21; i++) {
        const a = (tau * i) / 21;
        const dist = radius * (0.43 + (1.9 + (i % 4) * 0.58) * t);
        const dx = Math.cos(a),
          dy = Math.sin(a);
        const x = p.x + dx * dist,
          y = p.y + dy * dist + radius * t * t;
        const length = radius * 0.29 * (1 - t);
        line(
          ctx,
          { x, y, distance: 1 },
          { x: x + dx * length, y: y + dy * length, distance: 1 },
          i % 3 ? 2 : 3,
          color,
        );
      }
    }
  }
  ctx.restore();
}
