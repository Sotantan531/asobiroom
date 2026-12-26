import { BeachGame, set4, pad } from './base';
const chef = () => ({
  tray: [] as number[],
  cursor: 1,
  inserted: 1,
  served: 0,
  next: 12,
  finished: -80,
  mixed: -80,
  removed: -80,
  gain: 0,
  opened: 0,
  errors: 0,
  stream: -1,
  pourUntil: -1,
  batch: 0,
  filled: 0,
  bonus: 0,
  lastShift: -80,
});
/** Every seat receives the same sequence. Submission is automatic only when all
 * slots match, so a bad insertion has to be popped off in reverse order. */
export class Juice extends BeachGame {
  readonly crew = set4(chef);
  readonly flow = 18;
  readonly extra = 10;
  readonly cards: number[][] = [];
  constructor(seed: number, active?: readonly number[]) {
    super(52, seed, active, 32);
    for (let j = 0; j < 88; j++) {
      const n = j < 2 ? 3 : j < 6 ? 4 : 5;
      const card = Array.from({ length: n }, () => Math.floor(this.world() * 3));
      if (j % 2 === 1) {
        const k = Math.floor((n - 1) * this.world());
        card[k + 1] = card[k];
      }
      if (card.every((k) => k === card[0])) card[n - 1] = (card[0] + 1) % 3;
      if (j && this.cards[j - 1].length === n && card.every((v, k) => this.cards[j - 1][k] === v))
        for (let k = 0; k < n; k++) card[k] = (card[k] + 1) % 3;
      this.cards.push(card);
    }
  }
  recipe(i: number) {
    return this.cards[this.crew[i].served % this.cards.length];
  }
  correct(i: number) {
    const p = this.crew[i],
      o = this.recipe(i);
    const error = p.tray.findIndex((n, k) => n !== o[k]);
    return error < 0 ? p.tray.length : error;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (this.frame <= p.pourUntil && p.stream >= 0 && p.tray.length && p.tray.length < this.recipe(i).length)
      return pad(0, 0, true);
    if (this.frame < p.next || this.frame - p.finished < 26) return pad();
    p.next = this.frame + Math.round([27, 20, 15, 11][d] + this.random(i) * 7);
    const incorrect = this.correct(i) < p.tray.length;
    if (incorrect && this.random(i) < [0.77, 0.89, 0.965, 1][d]) return pad(0, 0, false, true);
    const want = this.recipe(i)[p.tray.length];
    if (want === undefined) return pad(0, 0, false, true);
    if (this.random(i) < [0.15, 0.08, 0.04, 0.014][d])
      return this.random(i) < 0.4 ? pad(this.jitter(i) > 0 ? 1 : -1) : pad(0, 0, true);
    if (want === p.cursor) {
      let count = 1;
      while (this.recipe(i)[p.tray.length + count] === want) count++;
      if (count >= 2 && this.random(i) < [0.093, 0.281, 0.564, 0.893][d]) {
        const over = this.random(i) < [0.281, 0.195, 0.092, 0.024][d];
        p.pourUntil =
          this.frame + (count - 1) * this.flow + (over ? this.flow : Math.floor(6 * this.random(i)));
        p.next = p.pourUntil + [14, 10, 8, 6][d];
      }
      return pad(0, 0, true);
    }
    return pad((want + 3 - p.cursor) % 3 === 1 ? 1 : -1);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i],
        order = this.recipe(i);
      if (this.frame - p.finished < 26) continue;
      if (input.side) p.cursor = (p.cursor + 3 + input.side) % 3;
      if (!input.a || input.side || input.alt) p.stream = -1;
      const more = p.stream >= 0 && this.frame - p.stream >= this.flow;
      if (input.alt && p.tray.length) {
        p.tray.pop();
        // Undoing a grouped scoop cannot keep its bonus.
        p.batch = 0;
        p.removed = this.frame;
        this.fx('slide', i, p.cursor, 0);
      } else if ((input.tap || more) && p.tray.length < order.length) {
        p.stream = this.frame;
        p.mixed = this.frame;
        p.inserted = p.cursor;
        p.tray.push(p.cursor);
        if (this.correct(i) !== p.tray.length) {
          p.errors++;
          p.batch = 0;
          p.stream = -1;
          this.fx('trip', i, p.cursor, 0);
          continue;
        }
        if (more) {
          p.batch++;
          p.lastShift = this.frame;
          this.fx('boost', i, p.cursor, 0);
        }
        if (p.tray.length < order.length) {
          this.fx('recover', i, p.cursor, 0);
          continue;
        }
        p.stream = -1;
        p.pourUntil = -1;
        p.served++;
        p.bonus = this.extra * p.batch;
        p.filled += p.batch;
        p.batch = 0;
        p.gain = order.length * 10 + Math.max(0, 12 - Math.floor((this.frame - p.opened) / 21));
        p.gain += p.bonus;
        p.finished = this.frame;
        p.opened = this.frame + 26;
        this.points(i, this.scores[i] + p.gain, -p.errors);
        this.fx('coin', i, p.cursor, 0);
        p.tray = [];
      }
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].served + '杯' };
  }
}
