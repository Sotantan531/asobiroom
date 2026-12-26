import type { Input } from '../../../contracts';
import { type Control, Jungle, cardinal, cap, idle, integer, key, seats, slots, tap, timeLeft } from './base';

const decoder = () => ({
  position: 0,
  wrong: 0,
  complete: 0,
  last: -1,
  pulse: 0,
  memory: [] as number[],
  response: 0,
});
export class Cipher extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(decoder);
  readonly patterns = slots(4, (n) => slots(3 + n, () => integer(this.scenes, 4)));
  get turn() {
    return Math.floor(this.stamp / 450);
  }
  get beat() {
    return this.stamp % 450;
  }
  get pattern() {
    return this.patterns[this.turn];
  }
  get start() {
    return this.pattern.length * 33 + 45;
  }
  get note() {
    const t = this.beat - 26;
    return t < 0 || t % 33 >= 24 ? -1 : Math.floor(t / 33);
  }
  get lit() {
    return this.pattern[this.note] ?? -1;
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i];
    if (this.beat === 0) {
      p.memory = [];
      p.response = this.start + Math.round(42 - l * 9 + this.random(i) * 18);
    }
    if (this.note >= 0 && (this.beat - 26) % 33 === 11) {
      const miss = 0.142 - 0.045 * l + 0.012 * this.turn;
      p.memory[this.note] = (this.lit + (this.random(i) < miss ? 1 + Math.floor(this.random(i) * 3) : 0)) % 4;
    }
    if (this.beat < p.response || p.wrong || p.complete) return idle;
    p.response = this.beat + Math.round((35 - 7 * l) * (0.89 + this.random(i) * 0.35));
    return cardinal(p.memory[p.position] ?? -1);
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i],
          { memory, response } = p;
        Object.assign(p, decoder(), { memory, response });
      }
    }
    if (this.lit >= 0 && (this.beat - 26) % 33 === 0) this.cue('chime', -1, this.lit);
    if (this.beat === this.start) this.cue('go');
    if (this.beat < this.start) return;
    for (const i of this.active) {
      const p = this.people[i],
        d = c[i].direction;
      if (d < 0 || p.wrong || p.complete) continue;
      p.last = d;
      p.pulse = this.frame;
      if (this.pattern[p.position] !== d) {
        p.wrong = this.frame;
        this.cue('miss', i);
        continue;
      }
      this.scores[i] += 10;
      p.position++;
      if (p.position === this.pattern.length) {
        p.complete = this.frame;
        this.scores[i] += 20 + Math.floor((450 - this.beat) / 30);
        this.tie[i] += 450 - this.beat;
        this.cue('bull', i);
      } else this.cue('select', i, d);
    }
  }
  hud(i: number) {
    return { label: this.turn + 1 + '問目　' + this.scores[i] + '点' };
  }
}

type Answer = { value: number; lock: number; reward: number; target: number; ready: number; mistakes: number };
const guess = (v = 0): Answer => ({ value: v, lock: 0, reward: 0, target: 0, ready: 0, mistakes: 0 });
abstract class Question extends Jungle {
  abstract readonly span: number;
  abstract readonly ask: number;
  abstract readonly reveal: number;
  abstract readonly limit: number;
  abstract get correct(): number;
  readonly people = seats.map(() => guess());
  get turn() {
    return Math.floor(this.stamp / this.span);
  }
  get beat() {
    return this.stamp % this.span;
  }
  get answering() {
    return this.beat >= this.ask && this.beat < this.reveal;
  }
  protected abstract notice(i: number, l: number): void;
  protected abstract award(i: number): number;
  protected home = 0;
  protected think(i: number, l: number): Input {
    const p = this.people[i];
    if (this.beat === 0) Object.assign(p, guess(this.home));
    this.notice(i, l);
    if (this.beat === this.ask) p.ready = this.ask + Math.round(37 - 7 * l + this.random(i) * 18);
    if (!this.answering || this.beat < p.ready || p.lock) return idle;
    const delta = cap(p.target, 0, this.limit) - p.value;
    p.ready = this.beat + Math.floor(11 - 2 * l + this.random(i) * 5);
    return delta === 0 ? tap() : key(Math.sign(delta));
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i],
          { target, mistakes } = p;
        Object.assign(p, guess(this.home), { target, mistakes });
      }
    }
    if (this.beat === this.ask) this.cue('go');
    if (this.answering) {
      for (const i of this.active) {
        const p = this.people[i];
        if (p.lock) continue;
        if (c[i].repeat) {
          p.value = cap(p.value + c[i].repeat, 0, this.limit);
          this.cue('select', i);
        }
        if (c[i].pressA) {
          p.lock = this.frame;
          this.cue('grab', i);
        }
      }
    }
    if (this.beat !== this.reveal) return;
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lock) {
        p.reward = this.award(i);
        this.scores[i] += p.reward;
        this.tie[i] += p.value === this.correct ? this.frame - p.lock : 0;
      }
      this.cue(p.reward > 0 ? 'win' : 'miss', i, p.reward);
    }
  }
}

export const animals = ['サル', 'ワニ', 'カニ'];
export type Crossing = { kind: number; lane: number; dir: number; at: number; duration: number };
export class Counting extends Question {
  readonly duration = 30;
  readonly span = 600;
  readonly ask = 339;
  readonly reveal = 530;
  readonly limit = 18;
  readonly assignment = slots(3, (k) => k);
  readonly crossings: Crossing[][];
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    const start = integer(this.scenes, 3);
    this.assignment = this.assignment.map((k) => (k + start) % 3);
    this.crossings = slots(3, (t) => {
      const count = 10 + t * 3;
      const set = slots(count, (k) => {
        const lane = k % 3;
        const dir = (t + lane) % 2 === 0 ? 1 : -1;
        const kind = k === 0 || k === count - 1 ? this.assignment[t] : integer(this.scenes, 3);
        return { kind, lane, dir, at: Math.round(67 + k * (212 / (count - 1))), duration: 112 - 8 * t };
      });
      if (!set.some((o) => o.kind !== this.assignment[t])) set[1].kind = (this.assignment[t] + 1) % 3;
      return set;
    });
  }
  get species() {
    return this.assignment[this.turn];
  }
  get herd() {
    return this.crossings[this.turn];
  }
  get correct() {
    return this.herd.filter((o) => o.kind === this.species).length;
  }
  protected notice(i: number, l: number) {
    for (const o of this.herd) {
      if (this.beat !== o.at) continue;
      const target = o.kind === this.species;
      const overlooked = this.random(i) < [0.21, 0.125, 0.078, 0.019][l] * (target ? 1 : 0.55);
      if (target !== overlooked) this.people[i].target++;
    }
  }
  protected award(i: number) {
    const p = this.people[i],
      error = Math.abs(p.value - this.correct);
    const start = this.turn * this.span + this.ask;
    return error === 0
      ? 40 + Math.floor((this.reveal - this.ask - (p.lock - start)) / 29)
      : Math.max(0, 24 - error * 8);
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: animals[this.species] + ' は何匹？',
      hint:
        this.beat < this.ask
          ? '数えよう！'
          : this.answering
            ? p.lock
              ? '回答済み'
              : p.value + ' 匹　残り ' + timeLeft(this.reveal - this.beat) + ' 秒'
            : '正解は ' + this.correct + ' 匹　＋' + p.reward + '点',
    };
  }
}

export const objects = ['石像', 'はちみつ', '壺', '金の星', 'バナナ', 'クリスタル', '花束', '宝箱'];
export class Changes extends Question {
  readonly duration = 28;
  readonly span = 420;
  readonly ask = 191;
  readonly reveal = 352;
  readonly limit = 4;
  protected home = 2;
  readonly riddles = slots(4, () => {
    const items = objects.map((_, i) => i);
    const take = () => items.splice(integer(this.scenes, items.length), 1)[0];
    const before = slots(5, take),
      after = before.slice();
    const spot = integer(this.scenes, 5);
    after[spot] = take();
    return { before, after, spot };
  });
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.people.forEach((p) => (p.value = this.home));
  }
  get current() {
    return this.riddles[this.turn];
  }
  get correct() {
    return this.current.spot;
  }
  get display() {
    return this.beat < 167 ? this.current.before : this.current.after;
  }
  protected notice(i: number, l: number) {
    if (this.beat === this.ask) {
      const misses = [0.56, 0.39, 0.21, 0.055][l];
      // Compare the current pedestals against a fallible memory of the first set.
      const at = this.current.after.findIndex((v, n) => v !== this.current.before[n]);
      this.people[i].target = this.random(i) < misses ? (at + 1 + Math.floor(4 * this.random(i))) % 5 : at;
    }
  }
  protected award(i: number) {
    const p = this.people[i];
    if (p.value !== this.correct) return 0;
    return 40 + Math.floor((this.turn * this.span + this.reveal - p.lock) / 6);
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.turn + 1 + '問目　' + this.scores[i] + '点',
      hint:
        this.beat < this.ask
          ? '飾りを覚えよう！'
          : this.answering
            ? p.lock
              ? '回答済み'
              : '変わったのは？　' + timeLeft(this.reveal - this.beat) + ' 秒'
            : '正解は ' + (this.correct + 1) + ' 番　＋' + p.reward + '点',
    };
  }
}

const hider = () => ({ hide: -1, seek: -1, reward: 0, found: 0, caught: false, wait: 0 });
type Reveal = { hide: number; seek: number; caught: boolean; found: number };
export const nests = ['左の茂み', '中央の茂み', '右の茂み'];
export class HideSeek extends Jungle {
  readonly duration = 28;
  readonly people = seats.map(hider);
  readonly history: Reveal[][] = seats.map(() => []);
  get turn() {
    return Math.floor(this.stamp / 420);
  }
  get beat() {
    return this.stamp % 420;
  }
  // The frame counter names the *next* zero-based input. Keep the hide and
  // search choices secret together, through processing the reveal tick.
  get privateFrom(): number | undefined {
    const offset = this.frame % 420;
    return !this.done && offset <= 315 ? this.frame - offset : undefined;
  }
  get hide() {
    return this.beat < 162;
  }
  get reveal() {
    return this.beat >= 315;
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.beat === 0 || this.beat === 162)
      p.wait = this.beat + Math.round(this.random(i) * 50 + 68 - 13 * l);
    if (this.reveal || this.beat !== p.wait) return idle;
    // A beginner tends to stay with a successful choice. Better players look
    // for habits in previous reveals, including repeated searches of one bush.
    const previous = this.history[i].at(-1);
    if (previous && l < 2) {
      const slot = this.hide ? previous.hide : previous.seek;
      const worked = this.hide ? !previous.caught : previous.found > 0;
      if (slot >= 0 && this.random(i) < (worked ? 0.77 : 0.42) - l * 0.25) return key(slot - 1, 0, true);
    }
    const score = slots(3, () => this.random(i) * [1.84, 1.73, 1.54, 1.17][l]);
    if (l > 0)
      for (const j of this.active) {
        if (i === j) continue;
        const reveals = this.history[j],
          seen = [0, 0, 0];
        for (const [index, reveal] of reveals.entries()) {
          const slot = this.hide ? reveal.seek : reveal.hide;
          if (slot < 0) continue;
          const success = this.hide ? reveal.found > 0 : !reveal.caught;
          const tail = index === reveals.length - 1;
          const habit = seen[slot]++ > 0;
          const bias =
            l === 3
              ? tail
                ? (success ? 1.21 : 0.45) + (habit ? 0.18 : 0)
                : 0.07
              : l === 2
                ? tail && success
                  ? 0.53
                  : 0.14
                : 0.11;
          score[slot] += this.hide ? -bias : bias;
        }
      }
    return key(score.indexOf(Math.max(...score)) - 1, 0, true);
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i];
        const { wait } = p;
        Object.assign(p, hider(), { wait });
      }
    }
    if (this.beat === 0 || this.beat === 162) this.cue('go');
    if (!this.reveal) {
      for (const i of this.active) {
        const p = this.people[i],
          field = this.hide ? 'hide' : 'seek';
        if (!c[i].pressA || p[field] !== -1) continue;
        p[field] = c[i].x < -0.43 ? 0 : c[i].x > 0.43 ? 2 : 1;
        this.cue('select', i);
      }
    }
    if (this.beat !== 315) return;
    for (const i of this.active) {
      const p = this.people[i];
      for (const j of this.active) {
        if (i === j) continue;
        const q = this.people[j];
        if (q.hide >= 0 && q.hide === p.seek) p.found++;
        if (q.seek >= 0 && q.seek === p.hide) p.caught = true;
      }
      this.history[i].push({ hide: p.hide, seek: p.seek, caught: p.caught, found: p.found });
      p.reward = (p.hide >= 0 && !p.caught ? 15 : 0) + p.found * 12;
      this.scores[i] += p.reward;
      this.tie[i] += p.found;
      this.cue(p.reward ? 'win' : 'miss', i, p.reward);
    }
  }
  hud(i: number) {
    const p = this.people[i],
      picked = (this.hide ? p.hide : p.seek) >= 0;
    return {
      label: this.turn + 1 + '回目　' + this.scores[i] + '点',
      hint: this.reveal
        ? '発見 ' + p.found + ' 人　＋' + p.reward + ' 点'
        : (picked ? '決定！' : this.hide ? '隠れよう' : '探そう') +
          '　' +
          timeLeft((this.hide ? 162 : 315) - this.beat) +
          ' 秒',
    };
  }
}
