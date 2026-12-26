import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  dark,
  cream,
  brass,
  axisX,
  axisY,
  axisZ,
  type MiniContext,
  set4,
  clamp,
  seats,
} from './base';
import { Banana } from '../rules/banana';
import { Surf } from '../rules/surf';
import { buoy, swimRing } from './rides';
import { palm, bush, hibiscus, pennants, post } from '../../feature/stage/island';

function ride(b: Batch, tint: number, trim: number) {
  const profile = (u: number, w: number, off = 0) => {
    const a = tau * u,
      h = w * 2 - 1;
    const radius = 0.403 * Math.sqrt(Math.max(0, 1 - h * h * h * h)) * (1 - 0.064 * h);
    return v(
      Math.sin(a) * (radius + off),
      0.131 + 0.439 * h ** 4 + Math.cos(a) * (radius + off) * 0.897,
      h * 1.483,
    );
  };
  b.grid(
    22,
    32,
    0xffd915,
    Skin.Plain,
    (u, w) => profile(u, w),
    (u) => 0.862 + 0.233 * Math.cos(u * tau),
  );
  for (let k = 0; k < 6; k++)
    b.sweep(
      Array.from({ length: 25 }, (_, j) => profile(k / 6, j / 24)),
      0.013,
      0xff9e16,
      Skin.Cloth,
      5,
    );
  for (const side of [-1, 1]) {
    const x = 0.39 * side;
    b.ball(v(x, 0.066, -0.21), 0.157, 0.141, 0.993, tint, Skin.Plain, 14, 9);
    b.ball(v(x, 0.007, -0.271), 0.138, 0.161, 0.979, trim, Skin.Cloth, 12, 8);
  }
  for (let j = 0; j < 2; j++) {
    const w = 0.182 + j * 0.53;
    b.grid(24, 4, tint, Skin.Cloth, (u, z) => profile(u, w + z * 0.062, 0.009));
    for (const n of [w, w + 0.062])
      b.sweep(
        Array.from({ length: 25 }, (_, k) => profile(k / 24, n, 0.012)),
        0.019,
        cream,
        Skin.Rope,
        6,
      );
  }
  b.rod(v(0, 0.512, 1.368), v(0.113, 0.748, 1.641), 0.096, 0x573815, Skin.Leaf, 8, 0.052);
  b.rod(v(0, 0.516, -1.436), v(0, 0.584, -1.53), 0.051, 0x803617, Skin.Leaf);
  b.seal(v(0, 0.525, 1.511), 0.104, 5);
  b.ball(v(0, 0.477, -0.081), 0.357, 0.061, 0.341, trim, Skin.Cloth, 14, 7);
}
function board(b: Batch, tint: number, trim: number) {
  const profile = (u: number, w: number) => {
    const a = u * tau,
      d = w * 2 - 1;
    const width = 0.423 * Math.sin(Math.PI * w) ** 0.589 * (1 - 0.176 * d);
    return v(
      width * Math.sin(a),
      0.056 + 0.202 * Math.max(0, d) ** 3 + 0.111 * Math.max(0, -d) ** 4 + 0.061 * Math.cos(a),
      d * 1.342,
    );
  };
  b.grid(20, 24, tint, Skin.Plain, profile);
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 23 }, (_, j) => profile(side * 0.249, j / 22));
    b.sweep(edge, 0.026, cream, Skin.Plain, 6);
    b.sweep(
      Array.from({ length: 29 }, (_, j) => profile(side * 0.086, j / 28)),
      0.032,
      trim,
      Skin.Plain,
      7,
    );
    b.tri(v(side * 0.296, 0.054, -0.52), v(side * 0.247, -0.339, -0.879), v(side * 0.221, 0.044, -1), trim);
  }
  b.seal(v(0, 0.193, 0.846), 0.211, 5, axisX, v(0, 0.222, 1), brass);
}
function seashore(b: Batch) {
  for (const side of [-1, 1]) {
    const x = side * 8.172,
      z = -7.121;
    for (let j = 0; j < 5; j++) {
      const p = v(x + side * 1.234 * Math.cos(j * 3.49), -0.845, z - 1.213 * j);
      b.rock(p, 1.316, 2.31, 1.419, 0x825c47, Skin.Crags, 9, 0x688419);
      p.y = 1.342;
      bush(b, p, 1.734, 15);
      hibiscus(b, p.clone().add(v(-side * 0.641, 0.132, 0.747)), 0.246, 0xff5f1a);
      if (j % 3 === 0) palm(b, p, 4.746, -side * 0.405, 1.167, 1);
    }
    const a = v(6.49 * side, 2.966, -5.617),
      e = v(8.371 * side, 3.18, -8.881);
    post(b, v(a.x, -0.89, a.z), 4.05, 0.138);
    post(b, v(e.x, -0.89, e.z), 4.31, 0.117);
    pennants(b, a, e, 0.351, 7, [0xf43320, cream, 0xffcd17], 0.309);
  }
}
abstract class SeaSport<S extends Banana | Surf> extends BeachStage<S> {
  private readonly markers = this.repeats(31, (b) => buoy(b, 0xff481c));
  protected route(t: number, current: number, motion: number) {
    this.markers.clear();
    for (const side of [-1, 1])
      for (let k = 0; k < 10; k++) {
        const z = 5.311 - k * 1.683 - ((current + 1.683) % 1.683);
        const x = side * 5.831 + 0.313 * Math.sin(z * 0.427 + t) * motion;
        this.markers.add(x, 0.031 * Math.cos(t * 4 + k), z, 0.882, 0, 0.116 * Math.sin(t * 3.83 + k));
      }
  }
}
export class BananaView extends SeaSport<Banana> {
  private readonly boats = set4((i) => this.part((b) => ride(b, paint[i], dark[i])));
  private readonly buoys = this.repeats(8, (b) => swimRing(b), false);
  private readonly grips = set4((i) => {
    const tube = () => this.part((b) => b.rod(v(), v(0, 1, 0), 0.039, dark[i], Skin.Cloth, 8), false);
    return {
      left: this.actors[i].hero.root.getObjectByName('LHand')!,
      right: this.actors[i].hero.root.getObjectByName('RHand')!,
      bar: tube(),
      a: tube(),
      b: tube(),
    };
  });
  private readonly lines = this.repeats(
    4,
    (b) =>
      b.sweep(
        Array.from({ length: 19 }, (_, k) => v(0, -0.173 * Math.sin((Math.PI * k) / 18), k * 0.266)),
        0.026,
        0xfde57a,
        Skin.Rope,
        6,
      ),
    false,
  );
  constructor(ctx: MiniContext) {
    super(ctx, 12, 'water');
    this.part(seashore);
  }
  protected renderGame(s: Banana) {
    this.frameView(
      9.119,
      3.326,
      0.948,
      0.036,
      -0.082 + 0.066 * Math.sin(s.time * 0.721),
      37.876,
      0.007 * s.force,
    );
    this.sea.flow(s.time, -s.time * 4.674, 1.31);
    this.route(s.time, s.time * 3.79, s.force * 0.476);
    this.lines.clear();
    this.buoys.clear();
    for (const i of seats) {
      const p = s.crew[i],
        b = this.boats[i];
      b.visible = s.enabled[i];
      const grip = this.grips[i];
      grip.bar.visible = grip.a.visible = grip.b.visible = b.visible && p.fall < 0;
      if (!b.visible) continue;
      const fell = p.fall >= 0;
      const age = fell ? (s.frame - p.fall) / 60 : 0;
      const x = s.spots[i] * 2.473 + 0.081 * s.force;
      const y = 0.046 + 0.068 * Math.sin(s.time * 6.171 + 1.179 * i);
      const z = 0.286 + 0.166 * Math.sin(s.time * 2.186 + 0.881 * i) - Math.min(8, age * 3.773);
      const roll = -p.lean * 0.966 - Math.sign(p.lean) * Math.min(1.435, age * 2.171);
      const turn = -0.046 * s.force;
      const pitch = -0.121 + 0.041 * Math.cos(i + s.time * 6.531);
      b.position.set(x, y, z);
      b.rotation.set(pitch, turn, roll, 'YXZ');
      b.visible = age < 1.184;
      if (!fell) this.lines.add(x + 0.43 * p.lean + 0.946 * turn, y + 0.483, z + 1.339, 0.89, -0.031 * s.force);
      const side = s.buoy(i);
      if (!fell && side) {
        const z0 = z + 0.67 + 3.32 * Math.max(0, 0.32 - s.approach);
        this.buoys.add(
          x + side * 0.91,
          0.42 + 0.067 * Math.cos(s.time * 6),
          z0,
          0.578,
          0.21 * side,
          -side * 0.153,
          1.18,
        );
        this.glitter(x + side * 0.91, 0.073, z0, s.time, 0.531);
      }
      if (!fell && p.ring) this.buoys.add(x + 0.541, y + 0.291, z - 0.741, 0.438, 0.25, roll, 1.24);
      if (s.frame - p.saved < 27) this.spray.burst(v(x, 0.17, z), (s.frame - p.saved) / 60, 0.91, true);
      const mounted = age < 0.277;
      const off = Math.sign(p.lean) * Math.min(0.983, age * 2.486);
      const ax = x - 0.311 * Math.sin(roll) + off,
        az = mounted ? z - 0.226 : z - 0.236 - 0.151 * age;
      const ay = mounted ? y + 0.182 - 0.112 * Math.abs(p.lean) + Math.sin(age * 8.17) * 0.321 : -0.576;
      if (age < 1.414) {
        const a = this.actor(
          s,
          i,
          ax,
          ay,
          az,
          1.094,
          fell ? (mounted ? 'fall' : 'swim') : 'ride',
          '-',
          turn,
          0.106,
        );
        if (!fell) a.hero.pose('ride', s.time, p.body * 0.51);
        a.model.rotation.z = mounted ? roll - 0.572 * p.body : 0;
        a.model.rotation.x = mounted ? pitch * 0.41 : 0;
        a.label(
          this.labels,
          mounted ? 1.941 : 1.326,
          fell
            ? '落下！'
            : s.frame - p.saved < 36
              ? '救出！'
              : s.frame - p.hooked < 38
                ? '浮き輪 +' + p.ringScore
                : Math.abs(p.lean) > 0.678
                  ? '危ない！'
                  : side && p.lean * side >= 0.286
                    ? '戻して！'
                    : p.ring
                      ? '浮き輪あり'
                      : '',
        );
        if (!fell) {
          const l = grip.left.getWorldPosition(v()),
            r = grip.right.getWorldPosition(v());
          const attach = (tube: typeof grip.a, origin: typeof l, end: typeof l) => {
            tube.position.copy(origin);
            const dir = end.clone().sub(origin);
            tube.scale.y = dir.length();
            tube.quaternion.setFromUnitVectors(axisY, dir.normalize());
          };
          attach(grip.bar, l, r);
          attach(grip.a, b.localToWorld(v(0.213, 0.349, 0.279)), l);
          attach(grip.b, b.localToWorld(v(-0.213, 0.349, 0.279)), r);
        }
        a.shadow.visible = false;
        this.sea.contact(i, x, z, 0.804, 1.326);
        this.wake(x, 0.052, z, s.time, 0.962, 0.853, turn);
        if (fell) this.spray.burst(v(ax, 0.072, az), age - 0.18, 1.147, true);
      } else this.hud.seat(i, (p.fall / 60).toFixed(1) + ' 秒', 50 + s.spots[i] * 21.674, 63.5);
    }
    const me = s.crew[this.focusSeat];
    const turn = Math.abs(s.force) > 0.883;
    this.hud.note(
      !this.hud.shared && me.fall >= 0
        ? '海に落ちちゃった！'
        : !this.hud.shared && s.frame - me.hooked < 38
          ? me.ringScore === 64
            ? '浮き輪を追加！ +64点'
            : '落水を１回防ぐよ！'
          : s.ringSide && s.approach < 0.71
            ? s.ringSide < 0
              ? '左の浮き輪から右へ戻そう ▶'
              : '◀ 右の浮き輪から左へ戻そう'
            : turn
              ? s.force > 0
                ? '◀ 左にかたむけよう'
                : '右にかたむけよう ▶'
              : '中央をキープ！',
      me.fall >= 0 ? 'warn' : turn ? 'gold' : 'cold',
      !this.hud.shared,
    );
    this.hud.meter(
      me.ring ? '浮き輪あり' : 'バランス',
      0.5 + me.lean * 0.416,
      Math.abs(me.lean) < 0.577 ? '安定' : '危険',
      Math.abs(me.lean) < 0.577 ? '#35dfa9' : '#fb6328',
      0.338,
      0.662,
    );
  }
  protected override gauge(s: Banana, i: number) {
    const p = s.crew[i];
    return p.fall >= 0
      ? (p.fall / 60).toFixed(1) + '秒'
      : Math.abs(p.lean) < 0.42
        ? s.scores[i] + '点'
        : p.lean > 0
          ? '◀ 左へ'
          : '右へ ▶';
  }
}
function hoop(b: Batch) {
  b.ring(v(), 0.528, 0.039, brass, Skin.Melt, 26, axisZ);
  b.ring(v(), 0.489, 0.031, 0xffe77b, Skin.Steel, 26, axisZ);
  b.seal(v(), 0.254, 5, axisX, axisY, 0xffc121);
  for (const side of [-1, 1]) {
    b.rod(v(0.516 * side, -0.047, 0), v(0.572 * side, -0.827, 0), 0.028, cream, Skin.Rope);
    b.ball(v(0.554 * side, -0.546, 0), 0.107, 0.121, 0.107, 0xff2820, Skin.Plain);
  }
}
export class SurfView extends SeaSport<Surf> {
  private readonly boards = set4((i) => this.part((b) => board(b, paint[i], dark[i])));
  private readonly hoops = this.repeats(4, hoop, false);
  private readonly rubies = this.repeats(
    4,
    (b) => {
      b.ring(v(), 0.428, 0.058, 0xff2b1a, Skin.Melt, 24, axisZ);
      b.ring(v(), 0.464, 0.021, cream, Skin.Melt, 24, axisZ);
      b.seal(v(), 0.293, 5, axisX, axisY, 0xff3026);
      b.seal(v(0, 0, 0.039), 0.143, 5, axisX, axisY, 0xffde10);
      for (const side of [-1, 1]) {
        b.rod(v(0.391 * side, -0.116, 0), v(0.433 * side, -1.37, 0), 0.024, cream, Skin.Rope);
        b.ball(v(0.427 * side, -0.919, 0), 0.077, 0.149, 0.077, 0xff3026, Skin.Plain);
      }
    },
    false,
  );
  private readonly lanes = this.repeats(
    54,
    (b) => b.ball(v(), 0.042, 0.063, 0.042, 0xffffe8, Skin.Melt),
    false,
  );
  constructor(ctx: MiniContext) {
    super(ctx, 17, 'water');
  }
  protected renderGame(s: Surf) {
    this.frameView(10.427, 5.043, 1.028, 0.249, 0.03, 37.4);
    const max = Math.max(...s.players.map((i) => s.crew[i].distance));
    this.sea.flow(s.time, -max * 0.552, 0.891);
    this.route(s.time, max * 0.511, 0.386);
    this.hoops.clear();
    this.rubies.clear();
    this.lanes.clear();
    for (const i of seats) {
      const p = s.crew[i],
        b = this.boards[i];
      b.visible = s.enabled[i];
      if (!b.visible) continue;
      const lane = s.spots[i] * 2.774,
        x = lane + p.x;
      const lead = clamp((max - p.distance) * 0.064, 0, 1.306);
      const z = 0.014 - lead + 0.049 * Math.cos(s.time * 4.119 + i);
      const landing = s.frame - p.land < 12,
        boosted = s.frame - p.boost < 61 || s.fast(i),
        wipe = s.frame - p.wipe < 36;
      const air = p.height > 0;
      const y = 0.071 + p.height * 0.69 + 0.046 * Math.sin(s.time * 5.14 + i);
      const yaw = 0.23 + 0.127 * p.vx + p.angle * p.steer;
      b.position.set(x, y, z);
      b.rotation.set(-0.158 - 0.056 * p.vy, yaw, -0.081 * p.vx + 0.217 * Math.sin(p.angle), 'YXZ');
      b.scale.setScalar(0.974);
      const text = p.finish
        ? 'ゴール！'
        : wipe
          ? '転倒！'
          : s.fast(i)
            ? '大加速！'
            : s.frame - p.boost < 36
              ? 'トリック！'
              : s.order.indexOf(i) + 1 + '位';
      const a = this.actor(
        s,
        i,
        x,
        y + 0.089,
        z,
        0.937,
        p.finish ? 'cheer' : wipe ? 'hit' : air ? 'jump' : landing ? 'land' : 'angry',
        '-',
        yaw - 0.361,
        0.063,
      );
      a.model.rotation.z = -0.113 * p.vx - 0.191 * Math.sin(p.angle);
      a.model.rotation.x = -0.039 * p.vy;
      a.label(this.labels, 1.934, text);
      if (air || wipe) a.shadow.visible = false;
      this.sea.contact(i, x, z, air ? 0.41 : 0.613, 0.883);
      this.wake(x, 0.072, z - 0.296, s.time, air ? 0.173 : boosted ? 1 : 0.827, 0.647);
      if (landing) this.spray.burst(v(x, 0.091, z), (s.frame - p.land) / 60, 0.884, true);
      if (boosted) this.glitter(x, 0.261, z, s.time, s.fast(i) ? 1.441 : 0.919);
      if (s.fast(i))
        for (let k = 0; k < 6; k++) {
          const q = (k * 0.382 + s.time * 2.1) % 1;
          this.spray.add(
            x + (k % 2 ? 1 : -1) * (0.27 + 0.323 * q),
            y + 0.024,
            z - 0.37 - q * 1.02,
            0.07,
            0.317,
            0xff3921,
            1 - q,
            1,
            0.3,
          );
        }
      if (i !== s.players[0])
        for (let k = 0; k < 13; k++)
          this.lanes.add(lane - 1.387, 0.075, 5.611 - k * 0.829 - ((max * 0.511) % 0.829));
      const gate = s.next(i);
      if (!gate) continue;
      const dz = (gate.at - p.distance) * (gate.ruby === null ? 0.539 : 0.371);
      if (dz > 5.932) continue;
      // Keep incoming targets inside their own projected player lane on narrow screens.
      const ahead = lane * (1 - dz * 0.074);
      const spot = ahead + gate.x;
      const scale = clamp((5.932 - dz) / 1.08) * clamp(dz / 0.951);
      this.sea.lane(i, ahead, z + dz, 1.14, gate.h * scale);
      for (let k = 0; k < 19; k++) {
        const px = 1.03 * Math.sin(k * 5.23),
          age = (s.time * 2.491 + k * 0.614) % 1;
        const h = gate.h * scale * Math.exp(-((px / 1.14) ** 4));
        this.spray.add(
          ahead + px,
          h + 0.12 * Math.sin(age * Math.PI),
          z + dz + 0.226 * age,
          0.172,
          0.226,
          0xddffff,
          scale * (1 - age),
          1,
        );
      }
      this.hoops.add(spot, 0.379 + gate.h * 0.831, z + dz, scale * 0.673, 0.069);
      if (gate.ruby !== null) {
        this.rubies.add(ahead + gate.ruby, 0.379 + (gate.h + s.lift) * 0.831, z + dz, scale * 0.719, -0.047);
        this.glitter(ahead + gate.ruby, 0.375 + (gate.h + s.lift) * 0.831, z + dz, s.time, 0.716);
      }
      this.sea.contact(i + 4, spot, z + dz, 0.721, 0.769);
      if (i === this.focusSeat) this.glitter(spot, 0.287 + gate.h, z + dz, s.time, 0.486);
    }
    const p = s.crew[this.focusSeat],
      gate = s.next(this.focusSeat);
    const split = gate && gate.ruby !== null;
    const red = split && Math.abs(gate.ruby! - p.x) < s.tight + 0.066;
    const align = gate ? gate.x - p.x : 0;
    const risk = gate?.ruby && gate.ruby < 0 ? '◀ 大加速の赤星' : '大加速の赤星 ▶';
    const time = s.until(this.focusSeat);
    const note = p.finish
      ? 'ゴール！'
      : p.height > 0
        ? p.vy < 0
          ? '板を戻そう！'
          : p.steep
            ? '赤星！ トリックしよう！'
            : '空中でトリック！'
        : !gate
          ? 'ゴールまであと少し！'
          : split && time > 0.46 && time < 1.62
            ? risk
            : red
              ? time > 0.376
                ? '少し早めに！'
                : time > 0.195
                  ? '今ジャンプ！'
                  : 'ジャンプ！'
              : Math.abs(align) > 0.388
                ? align < 0
                  ? '◀ 左の星へ'
                  : '右の星へ ▶'
                : time > 0.397
                  ? '星をねらおう！'
                  : 'ジャンプ！';
    this.hud.note(
      this.hud.shared
        ? s.time < 1
          ? '星をねらおう！'
          : s.players.some((i) => s.next(i)?.ruby != null && s.until(i) < 1.63)
            ? '高い赤星＋トリックで大加速！'
            : ''
        : note,
      time < 0.397 ? 'gold' : p.height > 0 ? 'good' : 'cold',
      p.height > 0.046,
    );
    this.hud.meter('進行', p.distance / s.length, Math.floor((p.distance / s.length) * 100) + '%', '#72ef45');
  }
  protected override gauge(s: Surf, i: number) {
    const p = s.crew[i],
      r = s.next(i);
    const gap = r ? r.x - p.x : 0;
    const text = p.finish
      ? 'ゴール！'
      : p.height > 0
        ? p.vy < 0
          ? '板を戻そう！'
          : 'トリック！'
        : !r
          ? 'あと少し！'
          : r.ruby !== null && Math.abs(p.x - r.ruby) < s.tight + 0.066
            ? s.until(i) < 0.392
              ? '赤ジャンプ！'
              : '赤星！'
            : Math.abs(gap) > 0.39
              ? gap < 0
                ? '◀ 左へ'
                : '右へ ▶'
              : s.until(i) < 0.397
                ? 'ジャンプ！'
                : '残り ' + Math.ceil(s.length - p.distance) + 'm';
    return s.order.indexOf(i) + 1 + '位　' + text;
  }
}
