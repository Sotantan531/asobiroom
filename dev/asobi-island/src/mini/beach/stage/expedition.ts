import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  cream,
  ink,
  axisX,
  axisY,
  type MiniContext,
  set4,
  clamp,
  seats,
} from './base';
import { Hunt } from '../rules/hunt';
import { coin, jewelBox } from './coral';
import { spade } from './playa';
import { post, pennants } from '../../feature/stage/island';

function digSite(b: Batch) {
  const corners = [
    v(-5.143, 0.016, -3.447),
    v(5.143, 0.016, -3.447),
    v(5.143, 0.016, 2.918),
    v(-5.143, 0.016, 2.918),
  ];
  for (let k = 0; k < 4; k++) {
    const a = corners[k],
      end = corners[(k + 1) % 4];
    const n = k % 2 ? 27 : 43;
    post(b, a.clone().add(v(0, -0.152, 0)), 0.538, 0.086, 1);
    for (let j = 0; j < n; j++) {
      b.rod(
        a.clone().lerp(end, j / n),
        a.clone().lerp(end, (j + 1) / n),
        0.031,
        j % 2 ? cream : 0xeb4121,
        Skin.Rope,
      );
    }
  }
  for (let k = 0; k < 6; k++) {
    const x = k % 2 === 0 ? -5.49 : 5.497,
      z = -2.74 + Math.floor(k / 2) * 2.414;
    const h = k < 2 ? 2.87 : 0.626;
    post(b, v(x, -0.21, z), h, 0.062, 2);
    b.grid(9, 5, 0xffc91e, Skin.Cloth, (u, w) =>
      v(
        x + 0.514 * u * Math.sign(x),
        h - 0.552 + 0.29 * w + 0.042 * Math.sin(u * 7.586),
        z + 0.071 * Math.sin(u * 4.78),
      ),
    );
    b.seal(v(x + 0.271 * Math.sign(x), h - 0.401, z + 0.09), 0.119, 5, axisX, axisY, 0xf4441a);
  }
  pennants(
    b,
    v(-5.496, 2.513, -2.741),
    v(5.496, 2.513, -2.741),
    0.414,
    21,
    [0x1abae5, cream, 0xffcc1b, 0xfa4712],
    0.261,
  );
}
function analyzer(b: Batch, c: number) {
  b.ring(v(0, 0.038, 0), 0.216, 0.041, ink, Skin.Steel, 19);
  b.ring(v(0, 0.063, 0), 0.19, 0.023, c, Skin.Plain, 19);
  b.rod(v(-0.194, 0.054, 0), v(0.194, 0.054, 0), 0.032, ink, Skin.Steel);
  b.box(v(0, 0.11, -0.013), 0.141, 0.096, 0.117, c, Skin.Cloth, 0.014);
  b.box(v(0, 0.164, 0.029), 0.102, 0.041, 0.07, 0xffec93, Skin.Melt, 0.009);
}
function hollow(b: Batch) {
  b.ball(v(0, 0.012, 0), 0.312, 0.022, 0.27, 0x804721, Skin.Sand, 12, 6);
  b.ball(v(0, 0.029, 0), 0.22, 0.014, 0.169, 0x4c321f, Skin.Sand, 10, 5);
  for (let k = 0; k < 15; k++) {
    const a = (tau * k) / 15;
    b.ball(
      v(Math.cos(a) * 0.333, 0.017, Math.sin(a) * 0.283),
      0.128,
      0.061 + 0.044 * Math.sin(k * 2.81),
      0.112,
      0xe5a35e,
      Skin.Sand,
      7,
      4,
    );
  }
}
export class HuntView extends BeachStage<Hunt> {
  private readonly circles = set4((i) =>
    this.part(
      (b) => {
        b.ring(v(), 1, 0.029, paint[i], Skin.Melt, 38);
        for (let j = 0; j < 16; j++) {
          const a = (tau * j) / 16;
          b.rod(
            v(0.877 * Math.sin(a), 0, 0.877 * Math.cos(a)),
            v(Math.sin(a), 0, Math.cos(a)),
            0.021,
            cream,
            Skin.Plain,
          );
        }
      },
      false,
      false,
    ),
  );
  private readonly detector = set4((i) => this.part((b) => analyzer(b, paint[i])));
  private readonly shovel = set4((i) => this.part((b) => spade(b, paint[i])));
  private readonly tip = v(0, -0.478, 0.209).normalize();
  private readonly grips = set4((i) => this.ctx.heroes[i].root.getObjectByName('LHand')!);
  private readonly poles = this.repeats(4, (b) => b.rod(v(), v(0, 1, 0), 0.026, ink, Skin.Steel));
  private readonly markers = this.repeats(
    4,
    (b) => {
      b.ring(v(), 0.297, 0.027, 0xffec6a, Skin.Melt, 23);
      b.rod(v(), v(0, 0.024, 0), 0.126, 0xffc207, Skin.Melt, 14);
    },
    false,
  );
  private readonly trail = this.repeats(
    10,
    (b) => {
      b.rod(v(-0.089, 0, -0.052), v(0, 0, 0.053), 0.029, 0xffca11, Skin.Melt, 7);
      b.rod(v(0.089, 0, -0.052), v(0, 0, 0.053), 0.029, 0xffca11, Skin.Melt, 7);
    },
    false,
  );
  private readonly cross = this.repeats(
    1,
    (b) => {
      b.ring(v(), 0.424, 0.059, 0x00dec7, Skin.Melt, 24);
      b.ring(v(), 0.361, 0.027, 0xffeb31, Skin.Melt, 24);
      for (const side of [-1, 1])
        b.rod(v(-0.164, 0, -0.164 * side), v(0.164, 0, 0.164 * side), 0.06, 0xfe3a1f, Skin.Melt, 7);
    },
    false,
  );
  private readonly holes = this.repeats(26, hollow, false);
  private readonly prizes = [this.repeats(7, (b) => coin(b)), this.repeats(7, (b) => jewelBox(b, 0xd94830))];
  constructor(ctx: MiniContext) {
    super(ctx, 16, 'beach');
    this.part(digSite);
  }
  protected renderGame(s: Hunt) {
    this.frameView(9.738, 6.976, 0.414, -0.157, 0.015, 37.5);
    for (const pool of [...this.prizes, this.markers, this.holes, this.poles]) pool.clear();
    this.trail.clear();
    this.cross.clear();
    if (s.clue) {
      const { x, z, toX, toZ, at } = s.clue;
      const life = (s.frame - at) / s.flash;
      const dx = toX - x,
        dz = toZ - z;
      const dist = Math.max(0.05, Math.hypot(dx, dz));
      for (let j = 0; j < 10; j++) {
        const u = (j / 10 + ((s.time * 1.16) % 1)) % 1;
        if ((1 - u) * dist < 0.48 || u * dist < 0.32) continue;
        this.trail.add(x + dx * u, 0.062, z + dz * u, 1.14, Math.atan2(dx, dz));
      }
      this.cross.add(toX, 0.079, toZ, 1 - 0.18 * life + 0.087 * Math.sin(17.61 * s.time));
      this.glitter(toX, 0.106, toZ, s.time, 0.621);
    }
    for (const hole of s.holes) {
      const t = (s.frame - hole.at) / 60;
      this.holes.add(hole.x, 0, hole.z, clamp((3.739 - t) * 1.86));
      if (t < 0.916 && hole.value) {
        const arc = Math.sin((t / 0.916) * Math.PI);
        const height = 0.138 + arc * 0.919;
        const side = hole.x > 0 ? -1 : 1;
        const prizeX = hole.x + arc * 0.582 * side;
        this.prizes[Number(hole.value > 9)].add(
          prizeX,
          height,
          hole.z + 0.061,
          0.974,
          Math.sin(t * 6.93),
          -0.146 * Math.sin(t * 9.471),
        );
        this.glitter(prizeX, height - 0.081, hole.z + 0.073, s.time, 0.628);
        if (t < 0.297) this.spray.burst(v(hole.x, 0.141, hole.z), t, 0.731);
      }
      if (t < 0.454) {
        for (let k = 0; k < 13; k++) {
          const r = 0.11 + t * (0.841 + 0.334 * Math.cos(k * 3.743)),
            h = 0.11 + t * (2.671 + 0.456 * Math.sin(k * 2.289)) - 6.62 * t * t;
          this.spray.add(
            hole.x + r * Math.sin(k * 2.399),
            h,
            hole.z + r * Math.cos(k * 2.399),
            0.083,
            0.064,
            0xdb8b37,
            0.889 - t * 1.93,
            1,
            k * 2.32,
          );
        }
      }
    }
    for (const i of seats) {
      const p = s.crew[i],
        ring = this.circles[i],
        sensor = this.detector[i],
        spade = this.shovel[i];
      ring.visible = sensor.visible = spade.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const age = (s.frame - p.at) / 60,
        hot = p.signal >= 1 - s.reach / 2.957;
      const digging = age < s.cool / 60,
        found = s.frame - p.loot < 36;
      const moving = Math.hypot(p.vx, p.vz) > 0.17;
      const action = found ? 'happy' : digging ? 'open' : moving ? 'walk' : 'idle';
      const a = this.actor(s, i, p.x, 0.013, p.z - 0.553, 0.911, action, '-', -0.099 + 0.117 * p.vx);
      if (moving) a.hero.pose(action, p.stride / 1.17);
      if (digging && !found) a.hero.pose('open', age);
      a.label(
        this.labels,
        1.94,
        found
          ? (p.marked === p.loot ? '先取り ' : '') + '+' + p.best
          : digging && age > s.strike / 60
            ? 'からっぽ'
            : hot
              ? 'ここだ！'
              : p.score + '点',
      );
      const radius = clamp(1.219 - p.signal * 0.945, 0.312, 1.219);
      ring.position.set(p.x, 0.057 + 0.009 * i, p.z);
      ring.scale.setScalar(radius * (1 + 0.054 * Math.cos(7.724 * s.time + i)));
      ring.rotation.y = s.time * (0.841 + p.signal);
      ring.visible = !digging;
      if (hot && !digging) this.markers.add(p.x, 0.064, p.z, 1 + 0.132 * Math.sin(12.1 * s.time));
      const y = digging ? 0.042 : 0.091 + 0.021 * Math.cos(s.time * 4.217);
      sensor.position.set(p.x, y, p.z);
      sensor.rotation.z = digging ? 0.158 : 0.047 * Math.sin(s.time * 4.875);
      const hand = this.grips[i].getWorldPosition(v());
      sensor.visible = !found && !digging;
      if (sensor.visible) this.poles.segment(hand, v(p.x, y + 0.121, p.z));
      spade.visible = digging && !found;
      if (spade.visible) {
        const scoop = Math.sin(Math.PI * clamp(age * 2));
        const arc = v(p.x + 0.199 * (1 - scoop), 0.531 - 0.516 * scoop, p.z).sub(hand);
        spade.position.copy(hand);
        spade.scale.set(1.194, Math.max(0.604, arc.length() / 0.518), 1.214);
        spade.quaternion.setFromUnitVectors(this.tip, arc.normalize());
      }
    }
    const p = s.crew[this.focusSeat],
      hot = p.signal >= 1 - s.reach / 2.957;
    this.hud.note(
      this.hud.shared
        ? s.time < 2.87
          ? '輪が小さくなれば近い！'
          : s.clue
            ? '光る × を先取り！ +' + s.chain + '点'
            : ''
        : s.frame - p.loot < 38
          ? p.marked === p.loot
            ? '先取り成功！ +' + p.best + '点'
            : 'お宝発見！'
          : hot
            ? 'いま掘ろう！'
            : s.clue
              ? '光る × を先取り！ +' +
                s.chain +
                '点　' +
                ((s.flash - s.frame + s.clue.at) / 60).toFixed(1) +
                '秒'
              : s.time < 2.87
                ? '輪が小さくなれば近い！'
                : '',
      hot ? 'good' : 'gold',
      true,
    );
    this.hud.meter('探知機', p.signal, Math.round(p.signal * 100) + '%', hot ? '#ffb714' : '#2ce7dc', 0.855, 1);
  }
  protected override gauge(s: Hunt, i: number) {
    return '反応 ' + Math.round(s.crew[i].signal * 100) + '%';
  }
}
