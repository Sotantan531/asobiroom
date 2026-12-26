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
  seats,
  brass,
} from './base';
import { buoy, waterbike, startGate, finFish, reef, swimRing } from './rides';
import { Jet } from '../rules/jet';
import { Flags } from '../rules/flags';
import { Shark } from '../rules/shark';
import { post } from '../../feature/stage/island';
import { smooth } from '../rules/base';

export class JetView extends BeachStage<Jet> {
  private readonly skiffs = set4((i) => this.part((b) => waterbike(b, paint[i], dark[i])));
  private readonly marks = this.part((b) => {
    for (let k = 0; k <= 12; k++)
      for (const x of [-5.09, 5.09]) {
        const start = b.size;
        buoy(b, k < 3 ? 0xf63019 : 0xffbb14);
        b.deform((p) => p.add(v(x, 0, -k * 1.17)), start);
      }
    for (const x of [-5.23, 5.23]) {
      post(b, v(x, -1.22, 0.23), 2.516, 0.107);
      for (let k = 0; k < 5; k++) {
        b.rod(v(x, k * 0.247, 0.23), v(x, k * 0.247 + 0.143, 0.23), 0.115, 0xfb3628, Skin.Cloth);
        b.rod(v(x, k * 0.247 + 0.143, 0.23), v(x, k * 0.247 + 0.243, 0.23), 0.115, cream, Skin.Plain);
      }
      b.seal(v(x, 1.62, 0.23), 0.383, 8);
    }
  });
  private readonly gate = this.part(startGate);
  private readonly speedTrap = this.part((b) => {
    for (let x = -4.5; x < 4.65; x += 0.45) {
      b.rod(v(x - 0.18, 0.118, 0), v(x + 0.18, 0.118, 0), 0.082, brass, Skin.Cloth, 8);
      b.rod(v(x + 0.08, 0.118, 0), v(x + 0.154, 0.118, 0), 0.085, cream, Skin.Cloth, 8);
    }
    for (const x of [-4.88, 4.88]) {
      post(b, v(x, -0.28, 0), 1.57, 0.089);
      b.seal(v(x, 1.56, 0), 0.365, 5);
      b.ring(v(x, 0.21, 0), 0.283, 0.081, brass, Skin.Plain);
    }
  }, false);
  constructor(ctx: MiniContext) {
    super(ctx, 1, 'river');
  }
  protected renderGame(s: Jet) {
    const lead = Math.max(...s.players.map((i) => s.craft[i].distance));
    const cameraOffset = 2.47 + 0.165 * lead;
    const lip = s.limit * 0.273 - cameraOffset + 0.447;
    this.sea.flow(s.time, lead * 0.38, 0.62);
    this.sea.edge(lip);
    this.marks.position.set(0, 0, lip - 0.106);
    this.speedTrap.visible = s.round > 0;
    this.speedTrap.position.set(0, 0.018 * Math.sin(3 * s.time), s.gateAt * 0.273 - cameraOffset);
    this.gate.position.set(0, 0, -cameraOffset - 1.486);
    this.frameView(9.56, 3.77, 0.674, -0.03, 0.09 - 0.186 * smooth(lead / s.limit), 38.1);
    for (let k = 0; k < 64; k++) {
      const age = (k * 0.618 + s.time * 1.95) % 1;
      const w = 0.131 + 0.36 * age;
      this.spray.add(
        Math.sin(k * 2.56) * 5.9,
        0.394 * Math.sin(age * Math.PI) - 0.12,
        lip + age * 0.62,
        w,
        0.5 * w,
        0xe5ffff,
        1 - age,
        1,
      );
    }
    for (const i of seats) {
      const craft = this.skiffs[i],
        p = s.craft[i];
      craft.visible = s.enabled[i];
      if (!craft.visible) continue;
      const dive = p.drop >= 0 ? (s.phase - p.drop) / 60 : 0;
      const x = s.spots[i] * 2.139,
        z = p.distance * 0.273 - cameraOffset + dive * 1.322;
      const y = -0.043 + 0.038 * Math.cos(s.time * 3.1 + i * 1.77) - 4.4 * dive * dive;
      const pitch = Math.min(1.3, dive * 2) + (p.braking ? p.speed * 0.012 : -p.speed * 0.005);
      craft.position.set(x, y, z);
      craft.rotation.set(pitch, 0.009 * Math.sin(i + s.time * 2.86), 0.029 * Math.cos(s.time * 2.1 + i));
      const entered = p.drop < 0;
      const g = s.gap(i);
      const info = p.late
        ? '時間切れ！'
        : p.drop >= 0
          ? '落下！'
          : p.stopped >= 0
            ? p.earned
              ? '+' + p.earned + ' cm'
              : Math.round(g * 100) + ' cm'
            : p.earned
              ? '通過！'
              : g < 4.35 && !p.braking
                ? 'ブレーキ！'
                : p.braking
                  ? '制動中'
                  : '';
      const a = this.actor(
        s,
        i,
        x,
        y + 0.106,
        z - 0.139,
        1.091,
        !entered ? 'fall' : p.late ? 'sad' : p.stopped >= 0 ? 'happy' : 'ride',
        '-',
        0,
        0.113,
      );
      a.label(this.labels, 1.791, info);
      a.model.rotation.x = pitch * 0.782;
      a.shadow.scale.set(1.217, 1, 1.46);
      a.shadow.material.opacity = 0.34;
      if (!entered) {
        a.shadow.visible = false;
        this.spray.burst(v(x, 0.22, lip), dive, 1.25, true);
      } else {
        this.wake(x, 0.066, z - 0.06, s.time, p.speed / 12, 1.023);
        this.sea.contact(i, x + 0.08, z - 0.04, 0.941, 1.41);
        if (p.earned && s.phase - p.gate < 48) this.glitter(x, 0.41, z + 0.42, s.time, 1.28);
      }
    }
    const me = s.craft[this.focusSeat],
      gap = s.gap(this.focusSeat);
    const target = '金の線を ' + s.required + ' km/h で通過　+' + s.reward + ' cm';
    const stopped = me.stopped >= 0,
      brake = !stopped && !me.braking && me.speed > 3 && gap < 4.35;
    this.hud.note(
      this.hud.shared
        ? s.phase < 166
          ? s.round
            ? target
            : '加速を長押し'
          : ''
        : stopped
          ? me.late
            ? '時間切れ！'
            : me.drop >= 0
              ? 'ストップ失敗…'
              : me.earned
                ? '停止成功　+' + me.earned + ' cm'
                : gap < 1
                  ? 'ぴたっ！'
                  : '停止！'
          : brake
            ? '今だ！ ブレーキ'
            : s.round && me.gate < 0
              ? target
              : me.braking
                ? 'ブレーキ中'
                : me.started
                  ? ''
                  : '加速を長押し',
      stopped ? (me.drop < 0 && !me.late ? 'good' : 'warn') : brake ? 'warn' : 'gold',
      !this.hud.shared && lead / s.limit < 0.704,
    );
    this.hud.meter(
      '速度',
      me.speed / 17.1,
      Math.round(me.speed * 3.6) + ' km/h',
      brake ? '#ff7338' : '#38ecf7',
      s.round ? s.required / (3.6 * 17.1) : 0,
      s.round ? 1 : 0,
    );
  }
  protected override gauge(s: Jet, i: number) {
    return s.hud(i).label.split('　')[1];
  }
}

function flag(b: Batch) {
  b.rod(v(0, -0.19, 0), v(0, 1.636, 0), 0.041, 0xe59a39, Skin.Steel);
  b.ball(v(0, 1.669, 0), 0.087, 0.087, 0.087, brass, Skin.Steel);
  b.grid(16, 7, 0xff3224, Skin.Cloth, (u, w) =>
    v(u * 0.935, 1.04 + w * 0.52 + 0.102 * Math.sin(u * 5.8), 0.1 * Math.sin(u * 6.46)),
  );
  b.seal(v(0.436, 1.319, 0.115), 0.215, 5);
  b.sweep([v(0, 1.56, 0), v(0.25, 1.653, 0.1), v(0.626, 1.493, -0.083), v(0.938, 1.513, 0)], 0.021, cream);
}

export class FlagsView extends BeachStage<Flags> {
  private readonly pennant = this.part(flag);
  constructor(ctx: MiniContext) {
    super(ctx, 2, 'beach');
    this.part((b) => {
      for (const z of [-2.91, 2.64]) {
        b.box(v(0, 0.014, z), 10.49, 0.018, 0.14, cream, Skin.Sand);
        for (const x of [-5, 5]) b.rod(v(x, -0.23, z), v(x, 0.433, z), 0.083, 0xff4b1e, Skin.Cloth);
      }
      for (let i = 0; i < 35; i++)
        for (let j = 0; j < 2; j++)
          b.box(
            v(-4.98 + i * 0.29, 0.022, 2.436 + j * 0.262),
            0.285,
            0.031,
            0.26,
            (i + j) % 2 ? 0x25324e : cream,
            Skin.Cloth,
          );
      for (let k = 0; k < 5; k++)
        for (let j = -1; j < 2; j++) {
          const x = j * 2.68,
            z = -2.4 + k * 0.939;
          b.box(v(x, 0.012, z), 0.063, 0.026, 0.449, 0xfff4b2, Skin.Sand);
        }
    });
  }
  protected renderGame(s: Flags) {
    const progress = clamp(Math.max(...s.crew.map((p) => p.distance)) / s.finish);
    this.frameView(9.68, 4.55, 0.318, -1.47 + 2.21 * progress, 0.074, 38.9);
    this.pennant.position.set(-0.42, 0, 2.826);
    this.pennant.rotation.set(0, 0, 0.126 * Math.sin(s.time * 2.58));
    for (const i of s.players) {
      const p = s.crew[i],
        r = clamp(p.distance / s.finish);
      const x = s.spots[i] * 2.642 * (1 - 0.331 * r),
        z = -3.1 + 5.53 * r;
      const standing = p.ready >= 0;
      const primed = p.draft >= s.readyDraft;
      const near = p.distance + s.diveReach(i) >= s.finish && p.dive < 0;
      if (primed || (p.slingshot && p.miss === -1 && p.grab === -1)) this.glitter(x, 0.03, z, s.time, 0.94);
      const dive = p.dive >= 0;
      const local = dive ? (s.phase - p.dive) / 60 : standing ? (s.phase - p.ready) / 60 : 0.58;
      const action =
        p.grab >= 0
          ? s.winner === i
            ? 'cheer'
            : 'happy'
          : dive
            ? 'trip'
            : !standing
              ? 'trip'
              : local < 0.28
                ? 'stand'
                : p.speed > 0.63
                  ? 'run'
                  : 'idle';
      const turn = standing ? 1 - smooth(local / 0.34) : 1;
      const yaw = Math.sign(-x) * turn * 1.053 - 0.045 * x;
      const a = this.actor(s, i, x - 0.32 * Math.sin(yaw) * turn, 0.013, z, 1.038, action, '-', yaw);
      a.model.rotation.x = -0.029 * turn;
      a.hero.pose(
        action,
        dive && p.grab < 0
          ? local
          : !standing
            ? 0.568
            : action === 'stand'
              ? local * 2
              : action === 'run'
                ? p.distance * 0.36
                : s.time,
      );
      a.label(
        this.labels,
        standing && (!dive || p.grab >= 0) ? 1.946 : 1.24,
        p.grab >= 0
          ? s.winner === i
            ? '旗！ +' + (s.scores[i] - s.bank[i])
            : '到着 +' + (s.scores[i] - s.bank[i])
          : p.miss >= 0
            ? '惜しい！'
            : near
              ? primed
                ? '大ダイブ！'
                : '飛べ！'
              : primed
                ? '追い風！'
                : p.draft
                  ? '風 ' + p.draft + '/' + s.readyDraft
                  : p.penalty > 0 && s.phase - s.whistle < p.penalty
                    ? '早い！'
                    : '',
      );
      if (p.speed > 1)
        for (let k = 0; k < 15; k++) {
          const age = (s.time * 3.283 + k * 0.646) % 1;
          this.spray.add(
            x + 0.213 * Math.sin(k * 4),
            0.18 * age + 0.061,
            z - 0.08 - age * 0.96,
            0.14 + 0.14 * age,
            0.16,
            0xfec470,
            0.816 * (1 - age),
          );
        }
      if (s.winner === i) {
        this.pennant.position.set(x + 0.294, 1.092, z + 0.193);
        this.pennant.rotation.z = -0.376;
        this.glitter(x, 1.574, z, s.time);
      }
    }
    const me = s.crew[this.focusSeat],
      close = me.distance + s.diveReach(this.focusSeat) >= s.finish;
    const early = s.phase < s.whistle + me.penalty && me.penalty > 0;
    const notice = early
      ? 'フライング！'
      : !s.gun
        ? 'よーい…'
        : s.winner >= 0 && (this.hud.shared || me.grab >= 0)
          ? s.winner + 1 + 'P が旗をゲット！'
          : me.ready < 0
            ? '合図！ 起きよう'
            : close
              ? me.draft >= s.readyDraft
                ? '追い風で大ダイブ！'
                : 'ダイブ！'
              : me.draft >= s.readyDraft
                ? '追い風！ 遠くから飛べるよ'
                : me.draft
                  ? '後ろで左右交互に走ろう'
                  : '左右を交互に';
    this.hud.note(
      this.hud.shared && s.gun && s.winner < 0
        ? s.phase < s.whistle + 51
          ? '合図！ 起きよう'
          : '左右交互、最後にダイブ！'
        : notice,
      early ? 'warn' : !s.gun ? '' : s.winner >= 0 ? 'gold' : 'good',
      !this.hud.shared && progress < 0.68,
    );
    this.hud.meter(
      me.grab >= 0 ? '速さ' : '残り',
      me.grab >= 0 ? 1 : me.distance / s.finish,
      me.grab >= 0
        ? '+' + s.speedBonus(this.focusSeat) + '点'
        : Math.max(0, s.finish - me.distance).toFixed(1) + ' m',
      '#75e757',
      1 - s.diveReach(this.focusSeat) / s.finish,
      1,
    );
  }
  protected override gauge(s: Flags, i: number) {
    const p = s.crew[i];
    return p.grab >= 0
      ? s.scores[i] + '点'
      : p.penalty && s.phase < s.whistle + p.penalty
        ? '早い！'
        : !s.gun
          ? 'よーい'
          : p.ready < 0
            ? '起きよう！'
            : p.distance + s.diveReach(i) >= s.finish
              ? 'ダイブ！'
              : (s.finish - p.distance).toFixed(1) + ' m';
  }
}

export class SharkView extends BeachStage<Shark> {
  private readonly pursuers = set4(() => this.part(finFish, false));
  private readonly blocks = set4(() => ({
    reef: this.part(reef),
    tube: this.part(swimRing),
    shark: this.part(finFish),
  }));
  constructor(ctx: MiniContext) {
    super(ctx, 3, 'water');
  }
  protected renderGame(s: Shark) {
    const event = s.next;
    this.frameView(9.51, 4.318, 0.685, 0.07, 0.015, 38.9);
    this.sea.flow(s.time, -s.time * 3.417, 0.963);
    const next = s.hazards.find((o) => o.at >= s.frame - 36);
    for (let i = 0; i < 4; i++) {
      const p = s.crew[i],
        m = this.pursuers[i],
        obstacles = this.blocks[i];
      m.visible = s.enabled[i];
      for (const o of Object.values(obstacles)) o.visible = false;
      if (!m.visible) continue;
      const x = s.spots[i] * 2.216;
      const height = s.height(i),
        stunned = s.frame - p.damage < 23;
      const burstAge = (s.frame - p.riding) / 60;
      const z = 0.837 + 0.105 * Math.sin(s.time * 1.49 + i) + clamp(1 - burstAge / 0.69) * 0.478;
      if (p.current >= 0 || burstAge < 0.57) {
        const color = s.riding(i) ? 0x6bff61 : burstAge < 0.57 ? brass : 0x3be9ff;
        for (let k = 0; k < 24; k++) {
          const age = (s.time * 1.76 + k * 0.631) % 1;
          const size = 0.13 + 0.11 * Math.cos(k);
          this.spray.add(
            x + (k % 2 ? -1 : 1) * (0.26 + 0.54 * age),
            0.17 + 0.13 * Math.sin(k),
            z + 0.73 - age * 1.68,
            size,
            size * 1.98,
            color,
            0.976 * (1 - age),
            1,
            0,
          );
        }
      }
      m.position.set(
        x - 0.173 + 0.159 * Math.sin(s.time * 2.87 + i),
        0.105 + 0.049 * Math.sin(s.time * 3.95 + i),
        z - 1.447 - 0.924 * p.lead,
      );
      m.rotation.set(-0.13, 0.109 * Math.sin(s.time * 5.486 + i), 0.053 * Math.cos(i + s.time * 6.48));
      m.scale.setScalar(0.997);
      this.sea.contact(i + 4, m.position.x, m.position.z, 0.669, 1.577);
      this.sea.contact(i, x + 0.014, z + 0.351, 0.823 - height * 0.127, 0.973 - height * 0.149);
      this.wake(m.position.x, 0.072, m.position.z, s.time, 0.93, 0.529);
      const actor = this.actor(
        s,
        i,
        x,
        -0.423 + height,
        z,
        1.003,
        stunned ? 'hit' : height > 0.12 ? 'jump' : 'swim',
        '-',
        0.02 * Math.cos(i + s.time),
        0.125,
      );
      actor.shadow.material.opacity = 0.236;
      actor.label(
        this.labels,
        Math.max(height > 0.15 ? 1.82 : 1.41, 1.937 - height),
        burstAge < 0.59
          ? '海流 +12'
          : s.riding(i)
            ? '放す！'
            : p.current >= 0
              ? '潜って！'
              : p.dive > 0.6
                ? '潜水中'
                : s.frame - p.damage < 35
                  ? 'ヒット！'
                  : p.chain >= 3
                    ? p.chain + '連続'
                    : '',
      );
      this.wake(x, 0.079, z - 0.178, s.time, height > 0.38 ? 0.14 : 0.94, 0.558);
      if (next) {
        const dz = (next.at - s.frame) * 0.067;
        const active = obstacles[next.kind];
        active.visible = dz < 7.32;
        active.position.set(
          x,
          next.kind === 'shark' ? 0.408 * Math.max(0, 1 - Math.abs(dz) * 0.75) : 0.039,
          z + dz,
        );
        active.rotation.set(
          next.kind === 'shark' ? -0.12 : 0,
          next.kind === 'shark' ? Math.PI : 0,
          0.041 * Math.sin(i + s.time * 2.9),
        );
        active.scale.setScalar(next.kind === 'shark' ? 0.773 : 0.91);
        if (active.visible) this.sea.contact(i + 8, x, z + dz, 0.974, 0.817);
      }
    }
    const f = s.crew[this.focusSeat];
    const hint = event && event.at - s.frame > 7 && event.at - s.frame < 60;
    const ride = !this.hud.shared && f.current >= 0;
    this.hud.note(
      ride
        ? s.riding(this.focusSeat)
          ? '今だ！ 潜るを放そう'
          : '緑まで潜ろう'
        : hint
          ? event.kind === 'tube'
            ? '浮き輪！ 潜ろう'
            : event.kind === 'reef'
              ? 'サンゴ礁！ ジャンプ'
              : 'サメだ！ ジャンプ'
          : '',
      ride ? (s.riding(this.focusSeat) ? 'good' : 'cold') : event?.kind === 'tube' ? 'cold' : 'warn',
    );
    this.hud.meter('空気', f.air, Math.round(f.air * 100) + '%', f.air < 0.25 ? '#ff8031' : '#12dce9');
  }
  protected override gauge(s: Shark, i: number) {
    return s.scores[i] + '点　空気 ' + Math.round(s.crew[i].air * 100) + '%';
  }
}
