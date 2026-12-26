import type { Input, MiniHUD } from '../../../contracts';
import { DT, Race, clamp, controls, lanes, idle, racer, rng, seats, type Racer } from './base';

export const RUN_LANE = 1.88;
export const RUN_JUMP = 0.82;
export const SLIDE = 0.74;
export const BOULDER_RADIUS = 4.6;
export const RUN_LENGTH = 300;
export type Danger = 'log' | 'gate' | 'rock' | '';
export interface Row {
  d: number;
  cells: Danger[];
  medals: number[];
}
export interface Runner extends Racer {
  slide: number;
  boost: number;
  row: number;
  bonusRow: number;
  hits: number;
  chain: number;
  eliminated: number;
}
export const runTarget = (x: number) => clamp(Math.round(x / RUN_LANE) + 2, 0, 4);
const full = (type: Danger): Danger[] => Array(5).fill(type);
function course(seed: number): Row[] {
  const random = rng(seed);
  const hazards: Danger[][] = [
    full('log'),
    full('gate'),
    ['', 'rock', 'rock', 'rock', ''],
    ['gate', 'gate', '', 'log', 'log'],
    ['rock', '', 'log', 'log', 'rock'],
    full('log'),
    ['', 'gate', 'rock', 'gate', ''],
    ['log', 'log', 'log', 'rock', ''],
    ['gate', 'gate', 'gate', 'gate', 'gate'],
    ['rock', 'log', '', 'gate', 'rock'],
    ['log', 'rock', 'log', 'rock', 'log'],
    ['', 'rock', 'gate', 'rock', ''],
    full('gate'),
    ['log', 'log', '', 'gate', 'gate'],
    full('log'),
  ];
  // First two rows teach jump, then slide. Keep a readable window for
  // signposting and reaction even if the runner picks up every gold sun.
  const offsets = [30, 54, 74, 94, 114, 133, 151, 170, 187, 203, 220, 237, 254, 270, 287];
  return offsets.map((d, k) => {
    const pattern = hazards[k].slice();
    if (random() < 0.5) pattern.reverse();
    const choices = pattern.flatMap((x, i) => (x === 'rock' ? [] : [i]));
    const a = Math.floor(random() * choices.length);
    const b = (a + Math.floor(choices.length / 2)) % choices.length;
    return { d, cells: pattern, medals: [choices[a], choices[b]] };
  });
}

export class Boulder extends Race<Runner> {
  readonly duration = 38;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.bench();
  }
  readonly length = RUN_LENGTH;
  readonly people: Runner[] = lanes(this.seed, [-1, 1, -2, 2]).map((n) => ({
    ...racer(n, RUN_LANE),
    slide: 0,
    boost: 0,
    row: 0,
    bonusRow: 0,
    hits: 0,
    chain: 0,
    eliminated: 0,
  }));
  // Leading contact of the stone, not the center of its mesh.
  rock = -9;
  readonly rows = course(this.seed);
  readonly cpu = seats.map(() => ({ seen: -1, target: 0, lead: 0, action: 0, acted: false, react: 0 }));
  private think(i: number, level: number): Input {
    const p = this.people[i],
      brain = this.cpu[i],
      row = this.rows[p.row];
    if (!row || p.out || p.finished) return idle;
    const random = this.decision[i];
    if (brain.seen !== p.row) {
      brain.seen = p.row;
      brain.acted = false;
      const lane = p.lane + 2;
      // Favor an adjacent free opening before risking a jump, or collect
      // medals when they are within reach. Path and actions are independent.
      const options = row.cells.map((kind, j) => ({
        j,
        cost:
          (kind === 'rock' ? 20 : !kind ? 0 : 1.0) +
          Math.abs(lane - j) * 0.7 -
          (row.medals.includes(j) ? 0.84 : 0) +
          random() * (1.9 - 0.45 * level),
      }));
      options.sort((a, b) => a.cost - b.cost);
      const aim = options[0].j;
      brain.target = aim - 2;
      const kind = row.cells[aim];
      brain.action = kind === 'log' ? 1 : kind === 'gate' ? 2 : 0;
      brain.lead = 0.35 + (random() - 0.5) * (0.66 - level * 0.15);
      brain.react = 1.03 + level * 0.11 + 0.22 * random();
      if (random() < [0.18, 0.11, 0.055, 0.016][level]) {
        if (brain.action) brain.action = 3 - brain.action;
        else {
          brain.target = p.lane;
          brain.action = 0;
        }
      }
    }
    const seconds = (row.d - p.distance) / Math.max(p.speed, 7);
    const x =
      seconds < brain.react && p.lane !== brain.target && this.frame - p.lastTurn >= 13 && this.last[i].x === 0
        ? Math.sign(brain.target - p.lane)
        : 0;
    if (seconds < brain.lead && !brain.acted) {
      brain.acted = true;
      return { x, y: 0, a: brain.action === 1, b: brain.action === 2 };
    }
    return { x, y: 0, a: false, b: false };
  }
  private run(i: number, u: Input) {
    const p = this.people[i];
    if (p.finished || p.out) return;
    const { direction, jump, slide } = controls(u, this.last[i]);
    p.stun = Math.max(0, p.stun - DT);
    p.land = Math.max(0, p.land - DT);
    p.boost = Math.max(0, p.boost - DT);
    if (!p.stun) {
      const turn = direction || (Math.abs(u.x) > 0.4 && this.frame - p.lastTurn >= 18 ? Math.sign(u.x) : 0);
      if (turn) {
        const lane = clamp(p.lane + turn, -2, 2);
        if (lane !== p.lane) {
          p.lane = lane;
          p.lastTurn = this.frame;
        }
      }
      if (!p.air && !p.slide) {
        if (jump) {
          p.air = RUN_JUMP;
          this.fx('jump', i, p.x, p.distance);
        } else if (slide) {
          p.slide = SLIDE;
          this.fx('slide', i, p.x, p.distance);
        }
      }
    }
    const dx = clamp(p.lane * RUN_LANE - p.x, -8.6 * DT, 8.6 * DT);
    p.x += dx;
    p.slide = Math.max(0, p.slide - DT);
    if (p.air) {
      p.air = Math.max(0, p.air - DT);
      const u = p.air / RUN_JUMP;
      p.height = 4 * 1.23 * u * (1 - u);
      if (!p.air) {
        p.land = 0.13;
        this.fx('land', i, p.x, p.distance);
      }
    }
    const target = p.stun
      ? 4.3
      : 10.48 +
        (p.boost ? 2.24 : 0) -
        Math.max(0, Math.abs(p.lane * RUN_LANE - p.x) - 0.52) * 0.17 -
        (p.slide ? 0.42 : 0);
    p.speed += clamp(target - p.speed, -19 * DT, 14.5 * DT);
    this.advance(p, i);
    const row = this.rows[p.row];
    if (row && p.distance >= row.d) {
      const kind = row.cells[runTarget(p.x)];
      const failed =
        kind === 'rock' || (kind === 'log' && p.height < 0.55) || (kind === 'gate' && p.slide < 0.045);
      if (failed) {
        p.faults++;
        p.chain = 0;
        p.stun = 0.51;
        p.speed = 2.9;
        p.boost = 0;
        p.air = p.slide = p.height = 0;
        this.fx('trip', i, p.x, row.d, 0.58);
      } else if (kind) p.hits++;
      p.row++;
    }
    // The golden suns lie just past the obstacle, so their benefit can
    // never rescue someone who has already been caught at that obstacle.
    const medal = this.rows[p.bonusRow];
    if (medal && p.distance >= medal.d + 3.8) {
      if (!p.stun && medal.medals.some((j) => Math.abs(p.x - (j - 2) * RUN_LANE) < 0.68)) {
        p.tokens++;
        p.chain++;
        p.boost = 0.65 + Math.min(p.chain - 1, 3) * 0.19;
        this.fx('coin', i, p.x, p.distance, 1.2 + p.height);
      } else p.chain = 0;
      p.bonusRow++;
    }
    if (!p.finished && p.distance <= this.rock) {
      p.out = true;
      p.eliminated = this.time;
      this.fx('caught', i, p.x, p.distance, 0.54);
    }
  }
  private shoulders() {
    // Two runners can share a 1.88 m lane. Let them go shoulder to shoulder
    // instead of z-fighting or arbitrarily awarding the leading runner a boost.
    const edge = RUN_LANE * 2 + 0.49,
      diameter = 0.94;
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 4; j++) {
          const a = this.people[this.initiative[(i + this.frame) & 3]],
            b = this.people[this.initiative[(j + this.frame) & 3]];
          if (a.out || b.out || a.finished || b.finished) continue;
          const dz = a.distance - b.distance;
          if (Math.abs(dz) >= diameter) continue;
          const desired = Math.sqrt(diameter * diameter - dz * dz);
          const gap = desired - Math.abs(a.x - b.x);
          if (gap <= 0) continue;
          const side = a.x > b.x ? 1 : -1;
          const share = gap * 0.5;
          const da = clamp(a.x + side * share, -edge, edge) - a.x;
          const db = clamp(b.x - side * share, -edge, edge) - b.x;
          a.x = clamp(a.x + side * gap + db, -edge, edge);
          b.x = clamp(b.x - side * gap + da, -edge, edge);
        }
    }
  }
  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.step();
    const closest = Math.max(...this.people.map((p) => p.distance));
    // Gravity accelerates the rolling stone. Its cap keeps it behind
    // a clean run and closes the gap after a stumble.
    this.rock +=
      DT * (10.19 + Math.min(1, this.time / 23) * 0.63 + clamp((closest - this.rock - 12) * 0.58, 0, 3.2));
    for (const i of seats) {
      const u = inputs[i] ?? this.think(i, difficulty);
      this.run(i, u);
      Object.assign(this.last[i], u);
    }
    this.shoulders();
    this.rank();
  }
  override hud(player: number): MiniHUD {
    const p = this.people[player];
    return { ...super.hud(player), hint: p.out ? '追いつかれた！　ほかの冒険者を観戦中' : undefined };
  }
}
