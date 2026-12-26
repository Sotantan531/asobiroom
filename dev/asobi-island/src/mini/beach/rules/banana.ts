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
    if (this.frame >= p.reaction) {
      p.reaction = this.frame + Math.round([35, 28, 21, 12][d] + this.random(i) * 5);
      const impulse = p.lean * 0.994 + p.omega * 0.514 + this.force * 0.169;
      const waver = this.jitter(i) * [0.517, 0.419, 0.29, 0.142][d];
      p.steer = clamp(waver - impulse, -1, 1);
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
      p.body = stepToward(p.body, input.x, 0.096);
      const torque = this.force + 5.514 * p.body - restoring * p.lean;
      p.omega += DT * (torque - p.omega * 2.649);
      p.lean += p.omega * DT;
      p.stress = clamp(p.stress + (Math.abs(p.lean) > 0.966 ? 0.087 : -0.042));
      if (Math.abs(p.lean) < 0.26) p.flawless++;
      p.steady += 1 - clamp(Math.abs(p.lean));
      if (p.stress >= 1 || Math.abs(p.lean) > 1.28) {
        p.fall = this.frame;
        this.fx('splash', i, this.spots[i], 0);
      }
      this.points(
        i,
        this.frame + (this.frame === 1740 && p.fall < 0 ? 1 + Math.round(p.flawless * 0.224) : 0),
        p.steady,
      );
    }
    if (this.players.every((i) => this.crew[i].fall >= 0 && this.frame - this.crew[i].fall >= 62))
      this.done = true;
  }
  hud(i: number) {
    const p = this.crew[i];
    return {
      label: (p.fall >= 0 ? '記録 ' : '耐久 ') + ((p.fall < 0 ? this.frame : p.fall) / 60).toFixed(1) + ' 秒',
    };
  }
}
