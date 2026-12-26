import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  dark,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  axisZ,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Sand } from '../rules/sand';
import { Tide } from '../rules/tide';
import { buoy } from './rides';
import { palm, bush, hibiscus } from '../../feature/stage/island';

function heap(b: Batch) {
  // Mounded sand, textured in overlapping scoops. A ring of shell fragments sits at the wet edge.
  const point = (u: number, w: number) => {
    const a = u * tau;
    const r =
      ((1 - w) ** 0.83 * 1.016 + 0.037) *
      (1 + 0.044 * Math.cos(7 * a + 4 * w) + 0.026 * Math.cos(18 * a - 6 * w) - 0.03 * Math.sin(3 * a + w));
    return v(
      Math.sin(a) * r + 0.062 * w,
      Math.min(1, w + 0.016 * Math.cos(9 * a + 8 * w) * Math.sin(Math.PI * w)),
      Math.cos(a) * r,
    );
  };
  b.grid(46, 24, 0xffbf71, Skin.Sand, point, (u, w) => 0.841 + 0.274 * w + 0.037 * Math.cos(42 * u - 8 * w));
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 4; j++) {
      b.grid(10, 3, k % 2 ? 0xffc57b : 0xffc980, Skin.Sand, (u, w) => {
        const s = 0.124 + k * 0.207 + 0.076 * w + 0.074 * Math.sin(3.14 * u);
        const p = point((j + u + 0.516 * k) * 0.243, s);
        const bulge = 0.073 * Math.sin(u * Math.PI) * Math.sin(w * Math.PI);
        p.x *= 1 + bulge;
        p.z *= 1 + bulge;
        return p;
      });
    }
  b.ball(v(0.061, 0.931, 0), 0.206, 0.068, 0.18, 0xfec17a, Skin.Sand, 16, 7);
  for (let k = 0; k < 22; k++) {
    const a = k * 2.399,
      r = 0.87 + 0.146 * Math.sin(k * 9.89);
    b.ball(v(Math.cos(a) * r, 0.016, Math.sin(a) * r), 0.159, 0.069, 0.124, 0xfdb564, Skin.Sand, 7, 5);
  }
}
function sandMarker(b: Batch, tint: number) {
  b.box(v(0, 0.931, 0), 0.107, 1.862, 0.072, 0x865128, Skin.Wood, 0.014);
  b.box(v(0, 0.922, 0.045), 0.078, 1.844, 0.017, 0xffdb7c, Skin.Plain, 0.006);
  for (let k = 0; k < 37; k++) {
    const major = k % 4 === 0;
    b.box(
      v(major ? -0.042 : 0, k * 0.05, 0.059),
      major ? 0.134 : 0.046,
      major ? 0.026 : 0.017,
      0.012,
      major ? tint : ink,
      Skin.Plain,
    );
  }
  b.ball(v(0, 1.891, 0), 0.075, 0.075, 0.075, brass, Skin.Steel);
  b.seal(v(0.009, 2.029, 0.044), 0.128, 5, axisX, axisY, tint);
}
function bucket(b: Batch, tint: number) {
  b.rod(v(0, 0.057, 0), v(0, 0.376, 0), 0.168, tint, Skin.Plain, 19, 0.224);
  b.ring(v(0, 0.38, 0), 0.213, 0.026, cream, Skin.Plain, 19);
  b.ball(v(0, 0.377, 0), 0.204, 0.067, 0.204, 0xffcf77, Skin.Sand);
  b.sweep(
    Array.from({ length: 15 }, (_, i) =>
      v(
        Math.cos((i * Math.PI) / 14) * 0.235,
        0.284 - 0.146 * Math.sin((i * Math.PI) / 14),
        0.211 * Math.sin((i * Math.PI) / 14),
      ),
    ),
    0.017,
    brass,
    Skin.Steel,
  );
  b.seal(v(0, 0.239, 0.223), 0.099, 5);
}
export function spade(b: Batch, tint: number) {
  b.rod(v(), v(0, -0.316, 0.026), 0.032, 0xc17a34, Skin.Wood);
  b.grid(10, 5, tint, Skin.Plain, (u, w) =>
    v((u - 0.5) * 0.246 * (1 - 0.41 * w), -0.261 - 0.217 * w, 0.075 + 0.13 * w + 0.046 * Math.sin(Math.PI * u)),
  );
  b.ring(v(0, 0.069, 0), 0.067, 0.021, cream, Skin.Plain, 14, axisZ);
}
export class SandView extends BeachStage<Sand> {
  private readonly piles = set4(() => this.part(heap));
  private readonly station = set4((i) =>
    this.part((b) => {
      sandMarker(b, paint[i]);
      const n = b.size;
      bucket(b, paint[i]);
      b.deform((p) => p.add(v(-2.348, 0, 0.065)), n);
      b.rod(v(-2.778, 0.017, 0.781), v(-0.051, 0.017, 0.781), 0.031, paint[i], Skin.Rope);
      for (let j = 0; j < 4; j++) {
        const n = b.size;
        b.seal(v(), 0.083 + 0.061 * (j % 2), 5, axisX, axisZ, j % 2 ? 0xff6222 : cream);
        b.deform((p) => p.add(v(-2.36 + 0.64 * j, 0.033, 0.871 + 0.351 * Math.cos(j * 4.97))), n);
      }
    }),
  );
  private readonly target = this.repeats(
    4,
    (b) => {
      b.box(v(-0.053, 0, 0), 0.307, 0.063, 0.135, brass, Skin.Steel, 0.016);
      b.tri(v(-0.431, 0, 0.061), v(-0.183, -0.103, 0.061), v(-0.183, 0.103, 0.061), 0xe22a18, Skin.Melt);
      for (let k = 0; k < 10; k++)
        b.rod(v(-0.44 - k * 0.148, 0, 0), v(-0.541 - k * 0.148, 0, 0), 0.019, 0xfff489, Skin.Melt, 6);
    },
    false,
  );
  private readonly forecast = this.repeats(
    4,
    (b) => {
      b.box(v(-0.106, 0, 0), 0.318, 0.066, 0.106, 0x007dff, Skin.Melt, 0.02);
      for (let k = 0; k < 7; k++)
        b.rod(v(-0.36 - k * 0.152, 0, 0), v(-0.467 - k * 0.152, 0, 0), 0.022, 0x0affff, Skin.Melt, 6);
    },
    false,
  );
  private readonly wash = this.part(
    (b) => {
      const ripple = (x: number) => 0.149 * Math.sin(2.3 * x) + 0.079 * Math.cos(x * 4.1);
      b.grid(
        62,
        10,
        0x17b8d2,
        Skin.Plain,
        (u, w) => {
          const x = (u - 0.5) * 16;
          return v(x, -0.036 + 0.128 * Math.sin(Math.PI * w), ripple(x) + 1.16 - w * 1.8);
        },
        (u, w) => 0.76 + w * 0.48 + 0.05 * Math.sin(73 * u),
      );
      for (let n = 0; n < 80; n++) {
        const x = (n - 39.5) * 0.197;
        const dz = ripple(x);
        b.ball(v(x, 0.021, dz - 0.586), 0.189, 0.041, 0.112, 0xe6ffff, Skin.Plain, 7, 4);
        b.ball(
          v(x + 0.039, 0.086, dz - 0.39 + 0.117 * Math.sin(x * 7.19)),
          0.053,
          0.022,
          0.037,
          0xadffff,
          Skin.Plain,
          6,
          4,
        );
        if (n % 4 === 1)
          b.ball(
            v(x + 0.037, 0.093, dz + 0.335 * Math.sin(x * 5.62)),
            0.134,
            0.018,
            0.023,
            0x99ffff,
            Skin.Plain,
            6,
            4,
          );
      }
    },
    false,
    false,
  );
  private readonly tools = set4((i) => ({
    shovel: this.part((b) => spade(b, paint[i])),
    hand: this.actors[i].hero.root.getObjectByName('LHand')!,
  }));
  constructor(ctx: MiniContext) {
    super(ctx, 7, 'beach');
  }
  protected renderGame(s: Sand) {
    this.frameView(11.726, 3.237, 1.072, 0, 0.028, 35.5);
    this.target.clear();
    this.forecast.clear();
    const gap = s.phase - s.wave;
    this.wash.visible = gap >= -50 && gap <= 30;
    this.wash.position.z = -0.653 + Math.abs(gap) * (gap < 0 ? 0.128 : 0.203);
    for (const i of seats) {
      const p = s.crew[i],
        heap = this.piles[i],
        ruler = this.station[i],
        kit = this.tools[i];
      heap.visible = kit.shovel.visible = ruler.visible = s.enabled[i];
      if (!heap.visible) continue;
      const lane = s.spots[i] * 3.252,
        x = lane + 0.486;
      const h = 0.01 * p.height;
      heap.visible = h > 0.01;
      heap.position.set(x, 0, 0);
      const width = 0.347 + 0.547 * Math.sqrt(h);
      heap.scale.set(width, h, width);
      ruler.position.set(x + 0.904, 0, 0.236);
      this.target.add(x + 0.904, s.goal * 0.01, 0.39);
      if (gap < 0) this.forecast.add(x + 0.904, s.crest * 0.01, 0.391);
      if (p.hard && gap < 19) this.hud.pin('固まった', x, h + 0.29, 0.274, 'good');
      if (gap >= 0 && gap <= 40) {
        if (p.bonus) this.hud.pin('+' + p.bonus, x, h + 0.297, 0.274, 'gold');
        else if (p.lost > 0) this.hud.pin('−' + Math.round(p.lost) + 'cm', x, h + 0.306, 0.274, 'cold');
        this.spray.burst(v(x, 0.14, 0.32), gap / 60, 0.715);
      }
      const digging = Math.abs(p.rate) > 0.5,
        complete = s.phase >= s.judge;
      const action = complete ? (p.delta < 4 ? 'cheer' : 'sad') : digging ? 'open' : 'idle';
      const a = this.actor(s, i, lane - 0.754, 0.024, -0.08, 0.985, action, '-', 0.49);
      if (digging) a.hero.pose('open', (s.time * 1.889) % 0.559);
      a.label(this.labels, 1.923, complete ? '+' + p.exact : p.height.toFixed(1) + ' cm');
      kit.hand.getWorldPosition(kit.shovel.position);
      kit.shovel.visible = !complete;
      kit.shovel.rotation.set(
        digging ? -0.512 : -0.051,
        0.316,
        digging ? 0.611 + 0.702 * Math.cos(12.37 * s.time) : 0.274,
      );
      if (complete) {
        if (p.delta < 1.01) this.glitter(x, h * 0.992, 0, s.time, 0.768);
        continue;
      }
      const slump = s.phase - p.slide < 31;
      if (digging || slump)
        for (let k = 0; k < (this.hi ? 28 : 14); k++) {
          const seed = k * 0.647;
          const t = (seed + 3.45 * s.time) % 1;
          const u = p.rate > 0 && !slump ? t : 1 - t;
          const scatter = 0.065 * Math.cos(k * 4.8);
          const grainX = x + (-0.568 + scatter) * (1 - u);
          const grainY = 0.53 * (1 - u) + u * h + (0.56 + 0.337 * Math.cos(k * 3.78)) * Math.sin(u * 3.14);
          this.spray.add(grainX, grainY, 0.197 + scatter, 0.047, 0.062, k % 2 ? 0xffc752 : 0xff9737, 0.9, 1);
        }
    }
    const p = s.crew[this.focusSeat];
    const diff = p.height - s.goal;
    const close = p.delta < 1;
    const label =
      s.phase >= s.judge
        ? close
          ? 'ぴったり！'
          : '差 ' + p.delta.toFixed(1) + ' cm'
        : s.phase >= s.stop
          ? '判定中…'
          : s.phase - p.slide < 30
            ? '砂がくずれた！'
            : close
              ? 'その調子！'
              : diff < 0
                ? 'あと ' + p.delta.toFixed(1) + ' cm'
                : '削って ' + p.delta.toFixed(1) + ' cm';
    const tip =
      gap < 0
        ? s.phase < 85
          ? '手を止めると砂が固まるよ'
          : '波で −' + s.erosion + 'cm　青線 ' + s.crest + 'cm で +' + s.surge + '点'
        : gap < 38 && !this.hud.shared && p.bonus
          ? '波でぴったり！ +' + p.bonus + '点'
          : '';
    this.hud.note(
      tip ||
        (this.hud.shared
          ? s.phase < s.stop
            ? 'あと ' + ((s.stop - s.phase) / 60).toFixed(1) + ' 秒'
            : '結果発表！'
          : label),
      tip ? (gap < 0 ? 'cold' : 'gold') : close ? 'good' : diff > 0 ? 'warn' : 'gold',
    );
    this.hud.meter(
      gap < 0 ? '波まで' : '残り',
      gap < 0 ? -gap / s.wave : (s.stop - s.phase) / (s.stop - s.wave),
      Math.max(0, ((gap < 0 ? s.wave : s.stop) - s.phase) / 60).toFixed(1) + ' 秒',
      s.stop - s.phase < 70 ? '#ff732c' : '#27e5f5',
    );
  }
  protected override gauge(s: Sand, i: number) {
    const diff = s.crew[i].height - s.goal;
    return s.phase < s.judge ? (diff >= 0 ? '+' : '') + diff.toFixed(1) + ' cm' : s.scores[i] + '点';
  }
}

function breakwater(b: Batch) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const x = side * (5.97 + 0.047 * j),
        z = -7.47 + j * 1.541;
      if (j < 3) {
        b.rock(v(x, -0.407, z), 1.06, 1.644, 1.531, 0x776b61, Skin.Crags, 8, 0x4c7812);
        bush(b, v(x, 1.049, z), 1.43, 11);
        hibiscus(b, v(x - side * 0.567, 1.208, z + 0.236), 0.293, 0xff3118);
        if (j === 1) palm(b, v(x, 0.656, z), 5.08, -side * 0.153, 1.23, 1);
      } else {
        const n = b.size;
        buoy(b, j % 2 ? 0xffb313 : 0xfc3526);
        b.deform((p) => p.multiplyScalar(0.923).add(v(side * 4.921, 0, z)), n);
      }
    }
  }
}
function pontoon(b: Batch, tint: number, trim: number) {
  b.rod(v(0, -0.217, 0), v(0, 0.136, 0), 0.682, trim, Skin.Cloth, 28, 0.746);
  b.rod(v(0, 0.141, 0), v(0, 0.176, 0), 0.721, tint, Skin.Cloth, 28);
  b.ring(v(0, 0.07, 0), 0.729, 0.079, tint, Skin.Plain, 34);
  b.ring(v(0, 0.124, 0), 0.706, 0.05, cream, Skin.Plain, 34);
  b.seal(v(0, 0.184, 0), 0.58, 8, axisX, axisZ, brass);
  b.ring(v(0, 0.172, 0), 0.422, 0.021, cream, Skin.Rope);
  for (const side of [-1, 1]) {
    const a = v(side * 0.716, 0.105, -0.34),
      c = v(side * 0.716, 0.105, 0.332);
    b.sweep([a, v(side * 0.794, 0.221, -0.189), v(side * 0.794, 0.221, 0.13), c], 0.032, 0xffbd4e, Skin.Rope);
  }
}
export class TideView extends BeachStage<Tide> {
  private readonly floats = set4((i) => this.part((b) => pontoon(b, paint[i], dark[i])));
  constructor(ctx: MiniContext) {
    super(ctx, 8, 'water');
    this.part(breakwater);
  }
  protected renderGame(s: Tide) {
    this.frameView(8.472, 3.86, 1.012, 0.157, 0.019, 39.1);
    this.sea.flow(s.time, s.time * 1.47, 0.834);
    const wave = s.waves.find((w) => w.at - s.frame >= -37);
    const z = 0.919;
    const crest = wave ? z + (s.frame - wave.at) * wave.speed : -94,
      h = wave?.h ?? 0;
    this.sea.wave(crest, h);
    // Show both crests at once so the second landing can be planned by eye.
    const behind = wave && s.waves[s.waves.indexOf(wave) + 1];
    if (behind) {
      const trail = z + (s.frame - behind.at) * behind.speed;
      if (trail > -11) {
        this.sea.lane(0, 0, trail, 17, behind.h);
        for (let k = 0; k < (this.hi ? 88 : 48); k++) {
          const x = 5.42 * Math.sin(k * 2.39),
            age = (s.time * 3.81 + k * 0.46) % 1;
          this.spray.add(
            x,
            behind.h + 0.23 * Math.sin(Math.PI * age),
            trail + age * 0.38,
            0.132,
            0.21,
            0xe0ffff,
            0.92 - 0.76 * age,
            1,
          );
        }
      }
    }
    if (wave && Math.abs(crest) < 9.678)
      for (let k = 0; k < (this.hi ? 175 : 84); k++) {
        const x = 5.429 * Math.sin(k * 2.39),
          age = (s.time * 3.815 + k * 0.461) % 1;
        const r = 0.14 + 0.12 * Math.sin(k * 5.495);
        this.spray.add(
          x,
          h + 0.027 + 0.197 * Math.sin(Math.PI * age),
          crest + age * 0.437,
          r,
          r * 1.42,
          k % 2 ? cream : 0xbfffff,
          0.846 - age * 0.779,
          1,
          0.321 * Math.cos(k * 1.313),
        );
      }
    for (const i of seats) {
      const p = s.crew[i],
        board = this.floats[i];
      board.visible = s.enabled[i];
      if (!board.visible) continue;
      const x = s.spots[i] * 2.108;
      const y =
        0.01 +
        0.034 * Math.cos(s.time * 2.582 + i) +
        Math.min(0.16, h * 0.46) * Math.exp(-((crest - z) ** 2) * 1.41);
      board.position.set(x, y, z);
      board.rotation.set(0.028 * Math.sin(s.time * 4.37 + i), -0.017, 0.036 * Math.sin(s.time * 2.72 + i));
      this.sea.contact(i, x, z, 0.913, 0.913);
      const age = (s.frame - p.miss) / 60,
        hit = age < 0.522;
      const state = hit ? 'hit' : p.height > 0.02 ? 'jump' : s.frame - p.land < 15 ? 'land' : 'idle';
      const act = this.actor(s, i, x, y + 0.18 + p.height, z, 0.928, state, '-', -0.053 * x, y + 0.18);
      if (state === 'jump') act.hero.pose(state, (s.frame - p.start) / 60);
      act.label(
        this.labels,
        1.97,
        hit
          ? 'ざぶん！'
          : s.frame - p.doubleAt < 37
            ? '二連 +' + p.bonus
            : p.rebound
              ? '次は長押し'
              : s.frame - p.last < 29
                ? '+' + p.bonus
                : p.chain > 0
                  ? p.chain + '連続'
                  : '',
      );
      if (hit) this.spray.burst(v(x, 0.196, z), age, 1.024, true);
      if (p.height > 0 && p.bonus >= 15) this.glitter(x, 0.25 + p.height, z, s.time, 0.531);
    }
    const next = s.next;
    const countdown = next ? next.at - s.frame : 210;
    this.hud.note(
      countdown < 81 && countdown >= 13
        ? next.pair === 1
          ? '二連波！ 短く → 長く'
          : next.pair === 2
            ? '次は長押し！'
            : next.h > 1.12
              ? '特大波！ 長押し'
              : '波がくるよ！'
        : '',
      next?.h > 1.12 ? 'warn' : 'cold',
    );
    this.hud.meter(
      '波の高さ',
      next ? next.h / 1.36 : 0,
      next ? Math.round(next.h * 100) + ' cm' : '終了',
      next?.h > 1.12 ? '#ff5532' : '#16d9fc',
    );
  }
}
