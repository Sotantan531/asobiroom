import { Volcano, seats, axis, idle, clamp, error } from './base';

export const NOZZLE = 2.56,
  WALL = -2.66,
  FLIGHT = 15;
export const windowX = (n: number) => (n - 1) * 1.34;
export const flightY = (phase: number) => 1.06 + phase * 0.66 + phase * (1 - phase) * 4.4;
interface Bolt {
  began: number;
  x: number;
}
interface Flame {
  hp: number;
  spawn: number;
  extinguished: number;
  peak: number;
}
export const PRESSURE = 3,
  TANK_LIFE = 104;
const fresh = (): Flame => ({ hp: 0, spawn: -500, extinguished: -500, peak: 0 });
export class Hoses extends Volcano {
  readonly duration = 29;
  readonly events: { tick: number; slot: number; hp: number; tank?: boolean }[] = [];
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 4.61,
    aim: 0,
    velocity: 0,
    water: 1,
    low: false,
    stream: false,
    projectiles: [] as Bolt[],
    fires: [fresh(), fresh(), fresh()],
    hit: -200,
    saved: 0,
    score: 0,
    chain: 0,
    tank: 0,
    expires: 0,
    burst: -300,
    together: 0,
    doubles: 0,
  }));
  private readonly ai = seats.map(() => ({ decide: 0, aim: 0, pour: false, tank: false, target: 0 }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    let tick = 17,
      last = -1;
    while (tick < 1662) {
      if (this.events.length % 6 === 3) {
        // A delayed second window lets a patient firefighter clear both.
        const side = this.random() < 0.5 ? 0 : 2;
        this.events.push({ tick, slot: side, hp: 8, tank: true });
        const gap = Math.round(33 + 13 * this.random());
        this.events.push({ tick: tick + gap, slot: 2 - side, hp: 9 });
        last = 2 - side;
        tick += gap + 86;
        continue;
      }
      let slot = Math.floor(this.random() * 3);
      if (slot === last) slot = (slot + 1) % 3;
      this.events.push({ tick, slot, hp: 6 + Math.floor(this.random() * 4) });
      tick += Math.round(72 - (23 * tick) / 1700 + this.random() * 17);
      last = slot;
    }
  }
  protected prepare() {
    for (const e of this.events) {
      if (e.tick !== this.frame) continue;
      for (const i of this.active) {
        const p = this.people[i],
          f = p.fires[e.slot];
        if (f.hp > 0) p.chain = 0;
        if (e.tank) {
          p.tank = PRESSURE;
          p.expires = this.frame + TANK_LIFE;
        }
        f.spawn = this.frame;
        f.hp = f.peak = e.hp;
      }
      this.fx('warn', -1, 0, WALL);
    }
  }
  protected cpu(i: number, l: number, r: () => number) {
    const p = this.people[i],
      a = this.ai[i];
    if (p.low) return idle;
    if (this.frame >= a.decide) {
      if (p.tank && a.target !== p.expires) {
        a.target = p.expires;
        a.tank = r() < [0.23, 0.51, 0.76, 0.95][l];
      }
      if (p.tank && a.tank && this.frame < p.expires) {
        const pair = p.fires[0].hp && p.fires[2].hp;
        a.aim = error(r) * [0.67, 0.43, 0.24, 0.09][l];
        a.pour = (!!pair || p.expires - this.frame < 53) && Math.abs(a.aim - p.aim) < 0.79;
        a.decide = this.frame + [16, 12, 9, 5][l] + Math.round(5 * r());
        return axis(clamp((a.aim - p.aim - p.velocity * 0.062) * 5, -1, 1), 0, a.pour);
      }
      let best = 0,
        n = -1;
      for (const [j, f] of p.fires.entries()) {
        if (!f.hp) continue;
        const x = windowX(j),
          incoming = p.projectiles.filter((o) => Math.abs(o.x - x) < 0.425).length;
        if (l > 1 && incoming >= f.hp) continue;
        const value = 9 - 0.83 * Math.abs(x - p.aim) - f.hp * 0.31 + r() * (3 - l);
        if (value > best) {
          best = value;
          n = j;
        }
      }
      if (n < 0) {
        a.pour = false;
        a.aim = p.aim;
      } else {
        a.aim = windowX(n) + error(r) * [0.83, 0.52, 0.31, 0.134][l];
        a.pour = Math.abs(p.aim - a.aim) < [1.33, 0.96, 0.75, 0.56][l];
      }
      a.decide = this.frame + [18, 13, 9, 5][l] + Math.floor(5 * r());
    }
    return axis(clamp((a.aim - p.aim - p.velocity * 0.062) * 5, -1, 1), 0, a.pour);
  }
  private save(i: number, j: number) {
    const p = this.people[i],
      f = p.fires[j];
    p.saved++;
    p.chain++;
    f.extinguished = this.frame;
    p.score += 57 + Math.min(39, p.chain * 4) + Math.max(0, 52 - Math.round((this.frame - f.spawn) * 0.43));
    this.fx('coin', i, p.x + windowX(j), WALL, 1.7);
  }
  private rupture(i: number) {
    const p = this.people[i];
    p.burst = this.frame;
    p.together = 0;
    for (const j of [0, 2]) {
      const f = p.fires[j];
      if (!f.hp) continue;
      p.score += 3 * f.hp;
      f.hp = 0;
      p.together++;
      this.save(i, j);
    }
    if (p.together === 2) {
      p.doubles++;
      p.score += 117;
    }
    this.fx('splash', i, p.x, WALL, 1.7);
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (this.frame >= p.expires) p.tank = 0;
      p.velocity += (k.x * 5.96 - p.velocity) * 0.211;
      p.aim = clamp(p.aim + p.velocity / 60, -1.53, 1.53);
      p.stream = k.a && !p.low && p.water > 0;
      if (p.stream) {
        p.water = clamp(p.water - 0.0111);
        if (this.frame % 3 === 0) p.projectiles.push({ began: this.frame, x: p.aim });
        if (!p.water) p.low = true;
      } else if (!k.a) {
        p.water = clamp(p.water + 0.0158);
        if (p.water > 0.45) p.low = false;
      }
      while (p.projectiles.length && p.projectiles[0].began + FLIGHT <= this.frame) {
        const q = p.projectiles.shift()!;
        if (p.tank && Math.abs(q.x) < 0.449) {
          if (!--p.tank) this.rupture(i);
          continue;
        }
        for (const [j, f] of p.fires.entries()) {
          if (!f.hp || Math.abs(windowX(j) - q.x) > 0.449) continue;
          f.hp--;
          p.hit = this.frame;
          p.score += 3;
          if (!f.hp) this.save(i, j);
          else if (f.hp % 4 === 1) this.fx('splash', i, p.x + windowX(j), WALL, 1.7);
        }
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[b].saved - this.people[a].saved;
  }
  protected status(i: number) {
    const p = this.people[i];
    return '消火 ' + p.saved + '件　' + p.score + '点';
  }
}
