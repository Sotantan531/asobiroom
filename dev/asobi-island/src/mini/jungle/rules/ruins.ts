import type { Input } from '../../../contracts';
import {
  type Control,
  Jungle,
  cap,
  cardinal,
  dt,
  dx,
  dz,
  gap,
  idle,
  integer,
  key,
  maxStep,
  sample,
  seats,
  slots,
  tap,
} from './base';

export const side = 4;
export interface Room {
  walls: boolean[];
  goal: number;
  rock: number;
  start: number;
  par: number;
  costs: number[];
  route: number[];
}
export interface Move {
  at: number;
  stone: number;
  jewel?: boolean;
}
const adjacent = (cell: number, direction: number) => {
  const x = (cell % side) + dx[direction],
    z = Math.floor(cell / side) + dz[direction];
  return x >= 0 && x < side && z >= 0 && z < side ? x + z * side : -1;
};
export function pushRock(walls: boolean[], p: Move, d: number): Move | undefined {
  const at = adjacent(p.at, d);
  if (at < 0 || walls[at]) return;
  const stone = p.stone === at ? adjacent(at, d) : p.stone;
  if (stone < 0 || walls[stone]) return;
  return { at, stone };
}
const code = (at: number, stone: number) => at + side * side * stone;
/** Reverse breadth-first search. Determine the shortest remaining number of
 * legal steps from each player/stone pair. Impossible pushes have no cost. */
function plan(walls: boolean[], goal: number) {
  const N = side * side;
  const costs = Array<number>(N * N).fill(-1),
    route = Array<number>(N * N).fill(-1);
  const frontier: number[] = [];
  for (let at = 0; at < N; at++)
    if (at !== goal && !walls[at]) {
      const k = code(at, goal);
      costs[k] = 0;
      frontier.push(k);
    }
  for (const k of frontier) {
    const at = k % N,
      stone = Math.floor(k / N);
    for (let d = 0; d < 4; d++) {
      const here = adjacent(at, (d + 2) % 4);
      if (here < 0 || walls[here] || here === stone) continue;
      const link = (origin: number) => {
        const j = code(here, origin);
        if (costs[j] >= 0) return;
        costs[j] = costs[k] + 1;
        route[j] = d;
        frontier.push(j);
      };
      link(stone);
      if (adjacent(at, d) === stone) link(at);
    }
  }
  return { costs, route };
}
/** For each reachable square, find the cheapest complete route that visits
 * it before seating the stone. Only offer a jewel if it truly costs a detour.
 * Parents store the outward leg only. A legal route home is already in room. */
function detour(r: Room) {
  const source = code(r.start, r.rock);
  const steps = Array<number>(256).fill(-1),
    parent = steps.slice(),
    by = steps.slice();
  const best = slots(16, () => ({ extra: Infinity, index: -1 }));
  const todo = [source];
  steps[source] = 0;
  for (const n of todo) {
    const at = n % 16,
      stone = Math.floor(n / 16),
      extra = steps[n] + r.costs[n] - r.par;
    if (extra < best[at].extra) best[at] = { extra, index: n };
    for (let d = 0; d < 4; d++) {
      const p = pushRock(r.walls, { at, stone }, d);
      if (!p) continue;
      const m = code(p.at, p.stone);
      if (steps[m] >= 0 || r.costs[m] <= 0) continue;
      steps[m] = steps[n] + 1;
      parent[m] = n;
      by[m] = d;
      todo.push(m);
    }
  }
  let cell = -1;
  for (let at = 0; at < 16; at++) {
    const e = best[at].extra;
    if (at === r.goal || at === r.rock || e < 1 || e > 4) continue;
    if (cell < 0 || e < best[cell].extra) cell = at;
  }
  const route = Array<number>(256).fill(-1);
  if (cell < 0) return { cell, extra: 0, route };
  for (let at = best[cell].index; at !== source; at = parent[at]) route[parent[at]] = by[at];
  return { cell, extra: best[cell].extra, route };
}
function keystone() {
  return {
    at: 0,
    stone: 1,
    last: 0,
    previous: 1,
    step: 0,
    bump: 0,
    press: 0,
    facing: 0,
    wins: 0,
    moves: 0,
    best: 0,
    queued: -1,
    jewel: false,
    harvest: 0,
    aimJewel: false,
    choose: true,
    history: [] as Move[],
    cleared: 0,
    room: 0,
    undo: 0,
  };
}
export class Stones extends Jungle {
  readonly duration = 32;
  readonly rooms: Room[] = [];
  readonly jewels: ReturnType<typeof detour>[] = [];
  readonly people = seats.map(keystone);
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    for (let j = 0; j < 6; j++) {
      const par = [3, 5, 7, 9, 11, 13][j];
      let candidate: Room | undefined;
      let optional: ReturnType<typeof detour> | undefined;
      for (let k = 0; k < 48; k++) {
        const walls = slots(16, () => sample(this.scenes) < 0.069 + j * 0.023);
        const goal = integer(this.scenes, 16);
        walls[goal] = false;
        const { costs, route } = plan(walls, goal);
        for (let index = 0; index < costs.length; index++) {
          const dist = costs[index];
          if (dist < 3 || (candidate && Math.abs(candidate.par - par) <= Math.abs(dist - par))) continue;
          const start = index % 16,
            rock = Math.floor(index / 16);
          const possible = { walls, goal, rock, start, par: dist, costs, route };
          const jewel = detour(possible);
          if (jewel.cell < 0) continue;
          candidate = possible;
          optional = jewel;
        }
        if (candidate?.par === par) break;
      }
      if (!candidate) {
        const walls = slots(16, () => false);
        const { costs, route } = plan(walls, 0);
        candidate = { walls, goal: 0, rock: 5, start: 10, par: costs[code(10, 5)], costs, route };
      }
      this.rooms.push(candidate);
      this.jewels.push(optional ?? detour(candidate));
    }
    for (const i of this.active) this.restore(i);
  }
  private restore(i: number) {
    const p = this.people[i],
      r = this.rooms[p.room];
    p.at = p.last = r.start;
    p.stone = p.previous = r.rock;
    p.history = [];
    p.press = p.bump = p.cleared = p.step = p.facing = 0;
    p.queued = -1;
    p.jewel = false;
    p.choose = true;
    p.harvest = 0;
  }
  cost(i: number) {
    const p = this.people[i];
    return this.rooms[p.room].costs[code(p.at, p.stone)];
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i],
      r = this.rooms[p.room];
    if (p.cleared || p.step || p.bump || !this.onBeat(i, [45, 29, 17, 12][l])) return idle;
    const gem = this.jewels[p.room],
      idx = code(p.at, p.stone);
    if (p.choose) {
      p.aimJewel =
        gem.cell >= 0 &&
        this.random(i) < [0.11, 0.34, 0.62, 0.93][l] &&
        (r.par + gem.extra) * [45, 29, 17, 12][l] < this.duration * 60 - this.frame;
      p.choose = false;
    }
    const d = p.aimJewel && !p.jewel && gem.route[idx] >= 0 ? gem.route[idx] : r.route[idx];
    if (d < 0) return tap();
    return cardinal(this.random(i) < [0.31, 0.18, 0.08, 0.031][l] ? Math.floor(this.random(i) * 4) : d);
  }
  protected update(c: Control[]) {
    for (const i of this.active) {
      const p = this.people[i],
        r = this.rooms[p.room],
        k = c[i];
      if (p.cleared) {
        if (this.frame - p.cleared >= 46 && p.room + 1 < this.rooms.length) {
          p.room++;
          p.best = 0;
          this.restore(i);
        }
        continue;
      }
      // Queue a single deliberate press during the short sliding animation.
      // A held stick still repeats, but a released direction never auto-queues.
      const request = k.pressB ? 5 : k.pressA ? 4 : k.direction;
      if (p.step || p.bump) {
        if (request >= 0) p.queued = request;
        if (p.step && this.frame - p.step >= 10) p.step = 0;
        if (p.bump && this.frame - p.bump >= 8) p.bump = 0;
        continue;
      }
      const move = request >= 0 ? request : p.queued >= 0 ? p.queued : k.card;
      p.queued = -1;
      if (move === 5) {
        this.restore(i);
        p.undo++;
        p.bump = this.frame;
        this.cue('shift', i);
        continue;
      }
      if (move === 4) {
        const old = p.history.pop();
        if (old) {
          p.last = p.at;
          p.previous = p.stone;
          p.at = old.at;
          p.stone = old.stone;
          p.jewel = !!old.jewel;
          p.step = this.frame;
          p.undo++;
          this.cue('shift', i);
        }
        continue;
      }
      if (move < 0) continue;
      p.facing = move;
      const next = pushRock(r.walls, p, move);
      if (!next) {
        p.bump = this.frame;
        this.cue('miss', i);
        continue;
      }
      p.history.push({ at: p.at, stone: p.stone, jewel: p.jewel });
      p.last = p.at;
      p.previous = p.stone;
      p.at = next.at;
      p.stone = next.stone;
      p.moves++;
      if (!p.jewel && p.at === this.jewels[p.room].cell) {
        p.jewel = true;
        p.harvest = this.frame;
        this.cue('glint', i);
      }
      p.step = this.frame;
      p.press = p.previous !== p.stone ? this.frame : 0;
      this.cue(p.press ? 'gong' : 'step', i);
      const cost = this.cost(i);
      if (cost >= 0) {
        const gain = Math.floor(36 * (1 - cost / r.par));
        if (gain > p.best) {
          this.scores[i] += gain - p.best;
          p.best = gain;
        }
      }
      if (p.stone === r.goal) {
        p.wins++;
        p.cleared = this.frame;
        const perfect = p.history.length === r.par ? 15 : 0;
        const gain = 64 + perfect + (p.jewel ? 43 : 0) + Math.floor((this.duration * 60 - this.frame) / 57);
        this.scores[i] += gain;
        this.cue('bull', i, gain + 36);
      }
      this.tie[i] = -(p.moves + p.undo * 2 + 0.0001 * this.frame);
    }
    if (this.active.every((i) => this.people[i].wins === this.rooms.length)) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i];
    return { label: p.room + 1 + ' 室目　' + this.scores[i] + '点' };
  }
}

// The scout is one bend ahead. A player who picked a lane before the
// footprints faded must still be on it when the party lands. Late steering
// saves the step but ends the unbroken fast run.
const walker = () => ({
  lane: 1,
  last: 1,
  raw: 1,
  moved: false,
  early: false,
  combo: 0,
  correct: 0,
  fast: 0,
  earned: 0,
  miss: 0,
  memory: [] as number[],
  decision: 1,
  ready: 0,
  lastWin: 0,
  started: 0,
});
export class Trail extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(walker);
  readonly routes = slots(3, (n) => {
    const path = [integer(this.scenes, 2) * 2];
    for (let j = 1; j < 6 + n; j++) path.push((path[j - 1] + 1 + integer(this.scenes, 2)) % 3);
    return path;
  });
  get turn() {
    return Math.floor(this.stamp / 600);
  }
  get beat() {
    return this.stamp % 600;
  }
  get route() {
    return this.routes[this.turn];
  }
  get start() {
    return 85;
  }
  get display() {
    return this.period;
  }
  get period() {
    return [78, 68, 60][this.turn];
  }
  get step() {
    return Math.floor((this.beat - this.start) / this.period);
  }
  get count() {
    return (this.beat - this.start + 2 * this.period) % this.period;
  }
  get playing() {
    return this.step >= 0 && this.step < this.route.length;
  }
  get signaling() {
    return this.beat < this.start;
  }
  get deadline() {
    return this.period - 12;
  }
  get earlyLine() {
    return Math.floor(this.period * 0.39);
  }
  get blink() {
    return this.earlyLine + 7;
  }
  get preview() {
    if (this.beat < 13) return -1;
    return this.signaling ? 0 : this.step + (this.count >= this.blink ? 1 : 0);
  }
  get shown() {
    return this.preview >= 0 && this.preview < this.route.length;
  }
  get resolved() {
    return cap(this.step + (this.count >= this.deadline ? 1 : 0), 0, this.route.length);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.beat === 0) p.memory = [];
    if (this.shown && p.memory[this.preview] === undefined) {
      const d = this.route[this.preview];
      const forget = this.random(i) < [0.28, 0.19, 0.098, 0.019][l] + 0.02 * this.turn;
      p.memory[this.preview] = (d + (forget ? 1 + Math.floor(this.random(i) * 2) : 0)) % 3;
    }
    if (!this.playing) return idle;
    if (this.count === 0) {
      p.ready = Math.round([25, 18, 13, 6][l] + this.random(i) * 16);
      p.decision = p.memory[this.step] ?? 1;
    }
    return key((this.count < p.ready ? p.last : p.decision) - 1);
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i];
        p.last = p.raw = p.lane = 1;
        p.combo = p.miss = p.lastWin = p.started = p.earned = 0;
        p.early = p.moved = false;
      }
    }
    if (this.shown && (this.beat === 13 || (this.playing && this.count === this.blink))) this.cue('step');
    if (!this.playing) return;
    if (!this.count) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i],
        lane = c[i].x < -0.42 ? 0 : c[i].x > 0.42 ? 2 : 1;
      if (!this.count) {
        p.last = p.lane;
        p.early = false;
      }
      if (p.raw !== lane) {
        p.moved = true;
        p.raw = lane;
        p.early = false;
      }
      if (this.count <= this.deadline) p.lane = lane;
      if (this.count === this.earlyLine) p.early = p.moved && p.lane === this.route[this.step];
      if (this.count !== this.deadline) continue;
      if (p.moved && p.lane === this.route[this.step]) {
        const gain = p.early ? 16 + Math.min(6, p.combo * 2) : 10;
        this.scores[i] += gain;
        p.correct++;
        if (p.early) p.fast++;
        p.combo = p.early ? p.combo + 1 : 0;
        p.earned = gain;
        p.lastWin = this.frame;
        this.cue(p.early ? 'glint' : 'land', i, gain);
      } else {
        p.miss = this.frame;
        p.earned = 0;
        p.combo = 0;
        this.cue('miss', i);
      }
      p.moved = false;
      this.tie[i] = p.correct * 32 + p.fast;
    }
  }
  hud(i: number) {
    return { label: this.turn + 1 + ' 本目　' + this.scores[i] + '点' };
  }
}

export interface Swap {
  a: number;
  b: number;
}
const tracker = () => ({
  slot: 2,
  previous: 2,
  move: 0,
  cast: 0,
  lock: 0,
  correct: 0,
  reward: 0,
  perfect: 0,
  hopped: 0,
  feedback: 0,
  points: 0,
  reaction: 0,
  guess: 2,
  launch: 0,
  planned: false,
});
export class Pursuit extends Jungle {
  readonly duration = 32;
  readonly people = seats.map(tracker);
  readonly chases = slots(4, (n) => {
    const target = integer(this.scenes, 5);
    let current = target;
    const swaps = slots(4 + n, () => {
      const a = current;
      let b = (a + 1 + integer(this.scenes, 4)) % 5;
      if (n >= 2 && Math.abs(a - b) > 3) b = 2;
      current = b;
      return { a, b };
    });
    return { target, swaps };
  });
  get turn() {
    return Math.floor(this.stamp / 480);
  }
  get beat() {
    return this.stamp % 480;
  }
  get chase() {
    return this.chases[this.turn];
  }
  get period() {
    return [94, 76, 64, 55][this.turn];
  }
  get start() {
    return 59;
  }
  get step() {
    return Math.floor((this.beat - this.start) / this.period);
  }
  get motion() {
    return this.step >= 0 && this.step < this.chase.swaps.length;
  }
  get hop() {
    return (this.beat - this.start + 2 * this.period) % this.period;
  }
  get landing() {
    return this.period - 13;
  }
  get open() {
    return this.landing - 17;
  }
  get progress() {
    return this.motion ? cap((this.hop - 5) / (this.landing - 5), 0, 1) : 0;
  }
  get position() {
    return !this.motion
      ? this.step < 0
        ? this.chase.target
        : this.chase.swaps.at(-1)!.b
      : this.chase.swaps[this.step].a;
  }
  get landingSlot() {
    return this.motion ? this.chase.swaps[this.step].b : this.position;
  }
  get choosing() {
    return this.motion && this.hop <= this.landing + 8;
  }
  // What a new edge on the next fixed tick can earn, for the ring and HUD.
  get cueValue() {
    const diff = this.hop + 1 - this.landing;
    return !this.motion || diff > 8 || diff < -17 ? 0 : Math.abs(diff) <= 5 ? 20 : 12;
  }
  get answered() {
    return this.step >= this.chase.swaps.length;
  }
  protected think(i: number, l: number) {
    if (!this.motion) return idle;
    const p = this.people[i];
    if (this.hop === 0) {
      p.reaction = Math.round([24, 18, 13, 9][l] + this.random(i) * 8);
      p.planned = false;
    }
    if (this.hop < p.reaction || (p.cast && this.hop > 0)) return idle;
    if (!p.planned) {
      const wrong = this.random(i) < [0.18, 0.104, 0.043, 0.013][l];
      p.guess = cap(this.landingSlot + (wrong ? (this.random(i) < 0.5 ? 1 : -1) : 0), 0, 4);
      p.launch = this.landing + Math.round(this.wobble(i, [20, 14, 9, 5][l])) - 3;
      p.planned = true;
    }
    if (p.slot !== p.guess)
      return this.frame - p.move > [10, 8, 6, 4][l] ? key(Math.sign(p.guess - p.slot)) : idle;
    return this.hop >= p.launch ? tap() : idle;
  }
  protected update(c: Control[]) {
    if (this.beat === 0 || (this.motion && this.hop === 0)) {
      this.cue(this.motion ? 'jump' : 'glint');
      for (const i of this.active) {
        const p = this.people[i];
        if (!this.motion) {
          p.slot = p.previous = 2;
          p.move = 0;
          p.hopped = 0;
        }
        p.cast = p.lock = p.reward = 0;
      }
    }
    if (!this.motion) return;
    if (this.hop === this.open) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (this.choosing && !p.cast) {
        const next = cap(p.slot + k.repeat, 0, 4);
        if (next !== p.slot) {
          p.previous = p.slot;
          p.slot = next;
          p.move = this.frame;
          this.cue('select', i);
        }
        if (k.pressA) {
          p.cast = this.frame;
          this.cue('swing', i);
        }
      }
      if (this.hop !== this.landing + 8) continue;
      p.lock = p.feedback = this.frame;
      p.points = 0;
      const diff = this.frame - 8 - p.cast;
      if (!p.cast || diff > 17 || p.slot !== this.landingSlot) {
        p.hopped = 0;
        this.cue('miss', i);
        continue;
      }
      const perfect = Math.abs(diff) <= 5;
      p.points = p.reward = perfect ? 20 : 12;
      p.correct++;
      p.hopped++;
      if (perfect) p.perfect++;
      this.scores[i] += p.reward;
      this.tie[i] += 1 + 1 / (2 + Math.abs(diff));
      this.cue(perfect ? 'bull' : 'grab', i, p.reward);
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return { label: p.correct + ' 回　' + this.scores[i] + '点' };
  }
}

// Four independent, identically inclined tables. y points from the launcher up
// the playfield, converted to -Z in the renderer. Coordinates are in metres.
export const tableHalf = 2.23,
  tableEnd = 7.71,
  ballRadius = 0.161;
export const flipperHalf = 1.448,
  flipperY = 1.055,
  batLength = 1.174;
export const bumpers = [
  { x: 0, y: 5.677, r: 0.37 },
  { x: -1.164, y: 4.469, r: 0.33 },
  { x: 1.164, y: 4.469, r: 0.33 },
  { x: -0.706, y: 6.677, r: 0.29 },
  { x: 0.706, y: 6.677, r: 0.29 },
];
export const flipperTip = (side: number, a: number) => ({
  x: side * (flipperHalf - batLength * Math.cos(a)),
  y: flipperY + batLength * Math.sin(a),
});
function ball() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: [-0.36, -0.36],
    spin: [0, 0],
    grip: [0, 0],
    cool: [0, 0],
    spring: [0, 0],
    armed: [true, true],
    award: 0,
    number: 0,
    lit: 0,
    sets: 0,
    full: 0,
    struck: 0,
    clean: 0,
    last: bumpers.map(() => -100),
    hits: 0,
    lives: 0,
    launch: 0,
    combo: 0,
    smart: 0,
    flash: 0,
    deflect: 0,
    miss: 0,
  };
}
export class Pinball extends Jungle {
  readonly duration = 32;
  readonly people = seats.map(ball);
  readonly phase = integer(this.scenes, bumpers.length);
  readonly launches = slots(128, () => ({
    dx: (sample(this.scenes) < 0.5 ? -1 : 1) * (1.12 + 2.201 * sample(this.scenes)),
    dy: (sample(this.scenes) - 0.5) * 2.64,
  }));
  get gold() {
    return (this.phase + Math.floor(this.frame / 176)) % bumpers.length;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    for (const i of this.active) this.restart(i);
  }
  private restart(i: number) {
    const p = this.people[i];
    const next = this.launches[p.lives % this.launches.length];
    p.x = next.dx > 0 ? -1.078 : 1.078;
    p.y = 3.072;
    // Every serve rolls *down* toward a flipper. No launch can earn points.
    p.vx = next.dx * 0.302;
    p.vy = -0.933 + next.dy * 0.291;
    p.launch = this.frame + 31;
    p.combo = 0;
    p.deflect = 0;
    p.lives++;
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.launch > this.frame || p.vy > 0 || p.y > 2.65) return idle;
    if (p.smart > this.frame) return idle;
    p.smart = this.frame + Math.round(11 - 3 * l + this.random(i) * 5);
    const goal = bumpers.findIndex((_, j) => (p.lit & (1 << j)) === 0);
    const direction = goal >= 0 ? bumpers[goal].x : 0;
    const late = p.x * direction > 0 && l > 1;
    const line = p.y + p.vy * (late ? 0.026 : 0.042);
    if (line > 1.402 + this.wobble(i, 0.397 - 0.111 * l)) return idle;
    if (this.random(i) < [0.244, 0.13, 0.081, 0.016][l]) return idle;
    const x = p.x + p.vx * 0.04 + this.wobble(i, 0.45 - 0.112 * l);
    return tap(x > -0.193, x < 0.193);
  }
  private reflect(i: number, x: number, y: number, r: number, bounce: number, ux = 0, uy = 0) {
    const p = this.people[i];
    const distance = gap(p.x - x, p.y - y);
    if (distance > r + ballRadius) return false;
    const nx = distance ? (p.x - x) / distance : 0,
      ny = distance ? (p.y - y) / distance : 1;
    const approach = (p.vx - ux) * nx + (p.vy - uy) * ny;
    p.x = x + nx * (r + ballRadius + 0.001);
    p.y = y + ny * (r + ballRadius + 0.001);
    if (approach >= -0.021) return false;
    p.vx -= (1 + bounce) * approach * nx;
    p.vy -= (1 + bounce) * approach * ny;
    return true;
  }
  private paddle(i: number, k: number) {
    const p = this.people[i],
      side = k ? 1 : -1,
      a = p.angle[k];
    const dx = -side * Math.cos(a),
      dy = Math.sin(a);
    const l = cap((p.x - side * flipperHalf) * dx + (p.y - flipperY) * dy, 0, batLength);
    const vx = side * Math.sin(a) * l * p.spin[k],
      vy = l * Math.cos(a) * p.spin[k];
    if (this.reflect(i, side * flipperHalf + dx * l, flipperY + dy * l, 0.109, 0.69, vx, vy)) {
      if (p.spin[k] > 0 && p.y > 0.91) {
        p.vy = Math.max(p.vy, 7.38 + 2.39 * l);
        p.vx -= side * 1.48;
        p.deflect = this.frame;
        p.struck = 0;
        // A well-timed single bat releases the whole spring; two raised
        // bats are a safety net with a weaker rebound.
        p.cool[k] = 8;
        if (!p.armed[k]) {
          // The return spring is still extended after a whiff. The next
          // weak lift can save a drain, but cannot shoot the upper pillars.
          p.vy = Math.min(p.vy, 6.09);
          p.vx *= 0.792;
        } else if (p.grip[1 - k]) p.vy = Math.min(p.vy, 7.08);
        else if (p.grip[k] >= 8) {
          p.clean = this.frame;
          p.vy = Math.max(11.61, p.vy);
        }
        this.cue('smash', i);
      }
    }
  }
  protected update(c: Control[]) {
    const steps = 4,
      h = dt / steps;
    if (this.frame % 176 === 0) this.cue('glint');
    for (const i of this.active) {
      const p = this.people[i];
      for (const k of [0, 1]) {
        if (p.cool[k]) p.cool[k]--;
        if (p.grip[k]) p.grip[k]--;
        // Keeping a bat pulled up delays the spring's return. A fresh tap,
        // once the bat shines again, produces a much stronger shot.
        if (k === 0 ? c[i].b && !c[i].pressB : c[i].a && !c[i].pressA)
          p.spring[k] = Math.max(this.frame + 41, p.spring[k]);
        if ((k === 0 ? c[i].pressB : c[i].pressA) && !p.cool[k]) {
          p.grip[k] = 11;
          p.armed[k] = this.frame >= p.spring[k];
          p.spring[k] = this.frame + 42;
          // A whiff must complete the full return stroke before rearming.
          p.cool[k] = 23;
          this.cue('swing', i);
        }
      }
      if (this.frame === p.launch) this.cue('shoot', i);
      for (let step = 0; step < steps; step++) {
        for (let k = 0; k < 2; k++) {
          const prev = p.angle[k];
          p.angle[k] = maxStep(prev, p.grip[k] > 0.5 ? 0.58 : -0.36, h * 12.43);
          p.spin[k] = (p.angle[k] - prev) / h;
        }
        if (this.frame < p.launch) continue;
        p.vy -= h * 10.32;
        p.x += p.vx * h;
        p.y += p.vy * h;
        const wall = tableHalf - ballRadius;
        if (Math.abs(p.x) > wall) {
          p.vx *= -0.942;
          p.x = cap(p.x, -wall, wall);
        }
        if (p.y > tableEnd - ballRadius) {
          p.vy = -Math.abs(p.vy) * 0.89;
          p.y = tableEnd - ballRadius;
        }
        for (let k = 0; k < bumpers.length; k++) {
          const b = bumpers[k];
          if (!this.reflect(i, b.x, b.y, b.r, 1.061) || this.frame - p.last[k] < 6) continue;
          if (!p.deflect || p.struck & (1 << k)) continue;
          p.struck |= 1 << k;
          p.last[k] = this.frame;
          p.hits++;
          p.flash = this.frame;
          p.lit |= 1 << k;
          const full = p.lit === (1 << bumpers.length) - 1;
          if (full) {
            p.sets++;
            p.full = this.frame;
            p.lit = 0;
          }
          const points = (this.gold === k ? 12 : 5) + Math.min(4, p.combo) + (full ? 48 : 0);
          p.award = points;
          p.number = k;
          this.scores[i] += points;
          p.combo++;
          this.tie[i] = p.hits - 0.041 * p.lives;
          this.cue(full ? 'win' : k === this.gold ? 'bull' : 'coin', i, points);
          if (gap(p.vx, p.vy) < 4.47) {
            p.vy += Math.sign(p.vy || 1) * 3.88;
            p.vx += Math.sign(p.vx || 1) * 1.46;
          }
        }
        // The rails guide high-speed side rebounds into the reach of the bats.
        if (p.y < 2.26 && Math.abs(p.x) > flipperHalf - 0.04) {
          const sign = p.x > 0 ? 1 : -1,
            base = flipperHalf * sign;
          const l = cap((p.x - base) * sign * 0.708 + (p.y - flipperY) * 0.706, 0, 1.301);
          this.reflect(i, base + sign * l * 0.708, flipperY + l * 0.706, 0.106, 0.57);
        }
        for (const k of [0, 1]) this.paddle(i, k);
        const speed = gap(p.vx, p.vy);
        if (speed > 14.7) {
          p.vx *= 14.7 / speed;
          p.vy *= 14.7 / speed;
        }
        if (p.y < 0.28 || (!p.deflect && this.frame - p.launch > 105)) {
          p.miss = this.frame;
          this.cue('drop', i);
          this.restart(i);
          break;
        }
      }
    }
  }
  hud(i: number) {
    return { label: '全点灯 ' + this.people[i].sets + '回　' + this.scores[i] + '点' };
  }
}
