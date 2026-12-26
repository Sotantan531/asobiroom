import { Sorting, ORES } from '../sim/sorting';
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
      b.box(v(x, 0.274, 2.63), 1.051, 0.551, 0.911, ORES[k], Skin.Grit, 0.094);
      b.box(v(x, 0.581, 2.63), 0.934, 0.121, 0.77, brass, Skin.Steel, 0.027);
      jewel(b, v(x, 0.83, 2.57), 0.358, ORES[k], ORES[k], 7);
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
  private load;
  private signs;
  constructor(ctx: MiniContext) {
    super(ctx, 'kiln', 13, false, 4.63);
    this.lanes = this.actors.map((_a, i) => yard(i).mesh(this.root, this.material));
    this.cars = this.actors.map((_a, i) => wagon(paint[i], true).mesh(this.root, this.material));
    this.tracks = new Copies(this, pointer(), 12);
    const active = new Batch();
    active.ring(v(0, 0.38), 0.598, 0.071, 0x35fcff, Skin.Melt, 18);
    this.cursor = new Copies(this, active, 8, false);
    const b = new Batch();
    jewel(b, v(), 0.477, 0xffffff, 0xffffff, 8, 1.34);
    this.load = new Copies(this, b, 4);
    this.signs = new Tags(this);
  }
  protected present(s: Sorting) {
    const ids = s.active,
      t = s.time,
      w = s.job;
    const span = ids.length * 5.16 + 1.37;
    this.cameraTo(v(0, 22.14, 10.17), v(0, 0.31, this.panels.length > 1 ? 1.46 : 1.06), span, 16.66, t);
    this.tracks.clear();
    this.cursor.clear();
    this.load.clear();
    for (const [i, m] of this.lanes.entries()) {
      const truck = this.cars[i];
      m.visible = truck.visible = s.enabled[i];
      if (!m.visible) continue;
      const p = s.people[i],
        x = p.x,
        a = this.actors[i];
      m.position.x = x;
      truck.scale.setScalar(0.441);
      const part = (l: number, r: number) => clamp((s.frame - l) / (r - l));
      const l = part(w.start, w.fork),
        n = part(w.fork, w.split),
        j = part(w.split, w.end);
      const dx = p.first < 0 ? 0 : X(p.first) * (n - j) + goal(p.destination) * j;
      const z = -4.95 * (1 - l) + bed(1) * (l - n) + bed(0) * (n - j) + 2.31 * j;
      truck.position.set(x + dx, 0.19, z);
      truck.rotation.y =
        n < 1
          ? Math.atan2(p.first < 0 ? 0 : X(p.first), 2.42)
          : Math.atan2((p.destination % 2 ? 1 : -1) * 0.61, 2.17);
      if (j === 1) truck.visible = false;
      if (truck.visible) {
        this.load.at(x + dx, 0.878, z, 1, t * 0.82, 0, 0, ORES[w.target]);
        this.signs.add(x + dx, 1.197, z - 0.46, w.target + 1 + ' 番', 'gold');
        this.cursor.at(x + goal(w.target), 0.397, 2.61, 0.834 + 0.04 * Math.cos(8 * t));
      }
      for (let q = 0; q < 3; q++) {
        this.tracks.at(x + X(q), 0, bed(q), 1, p.switches[q] > 0 ? 0 : Math.PI);
        if (q === p.selected) this.cursor.at(x + X(q), 0, bed(q));
      }
      a.position(x, 0.106, 4.13, -0.16, 0.939);
      a.setAction(j === 1 ? (p.reward ? 'cheer' : 'sad') : s.keys[i].a ? 'item' : 'idle', t);
      this.labels.tag(i, v(x - 0.98, 1.36, 4.37));
      const labels = p.switches.map((d) => (d === 1 ? '→' : '←'));
      const slot = this.slots.get(i);
      if (slot) {
        if (j === 1)
          slot
            .info(
              p.reward ? '成功！' : '違う倉庫',
              p.reward ? '+' + p.reward + '点' : '',
              p.reward ? 'gold' : 'alert',
            )
            .choices([], -1);
        else slot.info('倉庫 ' + (w.target + 1)).choices(labels, p.selected);
      }
    }
    this.signs.flush();
    this.burst(s);
  }
}
