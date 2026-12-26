import { BeachGame, set4, pad, clamp, stepToward, tau } from './base';
export const prizes = [13, 21, 34, -12];
export const hookRest = 3.137;
export const hitRadius = 0.276;
export const descent = 0.059;
export const craneExtent = 1.119;
const operator = () => ({
  x: 0,
  dx: 0,
  h: hookRest,
  phase: 0,
  item: -1,
  catch: -1,
  drop: -1,
  lift: -90,
  grab: -90,
  value: 0,
  wins: 0,
  miss: 0,
  reload: Array(6).fill(0) as number[],
  collected: Array(6).fill(0) as number[],
  think: 0,
  destination: 0,
  release: 0,
  order: -1,
  magnet: false,
  unlock: -90,
  charged: false,
  doubled: false,
  hits: 0,
  saved: 0,
  risk: false,
  open: 0,
});
/** Operators can ease the cable sideways while it descends. Capture tests against the
 * rotating physical prize positions, not the vertical projections of their anchors. */
export class Crane extends BeachGame {
  readonly crew = set4(operator);
  readonly angle: number;
  readonly bottom = 2.259;
  readonly top = 2.872;
  inBand(i: number) {
    const p = this.crew[i];
    return p.item === 3 && p.h >= this.bottom && p.h <= this.top;
  }
  private worth(i: number, item: number) {
    const p = this.crew[i];
    if (item === 3 && p.risk && !p.magnet) return 25;
    return prizes[item] * (p.magnet ? 2 : 1);
  }
  readonly kinds: number[][] = [];
  constructor(seed: number, active?: readonly number[]) {
    super(57, seed, active, 35);
    this.angle = this.world() * tau;
    for (let k = 0; k < 20; k++) {
      const cycle = [1, 3, 0, 2, 3, 0];
      for (let j = 5; j > 0; j--) {
        const n = Math.floor(this.world() * (j + 1));
        [cycle[n], cycle[j]] = [cycle[j], cycle[n]];
      }
      this.kinds.push(cycle);
    }
  }
  kind(i: number, j: number) {
    return this.kinds[this.crew[i].collected[j] % this.kinds.length][j];
  }
  socket(j: number, f = this.frame) {
    const a = this.angle + (j * tau) / 6 + f * 0.0114 + 0.36 * Math.sin(f * 0.014);
    return { x: 1.044 * Math.cos(a), y: 1.249 + 0.78 * Math.sin(a), a };
  }
  private forecast(i: number, lead: number, x: number, wait = 0) {
    const p = this.crew[i];
    for (let k = 13; k <= 52; k += 2) {
      const y = hookRest - descent * k;
      for (let j = 0; j < 6; j++) {
        if (p.reload[j] > this.frame) continue;
        const c = this.socket(j, this.frame + wait + k * lead);
        if (Math.hypot(c.x - x, c.y - y) < hitRadius) return this.kind(i, j);
      }
    }
    return -1;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (p.phase === 2 && p.item === 3 && p.risk && !p.magnet) {
      return pad(0, 0, false, p.h >= p.open);
    }
    if (p.phase === 2)
      return pad(
        0,
        0,
        false,
        p.item === 3 && this.frame - p.grab > [32, 21, 13, 6][d] && this.random(i) < 0.13 + d * 0.19,
      );
    if (p.phase === 1) {
      const drift = d >= 2 ? clamp((p.destination - p.x) * 6, -1, 1) : 0;
      return pad(drift);
    }
    if (this.joining[i] || p.order !== p.lift) {
      p.order = p.lift;
      p.destination = p.x;
      const behind = this.players.some((j) => this.scores[j] > this.scores[i] + 13);
      p.risk = this.random(i) < [0.169, 0.338, 0.573, 0.818][d] + (behind ? 0.139 : 0);
      p.open = (this.bottom + this.top) * 0.5 + this.jitter(i) * [0.79, 0.553, 0.39, 0.234][d];
      p.think = this.frame + [25, 11, 7, 3][d] + Math.round(this.random(i) * 4);
    }
    if (this.frame >= p.think) {
      p.think = this.frame + Math.round([28, 18, 11, 5][d] + this.random(i) * 5);
      const lead = [0, 0.49, 0.76, 0.99][d];
      let best = -Infinity;
      const scatter = [0.479, 0.293, 0.137, 0.046][d];
      p.release = 0;
      for (let j = 0; j < 6; j++) {
        if (p.reload[j] > this.frame) continue;
        const c = this.socket(j, this.frame + lead * 26);
        const expected = this.kind(i, j);
        const reward =
          this.worth(i, expected) + c.y * 8 - Math.abs(c.x - p.x) * 6 + this.jitter(i) * (24 - d * 6);
        if (reward > best) {
          p.destination = c.x + scatter * this.jitter(i);
          best = reward;
        }
      }
      const ahead = clamp(p.x + p.dx * 1.76, -craneExtent, craneExtent);
      const predicted = this.forecast(i, lead, ahead);
      if (d === 3) {
        // Check a handful of possible drop columns against the visible wheel.
        // The reach time includes horizontal travel; returning games have no
        // knowledge of what will replace a prize once it has been collected.
        let plan = -Infinity;
        for (let n = -5; n <= 5; n++) {
          const x = n * 0.208;
          const arrival = Math.abs(x - ahead) / 0.057;
          const item = this.forecast(i, lead, x, arrival);
          if (item < 0) continue;
          const quality = this.worth(i, item) - arrival * 0.82 + this.jitter(i) * 2.674;
          if (quality > plan) {
            plan = quality;
            p.destination = x + this.jitter(i) * 0.04;
          }
        }
        if (
          predicted >= 0 &&
          (this.worth(i, predicted) + 3 >= plan || (predicted !== 3 && this.random(i) < 0.751))
        ) {
          p.release = this.frame;
          p.destination = ahead;
        }
      } else if (
        (predicted >= 0 &&
          (predicted !== 3 || (p.risk && !p.magnet)) &&
          (predicted === 2 || this.random(i) < 0.659)) ||
        this.random(i) < [0.39, 0.21, 0.126][d]
      ) {
        p.release = this.frame;
        if (d === 2) p.destination = ahead + this.jitter(i) * 0.13;
      }
    }
    return pad((p.destination - p.x) * 5.1, 0, p.release === this.frame);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      p.dx = stepToward(p.dx, input.x * [0.061, 0.013, 0][p.phase], 0.0135);
      p.x = clamp(p.x + p.dx, -craneExtent, craneExtent);
      if (p.phase === 0) {
        if (!input.tap) continue;
        p.phase = 1;
        p.drop = this.frame;
        p.charged = false;
        this.fx('slide', i, p.x, 0);
      }
      if (input.alt) {
        if (!p.magnet && this.inBand(i)) {
          p.charged = true;
          p.unlock = this.frame;
          p.saved++;
          this.fx('charge', i, p.x, 0);
        }
        if (p.item !== -1) p.reload[p.catch] = this.frame + 24;
        p.phase = 2;
        p.item = -1;
      }
      if (p.phase === 1) {
        p.h -= descent;
        let best = hitRadius;
        let choice = -1;
        for (let j = 0; j < 6; j++) {
          if (this.frame < p.reload[j]) continue;
          const c = this.socket(j),
            dist = Math.hypot(c.x - p.x, c.y - p.h);
          if (dist < best) {
            best = dist;
            choice = j;
          }
        }
        if (choice >= 0) {
          p.catch = choice;
          p.item = this.kind(i, choice);
          p.phase = 2;
          p.grab = this.frame;
          p.reload[choice] = this.frame + 163;
          p.collected[choice]++;
          this.fx(p.item === 3 ? 'warn' : 'block', i, p.x, 0);
        } else if (p.h < 0.234) {
          p.phase = 2;
          this.fx('splash', i, p.x, 0);
        }
      } else {
        p.h += [0.052, 0.043, 0.032, 0.038, 0.089][p.item < 0 ? 4 : p.item];
        if (p.h >= hookRest) {
          p.h = hookRest;
          p.phase = 0;
          p.lift = this.frame;
          p.doubled = p.item >= 0 && p.item !== 3 && p.magnet;
          if (p.doubled) p.hits++;
          p.value = p.item < 0 ? 0 : prizes[p.item] * (p.doubled ? 2 : 1);
          // The charge is a one-shot opportunity. Misses and releases spend it.
          p.magnet = p.charged;
          if (p.value > 0) p.wins++;
          else if (!p.charged) p.miss++;
          this.points(i, this.scores[i] + p.value, p.wins * 100 - p.miss);
          this.fx(
            p.charged || p.doubled ? 'boost' : p.value > 0 ? 'coin' : p.value < 0 ? 'caught' : 'guard',
            i,
            p.x,
            0,
          );
          p.item = -1;
        }
      }
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].wins + '個' };
  }
}
