import type { MiniHUD } from '../../../contracts';
import { Volcano, axis, idle, clamp, seats, DT, error } from './base';

export const RAIL = 120,
  GLIDE = 338,
  END = 484;
export const JET_WINDOW = 23,
  TURBO = 45,
  THRUST = 22;
export const segment = (d: number) => (d < RAIL ? 0 : d < GLIDE ? 1 : 2);
export type Obstacle = { kind: 'crevasse' | 'curve' | 'barrel' | 'hoop' | 'star'; d: number; x: number };
export const gust = (d: number) => Math.sin((d - GLIDE) * 0.085) * 1.6 + 0.7 * Math.cos(d * 0.21);
export function path(d: number, events: Obstacle[]) {
  if (d <= RAIL || d >= GLIDE) return 0;
  let x = 0;
  for (const e of events)
    if (e.kind === 'curve') {
      const t = (d - e.d) / 25;
      if (Math.abs(t) < 1) x += e.x * (0.5 + 0.5 * Math.cos(t * Math.PI));
    }
  return x;
}

export class Escape extends Volcano {
  readonly duration = 45;
  readonly course: Obstacle[] = [];
  readonly people = seats.map(() => ({
    d: 0,
    x: 0,
    vx: 0,
    h: 0,
    vy: 0,
    speed: 0,
    jump: 0,
    landing: 0,
    next: 0,
    boost: 0,
    stun: 0,
    lastHit: -100,
    lastPass: -100,
    braking: false,
    tokens: 0,
    fuel: 0,
    emptyRings: 0,
    turbo: 0,
    punched: -100,
    window: 0,
    linked: false,
    wings: 0,
    faults: 0,
    finish: 0,
    action: 0,
  }));
  private readonly brains = seats.map(() => ({ target: -1, late: 0, steer: 0, thrust: 0 }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    const sign = () => (this.random() > 0.5 ? 1 : -1);
    for (let i = 0; i < 4; i++) {
      const offset = Math.round(this.random() * 5);
      this.course.push({ kind: 'star', d: 9 + i * 28, x: 1.19 * sign() });
      this.course.push({ kind: 'crevasse', d: 19 + 28 * i + offset, x: 0 });
    }
    const direction = sign();
    for (let n = 0; n < 3; n++) {
      this.course.push({ kind: 'curve', d: 153 + n * 68, x: direction * (n === 1 ? -1 : 1) * 0.81 });
      this.course.push({ kind: 'barrel', d: 185 + n * 68 + Math.floor(this.random() * 4), x: 0 });
    }
    let side = sign();
    for (let j = 0; j < 8; j++) {
      this.course.push({ kind: 'hoop', d: 354 + j * 16, x: side * (0.76 + 0.45 * this.random()) });
      if (this.random() < 0.72) side = -side;
    }
  }
  next(i: number) {
    return this.course[this.people[i].next] as Obstacle | undefined;
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      event = this.next(i),
      plan = this.brains[i];
    if (p.finish) return idle;
    if (plan.target !== p.next) {
      plan.target = p.next;
      plan.late = error(r) * [0.69, 0.48, 0.34, 0.194][level];
      plan.steer = error(r) * [1.85, 1.41, 0.93, 0.42][level];
    }
    let launch = false;
    if (segment(p.d) === 2 && p.fuel && !p.turbo) {
      if (p.window === JET_WINDOW || !plan.thrust) {
        const wait = [33, 24, 17, 12][level];
        plan.thrust = this.frame + Math.max(5, Math.round(wait * (0.46 + r() * 0.95)));
      }
      if (!p.window && event && event.d - p.d < 16 && level > 0) plan.thrust = 0;
      launch = plan.thrust > 0 && this.frame >= plan.thrust;
      if (launch) plan.thrust = 0;
    }
    if (!event) return axis(0, 0, launch);
    const ahead = event.d - p.d;
    const canLeap = event.kind === 'crevasse' || event.kind === 'barrel';
    const jump = canLeap && ahead / Math.max(4, p.speed) < 0.33 + plan.late && p.h === 0;
    const brake = event.kind === 'curve' && ahead < Math.max(4, 9.71 + plan.late * 18);
    const target = event.x + plan.steer - (p.d >= GLIDE ? gust(p.d) * 0.28 : 0);
    return axis(segment(p.d) === 1 ? 0 : clamp((target - p.x) * 2.73, -1, 1), 0, jump || launch, brake);
  }
  private collide(i: number, e: Obstacle) {
    const p = this.people[i];
    if (e.kind === 'star' || e.kind === 'hoop') {
      if (Math.abs(e.x - p.x) < (e.kind === 'star' ? 0.73 : 0.82)) {
        p.tokens++;
        if (e.kind === 'star') p.fuel++;
        else {
          p.window = JET_WINDOW;
          if (!p.fuel && ++p.emptyRings === 2) {
            p.emptyRings = 0;
            p.fuel++;
          }
        }
        p.boost = e.kind === 'star' ? 36 : 52;
        p.lastPass = this.frame;
        this.fx('coin', i, p.x, p.d);
      }
      return;
    }
    const success = e.kind === 'curve' ? p.speed <= 15.7 : p.h > (e.kind === 'barrel' ? 0.56 : 0.39);
    if (success) {
      p.lastPass = this.frame;
      if (e.kind === 'curve') {
        p.boost = 41;
        p.fuel++;
        this.fx('boost', i, p.x, p.d);
      }
    } else {
      p.faults++;
      p.stun = e.kind === 'crevasse' ? 26 : 32;
      p.lastHit = this.frame;
      p.boost = 0;
      p.speed *= 0.24;
      this.fx(e.kind === 'curve' ? 'derail' : 'trip', i, p.x, p.d);
    }
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.finish) continue;
      const mode = segment(p.d),
        car = mode === 1,
        flying = mode === 2;
      if (p.boost) p.boost--;
      if (p.turbo) p.turbo--;
      if (flying && k.tap && !p.turbo && p.fuel) {
        p.fuel--;
        p.linked = p.window > 0;
        p.turbo = p.linked ? TURBO : THRUST;
        if (p.linked) p.wings++;
        p.punched = this.frame;
        p.window = 0;
        this.fx(p.linked ? 'boost' : 'charge', i, p.x, p.d);
      }
      if (p.window) p.window--;
      if (p.stun) p.stun--;
      p.braking = !p.stun && car && k.b;
      if (p.braking && !p.action) this.fx('brake', i, p.x, p.d);
      p.action = Number(p.braking);
      // A canopy coasts more slowly than a sprint. A successful hoop still
      // drives the canopy at full speed, making steering count all the way in.
      const wanted = p.stun
        ? 1.89
        : (car ? (p.braking ? 9.9 : 22.6) : flying ? 8.14 : 9.91) +
          (p.boost ? (car ? 2.34 : flying ? 7.1 : 3.33) : 0) +
          (p.turbo ? (p.linked ? 8.62 : 4.51) : 0);
      const accel = car ? (p.braking ? 21.4 : 12.6) : p.turbo ? 34 : 18;
      p.speed += clamp(wanted - p.speed, -accel * DT, accel * DT);
      p.vx +=
        ((p.stun || car ? -p.x * 4 : clamp(k.x, -1, 1) * 4.69 + (flying ? gust(p.d) : 0)) - p.vx) * DT * 11.25;
      p.x = clamp(p.x + p.vx * DT, -1.51, 1.51);
      if (!flying && !p.stun && k.tap && p.h === 0) {
        p.vy = 7.28;
        p.jump = this.frame;
        this.fx('jump', i, p.x, p.d);
      }
      p.vy -= 22.19 * DT;
      p.h += p.vy * DT;
      if (p.h <= 0) {
        if (p.vy < -1.1) p.landing = this.frame;
        p.h = p.vy = 0;
      }
      const old = p.d;
      p.d = Math.min(END, p.d + p.speed * DT);
      if (mode !== segment(p.d)) {
        p.boost = 0;
        p.braking = false;
        p.vx = 0;
        if (p.d >= GLIDE) p.h = p.vy = 0;
        this.fx('boost', i, p.x, p.d);
      }
      const e = this.next(i);
      if (e && e.d <= p.d) {
        this.collide(i, e);
        p.next++;
      }
      if (p.d === END) {
        p.finish = this.frame - 1 + (END - old) / Math.max(0.001, p.speed * DT);
        this.fx('finish', i, p.x, p.d);
      }
    }
    return this.active.every((i) => this.people[i].finish);
  }
  protected points(i: number) {
    const p = this.people[i];
    return Math.floor(10 * p.d) + (p.finish ? Math.ceil(60 * this.duration - p.finish) + 1 : 0);
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people[a],
      q = this.people[b];
    return q.d - p.d || p.finish - q.finish || q.tokens - p.tokens;
  }
  protected status(i: number) {
    return ['火口', 'トロッコ', 'パラシュート'][segment(this.people[i].d)];
  }
  override hud(i: number): MiniHUD {
    const p = this.people[i];
    return {
      progress: p.d / END,
      markers: this.people.map((o) => o.d / END),
      distance: Math.ceil(END - p.d),
      rank: this.order.indexOf(i) + 1,
    };
  }
}
