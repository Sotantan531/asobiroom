import { Volcano, clamp, error, seats, action } from './base';

export const HEIGHT = 4.38;
export const FLYER = -2.61;
export const movement = 0.072;
export class Crystal extends Volcano {
  readonly duration = 28;
  readonly gates: { cross: number; y: number; half: number }[] = [];
  readonly people = seats.map(() => ({
    y: 2.19,
    vy: 0,
    score: 0,
    combo: 0,
    ouch: 0,
    collect: 0,
    cleared: 0,
    damage: 0,
    last: -190,
  }));
  private readonly thoughts = seats.map(() => ({ refresh: 0, climb: false }));
  next = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    let h = 2.19,
      t = 103;
    while (t < 1632) {
      const peak = this.random() > 0.5;
      const wish = peak ? 2.54 + this.random() * 0.47 : 1.84 - this.random() * 0.47;
      h += clamp(wish - h, -1.32, 1.32);
      const half = 1.35 - (0.259 * t) / 1632;
      h = clamp(h, half + 0.34, HEIGHT - half - 0.34);
      this.gates.push({ cross: t, y: h, half });
      t += Math.floor(88 - (24 * t) / 1632 + 9 * this.random());
    }
  }
  protected cpu(i: number, l: number, r: () => number) {
    const a = this.thoughts[i],
      p = this.people[i];
    if (this.frame >= a.refresh) {
      const gate = this.gates[this.next];
      const target = (gate?.y ?? 2.2) + error(r) * [1.12, 0.76, 0.48, 0.29][l];
      const coast = (p.vy * Math.abs(p.vy)) / (p.vy > 0 ? 20 : 24);
      a.climb = p.y + coast + p.vy * 0.156 < target;
      a.refresh = this.frame + [13, 10, 7, 4][l] + Math.floor(5 * r());
    }
    return action(a.climb);
  }
  private bump(i: number) {
    const p = this.people[i];
    if (p.ouch) return;
    p.ouch = 18;
    p.combo = 0;
    p.damage++;
    p.last = this.frame;
    this.fx('push', i, FLYER, 0, p.y);
  }
  protected play() {
    const gate = this.gates[this.next],
      contact = gate?.cross === this.frame;
    for (const i of this.active) {
      const p = this.people[i],
        up = this.keys[i].a;
      if (p.ouch) p.ouch--;
      p.vy = clamp(p.vy + (up ? 12.41 : -10.9) / 60, -3.96, 3.96);
      p.y += p.vy / 60;
      if (p.y < 0.45 || p.y > HEIGHT - 0.45) {
        this.bump(i);
        p.y = clamp(p.y, 0.45, HEIGHT - 0.45);
        p.vy *= -0.48;
      }
      if (!contact) continue;
      const miss = Math.abs(p.y - gate.y);
      if (miss > gate.half - 0.44 || p.ouch) {
        this.bump(i);
        p.vy = clamp((gate.y - p.y) * 1.84, -2.99, 2.99);
        continue;
      }
      p.cleared++;
      p.combo++;
      p.score += 58 + Math.min(52, p.combo * 4);
      if (miss < 0.389) {
        p.collect++;
        p.score += 55 + Math.round((0.389 - miss) * 60);
        this.fx('coin', i, FLYER, 0, p.y);
      } else this.fx('land', i, FLYER, 0, p.y);
    }
    if (contact) this.next++;
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[a].damage - this.people[b].damage;
  }
  protected status(i: number) {
    const p = this.people[i];
    return '水晶 ' + p.collect + '個　' + p.score + '点';
  }
}
