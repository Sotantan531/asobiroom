import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  cream,
  ink,
  brass,
  axisX,
  type MiniContext,
  set4,
  clamp,
  seats,
} from './base';
import { Shells } from '../rules/shells';
import { Chests } from '../rules/chests';
import { coin } from './coral';
import { smooth } from '../rules/base';

function scallop(b: Batch) {
  // Pink fluted ridges and a rolled inner lip. No distinguishing mark may track the hermit.
  const point = (u: number, w: number) => {
    const a = tau * u,
      swirl = 0.033 * Math.cos(a * 12),
      r = Math.cos((w * Math.PI) / 2) * (0.654 + swirl);
    return v(Math.sin(a) * r, 0.079 + 0.776 * Math.sin((w * Math.PI) / 2) + swirl * (1 - w), Math.cos(a) * r);
  };
  for (let k = 0; k < 12; k++) {
    b.grid(
      6,
      10,
      k % 2 ? 0xff8f84 : 0xffa67f,
      Skin.Cloth,
      (u, w) => point((u + k) / 12, w),
      (u) => 0.798 + 0.34 * Math.cos(u * tau),
    );
    b.sweep(
      Array.from({ length: 11 }, (_, j) => point(k / 12, j / 10)),
      Array.from({ length: 11 }, (_, j) => 0.019 - 0.00144 * j),
      0xffe6cf,
      Skin.Plain,
      6,
    );
  }
  b.ring(v(0, 0.087, 0), 0.629, 0.056, 0xffe8cd, Skin.Plain, 38);
  b.ring(v(0, 0.131, 0), 0.638, 0.023, 0xe83c29, Skin.Plain, 38);
  b.sweep(
    Array.from({ length: 26 }, (_, k) => {
      const a = k * 0.391,
        r = 0.241 - k * 0.0094;
      return v(Math.cos(a) * r, 0.826 + 0.131 * Math.sin(k * 0.07), Math.sin(a) * r);
    }),
    Array.from({ length: 26 }, (_, k) => 0.082 - 0.00225 * k),
    0xf67367,
    Skin.Plain,
    9,
  );
  b.seal(v(0, 0.347, 0.614), 0.189, 5, axisX, v(0, 0.902, -0.411), brass);
}
function hermit(b: Batch) {
  b.ball(v(0, 0.346, 0), 0.371, 0.293, 0.379, 0xec4319, Skin.Plain, 18, 10);
  b.ball(v(0, 0.308, 0.166), 0.311, 0.192, 0.274, 0xffdba3, Skin.Plain, 16, 9);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      b.sweep(
        [
          v(side * 0.236, 0.271, -0.18 + j * 0.183),
          v(side * 0.401, 0.241, -0.142 + j * 0.211),
          v(side * (0.572 - 0.041 * j), 0.046, -0.181 + j * 0.222),
        ],
        [0.081, 0.068, 0.026],
        0xff4720,
        Skin.Plain,
        6,
      );
    const eye = v(side * 0.126, 0.691, 0.168);
    b.rod(v(side * 0.08, 0.447, 0.044), eye, 0.031, 0xfa421a);
    b.ball(eye, 0.121, 0.129, 0.108, cream, Skin.Plain, 14, 8);
    b.ball(v(side * 0.132, 0.686, 0.26), 0.069, 0.089, 0.045, ink);
    b.ball(v(side * 0.126 - 0.017, 0.724, 0.3), 0.021, 0.026, 0.014, cream);
    const claw = v(side * 0.427, 0.426, 0.223);
    b.rod(v(side * 0.209, 0.301, 0.106), claw, 0.071, 0xd63516);
    b.ball(claw, 0.146, 0.146, 0.129, 0xff3411, Skin.Plain);
    b.sweep(
      [claw, v(side * 0.532, 0.531, 0.231), v(side * 0.504, 0.643, 0.26)],
      [0.104, 0.073, 0.014],
      0xf83117,
      Skin.Plain,
    );
    b.sweep(
      [claw, v(side * 0.382, 0.54, 0.239), v(side * 0.402, 0.611, 0.239)],
      [0.074, 0.052, 0.008],
      0xff651c,
      Skin.Plain,
    );
  }
  b.sweep(
    [v(-0.116, 0.324, 0.437), v(-0.061, 0.285, 0.442), v(0.061, 0.285, 0.442), v(0.116, 0.324, 0.437)],
    [0.009, 0.018, 0.018, 0.009],
    0x772113,
    Skin.Plain,
    7,
  );
}
function treasury(b: Batch, tint: number, lid: boolean) {
  if (lid) {
    b.grid(14, 6, tint, Skin.Wood, (u, w) =>
      v((w - 0.5) * 1.168, 0.376 * Math.sin(Math.PI * u), 0.423 + 0.421 * Math.cos(Math.PI * u)),
    );
    for (const side of [-1, 1]) {
      b.grid(13, 2, tint, Skin.Wood, (u, w) =>
        v(side * 0.58, (1 - w) * 0.372 * Math.sin(Math.PI * u), 0.426 + (1 - w) * 0.42 * Math.cos(Math.PI * u)),
      );
    }
    for (const x of [-0.537, -0.292, 0.292, 0.537]) {
      b.sweep(
        Array.from({ length: 14 }, (_, k) =>
          v(x, 0.374 * Math.sin((Math.PI * k) / 13), 0.423 + 0.421 * Math.cos((Math.PI * k) / 13)),
        ),
        0.051,
        brass,
        Skin.Steel,
        7,
      );
    }
    b.box(v(0, 0.016, 0.419), 1.247, 0.074, 0.899, brass, Skin.Steel, 0.017);
    b.box(v(0, 0.015, 0.879), 0.273, 0.232, 0.089, brass, Skin.Steel, 0.025);
    b.seal(v(0, 0.002, 0.954), 0.113, 5);
  } else {
    b.box(v(0, 0.283, 0), 1.166, 0.524, 0.854, tint, Skin.Wood, 0.046);
    for (const x of [-0.539, -0.289, 0.289, 0.539]) {
      b.box(v(x, 0.274, 0), 0.092, 0.531, 0.903, brass, Skin.Steel, 0.021);
      for (const y of [0.133, 0.403]) b.ball(v(x, y, 0.458), 0.024, 0.026, 0.026, 0xe88e20, Skin.Steel);
    }
    b.box(v(0, 0.057, 0), 1.251, 0.093, 0.921, brass, Skin.Steel, 0.022);
    b.box(v(0, 0.513, 0), 1.244, 0.074, 0.926, 0xa85f1a, Skin.Steel, 0.021);
    for (let k = 0; k < 19; k++)
      b.ball(
        v(Math.cos(k * 2.43) * 0.39, 0.58 - 0.022 * (k % 3), Math.sin(k * 3.17) * 0.305),
        0.092,
        0.064,
        0.119,
        0xffc327,
        Skin.Steel,
        8,
        5,
      );
  }
}
const row = (j: number) => (j - 2) * 1.97;
abstract class Selection<S extends Shells | Chests> extends BeachStage<S> {
  private readonly rings = set4((i) =>
    this.part((b) => {
      b.ring(v(), 0.781, 0.053, paint[i], Skin.Melt, 31);
      b.ring(v(), 0.85, 0.027, cream, Skin.Plain, 31);
      b.tri(v(-0.164, 0.019, 0.894), v(0.164, 0.019, 0.894), v(0, 0.022, 0.672), paint[i], Skin.Melt);
    }, false),
  );
  protected positions(s: S, on: boolean) {
    const shown = s.phase >= s.reveal;
    for (const i of seats) {
      const p = s.crew[i],
        ring = this.rings[i];
      const lock = (shown || this.labels.local.includes(i)) && p.locked >= 0;
      const canSee = this.labels.local.includes(i) && !lock;
      ring.visible = s.enabled[i] && (shown ? lock : on && canSee);
      if (!s.enabled[i]) continue;
      const win = s instanceof Shells ? p.cursor === s.correct : s.crew[i].won > 0;
      const result = shown
        ? !lock
          ? '未選択'
          : win
            ? s instanceof Shells
              ? '正解 +' + s.crew[i].bonus
              : (s.crew[i].bold ? '２倍 ' : '') + '+' + s.crew[i].won + '枚'
            : s instanceof Shells
              ? 'はずれ'
              : s.crew[i].trapped
                ? '封印！'
                : s.crew[i].bold
                  ? '２倍失敗！'
                  : 'かぶった！'
        : lock && !this.hud.shared
          ? '決定！'
          : '';
      const x = s.spots[i] * 2.524;
      this.actor(
        s,
        i,
        x,
        0.023,
        -1.198,
        1.067,
        shown ? (lock && win ? 'cheer' : 'sad') : lock ? 'clap' : 'idle',
        result,
        -0.044 * x,
      );
      if (ring.visible) {
        ring.position.set(row(p.cursor), 0.089 + 0.018 * i, 1.56);
        ring.scale.setScalar(1 + 0.011 * Math.sin(s.time * 4.271) + 0.057 * i);
      }
    }
  }
}
export class ShellsView extends Selection<Shells> {
  private readonly bowls = this.repeats(5, scallop);
  private readonly pet = this.part(hermit);
  private readonly pins = set4((i) =>
    this.part((b) => {
      b.rod(v(), v(0, 0.434, 0), 0.026, brass, Skin.Steel, 9);
      b.ball(v(0, 0.444, 0), 0.068, 0.068, 0.068, cream, Skin.Plain);
      b.grid(8, 4, paint[i], Skin.Cloth, (u, w) =>
        v(0.42 * u, 0.16 + 0.24 * w + 0.038 * Math.sin(u * 6), 0.072 * Math.sin(u * 5)),
      );
      b.seal(v(0.19, 0.283, 0.07), 0.109, 5);
    }, false),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 11, 'beach');
  }
  protected renderGame(s: Shells) {
    this.frameView(10.412, 4.609, 0.683, 0.05, 0, 35.5);
    this.positions(s, s.signing || s.answering);
    for (const pin of this.pins) pin.visible = false;
    this.bowls.clear();
    const shown = s.phase >= s.reveal;
    const motion = s.turn,
      r = smooth(s.progress),
      flight = Math.sin(Math.PI * r);
    const lift = shown ? smooth((s.phase - s.reveal) / 19) : 1 - smooth((s.phase - s.hide + 17) / 17);
    for (let j = 0; j < 5; j++) {
      const k = s.outside(j),
        side = !motion ? 0 : motion[0] === k ? 1 : motion[1] === k ? -1 : 0;
      const tx = side === 1 ? motion![1] : side === -1 ? motion![0] : k;
      const x = row(k) + (row(tx) - row(k)) * r;
      const spread =
        motion && Math.abs(motion[1] - motion[0]) > 1 ? 1.377 * Math.min(1, flight * 1.52) : 0.787 * flight;
      const z = 1.533 + side * spread;
      const h = j === s.puzzle.home ? lift : 0;
      this.bowls.add(
        x,
        0.029 + (side > 0 ? 0.068 : 0.332) * flight * Math.abs(side) + h * 0.754,
        z - 0.276 * h,
        1,
        0.157 * side * flight,
        0.15 * side * flight,
        -0.21 * h,
      );
      // Only a player's own marker follows the physical shell through the two
      // final arcs. No observer sees another seat's reservation from this view.
      for (const i of this.labels.local) {
        const player = s.crew[i];
        if (!s.enabled[i] || player.tag !== j || shown || (player.locked >= 0 && player.cursor !== k)) continue;
        const pin = this.pins[i];
        pin.visible = true;
        const offset = this.hud.shared ? (i - 1.5) * 0.293 : 0;
        pin.position.set(x + offset, 0.833 + (side > 0 ? 0.068 : 0.332) * flight * Math.abs(side), z + 0.142);
        pin.rotation.set(0, -0.085, 0.172 * Math.sin(s.time * 4 + 0.5 * i));
        pin.scale.setScalar(this.hud.shared ? 0.804 : 1);
      }
      if (j === s.puzzle.home) {
        this.pet.visible = h > 0.028;
        this.pet.position.set(x, 0.016 + h * 0.032 * Math.sin(s.time * 5.618), z + 0.187 * h);
        this.pet.rotation.y = 0.25 * Math.cos(s.time * 4.283);
        if (h > 0.82) this.glitter(x, 0.407, z + 0.277, s.time, 0.824);
      }
    }
    if (s.answering || s.signing)
      for (let k = 0; k < 5; k++)
        this.hud.pin(
          String(k + 1),
          row(k),
          0.299,
          2.383,
          !this.hud.shared && s.crew[this.focusSeat].cursor === k ? 'gold' : '',
        );
    const me = s.crew[this.focusSeat];
    const left = s.signing ? s.pauseAt + s.pause - s.phase : s.reveal - s.phase;
    const marked = me.tag >= 0;
    const msg = shown
      ? '正解は ' + (s.correct + 1) + ' 番！'
      : s.signing
        ? !this.hud.shared && marked
          ? '予約！ 印の貝を追おう'
          : '長押しで先に予約！ 正解１５４点以上'
        : s.answering
          ? this.hud.shared
            ? '予約の変更は減点！'
            : me.locked >= 0
              ? '決定！'
              : marked
                ? 'そのまま待つ？　選び直すと点が減るよ'
                : 'どの貝かな？'
          : s.moving
            ? marked && !this.hud.shared
              ? '印を追おう！'
              : 'よく見て！'
            : 'ヤドカリを覚えよう！';
    this.hud.note(msg, shown ? 'good' : s.signing ? 'gold' : s.answering ? 'good' : 'cold', true);
    if (s.signing && me.hold >= 0 && !marked)
      this.hud.meter('予約', (s.phase - me.hold) / s.holdFor, '長押し', '#ffe02f');
    else
      this.hud.meter(
        s.signing ? '先取り' : s.answering ? '残り' : 'シャッフル',
        s.signing
          ? left / s.pause
          : s.answering
            ? left / (s.reveal - s.answerAt)
            : s.crossed / s.puzzle.swaps.length,
        s.signing || s.answering ? (left / 60).toFixed(1) + '秒' : s.crossed + '/' + s.puzzle.swaps.length,
      );
  }
  protected override gauge(s: Shells, i: number) {
    const p = s.crew[i];
    return s.signing && p.tag >= 0
      ? '予約！'
      : s.answering || s.signing
        ? p.locked >= 0
          ? '決定！'
          : (p.tag >= 0 ? '変更？ ' : '') + (p.cursor + 1) + ' 番'
        : p.right + ' 回正解';
  }
}
export class ChestsView extends Selection<Chests> {
  private readonly treasure = [0x954325, 0xcc2721, 0xeda618].map((c) => ({
    base: this.repeats(5, (b) => treasury(b, c, false)),
    lid: this.repeats(5, (b) => treasury(b, c, true)),
  }));
  private readonly coins = this.repeats(24, (b) => coin(b, 0.179));
  private readonly locks = this.repeats(5, (b) => {
    b.ring(v(0, 0.131, 0), 0.122, 0.038, 0xffcb3f, Skin.Steel, 22, v(0, 0, 1));
    b.box(v(), 0.419, 0.287, 0.147, 0x981618, Skin.Steel, 0.032);
    b.box(v(0, 0.091, 0), 0.433, 0.055, 0.166, 0xffc029, Skin.Steel, 0.017);
    b.ball(v(0, -0.009, 0.071), 0.052, 0.065, 0.024, ink);
    b.box(v(0, -0.057, 0.074), 0.067, 0.079, 0.031, ink);
  });
  constructor(ctx: MiniContext) {
    super(ctx, 15, 'beach');
  }
  protected renderGame(s: Chests) {
    this.frameView(10.237, 4.171, 0.668, 0.103, 0, 35.233);
    const shown = s.phase >= s.reveal;
    this.positions(s, s.picking);
    for (const pool of this.treasure) {
      pool.base.clear();
      pool.lid.clear();
    }
    this.coins.clear();
    this.locks.clear();
    const rank = s.ranking;
    for (let k = 0; k < 5; k++) {
      const x = row(k),
        z = 1.559,
        amount = s.cash[k],
        c = this.treasure[k === rank[0] ? 2 : amount >= 6 ? 1 : 0];
      const age = Math.max(0, (s.phase - s.reveal) / 60);
      const locked = s.barred[k] > 0,
        win = s.bids[k] === 1 && !locked,
        loss = s.bids[k] > 1 || locked;
      const scale = k === rank[0] ? 1.113 : k === rank[1] ? 1.041 : 0.974;
      const shake = loss ? 0.093 * Math.cos(39.61 * age) * Math.exp(-4.05 * age) : 0;
      c.base.add(x + shake, 0.004, z, scale);
      c.lid.add(
        x + shake,
        0.004 + 0.56 * scale,
        z - 0.425 * scale,
        scale,
        0,
        0,
        win ? -1.42 * smooth(age / 0.413) : 0,
      );
      const mine =
        s.guarding &&
        s.crew[this.focusSeat].pickedAt >= 0 &&
        s.crew[this.focusSeat].pick === k &&
        !this.hud.shared;
      const price = (mine ? '自分・' : '') + amount + '枚';
      this.hud.pin(
        locked ? '封印' : price,
        x,
        0.218,
        2.318,
        loss ? 'warn' : mine ? 'cold' : k === rank[0] ? 'gold' : '',
      );
      if (locked) this.locks.add(x, 0.695, z + 0.586, 1.427);
      if (shown && s.duel) {
        const attempts = s.players.filter((i) => s.crew[i].sealed === k);
        if (attempts.length)
          this.hud.pin(
            attempts.map((i) => i + 1 + 'P').join('・') + 'の予想',
            x,
            1.21,
            2.054,
            locked ? 'warn' : 'cold',
          );
      }
      if (win) {
        for (let j = 0; j < 6; j++) {
          const u = clamp((age - j * 0.137) / 1.124);
          if (u <= 0 || u >= 1) continue;
          this.coins.add(
            x + 0.378 * Math.sin(j * 2.41) * u,
            0.639 + Math.sin(Math.PI * u) * 1.711,
            z + 0.187,
            0.97,
            0.819 * Math.sin(5.371 * u + j * 0.634),
            0.394 * u,
          );
        }
        this.glitter(x, 0.769, z + 0.283, s.time, 0.924);
      }
      if (loss) this.spray.burst(v(x, 0.821, z), age, 0.852);
    }
    const p = s.crew[this.focusSeat];
    const left = Math.max(0, s.until - s.phase);
    const countdown = (left / 60).toFixed(1) + '秒';
    const result = this.hud.shared
      ? '結果発表！'
      : p.locked < 0
        ? '時間切れ！'
        : p.won
          ? p.bold
            ? '勝負成功！ ２倍'
            : 'ひとりじめ！'
          : p.trapped
            ? '封印された！'
            : 'かぶった！';
    const instruction = s.guarding
      ? '相手の狙いを予想して封印！'
      : s.duel
        ? 'ほしい宝箱を選ぼう！'
        : '誰も選ばない宝箱は？';
    const canBet = !s.guarding && p.chipRound < 0;
    const note = shown
      ? result
      : this.hud.shared
        ? (s.guarding ? instruction : '長押しは１回だけ２倍！') + '　' + countdown
        : p.locked >= 0
          ? !s.guarding && p.bold
            ? '２倍で勝負！'
            : p.pledging
              ? '長押しで２倍！'
              : '決定！'
          : canBet
            ? 'ひとりじめを狙おう！ 長押しで１回だけ２倍'
            : instruction;
    this.hud.note(note, shown ? (p.won ? 'good' : 'warn') : s.guarding ? 'cold' : 'gold', true);
    if (!shown && p.pledging) this.hud.meter('２倍札', (s.phase - p.locked) / s.commit, '長押し', '#ffc423');
    else
      this.hud.meter(
        s.duel ? (s.guarding ? '封印' : '選択') : '残り',
        left / (s.until - (s.guarding ? s.protect : s.open)),
        countdown,
      );
  }
  protected override gauge(s: Chests, i: number) {
    const p = s.crew[i];
    return s.phase >= s.reveal
      ? s.scores[i] + '枚'
      : p.locked >= 0
        ? !s.guarding && p.bold
          ? '２倍！'
          : p.pledging
            ? '長押し'
            : '決定！'
        : p.cursor + 1 + '番・' + s.cash[p.cursor] + '枚';
  }
}
