import type { Input } from '../../../contracts';
import { type Control, Jungle, cardinal, cap, idle, integer, key, seats, slots, tap, timeLeft } from './base';

const decoder = () => ({
  position: 0,
  wrong: 0,
  rescues: 0,
  retry: 0,
  complete: 0,
  last: -1,
  pulse: 0,
  memory: [] as number[],
  response: 0,
});
export class Cipher extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(decoder);
  readonly patterns = slots(4, (n) => {
    const seq = slots(3 + n, () => integer(this.scenes, 4));
    if (n % 2 === 1 && seq[0] === seq.at(-1)) seq[seq.length - 1] = (seq[0] + 1) % 4;
    return seq;
  });
  get reverse() {
    return this.turn % 2 === 1;
  }
  prompt(index: number) {
    return this.reverse ? this.pattern.length - 1 - index : index;
  }
  glyph(index: number) {
    return this.pattern[this.prompt(index)];
  }
  hint(i: number) {
    const p = this.people[i];
    return this.frame < p.retry ? this.glyph(p.position) : -1;
  }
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
    if (this.lit >= 0 && (this.beat - 26) % 33 === 11) {
      const miss = 0.142 - 0.045 * l + 0.012 * this.turn;
      p.memory[this.note] = (this.lit + (this.random(i) < miss ? 1 + Math.floor(this.random(i) * 3) : 0)) % 4;
    }
    if (this.hint(i) >= 0) p.memory[this.prompt(p.position)] = this.hint(i);
    if (this.beat < p.response || p.wrong || p.complete || this.frame < p.retry) return idle;
    p.response = this.beat + Math.round((35 - 7 * l) * (0.89 + this.random(i) * 0.35));
    return cardinal(p.memory[this.prompt(p.position)] ?? -1);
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
      if (d < 0 || p.wrong || p.complete || this.frame < p.retry) continue;
      p.last = d;
      p.pulse = this.frame;
      if (this.glyph(p.position) !== d) {
        if (!p.rescues) {
          p.rescues = 1;
          p.retry = this.frame + 37;
        } else p.wrong = this.frame;
        this.cue('miss', i);
        continue;
      }
      this.scores[i] += 10;
      p.position++;
      if (p.position === this.pattern.length) {
        p.complete = this.frame;
        this.scores[i] += (p.rescues ? 0 : 20) + Math.floor((450 - this.beat) / 30);
        this.tie[i] += 450 - this.beat;
        this.cue('bull', i);
      } else this.cue('select', i, d);
    }
  }
  hud(i: number) {
    return { label: this.turn + 1 + '問目　' + this.scores[i] + '点' };
  }
}

type Answer = { value: number; lock: number; reward: number; target: number; ready: number; marks: number };
const guess = (v = 0): Answer => ({ value: v, lock: 0, reward: 0, target: 0, ready: 0, marks: 0 });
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
          { target } = p;
        Object.assign(p, guess(this.home), { target });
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
export type Crossing = {
  kind: number;
  lane: number;
  dir: number;
  at: number;
  duration: number;
  turns: boolean;
};
export const crosses = (o: Crossing) => o.at + o.duration / 2;
export const animalProgress = (o: Crossing, t: number) => {
  const u = cap((t - o.at) / o.duration, 0, 1);
  return o.turns ? 0.396 * Math.sin(Math.PI * u) : u;
};
export class Counting extends Question {
  readonly duration = 30;
  readonly span = 600;
  readonly ask = 361;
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
        return {
          kind,
          lane,
          dir,
          at: Math.round(67 + k * (212 / (count - 1))),
          duration: 112 - 8 * t,
          turns: false,
        };
      });
      if (!set.some((o) => o.kind !== this.assignment[t])) set[1].kind = (this.assignment[t] + 1) % 3;
      // A few turn back before reaching the centre rope. The first group
      // demonstrates the feint with a different species.
      set.find((o) => o.kind !== this.assignment[t])!.turns = true;
      if (t) {
        const candidates = set.filter((o) => o.kind === this.assignment[t]);
        // Always let a target animal turn back in later waves. Keep at
        // least two real crossings and the first non-target demonstration.
        for (const o of set) {
          if (candidates.length >= t + 2) break;
          if (o.turns || o.kind === this.assignment[t]) continue;
          o.kind = this.assignment[t];
          candidates.push(o);
        }
        for (let j = 0; j < t; j++)
          candidates.splice(integer(this.scenes, candidates.length), 1)[0].turns = true;
      }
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
    return this.herd.filter((o) => this.counts(o)).length;
  }
  counts(o: Crossing) {
    return o.kind === this.species && !o.turns;
  }
  get passed() {
    return this.herd.filter((o) => this.counts(o) && crosses(o) <= this.beat);
  }
  protected notice(i: number, l: number) {
    const p = this.people[i];
    for (const o of this.herd) {
      if (this.beat !== crosses(o)) continue;
      const target = this.counts(o);
      if (target !== this.random(i) < [0.222, 0.137, 0.079, 0.021][l] * (target ? 1 : o.turns ? 0.78 : 0.41)) {
        p.target++;
        p.ready = this.beat + Math.round(19 - l * 4 + this.random(i) * 6);
      }
    }
  }
  protected think(i: number, l: number) {
    const input = super.think(i, l),
      p = this.people[i];
    if (this.beat >= this.ask || this.beat < p.ready || p.value === p.target) return input;
    p.ready += 8;
    return key(Math.sign(p.target - p.value));
  }
  protected update(c: Control[]) {
    super.update(c);
    if (this.beat >= this.ask) return;
    for (const i of this.active) {
      const p = this.people[i],
        step = c[i].horizontal;
      if (!step) continue;
      p.value = cap(p.value + step, 0, this.limit);
      const passed = this.passed,
        k = passed.length - 1;
      if (
        step === 1 &&
        p.value === passed.length &&
        k >= 0 &&
        this.beat - crosses(passed[k]) <= 18 &&
        !(p.marks & (1 << k))
      ) {
        p.marks |= 1 << k;
        this.cue('glint', i, 4);
      } else this.cue('select', i);
    }
  }
  stamps(i: number) {
    const mask = this.people[i].marks;
    let n = 0;
    for (let k = 0; k < this.correct; k++) if (mask & (1 << k)) n++;
    return n;
  }
  protected award(i: number) {
    const p = this.people[i],
      error = Math.abs(p.value - this.correct);
    const start = this.turn * this.span + this.ask;
    return error === 0
      ? 40 + 4 * this.stamps(i) + Math.floor((this.reveal - this.ask - (p.lock - start)) / 29)
      : Math.max(0, 24 - error * 8);
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: animals[this.species] + ' は何匹？',
      hint:
        this.beat < this.ask
          ? '門を通ったら右　' + p.value + ' 匹'
          : this.answering
            ? p.lock
              ? '回答済み'
              : p.value + ' 匹　残り ' + timeLeft(this.reveal - this.beat) + ' 秒'
            : '正解は ' + this.correct + ' 匹　＋' + p.reward + '点',
    };
  }
}

export const objects = ['石像', 'はちみつ', '壺', '金の星', 'バナナ', 'クリスタル', '花束', '宝箱'];
const seeker = () => ({
  value: 2,
  target: 2,
  lock: 0,
  reward: 0,
  ready: 0,
  marks: 0,
  count: 0,
  wrong: false,
  last: 0,
});
export class Changes extends Jungle {
  readonly duration = 28;
  readonly span = 420;
  readonly ask = 171;
  readonly reveal = 365;
  readonly people = seats.map(seeker);
  readonly riddles = slots(4, (round) => {
    const items = objects.map((_, i) => i);
    const take = () => items.splice(integer(this.scenes, items.length), 1)[0];
    const before = slots(5, take),
      after = before.slice();
    const free = [0, 1, 2, 3, 4];
    const spots = slots([1, 2, 2, 3][round], () => free.splice(integer(this.scenes, free.length), 1)[0]);
    for (const at of spots) after[at] = take();
    return { before, after, spot: spots[0], spots };
  });
  get turn() {
    return Math.floor(this.stamp / this.span);
  }
  get beat() {
    return this.stamp % this.span;
  }
  get current() {
    return this.riddles[this.turn];
  }
  get correct() {
    return this.current.spot;
  }
  get display() {
    return this.beat < 155 ? this.current.before : this.current.after;
  }
  get answering() {
    return this.beat >= this.ask && this.beat < this.reveal;
  }
  marked(i: number, n: number) {
    return !!(this.people[i].marks & (1 << n));
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (!this.answering || p.lock) return idle;
    if (this.beat === this.ask || p.last === this.frame - 1) {
      const open = this.current.before.map((_, k) => k).filter((n) => !this.marked(i, n));
      const right = open.filter((n) => this.current.before[n] !== this.current.after[n]);
      const wrong = open.filter((n) => !right.includes(n));
      const best = right.sort((a, b) => Math.abs(a - p.value) - Math.abs(b - p.value))[0];
      p.target =
        this.random(i) < [0.426, 0.29, 0.16, 0.04][l] ? wrong[Math.floor(this.random(i) * wrong.length)] : best;
      p.ready = this.beat + Math.round(25 - 4 * l + this.random(i) * 18);
    }
    if (this.beat < p.ready) return idle;
    p.ready = this.beat + Math.round(11 - 2 * l + this.random(i) * 5);
    return p.target === p.value ? tap() : key(Math.sign(p.target - p.value));
  }
  protected update(c: Control[]) {
    if (!this.beat) for (const i of this.active) Object.assign(this.people[i], seeker());
    if (!this.answering) return;
    if (this.beat === this.ask) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lock) continue;
      if (c[i].repeat) {
        p.value = cap(p.value + c[i].repeat, 0, 4);
        this.cue('select', i);
      }
      if (!c[i].pressA || this.marked(i, p.value)) continue;
      p.last = this.frame;
      if (!this.current.spots.includes(p.value)) {
        p.wrong = true;
        p.lock = this.frame;
        this.cue('miss', i);
        continue;
      }
      p.marks |= 1 << p.value;
      p.count++;
      const complete = p.count === this.current.spots.length;
      if (complete) p.lock = this.frame;
      const gain = 24 + (complete ? 18 + Math.floor((this.reveal - this.beat) / 12) : 0);
      p.reward += gain;
      this.scores[i] += gain;
      this.tie[i] += this.reveal - this.beat;
      this.cue(complete ? 'bull' : 'glint', i, gain);
    }
  }
  hud(i: number) {
    return { label: this.turn + 1 + '問目　' + this.scores[i] + '点' };
  }
}

const hider = () => ({
  silence: 0,
  scout: 0,
  treasure: 0,
  hide: -1,
  seek: -1,
  reward: 0,
  found: 0,
  caught: false,
  wait: 0,
});
type Reveal = { hide: number; seek: number; caught: boolean; found: number };
export const nests = ['左の茂み', '中央の茂み', '右の茂み'];
export class HideSeek extends Jungle {
  readonly duration = 28;
  readonly people = seats.map(hider);
  readonly history: Reveal[][] = seats.map(() => []);
  readonly places = (() => {
    // The blossom always moves. The first three rounds tour all three
    // bushes once in a seeded order. The last one is an open contest.
    const free = [0, 1, 2];
    const order = slots(3, () => free.splice(integer(this.scenes, free.length), 1)[0]);
    order.push(order[integer(this.scenes, 2)]);
    return order;
  })();
  get golden() {
    return this.places[this.turn];
  }
  // The wind schedule is public, seeded at setup, and identical at every seat.
  // The reward is held with the private choices until the reveal.
  readonly breezes = slots(4, () => 53 + integer(this.scenes, 39));
  get until() {
    return this.breezes[this.turn] - this.beat;
  }
  get windy() {
    return this.hide && this.until <= 0 && this.until > -42;
  }
  get windCue() {
    return this.hide && this.until <= 1 && this.until > -41;
  }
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
    if (this.beat === 0 || this.beat === 162) {
      p.wait = this.beat + Math.round(this.random(i) * 50 + 68 - 13 * l);
      if (this.hide && this.random(i) < [0.15, 0.48, 0.72, 0.95][l])
        p.wait = this.beat + Math.round(85 + this.random(i) * 61);
    }
    // Opportunistic bots react to the public cue only after it appears.
    if (this.windy && !this.until && p.hide < 0 && this.random(i) < [0.34, 0.6, 0.78, 0.95][l])
      p.wait = this.beat + Math.round(13 + this.random(i) * (38 - 6 * l));
    if (this.reveal || this.beat !== p.wait) return idle;
    // A beginner tends to stay with a successful choice. Better players look
    // for habits in previous reveals, including repeated searches of one bush.
    const previous = this.history[i].at(-1);
    if (previous && l < 2) {
      const slot = this.hide ? previous.hide : previous.seek;
      const worked = this.hide ? !previous.caught : previous.found > 0;
      if (slot >= 0 && this.random(i) < (worked ? 0.77 : 0.42) - l * 0.25) return key(slot - 1, 0, true);
    }
    const score = slots(3, () => this.random(i) * [1.84, 1.68, 1.49, 1.24][l]);
    // The gold blossom is always public. Chasing it every time is predictable.
    score[this.golden] += this.hide ? [0.19, 0.46, 0.29, 0.21][l] : [0.09, 0.38, 0.47, 0.48][l];
    if (!this.hide && p.hide >= 0) score[p.hide] -= [0.05, 0.33, 0.59, 0.69][l];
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
                ? (success ? 1.02 : 0.32) + (habit ? 0.66 : 0)
                : 0.096
              : l === 2
                ? tail
                  ? (success ? 0.55 : 0.19) + (habit ? 0.324 : 0)
                  : 0.091
                : tail && success
                  ? 0.27
                  : 0.084;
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
    if (this.windy && !this.until) this.cue('glint');
    if (!this.reveal) {
      for (const i of this.active) {
        const p = this.people[i],
          field = this.hide ? 'hide' : 'seek';
        if (!c[i].pressA || p[field] !== -1) continue;
        p[field] = c[i].x < -0.43 ? 0 : c[i].x > 0.43 ? 2 : 1;
        if (this.windy) p.silence = 12;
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
      const safe = p.hide >= 0 && p.seek >= 0 && !p.caught;
      p.treasure = (safe && p.hide === this.golden ? 15 : 0) + (p.seek === this.golden ? p.found * 12 : 0);
      p.scout = p.hide >= 0 && p.hide !== p.seek ? p.found * 6 : 0;
      p.reward =
        p.hide < 0 || p.seek < 0 ? 0 : (safe ? 15 : 0) + p.found * 12 + p.treasure + p.scout + p.silence;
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
        : (picked
            ? this.hide && p.silence
              ? '風に乗った！'
              : '決定！'
            : this.hide
              ? this.windCue
                ? '今がチャンス！'
                : '隠れよう'
              : '探そう') +
          '　' +
          timeLeft((this.hide ? 162 : 315) - this.beat) +
          ' 秒',
    };
  }
}
