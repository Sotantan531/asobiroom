import { Attempts, pad, set4, clamp } from './base';
const guess = () => ({
  cursor: 2,
  locked: -1,
  track: 0,
  last: -1,
  delay: 0,
  reaction: 0,
  think: 0,
  miss: 0,
  right: 0,
  guessed: 0,
  hold: -1,
  tag: -1,
  stamped: -1,
  bonus: 0,
  early: false,
  trust: false,
});
const swap = (at: number, a: number, b: number) => (at === a ? b : at === b ? a : at);
/** Shell indices describe fixed physical props. The crab stays inside one shell, while the
 * swap addresses are positions on the sand. Reservations are only taken during
 * a still interval. The marker then physically follows the tagged shell. */
export class Shells extends Attempts {
  readonly crew = set4(guess);
  readonly arrangements: { home: number; swaps: [number, number][] }[] = [];
  readonly hide = 84;
  readonly reveal = 514;
  readonly answerAt = 384;
  readonly pause = 88;
  readonly holdFor = 12;
  get pauseAt() {
    return this.hide + this.span * (this.puzzle.swaps.length - 2);
  }
  get signing() {
    return this.phase >= this.pauseAt && this.phase < this.pauseAt + this.pause;
  }
  get puzzle() {
    return this.arrangements[this.round];
  }
  get span() {
    return Math.floor((this.answerAt - this.pause - this.hide) / this.puzzle.swaps.length);
  }
  get moving() {
    return !this.signing && this.phase >= this.hide && this.phase < this.answerAt;
  }
  get answering() {
    return this.phase >= this.answerAt && this.phase < this.reveal;
  }
  get elapsed() {
    return this.phase - this.hide - clamp(this.phase - this.pauseAt, 0, this.pause);
  }
  get crossed() {
    return clamp(Math.floor(this.elapsed / this.span), 0, this.puzzle.swaps.length);
  }
  get turn() {
    return this.moving ? this.puzzle.swaps[this.crossed] : null;
  }
  get progress() {
    return !this.turn ? 0 : (this.elapsed % this.span) / this.span;
  }
  outside(index: number, n = this.crossed) {
    for (let k = 0; k < n; k++) index = swap(index, ...this.puzzle.swaps[k]);
    return index;
  }
  shellAt(slot: number) {
    for (let k = this.crossed - 1; k >= 0; k--) slot = swap(slot, ...this.puzzle.swaps[k]);
    return slot;
  }
  get correct() {
    return this.outside(this.puzzle.home);
  }
  constructor(seed: number, active?: readonly number[]) {
    super(11, seed, active, 4, 603);
    for (let r = 0; r < this.rounds; r++) {
      const home = Math.floor(this.world() * 5);
      const swaps: [number, number][] = [];
      let at = home;
      for (let k = 0; k < 4 + r; k++) {
        const a = !k || this.world() < 0.512 ? at : Math.floor(this.world() * 5);
        let b = (a + 1 + Math.floor(this.world() * 4)) % 5;
        if (k && swaps[k - 1].includes(a) && swaps[k - 1].includes(b))
          b = (b + 1) % 5 === a ? (b + 2) % 5 : (b + 1) % 5;
        swaps.push([a, b]);
        at = swap(at, a, b);
      }
      this.arrangements.push({ home, swaps });
    }
  }
  protected begin() {
    for (const i of this.players) {
      const p = this.crew[i];
      Object.assign(p, guess(), { track: this.puzzle.home, right: p.right, guessed: p.guessed });
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i]) {
      p.track = this.phase < this.hide ? this.puzzle.home : p.cursor;
      p.last = this.crossed;
      p.reaction = this.answerAt + Math.round(12 + (3 - d) * 7 + this.random(i) * 20);
      p.miss = [0.376, 0.243, 0.123, 0.047][d];
      p.delay = 15 - d * 3;
      p.early = this.random(i) < [0.13, 0.36, 0.654, 0.9][d];
      p.trust = this.random(i) < [0.18, 0.38, 0.616, 0.882][d];
    }
    if (this.crossed > p.last) {
      p.last = this.crossed;
      const pair = this.puzzle.swaps[p.last - 1];
      if (pair && this.random(i) > p.miss) p.track = swap(p.track, ...pair);
    }
    if (this.signing && p.early && p.tag < 0 && this.phase >= this.pauseAt + p.delay) {
      if (p.hold >= 0) return pad(0, 0, true);
      if (this.phase < p.think) return pad();
      p.think = this.phase + p.delay;
      const move = Math.sign(p.track - p.cursor);
      return pad(move, 0, !move);
    }
    if (!this.answering || this.phase < p.reaction || p.locked >= 0 || this.phase < p.think) return pad();
    if (p.tag >= 0 && (p.trust || p.track === this.outside(p.tag))) return pad();
    p.think = this.phase + p.delay;
    const direction = Math.sign(p.track - p.cursor);
    return pad(direction, 0, !direction);
  }
  protected play() {
    if (this.turn && this.progress === 0) this.fx('slide', this.players[0], 0, 0);
    if (this.phase === this.pauseAt) this.fx('warn', this.players[0], 0, 0);
    if (this.phase === this.answerAt) this.fx('charge', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        key = this.pads[i];
      if (this.signing && p.tag < 0) {
        if (key.side) {
          p.cursor = (p.cursor + key.side + 5) % 5;
          p.hold = -1;
          this.fx('guard', i, p.cursor, 0);
        }
        if (key.tap) p.hold = this.phase;
        if (!key.a) p.hold = -1;
        if (p.hold >= 0 && this.phase - p.hold >= this.holdFor) {
          p.tag = this.shellAt(p.cursor);
          p.stamped = this.phase;
          this.fx('coin', i, p.cursor, 0);
        }
      }
      if (p.tag >= 0 && this.phase <= this.answerAt) p.cursor = this.outside(p.tag);
      if (this.answering && p.locked < 0) {
        if (key.side) {
          p.cursor = (p.cursor + key.side + 5) % 5;
          this.fx('guard', i, p.cursor, 0);
        }
        if (key.tap) {
          p.locked = this.phase;
          this.fx('block', i, p.cursor, 0);
        }
      }
      if (this.phase === this.reveal) {
        const reserved = p.tag < 0 ? -1 : this.outside(p.tag);
        if (p.locked < 0 && reserved >= 0) {
          p.cursor = reserved;
          p.locked = p.stamped;
        }
        if (p.locked >= 0) p.guessed++;
        if (p.locked >= 0 && p.cursor === this.correct) {
          p.right++;
          p.bonus =
            reserved === p.cursor
              ? 154 + Math.floor((this.pauseAt + this.pause - p.stamped) * 0.21)
              : (reserved < 0 ? 100 : 73) + Math.floor((this.reveal - p.locked) * 0.16);
          this.fx('finish', i, p.cursor, 0);
        } else this.fx('trip', i, p.cursor, 0);
        // Among equal points, answering outranks sitting out.
        this.points(i, this.bank[i] + p.bonus, p.right * 10 + p.guessed);
      }
    }
  }
  hud(i: number) {
    return { label: this.count + '　正解 ' + this.crew[i].right + '回' };
  }
}
