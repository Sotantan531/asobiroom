import { BeachGame, set4, pad } from './base';
type Note = { at: number; mask: number };
const player = () => ({
  cursor: 0,
  partial: 0,
  since: -90,
  verdict: '',
  hit: -90,
  left: -90,
  right: -90,
  combo: 0,
  best: 0,
  perfect: 0,
  totalError: 0,
  next: -1,
  want: 0,
  mask: 0,
});
/** The note schedule is a common visual clock in fixed ticks. A chord allows the two
 * paddles to land four ticks apart. Wrong-side taps forfeit that note. */
export class Drums extends BeachGame {
  readonly notes: Note[] = [];
  readonly crew = set4(player);
  constructor(seed: number, active?: readonly number[]) {
    super(51, seed, active, 28);
    let previous = 0;
    for (let at = 115; at < 1635;) {
      let mask = at > 422 && previous !== 3 && this.world() < 0.15 ? 3 : this.world() < 0.5 ? 1 : 2;
      if (!previous) mask = 1;
      this.notes.push({ at, mask });
      previous = mask;
      at += at < 536 ? 42 : at < 1024 ? 34 : mask === 3 ? 38 : this.world() > 0.64 ? 26 : 30;
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      note = this.notes[p.cursor];
    if (!note) return pad();
    if (this.joining[i] || p.next !== p.cursor) {
      p.next = p.cursor;
      p.want = note.at + Math.round(this.jitter(i) * [14, 10, 7, 4.55][d]);
      p.mask = this.random(i) < [0.24, 0.134, 0.06, 0.012][d] ? (note.mask === 1 ? 2 : 1) : note.mask;
    }
    if (this.frame !== p.want) return pad();
    return pad(0, 0, !!(p.mask & 1), !!(p.mask & 2));
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i],
        note = this.notes[p.cursor];
      const tap = Number(input.tap) + 2 * Number(input.alt);
      if (input.tap) p.right = this.frame;
      if (input.alt) p.left = this.frame;
      if (!note) continue;
      const delay = this.frame - note.at;
      if (delay < -10) {
        if (tap && this.frame > note.at - 21) {
          p.combo = 0;
          p.verdict = '早いよ！';
          p.hit = this.frame;
          this.points(i, this.scores[i] - 3);
          this.fx('guard', i, 0, 0);
        }
        continue;
      }
      if (tap && !p.partial) p.since = this.frame;
      const duplicate = (p.partial & tap) !== 0;
      p.partial |= tap;
      const fail =
        delay > 10 ||
        duplicate ||
        (p.partial & ~note.mask) !== 0 ||
        (p.partial !== 0 && this.frame - p.since > 4);
      if (!fail && p.partial !== note.mask) continue;
      p.hit = this.frame;
      const err = Math.max(Math.abs(delay), Math.abs(p.since - note.at));
      if (fail) {
        p.combo = 0;
        p.verdict = 'ミス';
        this.fx('trip', i, 0, 0);
      } else {
        p.combo++;
        p.best = Math.max(p.best, p.combo);
        if (err <= 3) p.perfect++;
        p.totalError += err;
        p.verdict = err <= 3 ? 'ぴったり！' : err <= 7 ? 'ナイス！' : 'セーフ';
        const value =
          (err <= 3 ? 20 : err <= 7 ? 13 : 7) +
          (note.mask === 3 ? 9 : 0) +
          Math.min(5, Math.floor(p.combo / 4));
        this.points(i, this.scores[i] + value, p.perfect * 100000 + p.best * 1000 - p.totalError);
        this.fx(note.mask === 3 ? 'boost' : note.mask === 1 ? 'block' : 'recover', i, 0, 0);
      }
      p.partial = 0;
      p.cursor++;
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].combo + '連続' };
  }
}
