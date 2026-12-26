import { BeachGame, clamp, pad, set4, DT, stepToward } from './base';
const rider = () => ({
  lean: 0,
  omega: 0,
  body: 0,
  stress: 0,
  fall: -1,
  flawless: 0,
  reaction: 0,
  steer: 0,
  steady: 0,
  ring: false,
  saved: -99,
  hooked: -99,
  lastRing: -1,
  catches: 0,
  ringScore: 0,
  rescues: 0,
  active: -999,
  ride: 0,
  balance: 0,
  reach: false,
  bend: -1,
});
type Pull = { at: number; span: number; force: number };
export class Banana extends BeachGame {
  readonly crew = set4(rider);
  readonly bends: Pull[] = [];
  current = 0;
  force = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(12, seed, active, 29);
    let side = this.world() < 0.5 ? -1 : 1;
    for (let at = 60; at < 1740;) {
      const span = Math.round(122 - at * 0.033 + this.world() * 36);
      const force = (1.41 + this.world() * 0.815 + at * 0.00171 + Math.max(0, at - 800) * 0.001031) * side;
      this.bends.push({ at, span, force });
      at += span;
      if (this.world() < 0.887) side *= -1;
    }
  }
  get bend() {
    return this.bends[this.current];
  }
  // The lifebuoy drifts along the outer edge on alternating bends.
  // Reaching it safely means starting to countersteer *before* the tip.
  get ringSide() {
    return this.current % 2 === 1 && this.bend ? Math.sign(this.bend.force) : 0;
  }
  get approach() {
    return this.bend ? (this.frame - this.bend.at) / this.bend.span : 1;
  }
  buoy(i: number) {
    return this.ringSide && this.crew[i].lastRing !== this.current && this.approach < 0.786 ? this.ringSide : 0;
  }
  protected beforeInput() {
    if (this.bend && this.frame >= this.bend.at + this.bend.span) this.current++;
    const b = this.bend;
    if (!b) {
      this.force = 0;
      return;
    }
    const t = clamp((this.frame - b.at) / b.span);
    this.force =
      b.force * Math.sin(Math.PI * t) ** 0.719 +
      0.313 * Math.sin(8.011 * this.time) +
      0.23 * Math.sin(3.926 * this.time + 1.02);
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (p.fall >= 0) return pad();
    if (p.bend !== this.current) {
      p.bend = this.current;
      // With a spare aboard, experienced riders still try to collect
      // bonuses. The extra buoy scores points but never stacks lives.
      p.reach = p.ring
        ? d >= 2 && this.random(i) < [0, 0, 0.48, 0.88][d]
        : this.random(i) < [0.24, 0.46, 0.65, 0.87][d];
    }
    if (this.frame >= p.reaction) {
      p.reaction = this.frame + Math.round([35, 28, 21, 12][d] + this.random(i) * 5);
      const impulse = p.lean * 0.994 + p.omega * 0.514 + this.force * 0.169;
      const waver = this.jitter(i) * [0.517, 0.419, 0.29, 0.142][d];
      const side = p.reach ? this.buoy(i) : 0;
      const edge = side && this.approach < 0.51 && Math.abs(p.lean) < 0.595;
      const returning = d >= 2 && side && (p.lean + 0.155 * p.omega) * side > 0.334;
      const aim = returning ? -0.252 * side : edge ? [0.48, 0.48, 0.536, 0.56][d] * side : 0;
      p.steer = clamp(waver - impulse + aim, -1, 1);
    }
    return pad(p.steer);
  }
  protected play() {
    const intensity = clamp((this.frame - 361) / 755);
    const restoring = 4.852 - 6.211 * intensity;
    if (this.bend?.at === this.frame) this.fx('warn', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (p.fall >= 0) continue;
      if (Math.abs(input.x) > 0.13) p.active = this.frame;
      const aboard = this.frame - p.active < 172;
      if (aboard) p.ride++;
      p.body = stepToward(p.body, input.x, 0.096);
      const torque = this.force + 5.514 * p.body - restoring * p.lean;
      p.omega += DT * (torque - p.omega * 2.649);
      p.lean += p.omega * DT;
      if (this.frame - p.saved < 19) {
        p.lean *= 0.817;
        p.omega *= 0.798;
      }
      const side = this.buoy(i);
      if (
        side &&
        this.approach > 0.24 &&
        p.lean * side >= 0.286 &&
        p.lean * side <= 0.826 &&
        p.body * side < -0.144
      ) {
        p.hooked = this.frame;
        p.lastRing = this.current;
        p.catches++;
        p.ringScore = p.ring ? 64 : 21;
        p.balance += p.ringScore;
        p.ring = true;
        this.fx('coin', i, this.spots[i], 0);
      }
      if (this.frame > 134 && aboard && Math.abs(p.lean) < 0.443 && this.force * p.body < -0.119) {
        p.balance += 0.436 * (1 - Math.abs(p.lean));
      }
      p.stress = clamp(p.stress + (Math.abs(p.lean) > 0.966 ? 0.087 : -0.042));
      if (Math.abs(p.lean) < 0.26) p.flawless++;
      p.steady += 1 - clamp(Math.abs(p.lean));
      if (p.stress >= 1 || Math.abs(p.lean) > 1.28) {
        if (p.ring) {
          p.saved = this.frame;
          p.rescues++;
          p.ring = false;
          p.stress = 0;
          p.omega = -p.lean;
          this.fx('recover', i, this.spots[i], 0);
        } else {
          p.fall = this.frame;
          this.fx('splash', i, this.spots[i], 0);
        }
      }
      this.points(
        i,
        p.ride +
          Math.floor(p.balance) +
          (this.frame === 1740 && p.fall < 0 && aboard ? 1 + Math.round(p.flawless * 0.083) : 0),
        p.steady,
      );
    }
    if (this.players.every((i) => this.crew[i].fall >= 0 && this.frame - this.crew[i].fall >= 62))
      this.done = true;
  }
  hud(i: number) {
    const p = this.crew[i];
    return {
      label: this.scores[i] + '点　' + (p.fall >= 0 ? '落水' : p.ring ? '浮き輪あり' : '耐久中'),
    };
  }
}
