import { Sorting, ORES, type Job } from '../sim/sorting';
import { Volcanic, paint, clamp, type MiniContext } from './base';
import { Batch, Skin, v, brass, copper, iron, Copies, medallion, jewel, type V } from './models';
import { wagon } from './rollingStock';
import { Tags } from './tags';

const X = (j: number) => 1.23 * (j - 1);
const goal = (n: number) => 1.134 * (n - 1.5);
const bed = (j: number) => (j === 1 ? -2.17 : 0.27);
function rails(b: Batch, a: V, c: V) {
  const len = a.distanceTo(c),
    n = Math.ceil(len / 0.47);
  const angle = Math.atan2(c.x - a.x, c.z - a.z);
  for (let k = 0; k < n; k++) {
    const p = a.clone().lerp(c, (k + 0.5) / n);
    b.box(p, 0.874, 0.103, 0.269, 0xb26a37, Skin.Wood, 0.029, angle);
  }
  for (const side of [-1, 1]) {
    const d = v(side * 0.24, 0.107, 0);
    b.beam(a.clone().add(d), c.clone().add(d), 0.076, 0.097, brass, Skin.Steel, 0.009);
  }
}
// Keep the numbers on the four lids readable even without the ore colours.
// A physical inlay lies on the bin itself, apart from the moving cargo labels.
function bin(b: Batch, x: number, k: number) {
  b.box(v(x, 0.274, 2.63), 1.051, 0.551, 1.049, ORES[k], Skin.Grit, 0.064);
  b.box(v(x, 0.581, 2.63), 0.982, 0.121, 0.936, brass, Skin.Steel, 0.04);
  b.box(v(x, 0.653, 2.63), 0.859, 0.062, 0.818, ORES[k], Skin.Grit, 0.035);
  b.box(v(x, 0.704, 2.63), 0.521, 0.059, 0.716, 0x15132c, Skin.Grit, 0.019);
  const strokes = ['bc', 'abged', 'abgcd', 'fgbc'][k];
  for (const name of strokes) {
    const flat = 'adg'.includes(name);
    const shift = k === 0 || flat ? 0 : 'bc'.includes(name) ? 0.155 : -0.155;
    const z =
      name === 'g' ? 0 : name === 'd' ? 0.274 : name === 'a' ? -0.274 : 'bf'.includes(name) ? -0.137 : 0.137;
    b.box(
      v(x + shift, 0.754, 2.63 + z),
      flat ? 0.396 : 0.093,
      0.041,
      flat ? 0.091 : 0.298,
      0xfff7bd,
      Skin.Melt,
    );
  }
}
function yard(i: number) {
  const b = new Batch();
  b.box(v(0, -0.39), 5.02, 0.694, 10.91, iron, Skin.Crags, 0.084);
  for (let k = 0; k < 9; k++)
    b.box(v(0, -0.031, -4.77 + k * 1.19), 4.93, 0.091, 1.17, k % 2 ? 0x704437 : 0x825142, Skin.Deck, 0.031);
  for (const side of [-1, 1]) {
    b.box(v(side * 2.45, 0.131), 0.163, 0.319, 10.88, copper, Skin.Steel, 0.026);
    for (let j = -3; j <= 3; j++)
      b.box(v(side * 2.45, 0.198, j * 1.49), 0.206, 0.338, 0.203, brass, Skin.Steel, 0.027);
  }
  rails(b, v(0, 0.072, -5.44), v(0, 0.072, bed(1)));
  for (const j of [0, 2]) {
    rails(b, v(0, 0.072, bed(1)), v(X(j), 0.072, bed(j)));
    for (const k of [j, j + 1]) {
      const x = goal(k);
      rails(b, v(X(j), 0.072, bed(j)), v(x, 0.072, 2.41));
      bin(b, x, k);
    }
  }
  b.box(v(0, 0.017, 4.26), 4.67, 0.134, 1.92, 0x9b5623, Skin.Wood, 0.069);
  b.box(v(0, 0.056, 5.32), 4.94, 0.244, 0.23, paint[i], Skin.Grit, 0.043);
  medallion(b, v(0, 0.151, 5.54), 0.266, paint[i]);
  return b;
}

function pointer() {
  const b = new Batch();
  b.rod(v(0, 0.231), v(0, 0.34), 0.551, iron, Skin.Steel, 14);
  b.ring(v(0, 0.344), 0.481, 0.039, copper, Skin.Steel, 15);
  b.box(v(-0.144, 0.407), 0.445, 0.034, 0.162, 0xffef91, Skin.Melt);
  b.tri(v(0.387, 0.431), v(0.001, 0.431, 0.291), v(0.001, 0.431, -0.291), 0xffee8a, Skin.Melt);
  return b;
}

export class SortingView extends Volcanic<Sorting> {
  private lanes;
  private tracks;
  private cursor;
  private cars;
  private next;
  private load;
  private signs;
  constructor(ctx: MiniContext) {
    super(ctx, 'kiln', 13, false, 4.63);
    this.lanes = this.actors.map((_a, i) => yard(i).mesh(this.root, this.material));
    this.cars = this.actors.map((_a, i) => wagon(paint[i], true).mesh(this.root, this.material));
    this.next = this.actors.map((_a, i) => wagon(paint[i], true).mesh(this.root, this.material));
    this.tracks = new Copies(this, pointer(), 12);
    const active = new Batch();
    active.ring(v(0, 0.38), 0.598, 0.071, 0x35fcff, Skin.Melt, 18);
    this.cursor = new Copies(this, active, 12, false);
    const b = new Batch();
    jewel(b, v(), 0.477, 0xffffff, 0xffffff, 8, 1.34);
    this.load = new Copies(this, b, 8);
    this.signs = new Tags(this);
  }
  protected present(s: Sorting) {
    const ids = s.active,
      t = s.time,
      w = s.job;
    const span = ids.length * 5.16 + 1.37;
    const tiered = this.splitRows(s, 5.12, 4.93, 10.48, 5.24);
    this.landscape.back.position.y = tiered ? -4.48 : 0;
    if (tiered)
      this.cameraTo(v(0, 30.14, 15.04), v(0, 2.49, this.panels.length > 1 ? 2.01 : 1.54), 11.87, 34.63, t);
    else this.cameraTo(v(0, 22.14, 10.17), v(0, 0.31, this.panels.length > 1 ? 1.46 : 1.06), span, 16.66, t);
    this.tracks.clear();
    this.cursor.clear();
    this.load.clear();
    for (const [i, m] of this.lanes.entries()) {
      const truck = this.cars[i];
      this.next[i].visible = false;
      m.visible = truck.visible = s.enabled[i];
      if (!m.visible) continue;
      const p = s.people[i],
        x = p.x + this.shifts[i].x,
        Y = this.shifts[i].y,
        Z = this.shifts[i].z,
        a = this.actors[i];
      m.position.set(x, Y, Z);
      const roll = (ride: typeof truck, job: Job, car: typeof p.trailing, tail = false) => {
        ride.scale.setScalar(0.441);
        const part = (l: number, r: number) => clamp((s.frame - l) / (r - l));
        const l = part(job.start, job.fork),
          n = part(job.fork, job.split),
          j = part(job.split, job.end);
        const dx = car.first < 0 ? 0 : X(car.first) * (n - j) + goal(car.destination) * j;
        const z = Z - 4.95 * (1 - l) + bed(1) * (l - n) + bed(0) * (n - j) + 2.31 * j;
        ride.position.set(x + dx, Y + 0.19, z);
        ride.rotation.y =
          n < 1
            ? Math.atan2(car.first < 0 ? 0 : X(car.first), 2.42)
            : Math.atan2((car.destination % 2 ? 1 : -1) * 0.61, 2.17);
        ride.visible = j < 1;
        if (!ride.visible) return;
        this.load.at(x + dx, Y + 0.878, z, 1, t * 0.82, 0, 0, ORES[job.target]);
        // The board above the approach stays put, freeing all three points
        // while a paired train is rolling directly over the central fork.
        const second = tail || job.pair === 'follow';
        const label = job.pair === 'solo' ? job.target + 1 + '番' : (second ? '次 ' : '先 ') + (job.target + 1);
        this.signs.add(x + (second ? 1.28 : -1.28), Y + 0.746, Z - 4.269, label, second ? 'nice' : 'gold');
        this.cursor.at(x + goal(job.target), Y + 0.401, Z + 2.61, 0.877 + 0.04 * Math.cos(8 * t));
        if (job.pair !== 'solo') {
          for (let q = 0; q < 5; q++) {
            const a = t * 3 + q * 1.2566;
            this.spray.add(
              x + dx + 0.54 * Math.sin(a),
              Y + 0.81,
              z + 0.54 * Math.cos(a),
              0.112,
              0.22,
              0xffe642,
              0.82,
              3,
              a,
            );
          }
        }
      };
      roll(truck, w, p);
      if (s.following) roll(this.next[i], s.following, p.trailing, true);
      const j = s.frame >= w.end ? 1 : 0;
      for (let q = 0; q < 3; q++) {
        this.tracks.at(x + X(q), Y, Z + bed(q), 1, p.switches[q] > 0 ? 0 : Math.PI);
        if (q === p.selected) this.cursor.at(x + X(q), Y, Z + bed(q));
      }
      a.position(x, Y + 0.106, Z + 4.13, -0.16, 0.939);
      a.setAction(j === 1 ? (p.reward ? 'cheer' : 'sad') : s.keys[i].a ? 'item' : 'idle', t);
      this.labels.tag(i, v(x - 1.31, Y + 0.63, Z + 4.89));
      const labels = p.switches.map((d) => (d === 1 ? '→' : '←'));
      const slot = this.slots.get(i);
      if (slot) {
        if (j === 1)
          slot
            .info(
              p.reward ? (p.linked ? '連続成功！' : '成功！') : '違う倉庫',
              p.reward ? '+' + p.reward + '点' : '',
              p.reward ? 'gold' : 'alert',
            )
            .choices([], -1);
        else {
          const pair = s.following;
          const title = pair
            ? p.destination < 0
              ? w.target + 1 + '→' + (pair.target + 1)
              : '次 ' + (pair.target + 1) + '番'
            : w.pair === 'follow'
              ? '次 ' + (w.target + 1) + '番'
              : '倉庫 ' + (w.target + 1);
          slot.info(title, '', w.pair !== 'solo' ? 'gold' : '').choices(labels, p.selected);
        }
      }
    }
    this.signs.flush();
    this.burst(s);
  }
}
