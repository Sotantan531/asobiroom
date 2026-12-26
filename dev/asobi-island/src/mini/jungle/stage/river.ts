import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, TAU, v, offset, radial, mix, smooth, type Point } from '../../../world/mesh';
import { vine } from '../../../world/forest';
import { brazier, gem, gilt, plinth } from '../../../world/relics';
import { bollard, bunting, swag } from '../../../world/bridge';
import { stream } from '../../../world/effects';
import { makeCrocodile } from '../../../world/animals';
import { slots, seats, cap } from '../rules/base';
import {
  Bridge,
  Canoe,
  Crossing,
  Fishing,
  cols,
  rows,
  cell,
  rowStep,
  width,
  riverFall,
  leapFrames,
} from '../rules/river';
import { color } from './overlay';
import { Repeater } from './repeat';
import { SetScene } from './set';
import { Grove, tuft, cobble } from './grove';
import { hoop, idol, log, wood, hemp } from './props';

function curl(d: Clay, p: Point, r: number, c = 0xd8fbff) {
  for (const j of [-1, 1]) {
    const pts = slots(16, (i) => radial(p, j * (0.27 + (1.98 * i) / 15), r, 0.01 * Math.sin(0.93 * i)));
    d.pipe(
      pts,
      slots(16, (i) => r * (0.012 + 0.021 * Math.sin((PI * i) / 15))),
      c,
      F.Plain,
      5,
      false,
    );
  }
}

export class CrossingView extends SetScene<Crossing> {
  private readonly logBatch: Repeater;
  private readonly alligator = makeCrocodile();
  private readonly crocBatch: Repeater;
  private readonly waves: Repeater;
  private readonly highlight = new T.Color();
  private readonly aim: T.Mesh[] = [];
  private readonly tags: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 20, 15);
    const g = new Grove(this.ws, 20),
      d = g.art;
    g.canopy(-32, -0.3, 9);
    g.waterfall(v(-4.8, 0, -27.22), 5.11, 8.4, true);
    g.river(0, -11.12, 49, 63, -0.12, true);
    g.banks(-30, 7, 7.7);
    for (let j = 0; j < 3; j++) {
      const z = -j * rowStep * 7;
      g.court(0, z + (1 - j) * 0.71, 15.5, j === 1 ? 1.81 : 3.2, 0.349, j === 1, 1.8);
      for (const side of [-1, 1]) {
        const p = v(7.1 * side, 0.32, z);
        idol(d, p, 0.82);
        g.bloom(offset(p, 0.67 * side), 0.88);
      }
      for (let x = -4; x <= 4; x++) {
        const q = v(x * 1.28, 0.37, z);
        for (const side of [-1, 1])
          d.beam(
            offset(q, 0.31 * side, 0, 0.05),
            offset(q, 0, 0, -0.233),
            0.076,
            0.072,
            j === 2 ? gilt : 0xfff1d4,
            F.Gilt,
            0.02,
          );
      }
    }
    g.finishArch(v(0, 0.28, -22.68), 12.53, 3.06);
    for (const side of [-1, 1])
      for (let j = 0; j < 7; j++) {
        const p = v(7.16 * side, -0.14, -2.68 * j - 0.77);
        if (j % 2 === 0) bollard(d, p, 0.96, 0.16);
        else cobble(d, p, 0.74);
      }
    const trunk = this.prop('Drifting log', (a) => log(a, 0.48, 3.62));
    const halo = this.prop('Ripple', (a) => curl(a, v(), 1.78, 0xd8ffff), this.ws.unlit);
    halo.scale.z = 0.34;
    this.logBatch = new Repeater(this.root, trunk, 24);
    this.crocBatch = new Repeater(this.root, this.alligator.root, 24);
    this.waves = new Repeater(this.root, halo, 48);
    for (const i of seats) {
      this.aim.push(
        this.prop(
          'Landing forecast',
          (a) => {
            hoop(a, v(), 0.38, 0.039, color[i]);
            hoop(a, v(), 0.44, 0.029, 0xffffff);
          },
          this.ws.unlit,
        ),
      );
      this.tags.push(this.prop('Supporting branch', (a) => hoop(a, v(), 0.44, 0.034, color[i]), this.ws.unlit));
    }
    g.seal();
  }
  protected draw(s: Crossing) {
    const targets = this.local.filter((i) => s.mask[i] && !s.people[i].finished);
    const tail = s.order.find((i) => s.mask[i] && !s.people[i].finished);
    const rows = (targets.length ? targets : [tail ?? s.order[0]]).map((i) => s.people[i].z);
    const front = Math.min(...rows),
      back = Math.max(...rows),
      extent = back - front;
    const z = Math.max(-s.end * rowStep + 0.29, (front + back) * 0.5 - 1.56);
    this.frame(v(0, 0.6, z), Math.max(19.11, extent * 2.09 + 9.81), 52.5, 0, 31);
    for (const o of s.surfaces) {
      if (Math.abs(o.z - z) > 8.16 + 0.71 * extent || Math.abs(o.x) > 8.46) continue;
      const y = 0.042 * Math.sin(this.time * 3 + o.x) + 0.051;
      this.waves.model.position.set(o.x, -0.058, o.z);
      this.waves.add();
      if (o.reptile) {
        const c = this.alligator;
        c.root.position.set(o.x, y - 0.178 - 1.12 * o.dive, o.z);
        c.root.rotation.y = o.vx > 0 ? PI * 0.5 : -PI * 0.5;
        c.root.scale.setScalar(0.651);
        c.pose(this.time + 0.17 * o.id, o.warning ? 1 : 0.068);
        const tint = o.warning ? 0.83 + 0.19 * Math.sin(this.time * 22) : 0;
        this.crocBatch.add(this.highlight.setRGB(1 + 12 * tint, 1 - 0.76 * tint, 1 - 0.61 * tint));
        if (o.warning) this.ui.mark('dive' + o.id, v(o.x, 1.13, o.z), '！', 'danger');
      } else {
        const m = this.logBatch.model;
        m.position.set(o.x, y - 0.123, o.z);
        m.rotation.x = 0.15 * Math.sin(this.time + o.row);
        m.rotation.z = 0.024 * Math.sin(this.time * 2.28 + o.id);
        this.logBatch.add();
      }
    }
    this.waves.finish();
    this.crocBatch.finish();
    this.logBatch.finish();
    // Keep boots apart when two explorers board at nearly the same point.
    // The small forecast rings retain their exact jump and collision positions.
    const xs = s.people.map((p) => p.x);
    for (let pass = 0; pass < 4; pass++)
      for (let a = 0; a < s.active.length; a++) {
        const i = s.active[a],
          p = s.people[i];
        if (p.fall) continue;
        for (let b = a + 1; b < s.active.length; b++) {
          const j = s.active[b],
            q = s.people[j];
          if (q.fall) continue;
          const distance = Math.hypot(p.z - q.z, p.y - q.y),
            r = 0.86;
          if (distance > r) continue;
          const shift = Math.max(0, Math.sqrt(r * r - distance * distance) - Math.abs(xs[i] - xs[j])) * 0.5;
          const side = p.x < q.x ? -1 : 1;
          xs[i] += side * shift;
          xs[j] -= side * shift;
        }
      }
    for (const i of seats) {
      const p = s.people[i],
        target = this.aim[i],
        ring = this.tags[i];
      target.visible = ring.visible = false;
      if (!s.mask[i]) continue;
      const floor = 0.372;
      const moving = p.leap ? (s.frame - p.leap) / leapFrames : 0;
      const jump = p.leap || p.fall;
      const motion: Motion = p.finished
        ? 'cheer'
        : p.fall
          ? 'swim'
          : p.leap
            ? 'jump'
            : p.wait
              ? 'land'
              : 'idle';
      const raft = s.surfaces[p.raft];
      const rail = raft && !p.leap ? raft.x : 0,
        radius = raft && !p.leap ? raft.radius : width;
      const q = v(cap(xs[i], rail - radius, rail + radius), p.y + floor, p.z);
      this.actor(
        i,
        q,
        p.finished ? 0 : p.face,
        motion,
        0.755,
        p.fall ? null : floor,
        moving || undefined,
        p.fall ? '！' : p.finished ? 'ゴール' : '',
      );
      if (this.local.includes(i) && !p.finished && !p.fall) {
        if (jump) {
          target.visible = true;
          target.position.set(p.toX, 0.491, -p.toRow * rowStep);
        } else {
          ring.visible = true;
          ring.position.set(p.x, 0.494, p.z);
        }
      }
    }
    const p = s.people[this.focus];
    this.ui.ribbon('向こう岸へ', s.end - p.top + ' 列', p.top / s.end);
  }
}

const level = (x: number) => -0.42 + 0.42 * (x / (cell * 4.51)) ** 2;
export class BridgeView extends SetScene<Bridge> {
  private readonly tiles: T.Mesh[] = [];
  private readonly materials: T.MeshStandardMaterial[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 21);
    const g = new Grove(this.ws, 21),
      d = g.art;
    g.canopy(-12, -4.31, 12.3);
    g.waterfall(v(-1.46, -4.72, -7.96), 7.12, 12.53, true);
    g.river(0, -3, 46, 42, -4.72, true);
    g.banks(-11, 8, 8.37, () => -0.64);
    for (const side of [-1, 1]) {
      const x = side * (cols * cell * 0.5 + 0.84);
      g.court(x, 0, 1.82, rows * cell + 0.33, 0.01, false);
      for (const t of [-1, 1]) {
        const p = v(x, -0.38, t * (rows * cell * 0.5 + 0.07));
        bollard(d, p, 2.35, 0.229);
        g.bloom(offset(p, 0.862 * side), 0.89);
      }
    }
    for (const side of [-1, 1]) {
      const z = side * (rows * cell * 0.5 + 0.12),
        a = v(-7.82, side === -1 ? 1.75 : 0.71, z),
        b = v(7.82, a.y, z);
      d.pipe(
        slots(34, (i) => swag(a, b, 0.66, i / 33)),
        0.079,
        hemp,
        F.Cord,
        7,
      );
      d.pipe(
        slots(34, (i) => offset(swag(a, b, 0.51, i / 33), 0, -0.52)),
        0.063,
        0x964a1e,
        F.Cord,
        6,
      );
      for (let j = 0; j < 10; j++) {
        const k = (j + 0.56) / 10,
          p = swag(a, b, 0.65, k);
        d.post(p, v(p.x, level(p.x) - 0.12, z), 0.041, hemp, F.Cord, 5);
        if (j % 2 === 0) {
          const path = slots(7, (q) => offset(p, 0.061 * Math.sin(q), -0.38 * q, 0.164));
          vine(g.green, path, 0.21);
        }
      }
    }
    for (let row = 0; row < rows; row++)
      for (const side of [-1, 1]) {
        const z = (row - 2) * cell + side * 0.522;
        d.pipe(
          slots(26, (i) => {
            const x = (i - 12.5) * 0.611;
            return v(x, level(x) - 0.292, z);
          }),
          0.059,
          0xb77631,
          F.Cord,
          5,
        );
      }
    const tile = new Clay();
    for (const j of [-1, 0, 1]) {
      const x = 0.49 * j;
      tile.block(v(x, -0.094, 0), 0.478, 0.184, 1.454, j ? 0xd28b45 : 0xb76527, F.Plank, 0.031);
      for (const k of [-1, 1]) {
        tile.oval(v(x, 0.003, 0.589 * k), 0.046, 0.018, 0.046, 0x70422c, F.Gilt, 6, 3);
      }
    }
    for (const k of [-1, 1]) {
      tile.block(v(0, -0.226, k * 0.48), 1.486, 0.151, 0.16, 0x562614, F.Bark, 0.043);
      tile.post(v(-0.655, -0.179, k * 0.69), v(0.65, -0.179, k * 0.69), 0.075, 0x87421a, F.Timber, 6);
    }
    const geometry = tile.geometry();
    for (let j = 0; j < rows * cols; j++) {
      const m = this.ws.matte.clone(),
        o = new T.Mesh(geometry, m);
      this.materials.push(m);
      this.tiles.push(o);
      o.name = 'Breakaway planks';
      o.receiveShadow = o.castShadow = true;
      this.root.add(o);
    }
    g.seal();
  }
  protected draw(s: Bridge) {
    this.frame(v(0, 0.32, 0), 20.4, 42, 0, 32);
    let urgent = 0;
    for (const p of s.planks) {
      const tile = this.tiles[p.id],
        m = this.materials[p.id];
      const falling = p.drop && s.frame >= p.drop;
      const age = falling ? (s.frame - p.drop) / 60 : 0;
      const danger = p.drop ? cap((s.frame - p.alarm) / (p.drop - p.alarm), 0, 1) : 0;
      tile.visible = age < 1.21;
      tile.position.set(p.x, level(p.x) - 5.32 * age * age, p.z);
      tile.rotation.set(
        danger * 0.039 * Math.sin(33 * this.time + p.id) + age * 3,
        0.007 * Math.sin(p.id),
        age * 4.43 * Math.cos(p.id),
      );
      m.color.setRGB(1, 1 - 0.75 * danger, 1 - 0.81 * danger);
      m.emissive.setRGB(danger * (0.45 + 0.14 * Math.cos(s.time * 22)), 0.02 * danger, 0);
      if (danger > 0.6 && !falling) urgent++;
    }
    for (const i of s.active) {
      const p = s.people[i],
        floor = level(p.x);
      if (p.y < -4) continue;
      const motion: Motion = p.out
        ? 'fall'
        : p.leap
          ? 'jump'
          : p.vx || p.vz
            ? 'run'
            : p.delay
              ? 'land'
              : 'idle';
      this.actor(
        i,
        v(p.x, p.y + floor, p.z),
        p.face,
        motion,
        0.792,
        p.out ? null : floor,
        p.leap ? (s.frame - p.leap) / 37 : undefined,
        '',
      );
    }
    const n = s.planks.filter((p) => !p.drop || p.drop > s.frame).length;
    this.ui.ribbon('残り ' + n + ' 枚', urgent ? '赤い板に注意！' : '足場を守ろう', n / (rows * cols));
  }
}

function fish(d: Clay, kind: number) {
  const body = [0xf02122, 0xffae03, 0x1b84ef][kind],
    stripe = kind === 0 ? 0x2a1637 : kind === 1 ? 0xffffae : 0xe1ffff;
  d.oval(v(0, 0.04), 0.32, 0.294, 0.544, body, F.Marble, 11, 6);
  for (const x of [-1, 1]) {
    d.oval(v(0.19 * x, 0.171, 0.242), 0.13, 0.138, 0.166, 0xfffbf5);
    d.oval(v(0.206 * x, 0.254, 0.329), 0.069, 0.086, 0.067, 0x111126);
    d.oval(v(0.33 * x, 0.062, -0.086), 0.188, 0.069, 0.136, stripe, F.Marble, 7, 4);
    d.oval(v(0.107 * x, 0.067, -0.579), 0.129, 0.149, 0.172, body, F.Marble, 7, 4);
    if (kind === 0) {
      d.beam(v(0.055 * x, 0.305, 0.414), v(0.313 * x, 0.351, 0.121), 0.064, 0.059, 0x1e1420, F.Plain, 0.023);
    }
  }
  if (kind === 0) {
    d.oval(v(0, 0.041, 0.447), 0.211, 0.132, 0.146, 0x470616);
    for (let k = -1; k <= 1; k++)
      d.post(v(k * 0.099, 0.146, 0.562), v(k * 0.092, 0.055, 0.595), 0.053, 0xfffdf4, F.Marble, 5, 0.006);
  } else {
    for (const z of [-0.023, -0.227]) {
      const r = z < -0.1 ? 0.26 : 0.329;
      d.oval(v(0, 0.053, z), r, r, 0.076, stripe, F.Marble, 10, 4);
    }
    if (kind === 1) d.badge(v(0, 0.349, -0.052), 0.174, 0.066, 0xffef87);
  }
}
function net(d: Clay, i: number) {
  d.post(v(0, 0.67, 0.01), v(0, 0.21, 0.482), 0.029, 0xc08449, F.Timber, 7);
  hoop(d, v(0, 0.217, 0.796), 0.334, 0.034, color[i], 16);
  for (let k = 0; k < 10; k++) {
    const a = (k * TAU) / 10;
    d.pipe(
      slots(4, (j) => radial(v(0, 0.221, 0.796), a, 0.333 * (1 - j * 0.295), -0.085 * j)),
      0.009,
      0xffefda,
      F.Cord,
      4,
    );
  }
  for (const q of [1, 2]) hoop(d, v(0, 0.221 - q * 0.078, 0.796), 0.334 * (1 - q * 0.29), 0.01, 0xfff5df, 12);
}
export class FishView extends SetScene<Fishing> {
  private swimmers: T.Mesh[][] = [];
  private rings: T.Mesh[] = [];
  private nets: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 29);
    const g = new Grove(this.ws, 29),
      d = g.art;
    g.canopy(-11, -1, 9.8);
    g.waterfall(v(-1.75, -0.17, -6.24), 4.92, 10.62, true);
    g.river(0, 0, 40, 34, -0.13);
    g.banks(-9, 6, 7.81);
    for (let j = 0; j < 49; j++) {
      const p = v(g.rng.between(-8.4, 8.4), -0.35, g.rng.pick([-1, 1]) * g.rng.between(4.32, 5.67));
      cobble(d, p, g.rng.between(0.41, 0.86), g.rng.pick([0x94704a, 0x5b6149, 0x8e7759]));
      if (j % 4 === 0) g.bloom(offset(p, 0, 0.33), 0.746, 6);
    }
    for (const k of [-1, 1]) {
      idol(d, v(5.34 * k, -0.12, -5.19), 1.41);
      for (let j = 0; j < 4; j++)
        gem(
          g.gold,
          v(k * (6.7 + 0.083 * j), -0.16, -4.63 + j * 0.24),
          1.13 - 0.15 * j,
          0x02b5fb,
          0.18,
          k * 0.23,
        );
    }
    for (let k = 0; k < 3; k++) {
      const model = this.prop('Fish ' + k, (a) => fish(a, k), this.ws.gloss);
      this.swimmers.push([model]);
    }
    for (const i of seats) {
      this.nets.push(this.prop('Scoop net', (a) => net(a, i), this.ws.gloss));
      this.rings.push(this.prop('Swimming ripples', (a) => curl(a, v(), 0.61), this.ws.unlit));
    }
    g.seal();
  }
  protected draw(s: Fishing) {
    this.frame(v(0, 0.176, 0), 20.16, 49.6, 0, 31);
    const used = [0, 0, 0];
    for (const row of this.swimmers) for (const m of row) m.visible = false;
    for (const f of s.fish) {
      if (f.off) continue;
      const k = f.value < 0 ? 0 : f.value === 5 ? 1 : 2,
        j = used[k]++,
        row = this.swimmers[k];
      if (!row[j]) {
        row[j] = row[0].clone();
        this.root.add(row[j]);
      }
      const m = row[j];
      m.visible = true;
      const a = Math.sin(8.3 * s.time + f.phase);
      m.position.set(f.x, 0.012 + 0.055 * a, f.z);
      m.rotation.set(0.086 * a, Math.atan2(f.vx, f.vz) + 0.144 * a, 0.054 * a, 'YXZ');
      m.scale.setScalar(k === 0 ? 1.02 : 0.866);
    }
    for (const i of seats) {
      const p = s.people[i],
        n = this.nets[i],
        r = this.rings[i];
      n.visible = r.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const action: Motion = p.stun ? 'hit' : p.cast > 20 ? 'punch' : 'swim';
      const q = v(p.x, -0.34, p.z);
      this.actor(
        i,
        q,
        p.face,
        action,
        0.816,
        null,
        undefined,
        p.stun ? '！' : p.bonus && p.cast ? '+' + p.bonus : s.scores[i] + '点',
      );
      const stroke = p.cast ? smooth(35, 29, p.cast) - smooth(29, 11, p.cast) : 0;
      n.position.set(p.x - 0.19 * Math.cos(p.face), 0.067 + 0.13 * (1 - stroke), p.z + 0.19 * Math.sin(p.face));
      n.rotation.set(-0.61 + 0.87 * stroke, p.cast ? Math.atan2(p.netX, p.netZ) : p.face, 0, 'YXZ');
      r.position.set(p.x, -0.066, p.z);
      r.scale.setScalar(1 + 0.09 * Math.sin(s.time * 6.4 + i));
    }
    this.ui.ribbon('青 2点・金 5点', '赤は −3点！');
  }
}

function hull(d: Clay, i: number) {
  const w = (z: number) => 0.595 * Math.pow(Math.max(0, 1 - Math.pow(z / 1.7, 2)), 0.64) + 0.016;
  const h = (z: number) => 0.19 * Math.pow(z / 1.7, 4);
  const path = (z: number, k: number, level: number) =>
    v(k * w(z) * (0.76 + 0.24 * level), h(z) + level * 0.502 - 0.191, z);
  for (let j = 0; j < 18; j++) {
    const a = -1.7 + (j * 3.4) / 18,
      b = a + 3.4 / 18;
    for (const s of [-1, 1]) {
      const from = path(a, s, 0),
        to = path(b, s, 0),
        top = path(a, s, 1),
        end = path(b, s, 1);
      const tint = j % 2 ? color[i] : mix(color[i], 0x803414, 0.18);
      d.sheet(from, to, end, top, tint, F.Plank, 0.42);
      d.sheet(top, end, to, from, tint, F.Plank, 0.61);
    }
    const floor = (t: number, k: number) => path(t, k, 0.542);
    d.sheet(floor(a, -1), floor(b, -1), floor(b, 1), floor(a, 1), 0x8b4c29, F.Plank);
    d.sheet(floor(a, 1), floor(b, 1), floor(b, -1), floor(a, -1), 0x8b4c29, F.Plank);
  }
  for (const side of [-1, 1]) {
    d.pipe(
      slots(19, (j) => path(-1.7 + (j * 3.4) / 18, side, 1)),
      0.061,
      0xe4a85e,
      F.Timber,
      6,
    );
    d.pipe(
      slots(19, (j) => path(-1.7 + (j * 3.4) / 18, side, 0.69)),
      0.038,
      gilt,
      F.Gilt,
      6,
    );
    for (const k of [-1, 1]) d.oval(v(0.07 * side, 0.455, 1.62 * k), 0.111, 0.147, 0.185, color[i], F.Marble);
  }
  for (const z of [-0.77, 0, 0.73]) d.block(v(0, 0.133, z), w(z) * 1.97, 0.104, 0.33, 0xb16b37, F.Plank, 0.03);
  d.badge(v(0, 0.464, 1.729), 0.174, 0.07, gilt);
}
export class CanoeView extends SetScene<Canoe> {
  private readonly boats: T.Group[] = [];
  private readonly oars: T.Group[] = [];
  private readonly wakes: T.Group[] = [];
  private readonly stones: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 30, 17);
    const g = new Grove(this.ws, 30),
      d = g.art;
    g.canopy(-90, -5.1, 14, 0, 25);
    g.waterfall(v(3.86, -5.1, -84.3), 6.64, 15.32, true);
    g.river(0, -38, 29, 112, (z) => riverFall(-z), true);
    g.banks(-87, 6, 7.48, (z) => riverFall(-z), false);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 25; j++) {
        const z = 5 - j * 4.11;
        const out = v(side * 12.22, riverFall(-z) - 1.04, z);
        const h = g.rng.between(3.61, 6.74);
        d.body(
          out,
          [
            [0, 3.01, 3.9, 0.38],
            [h * 0.8, 2.31, 3.44, 0.76],
            [h, 2.11, 3.31, 0.89],
          ],
          0x4b5945,
          F.Basalt,
          7,
        );
        d.oval(offset(out, 0, h), 2.93, 0.88, 3.66, g.rng.pick([0x297124, 0x538331, 0x175420]), F.Moss, 8, 4);
        tuft(g.green, g.rng, offset(out, -1.43 * side, h + 0.34), 1.72, 7);
      }
    }
    for (let k = 0; k < 8; k++) {
      const z = -5 - 10.3 * k;
      for (const side of [-1, 1]) {
        const p = v(side * 8.85, riverFall(-z) - 0.21, z);
        if (k % 2 === 0) idol(d, p, 2.5);
        else {
          plinth(d, p, 2.76, 3.23, 2.41, 0xe4bc69);
          brazier(this.ws, this.root, d, g.fire, offset(p, 0, 3.12), 1.39);
        }
      }
      if (k % 2 === 0)
        bunting(d, v(-8.9, riverFall(-z) + 5.83, z), v(8.9, riverFall(-z) + 5.83, z), 0.49, 23, [
          0xec2528,
          gilt,
          0x0dc766,
          0x18adff,
        ]);
    }
    for (const drop of [24, 55]) {
      stream(this.ws, 'Rapids', {
        count: 179,
        center: v(0, riverFall(drop) - 0.17, -drop),
        spread: v(7.18, 0.06, 0.26),
        velocity: v(0, 1.99, -2.37),
        vary: v(0.56, 1.27, 0.74),
        seconds: 0.99,
        acceleration: v(0, -6.84, 0),
        radius: [0.071, 0.41],
        color: 0xffffff,
        end: 0xcaffff,
        alpha: 0.84,
      });
    }
    g.finishArch(v(0, riverFall(79), -79), 13.95, 4.24);
    for (let id = 0; id < 12; id++) {
      this.stones.push(
        this.prop('Boulder', (a) => {
          cobble(a, v(), 1.069, 0x604b3c);
          cobble(a, v(0.41, -0.05, 0.39), 0.54, 0x695748);
          curl(a, v(0, 0.108), 1.073);
          tuft(a, g.rng, v(0.16, 0.67, 0.08), 0.474, 5);
        }),
      );
    }
    for (const i of seats) {
      const boat = this.ws.add('Dugout');
      this.boats.push(boat);
      this.prop('Painted hull', (a) => hull(a, i), this.ws.gloss, boat);
      const oar = this.ws.add('Port and starboard', v(0, 0.69, -0.063), boat);
      this.oars.push(oar);
      this.prop(
        'Paddle',
        (a) => {
          a.post(v(-0.64, 0), v(1.29, 0), 0.039, hemp, F.Timber);
          a.block(v(1.29, 0), 0.55, 0.07, 0.212, color[i], F.Canvas, 0.041);
          a.block(v(-0.614, 0), 0.077, 0.061, 0.206, wood, F.Plank, 0.027);
        },
        this.ws.matte,
        oar,
      );
      const wake = this.ws.add('Foamy wake');
      this.wakes.push(wake);
      stream(
        this.ws,
        'Whitewater',
        {
          count: 64,
          center: v(0, 0.061, 1.18),
          spread: v(0.539, 0.06, 0.298),
          velocity: v(0, 1.073, 2.45),
          vary: v(1.21, 0.86, 0.84),
          seconds: [0.29, 0.64],
          acceleration: v(0, -6.3, 0),
          radius: [0.072, 0.189],
          color: 0xf1ffff,
          end: 0xacffff,
          alpha: 0.78,
        },
        wake,
      );
    }
    g.seal();
    this.ctx.scene.fog = new T.FogExp2(0x8fd8de, 0.032);
  }
  protected draw(s: Canoe) {
    const unfinished = this.local.filter((i) => s.mask[i] && !s.people[i].finished);
    const tail = s.order.find((i) => s.mask[i] && !s.people[i].finished);
    const racers = unfinished.length ? unfinished : [tail ?? s.order[0]];
    const ds = racers.map((i) => s.people[i].distance),
      back = Math.min(...ds),
      front = Math.max(...ds);
    const range = front - back,
      mid = back + 2.97 + Math.max(0, range - 6) * 0.47;
    this.frame(
      v(0, riverFall(back) + 0.33, -mid),
      18.72 + Math.max(0, range - 6) * 1.32,
      29.3 + smooth(4, 19, range) * 25,
      0,
      36,
    );
    s.rocks.forEach((rock, k) => {
      const m = this.stones[k];
      m.position.set(rock.x, riverFall(rock.d), -rock.d);
      m.scale.setScalar(rock.radius);
      m.rotation.y = 0.86 * k;
    });
    for (const i of seats) {
      const p = s.people[i],
        b = this.boats[i],
        o = this.oars[i],
        w = this.wakes[i];
      b.visible = w.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const y = riverFall(p.distance) + 0.046 * Math.sin(s.time * 5 + i);
      const tilt = Math.atan2(riverFall(p.distance + 1) - riverFall(p.distance - 1), 2);
      b.position.set(p.x, y, -p.distance);
      const yaw = -0.62 * Math.atan2(p.vx, p.speed + 1);
      const age = (s.frame - p.stroke) / 60,
        stroke = Math.sin(cap(age / 0.29, 0, 1) * PI),
        side = p.side || 1;
      b.rotation.set(tilt, yaw, 0.061 * Math.sin(this.time * 4.3 + i) + 0.057 * stroke * side, 'YXZ');
      o.rotation.set(0, -0.46 + 0.87 * cap(age / 0.32, 0, 1), -0.438 - 0.23 * stroke, 'YXZ');
      o.scale.x = -side;
      const action: Motion = p.finished ? 'cheer' : p.stun ? 'hit' : p.stroke ? 'ride' : 'idle';
      const at = offset(b.position, 0, 0.197);
      const actor = this.actor(
        i,
        at,
        p.finished ? 0 : PI + yaw,
        action,
        0.964,
        null,
        undefined,
        p.stun ? '！' : s.order.indexOf(i) + 1 + '位',
      );
      actor.rotation.x = -tilt;
      actor.rotation.z = -b.rotation.z;
      if (action === 'ride') this.ctx.heroes[i].pose('ride', s.time, stroke * side * 0.88);
      w.position.copy(b.position);
      w.rotation.y = yaw;
    }
    const p = s.people[this.focus];
    this.ui.ribbon(
      'こぎ ' + p.combo + ' 連',
      Math.round(3.6 * (p.speed + 2.35 * s.rapid(p.distance))) + ' km/h',
      p.distance / s.length,
    );
  }
}
