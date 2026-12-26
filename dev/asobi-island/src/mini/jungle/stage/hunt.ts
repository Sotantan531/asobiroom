import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, v, offset, radial, polar, smooth, lerp, type Point } from '../../../world/mesh';
import { blade } from '../../../world/forest';
import { shadow } from '../../../world/workshop';
import { brazier, gilt, plinth } from '../../../world/relics';
import { bunting, lash } from '../../../world/bridge';
import { stream } from '../../../world/effects';
import { makeMonkey, type Animal } from '../../../world/animals';
import { slots, seats, cap, dx, dz, timeLeft, arrows } from '../rules/base';
import {
  Bananas,
  Honey,
  Maze,
  Vault,
  bankLine,
  capacity,
  chamber,
  mazeCell,
  mazeCols,
  mazeRows,
  floorY,
  monkey,
} from '../rules/hunt';
import { color } from './overlay';
import { Repeater } from './repeat';
import { SetScene } from './set';
import { Grove, tuft } from './grove';
import { hoop, idol, wood, hemp, bananas, bee, hive, urn, trophy, chest } from './props';

function shadowDisc(d: Clay, r: number) {
  shadow(d, v(), r, r * 0.71);
}

export class BananaView extends SetScene<Bananas> {
  private fruit: T.Mesh[] = [];
  private shadows: T.Mesh[] = [];
  private aims: T.Mesh[] = [];
  private monkeys: Animal[] = [];
  private players: T.Mesh[] = [];
  private swipe: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 23);
    const g = new Grove(this.ws, 23),
      d = g.art;
    g.canopy(-12, -0.82, 10);
    g.river(0, -2, 46, 42, -0.77);
    g.banks(-10, 6, 8.47);
    g.waterfall(v(2.9, -0.76, -7.45), 4.24, 9.63, true);
    g.court(0, 0, 15.25, 8.65, 0, false, 2.59);
    g.rail(v(-7.36, 0, -4.13), v(7.36, 0, -4.13), 5, 0.87, true);
    // Carved circular court in the clearing.
    for (const r of [1.51, 2.03, 3.21]) hoop(d, v(0, 0.012), r, 0.032, 0xab7542, 44);
    d.at(new T.Matrix4().makeRotationX(-PI / 2), () =>
      d.badge(v(0, 0, 0.032), 1.45, 0.026, 0xc8944b, 9, 0.14, 0.47),
    );
    for (const sign of [-1, 1]) {
      const x = sign * 7.88;
      g.rail(v(x, 0, -4.16), v(x, 0, 4.15), 4, 1.02);
      idol(d, v(x, 0, -3.87), 1.65);
      for (let j = -2; j <= 2; j++) {
        g.bloom(v(x + sign * 0.21, 0.03, j * 1.93), 0.96, 8);
        bananas(d, v(x + sign * 0.09, 0.39, j * 1.93 + 0.42), 0.83);
      }
      d.post(v(x, -0.6, -6.77), v(x, 7.18, -6.49), 0.43, wood, F.Bark, 8);
    }
    bunting(d, v(-7.7, 5.27, -6.32), v(7.7, 5.27, -6.32), 0.7, 21, [0x23a611, 0xfcce0d, 0xff3965, 0x027cff]);
    for (let j = 0; j < 3; j++) {
      const m = makeMonkey();
      m.root.scale.setScalar(0.44);
      this.monkeys.push(m);
      this.root.add(m.root);
    }
    for (let k = 0; k < 13; k++) {
      const f = this.prop(
        'Plantain bunch',
        (a) => bananas(a, v(), k % 5 === 0 ? 0.74 : 0.616, k % 5 === 0),
        this.ws.gloss,
      );
      if (k % 5 === 0) this.ws.sprite(f, v(0, 0.29, 0.02), 0xffcc1b, 2.07, 0.52);
      this.aims.push(
        this.prop(
          'Catch point',
          (a) => {
            const gold = k % 5 === 0;
            hoop(a, v(), 0.841, 0.047, gold ? 0xffcd24 : 0xffffff);
            for (let j = 0; j < 4; j++) {
              const angle = j * PI * 0.5;
              for (const sign of [-1, 1])
                a.beam(
                  radial(v(), angle - 0.179 * sign, 0.798),
                  radial(v(), angle, 0.599),
                  0.058,
                  0.044,
                  gold ? 0xffb900 : 0x1585ac,
                  F.Marble,
                  0.017,
                );
            }
          },
          this.ws.unlit,
        ),
      );
      this.fruit.push(f);
      this.shadows.push(this.prop('Fruit contact', (a) => shadowDisc(a, 0.571), this.ws.contact));
    }
    for (const i of seats) {
      this.players.push(this.prop('Running ring', (a) => hoop(a, v(), 0.574, 0.039, color[i]), this.ws.unlit));
      this.swipe.push(
        this.prop(
          'Swipe',
          (a) => {
            const line = slots(15, (j) => polar(lerp(-1.2, 1.2, j / 14), 1.011, j * 0.016));
            a.pipe(
              line,
              slots(15, (k) => 0.016 + 0.052 * Math.sin((k * PI) / 14)),
              0xffed46,
              F.Gilt,
              6,
            );
          },
          this.ws.unlit,
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Bananas) {
    this.frame(v(0, 0.776, -0.17), 19.35, 45, 0, 30);
    this.monkeys.forEach((m, k) => {
      const at = monkey(k, s.time),
        next = monkey(k, s.time + 0.064);
      m.root.position.set(at.x, 0.023 + 0.11 * Math.abs(Math.sin(s.time * 11)), at.z);
      m.root.rotation.y = Math.atan2(next.x - at.x, next.z - at.z);
      m.pose(s.time + 0.19 * k, 0.86);
    });
    s.fruit.forEach((f, k) => {
      const o = this.fruit[k],
        a = this.shadows[k];
      const ring = this.aims[k];
      o.visible = a.visible = !f.ready;
      ring.visible = !f.ready && !!f.loft;
      if (f.ready) return;
      const t = f.airtime ? f.loft / f.airtime : 0;
      const hop = t * (1 - t) * 7.93 + 0.739 * t;
      // Bring the fruit over the landing marker just before the scoop window.
      const u = Math.max(0, (f.loft - 13) / Math.max(1, f.airtime - 13));
      const x = lerp(f.x, f.from.x, u),
        z = lerp(f.z, f.from.z, u);
      o.position.set(x, 0.134 + hop + 0.077 * Math.sin(k + s.time * 3.4), z);
      o.rotation.set(
        -0.58 + 0.77 * t,
        3.11 * t + 0.262 * Math.sin(k + s.time * 2.41),
        0.12 * Math.cos(k + s.time * 3.91),
      );
      ring.position.set(f.x, 0.067, f.z);
      ring.rotation.y = s.time * 2.43;
      ring.scale.setScalar(1 + t * 0.317);
      if (f.gold && f.loft && f.loft < 47) this.ui.caption('toss' + k, v(f.x, 0.57, f.z), '6本', 'glow');
      a.position.set(x, 0.041, z);
      a.scale.setScalar(1 + 0.4 * hop);
    });
    for (const i of seats) {
      const p = s.people[i],
        r = this.players[i],
        arc = this.swipe[i];
      r.visible = s.mask[i];
      arc.visible = s.mask[i] && p.reload > 19;
      if (!s.mask[i]) continue;
      const motion: Motion = p.stun
        ? 'hit'
        : p.reload > 20
          ? 'punch'
          : Math.abs(p.vx) + Math.abs(p.vz) > 0.34
            ? 'run'
            : 'idle';
      this.actor(
        i,
        v(p.x, 0.04, p.z),
        p.face,
        motion,
        0.857,
        0.031,
        undefined,
        p.catchAt && s.frame - p.catchAt < 31 ? '空中 ＋' + p.inAir : s.scores[i] + '本',
      );
      r.position.set(p.x, 0.063, p.z);
      r.scale.setScalar(p.dash ? 1.34 : 1);
      arc.position.set(p.x, 0.576, p.z);
      arc.rotation.y = p.face;
      arc.scale.setScalar(1 + (0.54 * (34 - p.reload)) / 15);
    }
    const p = s.people[this.focus];
    this.ui.ribbon(
      p.cool ? 'ダッシュ回復' : 'ダッシュ可',
      s.fruit.some((f) => f.loft && !f.ready) ? '輪の中でキャッチ！' : '後ろから奪おう',
      1 - p.cool / 87,
    );
  }
}

export class HoneyView extends SetScene<Honey> {
  private nest: T.Mesh;
  private sole: T.Mesh;
  private pots: T.Mesh[] = [];
  private drops: T.Mesh[] = [];
  private buzz: T.Mesh[][] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 28);
    const g = new Grove(this.ws, 28),
      d = g.art;
    g.canopy(-14, -0.46, 10.52);
    g.river(0, 0, 51, 52, -0.77);
    g.waterfall(v(-6.47, -0.77, -9.55), 4.61, 8.46, true);
    g.court(0, 0, 16.16, 10.68, 0, true, 2.72);
    g.banks(-9, 7, 8.63);
    for (const side of [-1, 1]) {
      const p = v(6.93 * side, 0, -2.91);
      d.pipe(
        [offset(p, 0, -0.48), offset(p, 0, 0.88), offset(p, -side * 0.36, 4.27), offset(p, 0.29 * side, 7.39)],
        [1.04, 0.671, 0.528, 0.371],
        wood,
        F.Bark,
        9,
      );
      tuft(g.green, g.rng, offset(p, 0, 5.12), 2.27, 19);
      g.bloom(offset(p, 0, 0, 0.18), 1.65);
      g.bloom(v(7.75 * side, 0, 3.31), 1.21);
    }
    d.post(v(-6.84, 4.14, -2.91), v(6.84, 4.14, -2.91), 0.277, wood, F.Bark, 9);
    for (let j = 0; j < 13; j++) {
      const x = j - 6;
      blade(g.green, v(x, 4.27, -2.87), 0.7 * j, 0.87, 0.28, 0.35, 0.74, 0x95bd19, 5, 0.3);
    }
    this.nest = this.prop(
      'Shared honeycomb',
      (a) => {
        hive(a, v(), 2.24);
        lash(a, v(0, 3.116), 0.19, 4, 0.044);
        for (const k of [-1, 1]) a.post(v(0, 2.966), v(k * 0.736, 3.166), 0.077, hemp, F.Cord);
      },
      this.ws.gloss,
    );
    this.sole = this.prop(
      'Sole keeper',
      (a) => {
        hoop(a, v(), 0.918, 0.067, 0xffc21b);
        hoop(a, v(), 1.023, 0.038, 0xfff99f);
      },
      this.ws.unlit,
    );
    for (const i of seats) {
      const jar = this.prop(
        'Honey pot',
        (a) => {
          urn(a, v(), 0.72, color[i]);
          hoop(a, v(0, 0.95), 0.233, 0.041, 0xffb605);
        },
        this.ws.gloss,
      );
      this.pots.push(jar);
      const drops = this.prop(
        'Dripping gold',
        (a) => {
          a.oval(v(), 0.079, 0.178, 0.079, gilt, F.Gilt);
          a.oval(v(0, -0.088), 0.091, 0.086, 0.091, 0xffc327, F.Gilt);
        },
        this.ws.gloss,
      );
      this.drops.push(drops);
      this.buzz.push(
        slots(4, (k) => {
          const m = this.prop('Honey bee', bee, this.ws.gloss);
          m.scale.setScalar(k === 0 ? 0.48 : 0.347);
          return m;
        }),
      );
    }
    g.rail(v(-7.4, 0, -4.88), v(7.4, 0, -4.88), 6, 0.88);
    for (let j = 0; j < 26; j++)
      d.block(
        v((j - 12.5) * 0.587, 0.025, 2.59),
        0.574,
        0.069,
        0.277,
        j % 2 ? 0xffe399 : 0x006a68,
        F.Canvas,
        0.027,
      );
    g.seal();
  }
  protected draw(s: Honey) {
    this.frame(v(0, 1.45, 0.03), 15.68, 17.6, 0, 33);
    const speed = s.rattle ? 21 : 3.14 + s.mood * 8;
    this.nest.position.set(0, 1.027, -2.941);
    this.nest.rotation.z = (s.rattle ? 0.149 : 0.026 + 0.063 * s.mood) * Math.sin(this.time * speed);
    this.sole.visible = s.alone >= 0;
    if (s.alone >= 0) this.sole.position.set(this.lane(s.alone, 3.19), 0.089, 0.04);
    for (const i of seats) {
      const p = s.people[i],
        q = this.pots[i],
        drop = this.drops[i];
      q.visible = drop.visible = s.mask[i];
      for (const b of this.buzz[i]) b.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const x = this.lane(i, 3.19),
        t = this.time,
        flight = p.flight ? smooth(0, 32, s.frame - p.flight) : 0;
      const y = 2.08;
      const run = !p.home && p.flight > 0 && !p.stung;
      const position = v(x, 0.023, 0.04 + 3 * flight);
      const action: Motion = p.home
        ? 'cheer'
        : p.stung
          ? 'scared'
          : run
            ? 'run'
            : p.cool > 12
              ? 'item'
              : 'idle';
      const label = p.stung ? '×' : p.home ? '＋' + p.bag : (s.alone === i ? '独占！ ' : '') + p.bag + '点';
      this.actor(i, position, 0.14, action, 0.99, 0.02, undefined, label);
      const drip = 1 - p.cool / 24;
      q.position.set(x + 0.704, 0.09, position.z - 0.31);
      q.scale.setScalar(0.674 + Math.min(0.47, p.bag * 0.009));
      drop.visible = !!p.cool && !p.flight && !p.stung;
      drop.position.set((x + 0.71) * drip, y - 1.225 * drip + 3.769 * drip * (1 - drip), -1.418 + 1.159 * drip);
      drop.scale.setScalar(s.alone === i ? 1.628 : 1.256);
      this.buzz[i].forEach((b, j) => {
        const close = s.danger && !p.home ? 1 : s.mood * 0.28;
        const a = t * (4.18 + 0.28 * j) + 1.56 * j + 0.62 * i;
        b.visible = j === 0 || s.rattle || s.mood > j / 4;
        b.position.set(
          x + Math.sin(a) * (1.23 - 0.56 * close),
          2.36 - 1.17 * close + 0.58 * Math.cos(1.1 * a),
          -2.39 + close * 2.53 + 0.91 * Math.cos(a),
        );
        b.rotation.set(0.21 * Math.sin(7 * a), Math.cos(a) * 1.27, 0.31 * Math.sin(3.41 * a), 'YXZ');
      });
    }
    this.hemi.color.setHex(s.danger ? 0xffd6b6 : s.rattle ? 0xffeda4 : 0xfffff9);
    this.ui.ribbon(
      s.danger ? 'ハチの大群！' : s.rattle ? '急げ！' : 'ハチの怒り',
      s.rattle ? '逃げろ！' : s.alone >= 0 ? s.alone + 1 + 'P 独り占め ＋5' : '採るほど危険！',
      s.mood,
    );
  }
}

type Partition = { at: Point; cell: number; dir: number; outer: boolean };
export class MazeView extends SetScene<Maze> {
  private walls: Partition[] = [];
  private path: Repeater;
  private stonework: Repeater;
  private curtains: Repeater;
  private exit: T.Group;
  private door: T.Group;
  private warp: T.Mesh;
  private footprints: T.Mesh[] = [];
  private visual = new Map<number, number>();
  constructor(ctx: MiniContext) {
    super(ctx, 32, 16);
    this.ui.layer.classList.add('maze');
    const g = new Grove(this.ws, 32),
      d = g.art;
    g.canopy(-12, -1, 8.2);
    g.river(0, -3, 54, 56, -1.26);
    g.banks(-10, 7, 8.16);
    g.waterfall(v(2.83, -1.26, -7.83), 4.4, 8.88, true);
    const pool = new Clay();
    pool.block(v(0, 0.233), mazeCell + 0.09, 0.466, 0.147, 0x6e432a, F.Basalt, 0.031);
    pool.block(v(0, 0.496), mazeCell + 0.098, 0.106, 0.223, 0xfece6b, F.Gilt, 0.026);
    const template = new T.Mesh(pool.geometry(), this.ws.matte);
    template.name = 'Sliding maze walls';
    template.castShadow = template.receiveShadow = true;
    this.stonework = new Repeater(this.root, template, mazeRows * (mazeCols + 1) + mazeCols * (mazeRows + 1));
    const arrow = this.prop(
      'Memory trail',
      (a) => {
        a.post(v(0, 0.011, 0.291), v(0, 0.011, -0.27), 0.082, 0x04bc95, F.Marble, 7);
        for (const sign of [-1, 1])
          a.post(v(0, 0.011, -0.331), v(0.236 * sign, 0.011, -0.067), 0.087, 0x087860, F.Gilt, 6);
      },
      this.ws.unlit,
    );
    this.path = new Repeater(this.root, arrow, mazeRows * mazeCols);
    const blind = this.prop('Hidden passages', (a) => {
      a.block(v(0, -0.001), mazeCell - 0.007, 0.118, mazeCell - 0.007, 0x234553, F.Basalt, 0.039);
      hoop(a, v(0, 0.069, 0), 0.31, 0.011, 0x4e8183);
      a.at(new T.Matrix4().makeRotationX(-PI * 0.5), () => a.badge(v(0, 0, 0.079), 0.246, 0.032, 0x497782));
    });
    this.curtains = new Repeater(this.root, blind, mazeRows * mazeCols);
    for (let n = 0; n < mazeRows * mazeCols; n++) {
      const { x, z } = chamber(n),
        y = floorY(n);
      d.block(
        v(x, y - 0.671, z),
        mazeCell - 0.005,
        1.34,
        mazeCell - 0.005,
        (n + Math.floor(n / mazeCols)) % 2 ? 0xdbb37c : 0xe3c48d,
        F.Granite,
        0.069,
      );
      for (const dir of [
        0,
        3,
        ...(n % mazeCols === mazeCols - 1 ? [1] : []),
        ...(n >= mazeCols * (mazeRows - 1) ? [2] : []),
      ]) {
        const next = n + dx[dir] + dz[dir] * mazeCols;
        const outer =
          (dir === 0 && n < mazeCols) || (dir === 3 && n % mazeCols === 0) || dir === 1 || dir === 2;
        const at = v(
          x + dx[dir] * mazeCell * 0.5,
          outer ? y : Math.max(y, floorY(next)),
          z + dz[dir] * mazeCell * 0.5,
        );
        this.walls.push({ at, cell: n, dir, outer });
      }
    }
    this.door = this.ws.add('Secret doorway');
    this.prop(
      'Solar keyhole',
      (a) => {
        a.block(v(0, 0.649), 1.272, 1.191, 0.298, 0xff9d15, F.Gilt, 0.091);
        a.block(v(0, 0.649), 0.998, 1.052, 0.327, 0x553435, F.Basalt, 0.062);
        for (const side of [-1, 1]) {
          a.block(v(0, 0.677, 0.18 * side), 0.146, 0.48, 0.052, 0xffcf31, F.Gilt, 0.022);
          a.oval(v(0, 0.924, 0.18 * side), 0.171, 0.169, 0.049, 0xffec5f, F.Gilt, 12, 6);
        }
        a.block(v(0, 1.238), 1.444, 0.172, 0.41, 0xffcc2e, F.Gilt, 0.059);
      },
      this.ws.gloss,
      this.door,
    );
    this.ws.sprite(this.door, v(0, 0.869, 0.177), 0xffaf21, 2.14, 0.757);
    this.warp = this.prop(
      'Warp destination',
      (a) => {
        hoop(a, v(), 0.522, 0.064, 0x18dbbd);
        hoop(a, v(), 0.682, 0.024, 0xffee55);
      },
      this.ws.unlit,
    );
    this.exit = this.ws.add('Exit beacon');
    this.prop(
      'Exit marker',
      (a) => {
        hoop(a, v(), 0.604, 0.069, gilt);
        a.at(new T.Matrix4().makeRotationX(-PI * 0.5), () => a.badge(v(0, 0, 0.086), 0.506, 0.079, 0xffdb27));
      },
      this.ws.gloss,
      this.exit,
    );
    this.ws.sprite(this.exit, v(0, 0.49), 0xffda20, 2.21, 0.81);
    stream(
      this.ws,
      'Goal marker',
      {
        count: 26,
        center: v(0, 0.44),
        spread: v(0.61, 0.33, 0.601),
        velocity: v(0, 1.69),
        seconds: 1.34,
        radius: [0.046, 0.091],
        color: 0xffcd03,
        end: 0xffe188,
      },
      this.exit,
    );
    for (const i of seats)
      this.footprints.push(this.prop('Seat halo', (a) => hoop(a, v(), 0.41, 0.036, color[i]), this.ws.unlit));
    for (const side of [-1, 1]) {
      g.bloom(v(7.57 * side, 0, 4), 1.24);
      idol(d, v(7.66 * side, 0.041, -5.33), 1.41);
    }
    g.seal();
  }
  protected draw(s: Maze) {
    const recall = s.frame <= s.preview;
    const cameraBlend = smooth(s.preview - 16, s.preview + 41, s.frame);
    this.frame(v(0, 0.78, 0), 23.23 + 0.74 * (1 - cameraBlend), 60.76 + cameraBlend * 3.32, 0, 21);
    const exit = chamber(s.exit);
    this.exit.position.set(exit.x, floorY(s.exit) + 0.115, exit.z);
    this.ui.caption('goal', offset(this.exit.position, 0, 0.26, 0.94), '出口', 'glow', 'raise');
    if (this.visual.get(-1) !== s.seed) {
      this.visual.clear();
      this.visual.set(-1, s.seed);
      for (let n = s.start; n !== s.exit;) {
        const next = s.passages[n].findIndex((m) => m >= 0 && s.lengths[m] < s.lengths[n]);
        this.visual.set(n, next);
        n = s.passages[n][next];
      }
    }
    const targets = this.local.filter((i) => s.mask[i]);
    const hidden = (x: number, z: number) => {
      let distance = 100;
      for (const i of targets) {
        const p = s.people[i];
        distance = Math.min(distance, Math.hypot(p.x - x, p.z - z));
      }
      return cameraBlend * smooth(2.53, 3.68, distance);
    };
    const { from, dir, to, saved } = s.door;
    const src = chamber(from),
      dest = chamber(to);
    this.door.position.set(src.x + dx[dir] * 0.708, floorY(from), src.z + dz[dir] * 0.708);
    this.door.rotation.y = dir % 2 ? PI * 0.5 : 0;
    this.door.visible = targets.some((i) => !s.people[i].key) && hidden(src.x, src.z) < 0.52;
    this.warp.visible = this.door.visible;
    this.warp.position.set(dest.x, floorY(to) + 0.096, dest.z);
    if (this.door.visible) {
      this.ui.caption(
        'portal',
        v(src.x, floorY(from) + 0.991, src.z),
        arrows[dir] + ' 金の扉',
        'glow',
        'raise',
      );
      this.ui.mark('portal-exit', offset(this.warp.position, 0, 0.719), '＋' + saved + '歩', 'good');
    }
    for (let n = 0; n < mazeRows * mazeCols; n++) {
      const { x, z } = chamber(n),
        floor = floorY(n);
      if (recall && this.visual.has(n) && n !== from) {
        this.path.model.position.set(x, floor + 0.069, z);
        this.path.model.rotation.y = -this.visual.get(n)! * PI * 0.5;
        this.path.add();
      }
      const shade = hidden(x, z);
      if (shade > 0.01 && n !== s.exit && !(n === to && this.door.visible)) {
        this.curtains.model.position.set(x, floor + 0.037, z);
        this.curtains.model.scale.set(shade, 0.92, shade);
        this.curtains.add();
      }
    }
    this.curtains.finish();
    this.path.finish();
    for (const w of this.walls) {
      if (s.passages[w.cell][w.dir] >= 0) continue;
      const reveal = w.outer ? 1 : 1 - hidden(w.at.x, w.at.z);
      if (reveal < 0.01) continue;
      const m = this.stonework.model;
      m.position.copy(w.at);
      m.scale.y = reveal;
      m.rotation.y = w.dir % 2 ? PI / 2 : 0;
      this.stonework.add();
    }
    this.stonework.finish();
    for (const i of seats) {
      const p = s.people[i],
        marker = this.footprints[i];
      marker.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const group = s.active.filter((j) => Math.hypot(s.people[j].x - p.x, s.people[j].z - p.z) < 0.92);
      const crowded = group.length > 1;
      const offsetIndex = group.indexOf(i) - (group.length - 1) * 0.5;
      const at = v(p.x + 0.39 * offsetIndex, p.y, p.z + (crowded ? ((group.indexOf(i) % 2) - 0.5) * 0.4 : 0));
      const warp = !!p.key && p.step === p.key;
      const pose: Motion = p.finished ? 'cheer' : p.bump ? 'trip' : warp ? 'jump' : p.step ? 'run' : 'idle';
      this.actor(
        i,
        at,
        p.finished ? 0 : p.face,
        pose,
        crowded ? 0.56 : 0.718,
        p.y,
        undefined,
        recall
          ? undefined
          : p.finished
            ? '到着'
            : p.key && s.frame - p.key < 32
              ? '＋' + saved + '歩'
              : p.torch > s.frame && this.local.includes(i)
                ? arrows[s.next(i)]
                : '',
      );
      marker.position.copy(at);
      marker.position.y += 0.042;
    }
    if (recall) this.ui.mark('entrance', v(0, 0.01, 5.403), 'スタート', 'good');
    this.ui.ribbon(
      recall
        ? '出口と金の扉を覚えよう'
        : this.door.visible
          ? arrows[dir] + ' 金の扉で ' + saved + ' 歩分の近道！'
          : '出口を探そう',
      recall ? timeLeft(s.preview - s.frame) + ' 秒' : s.people[this.focus].steps + ' 歩',
      recall ? 1 - s.frame / s.preview : 1 - s.people[this.focus].best / s.par,
    );
  }
}

export class VaultView extends SetScene<Vault> {
  private readonly rows: T.Mesh[] = [];
  private readonly loot: T.Mesh[][] = [];
  private readonly lines: T.Mesh[] = [];
  private readonly warning: T.Mesh;
  private readonly marker: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 34);
    const g = new Grove(this.ws, 34),
      d = g.art;
    g.canopy(-13.2, -2.58, 10.72);
    g.river(0, -3, 55, 56, -3.19, true);
    g.waterfall(v(-4.11, -3.19, -9.16), 5.5, 10.98, true);
    g.gate(v(1.76, -1.71, -9.48), 1.64);
    g.banks(-13, 6, 8.91, () => -0.81);
    for (const side of [-1, 1])
      for (let row = 0; row < 4; row++) {
        const p = v(7.73 * side, -0.088, 2.59 - row * 2.58);
        plinth(d, p, 1.36, 1.21, 1.53, 0x8f5c32);
        if (row % 2 === 1) idol(d, offset(p, 0, 1.2), 1.02);
        else brazier(this.ws, this.root, d, g.fire, offset(p, 0, 1.17), 0.84);
        g.bloom(offset(p, 0.64 * side), 0.68);
      }
    for (let j = 0; j < 11; j++) {
      this.rows.push(
        this.prop('Fracturing vault floor', (a) => {
          for (let k = 0; k < 11; k++) {
            const x = (k - 5) * 1.284;
            a.block(
              v(x, -0.228),
              1.27,
              0.442,
              0.832,
              g.rng.pick([0xc99964, 0xe3bf8b, 0xe7bea1, 0xd9b378]),
              F.Granite,
              0.063,
            );
            if (k % 3 === 0 && j % 3 === 1) hoop(a, v(x, 0), 0.196, 0.025, 0x996330, 13);
          }
        }),
      );
    }
    g.court(0, 4.02, 14.29, 1.94, 0.024);
    d.block(v(0, 0.046, bankLine), 14.37, 0.087, 0.219, 0x048f73, F.Marble, 0.021);
    for (let k = -5; k <= 5; k++) {
      const x = k * 1.23;
      for (const sign of [-1, 1])
        d.beam(v(x + sign * 0.187, 0.061, 3.51), v(x, 0.061, 3.74), 0.099, 0.091, 0xffd816, F.Gilt, 0.014);
    }
    for (const side of [-1, 1]) chest(d, v(6.6 * side, 0.088, 4.11), 0.95);
    for (let k = 0; k < 3; k++)
      this.loot.push([this.prop('Loot ' + k, (a) => trophy(a, v(), 1, k), this.ws.gloss)]);
    this.warning = this.prop(
      'Collapse front',
      (a) => {
        for (let j = -12; j <= 12; j++)
          a.block(v(j * 0.581, 0, 0), 0.564, 0.078, 0.218, j % 2 ? 0xff2111 : 0xffbd15, F.Gilt, 0.021);
      },
      this.ws.unlit,
    );
    stream(
      this.ws,
      'Falling dust',
      {
        count: 63,
        center: v(0, 0.081, -0.24),
        spread: v(7.01, 0.162, 0.174),
        velocity: v(0, 0.935, -0.224),
        vary: v(0.396, 0.578, 0.511),
        acceleration: v(0, -1.51),
        seconds: [0.63, 1.51],
        radius: [0.206, 0.64],
        color: 0xffcb8b,
        end: 0xffefd3,
        alpha: 0.38,
        smoke: true,
        growth: 1.57,
      },
      this.warning,
    );
    for (const i of seats) {
      this.lines.push(this.prop('Target pickup', (a) => hoop(a, v(), 0.561, 0.042, color[i]), this.ws.unlit));
      this.marker.push(this.prop('Carry halo', (a) => hoop(a, v(), 0.442, 0.041, color[i]), this.ws.unlit));
    }
    g.seal();
  }
  protected draw(s: Vault) {
    const finish = smooth(10, 27, s.time);
    this.frame(v(0, 0.46, finish * 0.77), 20.56 - finish * 1.03, 49.7, 0, 32);
    const used = [0, 0, 0];
    for (const r of this.loot) for (const m of r) m.visible = false;
    for (const t of s.treasure) {
      if (t.banked || t.destroyed) continue;
      const row = this.loot[t.type],
        index = used[t.type]++;
      if (!row[index]) {
        row[index] = row[0].clone();
        this.root.add(row[index]);
      }
      const m = row[index];
      m.visible = true;
      if (t.owner >= 0) {
        const p = s.people[t.owner],
          slot = p.bag.indexOf(t.index);
        const pos = radial(v(p.x, 0.57 + 0.239 * slot, p.z), p.face + PI, 0.368);
        m.position.copy(pos);
        m.scale.setScalar(0.382);
        m.rotation.set(0, p.face, 0);
      } else {
        const fall = t.lock > 0 ? (t.lock / 51) ** 2 : 0;
        m.position.set(t.x, 0.078 + 0.056 * Math.sin(s.time * 3.73 + t.index) + fall * 2.47, t.z);
        m.rotation.y = s.time * 1.81 + t.index * 0.616;
        m.scale.setScalar(t.type === 2 ? 0.83 : 0.742);
      }
    }
    for (const i of seats) {
      const p = s.people[i],
        line = this.lines[i],
        m = this.marker[i];
      line.visible = false;
      m.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const closest = s.closest(i);
      if (closest >= 0 && this.local.includes(i)) {
        const t = s.treasure[closest];
        line.position.set(t.x, 0.059, t.z);
        line.visible = true;
        const willPair = s.bonus(i, t.type) > s.bonus(i);
        line.scale.setScalar(willPair ? 1.291 : 1);
        if (willPair) this.ui.caption('pair' + i, v(t.x, 0.816, t.z), '組 ＋18', 'glow');
      }
      m.position.set(p.x, 0.062, p.z);
      const action: Motion = p.stun
        ? 'trip'
        : p.flash && s.frame - p.flash < 19
          ? 'happy'
          : p.held && s.frame - p.held < 11
            ? 'item'
            : Math.hypot(p.vx, p.vz) > 0.1
              ? p.weight > 2
                ? 'walk'
                : 'run'
              : 'idle';
      this.actor(
        i,
        v(p.x, 0.042, p.z),
        p.face,
        action,
        0.789,
        0.041,
        undefined,
        p.stun
          ? '！'
          : p.bonus && s.frame - p.bonus < 32
            ? '組 ＋18'
            : p.weight
              ? (s.bonus(i) ? '★ ' : '') + p.weight + '/' + capacity
              : '',
      );
    }
    this.rows.forEach((m, k) => {
      const z = 2.693 - k * 0.843,
        remaining = z - s.breach,
        drop = cap(-remaining * 2.56, 0, 2);
      m.position.set(0, -drop * drop, z);
      m.rotation.x = drop * 0.87;
      m.visible = drop < 1.58;
    });
    this.warning.position.set(0, 0.048, s.breach);
    this.ui.mark('gate', v(0, 0.17, 4.37), '入口', 'good');
    const p = s.people[this.focus];
    this.ui.ribbon(
      s.prompt(this.focus),
      p.weight ? '荷物 ' + (p.worth + s.bonus(this.focus)) + '点' : '杯と金塊か宝石で ＋18',
      p.weight / capacity,
    );
  }
}
