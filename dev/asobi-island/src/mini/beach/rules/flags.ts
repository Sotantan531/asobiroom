import { Attempts, pad, set4, clamp, DT, meters } from './base';

const runner = () => ({
  distance: 0,
  speed: 0,
  ready: -1,
  penalty: 0,
  side: 0,
  lastStep: -20,
  dive: -1,
  miss: -1,
  grab: -1,
  step: 0,
  reaction: 0,
  cadence: 0,
  next: 0,
  reach: 0,
  lastFail: -1,
  draft: 0,
  slingshot: false,
});
export class Flags extends Attempts {
  readonly crew = set4(runner);
  readonly whistles: number[];
  get whistle() {
    return this.whistles[this.round];
  }
  readonly finish = 18;
  winner = -1;
  get gun() {
    return this.phase >= this.whistle;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(2, seed, active, 3, 539);
    this.whistles = [0, 1, 2].map(() => 76 + Math.floor(this.world() * 66));
  }
  protected begin() {
    this.winner = -1;
    for (const i of this.players) Object.assign(this.crew[i], runner());
  }
  // Reach based on the actual dive drag. Bank four strides in a rival's wake
  // to reach the flag earlier. A dive consumes the charge even when it falls short.
  readonly readyDraft = 4;
  // Reward the time remaining in twentieths of a second. Rounding to
  // quarter-seconds flattened many close three-heat races into a tie.
  speedBonus(i: number) {
    const p = this.crew[i];
    return p.grab < 0 ? 0 : Math.round((this.length - p.grab) / 3);
  }
  diveSpeed(i: number) {
    const p = this.crew[i];
    return Math.max(3.2, p.speed + 1.19) + (p.draft >= this.readyDraft ? 4.37 : 0);
  }
  diveReach(i: number) {
    return 0.76 + (this.diveSpeed(i) * (1 - 0.978 ** 22)) / (60 * 0.022);
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i]) {
      p.reaction = Math.round([26, 18, 13, 9][d] + this.random(i) * 8);
      p.cadence = [17, 13, 10, 7][d] + Math.floor(this.random(i) * 3);
      p.reach = 1.0 + this.jitter(i) * [1.17, 0.85, 0.52, 0.25][d] + d * 0.142;
    }
    if (!this.gun || p.grab >= 0) return pad();
    if (p.ready < 0) return pad(0, 0, this.phase - this.whistle >= p.reaction);
    const stretch = p.draft >= this.readyDraft ? 0.88 + (0.86 * d) / 3 : 0;
    const diving = this.finish - p.distance < Math.max(0.44, p.reach + stretch);
    if (this.phase >= p.next && this.phase > p.ready + 14) {
      p.next = this.phase + p.cadence + Math.round(this.jitter(i) * 2);
      return pad(p.side ? -p.side : 1, 0, false, diving);
    }
    return pad(0, 0, false, diving && p.dive < 0 && p.miss < 0);
  }
  protected play() {
    if (this.phase === this.whistle) this.fx('charge', this.players[0], 0, 0);
    const completed: number[] = [];
    // Read a single frame of traffic before advancing anyone.
    const drafts = this.crew.map((p) =>
      this.players.some((j) => {
        const q = this.crew[j];
        const gap = q.distance - p.distance;
        return q.grab < 0 && q.miss < 0 && q.speed > 3.35 && gap > 0.24 && gap < 2.95;
      }),
    );
    for (const i of this.players) {
      const p = this.crew[i],
        key = this.pads[i];
      if (p.grab >= 0) continue;
      if (!this.gun) {
        if (key.tap) {
          p.penalty = 43;
          p.lastFail = this.phase;
          this.fx('warn', i, this.spots[i], 0);
        }
      } else if (this.phase - this.whistle >= p.penalty) {
        if (p.ready < 0 && key.tap) {
          p.ready = this.phase;
          this.fx('recover', i, this.spots[i], 0);
        }
        if (p.miss >= 0 && this.phase - p.miss > 40) {
          p.miss = -1;
          p.dive = -1;
          p.speed = 0;
        }
        if (p.ready >= 0 && this.phase - p.ready >= 14 && p.miss < 0) {
          if (p.dive >= 0) {
            p.distance += p.speed * DT;
            p.speed *= 0.978;
            if (p.distance + 0.76 >= this.finish) {
              p.grab = this.phase;
              completed.push(i);
            } else if (this.phase - p.dive > 21) {
              p.miss = this.phase;
              this.fx('trip', i, this.spots[i], p.distance);
            }
          } else {
            if (key.side && key.side !== p.side && this.phase - p.lastStep >= 5) {
              p.side = key.side;
              p.step++;
              p.lastStep = this.phase;
              p.speed = clamp(p.speed + 2.48, 0, 8.4);
              if (drafts[i] && p.speed > 4.25 && p.draft < this.readyDraft) {
                p.draft++;
                if (p.draft === this.readyDraft) this.fx('charge', i, this.spots[i], p.distance);
              }
            }
            p.speed *= 0.966;
            p.distance = Math.min(this.finish - 0.41, p.distance + p.speed * DT);
            if (key.alt) {
              p.dive = this.phase;
              p.speed = this.diveSpeed(i);
              p.slingshot = p.draft >= this.readyDraft;
              p.draft = 0;
              if (p.slingshot) this.fx('boost', i, this.spots[i], p.distance);
              this.fx('jump', i, this.spots[i], p.distance);
            }
          }
        }
      }
      this.points(i, this.bank[i] + Math.round((p.distance / this.finish) * 48));
    }
    completed.sort(
      (a, b) => this.crew[b].distance - this.crew[a].distance || this.initiative[a] - this.initiative[b],
    );
    for (const i of completed) {
      const p = this.crew[i];
      if (this.winner < 0) {
        this.winner = i;
        this.fx('finish', i, this.spots[i], p.distance);
      }
      this.points(i, this.bank[i] + (this.winner === i ? 90 : 53) + this.speedBonus(i), -p.grab);
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    let text = !this.gun
      ? '合図を待とう'
      : p.grab >= 0
        ? this.winner === i
          ? '旗をゲット！'
          : 'ゴール'
        : p.ready < 0
          ? '起きよう！'
          : meters(this.finish - p.distance);
    if (p.penalty && this.phase - this.whistle < p.penalty) text = 'フライング';
    if (p.miss >= 0) text = '届かない！';
    return { label: this.count + '　' + text };
  }
}
