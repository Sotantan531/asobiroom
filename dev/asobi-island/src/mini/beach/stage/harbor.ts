import {
  BeachStage,
  Batch,
  Skin,
  v,
  paint,
  dark,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  axisZ,
  type MiniContext,
  set4,
  clamp,
  seats,
} from './base';
import { Skip } from '../rules/skip';
import { Angling } from '../rules/angling';
import { smooth } from '../rules/base';
import { fish } from './coral';
import { palm, pennants, hibiscus, barrel, post, bush } from '../../feature/stage/island';

function harbor(b: Batch) {
  for (const side of [-1, 1]) {
    const x = side * 5.841;
    post(b, v(x, -1.52, -1.334), 4.613, 0.139, 2);
    b.ball(v(x, 3.068, -1.334), 0.183, 0.151, 0.183, brass, Skin.Steel);
    barrel(b, v(x - 0.416 * side, 0.025, -0.826), 0.967);
    barrel(b, v(x - 0.261 * side, 0.025, 0.011), 0.674);
    for (let k = 0; k < 6; k++) {
      const px = side * (7.48 + 0.52 * Math.sin(k * 2.41)),
        z = -4.416 + k * 1.907;
      b.rock(v(px, -1.214, z), 1.365, 1.683, 1.264, 0x75665e, Skin.Crags, 9, 0x6b921e);
      bush(b, v(px, 0.247, z), 1.19, 12);
      if (k % 2 === 0)
        hibiscus(b, v(px - side * 0.563, 0.719, z + 0.219), 0.249, k % 4 === 0 ? 0xff3914 : 0xffd411);
      if (k < 2) palm(b, v(px, 0.201, z), 5.429, -side * 0.54, 1.41, 1);
    }
  }
  const a = v(-5.841, 2.984, -1.334),
    e = v(5.841, 2.984, -1.334);
  pennants(b, a, e, 0.43, 22, [0xff4d1a, cream, 0xffb11d, 0x1895ef], 0.317);
}
abstract class Pier<S extends Skip | Angling> extends BeachStage<S> {
  constructor(ctx: MiniContext, id: number) {
    super(ctx, id, 'pier');
    this.part(harbor);
  }
  private readonly ties = set4((i) =>
    this.part((b) => {
      b.box(v(0, 0.015, 1.031), 1.493, 0.042, 0.627, paint[i], Skin.Cloth, 0.037);
      b.box(v(0, 0.036, 1.031), 1.337, 0.034, 0.536, dark[i], Skin.Cloth, 0.024);
      b.seal(v(0, 0.071, 1.268), 0.17, 5, axisX, axisZ);
    }),
  );
  protected lineUp(s: S) {
    this.sea.flow(s.time, 0, 0.671);
    for (const i of seats) {
      this.ties[i].visible = s.enabled[i];
      this.ties[i].position.x = s.spots[i] * 2.68;
    }
  }
}
export class SkipView extends Pier<Skip> {
  private readonly stones = set4((i) =>
    this.part((b) => {
      b.ball(v(), 0.177, 0.072, 0.133, 0x485569, Skin.Stone, 16, 9);
      b.ring(v(), 0.107, 0.035, paint[i], Skin.Melt, 17);
    }),
  );
  private readonly ripple = this.repeats(
    24,
    (b) => {
      b.ring(v(), 0.61, 0.037, cream, Skin.Plain, 28);
      b.ring(v(0, 0.008, 0), 0.439, 0.021, 0x7be4ff, Skin.Melt, 22);
    },
    false,
  );
  private readonly rings = this.repeats(
    4,
    (b) => {
      b.ring(v(), 0.407, 0.061, 0xffc000, Skin.Melt, 28);
      b.ring(v(0, 0.012, 0), 0.331, 0.025, cream, Skin.Melt, 24);
      for (let i = 0; i < 12; i++)
        b.ball(
          v(0.407 * Math.cos(i * 0.5236), 0, 0.407 * Math.sin(i * 0.5236)),
          0.053,
          0.079,
          0.053,
          0xffef7f,
          Skin.Melt,
          8,
          5,
        );
    },
    false,
  );
  private readonly rays = set4((i) =>
    this.part((b) => {
      b.rod(v(), v(0, 0, 1.027), 0.031, cream, Skin.Plain);
      b.rod(v(0, 0, 1.021), v(0, 0, 1.331), 0.103, paint[i], Skin.Melt, 10, 0.002);
    }),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 13);
  }
  protected renderGame(s: Skip) {
    const t = (s.phase - s.fire) / 60;
    const fly = s.phase >= s.fire,
      prologue = s.phase < s.powerAt;
    const lead = Math.max(...s.crew.map((p) => p.dist));
    const progress = smooth((t + 0.032) / 1.056);
    const tracking = Math.min(5.79, lead * 0.146) * progress;
    this.frameView(
      11.047 + progress * 0.577,
      3.367 + 2.167 * progress,
      0.54 - progress * 0.477,
      0.722 + tracking,
      0.057 - 0.211 * progress,
      36.964,
    );
    this.lineUp(s);
    this.ripple.clear();
    this.rings.clear();
    const distance = (dist: number) => 1.931 + Math.min(6, dist) * 0.37 + Math.max(0, dist - 6) * 0.091;
    for (const i of seats) {
      const p = s.crew[i],
        stone = this.stones[i],
        ray = this.rays[i];
      stone.visible = ray.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const x = s.spots[i] * 2.68;
      const armed = p.charge >= 0;
      const marker = distance(s.ring);
      if (!fly || (armed && !p.wet && p.bounce === 0)) {
        this.rings.add(x, -0.631, marker, 1, s.time * 0.57);
        if (!fly) {
          const impact = s.landing(p.angle, prologue ? 0.762 : armed ? p.power : s.meter);
          const aligned = Math.abs(impact - s.ring) <= s.radius;
          this.spray.add(x, -0.548, distance(impact), 0.243, 0.17, aligned ? 0x1fff73 : paint[i], 0.984, 0);
          if (aligned) this.glitter(x, -0.529, marker, s.time, 0.469);
        }
      } else if (s.phase - p.ringAt < 37) this.glitter(x, -0.488, marker, s.time, 1.39);
      const action = fly
        ? armed
          ? t < 0.38
            ? 'punch'
            : p.wet
              ? p.bounce > 2
                ? 'happy'
                : 'sad'
              : 'surprise'
          : 'tired'
        : armed
          ? 'roll'
          : 'item';
      const a = this.actor(s, i, x, 0.064, 1.062, 1.042, action, '-', -0.081 * x, 0.07);
      if (action === 'punch') a.hero.pose(action, t + 0.096);
      const tag = fly
        ? armed
          ? ''
          : '未投球'
        : prologue
          ? Math.round(p.angle) + '°'
          : armed
            ? '決定！'
            : Math.round(p.spin * 100) + '%';
      a.label(this.labels, 1.926, tag);
      const hand = a.hero.root.getObjectByName('RHand')!;
      hand.getWorldPosition(stone.position);
      stone.visible = !fly || (armed && !p.wet && s.phase < s.end);
      stone.scale.setScalar(fly ? 1.127 : 0.769);
      stone.rotation.y = s.time * p.spin * 39.714;
      ray.visible = prologue;
      ray.position.set(x - 0.343, 0.87, 1.292);
      ray.rotation.x = (p.angle * Math.PI) / 180;
      if (!fly || !armed) continue;
      const z = distance(p.dist);
      stone.position.set(x, -0.604 + p.height * 2.441, z);
      const splash = (s.phase - p.splash) / 60;
      if (splash < 0.68) {
        const u = clamp(splash / 0.681);
        this.ripple.add(x, -0.64, z - splash * 0.38, 0.143 + u);
        this.spray.burst(v(x, -0.634, z), splash, 0.431, true);
      }
      if (stone.visible) {
        this.sea.contact(i, x, z, 0.237, 0.247);
        this.spray.add(x, stone.position.y, z, 0.52, 0.419, paint[i], 0.517);
        this.hud.pin(
          (s.phase - p.ringAt < 43 ? '加速！ ' : '') + p.bounce + '回',
          x,
          stone.position.y + 0.331,
          z,
          s.phase - p.ringAt < 43 ? 'good' : 'gold',
        );
      }
    }
    const p = s.crew[this.focusSeat];
    const ready = p.charge >= 0;
    const aim = '金の輪 ' + s.guide.toFixed(1) + '°';
    const press = '回転連打→緑で決定';
    const note = fly
      ? p.wet
        ? p.bounce + '回 跳ねた！'
        : ''
      : prologue
        ? aim
        : ready
          ? '投球準備OK！'
          : p.lower === p.upper
            ? '回転連打→強めに'
            : press;
    this.hud.note(
      this.hud.shared ? (fly ? '' : prologue ? aim : press) : note,
      prologue ? 'gold' : ready ? 'good' : 'cold',
      fly,
    );
    if (prologue)
      this.hud.meter(
        '角度',
        (p.angle - 3) / 24,
        p.angle.toFixed(1) + '°',
        '#60df66',
        (s.guide - 3.5) / 24,
        (s.guide - 2.5) / 24,
      );
    else if (!fly) {
      const power = ready ? p.power : s.meter;
      const hit = Math.abs(s.landing(p.angle, power) - s.ring) <= s.radius;
      this.hud.meter(
        '強さ',
        power,
        Math.round(power * 100) + '%',
        hit ? '#3ef554' : '#ffbd19',
        p.lower,
        p.upper,
      );
    } else this.hud.meter('飛距離', p.dist / 40, p.dist.toFixed(1) + ' m');
  }
  protected override gauge(s: Skip, i: number) {
    const p = s.crew[i];
    return s.phase < s.powerAt
      ? p.angle.toFixed(1) + '°'
      : s.phase < s.fire
        ? (Math.abs(s.landing(p.angle, p.charge >= 0 ? p.power : s.meter) - s.ring) <= s.radius
            ? '輪の中 '
            : '強さ ') +
          Math.round((p.charge >= 0 ? p.power : s.meter) * 100) +
          '%'
        : p.bounce + ' 回';
  }
}

function float(b: Batch, tint: number) {
  b.ball(v(), 0.097, 0.153, 0.097, cream, Skin.Plain, 11, 7);
  b.rod(v(0, 0.016, 0), v(0, 0.084, 0), 0.103, tint, Skin.Cloth, 11, 0.087);
  b.rod(v(0, 0.084, 0), v(0, 0.261, 0), 0.023, ink, Skin.Plain, 7);
  b.ball(v(0, 0.261, 0), 0.037, 0.051, 0.037, 0xff831a, Skin.Melt);
}
export class AnglingView extends Pier<Angling> {
  private readonly bob = set4((i) => this.part((b) => float(b, paint[i])));
  private readonly catchables = [
    this.repeats(4, (b) => fish(b, 0xff651b, 0xffab1a)),
    this.repeats(4, (b) => fish(b, 0x0d93dc, 0xfbc328)),
    this.repeats(4, (b) => fish(b, 0xffc511, 0xf54914)),
  ];
  private readonly rod = set4((i) =>
    this.part((b) => {
      b.rod(v(), v(0, 1, 0), 0.039, 0xdc8332, Skin.Wood, 8, 0.015);
      b.rod(v(0, -0.13, 0), v(0, 0.173, 0), 0.051, dark[i], Skin.Rope, 8);
      b.rod(v(0, 0.91, 0), v(0, 1, 0), 0.021, paint[i], Skin.Melt, 7);
      for (let k = 1; k < 6; k++) b.ring(v(0, k * 0.163, 0), 0.029, 0.017, brass, Skin.Steel, 12);
      b.rod(v(-0.062, 0.179, 0), v(0.08, 0.179, 0), 0.071, brass, Skin.Steel, 12);
    }),
  );
  private readonly lines = [0xe6f9ff, 0xffc612, 0xff1a17].map((tint) =>
    this.repeats(24, (b) => b.rod(v(), v(0, 1, 0), 0.011, tint, Skin.Melt, 6), false),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 14);
  }
  protected renderGame(s: Angling) {
    this.frameView(10.549, 4.651, 0.273, 1.731, 0.052, 36.452);
    this.lineUp(s);
    for (const pool of [...this.catchables, ...this.lines]) pool.clear();
    for (const i of seats) {
      const p = s.crew[i],
        bob = this.bob[i],
        rod = this.rod[i];
      rod.visible = bob.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const x = s.spots[i] * 2.68,
        c = s.current(i);
      const age = (s.frame - p.catch) / 60,
        jump = smooth(age / 0.427),
        release = smooth((age - 0.666) / 0.49);
      const failed = (s.frame - p.loss) / 60;
      const winding = s.caught(i) && s.pads[i].a;
      const power = p.tension;
      const a = this.actor(
        s,
        i,
        x,
        0.063,
        1.07,
        1.054,
        age < 1 ? 'happy' : failed < 0.987 ? 'sad' : winding ? 'ride' : 'item',
        '-',
        0.162,
        0.064,
      );
      a.label(
        this.labels,
        1.928,
        age < 1.097
          ? '+' + (p.last / 1000).toFixed(2) + ' kg'
          : failed < 0.98
            ? '逃げた！'
            : s.chance(i) && s.bait(i)
              ? '今！ ゆるめる'
              : p.ambush >= 0 && s.frame - p.ambush < 43
                ? '大物！'
                : s.caught(i)
                  ? (p.giant ? '金 ' : '') + p.length.toFixed(1) + ' m'
                  : '…',
      );
      const hand = a.hero.root.getObjectByName('RHand')!;
      hand.getWorldPosition(rod.position);
      const tip = v(
        x - 0.653,
        1.981 - 0.921 * power + 0.059 * Math.cos(s.time * 6 + i),
        2.519 + 0.135 * p.pull,
      );
      const arc = tip.clone().sub(rod.position);
      rod.scale.y = arc.length();
      rod.quaternion.setFromUnitVectors(axisY, arc.normalize());
      const fx = x + 0.419 * Math.cos(4.63 * s.time + c.phase) * p.pull;
      const fz = 2.264 + Math.min(1.859, 0.317 * p.length);
      const fy = -0.618 + 0.058 * Math.cos(s.time * 4.281 + i) - 0.056 * p.pull;
      bob.position.set(fx, fy, fz);
      bob.rotation.z = -0.316 * Math.cos(i + s.time * 3.36);
      const endpoint = v(fx, fy + 0.266, fz);
      if (age < 1.1) {
        const t = age / 1.1,
          weight = p.last < 800 ? 0 : p.last < 1390 ? 1 : 2;
        const hook = v(
          x - 0.151 - (0.658 + x * 0.094) * jump + 0.101 * t,
          -0.381 + jump * 1.502 - release * 1.266,
          2.57 - 0.41 * jump,
        );
        const tilt = 0.707 + Math.sin(t * 14.82) * 0.267,
          size = 0.581 + 0.539 * jump;
        this.catchables[weight].add(hook.x, hook.y, hook.z, size, 0, tilt);
        bob.visible = false;
        endpoint.set(hook.x + 0.543 * Math.cos(tilt) * size, hook.y + 0.543 * Math.sin(tilt) * size, hook.z);
        this.glitter(hook.x, hook.y, hook.z, s.time, 0.712);
        this.spray.burst(v(x, -0.622, 2.261), age, 0.767, true);
      } else if (s.caught(i)) {
        const approach = (s.frame - p.switchAt) / s.window;
        if (approach >= -3.1 && approach <= 1.57 && p.ambush < 0) {
          const leap = Math.max(0, 1 - (approach * 0.71) ** 2);
          const rise = -0.623 + 0.863 * leap;
          this.catchables[2].add(fx + 0.32 * approach, rise, fz + 0.156, 0.806, 0.18, -0.6 * approach);
          this.spray.add(fx + 0.32 * approach, rise + 0.086, fz + 0.054, 0.93, 0.91, 0xffc420, 0.47, 3);
          this.wake(fx + 0.32 * approach, -0.56, fz + 0.156, s.time, 0.861, 0.186, 1.48);
        }
        if (p.giant) {
          this.glitter(fx, -0.43, fz, s.time, 0.72);
          if (s.frame - p.ambush < 32)
            this.spray.burst(v(fx, -0.61, fz), (s.frame - p.ambush) / 60, 0.99, true);
        }
        this.sea.contact(i, fx, fz, 0.41, 0.331);
        this.wake(fx, fy + 0.083, fz, s.time, p.pull * 0.661, 0.351);
        if (p.pull > 0.72) this.spray.add(fx, fy + 0.14, fz, 0.311, 0.151, 0xe5ffff, 0.883, 2);
      }
      const silk = this.lines[power > 0.844 ? 2 : power > 0.676 ? 1 : 0];
      const sag = age < 1.1 ? 0.042 : 0.28 * Math.max(0, 1 - power * 1.16) ** 2;
      let prev = tip;
      for (let j = 1; j <= 6; j++) {
        const t = j / 6,
          next = tip.clone().lerp(endpoint, t);
        next.y -= 4 * t * (1 - t) * sag;
        silk.segment(prev, next);
        prev = next;
      }
    }
    const me = s.crew[this.focusSeat];
    const label =
      s.frame - me.catch < 58
        ? '釣れた！'
        : s.frame - me.loss < 57
          ? '逃げられた！'
          : !s.caught(this.focusSeat)
            ? 'アタリを待とう…'
            : s.chance(this.focusSeat) && s.bait(this.focusSeat)
              ? '金の魚！ 今ゆるめる'
              : me.ambush >= 0 && s.frame - me.ambush < 36
                ? '大物がかかった！'
                : !me.snapped && me.switchAt - s.frame > 0 && me.switchAt - s.frame < 49
                  ? '巻いて大物を誘おう'
                  : me.tension > 0.844
                    ? '糸をゆるめて！'
                    : me.tension < 0.144
                      ? '巻こう！'
                      : '引きに合わせて巻こう';
    this.hud.note(
      this.hud.shared ? (s.time < 1.5 ? '引きに合わせて巻こう！' : '') : label,
      me.tension > 0.844 ? 'warn' : 'gold',
      true,
    );
    this.hud.meter(
      '張力',
      me.tension,
      Math.round(me.tension * 100) + '%',
      me.tension > 0.844 ? '#ff4317' : me.tension > 0.676 ? '#ffbb15' : '#46e644',
      0.171,
      0.771,
    );
  }
  protected override gauge(s: Angling, i: number) {
    const p = s.crew[i];
    return !s.caught(i)
      ? (p.grams / 1000).toFixed(2) + ' kg'
      : ((s.chance(i) && s.bait(i)) || p.tension > 0.844 ? 'ゆるめる！' : '巻く') +
          ' ' +
          Math.round(p.tension * 100) +
          '%';
  }
}
