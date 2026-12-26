import type { Input } from '../contracts';
import { cap, integer, sample, seats } from './random';
import type { Trial } from './state';

type TrialKind = 'jump' | 'dodge' | 'tap' | 'swing' | 'cut' | 'memory' | 'cart' | 'grip';
export type TrialRule = { kind: TrialKind; action: string; goal: string; seconds: number };
export const rules: Record<number, TrialRule> = {
  18: {
    kind: 'jump',
    action: 'ジャンプ',
    goal: '青い波が来る少し前にジャンプ！ 成功で3マス進むよ。',
    seconds: 3.3,
  },
  21: { kind: 'dodge', action: '', goal: '左右で光る矢印のほうへ！ 海賊の砲撃を3回かわそう。', seconds: 5.5 },
  25: { kind: 'tap', action: '連打！', goal: '3秒間ボタンを連打して、カニのハサミを押し返せ！', seconds: 3 },
  37: { kind: 'dodge', action: '', goal: '矢印のほうへ素早く移動！ 岩を2回よけよう。', seconds: 4 },
  48: { kind: 'swing', action: '手を離す', goal: '右へ振れたとき、金の位置でツタを離そう！', seconds: 5.7 },
  53: { kind: 'cut', action: '切る', goal: '刃が光る帯に来たら切る！ 3本のツタから抜け出せ。', seconds: 7 },
  55: { kind: 'memory', action: '中央', goal: '光った順番を覚えて、同じ順に紋章を押そう！', seconds: 9.6 },
  61: {
    kind: 'cart',
    action: 'ジャンプ',
    goal: '左右で金の線路に移動。切れ目はジャンプ！ 金3本で71へ。',
    seconds: 10,
  },
  64: {
    kind: 'jump',
    action: 'ジャンプ',
    goal: '溶岩が噴き出す少し前にジャンプ！ 失敗すると59へ。',
    seconds: 3.1,
  },
  72: { kind: 'dodge', action: '', goal: '火山弾が落ちてくる！ 矢印のほうに3回逃げよう。', seconds: 5.5 },
  74: { kind: 'grip', action: 'つかまる', goal: '岩が金の枠に重なったらつかまれ！ 成功で69へ。', seconds: 3.8 },
};
export const neutral = (): Input => ({ x: 0, y: 0, a: false, b: false });
type Actor = {
  lane: number;
  jump: number;
  hits: number;
  combo: number;
  failed: boolean;
  last: number;
  grade: number;
  pressed: boolean;
  direction: number;
  latch: number;
  aim: number;
  pace: number;
  plan: number;
  reaction: number;
};
// Each impulse is measured in fixed ticks. Server, client prediction, playback and CPU
// decisions all use the same timing windows and the same permitted control inputs.
export class TrialRun {
  rule: TrialRule;
  ticks = 0;
  frames: number;
  done = false;
  results: number[] = [0, 0, 0, 0];
  notes: number[] = [];
  actors: Actor[];
  rng: { seed: number };
  beats: number[] = [];
  target: number;
  end = Infinity;
  constructor(public data: Trial) {
    this.rng = { seed: data.seed };
    const { n, attempt } = data;
    this.rule = rules[n];
    this.frames = Math.round(this.rule.seconds * 60);
    this.target = n === 25 ? [11, 7, 1][Math.min(attempt, 3) - 1] : n === 53 ? 3 : 0;
    if (n === 55) {
      this.target = attempt === 1 ? 4 : attempt === 2 ? 3 : 2;
      this.notes = Array.from({ length: this.target }, () => integer(this.rng, 3) - 1);
      this.frames = this.recall + this.target * 78 + 54;
    }
    if (this.rule.kind === 'jump' || n === 74) this.beats = [this.frames - 60 + integer(this.rng, 31)];
    if (this.rule.kind === 'dodge') this.beats = n === 37 ? [104, 201] : [105, 199, 291];
    if (n === 61) this.beats = [112, 196, 286, 372, 460, 548];
    if (this.beats.length)
      this.notes = this.beats.map((_, i) => (n === 61 && i % 3 === 1 ? 0 : integer(this.rng, 2) ? 1 : -1));
    this.actors = seats.map(() => ({
      lane: 0,
      jump: -99,
      hits: 0,
      combo: 0,
      failed: false,
      last: -99,
      grade: 0,
      pressed: false,
      direction: 0,
      latch: 0,
      aim: sample(this.rng) * 2 - 1,
      pace: sample(this.rng),
      plan: 0,
      reaction: 0,
    }));
  }
  get recall() {
    return 26 + this.target * 40;
  }
  get seconds() {
    return Math.max(0, (this.frames - this.ticks) / 60);
  }
  get cue() {
    return this.beats.findIndex((t) => t >= this.ticks);
  }
  get light() {
    const i = this.ticks - 14;
    return i < 0 || i >= this.notes.length * 40 || i % 40 >= 30 ? null : this.notes[Math.floor(i / 40)];
  }
  get pendulum() {
    return -Math.cos((this.ticks * Math.PI) / 81);
  }
  get forward() {
    return this.ticks % 162 < 81;
  }
  get blade() {
    return 0.5 - 0.5 * Math.cos((this.ticks * Math.PI) / 53);
  }
  cutGoal(a: Actor) {
    return [0.65, 0.32, 0.55][Math.min(2, a.combo)];
  }
  height(a: Actor) {
    const age = this.ticks - a.jump;
    return age < 0 || age >= 46 ? 0 : 4 * (age / 46) * (1 - age / 46);
  }
  cpu(a: Actor, d: number) {
    const input = neutral();
    const t = this.ticks,
      acc = [1.3, 0.91, 0.55, 0.26][d],
      skill = a.aim * acc;
    switch (this.rule.kind) {
      case 'tap': {
        const period = Math.round(18 - 3 * d - 6 * a.pace);
        input.a = t % Math.max(period, 5) === 1;
        break;
      }
      case 'swing':
        input.a = t === Math.round(55 + skill * 35);
        break;
      case 'jump':
        input.a = t === this.beats[0] - 23 + Math.round(skill * 26);
        break;
      case 'grip':
        input.a = t === this.beats[0] + Math.round(skill * 34);
        break;
      case 'cut':
        input.a = Math.abs(this.blade - this.cutGoal(a) - skill * 0.16) < 0.07 && t - a.last > 24;
        break;
      case 'memory': {
        if (t < this.recall) return input;
        const idx = t - this.recall - 21;
        if (idx >= 0 && idx % 30 === 0 && a.hits < this.target) {
          const remembered = sample(this.rng) > [0.23, 0.12, 0.06, 0.012][d] || this.data.attempt >= 3;
          const n = remembered ? this.notes[a.hits] : integer(this.rng, 3) - 1;
          input.x = n;
          input.a = n === 0;
        }
        break;
      }
      case 'cart':
      case 'dodge': {
        const i = this.cue;
        if (i < 0) break;
        if (a.plan !== i + 1) {
          a.plan = i + 1;
          const start = i > 0 ? this.beats[i - 1] : 0;
          a.reaction = start + Math.round(12 + (42 + 29 * sample(this.rng)) * acc);
          a.latch = this.notes[i] * (sample(this.rng) > [0.16, 0.08, 0.025, 0.005][d] ? 1 : -1);
        }
        if (a.latch === 0) input.a = t === this.beats[i] - 23 + Math.round(skill * 25);
        else input.x = t >= a.reaction ? a.latch : 0;
        break;
      }
    }
    return input;
  }
  tick(inputs: (Input | null)[], level: number) {
    if (this.done) return;
    this.ticks++;
    const t = this.ticks,
      i = this.cue;
    for (const seat of this.data.targets) {
      const a = this.actors[seat];
      if (a.failed || a.grade > 0) continue;
      const input = inputs[seat] ?? this.cpu(a, level);
      const dir = Math.abs(input.x) > 0.36 ? Math.sign(input.x) : 0;
      const press = input.a && !a.pressed;
      const side = dir !== 0 && a.direction !== dir;
      a.pressed = input.a;
      a.direction = dir;
      switch (this.rule.kind) {
        case 'jump':
          if (press && t - a.jump >= 46) a.jump = t;
          if (t === this.beats[0]) {
            a.last = t;
            if (this.height(a) > 0.49) a.grade = 1;
            else a.failed = true;
          }
          break;
        case 'grip':
          if (press) {
            a.last = t;
            if (Math.abs(t - this.beats[0]) <= 18) a.grade = 1;
            else a.failed = true;
          }
          break;
        case 'cart':
        case 'dodge': {
          const cart = this.data.n === 61;
          if (dir) a.lane = cap(a.lane + dir * 0.09, -1, 1);
          if (cart && press && t - a.jump >= 46) a.jump = t;
          if (i >= 0 && t === this.beats[i]) {
            a.last = t;
            if (this.notes[i] === 0) {
              if (this.height(a) > 0.46) a.hits++;
              else a.failed = true;
            } else if (a.lane * this.notes[i] > 0.36) {
              a.hits++;
              a.combo++;
            } else if (!cart) a.failed = true;
            if (i === this.beats.length - 1 && !a.failed) a.grade = cart && a.combo >= 3 ? 2 : 1;
          }
          break;
        }
        case 'tap':
          if (press && t - a.last >= 3) {
            a.hits++;
            a.last = t;
          }
          if (t >= this.frames && (a.hits >= this.target || this.data.attempt >= 3)) a.grade = 1;
          break;
        case 'swing':
          if (press) {
            const error = Math.abs(this.pendulum - 0.53);
            a.last = t;
            if (this.forward && error < 0.64) a.grade = error < 0.14 ? 3 : error < 0.35 ? 2 : 1;
            else a.failed = true;
          }
          break;
        case 'cut':
          if (press && t - a.last >= 20) {
            a.last = t;
            a.hits++;
            if (Math.abs(this.blade - this.cutGoal(a)) < 0.16) a.combo++;
            if (a.combo >= 3) a.grade = 1;
          }
          break;
        case 'memory':
          if (t >= this.recall && (side || press) && t - a.last >= 6) {
            a.last = t;
            if ((side ? dir : 0) === this.notes[a.hits]) a.hits++;
            else a.failed = true;
            if (a.hits === this.target) a.grade = 1;
          }
          break;
      }
    }
    if (
      this.end === Infinity &&
      this.data.targets.every((id) => this.actors[id].failed || this.actors[id].grade !== 0)
    )
      this.end = t + 26;
    if (t >= this.frames || t >= this.end) {
      this.done = true;
      this.results = this.actors.map((a) => a.grade);
      if (this.data.n === 55 && this.data.attempt >= 3) this.results[this.data.targets[0]] = 1;
    }
  }
}
