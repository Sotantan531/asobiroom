import { Volcano, axis, action, idle, seats, clamp, turn, error } from './base';

export const RECOVERY = 31;
export const PAIR_BONUS = 164;
export const metals = [
  { name: '銅', hard: 1, pay: 48, color: 0xf3731a },
  { name: '銀', hard: 2, pay: 86, color: 0x9edaeb },
  { name: '金', hard: 3, pay: 157, color: 0xffc10b },
  { name: '虹石', hard: 4, pay: 216, color: 0x42ffb2 },
] as const;
export const rhythm = (frame: number) => Math.sin((frame * 0.0131 + frame * frame * 0.00000232) * turn - 0.84);
export class Miner extends Volcano {
  readonly duration = 25;
  readonly decks = Array.from({ length: 3 }, (_, j) =>
    Array.from({ length: 52 }, (_, n) => {
      if (n === 0) return j;
      const r = this.random();
      return r < 0.23 ? 0 : r < 0.52 ? 1 : r < 0.86 ? 2 : 3;
    }),
  );
  readonly flashes = Array.from({ length: 16 }, () => Math.floor(this.random() * 3));
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 3.9,
    nodes: seats
      .slice(0, 3)
      .map((_seat, j) => ({ depth: 0, hp: metals[this.decks[j][0]].hard as number, broke: -100 })),
    choice: 1,
    score: 0,
    ready: 0,
    last: -100,
    reward: 0,
    perfect: 0,
    streak: 0,
    collected: 0,
    struck: 1,
    broken: false,
    saved: -1,
    pairs: 0,
    matched: false,
  }));
  private plans = seats.map(() => ({ at: -1, j: 1 }));
  get cursor() {
    return rhythm(this.frame);
  }
  get flash() {
    return this.flashes[Math.floor(this.frame / 106)];
  }
  metal(i: number, j: number) {
    return this.decks[j][this.people[i].nodes[j].depth];
  }
  source(i: number, j: number) {
    const p = this.people[i];
    return { x: p.x + (j - 1) * 1.12, z: j === 1 ? 1.1 : 0.76 };
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      plan = this.plans[i];
    if (plan.at < this.frame && this.frame >= p.ready - 10) {
      let at = Math.max(p.ready + 3, this.frame + 8);
      while (at < this.frame + 52 && rhythm(at) * rhythm(at - 1) > 0) at++;
      plan.at = Math.max(p.ready, this.frame + 1, at + Math.round(error(r) * [11.4, 7.5, 4.72, 2.72][level]));
      let best = -1;
      for (let j = 0; j < 3; j++) {
        const metal = metals[this.metal(i, j)],
          n = p.nodes[j];
        const matching = this.metal(i, j) === p.saved;
        const worth =
          (metal.pay + (matching ? PAIR_BONUS * [0.18, 0.64, 0.82, 1][level] : 0)) /
          Math.max(1, Math.ceil(n.hp / (1.56 + level * 0.39)));
        const value = worth * (this.flash === j ? 1.68 : 1) + (r() - 0.5) * [317, 175, 89, 35][level];
        if (value > best) {
          best = value;
          plan.j = j;
        }
      }
    }
    if (this.frame === plan.at) return action();
    if (p.choice !== plan.j && this.frame >= p.ready - 11 && this.frame % 3 === 1)
      return axis(Math.sign(plan.j - p.choice));
    return idle;
  }
  protected play() {
    const distance = Math.abs(this.cursor);
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (this.frame >= p.ready - 14) p.choice = clamp(p.choice + k.choice, 0, 2);
      if (!k.tap || this.frame < p.ready) continue;
      const j = p.choice,
        n = p.nodes[j],
        metal = metals[this.metal(i, j)];
      const { x, z } = this.source(i, j);
      const amount = distance < 0.196 ? 3 : distance < 0.51 ? 2 : distance < 0.76 ? 1 : 0;
      p.last = this.frame;
      p.struck = j;
      p.ready = this.frame + RECOVERY;
      p.broken = p.matched = false;
      if (!amount) {
        this.fx('trip', i, x, z, 0.64);
        p.streak = 0;
        p.reward = 0;
        continue;
      }
      if (amount === 3) p.perfect++;
      p.streak = amount === 3 ? p.streak + 1 : 0;
      n.hp -= amount;
      let reward = amount * 8 + Math.min(20, p.streak * 4);
      if (n.hp <= 0) {
        p.broken = true;
        p.collected++;
        n.broke = this.frame;
        reward += metal.pay;
        // A pair consumes both stones. Partial strikes on another vein don't
        // change the last stone the prospector actually brought up.
        const type = this.metal(i, j);
        if (p.saved === type) {
          p.matched = true;
          p.saved = -1;
          p.pairs++;
          reward += PAIR_BONUS;
        } else p.saved = type;
        n.depth++;
        n.hp = metals[this.metal(i, j)].hard;
      }
      p.reward = j === this.flash ? reward * 2 : reward;
      p.score += p.reward;
      this.fx(p.broken ? 'coin' : 'block', i, x, z, 0.61);
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return p[b].perfect - p[a].perfect || p[b].collected - p[a].collected;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.collected + '個　' + p.score + '点';
  }
}
