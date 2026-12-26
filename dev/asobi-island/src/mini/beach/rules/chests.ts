import { Attempts, pad, lanes, set4, seats } from './base';
const bins = () => [0, 0, 0, 0, 0];
const pirate = () => ({
  cursor: 2,
  locked: -1,
  won: 0,
  guess: 2,
  delay: 0,
  think: 0,
  dupes: 0,
  plays: 0,
  chipRound: -1,
  bold: false,
  pledging: false,
  stake: false,
  pick: -1,
  pickedAt: -1,
  sealed: -1,
  trapped: false,
  memory: bins(),
  position: bins(),
  seals: bins(),
  places: bins(),
});
const duel = (active: readonly number[] | undefined) =>
  active && seats.filter((i) => active.includes(i)).length === 2;

/** All human and CPU bids are simultaneous. Only revealed history enters opponent estimates.
 * A tie pays no one and increases the disputed pot for the next round. With only two pirates
 * always picking the richest chest could never lose. In a duel each contestant therefore
 * gets a second, blind choice to block the rival's bid before opening the chests. */
export class Chests extends Attempts {
  readonly crew = set4(pirate);
  readonly base: number[][];
  readonly cash = bins();
  readonly carry = bins();
  readonly bids = bins();
  readonly barred = bins();
  readonly reveal: number;
  readonly open = 24;
  readonly commit = 24;
  readonly predict = 179;
  readonly protect = 195;
  readonly duel: boolean;
  constructor(seed: number, active?: readonly number[]) {
    super(15, seed, active, 6, duel(active) ? 444 : 351);
    this.duel = this.players.length === 2;
    this.reveal = this.duel ? 340 : 239;
    this.base = Array.from({ length: this.rounds }, () =>
      lanes(Math.floor(this.world() * 0x70000000), [
        2,
        3 + Math.floor(this.world() * 2),
        5 + Math.floor(this.world() * 2),
        7 + Math.floor(this.world() * 3),
        11 + Math.floor(this.world() * 5),
      ]),
    );
    this.cash.splice(0, 5, ...this.base[0]);
  }
  /** Frame is the zero-based offset of the next input. Hide the entire attempt
   * (including the duel's second selection) until the reveal tick is processed. */
  get privateFrom(): number | undefined {
    const offset = this.frame % this.length;
    return !this.done && offset <= this.reveal ? this.frame - offset : undefined;
  }

  get guarding() {
    return this.duel && this.phase >= this.predict && this.phase < this.reveal;
  }
  get picking() {
    return this.phase >= (this.guarding ? this.protect : this.open) && this.phase < this.reveal;
  }
  get until() {
    return this.duel && this.phase < this.predict ? this.predict : this.reveal;
  }
  get ranking() {
    return [0, 1, 2, 3, 4].sort((a, b) => this.cash[b] - this.cash[a] || a - b);
  }

  protected begin() {
    for (let k = 0; k < 5; k++) {
      this.cash[k] = this.base[this.round][k] + this.carry[k];
      this.bids[k] = this.barred[k] = 0;
    }
    for (const i of this.players) {
      Object.assign(this.crew[i], {
        cursor: 2,
        locked: -1,
        won: 0,
        think: 0,
        pick: -1,
        pickedAt: -1,
        sealed: -1,
        trapped: false,
        bold: false,
        pledging: false,
        stake: false,
      });
    }
  }

  protected override beforeInput() {
    super.beforeInput();
    if (this.duel && this.phase === this.predict) {
      for (const i of this.players) {
        const p = this.crew[i];
        p.pledging = false;
        p.pick = p.cursor;
        p.pickedAt = p.locked;
        p.cursor = 2;
        p.locked = -1;
        p.think = 0;
      }
    }
  }

  private choice(i: number, d: number) {
    const p = this.crew[i];
    const ranked = this.ranking;
    const best = ranked[0];
    const n = this.players.length - 1;
    let lo = 0,
      hi = this.cash[best];
    if (n)
      for (let k = 0; k < 15; k++) {
        const mid = (lo + hi) / 2;
        const total = this.cash.reduce((sum, v) => sum + Math.max(0, 1 - (mid / v) ** (1 / n)), 0);
        if (total > 1) lo = mid;
        else hi = mid;
      }
    const wager = bins();
    for (let k = 0; k < 5; k++) {
      const j = ranked[k];
      let safe = 1;
      for (const other of this.players)
        if (other !== i) {
          const rival = this.crew[other];
          const popularity = [0.401, 0.235, 0.171, 0.104, 0.089][k];
          const expected =
            (popularity * 2.71 + 0.733 * rival.memory[k] + 0.267 * rival.position[j]) / (2.71 + this.round);
          safe *= 1 - expected;
          if (this.duel && !this.guarding) {
            const trap =
              (popularity * 2.71 + 0.733 * rival.seals[k] + 0.267 * rival.places[j]) / (2.71 + this.round);
            safe *= 1 - trap;
          }
        }
      if (this.guarding) {
        const knows = p.pickedAt >= 0 && p.pick === j;
        const risk = this.cash[j] * (1 - safe);
        wager[j] = d === 0 ? 1 : knows ? 0 : Math.pow(risk + 0.36, [0, 0.67, 1.12, 2.47][d]);
      } else if (this.duel) {
        // Prefer a rival's neglected chest in a duel. Consider rank and position separately.
        const expected = this.cash[j] * safe ** (1 + d * 0.334);
        wager[j] = d === 0 ? (j === best ? 1.54 : 1) : Math.exp(expected * [0, 0.33, 0.562, 1.035][d]);
      } else {
        const balanced = n ? Math.max(0, 1 - (lo / this.cash[j]) ** (1 / n)) : Number(j === best);
        const merit = this.cash[j] * safe;
        wager[j] =
          d === 0
            ? k === 0
              ? 2.327
              : 1
            : d === 1
              ? 0.102 + balanced
              : d === 2
                ? 0.021 + balanced
                : 0.019 + balanced * Math.exp(0.217 * (merit - lo));
      }
    }
    let choice = this.random(i) * wager.reduce((a, b) => a + b, 0),
      index = 0;
    while (index < 4 && choice >= wager[index]) {
      choice -= wager[index];
      index++;
    }
    return index;
  }

  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i] || (this.guarding && this.phase === this.predict)) {
      p.delay =
        (this.guarding ? this.protect : this.open) + Math.round(15 + this.random(i) * (this.duel ? 68 : 83));
      p.guess = this.choice(i, d);
      // Only scores banked before this private window influence the bet.
      if (!this.guarding && p.chipRound < 0) {
        const behind = this.bank[i] < Math.max(...this.bank);
        const plan = this.ranking.indexOf(p.guess);
        const take = plan <= (behind ? 1 : 0) && this.round > 0;
        p.stake = this.round === this.rounds - 1 || (take && this.random(i) < [0.216, 0.373, 0.535, 0.746][d]);
      }
    }
    if (p.stake && p.pledging && !p.bold && !this.guarding) return pad(0, 0, true);
    if (!this.picking || p.locked >= 0 || this.phase < p.delay || this.phase < p.think) return pad();
    p.think = this.phase + 12;
    const move = Math.sign(p.guess - p.cursor);
    return pad(move, 0, !move);
  }
  protected play() {
    if (this.phase === this.open || (this.duel && this.phase === this.protect))
      this.fx('charge', this.players[0], 0, 0);
    if (this.picking)
      for (const i of this.players) {
        const p = this.crew[i],
          key = this.pads[i];
        if (p.locked >= 0) {
          if (p.pledging) {
            if (!key.a) p.pledging = false;
            else if (this.phase - p.locked >= this.commit) {
              p.bold = true;
              p.pledging = false;
              // No public statistic, sound or clue is produced before reveal.
            }
          }
          continue;
        }
        if (key.side) {
          p.cursor = (p.cursor + key.side + 5) % 5;
          this.fx('guard', i, p.cursor, 0);
        }
        if (key.tap) {
          p.locked = this.phase;
          p.pledging = !this.guarding && p.chipRound < 0;
          this.fx('block', i, 0, 0);
        }
      }
    if (this.phase !== this.reveal) return;
    const ranked = this.ranking;
    for (const i of this.players) {
      const p = this.crew[i];
      if (this.duel) {
        if (p.locked >= 0) {
          p.sealed = p.cursor;
          p.seals[ranked.indexOf(p.sealed)]++;
          p.places[p.sealed]++;
        }
        p.cursor = p.pick;
        p.locked = p.pickedAt;
      }
      if (p.locked >= 0) {
        this.bids[p.cursor]++;
        p.plays++;
        if (p.bold) p.chipRound = this.round;
      }
      p.pledging = false;
    }
    for (let j = 0; j < 5; j++)
      this.carry[j] = this.bids[j] > 1 ? Math.min(9, Math.ceil(this.cash[j] * 0.482)) : 0;
    for (const i of this.players) {
      const p = this.crew[i];
      if (p.locked < 0) continue;
      p.memory[ranked.indexOf(p.cursor)]++;
      p.position[p.cursor]++;
      p.trapped =
        this.duel &&
        this.bids[p.cursor] === 1 &&
        this.players.some((j) => j !== i && this.crew[j].sealed === p.cursor);
      if (p.trapped) this.barred[p.cursor]++;
      if (this.bids[p.cursor] === 1 && !p.trapped) {
        p.won = this.cash[p.cursor] * (p.bold ? 2 : 1);
        this.points(i, this.bank[i] + p.won, p.plays * 0.5 - p.dupes * 0.25);
        this.fx('coin', i, p.cursor, 0);
      } else {
        p.dupes++;
        this.points(i, this.bank[i], p.plays * 0.5 - p.dupes * 0.25);
        this.fx('trip', i, p.cursor, 0);
      }
    }
  }
  hud(i: number) {
    return { label: this.count + '　' + this.scores[i] + '枚' };
  }
}
