import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, TAU, v, offset, radial, lerp, smooth, type Point } from '../../../world/mesh';
import { shadow } from '../../../world/workshop';
import { brazier, gilt, plinth, gem } from '../../../world/relics';
import { stream } from '../../../world/effects';
import { makeMonkey } from '../../../world/animals';
import { cap, dx, dz, seats, slots, timeLeft } from '../rules/base';
import {
  Stones,
  Trail,
  Pursuit,
  Pinball,
  side,
  bumpers,
  flipperHalf,
  flipperY,
  batLength,
  tableHalf,
  tableEnd,
  ballRadius,
} from '../rules/ruins';
import { color } from './overlay';
import { Repeater } from './repeat';
import { SetScene } from './set';
import { Grove, tuft } from './grove';
import { hoop, idol, wood, plinthDisc, bananas } from './props';

function floorStar(d: Clay, p: Point, r: number, c = gilt) {
  d.at(new T.Matrix4().makeRotationX(-PI * 0.5).setPosition(p), () => d.badge(v(), r, 0.074, c));
}

const size = 1.243;
const stoneFloor = (n: number) => v(((n % side) - 1.5) * size, 0, (Math.floor(n / side) - 1.5) * size);

export class StonesView extends SetScene<Stones> {
  private readonly table: T.Group[] = [];
  private readonly seal: T.Mesh[] = [];
  private readonly cubes: T.Mesh[] = [];
  private readonly walls: Repeater;
  private readonly halos: T.Mesh[] = [];
  private readonly portal: T.Sprite[] = [];
  private readonly gems: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 58, 16);
    const grove = new Grove(this.ws, 58),
      d = grove.art;
    grove.canopy(-16, -0.64, 10);
    grove.river(0, 0, 54, 51, -1.17, true);
    grove.banks(-15, 8, 8.55);
    grove.waterfall(v(0, -1.17, -10.52), 6.83, 10.7, true);
    grove.gate(v(0, -0.69, -8.81), 1.8);
    for (const s of [-1, 1]) {
      const p = v(7.39 * s, -0.81, -1.5);
      plinth(d, p, 1.74, 1.94, 2.42);
      idol(d, offset(p, 0, 1.8), 1.56);
      grove.bloom(offset(p, 0.73 * s, 1.73), 1.25);
      for (const z of [-5, 2.28]) {
        const b = offset(p, 0.48 * s, 0, z);
        plinth(d, b, 2.06, 0.97, 2.22);
        brazier(this.ws, this.root, d, grove.fire, offset(b, 0, 0.91), 0.88);
        tuft(grove.green, grove.rng, offset(b, 1.27 * s, 1.15, 0.36), 1.46, 9);
      }
    }
    this.walls = new Repeater(
      this.root,
      this.prop('Sliding-room buttress', (a) => {
        a.block(v(0, 0.27), 1.218, 0.61, 1.216, 0x39373c, F.Basalt, 0.112);
        a.block(v(0, 0.512), 1.197, 0.264, 1.197, 0x425059, F.Basalt, 0.105);
        a.block(v(0, 0.672), 0.77, 0.116, 0.77, 0x67727a, F.Limestone, 0.109);
        for (const sign of [-1, 1])
          a.beam(
            v(-0.25, 0.748, -0.25 * sign),
            v(0.25, 0.748, 0.25 * sign),
            0.078,
            0.072,
            0x222638,
            F.Basalt,
            0.017,
          );
      }),
      64,
    );
    for (const i of seats) {
      const stand = this.ws.add('Puzzle terrace');
      this.table.push(stand);
      this.prop(
        'Enamel border',
        (a) => {
          a.block(v(0, -0.63), 5.416, 0.97, 5.416, 0x83492d, F.Basalt, 0.157);
          a.block(v(0, -0.266), 5.43, 0.333, 5.43, color[i], F.Marble, 0.138);
          a.block(v(0, -0.118), 5.25, 0.119, 5.25, gilt, F.Gilt, 0.086);
          for (let n = 0; n < 16; n++)
            a.block(
              offset(stoneFloor(n), 0, -0.119),
              1.22,
              0.236,
              1.22,
              (n + Math.floor(n / 4)) % 2 ? 0xe9c786 : 0xf1d099,
              F.Granite,
              0.052,
            );
          for (const sign of [-1, 1]) {
            for (const j of [-1, 1])
              a.oval(v(2.56 * sign, 0.011, 2.56 * j), 0.131, 0.112, 0.13, gilt, F.Gilt, 9, 4);
          }
        },
        this.ws.matte,
        stand,
      );
      this.seal.push(
        this.prop(
          'Star pedestal',
          (a) => {
            a.body(
              v(),
              [
                [0, 0.556],
                [0.034, 0.53],
              ],
              0x007967,
              F.Marble,
              24,
            );
            hoop(a, v(0, 0.05), 0.527, 0.048, 0x3df7b4);
            floorStar(a, v(0, 0.063), 0.427, 0xfff57e);
          },
          this.ws.unlit,
          stand,
        ),
      );
      this.gems.push(
        this.prop(
          'Bonus sapphire',
          (a) => {
            gem(a, v(0, 0.17), 0.92, 0x049dff);
            gem(a, v(-0.098, 0.08, 0.02), 0.51, 0x20d5fc, 0, 0.631);
            hoop(a, v(), 0.342, 0.044, 0x76f3ff, 16);
          },
          this.ws.gloss,
          stand,
        ),
      );
      this.portal.push(this.ws.sprite(stand, v(), 0xfdfa52, 1.71, 0.72));
      this.cubes.push(
        this.prop(
          'Sun key',
          (a) => {
            a.block(v(0, 0.499), 1.03, 0.99, 1.036, 0xcd7016, F.Gilt, 0.116);
            a.block(v(0, 0.515), 0.916, 1.022, 0.91, 0xffc429, F.Gilt, 0.091);
            a.block(v(0, 0.54), 0.721, 1.014, 0.713, 0xce4119, F.Gilt, 0.071);
            floorStar(a, v(0, 1.061), 0.358, 0xffe53d);
            for (const sign of [-1, 1])
              a.block(v(0, 0.48, sign * 0.508), 0.92, 0.113, 0.102, 0xffc541, F.Gilt, 0.024);
          },
          this.ws.gloss,
          stand,
        ),
      );
      this.halos.push(
        this.prop('Tile marker', (a) => hoop(a, v(), 0.477, 0.045, color[i]), this.ws.unlit, stand),
      );
    }
    grove.seal();
  }
  protected draw(s: Stones) {
    const paired = s.active.length === 2;
    const compact = this.camera.aspect < 0.83;
    this.frame(
      v(0, 0.204, paired ? 0 : 0.313),
      compact ? (paired ? 13.21 : 13.98) : paired ? 15.83 : 23.76,
      paired ? 50.6 : 58.2,
      0,
      27.3,
    );
    for (const i of seats) {
      const g = this.table[i],
        j = s.active.indexOf(i);
      g.visible = j >= 0;
      if (!g.visible) continue;
      const p = s.people[i],
        r = s.rooms[p.room],
        origin = g.position;
      origin.set(
        j === 2 && s.active.length === 3 ? 0 : (j % 2 ? -1 : 1) * 3.156,
        0,
        paired ? 0 : (j < 2 ? -1 : 1) * (compact ? 3.603 : 2.845),
      );
      r.walls.forEach((wall, n) => {
        if (!wall) return;
        this.walls.model.position.copy(stoneFloor(n)).add(origin);
        this.walls.add();
      });
      const finish = !!p.cleared && s.frame - p.cleared >= 10;
      const jewel = this.gems[i],
        n = s.jewels[p.room].cell;
      jewel.visible = n >= 0 && !p.jewel;
      if (jewel.visible) {
        jewel.position.copy(stoneFloor(n)).y = 0.079 + 0.043 * Math.sin(5.5 * s.time);
        jewel.rotation.y = 1.77 * s.time;
      }
      this.seal[i].position.copy(stoneFloor(r.goal));
      this.portal[i].position.copy(this.seal[i].position);
      this.portal[i].position.y = finish ? 1.34 : 0.18;
      this.portal[i].scale.setScalar((finish ? 2.48 : 1.41) + 0.16 * Math.sin(6.45 * this.time));
      const blend = p.step ? smooth(0, 10, s.frame - p.step) : 1;
      const q = stoneFloor(p.last).lerp(stoneFloor(p.at), blend);
      q.y = p.step ? 0.116 * Math.sin(PI * blend) : 0.018;
      const rock = this.cubes[i];
      rock.position.copy(stoneFloor(p.previous)).lerp(stoneFloor(p.stone), blend);
      rock.rotation.y = finish ? 0.36 * Math.sin(8.2 * s.time) : 0;
      rock.position.y = finish ? 0.28 + 0.12 * Math.sin(8.2 * s.time) : 0.02;
      this.halos[i].position.copy(q);
      this.halos[i].position.y = 0.027;
      const action: Motion = finish
        ? 'cheer'
        : p.bump
          ? 'trip'
          : p.step
            ? p.previous !== p.stone
              ? 'punch'
              : 'run'
            : 'idle';
      this.actor(
        i,
        q.add(origin),
        finish ? 0 : Math.atan2(dx[p.facing], dz[p.facing]),
        action,
        0.696,
        0.12,
        undefined,
        finish
          ? p.jewel
            ? '宝石 ＋43！'
            : '成功！'
          : s.cost(i) < 0
            ? '戻そう'
            : p.jewel && s.frame - p.harvest < 38
              ? '宝石！'
              : '',
      );
      this.ui.mark(
        'room' + i,
        compact
          ? offset(origin, -1.928, -0.049, 2.69)
          : offset(origin, origin.x > 0 ? 3.35 : -3.35, 0.071, 0.093),
        i + 1 + 'P　' + (p.room + 1) + ' 室' + (p.jewel ? ' ◆' : ''),
        finish ? 'glow' : '',
      );
    }
    this.walls.finish();
    const p = s.people[this.focus];
    this.ui.ribbon(
      s.cost(this.focus) < 0 ? '一手戻そう' : p.cleared ? '台座に到着！' : '金の石を星へ',
      p.history.length +
        ' 手' +
        (p.jewel ? '　宝石 ＋43' : s.jewels[p.room].cell >= 0 ? '　青い宝石で＋43' : ''),
      p.wins / s.rooms.length,
    );
  }
}

const trailZ = (j: number) => 3.69 - (j + 1) * 1.276;
function sole(d: Clay, tone: number) {
  for (const sign of [-1, 1]) {
    const p = v(0.242 * sign, 0.036, 0.129 * sign);
    d.oval(p, 0.172, 0.04, 0.207, tone, F.Marble, 8, 4);
    for (let j = -1; j <= 1; j++)
      d.oval(offset(p, j * 0.139, 0, -0.244 + 0.049 * Math.abs(j)), 0.074, 0.047, 0.076, tone, F.Marble, 7, 4);
  }
}
export class TrailView extends SetScene<Trail> {
  private readonly tracks: Repeater;
  private readonly glow: T.Sprite;
  private readonly band: T.Mesh;
  private readonly pad: T.Mesh[] = [];
  private readonly guide: T.Mesh;
  constructor(ctx: MiniContext) {
    super(ctx, 59, 16);
    const grove = new Grove(this.ws, 59),
      d = grove.art;
    grove.canopy(-14, -2.13, 13);
    grove.banks(-12, 6, 7.59);
    grove.waterfall(v(-3.73, -0.99, -10.24), 4.22, 9.04, true);
    grove.river(0, 0, 49, 52, -1.54);
    grove.finishArch(v(0, 0, -7.11), 13.2, 2.63);
    d.block(v(0, -0.74, -1.56), 13.74, 1, 12.38, wood, F.Bark, 0.136);
    for (let j = -1; j < 8; j++)
      for (let lane = 0; lane < 3; lane++) {
        const p = v((lane - 1) * 4.37, 0, trailZ(j));
        d.block(offset(p, 0, -0.144), 4.347, 0.286, 1.243, (j + lane) % 2 ? 0xd4ae76 : 0xdab781, F.Sand, 0.081);
        for (const sign of [-1, 1])
          d.block(offset(p, 2.109 * sign, 0.014), 0.073, 0.027, 1.091, 0xa66427, F.Plank, 0.019);
      }
    for (const side of [-1, 1]) {
      grove.rail(v(side * 6.68, 0, -7.27), v(side * 6.68, 0, 4.66), 6, 1.03);
      for (let j = 0; j < 6; j++) {
        const p = v(side * 7.48, -0.644, -6.61 + j * 2.44);
        if (j % 2) idol(d, p, 1.16);
        else grove.bloom(offset(p, 0, 0.826), 1.35);
      }
    }
    this.tracks = new Repeater(
      this.root,
      this.prop('Glowing paw prints', (a) => sole(a, 0x003c38), this.ws.gloss),
      9,
    );
    this.glow = this.ws.sprite(this.root, v(), 0xf3d746, 2.23, 0.71);
    this.band = this.prop(
      'Next step',
      (a) => {
        for (const z of [-0.584, 0.584]) a.block(v(0, 0.033, z), 13.06, 0.062, 0.064, 0xffee67, F.Gilt, 0.034);
        for (const x of [-4.37, 0, 4.37])
          for (const sign of [-1, 1]) {
            a.beam(
              v(x + 0.34 * sign, 0.069, 0.161),
              v(x, 0.069, -0.163),
              0.108,
              0.079,
              0xfffbad,
              F.Gilt,
              0.023,
            );
          }
      },
      this.ws.unlit,
    );
    for (const i of seats)
      this.pad.push(
        this.prop(
          'Selected column',
          (a) => {
            a.block(v(0, 0.037), 0.86, 0.058, 0.986, color[i], F.Marble, 0.092);
            for (const sign of [-1, 1])
              a.beam(
                v(0.242 * sign, 0.101, 0.086),
                v(0, 0.101, -0.191),
                0.061,
                0.069,
                0xfffdf4,
                F.Marble,
                0.019,
              );
          },
          this.ws.gloss,
        ),
      );
    this.guide = this.prop(
      'Bronze tracker',
      (a) => {
        idol(a, v(), 0.667);
        for (const s of [-1, 1]) a.oval(v(0.43 * s, 0.995), 0.16, 0.147, 0.169, 0x138760, F.Petal);
      },
      this.ws.gloss,
    );
    grove.seal();
  }
  protected draw(s: Trail) {
    const watching = s.beat < s.start;
    const time = s.time;
    const u = s.playing ? smooth(s.deadline, s.period - 1, s.count) : 0;
    const travelled = cap(s.step + u, 0, s.route.length);
    const targetZ = lerp(1.42, trailZ(travelled - 1) - 1.14, smooth(35, 142, s.beat));
    this.frame(v(0, 0.466, targetZ), watching ? 19.4 : 17.98, watching ? 49.3 : 46, 0, 30);
    const early = s.playing && s.count <= s.earlyLine;
    const before = s.playing && s.count < s.deadline;
    this.glow.visible = this.guide.visible = s.shown;
    for (let j = 0; j < s.route.length; j++) {
      const active = s.shown && j === s.preview;
      if (!active && j >= s.resolved) continue;
      const at = railPoint(s.route[j], j);
      const m = this.tracks.model;
      m.position.copy(at);
      m.position.y = 0.091;
      m.scale.setScalar(active ? 1.57 : 0.78);
      this.tracks.add();
      if (active) {
        this.glow.position.copy(at).y = 0.29;
        const past = j ? railPoint(s.route[j - 1], j - 1) : railPoint(1, -1);
        const elapsed =
          j === 0 ? s.beat - 13 : s.count >= s.blink ? s.count - s.blink : s.period + s.count - s.blink;
        const t = smooth(0, 19, elapsed);
        this.guide.position.copy(past).lerp(at, t);
        this.guide.position.x += 1.04;
        this.guide.position.y += 1.12 * Math.sin(PI * t);
        this.guide.rotation.z = 0.117 * Math.sin(10 * time);
        const stage = s.playing && j > s.step ? '次' : 'ここ';
        this.ui.caption(
          'turn',
          offset(at, 0, stage === '次' ? 1.48 : 1.04, -0.16),
          stage + ' ' + ['←', '中央', '→'][s.route[j]],
          stage === '次' ? '' : 'glow',
          'pin',
        );
      }
    }
    this.tracks.finish();
    this.band.visible = s.playing;
    this.band.position.z = trailZ(s.step);
    for (const i of seats) {
      const marker = this.pad[i],
        p = s.people[i];
      marker.visible = s.mask[i] && before;
      marker.scale.setScalar(p.early ? 1.12 : 0.92);
      if (!s.mask[i]) continue;
      const shift = this.lane(i, 0.977);
      const here = railPoint(watching ? 1 : p.lane, Math.max(-1, s.step));
      const prev = railPoint(watching ? 1 : p.last, s.step - 1);
      marker.position.set(here.x + shift, 0.012, here.z);
      const q = watching
        ? v(shift * 2.62, 0.03, trailZ(-1))
        : s.playing
          ? prev.lerp(here, u).add(v(shift, 0.843 * Math.sin(PI * u), 0))
          : railPoint(p.lane, s.route.length - 1).add(v(shift, 0, 0));
      const miss = p.miss && s.frame - p.miss < 27;
      const pose: Motion = miss
        ? 'trip'
        : u
          ? 'jump'
          : p.lastWin && s.frame - p.lastWin < 23
            ? 'happy'
            : 'idle';
      this.actor(
        i,
        q,
        s.playing ? PI : 0,
        pose,
        watching ? 0.851 : 0.746,
        0.044,
        undefined,
        watching
          ? ''
          : miss
            ? '×'
            : p.lastWin && s.frame - p.lastWin < 25
              ? '＋' + p.earned
              : before
                ? ['←', '中央', '→'][p.lane] + (p.early ? ' ★' : '')
                : p.combo
                  ? p.combo + '連'
                  : '',
      );
    }
    const p = s.people[this.focus];
    this.ui.ribbon(
      watching
        ? '足あとを追おう！'
        : early
          ? '今の列を選ぼう'
          : before
            ? '着地までキープ！'
            : s.playing
              ? '着地！'
              : '到着！',
      watching
        ? timeLeft(s.start - s.beat) + ' 秒'
        : s.playing
          ? s.step + 1 + ' / ' + s.route.length + (early ? '　早取り' : '')
          : p.correct + ' 歩成功',
      watching ? s.beat / s.start : s.playing ? 1 - s.count / s.deadline : 1,
    );
  }
}
function railPoint(lane: number, step: number) {
  return v((lane - 1) * 4.37, 0.045, trailZ(step));
}

const chaseSlot = (n: number) => v((n - 2) * 2.482, 1.111, -1.17);
export class PursuitView extends SetScene<Pursuit> {
  private readonly king = makeMonkey();
  private readonly crown: T.Group;
  private readonly markers: T.Mesh[] = [];
  private readonly shade: T.Mesh;
  private readonly beam: T.Mesh;
  private readonly rings: T.Mesh[] = [];
  private readonly nets: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 62);
    const grove = new Grove(this.ws, 62),
      d = grove.art;
    grove.canopy(-13, 0.03, 10.08);
    grove.river(0, -0.46, 44, 36, -0.891);
    grove.waterfall(v(-5.08, -0.6, -9.54), 4.59, 9.38, true);
    grove.waterfall(v(5.82, -0.62, -9.93), 3.161, 8.98);
    grove.banks(-9, 6, 9.07);
    grove.court(0, -1.15, 15.35, 5.36, 0.987, true);
    grove.court(0, 3.02, 13.4, 2.93, 0.035);
    grove.rail(v(-7.22, 1.01, -3.61), v(7.22, 1.01, -3.61), 7, 1.52, true);
    for (const side of [-1, 1]) {
      const q = v(6.86 * side, 0.937, -2.61);
      idol(d, q, 1.617);
      bananas(grove.gold, offset(q, 0, 0.113, 1.17), 1.04);
      grove.bloom(offset(q, 0.439 * side, 0.104, 0.487), 1.41);
      grove.bloom(v(6.41 * side, 0.11, 1.964), 0.54);
    }
    for (const j of [0, 1, 2, 3, 4]) {
      const at = chaseSlot(j);
      plinthDisc(d, at, 1.023, 0x943923);
      floorStar(grove.gold, offset(at, 0, 0.024), 0.49);
      for (let k = -1; k <= 1; k++)
        d.block(v(at.x + k * 0.14, 0.978, 0.845), 0.079, 0.09, 1.3, 0xcfa369, F.Gilt, 0.019);
      this.rings.push(
        this.prop(
          'Landing signal',
          (a) => {
            hoop(a, v(), 0.963, 0.067, 0xffffff);
            hoop(a, v(), 0.782, 0.026, 0xffff92);
            floorStar(a, v(0, 0.027), 0.49, 0xfffcca);
          },
          this.ws.unlit.clone(),
        ),
      );
    }
    this.root.add(this.king.root);
    this.shade = this.prop('Monkey shadow', (a) => shadow(a, v(), 0.67, 0.481), this.ws.contact);
    this.beam = this.prop('Landing countdown', (a) => hoop(a, v(), 1, 0.046, 0xfffbaf), this.ws.unlit);
    for (const i of seats) {
      this.markers.push(
        this.prop(
          'Team footlight',
          (a) => {
            hoop(a, v(), 0.487, 0.055, color[i]);
            hoop(a, v(), 0.56, 0.02, 0xffffff);
          },
          this.ws.unlit,
        ),
      );
      this.nets.push(
        this.prop(
          'Crown catch net',
          (a) => {
            a.post(v(), v(0, 0, -0.84), 0.046, 0xce8040, F.Timber, 9);
            a.post(v(), v(0, 0, -0.271), 0.065, color[i], F.Marble, 9);
            const ring = v(0, 0.009, -1.375);
            hoop(a, ring, 0.583, 0.043, color[i]);
            hoop(a, offset(ring, 0, 0.035), 0.557, 0.018, 0xfff5cc);
            for (let j = 0; j < 10; j++) {
              const p = radial(ring, (j * TAU) / 10, 0.57),
                q = radial(ring, ((j + 0.45) * TAU) / 10, 0.372, -0.364);
              a.post(p, q, 0.013, 0xfff8d6, F.Marble, 5);
              a.post(q, offset(ring, 0, -0.655), 0.011, 0xfff8d6, F.Marble, 5);
            }
            for (let k = 1; k < 4; k++)
              hoop(a, offset(ring, 0, -k * 0.154), 0.584 - 0.095 * k, 0.012, 0xfff9e4, 12);
          },
          this.ws.gloss,
        ),
      );
    }
    this.crown = this.ws.add('Banana crown');
    this.prop(
      'Royal branches',
      (a) => {
        a.body(
          v(),
          [
            [0, 0.39],
            [0.083, 0.429],
            [0.194, 0.429],
          ],
          0xffb319,
          F.Gilt,
          16,
        );
        for (let k = 0; k < 8; k++) {
          const p = radial(v(), (k * TAU) / 8, 0.36, 0.11),
            top = radial(v(), (k * TAU) / 8, 0.462, 0.447 + 0.074 * (k % 2));
          a.post(p, top, 0.144, gilt, F.Gilt, 6, 0.017);
          a.oval(top, 0.069, 0.077, 0.071, k % 2 ? 0xe92820 : 0x06dfbd, F.Marble);
        }
        a.badge(v(0, 0.195, 0.456), 0.18, 0.067, 0xffffff);
      },
      this.ws.gloss,
      this.crown,
    );
    this.ws.sprite(this.crown, v(0, 0.241, 0.18), 0xffcb0a, 2.52, 0.78);
    stream(
      this.ws,
      'The winning monkey',
      {
        count: 21,
        center: v(),
        spread: v(0.432, 0.02, 0.23),
        velocity: v(0.02, 1.52),
        seconds: 0.761,
        vary: v(0.72, 0.212, 0.136),
        radius: [0.042, 0.081],
        color: 0xffff5a,
        end: 0xffe274,
      },
      this.crown,
    );
    grove.seal();
  }
  protected draw(s: Pursuit) {
    this.frame(v(0, 1.82, -0.183), 16.95, 20.1, 0, 31.28);
    const t = s.progress,
      h = Math.sin(PI * t),
      from = s.position,
      to = s.landingSlot;
    const q = chaseSlot(from).lerp(chaseSlot(to), smooth(0, 1, t));
    q.z += 0.64 * h;
    q.y += h * 1.327 + 0.036 * Math.sin(this.time * 8.7);
    const king = this.king;
    king.root.position.copy(q);
    king.root.rotation.y = h * Math.sign(to - from) * 1.11;
    king.root.scale.setScalar(0.742);
    king.pose(s.time, s.motion ? Math.max(0.082, h) : 0.153);
    this.shade.position.copy(q);
    this.shade.position.y = 1.156;
    this.shade.scale.setScalar(1 - 0.33 * h);
    this.crown.position.copy(q).y += 1.982;
    this.crown.scale.setScalar(1.184 + 0.061 * Math.sin(5 * this.time));
    this.crown.rotation.y = 0.183 * Math.sin(4 * this.time);
    const window = s.cueValue > 0;
    const perfect = s.cueValue === 20;
    const lit = s.motion && t > 0.255;
    for (let k = 0; k < 5; k++) {
      const slot = chaseSlot(k),
        ring = this.rings[k],
        selected = lit && k === to;
      ring.visible = selected;
      ring.position.copy(slot).y += 0.031;
      (ring.material as T.MeshBasicMaterial).color.setHex(perfect ? 0xffc01a : window ? 0x32ff97 : 0x51dfff);
      const lamp = selected ? (perfect ? 'glow' : window ? 'good' : '') : '';
      this.ui.mark('number' + k, v(slot.x - 0.84, 1.226, -1.88), String(k + 1), lamp);
    }
    this.beam.position.copy(chaseSlot(to)).y += 0.069;
    this.beam.visible = lit && t < 1;
    this.beam.scale.setScalar(0.948 + 0.877 * (1 - t));
    for (const i of seats) {
      const p = s.people[i],
        marker = this.markers[i],
        net = this.nets[i];
      marker.visible = s.mask[i];
      net.visible = marker.visible && !!p.cast && s.frame - p.cast < 25;
      if (!s.mask[i]) continue;
      const group = s.active.filter((j) => s.people[j].slot === p.slot);
      const lane = group.indexOf(i) - (group.length - 1) * 0.5;
      const u = p.move ? smooth(0, 8, s.frame - p.move) : 1;
      const at = chaseSlot(p.previous).lerp(chaseSlot(p.slot), u);
      at.x += lane * 1.154 - Math.sign(at.x) * Math.max(0, (Math.abs(at.x) - 4) * 0.612);
      at.y = 0.059;
      at.z = 3.073 + (group.indexOf(i) % 2 ? 0.357 : -0.217);
      const shot = p.cast ? s.frame - p.cast : -1;
      const swing = shot >= 0 && shot < 19 ? Math.sin((PI * shot) / 19) : 0;
      const motion: Motion = p.lock ? (p.reward ? 'happy' : 'sad') : swing ? 'punch' : u < 1 ? 'run' : 'idle';
      const verdict = p.feedback && s.frame - p.feedback < 24;
      const toast = verdict ? (p.points ? '＋' + p.points : '×') : p.cast ? '網！' : String(p.slot + 1);
      marker.position.copy(at).y += 0.026;
      const size = group.length < 3 ? 0.914 : 0.798;
      marker.scale.setScalar(size);
      this.actor(
        i,
        at,
        u < 1 ? Math.sign(p.slot - p.previous) * 1.37 : swing ? 2.82 : -0.173 * lane,
        motion,
        size,
        0.055,
        undefined,
        toast,
      );
      if (net.visible) {
        net.position.copy(at).add(v(0.28, 0.764 + swing * 0.445, -0.255));
        net.rotation.set(0.811 - 0.663 * swing, 0.165 * lane, -0.145);
        net.scale.setScalar(0.877 + 0.36 * swing);
      }
    }
    const leader = s.people[this.focus];
    const just = leader.feedback && s.frame - leader.feedback < 24;
    const early = leader.cast && leader.cast < s.frame - s.hop + s.open;
    const title = s.answered
      ? '追跡完了！'
      : !s.motion
        ? '王冠ザルを追おう！'
        : just
          ? leader.points === 20
            ? 'ぴったり！ ＋20'
            : leader.points
              ? 'キャッチ！ ＋12'
              : '次を狙おう！'
          : leader.cast
            ? early
              ? '早すぎた！'
              : '網を張ったよ！'
            : perfect
              ? '今！ ＋20'
              : window
                ? '網を張ろう！'
                : s.hop > s.landing
                  ? '次のジャンプ！'
                  : '左右で先回り';
    this.ui.ribbon(
      title,
      s.motion
        ? s.step + 1 + ' / ' + s.chase.swaps.length
        : s.answered
          ? s.people[this.focus].correct + ' 回成功'
          : '着地で網を張る',
      s.motion ? Math.min(1, s.hop / s.landing) : undefined,
    );
  }
}

const tableX = 4.994;
const tableZ = (height: number) => tableEnd * 0.5 - height;
function buildTable(d: Clay, i: number) {
  const width = tableHalf * 2,
    height = tableEnd;
  const border = 0xf2bb55;
  d.block(v(0, -0.612), width + 0.266, 0.986, height + 0.24, 0x613a27, F.Basalt, 0.204);
  d.block(v(0, -0.256), width + 0.253, 0.312, height + 0.229, border, F.Gilt, 0.167);
  d.block(v(0, -0.118), width + 0.113, 0.236, height + 0.09, 0x104958, F.Marble, 0.127);
  d.block(v(0, -0.045), width - 0.13, 0.088, height - 0.23, 0x173842, F.Marble, 0.047);
  for (let k = 0; k < 2; k++) {
    const q = k ? 1 : -1;
    d.block(v(q * (tableHalf + 0.06), 0.087), 0.173, 0.337, height + 0.237, border, F.Gilt, 0.056);
    d.block(v(q * (tableHalf + 0.06), 0.268), 0.149, 0.115, height + 0.089, color[i], F.Marble, 0.032);
    for (let j = 0; j < 10; j++) {
      const at = v(q * (tableHalf - 0.244), 0.015, tableZ(2.197 + 0.532 * j));
      d.oval(at, 0.057, 0.048, 0.057, j % 2 ? 0xffcc04 : 0x0ebfaf, F.Gilt, 7, 3);
    }
    const bottom = v(q * flipperHalf, 0.164, tableZ(flipperY));
    const top = offset(bottom, 0.876 * q, 0, -0.873);
    d.post(bottom, top, 0.132, 0xf3b14c, F.Gilt, 7);
    d.post(offset(bottom, 0, 0.113), offset(top, 0, 0.113), 0.067, 0xffe487, F.Gilt, 7);
    d.body(
      bottom,
      [
        [-0.1, 0.239],
        [0.214, 0.24],
        [0.286, 0.176],
      ],
      border,
      F.Gilt,
      12,
    );
    d.body(
      bottom,
      [
        [0.247, 0.15],
        [0.303, 0.122],
      ],
      color[i],
      F.Marble,
      12,
    );
    for (let j = 0; j < 3; j++) {
      const p = v(q * (0.184 + j * 0.284), 0.021, tableZ(0.066));
      d.beam(p, offset(p, 0.117 * q, 0, -0.163), 0.05, 0.043, 0xff6e21, F.Marble, 0.01);
      d.beam(p, offset(p, -0.117 * q, 0, -0.163), 0.05, 0.043, 0xff6e21, F.Marble, 0.01);
    }
  }
  d.block(v(0, 0.105, -height * 0.5), width + 0.284, 0.323, 0.13, border, F.Gilt, 0.058);
  for (const n of [0, 1, 2]) {
    hoop(d, v(0, 0.008, tableZ(2.644)), 0.341 + 0.246 * n, 0.011, n === 1 ? 0xffab13 : 0x33a4b2);
  }
  floorStar(d, v(0, 0.016, tableZ(2.644)), 0.523, color[i]);
  for (let j = 0; j < 8; j++) {
    const p = v(0, 0.016, tableZ(2.644));
    d.beam(
      radial(p, j * PI * 0.25, 0.81),
      radial(p, j * PI * 0.25, 1.023),
      0.025,
      0.026,
      0xffbc34,
      F.Gilt,
      0.006,
    );
  }
  for (const b of bumpers) {
    const t = v(b.x, 0, tableZ(b.y));
    hoop(d, offset(t, 0, 0.04), b.r + 0.179, 0.036, 0x0f797d, 16);
    d.body(
      t,
      [
        [0, b.r + 0.119],
        [0.136, b.r + 0.068],
        [0.173, b.r],
      ],
      0xbf7f39,
      F.Gilt,
      16,
    );
  }
}
export class PinballView extends SetScene<Pinball> {
  private tables: T.Group[] = [];
  private landings: T.Mesh[] = [];
  private bats: T.Mesh[][] = [];
  private balls: T.Mesh[] = [];
  private sparks: T.Sprite[] = [];
  private posts: T.Mesh[][] = [];
  private flags: T.Sprite[] = [];
  private tails: T.Mesh[][] = [];
  private colors = [new T.Color(0x336d94), new T.Color(0xffc123), new T.Color(0x02f4b1)];
  private lights: T.Mesh[][] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 64, 18);
    this.ui.layer.classList.add('pinball');
    const g = new Grove(this.ws, 64),
      d = g.art;
    g.canopy(-13, -1, 8);
    g.river(0, 0, 52, 43, -1.45);
    g.waterfall(v(0, -1.44, -10.8), 9.12, 10.05, true);
    g.banks(-11, 7, 10.62);
    g.court(0, 4.77, 20.57, 2.17, -0.397);
    for (const k of [-2, -1, 0, 1, 2]) {
      const p = v(k * 4.891, -0.791, -5.445);
      plinth(d, p, 1.739, 1.67, 1.9);
      if (k % 2 === 0) idol(d, offset(p, 0, 1.627), 1.526);
      else brazier(this.ws, this.root, d, g.fire, offset(p, 0, 1.67), 1.06);
      g.bloom(offset(p, k < 0 ? -0.91 : 1.1, 0.45, 0.338), 1.03);
    }
    for (const i of seats) {
      const table = this.ws.add('Flipper altar');
      this.tables.push(table);
      table.rotation.x = 0.077;
      this.landings.push(
        this.prop('Player ledge', (a) => {
          a.block(v(0, -0.792), 4.976, 0.749, 2.072, 0x86512f, F.Basalt, 0.132);
          a.block(v(0, -0.562), 4.989, 0.129, 2.147, color[i], F.Marble, 0.081);
          for (let k = 0; k < 3; k++)
            a.block(v((k - 1) * 1.647, -0.458), 1.62, 0.212, 2.036, 0xe2bf83, F.Granite, 0.051);
        }),
      );
      this.prop('Polished pinball cabinet', (a) => buildTable(a, i), this.ws.gloss, table);
      this.bats.push(
        [0, 1].map(() =>
          this.prop(
            'Enamel flipper',
            (a) => {
              a.block(v(batLength * 0.497, 0.154), batLength + 0.05, 0.181, 0.21, color[i], F.Marble, 0.072);
              a.block(v(batLength * 0.497, 0.246), batLength * 0.89, 0.044, 0.127, 0xfffbce, F.Gilt, 0.02);
              a.oval(v(batLength, 0.141), 0.107, 0.086, 0.106, color[i], F.Marble, 9, 4);
            },
            this.ws.gloss.clone(),
            table,
          ),
        ),
      );
      this.lights.push(
        bumpers.map((b, k) =>
          this.prop(
            'Carved seal ' + k,
            (a) => {
              hoop(a, v(b.x, 0.074, tableZ(b.y)), b.r + 0.142, 0.049, 0xccff81, 16);
              floorStar(a, v(b.x, 0.51, tableZ(b.y)), b.r * 0.833, 0xf5ffbe);
            },
            this.ws.unlit,
            table,
          ),
        ),
      );
      this.posts.push(
        bumpers.map((b, k) => {
          const m = this.ws.gloss.clone();
          m.roughness = 0.266;
          m.emissive.setHex(0x4fbdff);
          return this.prop(
            'Sun bumper ' + k,
            (a) => {
              a.body(
                v(),
                [
                  [0, b.r * 0.9],
                  [0.16, b.r],
                  [0.22, b.r * 1.11],
                  [0.3, b.r],
                ],
                0xffffff,
                F.Marble,
                18,
              );
              hoop(a, v(0, 0.293), b.r * 0.895, 0.029, 0xffffff, 17);
              floorStar(a, v(0, 0.322), b.r * 0.711, 0xfff894);
            },
            m,
            table,
          );
        }),
      );
      this.balls.push(
        this.prop(
          'Sun sphere',
          (a) => {
            a.oval(v(), ballRadius, ballRadius, ballRadius, 0xfffdfa, F.Marble, 20, 10);
          },
          this.ws.gloss,
          table,
        ),
      );
      this.sparks.push(this.ws.sprite(table, v(), 0x96f1ff, 0.747, 0.77));
      this.flags.push(this.ws.sprite(table, v(), 0xffc933, 1.421, 0.802));
      this.tails.push(
        slots(4, (k) =>
          this.prop(
            'Ball trail',
            (a) => {
              a.oval(v(), 0.119 - 0.019 * k, 0.032, 0.113 - 0.021 * k, 0x5ed7ff, F.Gilt, 7, 4);
            },
            this.ws.unlit,
            table,
          ),
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Pinball) {
    const count = s.active.length;
    const compact = this.camera.aspect < 0.713,
      stacked = compact && count > 2;
    if (compact) this.frame(v(0, 0.337, stacked ? 5.927 : 0.471), stacked ? 12.884 : 11.752, 57.39, 0, 23.4);
    else this.frame(v(0, 0.337, 0.23), count === 4 ? 22.19 : count === 3 ? 19.95 : 18.93, 51.36, 0, 23.4);
    for (const i of seats) {
      const p = s.people[i],
        table = this.tables[i],
        ledge = this.landings[i],
        j = s.active.indexOf(i);
      ledge.visible = stacked && j >= 2;
      table.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const z = ledge.visible ? 10.197 : 0;
      const x = stacked ? (j === 2 && count === 3 ? 0 : ((j % 2) - 0.5) * tableX) : this.lane(i, tableX);
      table.position.set(x, 0.217, z);
      ledge.position.set(x, 0, 4.69 + z);
      const serving = p.launch > s.frame;
      for (let j = 0; j < bumpers.length; j++) {
        const b = bumpers[j],
          m = this.posts[i][j];
        const light = 1 - smooth(0, 13, s.frame - p.last[j]);
        m.position.set(b.x, 0.145, tableZ(b.y));
        m.scale.y = 1 + light * 0.53;
        const mat = m.material as T.MeshStandardMaterial;
        const lit = !!(p.lit & (1 << j));
        this.lights[i][j].visible = lit || (!!p.full && s.frame - p.full < 20);
        mat.color.copy(this.colors[s.gold === j ? 1 : lit ? 2 : 0]);
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity = 0.116 + light * 2.72 + (s.gold === j ? 0.27 : 0);
        if (s.gold === j) this.flags[i].position.copy(m.position).y += 0.396;
      }
      for (const j of [0, 1]) {
        const bat = this.bats[i][j],
          sign = j ? 1 : -1;
        bat.position.set(flipperHalf * sign, 0.009, tableZ(flipperY));
        bat.rotation.y = j === 1 ? PI - p.angle[j] : p.angle[j];
        const paint = bat.material as T.MeshStandardMaterial;
        const charge = cap(1 - (p.spring[j] - s.frame) / 42, 0, 1);
        paint.color.setScalar(0.35 + 0.65 * charge);
        paint.emissive.setHex(0xffc441);
        paint.emissiveIntensity = charge === 1 ? 0.39 : 0;
      }
      const ball = this.balls[i];
      ball.position.set(p.x, ballRadius + 0.017, tableZ(p.y));
      const spark = this.sparks[i];
      spark.position.copy(ball.position);
      spark.scale.setScalar(serving ? 1.2 + 0.44 * Math.sin(21 * s.time) : 0.64);
      this.tails[i].forEach((m, j) => {
        m.visible = !serving;
        const t = (j + 1) * 0.016;
        m.position.set(p.x - t * p.vx, 0.136, tableZ(p.y - t * p.vy));
      });
      const strike = !!p.deflect && s.frame - p.deflect < 11;
      const fresh = !!p.flash && s.frame - p.flash < 11;
      if (p.flash && s.frame - p.flash < 23) {
        const post = bumpers[p.number],
          rise = (s.frame - p.flash) / 23;
        this.ui.mark(
          'bonus' + i,
          // Top hits float beside the pillar, below the fixed score plaque.
          v(x + post.x, 0.52 + rise * 0.473, z + tableZ(post.y) + (post.y > 6 ? 0.737 : 0)),
          '＋' + p.award,
          p.award >= 12 ? 'glow' : '',
        );
      }
      this.actor(
        i,
        v(x, -0.348, 4.606 + z),
        0,
        serving ? 'idle' : strike ? 'punch' : fresh ? 'happy' : 'ride',
        0.854,
        -0.354,
      );
      const lights = bumpers.filter((_, k) => p.lit & (1 << k)).length;
      const all = !!p.full && s.frame - p.full < 43;
      this.ui.mark(
        'score' + i,
        v(x, 0.421, -3.86 + z),
        i + 1 + 'P　' + s.scores[i] + '点',
        fresh ? 'glow' : '',
      );
      this.ui.mark(
        'lamps' + i,
        v(x, 0.175, tableZ(2.593) + z),
        all ? '全点灯 ＋48' : lights + '/5',
        all ? 'glow' : lights ? 'good' : '',
      );
      if (serving || (p.y < 2.262 && p.vy < 0)) {
        const sign = p.x >= 0 ? 1 : -1;
        const ready = s.frame >= p.spring[sign > 0 ? 1 : 0];
        this.ui.mark(
          'press' + i,
          v(x + 1.66 * sign, 0.416, tableZ(0.411) + z),
          ready ? (sign < 0 ? '左' : '右') : 'ため中',
          !ready ? 'danger' : serving ? '' : 'glow',
        );
      }
    }
    const p = s.people[this.focus];
    const hot = p.clean && s.frame - p.clean < 25;
    this.ui.ribbon(
      hot ? 'ナイスショット！' : p.launch > s.frame ? '左右で打ち返そう！' : '光る側で強打！',
      '全点灯で＋48点',
    );
  }
}
