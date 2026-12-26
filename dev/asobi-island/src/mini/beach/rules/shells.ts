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
});
const swap = (at: number, a: number, b: number) => (at === a ? b : at === b ? a : at);
/** Shell indices describe fixed physical props. The crab stays inside one shell, while the
 * swap addresses are positions on the sand. At no time does the player pick a moving target. */
export class Shells extends Attempts {
  readonly crew = set4(guess);
  readonly arrangements: { home: number; swaps: [number, number][] }[] = [];
  readonly hide = 84;
  readonly reveal = 426;
  readonly answerAt = 296;
  get puzzle() {
    return this.arrangements[this.round];
  }
  get span() {
    return Math.floor((this.answerAt - this.hide) / this.puzzle.swaps.length);
  }
  get moving() {
    return this.phase >= this.hide && this.phase < this.answerAt;
  }
  get answering() {
    return this.phase >= this.answerAt && this.phase < this.reveal;
  }
  get crossed() {
    return clamp(Math.floor((this.phase - this.hide) / this.span), 0, this.puzzle.swaps.length);
  }
  get turn() {
    return this.moving ? this.puzzle.swaps[this.crossed] : null;
  }
  get progress() {
    return !this.turn ? 0 : ((this.phase - this.hide) % this.span) / this.span;
  }
  outside(index: number, n = this.crossed) {
    for (let k = 0; k < n; k++) index = swap(index, ...this.puzzle.swaps[k]);
    return index;
  }
  get correct() {
    return this.outside(this.puzzle.home);
  }
  constructor(seed: number, active?: readonly number[]) {
    super(11, seed, active, 4, 515);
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
      Object.assign(p, guess(), { track: this.puzzle.home, right: p.right });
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
    }
    if (this.crossed > p.last) {
      p.last = this.crossed;
      const pair = this.puzzle.swaps[p.last - 1];
      if (pair && this.random(i) > p.miss) p.track = swap(p.track, ...pair);
    }
    if (!this.answering || this.phase < p.reaction || p.locked >= 0 || this.phase < p.think) return pad();
    p.think = this.phase + p.delay;
    const direction = Math.sign(p.track - p.cursor);
    return pad(direction, 0, !direction);
  }
  protected play() {
    if (this.turn && this.progress === 0) this.fx('slide', this.players[0], 0, 0);
    if (this.phase === this.answerAt) this.fx('charge', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        key = this.pads[i];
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
        if (p.locked >= 0 && p.cursor === this.correct) {
          p.right++;
          this.points(i, this.bank[i] + 100 + Math.floor((this.reveal - p.locked) * 0.16), p.right);
          this.fx('finish', i, p.cursor, 0);
        } else this.fx('trip', i, p.cursor, 0);
      }
    }
  }
  hud(i: number) {
    return { label: this.count + '　正解 ' + this.crew[i].right + '回' };
  }
}
