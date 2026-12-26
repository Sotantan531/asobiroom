import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  dark,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  axisZ,
  clamp,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Volley, limitX } from '../rules/volley';
import { pennants, post, bush, hibiscus } from '../../feature/stage/island';

function beachBall(b: Batch, tint: number) {
  // Six independently curved vinyl panels, recessed seams and a small valve.
  const shell = (a: number, w: number, r = 0.262) => {
    const h = (w - 0.5) * Math.PI;
    return v(Math.sin(a) * Math.cos(h) * r, Math.sin(h) * r, Math.cos(a) * Math.cos(h) * r);
  };
  for (let j = 0; j < 6; j++) {
    const c = [cream, tint, cream, tint, cream, tint][j];
    b.grid(
      8,
      13,
      c,
      Skin.Plain,
      (u, w) => shell(((u + j) * tau) / 6, w, 0.256 + 0.012 * Math.sin(u * Math.PI)),
      (u, w) => 0.846 + 0.243 * w + 0.089 * Math.sin(u * Math.PI),
    );
    b.sweep(
      Array.from({ length: 14 }, (_, k) => shell((j * tau) / 6, k / 13, 0.256)),
      0.007,
      0xb46d28,
      Skin.Plain,
      4,
    );
  }
  b.ball(v(0, 0.256, 0), 0.063, 0.009, 0.063, cream, Skin.Plain, 11, 4);
  b.ball(v(0.014, 0.267, 0), 0.019, 0.007, 0.019, ink, Skin.Plain, 9, 4);
  for (let j = 0; j < 2; j++) b.seal(v(0, 0, j ? 0.265 : -0.265), 0.082, 5, axisX, axisY, brass);
}
function net(b: Batch) {
  for (const side of [-1, 1]) {
    post(b, v(side * 5.818, -0.269, -2.443), 2.892, 0.081, 2);
    b.rod(
      v(side * 5.818, 0, -2.443),
      v(side * 5.818, 1.754, -2.443),
      0.132,
      side > 0 ? paint[1] : paint[0],
      Skin.Cloth,
      12,
    );
    b.ball(v(side * 5.818, 2.618, -2.443), 0.123, 0.109, 0.121, brass, Skin.Steel);
    b.rod(v(side * 5.818, 2.541, -2.443), v(side * 6.886, 0.131, -0.297), 0.023, 0xfea026, Skin.Rope);
    bush(b, v(side * 6.274, 0.081, -0.114), 1.226, 11);
    hibiscus(b, v(side * 6.309, 0.536, 0.218), 0.257, 0xff3d23);
  }
  for (let k = 0; k <= 40; k++) {
    const x = (k / 40 - 0.5) * 11.521,
      dy = 0.218 * (x / 5.8) ** 2;
    b.rod(v(x, 1.216 + dy, -2.418), v(x, 2.184 + dy, -2.418), 0.012, ink, Skin.Rope, 4);
  }
  for (let j = 0; j <= 4; j++) {
    const edge = j === 0 || j === 4;
    b.sweep(
      Array.from({ length: 27 }, (_, k) => {
        const x = (k / 26 - 0.5) * 11.544;
        return v(x, 1.216 + j * 0.242 + 0.218 * (x / 5.8) ** 2, -2.416);
      }),
      edge ? 0.037 : 0.014,
      edge ? cream : ink,
      Skin.Rope,
      5,
    );
  }
  pennants(
    b,
    v(-5.781, 1.21, -2.418),
    v(5.781, 1.21, -2.418),
    0.18,
    22,
    [0xf82e21, cream, brass, 0x12a8ed],
    0.22,
  );
}
function sideline(b: Batch, tint: number, trim: number) {
  b.box(v(0, 0.004, 0), 2.743, 0.021, 1.761, 0xffcf83, Skin.Sand);
  for (const side of [-1, 1]) {
    b.rod(v(side * 1.306, 0.031, -0.871), v(side * 1.306, 0.031, 0.894), 0.027, tint, Skin.Rope);
    b.rod(v(-1.314, 0.042, side * 0.811), v(1.314, 0.042, side * 0.811), 0.036, tint, Skin.Rope);
    b.rod(v(side * 1.366, -0.029, -0.786), v(side * 1.366, 0.766, -0.786), 0.033, 0xb3561e, Skin.Wood, 7);
    b.quad(
      v(side * 1.372, 0.743, -0.786),
      v(side * 1.049, 0.657, -0.786),
      v(side * 1.129, 0.517, -0.786),
      v(side * 1.372, 0.551, -0.786),
      tint,
      Skin.Cloth,
    );
  }
  b.ring(v(0, 0.024, 0), 0.547, 0.014, trim, Skin.Rope, 22);
  b.seal(v(0, 0.028, 0), 0.443, 8, axisX, axisZ, tint);
}
export class VolleyView extends BeachStage<Volley> {
  private readonly lanes = set4((i) => this.part((b) => sideline(b, paint[i], dark[i])));
  private readonly balls = set4((i) => this.part((b) => beachBall(b, paint[i])));
  private readonly targets = [0xffc41b, 0xf93621].map((c, k) =>
    this.repeats(
      4,
      (b) => {
        b.ring(v(), 0.329, 0.057, c, Skin.Melt, 24, axisZ);
        b.ring(v(), 0.277, 0.023, cream, Skin.Melt, 24, axisZ);
        b.seal(v(0, 0, 0.006), 0.194, 5, axisX, axisY, c);
        if (k)
          for (const side of [-1, 1])
            b.rod(v(0.115 * side, -0.459, 0), v(0, -0.376, 0), 0.033, cream, Skin.Melt, 6);
      },
      false,
    ),
  );
  private readonly dropzone = this.repeats(
    4,
    (b) => {
      b.ring(v(), 0.148, 0.029, 0xff8d00, Skin.Melt, 19);
      b.ring(v(), 0.114, 0.014, cream, Skin.Melt, 19);
      b.seal(v(0, 0.008, 0), 0.092, 5, axisX, v(0, 0, -1), brass);
    },
    false,
  );
  private readonly step = this.repeats(
    4,
    (b) => {
      for (let j = 0; j < 2; j++) {
        const x = j * 0.108;
        b.sweep(
          [v(x - 0.066, -0.094, 0.018), v(x + 0.033, 0, 0.018), v(x - 0.066, 0.094, 0.018)],
          0.029,
          0xffcc22,
          Skin.Melt,
          5,
        );
      }
    },
    false,
  );
  private readonly arc = this.repeats(
    12,
    (b) => b.ball(v(), 0.033, 0.033, 0.033, cream, Skin.Melt, 6, 4),
    false,
  );
  constructor(ctx: MiniContext) {
    super(ctx, 56, 'beach');
    this.part(net);
  }
  protected renderGame(s: Volley) {
    // Leave room above the highest spike for the shared match clock.
    this.frameView(
      this.hud.shared ? 12.921 : 12.384,
      this.hud.shared ? 3.933 : 3.17,
      this.hud.shared ? 2.11 : 2.232,
      0.321,
      0.014,
      37.147,
    );
    this.dropzone.clear();
    for (const t of this.targets) t.clear();
    this.step.clear();
    this.arc.clear();
    for (const i of seats) {
      const p = s.crew[i],
        lane = this.lanes[i],
        ball = this.balls[i],
        center = s.spots[i] * 2.817;
      lane.visible = ball.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const x = p.x + center,
        bx = p.ball + center;
      lane.position.set(center, 0, 0);
      const missed = s.frame - p.drop < 37,
        win = s.frame - p.last < 17,
        strike = s.frame - p.swing <= 10;
      const goal = s.goal(i);
      const bonus = s.frame - p.through < 27;
      if (bonus) {
        const prev = s.aimAt(p.series - 1);
        this.glitter(center + prev.x, prev.y, 0.14, s.time, 0.674);
      }
      if (!missed)
        this.targets[Number(goal.high)].add(
          center + goal.x,
          goal.y,
          -0.119,
          0.911 + 0.062 * Math.sin(s.time * 8.26),
        );
      const jumping = p.height > 0.018,
        run = Math.abs(p.vx) > 0.018;
      const actor = this.actor(
        s,
        i,
        x,
        0.073 + p.height,
        -0.047,
        0.831,
        missed ? 'sad' : strike ? 'cheer' : jumping ? 'jump' : run ? 'run' : 'idle',
        '-',
        p.vx * 6.89,
        0.062,
      );
      if (strike) actor.hero.pose('cheer', 0.232 + (s.frame - p.swing) / 39);
      else if (jumping) actor.hero.pose('jump', (s.frame - p.jump) / 71);
      // Keep the player badge off the ball trajectory.
      const tag = v(center, 0.071, 1.154).project(this.camera);
      const result = missed ? 'もう一度！' : bonus ? '★ +' + p.gift : win ? '+' + p.bonus : p.combo + '連続';
      if (!this.hud.shared)
        this.hud.seat(i, result, (tag.x + 1) * 50, clamp((1 - tag.y) * 50 + 1.752, 59, 81.07));
      else if (s.players.length !== this.labels.local.length || !this.labels.local.includes(i))
        this.hud.badge(i + 1 + 'P', (tag.x + 1) * 50, 69.1, '', i);
      if (missed) {
        this.spray.burst(v(bx, 0.217, 0.17), (s.frame - p.drop) / 60, 0.363);
        ball.scale.setScalar(clamp(1 - (s.frame - p.drop - 11) / 24));
      } else ball.scale.setScalar(1);
      ball.position.set(bx, p.h + 0.035, 0.171);
      ball.rotation.set(s.time * 2.31, 0.101 * s.time, s.time * (p.dx * 74 + 0.522));
      if (!missed) {
        const prediction = s.estimate(i, 1.717);
        const dx = prediction.x - p.x;
        this.dropzone.add(center + prediction.x, 0.076, 0.523, 1.341 + 0.237 * Math.cos(12 * s.time));
        this.spray.add(bx, p.h, 0.153, 0.847, 0.847, dark[i], 0.636, 2);
        if (Math.abs(dx) > 0.387)
          this.step.add(x + Math.sign(dx) * 0.394, 0.297, 0.311, 1.084, dx < 0 ? Math.PI : 0);
        if (p.dy < 0) {
          for (let j = 1; j <= 3; j++) {
            const future = p.ball + p.dx * j * 2;
            const y = p.h + p.dy * j * 2;
            if (Math.abs(future) < limitX && y > 1.02)
              this.arc.add(center + future, y, 0.144, 1.363 - j * 0.198);
          }
        }
        if (p.dy < 0 && Math.abs(p.h - p.height - 1.717) < 0.576 && Math.abs(p.x - p.ball) < 0.601) {
          const r = 0.858 + 0.072 * Math.sin(18.81 * s.time);
          this.spray.add(bx, p.h, 0.129, r, r, 0xffdb15, 0.992, 2);
        }
      }
      if (win) {
        this.spray.burst(v(center + p.impactX, p.impactY, 0.367), (s.frame - p.last) / 60, 0.643);
        if (p.bonus >= 20) this.glitter(bx, p.h - 0.231, 0.156, s.time, 0.456);
      }
    }
    const p = s.crew[this.focusSeat];
    const good = s.frame - p.swing >= 19;

    const goal = s.goal(this.focusSeat);
    const tip = goal.x < 0 ? '◀ 左＋打つ' : '右＋打つ ▶';
    this.hud.meter(
      'レシーブ',
      clamp((s.frame - p.swing) / 19),
      !good ? '準備中' : p.launch ? 'OK' : (goal.high ? '赤は跳ぶ！ ' : '') + tip,
      good ? '#30ee64' : '#ffb437',
    );
    if (!this.hud.shared) this.hud.note('', 'gold');
    else this.hud.note(s.frame < 151 ? '星の方向＋打つ！ 赤はジャンプ' : '', 'gold', true);
  }
  protected override gauge(s: Volley, i: number) {
    const p = s.crew[i],
      goal = s.goal(i);
    return (
      s.scores[i] +
      '点　' +
      (s.frame - p.through < 23 ? '★ +' + p.gift : (goal.high ? '赤' : '') + (goal.x < 0 ? '◀ 左' : '右 ▶'))
    );
  }
}
