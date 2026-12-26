import type { Input, MiniHUD } from '../../../contracts';
import { Contest, clamp, idle, rng, seats, lanes, DT, smooth } from '../../feature/sim/base';
export { clamp, DT, idle, lanes, rng, seats, smooth };

export type Pad = Input & { tap: boolean; alt: boolean; side: number; vertical: number };
export const pad = (x = 0, y = 0, a = false, b = false): Input => ({ x, y, a, b });
export const set4 = <T>(fn: (seat: number) => T) => seats.map(fn);
export const stepToward = (x: number, y: number, amount: number) =>
  x < y ? Math.min(x + amount, y) : Math.max(x - amount, y);
export const meters = (m: number) => Math.max(0, m).toFixed(1) + ' m';
export const seconds = (frames: number) => Math.max(0, frames / 60).toFixed(1) + '秒';
export const tau = Math.PI * 2;
export const sign = (n: number) => (Math.abs(n) > 0.36 ? Math.sign(n) : 0);
const safe = (n: number) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
// Match the InputHub dead zone, circular stick gate and 5% increments without pulling DOM code into the sim.
const snap = (value: number) => (Math.abs(value) < 0.16 ? 0 : Math.round(value * 20) / 20);
const quantized = (n: number) => n === 0 || (Math.abs(n) >= 0.15 && Number.isInteger(n * 20));
export const norm = (x: number, y: number) => Math.max(1, Math.hypot(x, y));

/** Fixed 60 Hz. Each CPU receives a separate random stream and the same button path as a person.
 * World events never consume a CPU stream, so unplugging a controller won't move the stage. */
export abstract class BeachGame extends Contest {
  readonly players: number[];
  readonly spots: number[];
  readonly pads: Pad[] = set4(() => ({ ...idle, tap: false, alt: false, side: 0, vertical: 0 }));
  protected readonly world: () => number;
  protected readonly joining = set4(() => false);
  private readonly cpu = set4(() => false);
  private readonly tie = set4(() => 0);
  constructor(
    readonly id: number,
    seed: number,
    active: readonly number[] | undefined,
    readonly duration: number,
  ) {
    super(seed, active);
    this.players = seats.filter((i) => this.enabled[i]);
    if (!this.players.length) throw new RangeError('A beach game needs at least one participant');
    this.spots = seats.map((i) =>
      this.enabled[i] ? this.players.indexOf(i) - (this.players.length - 1) / 2 : 0,
    );
    this.world = rng(seed ^ Math.imul(id, 0x21a54b37));
  }
  protected abstract computer(i: number, d: number): Input;
  protected abstract play(): void;
  protected beforeInput() {}
  protected points(i: number, amount: number, tie = 0) {
    this.scores[i] = Math.max(0, Math.round(amount));
    this.tie[i] = tie;
  }
  protected rank() {
    this.order.sort(
      (a, b) =>
        Number(this.enabled[b]) - Number(this.enabled[a]) ||
        this.scores[b] - this.scores[a] ||
        this.tie[b] - this.tie[a] ||
        this.initiative[a] - this.initiative[b],
    );
  }
  protected random(i: number) {
    return this.decision[i]();
  }
  protected jitter(i: number) {
    return this.random(i) * 2 - 1;
  }
  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.step();
    this.beforeInput();
    const level = clamp(difficulty | 0, 0, 3);
    for (const i of this.players) {
      const auto = inputs[i] == null;
      this.joining[i] = auto && !this.cpu[i];
      this.cpu[i] = auto;
      const raw = inputs[i] ?? this.computer(i, level);
      const out = this.pads[i],
        prev = this.last[i];
      const x = safe(raw.x),
        y = safe(raw.y),
        len = norm(x, y);
      // InputHub rounds *after* applying its dead zone. A valid 0.15 or rounded
      // diagonal must survive replay instead of shrinking with a second normalization.
      const encoded = !auto && len <= 1.036 && quantized(x) && quantized(y);
      out.x = encoded ? x : snap(x / len);
      out.y = encoded ? y : snap(y / len);
      out.a = !!raw.a;
      out.b = !!raw.b;
      out.tap = out.a && !prev.a;
      out.alt = out.b && !prev.b;
      out.side = sign(out.x) === sign(prev.x) ? 0 : sign(out.x);
      out.vertical = sign(out.y) === sign(prev.y) ? 0 : sign(out.y);
      prev.x = out.x;
      prev.y = out.y;
      prev.a = out.a;
      prev.b = out.b;
    }
    this.play();
    this.rank();
    if (this.frame >= Math.round(this.duration * 60)) this.done = true;
  }
  hud(i: number): MiniHUD {
    return { rank: this.order.indexOf(i) + 1, label: this.scores[i] + '点' };
  }
}

/** Attempt timing is computed from integer ticks. A one-frame reveal never gives a free extra tap. */
export abstract class Attempts extends BeachGame {
  readonly bank = set4(() => 0);
  round = 0;
  phase = 0;
  constructor(
    id: number,
    seed: number,
    active: readonly number[] | undefined,
    readonly rounds: number,
    readonly length: number,
  ) {
    super(id, seed, active, (rounds * length) / 60);
  }
  protected beforeInput() {
    this.phase = (this.frame - 1) % this.length;
    if (this.phase === 0) {
      this.round = Math.floor((this.frame - 1) / this.length);
      if (this.round) this.bank.splice(0, 4, ...this.scores);
      this.begin();
    }
  }
  protected abstract begin(): void;
  get count() {
    return this.round + 1 + ' / ' + this.rounds;
  }
}
