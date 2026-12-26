import { Puck, boards, BORDER, GOAL, atX, atZ, RAIL_Y, RALLY, GOAL_SCORE } from '../sim/puck';
import { Volcanic, paint, type MiniContext } from './base';
import { Batch, Skin, v, iron, brass, copper, medallion, belt, axisY } from './models';
import { Tags } from './tags';

function rink() {
  const b = new Batch(604);
  b.box(v(0, -0.73), 10.92, 1.34, 10.92, iron, Skin.Crags, 0.155, Math.PI / 4);
  b.box(v(0, -0.184), 10.74, 0.239, 10.74, copper, Skin.Steel, 0.034, Math.PI / 4);
  b.box(v(0, -0.071), 10.25, 0.123, 10.25, brass, Skin.Steel, 0.029, Math.PI / 4);
  for (let n = 0; n < 16; n++) {
    const o = boards[0],
      u = (n - 7.5) * 0.61;
    b.box(
      v(atX(o, u), -0.046, atZ(o, u)),
      0.613,
      0.095,
      9.75,
      n % 2 ? 0x296d81 : 0x23647d,
      Skin.Grit,
      0.007,
      Math.PI / 4,
    );
  }
  for (const a of [-1, 1]) b.box(v(0, 0.013), 0.058, 0.024, 9.71, 0xffe8be, Skin.Grit, 0, a * Math.PI * 0.25);
  belt(b, v(), 1.548, 0.036, 0xfff2b9, 0.044);
  belt(b, v(), 1.32, 0.036, 0xffcc36, 0.02);
  medallion(b, v(0, 0.034), 0.91, 0x193753, false);
  for (const q of boards) {
    const p = (h: number, u: number, y: number) => v(atX(q, h, u), y, atZ(q, h, u));
    for (const sign of [-1, 1]) {
      const near = GOAL * sign,
        far = BORDER * sign;
      b.beam(p(BORDER, near, 0.194), p(BORDER, far, 0.194), 0.241, 0.374, iron, Skin.Steel, 0.037);
      b.beam(p(BORDER, near, 0.42), p(BORDER, far, 0.42), 0.268, 0.093, brass, Skin.Steel, 0.029);
      b.rod(p(BORDER, near, 0), p(BORDER, near, 0.66), 0.151, copper, Skin.Steel, 8);
      b.ball(p(BORDER, near, 0.718), 0.146, 0.16, 0.156, 0xffbe39, Skin.Melt, 8, 5);
    }
  }
  return b;
}

function mouth(color: number) {
  const b = new Batch();
  b.box(v(0, 0.042), GOAL * 2, 0.076, 0.337, color, Skin.Melt, 0.026);
  b.box(v(0, -0.157, 0.41), GOAL * 2, 0.46, 0.747, color, Skin.Steel, 0.062);
  for (const x of [-2, -1, 0, 1, 2]) b.box(v(x, 0.085, 0.27), 0.041, 0.02, 0.461, brass, Skin.Steel);
  return b;
}
function bat(i: number) {
  const b = new Batch();
  b.rod(v(), v(0, 0.226), 0.524, iron, Skin.Steel, 18, 0.489);
  b.rod(v(0, 0.227), v(0, 0.33), 0.491, paint[i], Skin.Melt, 18, 0.479);
  b.ring(v(0, 0.329), 0.467, 0.034, brass, Skin.Steel, 18);
  b.rod(v(0, 0.318), v(0, 0.641), 0.21, paint[i], Skin.Grit, 10, 0.137);
  b.ball(v(0, 0.64), 0.204, 0.169, 0.206, paint[i], Skin.Steel, 10, 6);
  return b;
}
function disc(gold = false) {
  const b = new Batch();
  b.rod(v(), v(0, 0.228), 0.294, gold ? 0xe89600 : 0x242039, Skin.Steel, 17);
  b.ring(v(0, 0.111), 0.291, 0.029, gold ? 0xfffd42 : 0x61f1ff, Skin.Melt, 17);
  medallion(b, v(0, 0.241), 0.274, gold ? 0xffc716 : 0x1f4468, false);
  b.ring(v(0, 0.259), 0.279, 0.018, brass, Skin.Steel, 18, axisY);
  return b;
}
export class PuckView extends Volcanic<Puck> {
  private gates;
  private pads;
  private disk;
  private gold;
  private walls;
  private signs;
  constructor(ctx: MiniContext) {
    super(ctx, 'steps', 11, true);
    this.labels.root.classList.add('volcano-pad');
    rink().mesh(this.root, this.material);
    this.pads = this.actors.map((_a, i) => bat(i).mesh(this.root, this.material));
    this.gates = this.actors.map((_a, i) => mouth(paint[i]).mesh(this.root, this.material));
    const panel = new Batch();
    panel.box(v(0, 0.18), GOAL * 2, 0.388, 0.31, brass, Skin.Steel, 0.04);
    this.walls = boards.map((q) => {
      const m = panel.mesh(this.root, this.material);
      m.position.set(atX(q, BORDER), 0, atZ(q, BORDER));
      m.rotation.y = Math.atan2(q.x, q.z);
      return m;
    });
    this.disk = disc().mesh(this.root, this.material);
    this.gold = disc(true).mesh(this.root, this.material);
    this.signs = new Tags(this);
  }
  protected present(s: Puck) {
    const t = s.time,
      b = s.puck,
      shared = this.panels.length > 1;
    this.cameraTo(v(0, 17.71, 11.22), v(0, 0.3, shared ? 1.23 : 0.26), 16.67, shared ? 17.48 : 16.14, t);
    this.disk.visible = !s.golden;
    this.gold.visible = s.golden;
    const disk = s.golden ? this.gold : this.disk;
    disk.position.set(b.x, 0.063, b.z);
    disk.rotation.y = t * 9.21;
    if (s.golden) {
      this.spray.add(b.x, 0.283, b.z, 1.43, 1.21, 0xffca09, 0.93, 2, t);
      for (let j = 0; j < 5; j++) {
        const a = t * 4.85 + j * 1.2566;
        this.spray.add(
          b.x + 0.46 * Math.cos(a),
          0.278,
          b.z + 0.46 * Math.sin(a),
          0.143,
          0.241,
          0xfff67e,
          0.94,
          3,
          a,
        );
      }
    }
    if (!s.waiting) {
      // Keep the marker beyond the back rail. A puck can use the whole
      // diamond, including the narrow passage behind the upper defenders.
      const tall = this.camera.aspect < 0.66;
      const span = Math.max(16.67, this.camera.aspect * (shared ? 17.48 : 16.14));
      this.signs.add(
        tall ? 0 : -Math.min(9.86, 0.425 * span),
        0.19,
        tall ? -8.88 : -4.91,
        s.golden ? '金のパック ×2' : 'ラリー ' + s.rally + ' / ' + RALLY,
        s.golden ? 'gold' : '',
      );
    }
    for (let j = 0; j < 14; j++) {
      const u = j / 14;
      this.spray.add(
        b.x - u * b.vx * 0.139,
        0.161,
        b.z - u * b.vz * 0.139,
        0.56 * (1 - u),
        0.42 * (1 - u),
        s.golden ? 0xffbd1e : 0x68e3ff,
        0.86 * (1 - u),
      );
    }
    this.walls.forEach((w, k) => (w.visible = s.guards[k] === -1));
    for (const [i, m] of this.pads.entries()) {
      const goal = this.gates[i];
      m.visible = goal.visible = s.enabled[i];
      if (!m.visible) continue;
      const a = this.actors[i],
        p = s.people[i],
        q = boards[p.corner],
        extension = s.shoots(i);
      goal.position.set(atX(q, BORDER), 0, atZ(q, BORDER));
      goal.rotation.y = Math.atan2(q.x, q.z);
      m.position.set(atX(q, RAIL_Y - extension, p.u), 0.064, atZ(q, RAIL_Y - extension, p.u));
      const h = 5.074 - extension * 0.41;
      a.position(atX(q, h, p.u), 0.106, atZ(q, h, p.u), Math.atan2(-q.x, -q.z), 1.02, 0.04);
      const scored = s.waiting && s.lastGoal >= 0,
        action = s.frame - p.last < 26;
      a.setAction(
        scored && s.winner === i
          ? 'cheer'
          : scored && s.loser === i
            ? 'sad'
            : action
              ? 'punch'
              : Math.abs(p.speed) > 1
                ? 'run'
                : 'idle',
        t,
        1,
        action ? (s.frame - p.last) / 60 : undefined,
      );
      a.label(this.labels, 1.89);
      if (extension > 0) this.spray.add(m.position.x, 0.42, m.position.z, 1.63, 1.41, 0xffee26, 0.86, 2);
      this.slots
        .get(i)
        ?.info(p.score + '点', p.cool ? '準備中' : s.golden ? '2倍！' : 'スマッシュ', p.cool ? '' : 'gold')
        .gauge(1 - p.cool / 39, '#ffcb04');
    }
    if (s.waiting)
      this.signs.add(
        0,
        0.94,
        -0.04,
        s.lastGoal < 0
          ? 'サーブ'
          : s.winner < 0
            ? s.loser + 1 + 'P 失点！'
            : s.winner +
              1 +
              'P ' +
              (s.goldGoal ? '金ゴール！' : 'ゴール！') +
              ' +' +
              GOAL_SCORE * (s.goldGoal ? 2 : 1),
        'gold',
      );
    this.signs.flush();
    this.burst(s);
  }
}
