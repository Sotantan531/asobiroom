import { BeachGame, clamp, pad, set4, stepToward, DT } from './base';
export type Relic = { x: number; depth: number; value: number; kind: number; ready: number };
const diver = () => ({
  x: 0,
  depth: 0,
  vx: 0,
  vy: 0,
  air: 1,
  bag: [] as number[],
  value: 0,
  total: 0,
  profits: 0,
  banked: 0,
  drown: -180,
  bank: -60,
  take: -60,
  lost: 0,
  aim: -1,
  again: 0,
  retreat: false,
  wait: 0,
  low: false,
  plume: -900,
  jet: false,
  lifts: 0,
  useVent: false,
  decide: 0,
});
export class Dive extends BeachGame {
  readonly crew = set4(diver);
  readonly seabed: Relic[][];
  readonly max = 3.923;
  readonly rescue = 87;
  readonly refill = 225;
  readonly ventDelay = 505;
  readonly bubbles: { x: number; depth: number }[];
  vent(i: number) {
    return this.bubbles[this.crew[i].lifts % this.bubbles.length];
  }
  breathing(i: number) {
    return this.frame - this.crew[i].plume >= this.ventDelay;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(10, seed, active, 34);
    const side = this.world() < 0.5 ? -1 : 1;
    // Vents occupy channels between the glints. The first lies on the
    // shorter east/west shelf, the next below the opposite ledge.
    this.bubbles = [
      { x: side * 0.912, depth: 1.984 },
      { x: -side * 0.913, depth: 2.991 },
    ];
    const spots = [
      [-0.746, 0.923, 4, 0],
      [0.863, 1.214, 5, 0],
      [0.091, 1.94, 10, 1],
      [-0.941, 2.338, 13, 1],
      [0.867, 2.809, 18, 2],
      [-0.291, 3.047, 21, 2],
      [-0.943, 3.791, 36, 3],
      [0.615, 3.698, 36, 3],
    ].map(([x, depth, value, kind]) => ({
      x: side * (x + this.world() * 0.126 - 0.063),
      depth: depth + this.world() * 0.195 - 0.098,
      value,
      kind,
      ready: 0,
    }));
    this.seabed = set4(() => spots.map((p) => ({ ...p })));
  }
  get reserve() {
    return 6.477;
  }
  recovery(i: number) {
    return this.frame - this.crew[i].drown < this.rescue;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      field = this.seabed[i];
    if (this.recovery(i)) return pad();
    if (!p.depth) {
      p.retreat = false;
      if (p.air < 0.948) return pad();
    }
    if (!p.depth || this.joining[i]) {
      p.useVent = this.random(i) < [0.185, 0.362, 0.684, 0.935][d];
      p.decide = this.frame + Math.round([52, 37, 28, 18][d]);
    }
    const vent = this.vent(i);
    const lift = p.useVent && this.breathing(i) && this.frame >= p.decide;
    if (p.bag.length === 3) p.retreat = true;
    const upCost = p.depth / (1.818 - 0.103 * p.bag.length) + 0.12 * Math.max(0, p.depth - 2.7);
    if (p.air * this.reserve < upCost + [0.655, 0.651, 0.433, 0.375][d]) p.retreat = true;
    if (p.retreat) {
      const chase = lift && p.depth > vent.depth - 0.17;
      // Wait at the inlet only if there is still enough air to get there.
      const across = Math.abs(p.x - vent.x) / 2.15;
      const rise = (p.depth - vent.depth) / 1.7;
      const hold = chase && rise < across - 0.082 && p.air * this.reserve > across + 1.05;
      return pad(chase ? (vent.x - p.x - p.vx * 0.071) * 5 : 0, 0, false, !hold);
    }
    if (this.frame >= p.again || p.aim < 0 || field[p.aim].ready > this.frame) {
      p.again = this.frame + Math.round([26, 18, 13, 7][d] + this.random(i) * 8);
      let best = -Infinity,
        aim = -1;
      for (let j = 0; j < field.length; j++) {
        const r = field[j];
        if (r.ready > this.frame || r.depth < p.depth - 0.21) continue;
        const distance = Math.max(Math.abs(r.x - p.x), Math.abs(r.depth - p.depth));
        const time = distance / 1.697 + r.depth / 1.551 + 0.127;
        if (p.air * this.reserve < time && d > 0) continue;
        const route = lift && r.depth > vent.depth + 0.286 && Math.abs(r.x - vent.x) < 0.63;
        const merit =
          (route ? 0.45 + d * 0.21 : 0) +
          r.value * [0.014, 0.081, 0.124, 0.203][d] -
          distance * 0.71 +
          this.jitter(i) * [2.028, 1.57, 0.773, 0.436][d];
        if (merit > best) {
          best = merit;
          aim = j;
        }
      }
      p.aim = aim;
      p.wait = this.frame + Math.round(this.random(i) * [8, 5, 3, 0][d]);
      if (aim < 0) p.retreat = true;
    }
    if (p.aim < 0 || this.frame < p.wait) return pad();
    const target = field[p.aim];
    return pad((target.x - p.x - p.vx * 0.092) * 4, 0, target.depth > p.depth + 0.04);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (this.recovery(i)) continue;
      const y = input.b ? -1 : input.a ? 1 : input.y;
      if (!input.b) p.jet = false;
      const speed = (p.jet ? 3.598 : 1.915) - 0.099 * p.bag.length;
      p.vx = stepToward(p.vx, input.x * 2.253, 0.213);
      p.vy = stepToward(p.vy, y * speed, 0.282);
      p.x = clamp(p.x + DT * p.vx, -1.069, 1.069);
      p.depth = clamp(p.depth + DT * p.vy, 0, this.max);
      if (!p.depth) {
        p.vy = 0;
        p.air = Math.min(1, p.air + DT * 0.854);
        p.low = false;
        p.jet = false;
        if (p.bag.length) {
          p.profits = p.value + (p.bag.length === 3 ? 6 : 0);
          p.total += p.profits;
          p.banked += p.bag.length;
          p.bag.length = 0;
          p.value = 0;
          p.bank = this.frame;
          this.fx('finish', i, p.x, 0);
        }
      } else {
        const vent = this.vent(i);
        if (
          input.b &&
          p.vy < 0 &&
          this.breathing(i) &&
          Math.hypot(p.x - vent.x, p.depth - vent.depth) < 0.345
        ) {
          p.air = Math.min(1, p.air + 0.304);
          p.plume = this.frame;
          p.jet = true;
          p.lifts++;
          p.low = false;
          this.fx('boost', i, p.x, p.depth);
        }
        const pressure = p.depth > 2.72 ? 1.207 : 1;
        p.air = Math.max(0, p.air - (pressure * DT) / this.reserve);
        if (!p.low && p.air < 0.341) {
          this.fx('warn', i, p.x, p.depth);
          p.low = true;
        }
        if (!p.air) {
          p.bag.length = 0;
          p.value = 0;
          p.jet = false;
          p.drown = this.frame;
          p.lost++;
          p.depth = 0;
          p.air = 1;
          p.x = p.vx = p.vy = 0;
          this.fx('splash', i, 0, 0);
          continue;
        }
        for (let j = 0; j < this.seabed[i].length; j++) {
          if (p.bag.length >= 3) break;
          const r = this.seabed[i][j];
          if (r.ready > this.frame || Math.hypot(r.x - p.x, r.depth - p.depth) > 0.309) continue;
          r.ready = this.frame + this.refill;
          p.bag.push(j);
          p.value += r.value;
          p.take = this.frame;
          this.fx('coin', i, r.x, r.depth);
        }
      }
      this.points(i, p.total, p.banked - p.lost);
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: p.total + '点　手持ち ' + p.bag.length + '/3' };
  }
}
