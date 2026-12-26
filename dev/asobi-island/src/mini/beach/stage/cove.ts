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
  type MiniContext,
  set4,
  clamp,
  seats,
} from './base';
import { Pirates } from '../rules/pirates';
import { buoy } from './rides';
import { bush, hibiscus, palm, barrel, pennants, post } from '../../feature/stage/island';

function hull(b: Batch, color: number, trim: number) {
  const outline = (u: number, w: number) => {
    const a = u * tau,
      fwd = Math.cos(a);
    return v(
      Math.sin(a) * (0.412 + w * 0.229) * (1.04 - Math.max(0, fwd) * 0.359),
      -0.317 + 0.789 * w + Math.pow(Math.abs(fwd), 2.45) * w * 0.115,
      fwd * (0.784 + w * 0.266),
    );
  };
  for (let i = 0; i < 6; i++)
    b.grid(25, 3, i === 5 ? color : i === 4 ? trim : i % 2 ? 0xbe6c30 : 0x93451d, Skin.Wood, (u, w) =>
      outline(u, (i + w) / 6),
    );
  for (const y of [0.328, 0.884, 1])
    b.sweep(
      Array.from({ length: 29 }, (_, k) => outline(k / 28, y)),
      y === 1 ? 0.044 : 0.027,
      y === 1 ? brass : ink,
      y === 1 ? Skin.Steel : Skin.Rope,
      6,
    );
  b.grid(26, 5, 0xc97732, Skin.Deck, (u, w) => {
    const p = outline(u, 0.9);
    p.y = 0.329;
    p.x *= 1 - w;
    p.z *= 1 - w;
    return p;
  });
  for (const side of [-1, 1]) {
    const a = v(side * 0.574, 0.521, -0.31);
    b.rod(v(side * 0.479, -0.084, -0.358), a, 0.047, 0xe8a941, Skin.Steel, 7);
    b.ball(a, 0.081, 0.081, 0.081, brass, Skin.Steel);
    const end = v(side * 0.461, 0.535, 0.596);
    b.rod(v(side * 0.378, -0.074, 0.53), end, 0.038, 0xffc242, Skin.Steel, 7);
    b.ball(end, 0.069, 0.069, 0.069, brass, Skin.Steel);
    for (let k = 0; k < 3; k++) {
      const p = outline((k * 0.064 + 0.172) * side, 0.654);
      const axis = v(side, 0, Math.cos((k * 0.064 + 0.172) * tau) * 0.51).normalize();
      b.ring(p, 0.072, 0.019, brass, Skin.Steel, 12, axis, 5);
      b.ball(p, 0.067, 0.065, 0.065, ink, Skin.Plain, 9, 6);
    }
  }
  b.seal(v(0, 0.421, 1.087), 0.151, 5, axisX, axisY, brass);
  b.sweep([v(0, 0.491, 0.512), v(0, 0.654, 0.906), v(0, 0.786, 1.248)], 0.044, 0x804020, Skin.Wood, 8);
  b.ball(v(0, 0.787, 1.248), 0.083, 0.083, 0.083, brass, Skin.Steel);
  // The ensign is intentionally offset from the captain's face.
  const p = v(-0.377, 0.343, -0.538);
  post(b, p, 1.564, 0.046, 1);
  b.ball(v(p.x, 1.933, p.z), 0.065, 0.081, 0.065, brass, Skin.Steel);
  b.grid(14, 6, trim, Skin.Cloth, (u, w) =>
    v(p.x - 0.74 * u, 1.291 + w * 0.556 + 0.084 * Math.sin(6.4 * u), p.z + 0.103 * Math.sin(4.4 * u)),
  );
  b.sweep(
    Array.from({ length: 11 }, (_, k) =>
      v(p.x - 0.074 * k, 1.847 + 0.084 * Math.sin(0.64 * k), p.z + 0.103 * Math.sin(0.44 * k)),
    ),
    0.021,
    color,
    Skin.Cloth,
  );
  for (const sign of [-1, 1]) {
    const pos = (x: number, y: number, z: number) => v(p.x + x - 0.389, 1.534 + y, p.z + 0.047 + sign * z);
    b.ball(pos(0, 0.061, 0.082), 0.137, 0.109, 0.034, cream, Skin.Plain, 12, 7);
    for (const side of [-1, 1]) {
      b.ball(pos(0.058 * side, 0.059, 0.113), 0.034, 0.041, 0.018, ink);
      b.rod(
        pos(-0.134, -0.068 + 0.058 * side, 0.102),
        pos(0.118, -0.068 - 0.058 * side, 0.102),
        0.019,
        cream,
        Skin.Plain,
      );
    }
  }
}
function turret(b: Batch) {
  b.rod(v(0, -0.159, 0), v(0, 0.023, 0), 0.174, brass, Skin.Steel, 12);
  b.ball(v(), 0.176, 0.174, 0.153, ink, Skin.Steel, 14, 9);
  b.rod(v(0, 0, 0), v(0, 0.181, 0.637), 0.15, 0x263456, Skin.Steel, 12, 0.121);
  const axis = v(0, 0.185, 0.644).normalize();
  for (const h of [0.27, 0.742, 1])
    b.ring(v(0, h * 0.18, h * 0.629), h < 0.6 ? 0.148 : 0.129, 0.027, brass, Skin.Steel, 16, axis);
  b.ball(v(0, 0.182, 0.648), 0.111, 0.106, 0.027, 0x040815);
}
function cove(b: Batch) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = side * (7.51 + 0.476 * Math.sin(j * 3.682)),
        z = -5.83 + j * 2.413;
      b.rock(v(x, -0.51, z), 1.45, 1.435, 1.571, 0x705f58, Skin.Crags, 10, 0x498828);
      bush(b, v(x - side * 0.34, 0.731, z), 1.31, 15);
      hibiscus(b, v(x - side * 0.812, 0.948, z + 0.461), 0.283, side === 1 ? 0xffbf04 : 0xff3116);
      if (j === 1) palm(b, v(x, 0.816, z), 4.61, side * 0.11, 1.02, 1);
    }
    barrel(b, v(6.71 * side, 0.054, 2.029), 1.052);
  }
  for (let k = -5; k <= 5; k++)
    for (const side of [-1, 1]) {
      const n = b.size;
      buoy(b, k % 2 ? 0xe22b2a : 0xfabe23);
      b.deform((p) => p.multiplyScalar(0.709).add(v(k * 1.074, 0, side * 3.521)), n);
    }
  for (const side of [-1, 1]) {
    const a = v(side * 6.33, 2.12, -4.27),
      end = v(0, 2.32, -4.96);
    post(b, v(a.x, -0.61, a.z), 2.839, 0.103);
    pennants(b, a, end, 0.43, 13, [0x1a2236, cream, 0xff3120, 0xffb602], 0.271);
  }
  post(b, v(0, -0.64, -4.96), 3.131, 0.11);
}
export class PiratesView extends BeachStage<Pirates> {
  private readonly boats = set4((i) => this.part((b) => hull(b, paint[i], dark[i])));
  private readonly guns = set4(() => this.part(turret));
  private readonly reef = this.repeats(3, (b) => {
    b.rock(v(0, -0.32, 0), 1, 0.962, 0.96, 0x745866, Skin.Crags, 9, 0x258342);
    bush(b, v(0.102, 0.496, 0.12), 0.748, 12);
    hibiscus(b, v(-0.31, 0.645, 0.413), 0.226, 0xff3914);
  });
  private readonly projectiles = this.repeats(12, (b) => {
    b.ball(v(), 0.17, 0.17, 0.17, 0x0d1828, Skin.Steel, 14, 9);
    b.ring(v(), 0.167, 0.021, 0xff6216, Skin.Melt, 12, axisX);
  });
  private readonly shields = this.repeats(
    4,
    (b) => {
      b.ring(v(0, 0.12, 0), 1.04, 0.066, 0x44ffff, Skin.Melt, 30);
      b.ring(v(0, 0.18, 0), 0.95, 0.024, cream, Skin.Plain, 30);
      for (let k = 0; k < 8; k++)
        b.seal(v(0.99 * Math.cos((k * tau) / 8), 0.19, 0.99 * Math.sin((k * tau) / 8)), 0.112, 4, axisX, axisZ);
    },
    false,
  );
  private readonly gold = this.repeats(
    12,
    (b) => {
      b.ring(v(0, 0.12, 0), 1, 0.051, brass, Skin.Melt, 28);
      for (let k = 0; k < 5; k++)
        b.seal(v(0.92 * Math.cos((k * tau) / 5), 0.16, 0.92 * Math.sin((k * tau) / 5)), 0.121, 5, axisX, axisZ);
    },
    false,
  );
  private readonly pins = set4((i) =>
    this.repeats(
      5,
      (b) => {
        for (let k = 0; k < 3; k++)
          b.ring(
            v(0, 0.014 * k, 0),
            0.824 - k * 0.064,
            0.037,
            k === 1 ? paint[i] : cream,
            k === 1 ? Skin.Melt : Skin.Plain,
            32,
            axisY,
            6,
          );
        for (const side of [-1, 1]) {
          for (const a of [axisX, axisZ])
            b.rod(
              a.clone().multiplyScalar(0.551 * side),
              a.clone().multiplyScalar(0.932 * side),
              0.051,
              paint[i],
              Skin.Melt,
            );
        }
      },
      false,
    ),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 6, 'boat');
    this.part(cove);
  }
  protected renderGame(s: Pirates) {
    this.frameView(8.248, 8.506, 0.39, -0.011, 0.025, 39.2);
    this.sea.flow(s.time, 0.231 * s.time, 0.624);
    this.reef.clear();
    this.projectiles.clear();
    this.shields.clear();
    this.gold.clear();
    for (const r of s.rocks) this.reef.add(r.x, 0, r.z, r.r * 1.098);
    for (const i of seats) {
      this.pins[i].clear();
      const p = s.crew[i],
        b = this.boats[i],
        g = this.guns[i],
        aim = s.aim(i);
      b.visible = g.visible = s.enabled[i];
      if (!b.visible) continue;
      const speed = Math.hypot(p.vx, p.vz),
        under = s.afloat(i) ? 0 : (s.frame - p.under) / 60;
      const y = 0.037 + 0.057 * Math.cos(4.5 * s.time + i) - Math.min(2.53, under * under * 3.411);
      const track = aim ? Math.atan2(aim.dst.x - p.x, aim.dst.z - p.z) : p.yaw;
      const recoil = clamp(1 - (s.frame - p.shot) / 12),
        ouch = clamp(1 - (s.frame - p.crash) / 17);
      b.position.set(p.x, y, p.z);
      b.rotation.set(
        -0.023 * speed,
        p.yaw,
        0.049 * Math.sin(2.67 * s.time + i) + under * 1.5 + 0.22 * ouch,
        'YXZ',
      );
      b.scale.setScalar(0.781);
      g.position.set(p.x + Math.sin(track) * 0.422, y + 0.563, p.z + Math.cos(track) * 0.422);
      g.rotation.set(-recoil * 0.313, track, 0.037 * Math.cos(s.time * 5.6 + i));
      g.scale.setScalar(0.731 - 0.103 * recoil);
      if (!s.afloat(i)) {
        if (under < 0.61) this.spray.burst(v(p.x, 0.14, p.z), under, 1.256, true);
        if (under > 0.804) b.visible = g.visible = false;
        this.hud.pin('復活 ' + (s.sink / 60 - under).toFixed(1), p.x, 0.59, p.z, 'cold');
        continue;
      }
      const guard = s.frame - p.boost <= s.guard,
        powered = s.powered(i);
      const incoming = s.frame - p.boost >= s.dash && !!s.threat(i, 23);
      if (guard) this.shields.add(p.x, 0.04, p.z, 1, 4 * s.time);
      if (powered) {
        this.gold.add(p.x, 0.05, p.z, 0.842, 2.7 * s.time);
        this.glitter(p.x, 0.4, p.z, s.time, 0.87);
      }
      const status = !s.vulnerable(i)
        ? '無敵'
        : incoming
          ? '加速！'
          : guard
            ? '防御'
            : p.riposte
              ? '反撃！'
              : powered
                ? speed > 0.57
                  ? '舵を戻す'
                  : '放す！'
                : p.hp === 3
                  ? '♥♥♥'
                  : p.hp === 2
                    ? '♥♥'
                    : '♥';
      const hero = this.actor(
        s,
        i,
        p.x,
        y + 0.244,
        p.z,
        0.585,
        ouch ? 'hit' : recoil ? 'punch' : speed > 0.61 ? 'ride' : 'angry',
        status,
        Math.sin(track) * 0.516,
        0.103,
      );
      hero.shadow.visible = false;
      if (!s.vulnerable(i)) this.glitter(p.x, 0.267, p.z, s.time, 1.111);
      this.sea.contact(i, p.x + 0.036, p.z, 0.824, 0.826);
      this.wake(p.x, 0.037, p.z, s.time, speed / 2.89, 0.883, p.yaw);
      if (this.labels.local.includes(i) && aim && s.frame - p.shot >= s.reload)
        this.pins[i].add(aim.dst.x, 0.121, aim.dst.z, (powered ? s.blast : s.glancing) / 0.824, 3 * s.time);
    }
    for (const shell of s.shots) {
      const age = (s.frame - shell.land) / 60;
      const { src, dst } = shell;
      if (age >= 0) {
        this.spray.burst(v(dst.x, 0.27, dst.z), age, shell.radius, shell.victim < 0 || shell.parried);
        continue;
      }
      const flight = shell.land - shell.fired,
        t = (s.frame - shell.fired) / flight;
      const arc = (u: number) => {
        const a = 0.15 + 0.85 * u;
        return v(
          src.x + (dst.x - src.x) * a,
          0.723 - 0.454 * u + u * (1 - u) * (2.56 + flight * 0.091),
          src.z + (dst.z - src.z) * a,
        );
      };
      const pos = arc(t);
      this.pins[shell.player].add(dst.x, 0.128, dst.z, shell.radius / 0.824, 4 * s.time);
      if (shell.charged) this.gold.add(dst.x, 0.032, dst.z, shell.radius * (1 - t), 5 * s.time);
      this.projectiles.add(pos.x, pos.y, pos.z, shell.charged ? 1.22 : 0.71, s.time * 5, 0.19);
      for (let k = 1; k <= 7; k++) {
        if (t < k * 0.019) break;
        const trail = arc(t - k * 0.019),
          r = 0.236 - 0.017 * k;
        this.spray.add(trail.x, trail.y, trail.z, r, r, k === 1 ? 0xffe773 : 0xfdb056, 0.678 - 0.082 * k, 0);
      }
      if (t < 0.211) this.spray.burst(arc(0), t, 0.588);
    }
    const me = s.crew[this.focusSeat],
      ready = s.frame - me.shot >= s.reload;
    const warning = !!s.threat(this.focusSeat, 23) && s.frame - me.boost >= s.dash;
    const charged = s.powered(this.focusSeat);
    const text = !s.afloat(this.focusSeat)
      ? '船を修理中…'
      : warning
        ? '今だ！ 加速で防ごう'
        : s.frame - me.guarded < 32
          ? '防御成功！ 次は金弾'
          : s.frame - me.crash < 23
            ? '被弾！'
            : me.riposte
              ? '金弾！ すぐ撃てるよ'
              : charged
                ? Math.hypot(me.vx, me.vz) > 0.57
                  ? '舵を戻して狙おう'
                  : '放して金弾！'
                : s.charge(this.focusSeat) > s.fuse
                  ? 'ためすぎ！ 放そう'
                  : s.frame < 155
                    ? '金色までためて放す！'
                    : '';
    this.hud.note(
      this.hud.shared ? (s.time < 3.2 ? '止まって金弾！ 着弾直前の加速で防御' : '') : text,
      warning || s.frame - me.crash < 23 ? 'warn' : 'gold',
    );
    if (!ready) this.hud.meter('砲弾', (s.frame - me.shot) / s.reload, '装填中', '#29dfee');
    else
      this.hud.meter(
        'ため',
        s.charge(this.focusSeat) / (s.fuse + 8),
        charged ? '金弾' : me.charging < 0 ? '発射OK' : '通常',
        charged ? '#ffc823' : '#29dfee',
        s.gold / (s.fuse + 8),
        s.fuse / (s.fuse + 8),
      );
  }
  protected override gauge(s: Pirates, i: number) {
    const p = s.crew[i];
    return !s.afloat(i)
      ? '修理中'
      : p.points + '点　' + (s.powered(i) ? '金弾' : s.frame - p.shot >= s.reload ? 'OK' : '装填中');
  }
}
