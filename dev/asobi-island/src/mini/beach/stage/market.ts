import {
  BeachStage,
  Batch,
  Skin,
  v,
  paint,
  dark,
  cream,
  type MiniContext,
  set4,
  clamp,
  brass,
  seats,
  axisY,
} from './base';
import { blindfold, crate, fruit, half, melon, staff } from './produce';
import { Melon } from '../rules/melon';
import { Fruit } from '../rules/fruit';
import { smooth } from '../rules/base';

function court(b: Batch, c: number, index: number) {
  for (const side of [-1, 1]) {
    b.rod(v(side * 1.281, 0.013, -3.16), v(side * 1.281, 0.013, 2.941), 0.028, cream, Skin.Rope);
    for (const z of [-3.16, 2.941]) {
      b.rod(v(side * 1.281, -0.21, z), v(side * 1.281, 0.23, z), 0.056, c, Skin.Cloth);
      b.ball(v(side * 1.281, 0.231, z), 0.063, 0.042, 0.063, brass, Skin.Steel);
    }
  }
  for (let k = 0; k < 5; k++) {
    const z = -1.71 + k * 0.944;
    for (let j = 0; j < 5; j++) b.box(v((j - 2) * 0.54, -0.008, z), 0.186, 0.021, 0.034, 0xf4bc72, Skin.Sand);
    for (const side of [-1, 1]) b.box(v(side * 1.167, 0.009, z), 0.148, 0.017, 0.072, c, Skin.Cloth);
  }
  for (const z of [-3.16, 2.941]) b.rod(v(-1.29, 0.003, z), v(1.29, 0.003, z), 0.026, c, Skin.Rope);
  b.seal(v(0, 0.015, 2.674), 0.155, index + 5, v(1, 0, 0), v(0, 0, -1), c);
}
export class MelonView extends BeachStage<Melon> {
  private readonly courts = set4((i) => this.part((b) => court(b, paint[i], i)));
  private readonly fresh = this.repeats(4, melon);
  private readonly halves = this.repeats(8, half);
  private readonly tracks = this.repeats(
    128,
    (b) => {
      b.ball(v(0, 0, 0.04), 0.074, 0.016, 0.086, 0xd08b47, Skin.Sand, 7, 4);
      b.ball(v(0, 0, -0.072), 0.056, 0.016, 0.054, 0xd08b47, Skin.Sand, 7, 4);
      for (let i = -1; i <= 1; i++)
        b.ball(v(i * 0.053, 0.002, 0.134), 0.019, 0.015, 0.025, 0xc3843c, Skin.Sand, 6, 4);
    },
    false,
  );
  private readonly kits = set4((i) => ({
    mask: this.part((b) => blindfold(b, paint[i])),
    rod: this.part((b) => staff(b, paint[i])),
    cursor: this.part(
      (b) => {
        b.ring(v(), 0.334, 0.029, cream, Skin.Plain, 24);
        b.ring(v(), 0.292, 0.026, paint[i], Skin.Cloth, 24);
        b.rod(v(0, -0.009, 0), v(0, 0.007, 0), 0.049, paint[i], Skin.Plain);
      },
      false,
      false,
    ),
    head: this.actors[i].hero.root.getObjectByName('Head')!,
    grip: this.actors[i].hero.root.getObjectByName('LHand')!,
  }));
  constructor(ctx: MiniContext) {
    super(ctx, 4, 'beach');
  }
  protected renderGame(s: Melon) {
    this.frameView(9.26, 7.66, 0.19, 0.047, 0, 36.8);
    this.tracks.clear();
    this.fresh.clear();
    this.halves.clear();
    for (const i of seats) {
      const kit = this.kits[i],
        panel = this.courts[i],
        p = s.crew[i],
        target = s.targets[i];
      panel.visible = kit.mask.visible = kit.rod.visible = kit.cursor.visible = s.enabled[i];
      if (!panel.visible) continue;
      const lane = s.spots[i] * 2.66;
      panel.position.x = lane;
      const x = lane + p.x,
        z = p.z,
        impact = p.strike < 0 ? -1 : (s.phase - p.strike) / 60;
      const active = p.strike < 0 && s.covered && s.phase < s.until;
      const reveal = impact >= s.contact / 60 || !s.covered;
      const hit = p.error < 0.359;
      const after = impact - s.contact / 60;
      const moving = active && Math.hypot(p.vx, p.vz) > 0.09;
      const action =
        impact >= 0
          ? after < 0.22
            ? 'punch'
            : hit
              ? 'cheer'
              : 'sad'
          : moving
            ? 'walk'
            : s.phase >= s.until
              ? 'tired'
              : 'idle';
      const a = this.actor(
        s,
        i,
        x,
        0.014,
        z - 0.598,
        0.844,
        action,
        '-',
        moving ? clamp(p.vx * 0.104, -0.26, 0.26) : 0,
      );
      if (action === 'punch') a.hero.pose('punch', impact);
      if (action === 'walk') a.hero.pose('walk', p.stride / 0.936);
      a.label(
        this.labels,
        1.91,
        after >= 0 ? '+' + p.value : !active && p.strike < 0 && s.phase >= s.until ? '時間切れ' : '',
      );
      kit.mask.visible = s.covered && !reveal;
      kit.mask.matrixAutoUpdate = false;
      kit.head.updateWorldMatrix(true, false);
      kit.mask.matrix.copy(kit.head.matrixWorld);
      kit.mask.matrixWorldNeedsUpdate = true;
      kit.rod.visible = after < 0.18;
      kit.grip.getWorldPosition(kit.rod.position);
      if (impact >= 0) {
        const to = v(x, 0.037, z).sub(kit.rod.position);
        const from = v(0.093, 0.879, 0.155).lerp(to, smooth(impact / (s.contact / 60)));
        kit.rod.scale.y = from.length() / 0.953;
        kit.rod.quaternion.setFromUnitVectors(axisY, from.normalize());
      } else {
        kit.rod.rotation.set(0.271, 0, -0.32);
        kit.rod.scale.y = 0.912;
      }
      for (const m of p.marks) this.tracks.add(lane + m.x, 0.003, m.z, 0.86, m.a);
      kit.cursor.visible = active || impact >= 0;
      kit.cursor.position.set(x, 0.023, z);
      kit.cursor.scale.setScalar(1 + 0.039 * Math.sin(s.time * 7.4));
      const mx = target.x + lane,
        mz = target.z;
      if (!reveal) continue;
      if (hit) {
        const t = smooth(after / 0.429),
          h = 0.271 + 0.326 * Math.sin(Math.PI * t);
        for (const side of [-1, 1])
          this.halves.add(
            mx + side * (0.074 + t * 0.349),
            h,
            mz + 0.027 * side,
            0.825,
            -side * (1.57 - t * 0.92),
            0,
            -0.066 - t * 0.521,
          );
        this.spray.burst(v(mx, 0.356, mz), after, 0.991);
        this.glitter(mx, 0.281, mz, s.time, 0.641);
      } else {
        this.fresh.add(mx, 0.294, mz, 0.891, s.time * 0.341);
        if (after >= 0) this.spray.burst(v(x, 0.071, z), after, 0.538);
        if (s.phase < s.hide) this.glitter(mx, 0.384, mz, s.time, 0.663);
      }
    }
    const p = s.crew[this.focusSeat];
    const placed = p.strike >= 0;
    const end = s.phase >= s.until;
    const note =
      s.phase < s.hide
        ? 'スイカの位置を覚えよう！'
        : placed
          ? Number.isFinite(p.error)
            ? p.error < 0.359
              ? 'お見事！'
              : '惜しい！'
            : 'えいっ！'
          : end
            ? '時間切れ！'
            : '丸い印を合わせて割ろう！';
    this.hud.note(
      this.hud.shared
        ? s.phase < s.hide
          ? '覚えよう！'
          : s.phase < s.until
            ? 'あと ' + ((s.until - s.phase) / 60).toFixed(1) + ' 秒'
            : '結果発表！'
        : note,
      placed ? (p.error < 0.359 ? 'good' : 'gold') : end ? 'warn' : s.covered ? 'cold' : 'gold',
      s.phase < s.hide || (!placed && !end),
    );
    this.hud.meter(
      'のこり',
      clamp((s.until - s.phase) / (s.until - s.hide)),
      Math.max(0, (s.until - s.phase) / 60).toFixed(1) + ' 秒',
      s.until - s.phase < 63 ? '#ff572a' : '#58e85e',
    );
  }
}

export class FruitView extends BeachStage<Fruit> {
  private readonly grips = set4((i) =>
    ['RHand', 'LHand'].map((name) => this.ctx.heroes[i].root.getObjectByName(name)!),
  );
  private readonly straps = this.repeats(8, (b) => b.rod(v(), v(0, 1, 0), 0.022, 0xc67627, Skin.Rope, 6));
  private readonly cages = set4((i) => this.part((b) => crate(b, paint[i])));
  private readonly signs = set4((i) =>
    this.part((b) => {
      b.box(v(0, 0.004, 0.254), 2.843, 0.018, 0.119, 0xffe4a3, Skin.Rope);
      for (const x of [-1.392, 1.392]) {
        b.rod(v(x, -0.184, 0.254), v(x, 0.286, 0.254), 0.048, dark[i], Skin.Wood);
        b.ball(v(x, 0.29, 0.254), 0.071, 0.068, 0.071, paint[i], Skin.Plain);
      }
      for (let k = -3; k < 4; k++) b.box(v(0.369 * k, 0.02, 0.254), 0.193, 0.031, 0.126, paint[i], Skin.Cloth);
    }),
  );
  private readonly fruit = [0, 1, 2, 3, 4].map((k) => this.repeats(36, (b) => fruit(b, k)));
  constructor(ctx: MiniContext) {
    super(ctx, 5, 'beach');
  }
  protected renderGame(s: Fruit) {
    this.frameView(10.72, 2.862, 1.662, 0.113, 0, 37.7);
    this.straps.clear();
    for (const pool of this.fruit) pool.clear();
    for (const i of seats) {
      const p = s.crew[i],
        c = this.cages[i];
      this.signs[i].visible = c.visible = s.enabled[i];
      if (!c.visible) continue;
      const lane = s.spots[i] * 3.046,
        x = lane + p.x;
      const age = (s.frame - p.last) / 60;
      const stun = s.frame - p.stun < 21;
      this.signs[i].position.x = lane;
      const step = Math.abs(p.speed) > 0.27;
      this.actor(
        s,
        i,
        x,
        0.009,
        0.041,
        0.937,
        stun ? 'hit' : age < 0.48 ? 'happy' : step ? 'run' : 'item',
        '-',
        p.speed * 0.118,
      );
      const label = age < 0.416 ? (p.bonus >= 0 ? '+' : '') + p.bonus : p.score + '点';
      if (!this.hud.shared || !this.labels.local.includes(i))
        this.hud.seat(i, label, 50 + s.spots[i] * 22.2, this.hud.shared ? 70 : 77.4);
      c.position.set(x, 0.68 + 0.034 * Math.cos(s.time * 2 + i), 0.655);
      c.rotation.z = stun ? Math.cos(age * 22) * 0.39 : -p.speed * 0.039;
      for (let k = 0; k < 2; k++) {
        this.straps.segment(
          this.grips[i][k].getWorldPosition(v()),
          c.localToWorld(v(k ? 0.359 : -0.359, 0.084, -0.203)),
        );
      }
      for (let j = 0; j < Math.min(3, p.streak); j++) {
        const place = c.localToWorld(
          v((j - 1) * 0.226, 0.177 + 0.012 * Math.sin(s.time * 5 + j), j === 1 ? 0.163 : -0.032),
        );
        this.fruit[j === 1 && p.kind !== 4 ? p.kind : (j + p.caught) % 3].add(
          place.x,
          place.y,
          place.z,
          0.417,
          s.time * 0.658 + j,
          0.128,
        );
      }
      for (let j = Math.max(0, s.cursor - 2); j < Math.min(s.drops.length, s.cursor + 6); j++) {
        const drop = s.drops[j],
          dt = (s.frame - drop.at) / 60;
        const t = 1 + (dt * 60) / drop.life;
        if (t < 0 || dt > 0.348) continue;
        const pos = lane + drop.lane + drop.drift * (1 - t);
        const y = 0.957 + 4.431 * (1 - t * t);
        const caught = p.last === drop.at;
        if (dt <= 0) {
          this.fruit[drop.kind].add(pos, y, 0.872, 1.117, Math.sin(t * 6.71) * 0.333, -t * 0.43);
          const marker = drop.kind === 4 ? 0xf81916 : drop.kind === 3 ? 0xffda0f : 0xd47713;
          this.spray.add(lane + drop.lane, 0.152, 0.872, 0.69, 0.129, marker, 0.88 * t, 2);
          if (drop.kind === 3) this.glitter(pos, y - 0.19, 0.976, s.time, 0.627);
          if (drop.kind === 4) this.spray.add(pos, y, 0.611, 1.021, 1.021, 0xff3314, 0.47, 2);
        } else if (caught) {
          this.spray.burst(v(x, 0.951, 0.759), dt, 0.626);
        } else {
          const ht = Math.max(0.211, y);
          this.fruit[drop.kind].add(pos, ht, 1.152 + dt * 0.662, 1 - dt * 2.61, dt * 9.17, dt * 4.65);
        }
      }
    }
    const p = s.crew[this.focusSeat],
      d = s.drops[s.cursor];
    this.hud.note(
      s.time < 1.8
        ? '左右でキャッチ！'
        : d && d.at - s.frame < 45 && d.kind === 4
          ? 'トゲの実をよけよう！'
          : d?.kind === 3 && d.at - s.frame < 41
            ? '金の実！'
            : '',
      d?.kind === 4 ? 'warn' : 'gold',
    );
    this.hud.meter(
      'ボーナス',
      Math.min(p.streak / 12, 1),
      '+' + Math.floor(Math.min(12, p.streak) / 4) + '点',
      '#fcc832',
    );
  }
  protected override gauge(s: Fruit, i: number) {
    return s.hud(i).label;
  }
}
