import { BeachGame, set4, pad } from './base';
type Note = { at: number; mask: number; echo?: number };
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
  echoAt: -80,
  echoMask: 0,
  answered: false,
  encore: -80,
  doubles: 0,
  restored: 0,
  lost: 0,
  response: 0,
  reach: -80,
  seen: -1,
});
/** The note schedule is a common visual clock in fixed ticks. A chord allows the two
 * paddles to land four ticks apart. Wrong-side taps forfeit that note. */
export class Drums extends BeachGame {
  readonly notes: Note[] = [];
  readonly optional = 5;
  readonly follow = 16;
  readonly crew = set4(player);
  constructor(seed: number, active?: readonly number[]) {
    super(51, seed, active, 28);
    let previous = 0;
    for (let at = 115; at < 1635;) {
      let mask = at > 422 && previous !== 3 && this.world() < 0.15 ? 3 : this.world() < 0.5 ? 1 : 2;
      if (!previous) mask = 1;
      const next = at < 536 ? 42 : at < 1024 ? 34 : mask === 3 ? 38 : this.world() > 0.64 ? 26 : 30;
      const spacing = at < 1006 ? next : 38;
      // The star always answers the last main beat on the other drum.
      // It sits in its own time slot, independent of the following beat.
      const echo = this.notes.length >= 3 && this.notes.length % 3 === 0 && mask !== 3;
      this.notes.push({ at, mask, echo: echo ? at + Math.floor(spacing * 0.5) : undefined });
      previous = mask;
      at += echo ? spacing : next;
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      note = this.notes[p.cursor];
    if (p.echoAt >= this.frame - this.optional && !p.answered) {
      if (p.seen !== p.echoAt) {
        p.seen = p.echoAt;
        const behind = this.players.some((j) => this.scores[j] > this.scores[i] + 30);
        const tryIt = this.random(i) < [0.169, 0.364, 0.616, 0.885][d] + (p.lost || behind ? 0.147 : 0);
        p.reach = tryIt ? p.echoAt + Math.round(this.jitter(i) * [9, 7, 6, 4][d]) : -80;
        p.response = this.random(i) < [0.32, 0.19, 0.087, 0.037][d] ? 3 - p.echoMask : p.echoMask;
      }
      if (this.frame === p.reach) return pad(0, 0, p.response === 1, p.response === 2);
    }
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
      if (tap && Math.abs(this.frame - p.echoAt) <= this.optional) {
        // A stray second stroke still inside this star is not an early
        // attempt at the next beat, nor can it correct a wrong response.
        if (p.answered) continue;
        p.answered = true;
        p.hit = this.frame;
        if (tap === p.echoMask) {
          const recover = p.lost > 0;
          p.doubles++;
          p.encore = this.frame;
          if (recover) {
            p.combo = p.lost;
            p.restored++;
          }
          p.verdict = recover ? '復活！' : '裏打ち！';
          this.points(i, this.scores[i] + this.follow, p.perfect * 100000 + p.best * 1000 - p.totalError);
          this.fx('boost', i, 0, 0);
        } else {
          p.combo = 0;
          p.verdict = '逆だよ！';
          this.points(i, this.scores[i] - 6);
          this.fx('trip', i, 0, 0);
        }
        continue;
      }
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
      p.lost = fail ? p.combo : 0;
      if (note.echo) {
        p.echoAt = note.echo;
        p.echoMask = 3 - note.mask;
        p.answered = false;
      }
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
