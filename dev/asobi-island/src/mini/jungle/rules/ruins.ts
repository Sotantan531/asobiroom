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
    history: [] as Move[],
    cleared: 0,
    room: 0,
    undo: 0,
  };
}
export class Stones extends Jungle {
  readonly duration = 32;
  readonly rooms: Room[] = [];
  readonly people = seats.map(keystone);
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    for (let j = 0; j < 6; j++) {
      const par = [3, 5, 7, 9, 11, 13][j];
      let candidate: Room | undefined;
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
          candidate = { walls, goal, rock, start, par: dist, costs, route };
        }
        if (candidate?.par === par) break;
      }
      if (!candidate) {
        const walls = slots(16, () => false);
        const { costs, route } = plan(walls, 0);
        candidate = { walls, goal: 0, rock: 5, start: 10, par: costs[code(10, 5)], costs, route };
      }
      this.rooms.push(candidate);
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
  }
  cost(i: number) {
    const p = this.people[i];
    return this.rooms[p.room].costs[code(p.at, p.stone)];
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i],
      r = this.rooms[p.room];
    if (p.cleared || p.step || p.bump || !this.onBeat(i, [45, 29, 17, 12][l])) return idle;
    const d = r.route[code(p.at, p.stone)];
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
      p.history.push({ at: p.at, stone: p.stone });
      p.last = p.at;
      p.previous = p.stone;
      p.at = next.at;
      p.stone = next.stone;
      p.moves++;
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
        const gain = 64 + perfect + Math.floor((this.duration * 60 - this.frame) / 57);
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

// Light footprints fade before the marching party sets off. Every player
// chooses a column on the same beat, then hops to it before the next beat.
const walker = () => ({
  lane: 1,
  last: 1,
  combo: 0,
  correct: 0,
  miss: 0,
  memory: [] as number[],
  decision: 1,
  ready: 0,
  lastWin: 0,
});
export class Trail extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(walker);
  readonly routes = slots(3, (n) => {
    const path = [integer(this.scenes, 3)];
    for (let j = 1; j < 6 + n; j++) {
      let slot = integer(this.scenes, 3);
      if (j >= 2 && path[j - 1] === slot && path[j - 2] === slot) slot = (slot + 1) % 3;
      path.push(slot);
    }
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
  get display() {
    return 30 - this.turn * 3;
  }
  get preview() {
    return Math.min(this.route.length - 1, Math.floor((this.beat - 15) / this.display));
  }
  get start() {
    return 229;
  }
  get period() {
    return [54, 47, 42][this.turn];
  }
  get step() {
    return Math.floor((this.beat - this.start) / this.period);
  }
  get count() {
    return (this.beat - this.start) % this.period;
  }
  get playing() {
    return this.step >= 0 && this.step < this.route.length;
  }
  get signaling() {
    return this.beat < 212;
  }
  get resolved() {
    return Math.max(0, Math.min(this.route.length, this.step + (this.count >= this.period - 12 ? 1 : 0)));
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.beat === 0) p.memory = [];
    if (this.signaling && this.preview >= 0 && (this.beat - 15) % this.display === 7) {
      const d = this.route[this.preview];
      const miss = this.random(i) < [0.28, 0.19, 0.1, 0.028][l] + 0.025 * this.turn;
      p.memory[this.preview] = (d + (miss ? (this.random(i) < 0.5 ? 1 : 2) : 0)) % 3;
    }
    if (!this.playing) return idle;
    if (this.count === 0) {
      p.ready = Math.round(15 - 3 * l + this.random(i) * 8);
      p.decision = p.memory[this.step] ?? 1;
    }
    return key(this.count < p.ready ? 0 : p.decision - 1);
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i];
        p.last = p.lane = 1;
        p.combo = 0;
        p.miss = p.lastWin = 0;
      }
    }
    if (this.signaling && this.preview >= 0 && (this.beat - 15) % this.display === 0) this.cue('step');
    if (!this.playing) return;
    if (!this.count) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i];
      if (!this.count) p.last = p.lane;
      if (this.count <= this.period - 12) p.lane = c[i].x < -0.42 ? 0 : c[i].x > 0.42 ? 2 : 1;
      if (this.count !== this.period - 12) continue;
      if (p.lane === this.route[this.step]) {
        const gain = 10 + Math.min(6, p.combo * 2);
        this.scores[i] += gain;
        p.correct++;
        p.combo++;
        p.lastWin = this.frame;
        this.cue('land', i, gain);
      } else {
        p.miss = this.frame;
        p.combo = 0;
        this.cue('miss', i);
      }
      this.tie[i] = p.correct;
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
const tracker = () => ({ slot: 2, lock: 0, remember: 2, correct: 0, reward: 0, delay: 0 });
export class Pursuit extends Jungle {
  readonly duration = 32;
  readonly people = seats.map(tracker);
  readonly chases = slots(4, (n) => {
    const target = integer(this.scenes, 5);
    let current = target;
    const swaps = slots(4 + n, (k) => {
      const a = k % 3 === 1 ? integer(this.scenes, 5) : current;
      const b = (a + 1 + integer(this.scenes, 4)) % 5;
      current = exchange(current, { a, b });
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
    return [41, 35, 30, 26][this.turn];
  }
  get start() {
    return 91;
  }
  get step() {
    return Math.floor((this.beat - this.start) / this.period);
  }
  get motion() {
    return this.step >= 0 && this.step < this.chase.swaps.length;
  }
  get progress() {
    return this.motion ? ((this.beat - this.start) % this.period) / this.period : 0;
  }
  get ask() {
    return this.start + this.period * this.chase.swaps.length + 6;
  }
  get reveal() {
    return 416;
  }
  get answered() {
    return this.beat >= this.reveal;
  }
  get choosing() {
    return this.beat >= this.ask && !this.answered;
  }
  get position() {
    let current = this.chase.target;
    for (let j = 0; j < Math.min(this.step, this.chase.swaps.length); j++)
      current = exchange(current, this.chase.swaps[j]);
    return current;
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.beat === 0) p.remember = this.chase.target;
    if (this.motion && this.progress === 0) {
      const q = this.chase.swaps[this.step];
      const error = [0.29, 0.169, 0.078, 0.024][l] + this.turn * 0.017;
      if (this.random(i) > error) p.remember = exchange(p.remember, q);
    }
    if (this.beat === this.ask) p.delay = Math.round(11 + this.random(i) * 14 + (3 - l) * 8);
    if (!this.choosing || p.lock) return idle;
    if (p.delay > 0) {
      p.delay--;
      return idle;
    }
    p.delay = Math.round(8 + this.random(i) * 4 + (3 - l) * 2);
    if (p.slot === p.remember) return tap();
    return key(Math.sign(p.remember - p.slot));
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      this.cue('glint');
      for (const i of this.active) {
        const p = this.people[i];
        p.slot = 2;
        p.lock = p.reward = 0;
      }
    }
    if (this.motion && this.progress === 0) this.cue('jump');
    if (this.beat === this.ask) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i];
      if (this.choosing && !p.lock) {
        const choice = cap(p.slot + c[i].repeat, 0, 4);
        if (choice !== p.slot) this.cue('select', i);
        p.slot = choice;
        if (c[i].pressA) {
          p.lock = this.frame;
          this.cue('grab', i);
        }
      }
      if (this.beat === this.reveal) {
        if (p.slot === this.position && p.lock) {
          p.reward = 40 + Math.floor((this.frame - p.lock) / 13);
          p.correct++;
          this.scores[i] += p.reward;
          this.tie[i] += this.frame - p.lock;
          this.cue('win', i, p.reward);
        } else this.cue('miss', i);
      }
    }
  }
  hud(i: number) {
    return { label: this.turn + 1 + ' 問目　' + this.scores[i] + '点' };
  }
}
export function exchange(i: number, p: Swap) {
  return i === p.a ? p.b : i === p.b ? p.a : i;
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
    award: 0,
    number: 0,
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
    p.x = next.dx > 0 ? -1.76 : 1.76;
    p.y = 2.813;
    p.vx = next.dx;
    p.vy = 9.95 + next.dy;
    p.launch = this.frame + 35;
    p.combo = 0;
    p.lives++;
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.launch > this.frame || p.vy > 0 || p.y > 2.65) return idle;
    if (p.smart > this.frame) return idle;
    p.smart = this.frame + Math.round(11 - 3 * l + this.random(i) * 5);
    const line = p.y + p.vy * (0.044 + 0.012 * l);
    if (line > 1.6 + this.wobble(i, 0.585 - 0.155 * l)) return idle;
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
        if ((k === 0 ? c[i].pressB : c[i].pressA) && !p.cool[k]) {
          p.grip[k] = 11;
          p.cool[k] = 15;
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
          p.last[k] = this.frame;
          p.hits++;
          p.flash = this.frame;
          const points = (this.gold === k ? 12 : 5) + Math.min(4, p.combo);
          p.award = points;
          p.number = k;
          this.scores[i] += points;
          p.combo++;
          this.tie[i] = p.hits - 0.041 * p.lives;
          this.cue(k === this.gold ? 'bull' : 'coin', i, points);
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
        if (p.y < 0.28) {
          p.miss = this.frame;
          this.cue('drop', i);
          this.restart(i);
          break;
        }
      }
    }
  }
  hud(i: number) {
    return { label: '連続 ' + this.people[i].combo + '　' + this.scores[i] + '点' };
  }
}
