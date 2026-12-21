import { SPEC, HALF, BALL_R, PIN_COM } from './physics.js?v=20261220';

// Draw in lane coordinates so that the same line, contact flash and pin
// fragments track the camera in both renderers and in instant replay.
export class Ink {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.notes = [];
    this.reset();
  }
  resize(w, h, r) {
    this.canvas.width = Math.round(w * r);
    this.canvas.height = Math.round(h * r);
    this.ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  reset() {
    this.notes.length = 0;
    this.time = 0;
  }
  emit(p, kind, id = 0) {
    if (this.notes.length >= 16) return;
    this.notes.push({
      x: p.x,
      y: p.y ?? PIN_COM,
      z: p.z,
      age: 0,
      kind,
      id,
      life: kind === 'prize' ? 1.06 : kind === 'impact' ? 0.39 : 0.48,
    });
  }
  advance(dt) {
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i];
      n.age += dt;
      if (n.age > n.life) this.notes.splice(i, 1);
    }
  }
  draw(data, rig, gesture, aim, trail, software) {
    const { ctx: c } = this;
    const { w, h } = rig;
    const offset = data.lane * SPEC.lanePitch;
    const { state, opts, reduced, replay } = data;
    c.clearRect(0, 0, w, h);
    if (software) software.draw(data, rig, c);
    c.save();
    c.lineJoin = c.lineCap = 'round';
    if (state === 'ready' && !replay) {
      const dx = Math.tan(aim);
      const dist = opts.assist ? 5.1 : 2.5;
      const target = Math.min(dist, dx ? (Math.sign(dx) * HALF - data.x) / dx : Infinity);
      const a = rig.project(offset + data.x, 0.004, 0.1);
      const b = rig.project(offset + data.x + dx * target, 0.004, 0.1 - target);
      const ball = rig.project(offset + data.x, BALL_R + 0.003, 0.1);
      const start = (a.y - ball.y + ball.scale * BALL_R * 1.13) / (a.y - b.y);
      c.beginPath();
      c.moveTo(a.x + (b.x - a.x) * start, a.y + (b.y - a.y) * start);
      c.lineTo(b.x, b.y);
      c.strokeStyle = '#11295382';
      c.lineWidth = 5;
      c.stroke();
      c.setLineDash([7, 6]);
      c.lineWidth = 2.5;
      c.strokeStyle = '#affff4';
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#0f4058';
      c.strokeStyle = '#abfff6';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(b.x, b.y, Math.max(5, b.scale * 0.048), 3, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    if (state === 'rolling' && !replay && !reduced && trail.length > 2 && !data.pose[0].down) {
      const p = data.pose[0];
      const stop = trail.length - 4;
      const origin = rig.project(offset + p.x, p.y, p.z);
      for (let i = Math.max(1, stop - 13); i < stop; i++) {
        const sample = trail[i],
          last = trail[i - 1];
        if (sample.z < -17.85 || sample.z >= rig.eye[2] - 0.07) continue;
        const a = rig.project(offset + last.x, 0.015, last.z),
          b = rig.project(offset + sample.x, 0.015, sample.z);
        if (b.y > h + 12 || Math.hypot(origin.x - b.x, origin.y - b.y) < origin.scale * BALL_R * 1.1) continue;
        const t = 1 - (stop - i) / 14;
        c.globalAlpha = t * 0.82;
        c.lineWidth = 1.6 + t * 2;
        c.strokeStyle = '#ffefc2';
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (!reduced) {
      for (const n of this.notes) {
        const f = n.age / n.life;
        const p = rig.project(n.x + offset, n.y, n.z);
        if (n.kind === 'prize') {
          const colors = ['#8bffed', '#ffac61', '#fff8c7', '#ff6745'];
          for (let i = 0; i < 72; i++) {
            const side = i % 2;
            const angle = 0.54 + (0.91 * ((i * 13) % 37)) / 37;
            const s = 0.36 + ((i * 11) % 43) / 58;
            const x = w * (side ? 1 - s * f * Math.cos(angle) : s * f * Math.cos(angle));
            const y = h * (0.8 - 2.4 * s * f * Math.sin(angle) + 1.53 * f * f);
            const width = Math.max(1.5, Math.min(w, h) / 120);
            c.save();
            c.translate(x, y);
            c.rotate(i + f * (6 + (i % 8)));
            c.globalAlpha = Math.min(1, 3.5 * (1 - f));
            c.fillStyle = colors[(i >> 1) % 4];
            c.fillRect(-width * 0.5, -width, width * Math.cos(i + 14 * f), width * 2.2);
            c.restore();
          }
          continue;
        }
        if (p.depth < 0.04) continue;
        const big = n.kind === 'impact';
        const k = Math.min(w * 0.33, p.scale * (big ? 0.41 : 0.166));
        c.save();
        c.translate(p.x, p.y);
        c.globalAlpha = (1 - f) ** 1.48;
        c.lineWidth = big ? 3.8 : 1.8;
        c.strokeStyle = big ? '#ffe39b' : '#a4fff3';
        c.beginPath();
        c.arc(0, 0, k * (1 - (1 - f) ** 2), 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = '#fff3bf';
        c.lineWidth = 1.6;
        for (let i = 0; i < (big ? 17 : 5); i++) {
          const a = i * 2.4 + n.id;
          const d = k * (0.55 + (0.47 * (i % 5)) / 4) * (f * 1.5);
          const x = Math.sin(a),
            y = Math.cos(a) * 0.86;
          const fall = k * (f * f - 0.48 * f);
          c.beginPath();
          c.moveTo(d * x, d * y + fall);
          c.lineTo((d + k * 0.13) * x, (d + k * 0.13) * y + fall);
          c.stroke();
        }
        c.restore();
      }
    }
    if (gesture) {
      const tips = gesture.samples,
        tip = tips.at(-1);
      c.beginPath();
      c.moveTo(tips[0].x, tips[0].y);
      for (const p of tips) c.lineTo(p.x, p.y);
      c.strokeStyle = '#072238a3';
      c.lineWidth = 10;
      c.stroke();
      c.strokeStyle = '#63fff5';
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = '#fffceb';
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(tip.x, tip.y, 12, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
}
