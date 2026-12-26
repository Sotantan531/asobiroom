import type { Input } from '../../../contracts';
import {
  type Control,
  Jungle,
  aim,
  cap,
  cardinal,
  delta,
  dt,
  dx,
  dz,
  gap,
  idle,
  integer,
  maxStep,
  raceScore,
  sample,
  seats,
  slots,
  spread,
  tap,
} from './base';

type XY = { x: number; z: number };
export type Walker = XY & { vx: number; vz: number; face: number; stun: number };
const walker = (): Walker => ({ x: 0, z: 0, vx: 0, vz: 0, face: 0, stun: 0 });
function locomotion(p: Walker, c: Input, sp: number, limitX: number, limitZ: number) {
  const hold = p.stun > 0;
  if (hold) p.stun--;
  p.vx = maxStep(p.vx, hold ? 0 : c.x * sp, dt * (hold ? 14 : 33));
  p.vz = maxStep(p.vz, hold ? 0 : c.y * sp, dt * (hold ? 14 : 33));
  p.x = cap(p.x + dt * p.vx, -limitX, limitX);
  p.z = cap(p.z + dt * p.vz, -limitZ, limitZ);
  if (!hold && gap(p.vx, p.vz) > 0.08) p.face = Math.atan2(p.vx, p.vz);
}

export function monkey(k: number, t: number) {
  const a = t * (0.67 + 0.031 * k) + k * 2.095;
  return { x: Math.sin(a) * 5.45, z: Math.cos(a * 2 + k) * 2.65 };
}
type Banana = XY & { ready: number; loft: number; index: number; gold: boolean };
const thief = () => ({ ...walker(), dash: 0, cool: 0, reload: 0, guard: 0, total: 0, taken: 0, sting: 0 });
export class Bananas extends Jungle {
  readonly duration = 25;
  readonly people = seats.map(thief);
  readonly fruit: Banana[] = slots(13, (k) => ({
    x: (sample(this.scenes) - 0.5) * 11.9,
    z: (sample(this.scenes) - 0.5) * 6.4,
    ready: 0,
    loft: 0,
    index: k % 3,
    gold: k % 5 === 0,
  }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) =>
      Object.assign(this.people[i], { x: [-5.8, 5.8, -5.8, 5.8][k], z: [-3.4, 3.4, 3.4, -3.4][k] }),
    );
  }
  private lineUp(p: Walker, q: Walker) {
    const vx = q.x - p.x,
      vz = q.z - p.z,
      d = gap(vx, vz);
    return (
      vx * Math.sin(q.face) + vz * Math.cos(q.face) > 0.38 * d &&
      vx * Math.sin(p.face) + vz * Math.cos(p.face) > 0.02 * d
    );
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.stun) return idle;
    return this.steer(i, 17 - 4 * l, () => {
      let score = -Infinity,
        x = 0,
        z = 0,
        swipe = false;
      for (const f of this.fruit) {
        if (f.ready || f.loft > 13) continue;
        const s = -delta(p, f) + (f.gold ? 0.58 * l : 0) + this.wobble(i, 1.56 - 0.4 * l);
        if (s > score) {
          score = s;
          x = f.x;
          z = f.z;
        }
      }
      for (const j of this.active) {
        if (i === j || !this.scores[j]) continue;
        const q = this.people[j];
        if (q.guard) continue;
        const d = delta(p, q),
          valid = this.lineUp(p, q);
        const s = -d + (valid && !p.reload ? 0.63 * l : -3.2) + 0.035 * Math.min(40, this.scores[j]);
        if (d < 1.87 && valid && this.random(i) < 0.45 + 0.15 * l) swipe = true;
        if (s > score) {
          score = s;
          x = q.x - 0.6 * Math.sin(q.face) + q.vx * 0.18;
          z = q.z - 0.6 * Math.cos(q.face) + q.vz * 0.18;
        }
      }
      const dash = gap(p.x - x, p.z - z) > 2 && !p.cool && this.random(i) < 0.24 + 0.18 * l;
      return aim(x - p.x, z - p.z, swipe || this.random(i) < 0.17 - 0.044 * l, dash);
    });
  }
  protected update(c: Control[]) {
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.cool) p.cool--;
      if (p.reload) p.reload--;
      if (p.guard) p.guard--;
      if (p.dash) p.dash--;
      if (k.pressB && !p.cool && !p.stun) {
        p.dash = 13;
        p.cool = 87;
        this.cue('spin', i);
      }
      locomotion(p, k, p.dash ? 9 : 4.25, 6.65, 3.77);
    }
    spread(this.active, this.people, 6.65, 3.77);
    for (const f of this.fruit) {
      if (f.ready) {
        if (!--f.ready) {
          Object.assign(f, monkey(f.index, this.time));
          f.loft = 32;
        }
        continue;
      }
      if (f.loft) {
        f.loft--;
        continue;
      }
      let dBest = 0.74,
        id = -1;
      for (const i of this.active) {
        const p = this.people[i],
          d = delta(p, f);
        if (p.stun || d >= dBest) continue;
        dBest = d;
        id = i;
      }
      if (id < 0) continue;
      const value = f.gold ? 3 : 1;
      this.scores[id] += value;
      this.people[id].total += value;
      f.ready = 68 + integer(this.scenes, 92);
      this.cue('coin', id, value);
    }
    // Resolve competing swipes by distance, reserving a target just once.
    const swipes: { i: number; j: number; d: number }[] = [];
    for (const i of this.active) {
      const p = this.people[i];
      if (!c[i].pressA || p.stun || p.reload) continue;
      p.reload = 34;
      this.cue('swing', i);
      for (const j of this.active) {
        const q = this.people[j];
        if (i === j || q.guard || !this.scores[j]) continue;
        const d = delta(p, q);
        if (d > 1.85 || !this.lineUp(p, q)) continue;
        swipes.push({ i, j, d });
      }
    }
    const used = new Set<number>();
    for (const { i, j } of swipes.sort((a, b) => a.d - b.d)) {
      if (used.has(i) || this.people[j].guard) continue;
      const p = this.people[i],
        q = this.people[j];
      const amount = Math.min(4, this.scores[j]);
      this.scores[j] -= amount;
      this.scores[i] += amount;
      p.taken += amount;
      q.stun = 24;
      q.dash = 0;
      q.guard = 78;
      p.sting = this.frame;
      used.add(i);
      this.cue('smash', j, -amount);
      this.cue('grab', i, amount);
    }
    for (const i of this.active) this.tie[i] = this.people[i].taken + 0.001 * this.people[i].total;
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: 'バナナ ' + this.scores[i] + ' 本',
      hint: p.stun ? '盗まれた！' : p.sting && this.frame - p.sting < 44 ? '奪った！' : '',
    };
  }
}

const beekeeper = () => ({ bag: 0, cool: 0, flight: 0, home: 0, stung: 0, luck: 0, attempt: 0, reaction: 0 });
export class Honey extends Jungle {
  readonly duration = 28;
  readonly people = seats.map(beekeeper);
  readonly alarms = slots(4, () => 218 + integer(this.scenes, 142));
  get turn() {
    return Math.floor(this.stamp / 420);
  }
  get beat() {
    return this.stamp % 420;
  }
  get attack() {
    return this.alarms[this.turn];
  }
  get rattle() {
    return this.beat >= this.attack - 57;
  }
  get danger() {
    return this.beat >= this.attack;
  }
  get mood() {
    return cap((this.beat - this.attack + 184) / 140, 0, 1);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.beat === 0) {
      p.luck = this.random(i);
      p.attempt = Math.round(20 + this.random(i) * 11);
      p.reaction = Math.round([31, 23, 15, 9][l] + this.wobble(i, [14, 12, 9, 5][l]));
    }
    if (p.stung || p.flight) return idle;
    const concern = this.rattle ? 1 : this.mood;
    const caution = 0.485 + p.luck * 0.68 + 0.065 * l;
    if (this.rattle) {
      const warning = this.beat - this.attack + 57;
      if (warning >= p.reaction) return tap(false, true);
    } else if (concern > caution) return tap(false, true);
    if (p.cool || this.beat < p.attempt) return idle;
    p.attempt = this.beat + Math.round(25 + this.random(i) * (18 - 5 * l));
    return tap();
  }
  protected update(c: Control[]) {
    if (this.beat === 0) {
      for (const i of this.active) {
        const p = this.people[i],
          { luck, attempt, reaction } = p;
        Object.assign(p, beekeeper(), { luck, attempt, reaction });
      }
    }
    if (this.beat === this.attack - 57) this.cue('warn');
    if (this.beat === this.attack) this.cue('bee');
    for (const i of this.active) {
      const p = this.people[i];
      if (p.home || p.stung) continue;
      if (p.cool) p.cool--;
      if (p.flight && this.frame - p.flight >= 32) {
        p.home = this.frame;
        this.scores[i] += p.bag;
        this.tie[i] += this.attack - this.beat;
        this.cue('win', i, p.bag);
        continue;
      }
      if (this.danger) {
        p.stung = this.frame;
        this.cue('smash', i, -p.bag);
        p.bag = 0;
        continue;
      }
      if (p.flight) continue;
      if (c[i].pressB) {
        p.flight = this.frame;
        this.cue('go', i);
        continue;
      }
      if (c[i].pressA && !p.cool) {
        const value = this.rattle ? 9 : this.mood > 0.53 ? 6 : 4;
        p.bag += value;
        p.cool = 24;
        this.cue('grab', i, value);
      }
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.turn + 1 + '回目　' + this.scores[i] + '点',
      hint: p.stung
        ? 'ハチに追われた！'
        : p.home
          ? '持ち帰った！ ＋' + p.bag + '点'
          : p.flight
            ? '走れ！'
            : this.rattle
              ? '逃げろ！'
              : 'ハチミツ ' + p.bag + ' 点',
    };
  }
}

export const mazeCols = 9,
  mazeRows = 7,
  mazeCell = 1.56;
export const chamber = (cell: number) => ({
  x: ((cell % mazeCols) - 4) * mazeCell,
  z: (Math.floor(cell / mazeCols) - 3) * mazeCell,
});
export const floorY = (cell: number) =>
  0.21 * Math.max(0, 6 - Math.floor(cell / mazeCols)) + 0.14 * Math.max(0, 3 - Math.abs((cell % mazeCols) - 4));
const wanderer = (start: number) => ({
  ...chamber(start),
  y: floorY(start),
  at: start,
  to: start,
  step: 0,
  face: Math.PI,
  bump: 0,
  steps: 0,
  finished: 0,
  best: 0,
  wait: 0,
  blind: 0,
  route: [] as number[],
  seen: [] as number[],
});
export class Maze extends Jungle {
  readonly duration = 32;
  readonly preview = 240;
  readonly start = (mazeRows - 1) * mazeCols + 4;
  readonly passages = slots(mazeCols * mazeRows, () => [-1, -1, -1, -1]);
  readonly people = seats.map(() => wanderer(this.start));
  readonly exit: number;
  readonly lengths: number[];
  readonly par: number;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    const stack = [this.start];
    const visited = new Set(stack);
    while (stack.length) {
      const current = stack[stack.length - 1];
      const r = Math.floor(current / mazeCols),
        c = current % mazeCols;
      const options = [0, 1, 2, 3].filter((d) => {
        const x = c + dx[d],
          y = r + dz[d];
        return x >= 0 && x < mazeCols && y >= 0 && y < mazeRows && !visited.has(y * mazeCols + x);
      });
      if (!options.length) {
        stack.pop();
        continue;
      }
      const d = options[integer(this.scenes, options.length)];
      const target = current + dz[d] * mazeCols + dx[d];
      this.passages[current][d] = target;
      this.passages[target][(d + 2) % 4] = current;
      visited.add(target);
      stack.push(target);
    }
    // Pick a distant upper terrace after carving. Every doorway is reversible.
    const steps = this.costs(this.start);
    this.exit = steps.slice(0, mazeCols).reduce((a, n, k) => (n > steps[a] ? k : a), 0);
    this.lengths = this.costs(this.exit);
    this.par = this.lengths[this.start];
    for (const p of this.people) p.best = this.par;
  }
  private costs(goal: number) {
    const dist = this.passages.map(() => Infinity);
    dist[goal] = 0;
    const frontier = [goal];
    for (const node of frontier)
      for (const n of this.passages[node]) {
        if (n >= 0 && dist[n] === Infinity) {
          dist[n] = dist[node] + 1;
          frontier.push(n);
        }
      }
    return dist;
  }
  private choose(i: number, l: number) {
    const p = this.people[i],
      paths = this.passages[p.at],
      dirs = [0, 1, 2, 3].filter((d) => paths[d] >= 0);
    if (dirs.length === 1) return dirs[0];
    const fresh = dirs.filter((d) => !p.seen.includes(paths[d]));
    const candidates = fresh.length ? fresh : dirs;
    const memory = p.route[p.at];
    const recall = [0.58, 0.75, 0.88, 0.962][l];
    if (memory !== undefined && this.random(i) < recall) return memory;
    return candidates[Math.floor(this.random(i) * candidates.length)];
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (this.frame <= this.preview) {
      // During the overview only, remember a route. Once the mist rolls in,
      // mistakes lead to ordinary dead ends and must be walked back.
      if (this.frame === this.preview) {
        for (let n = this.start; n !== this.exit;) {
          const d = this.passages[n].findIndex((m) => m >= 0 && this.lengths[m] < this.lengths[n]);
          p.route[n] = d;
          n = this.passages[n][d];
        }
      }
      return idle;
    }
    if (p.step || p.bump || p.finished || !this.onBeat(i, 16 - 3 * l)) return idle;
    return cardinal(this.choose(i, l));
  }
  protected update(c: Control[]) {
    if (this.frame <= this.preview) return;
    if (this.frame === this.preview + 1) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.finished) continue;
      if (p.bump) p.bump--;
      if (!p.step && !p.bump) {
        const d = k.card;
        if (d < 0) continue;
        const to = this.passages[p.at][d];
        p.face = Math.atan2(dx[d], dz[d]);
        if (to < 0) {
          p.bump = 10;
          this.cue('miss', i);
          continue;
        }
        p.to = to;
        p.step = this.frame;
        p.steps++;
        this.cue('step', i);
      }
      if (p.step) {
        const a = chamber(p.at),
          b = chamber(p.to);
        const t = (this.frame - p.step) / 16;
        p.x = a.x + (b.x - a.x) * t;
        p.z = a.z + (b.z - a.z) * t;
        p.y = floorY(p.at) + (floorY(p.to) - floorY(p.at)) * t + 0.084 * Math.sin(Math.PI * t);
        if (t >= 1) {
          p.seen.push(p.at);
          p.at = p.to;
          p.step = 0;
          p.best = Math.min(p.best, this.lengths[p.at]);
          if (p.at === this.exit) {
            p.finished = this.frame;
            this.cue('finish', i);
          }
          this.scores[i] = raceScore(this.par - p.best, this.par, p.finished, this.duration);
          this.tie[i] = p.finished ? -p.finished : -this.lengths[p.at] - 0.001 * p.steps;
        }
      }
    }
    if (this.active.every((i) => this.people[i].finished)) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.order.indexOf(i) + 1 + '位　' + p.steps + ' 歩',
      hint: p.finished ? '脱出！' : p.bump ? '壁だ！' : '',
    };
  }
}

export const types = [
  { name: '銀の杯', weight: 1, value: 6, color: 0xeafcff },
  { name: '金塊', weight: 2, value: 15, color: 0xffb22b },
  { name: '赤い宝石', weight: 4, value: 36, color: 0xff2348 },
];
export const capacity = 5,
  bankLine = 3.15;
type Treasure = XY & {
  type: number;
  owner: number;
  index: number;
  banked: boolean;
  destroyed: boolean;
  lock: number;
};
const carrier = () => ({
  ...walker(),
  bag: [] as number[],
  weight: 0,
  worth: 0,
  delivered: 0,
  flash: 0,
  held: 0,
  untouched: 0,
});
export class Vault extends Jungle {
  readonly duration = 29;
  readonly people = seats.map(carrier);
  readonly treasure: Treasure[] = slots(21, (k) => {
    const band = Math.floor(k / 7);
    const type = band === 2 ? (k % 2 ? 1 : 2) : band === 1 ? (k % 2 ? 1 : 0) : k % 3 ? 0 : 1;
    return {
      x: ((k % 7) - 3) * 1.87 + sample(this.scenes) * 0.41 - 0.2,
      z: 0.91 - 2.41 * band + sample(this.scenes) * 0.63 - 0.3,
      type,
      owner: -1,
      index: k,
      banked: false,
      destroyed: false,
      lock: 0,
    };
  });
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) => {
      this.people[i].x = (k - (this.active.length - 1) / 2) * 2.75;
      this.people[i].z = 3.84;
      this.people[i].face = Math.PI;
    });
  }
  get breach() {
    return -6.5 + Math.max(0, this.time - 5.5) * 0.421;
  }
  get safe() {
    return this.breach + 0.83;
  }
  get available() {
    return this.treasure.filter((t) => t.owner < 0 && !t.banked && !t.destroyed);
  }
  closest(i: number) {
    const p = this.people[i];
    let distance = 1.04,
      goal = -1;
    for (const t of this.treasure) {
      if (t.banked || t.destroyed || t.owner >= 0 || t.lock > 0 || p.weight + types[t.type].weight > capacity)
        continue;
      const d = delta(t, p);
      if (d < distance) {
        goal = t.index;
        distance = d;
      }
    }
    return goal;
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.stun) return idle;
    return this.steer(i, 14 - 3 * l, () => {
      let goal: XY = { x: p.x, z: 4 },
        score = -Infinity;
      const pick = this.closest(i);
      let reach = false;
      const limit = [2, 3, 4, 5][l];
      if (p.weight < limit && p.z >= this.breach + 0.49) {
        for (const t of this.available) {
          const type = types[t.type],
            d = delta(p, t);
          if (type.weight + p.weight > capacity || t.z < this.breach + 0.24 + 0.12 * d) continue;
          const value = type.value * 0.11 * l - d + this.wobble(i, 1.85 - 0.51 * l);
          if (p.weight && d > 2.65) continue;
          if (value > score) {
            goal = t;
            score = value;
            reach = pick >= 0 && d < 0.97;
          }
        }
      }
      if (score === -Infinity && p.z >= 3.5 && !p.weight) return idle;
      return aim(goal.x - p.x, goal.z - p.z, reach);
    });
  }
  protected update(c: Control[]) {
    if (this.frame === 720 || this.frame === 1080) {
      const z = this.frame === 720 ? -2.45 : 0.08;
      for (let k = 0; k < 6; k++) {
        this.treasure.push({
          type: integer(this.scenes, 3),
          x: (k - 2.5) * 2.25,
          z,
          index: this.treasure.length,
          owner: -1,
          banked: false,
          destroyed: false,
          lock: 51,
        });
      }
      this.cue('glint');
    }
    if (this.frame > 1150 && this.treasure.every((t) => t.banked || t.destroyed)) {
      this.done = true;
      return;
    }
    for (const t of this.treasure) {
      if (t.lock) t.lock--;
      if (t.owner < 0 && !t.banked && !t.destroyed && t.z < this.breach) {
        t.destroyed = true;
        this.cue('crack', -1, t.index);
      }
    }
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      locomotion(p, k, 4.52 / (1 + 0.31 * p.weight), 6.61, 4.38);
      if (!p.stun && k.pressB && p.bag.length) {
        const t = this.treasure[p.bag.pop()!];
        t.owner = -1;
        t.x = p.x;
        t.z = p.z;
        t.lock = 20;
        p.weight -= types[t.type].weight;
        p.worth -= types[t.type].value;
        this.cue('drop', i);
      }
    }
    spread(this.active, this.people, 6.61, 4.38);
    const grabs = this.active
      .filter((i) => !this.people[i].stun && c[i].pressA)
      .map((i) => ({ i, t: this.treasure[this.closest(i)] }))
      .filter((q) => q.t);
    grabs.sort((a, b) => delta(this.people[a.i], a.t) - delta(this.people[b.i], b.t));
    for (const { i, t } of grabs) {
      if (t.owner >= 0) continue;
      const p = this.people[i];
      t.owner = i;
      p.bag.push(t.index);
      p.weight += types[t.type].weight;
      p.worth += types[t.type].value;
      p.held = this.frame;
      this.cue('lift', i, types[t.type].weight);
    }
    for (const i of this.active) {
      const p = this.people[i];
      if (p.stun) continue;
      if (p.z < this.breach) {
        for (const id of p.bag) this.treasure[id].destroyed = true;
        p.stun = 56;
        p.vx = p.vz = 0;
        p.z = 3.85;
        p.bag.length = 0;
        p.weight = p.worth = 0;
        this.cue('smash', i);
      } else if (p.z >= bankLine && p.bag.length) {
        this.scores[i] += p.worth;
        p.delivered += p.bag.length;
        for (const id of p.bag) this.treasure[id].banked = true;
        this.tie[i] = p.delivered - 0.0001 * this.frame;
        this.cue('coin', i, p.worth);
        p.bag.length = 0;
        p.weight = p.worth = 0;
        p.flash = this.frame;
      }
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return { label: '重さ ' + p.weight + ' / ' + capacity + '　' + this.scores[i] + '点' };
  }
  prompt(i: number) {
    const p = this.people[i],
      t = this.treasure[this.closest(i)];
    return p.stun
      ? '崩落！'
      : p.z < this.safe
        ? '逃げろ！'
        : t
          ? types[t.type].name + '　重さ ' + types[t.type].weight + '・' + types[t.type].value + ' 点'
          : p.worth
            ? '入口へ！　＋' + p.worth + '点'
            : 'お宝を拾おう';
  }
}
