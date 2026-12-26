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
});
/** Every seat receives the same sequence. Submission is automatic only when all
 * slots match, so a bad insertion has to be popped off in reverse order. */
export class Juice extends BeachGame {
  readonly crew = set4(chef);
  readonly cards: number[][] = [];
  constructor(seed: number, active?: readonly number[]) {
    super(52, seed, active, 32);
    for (let j = 0; j < 88; j++) {
      const n = j < 2 ? 3 : j < 6 ? 4 : 5;
      const card = Array.from({ length: n }, () => Math.floor(this.world() * 3));
      if (card.every((k) => k === card[0])) card[1] = (card[0] + 1) % 3;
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
    if (this.frame < p.next || this.frame - p.finished < 26) return pad();
    p.next = this.frame + Math.round([27, 20, 15, 11][d] + this.random(i) * 7);
    const incorrect = this.correct(i) < p.tray.length;
    if (incorrect && this.random(i) < [0.77, 0.89, 0.965, 1][d]) return pad(0, 0, false, true);
    const want = this.recipe(i)[p.tray.length];
    if (want === undefined) return pad(0, 0, false, true);
    if (this.random(i) < [0.15, 0.08, 0.04, 0.014][d])
      return this.random(i) < 0.4 ? pad(this.jitter(i) > 0 ? 1 : -1) : pad(0, 0, true);
    if (want === p.cursor) return pad(0, 0, true);
    return pad((want + 3 - p.cursor) % 3 === 1 ? 1 : -1);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i],
        order = this.recipe(i);
      if (this.frame - p.finished < 26) continue;
      if (input.side) p.cursor = (p.cursor + 3 + input.side) % 3;
      if (input.alt && p.tray.length) {
        p.tray.pop();
        p.removed = this.frame;
        this.fx('slide', i, p.cursor, 0);
      } else if (input.tap && p.tray.length < order.length) {
        p.mixed = this.frame;
        p.inserted = p.cursor;
        p.tray.push(p.cursor);
        if (this.correct(i) !== p.tray.length) {
          p.errors++;
          this.fx('trip', i, p.cursor, 0);
          continue;
        }
        if (p.tray.length < order.length) {
          this.fx('recover', i, p.cursor, 0);
          continue;
        }
        p.served++;
        p.gain = order.length * 10 + Math.max(0, 12 - Math.floor((this.frame - p.opened) / 21));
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
