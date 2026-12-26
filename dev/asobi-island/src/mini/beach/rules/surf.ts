import { BeachGame, clamp, pad, set4, DT, stepToward, tau } from './base';
export type Ramp = { at: number; x: number; h: number; ruby: number | null };
const rider = () => ({
  x: 0,
  vx: 0,
  speed: 7.359,
  distance: 0,
  cursor: 0,
  height: 0,
  vy: 0,
  jump: -80,
  land: -60,
  trick: false,
  angle: 0,
  steer: 1,
  spins: 0,
  tricks: 0,
  gate: false,
  boost: -200,
  wipe: -200,
  clear: 0,
  pass: -200,
  finish: 0,
  plan: -1,
  aim: 0,
  timing: 0,
  decide: 0,
  rotate: false,
  hold: 0,
  steep: false,
  rubies: 0,
  red: -200,
  stall: -200,
  special: false,
});
export class Surf extends BeachGame {
  readonly crew = set4(rider);
  readonly ramps: Ramp[] = [];
  readonly length = 288;
  readonly turn = tau / 29;
  readonly window = 0.411;
  readonly tight = 0.243;
  readonly lift = 0.571;
  fast(i: number) {
    const p = this.crew[i];
    return this.frame - p.red < 87;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(17, seed, active, 34);
    let x = this.world() < 0.5 ? -0.572 : 0.572;
    for (let at = 19; at < this.length - 9; at += Math.round(17 + this.world() * 8)) {
      const split = this.ramps.length % 3 === 2;
      const ruby = split ? -Math.sign(x || 1) * 0.704 : null;
      this.ramps.push({ at, x, h: 0.686 + this.world() * 0.461, ruby });
      x = this.world() < 0.81 ? -Math.sign(x) * (0.483 + this.world() * 0.273) : this.world() * 0.671 - 0.334;
    }
  }
  next(i: number) {
    return this.ramps[this.crew[i].cursor];
  }
  until(i: number) {
    const p = this.crew[i],
      wave = this.next(i);
    return wave ? (wave.at - p.distance) / p.speed : Infinity;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      ramp = this.next(i);
    if (p.finish) return pad();
    if (ramp && p.plan !== p.cursor && this.until(i) < 1.827) {
      p.plan = p.cursor;
      const behind = this.players.some((j) => this.crew[j].distance > p.distance + 5);
      p.special = ramp.ruby !== null && this.random(i) < [0.128, 0.277, 0.461, 0.707][d] + (behind ? 0.23 : 0);
      p.aim = (p.special ? ramp.ruby! : ramp.x) + this.jitter(i) * [0.618, 0.482, 0.327, 0.197][d];
      p.timing = (p.special ? 0.317 : 0.221) + this.jitter(i) * [0.359, 0.229, 0.167, 0.104][d];
      p.decide = this.frame + Math.round(this.random(i) * 20 + (3 - d) * 11);
    }
    if (p.jump === this.frame - 1) {
      p.rotate = this.random(i) < [0.371, 0.572, 0.833, 0.967][d] + (p.steep ? 0.224 : 0);
      p.hold = Math.round(36 + this.jitter(i) * [25, 21, 13, 5][d]);
    }
    const age = this.frame - p.jump;
    const x = this.frame >= p.decide ? (p.aim - p.x - 0.061 * p.vx) * 6 : 0;
    return pad(
      x,
      0,
      !!ramp && this.until(i) < p.timing && this.frame >= p.decide,
      age >= 4 && age <= p.hold && p.rotate && p.height > 0.05,
    );
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (p.finish) continue;
      const stunned = this.frame - p.wipe < 38;
      const boosted = this.frame - p.boost < 61;
      const flow = this.fast(i) ? 18.37 : boosted ? 14.775 : this.frame - p.stall < 67 ? 8.026 : 10.154;
      p.speed = stepToward(p.speed, stunned ? 5.16 : flow, stunned ? 0.484 : 0.146);
      const control = stunned ? 0 : input.x;
      p.vx = stepToward(p.vx, control * (p.height ? 1.52 : 2.642), p.height ? 0.163 : 0.297);
      p.x = clamp(p.x + DT * p.vx, -0.903, 0.903);
      if (Math.abs(p.x) > 0.887) p.speed = Math.max(5.62, p.speed - 0.056);
      const ramp = this.next(i);
      const approaching = ramp && ramp.at - p.distance < 4.81;
      if (!p.height && !stunned && input.tap && this.frame - p.land > 8) {
        const onRamp = approaching && Math.abs(p.x - ramp.x) < this.window + 0.085;
        p.steep = !!approaching && ramp.ruby !== null && Math.abs(p.x - ramp.ruby) < this.tight + 0.091;
        p.jump = this.frame;
        p.vy = p.steep ? 8.468 + ramp!.h * 0.722 : onRamp ? 6.526 + ramp.h * 1.495 : 5.012;
        p.angle = 0;
        p.spins = 0;
        p.trick = false;
        p.gate = false;
        p.steer = input.x < 0 ? -1 : 1;
        this.fx('jump', i, p.x, p.distance);
      }
      if (p.height > 0 || p.vy > 0) {
        p.vy -= 17.056 * DT;
        p.height = Math.max(0, p.height + p.vy * DT);
        if (input.b) {
          p.trick = true;
          p.angle += this.turn;
          if (p.angle >= tau - 1e-7) {
            p.angle = Math.max(0, p.angle - tau);
            p.spins++;
          }
        } else if (p.angle > Math.PI) {
          p.angle += this.turn * 1.476;
          if (p.angle >= tau) {
            p.angle = 0;
            p.spins++;
          }
        } else p.angle = stepToward(p.angle, 0, this.turn * 1.476);
        if (!p.height) {
          p.vy = 0;
          p.land = this.frame;
          const level = Math.min(p.angle, tau - p.angle) < 0.409;
          if (!level) {
            p.wipe = this.frame;
            p.speed *= 0.661;
            this.fx('caught', i, p.x, p.distance);
          } else if (p.gate && p.spins) {
            p.tricks += p.spins;
            p.boost = this.frame;
            if (p.steep) {
              p.rubies++;
              p.red = this.frame;
              p.speed = 18.644;
            } else p.speed = 15.411;
            this.fx('boost', i, p.x, p.distance);
          } else if (p.steep && p.gate) {
            p.stall = this.frame;
            p.speed = 7.102;
            this.fx('brake', i, p.x, p.distance);
          } else this.fx('splash', i, p.x, p.distance);
          p.angle = 0;
          p.trick = false;
        }
      }
      p.distance += p.speed * DT;
      if (ramp && p.distance >= ramp.at) {
        const aligned = Math.abs(p.x - ramp.x) < this.window;
        const red = p.steep && ramp.ruby !== null && Math.abs(p.x - ramp.ruby) < this.tight;
        p.pass = this.frame;
        p.cursor++;
        if ((p.height >= ramp.h && aligned) || (red && p.height >= ramp.h + this.lift)) {
          p.steep = red;
          p.stall = -200;
          p.speed += 1.16;
          p.gate = true;
          p.clear++;
          this.fx('coin', i, p.x, p.distance);
        } else {
          p.gate = false;
          p.stall = this.frame;
          p.red = -200;
          p.boost = -200;
          p.speed = Math.max(4.62, p.speed - (aligned ? 1.717 : 2.681));
          this.fx('brake', i, p.x, p.distance);
        }
      }
      if (p.distance >= this.length) {
        p.finish = this.time - (p.distance - this.length) / p.speed;
        p.distance = this.length;
        this.fx('finish', i, p.x, p.distance);
      }
      this.points(
        i,
        p.finish
          ? Math.round(this.length * 10) + 1 + Math.round((this.duration - p.finish) * 100)
          : Math.floor(p.distance * 10),
        p.finish ? -p.finish : p.distance,
      );
    }
    if (this.players.every((i) => this.crew[i].finish > 0)) this.done = true;
  }
  hud(i: number) {
    const p = this.crew[i];
    return {
      label:
        this.order.indexOf(i) +
        1 +
        '位　' +
        (p.finish ? 'ゴール！' : '残り ' + Math.ceil(this.length - p.distance) + ' m'),
      progress: p.distance / this.length,
    };
  }
}
