import { Volcano, seats, idle, action, axis, error, clamp } from './base';

export const BID = 264;
export const PUBLIC = 96;
export const WALLET = 18;
export const lots = [
  { name: 'アクアマリン', value: 146, tint: 0x20bcff, base: 0x005de2 },
  { name: 'アメシスト', value: 215, tint: 0xcf6dff, base: 0x7c26ff },
  { name: 'エメラルド', value: 292, tint: 0x24ff91, base: 0x00995e },
  { name: 'ルビー', value: 371, tint: 0xff4467, base: 0xc51227 },
  { name: 'サファイア', value: 457, tint: 0x427bff, base: 0x2720bb },
  { name: '太陽の宝石', value: 568, tint: 0xffed16, base: 0xff7902 },
];
const sequence = (r: () => number) => {
  const order = lots.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};
const empty = () => ({ amount: 0, confirmed: false });

export class Auction extends Volcano {
  readonly duration = 36;
  readonly orderOfSale = sequence(this.random);
  readonly people = seats.map(() => ({ wallet: WALLET, won: 0, score: 0, bids: [] as number[] }));
  protected repeat = 0;
  privateFrom = 0;
  round = 0;
  since = 0;
  winner = -1;
  price = 0;
  bundle: number[] = [];
  readonly advertised: number[] = [];
  #sealed = seats.map(empty);
  #plans = seats.map(() => ({ round: -1, desired: 0, ready: 0, stride: 0 }));
  get index() {
    return this.orderOfSale[this.round];
  }
  get jewel() {
    return lots[this.index];
  }
  get value() {
    return this.bundle.reduce((n, j) => n + lots[j].value, this.jewel.value);
  }
  get rollover() {
    return this.revealed && this.price > 0 && this.winner < 0 && this.round + 1 < lots.length;
  }
  get age() {
    return this.frame - this.since;
  }
  get revealed() {
    return this.age >= BID;
  }
  // Local single-screen UI must only request the human's own bid. Shared play
  // omits even this view until simultaneous reveal. Public stats and histories
  // never contain a pending offer or the time that a rival pressed a key.
  ownOffer(i: number): Readonly<ReturnType<typeof empty>> {
    return { ...this.#sealed[i] };
  }
  private strategy(i: number, level: number, r: () => number) {
    const p = this.people[i];
    if (!p.wallet) return 0;
    const v = this.value;
    const future = this.orderOfSale.slice(this.round + 1);
    const total = v + future.reduce((s, j) => s + lots[j].value, 0);
    const available = p.wallet,
      base = (available * v) / total;
    const opponents = this.active.filter((j) => j !== i).map((j) => this.people[j]);
    const rivalMax = Math.max(...opponents.map((o) => o.wallet));
    if (level === 0) return Math.min(available, Math.floor(r() * 7.28));
    if (level === 1) return clamp(Math.round(base + error(r) * 2.73), 0, available);
    if (!future.length) return Math.min(available, rivalMax + 1);
    if (!rivalMax) return 1;
    const risk = level === 2 ? 1.67 : 1.14;
    const noSale = this.round > 0 && this.active.every((j) => !this.people[j].won);
    const free = total / Math.max(available, 1);
    const opportunity = free * (0.63 - 0.18 * Number(v > 430)) * (1 + error(r) * 0.37 * risk);
    let best = 0,
      value = level === 2 ? r() * 12 : 0;
    // Estimate offers from publicly revealed bids, the price and remaining
    // purses. No opponent's current input, CPU plan or lock time is consulted.
    const offers = opponents.map((o) => {
      const prior = this.orderOfSale.slice(0, this.round);
      const ratio = prior.reduce((sum, _j, k) => sum + (o.bids[k] * 105) / this.advertised[k], 0);
      const style = clamp((2 + ratio) / (2 + prior.length), 0.62, 1.31);
      const mean = ((o.wallet * v) / total) * style;
      return { wallet: o.wallet, mean: mean + error(r) * risk };
    });
    for (let b = 1; b <= Math.min(rivalMax + 1, available); b++) {
      let win = 1;
      for (const o of offers) {
        if (o.wallet >= b) win *= 1 / (1 + Math.exp((o.mean + 0.5 - b) * 1.29));
      }
      const carry = this.bundle.length && b >= base ? Math.min(0.26, this.bundle.length * 0.13) : 0;
      const expected = win * (v * (1 + carry) - b * opportunity) + error(r) * risk * 4;
      if (expected > value) {
        value = expected;
        best = b;
      }
    }
    if (level === 2 && r() < 0.26) best = Math.round(base + r() * 3 - 1);
    // Tie-heavy tables need a change of plan. Before the final all-in round,
    // value the opportunity to secure the first gem over unused savings.
    if (noSale) {
      const riskier = r() < 0.35 + 0.095 * this.round;
      if (riskier) best += 1 + Math.floor(r() * this.round);
      else best = Math.max(0, best - 1);
    }
    return clamp(best, 0, available);
  }
  protected cpu(i: number, level: number, r: () => number) {
    const own = this.#sealed[i];
    if (this.revealed || own.confirmed) return idle;
    const plan = this.#plans[i];
    if (plan.round !== this.round) {
      plan.round = this.round;
      plan.desired = this.strategy(i, level, r);
      plan.ready = 26 + Math.floor(r() * 73 + (3 - level) * 9);
      plan.stride = 5 + Math.floor(4 * r());
    }
    if (this.age < plan.ready || (this.age - plan.ready) % plan.stride !== 0) return idle;
    const distance = plan.desired - own.amount;
    if (!distance) return action();
    return axis(Math.sign(distance) * (Math.abs(distance) * 2 > this.people[i].wallet + 1 ? -1 : 1));
  }
  private resolve() {
    this.advertised.push(this.value);
    const bids = this.#sealed.map((s) => (s.confirmed ? s.amount : 0));
    this.price = Math.max(...bids);
    const top = this.active.filter((i) => bids[i] === this.price);
    this.winner = this.price > 0 && top.length === 1 ? top[0] : -1;
    for (const i of this.active) {
      const p = this.people[i];
      p.bids.push(bids[i]);
      if (i === this.winner) {
        p.wallet -= this.price;
        p.score += this.value;
        p.won++;
      }
    }
    this.privateFrom = -1;
    this.fx(this.winner < 0 ? 'warn' : 'coin', this.winner, 0, 0, 1);
  }
  protected play() {
    if (this.age <= BID) {
      for (const i of this.active) {
        const offer = this.#sealed[i],
          k = this.keys[i];
        if (offer.confirmed) continue;
        const size = this.people[i].wallet + 1;
        offer.amount = (offer.amount + k.choice + size) % size;
        if (k.tap) offer.confirmed = true;
      }
      if (this.age === BID) this.resolve();
    }
    if (this.age >= BID + PUBLIC) {
      if (this.round === lots.length - 1) return true;
      // Only a *positive confirmed* top tie carries the unsold bundle.
      // Apply the change on the public boundary after all bids are visible.
      this.bundle = this.rollover ? [...this.bundle, this.index] : [];
      this.round++;
      this.since = this.frame;
      this.winner = -1;
      this.price = 0;
      this.privateFrom = this.frame;
      this.#sealed = seats.map(empty);
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    const x = this.people[a],
      y = this.people[b];
    return y.won - x.won || y.wallet - x.wallet;
  }
  protected status(i: number) {
    return this.round + 1 + ' / ' + lots.length + ' 品　' + this.people[i].score + '点';
  }
}
