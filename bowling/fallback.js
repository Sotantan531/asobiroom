import { SPEC, HALF, BALLS, BALL_R, PIN_PROFILE, PIN_COM, DECK_END } from './physics.js?v=20261220';
import { ballPosition } from './camera.js?v=20261220';
import { Ambient } from './ambient.js?v=20261220';

// Canvas 2D projection of the same poses when WebGL 2 or Three is
// unavailable. Input, pinfall, scores and replay are shared.
const tau = Math.PI * 2;
export class LaneDiagram {
  render(data, rig, dt) {
    if (this.ambient?.ids.length !== data.ids.length) this.ambient = new Ambient(data.ids);
    return this.ambient.update(data, dt);
  }
  draw(d, rig, c) {
    c.save();
    const { w, h } = rig;
    const project = (x, y, z) => rig.project(x, y, z);
    const offset = d.lane * SPEC.lanePitch;
    const far = DECK_END - 0.62,
      near = rig.eye[2] - 0.04;
    const poly = (color, ...points) => {
      c.beginPath();
      c.moveTo(points[0].x, points[0].y);
      for (const p of points.slice(1)) c.lineTo(p.x, p.y);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    };
    const stripe = (x1, x2, color, from = DECK_END, to = near, y = 0) => {
      if (from >= near) return;
      poly(color, project(x1, y, from), project(x2, y, from), project(x2, y, to), project(x1, y, to));
    };
    const circle = (p, r, color, aspect = 1) => {
      c.beginPath();
      c.ellipse(p.x, p.y, r, r * aspect, 0, 0, tau);
      c.fillStyle = color;
      c.fill();
    };
    const pin = (x, y, z, q) => {
      const p = project(x, y, z);
      if (p.depth < 0.02 || p.x < -p.scale || p.x > w + p.scale) return;
      const s = p.scale;
      const shadow = project(x, 0.002, z);
      if (y < 0.4 && z >= DECK_END) circle(shadow, s * 0.063, '#451f254f', 0.35);
      c.save();
      c.translate(p.x, p.y);
      c.scale(s, s);
      if (q) {
        const { qx: a, qy: b, qz: f, qw: e } = q;
        const t = project(
          x + 0.19 * (a * b - e * f),
          y + 0.095 * (1 - 2 * (a * a + f * f)),
          z + 0.19 * (b * f + e * a),
        );
        c.rotate(Math.atan2(t.x - p.x, p.y - t.y));
        c.scale(1, Math.max(0.28, Math.min(1.12, Math.hypot(t.x - p.x, t.y - p.y) / (0.095 * s))));
      }
      c.beginPath();
      for (const [r, v] of PIN_PROFILE) c.lineTo(r, PIN_COM - v);
      for (let i = PIN_PROFILE.length - 1; i >= 0; i--) c.lineTo(-PIN_PROFILE[i][0], PIN_COM - PIN_PROFILE[i][1]);
      c.closePath();
      const fill = c.createLinearGradient(-0.06, 0, 0.06, 0);
      fill.addColorStop(0, '#9abeee');
      fill.addColorStop(0.36, '#fff');
      fill.addColorStop(0.61, '#fffbee');
      fill.addColorStop(1, '#c4ac9b');
      c.fillStyle = fill;
      c.fill();
      c.clip();
      c.fillStyle = '#df2648';
      for (const y of [0.245, 0.275]) c.fillRect(-0.05, PIN_COM - y - 0.016, 0.1, 0.016);
      c.restore();
    };
    const ball = (x, y, z, weight, q = {}) => {
      const p = project(x, y, z);
      if (p.depth < 0.05) return;
      const r = BALL_R * p.scale,
        m = BALLS[weight];
      circle(project(x, 0.002, z), r * 0.94, '#551c2a5c', 0.28);
      const g = c.createRadialGradient(p.x - r * 0.34, p.y - r * 0.52, 0, p.x, p.y, r);
      [
        [0, '#fff'],
        [0.105, m.color],
        [0.52, m.dark],
        [0.58, m.color],
        [0.94, m.dark],
        [1, m.color],
      ].forEach(([t, col]) => g.addColorStop(t, col));
      circle(p, r, g);
      c.save();
      c.translate(p.x, p.y);
      c.scale(r, r);
      c.rotate((q.qz || 0) * 2 - 0.4);
      const f = 1 - 2 * ((q.qx || 0) ** 2 + (q.qy || 0) ** 2);
      if (f > 0.03)
        for (const [x, y] of [
          [-0.18, -0.41],
          [0.17, -0.41],
          [0.014, 0.123],
        ])
          circle({ x, y: y * f + Math.sin(q.roll || q.qx || 0) * 0.61 }, 0.118, '#11112c', f);
      c.restore();
    };
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#081027');
    bg.addColorStop(0.44, '#183461');
    bg.addColorStop(0.45, '#0b192f');
    bg.addColorStop(1, '#385171');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const wood = c.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#a86b49');
    wood.addColorStop(0.51, '#c99363');
    wood.addColorStop(0.84, '#ffe0a3');
    wood.addColorStop(1, '#d69661');
    for (const [n, id] of d.ids.entries()) {
      const cx = SPEC.lanePitch * id;
      const left = cx - HALF,
        right = cx + HALF;
      const a = project(cx, 0.95, far);
      poly(
        '#060e21',
        project(left - 0.17, 0, far),
        project(right + 0.17, 0, far),
        project(right + 0.17, 0.71, far),
        project(left - 0.17, 0.71, far),
      );
      c.fillStyle = id === d.lane ? '#ffe09d' : '#74fff0';
      c.font = 'italic 950 ' + Math.max(8, a.scale * 0.4) + 'px system-ui';
      c.textAlign = 'center';
      c.fillText(String(n + 1).padStart(2, '0'), a.x, a.y);
      stripe(left - 0.214, right + 0.214, '#172642');
      stripe(left, right, wood);
      for (const side of [-1, 1]) {
        const x = cx + side * (HALF + 0.245);
        stripe(x - 0.016, x + 0.016, id === d.lane && d.opts.bumpers ? '#ff8445' : '#5fd9eb');
        const top = cx + side * 0.61;
        stripe(top - 0.012, top + 0.012, '#65bff4', far, near, 1.56);
      }
      for (let i = 0; i < 39; i += 2)
        stripe(left + (2 * HALF * i) / 39, left + (2 * HALF * (i + 1)) / 39, '#7f3a201a');
      if (near > 0) stripe(left, right, '#663433', 0, 0.016);
      if (d.oil && id === d.lane) stripe(left, right, '#10dcfa7a', -d.oilLength, Math.min(0, near));
      if (id !== d.lane) {
        const bay = this.ambient.bays[n];
        for (const s of this.ambient.spots) {
          if (!bay.moving || bay.age < 2.55 + 0.25 * bay.seeds[s.id - 1] || bay.age > 5.5)
            pin(cx + s.x, PIN_COM, s.z);
        }
        if (bay.moving && bay.age < 2.72) ball(cx + bay.x, BALL_R, 0.1 - 7.2 * bay.age, 13);
      }
    }
    if (d.state === 'menu') {
      for (const [x, z] of [
        [0.006, -0.206],
        [-0.161, 0.046],
        [0.166, 0.113],
      ])
        pin(x, PIN_COM, z);
    } else {
      const shapes = d.pose
        .slice(1)
        .filter((p) => p.visible && p.y > -0.31)
        .sort((a, b) => a.z - b.z);
      for (const p of shapes) pin(offset + p.x, p.y, p.z, p);
    }
    if (d.state === 'returning' && !d.replay) {
      const hole = project(0.95, 0.29, 1.7);
      circle(hole, 0.21 * hole.scale, '#182742');
      circle(hole, 0.16 * hole.scale, '#65cbe8');
      circle(hole, 0.153 * hole.scale, '#050e23');
      for (const x of [0.873, 1.027]) stripe(x - 0.012, x + 0.012, '#b3d8ff', 1.7, 3.35, 0.2);
    }
    const b = ballPosition(d);
    if (b && b.z > far && b.y > -0.1) ball(b.x + (d.state === 'returning' ? 0 : offset), b.y, b.z, d.weight, b);
    if (d.state === 'machine') {
      const { sweepZ: z, sweepY: y } = d.machine;
      stripe(offset - 0.66, offset + 0.66, '#ff9b61', z - 0.035, z + 0.035, y);
    }
    c.restore();
  }
}
