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
  clamp,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Puffer } from '../rules/puffer';
import { pennants, bush, post, palm, hibiscus } from '../../feature/stage/island';

function inflatable(b: Batch, tint: number) {
  // The lower hemisphere is a separately patterned ivory belly. The quills are
  // sewn triangles on the upper panels and the cheek highlights follow the skin.
  const shell = (u: number, w: number) => {
    const a = u * tau,
      h = (w - 0.5) * Math.PI + 0.148;
    const r = Math.cos(h);
    return v(r * Math.sin(a), Math.sin(h) * 0.947, r * Math.cos(a));
  };
  b.grid(
    32,
    8,
    cream,
    Skin.Plain,
    (u, w) => shell(u, 0.453 * w - 0.047),
    (_, w) => 0.728 + 0.399 * w,
  );
  b.grid(
    32,
    11,
    tint,
    Skin.Plain,
    (u, w) => shell(u, 0.406 + 0.547 * w),
    (_, w) => 0.801 + 0.344 * w,
  );
  b.ring(v(0, -0.143, 0), 0.983, 0.021, 0xffd475, Skin.Rope);
  for (let k = 0; k < 25; k++) {
    const q = shell((k * 0.618) % 1, 0.477 + 0.451 * (k / 25));
    if (q.z > 0.51 && q.y < 0.67) continue;
    b.rod(
      q.clone().multiplyScalar(0.958),
      q.clone().multiplyScalar(1.13),
      0.076,
      0xffcf46,
      Skin.Cloth,
      7,
      0.012,
    );
  }
  for (const side of [-1, 1]) {
    b.ball(v(side * 0.337, 0.189, 0.898), 0.176, 0.231, 0.129, cream, Skin.Plain, 15, 9);
    b.ball(v(side * 0.334, 0.186, 0.983), 0.132, 0.193, 0.082, ink, Skin.Plain);
    b.ball(v(side * 0.317 - 0.037, 0.247, 1.055), 0.049, 0.067, 0.017, cream, Skin.Melt, 8, 6);
    b.ball(v(side * 0.559, -0.048, 0.829), 0.123, 0.058, 0.046, 0xff806c, Skin.Plain);
    const n = b.size;
    b.ball(v(0, 0, 0), 0.338, 0.144, 0.191, 0xffad17, Skin.Cloth, 14, 7);
    b.deform((p) => p.applyAxisAngle(axisZ, side * -0.442).add(v(side * 1.036, -0.121, 0.043)), n);
    for (let k = 0; k < 3; k++) {
      const q = shell(side > 0 ? 0.162 + k * 0.027 : 0.838 - k * 0.027, 0.498 + k * 0.054);
      b.ball(q, 0.069, 0.069, 0.061, 0xffdc66, Skin.Plain, 7, 5);
    }
  }
  b.ball(v(-0.254, 0.644, 0.689), 0.126, 0.039, 0.081, 0xfff1c3, Skin.Melt);
  b.ring(v(0, -0.079, 1.031), 0.136, 0.064, 0xff8834, Skin.Plain, 15, axisZ);
  b.rod(v(0, -0.079, 1.012), v(0, -0.079, 1.039), 0.103, 0x661a19, Skin.Plain, 13);
  b.rod(v(0, -0.883, 0), v(0, -1.08, 0), 0.081, tint, Skin.Cloth, 11, 0.127);
}
function pump(b: Batch, tint: number, trim: number) {
  b.box(v(0, 0.056, 0), 0.576, 0.111, 0.479, trim, Skin.Steel, 0.043);
  b.rod(v(0, 0.108, 0), v(0, 0.681, 0), 0.176, tint, Skin.Steel, 16);
  b.seal(v(0, 0.39, 0.178), 0.133, 5, axisX, axisY, cream);
  for (const h of [0.121, 0.61, 0.683]) b.ring(v(0, h, 0), 0.172, 0.026, brass, Skin.Steel, 18);
  b.sweep(
    [
      v(0.154, 0.221, 0),
      v(0.292, 0.121, 0),
      v(0.732, 0.168, 0.013),
      v(0.829, 0.521, 0.022),
      v(0.731, 1.171, 0.027),
    ],
    0.045,
    ink,
    Skin.Plain,
  );
  b.rod(v(0.731, 1.057, 0.027), v(0.731, 1.236, 0.027), 0.081, brass, Skin.Steel, 12, 0.058);
  b.ring(v(0.731, 1.208, 0.027), 0.076, 0.024, trim, Skin.Plain, 12);
  b.box(v(0.206, 0.505, 0.03), 0.258, 0.219, 0.14, ink, Skin.Plain, 0.034);
  b.rod(v(0.187, 0.551, 0.091), v(0.187, 0.551, 0.121), 0.08, cream, Skin.Plain, 12);
}
function boardwalk(b: Batch) {
  // A floating pump workshop under a canopy of pennants and helium balloons.
  for (let k = -14; k <= 14; k++) {
    b.box(v(0.436 * k, 0.071, 0.083), 0.431, 0.141, 3.451, k % 2 ? 0xbf6a33 : 0xd4813b, Skin.Deck, 0.017);
    if (k % 2 === 0)
      b.rod(v(0.436 * k, -0.395, 1.682), v(0.436 * k, 0.101, 1.682), 0.084, 0x98522b, Skin.Wood, 8);
  }
  for (const side of [-1, 1]) {
    b.rock(v(side * 7.322, -0.211, -1.24), 1.644, 1.344, 1.971, 0x8c7163, Skin.Crags, 9, 0x62852b);
    palm(b, v(side * 7.08, 0.606, -1.47), 5.216, side * 0.11, 1.02, 1);
    bush(b, v(side * 6.568, 0.227, 0.178), 1.178, 11);
    hibiscus(b, v(side * 6.17, 0.566, 0.253), 0.277);
    post(b, v(side * 5.982, -0.593, -1.471), 5.284, 0.072, 1);
    for (let j = 0; j < 5; j++) {
      const x = side * (5.933 + 0.396 * Math.cos(2.31 * j)),
        y = 1.928 + j * 0.455,
        z = -0.758 + 0.39 * Math.sin(2.31 * j);
      b.rod(v(side * 6.037, 0.277, -0.99), v(x, y, z), 0.014, 0xffd983, Skin.Rope, 5);
      b.ball(v(x, y, z), 0.259, 0.317, 0.258, paint[(j + Number(side > 0)) % 4], Skin.Plain, 14, 9);
      b.ball(v(x - 0.075, y + 0.14, z + 0.212), 0.035, 0.056, 0.029, 0xfff6b9, Skin.Melt);
    }
  }
  pennants(
    b,
    v(-5.991, 4.483, -1.477),
    v(5.991, 4.483, -1.477),
    0.483,
    25,
    [0xff3e32, cream, brass, 0x00a5f1],
    0.31,
  );
}
export class PufferView extends BeachStage<Puffer> {
  private readonly fish = set4((i) => this.part((b) => inflatable(b, paint[i])));
  private readonly pumps = set4((i) => this.part((b) => pump(b, paint[i], dark[i])));
  private readonly pistons = this.repeats(4, (b) => {
    b.rod(v(0, -0.437, 0), v(), 0.043, 0xcbdad7, Skin.Steel);
    b.rod(v(-0.281, 0, 0), v(0.281, 0, 0), 0.055, ink, Skin.Steel);
    for (const side of [-1, 1]) b.rod(v(side * 0.107, 0, 0), v(side * 0.31, 0, 0), 0.073, 0xffc341, Skin.Rope);
  });
  private readonly dial = this.repeats(
    4,
    (b) => {
      b.box(v(), 2.496, 0.219, 0.128, 0x5d361b, Skin.Wood, 0.044);
      b.box(v(0, 0, 0.067), 2.403, 0.17, 0.046, ink, Skin.Plain, 0.023);
      for (let k = 0; k < 10; k++) {
        const x = -1.09 + 0.235 * k;
        b.box(v(x, 0, 0.109), 0.203, 0.113, 0.026, k > 7 ? 0x76160e : 0x0e4253, Skin.Plain, 0.013);
      }
      for (let k = 0; k < 3; k++) {
        const x = 1.176 - k * 0.092;
        b.tri(
          v(x - 0.093, 0.084, 0.118),
          v(x + 0.021, 0.084, 0.118),
          v(x - 0.021, -0.126, 0.118),
          0xf42618,
          Skin.Melt,
        );
      }
    },
    false,
  );
  private readonly vane = this.repeats(
    4,
    (b) => {
      for (const side of [-1, 1]) {
        const x = 0.437 + side * 0.235;
        b.rod(v(x, -0.105, 0), v(x, 0.105, 0), 0.024, 0x53fff6, Skin.Melt, 6);
      }
      b.rod(v(0.201, -0.105, 0), v(0.672, -0.105, 0), 0.018, 0x53fff6, Skin.Melt, 6);
      for (let k = 0; k < 2; k++) {
        const y = 0.204 + k * 0.098;
        for (const side of [-1, 1])
          b.rod(v(0.437 + side * 0.112, y, 0), v(0.437, y + 0.073, 0), 0.027, cream, Skin.Melt, 7);
      }
    },
    false,
  );
  private readonly bars = [0x22fcbd, 0xffbc14, 0xff4221].map((color) =>
    this.repeats(44, (b) => b.box(v(), 0.203, 0.109, 0.032, color, Skin.Melt, 0.014), false),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 54, 'water');
    this.part(boardwalk);
  }
  protected renderGame(s: Puffer) {
    this.frameView(10.924, 3.087, 1.727, 0.258, -0.016, 38.929);
    for (const pool of [...this.bars, this.dial, this.pistons, this.vane]) pool.clear();
    const gust = s.wind,
      until = s.nextWind - s.frame;
    const warning = until < 65;
    for (const i of seats) {
      const p = s.crew[i],
        x = s.spots[i] * 3.042,
        f = this.fish[i],
        pump = this.pumps[i];
      f.visible = pump.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const age = s.frame - p.release,
        launch = age < 37,
        t = clamp(age / 37);
      const working = s.frame - p.pumped < 16;
      const thrust = working ? Math.sin((Math.PI * (s.frame - p.pumped)) / 16) : 0;
      const frac = p.volume / s.limit(i);
      const text = launch
        ? p.loss
          ? 'パンク！'
          : (p.wind ? '風！ ' : '') + '+' + p.value
        : Math.floor(frac * 100) + '%';
      const a = this.actor(
        s,
        i,
        x - 0.751,
        0.167,
        -0.158,
        0.894,
        launch ? (p.loss ? 'surprise' : 'cheer') : working ? 'open' : 'idle',
        text,
        0.327,
        0.155,
      );
      if (!launch && working) a.hero.pose('open', 0.154 + 0.241 * thrust);
      pump.position.set(x - 0.457, 0.158, 0.287);
      this.pistons.add(x - 0.457, 1.233 - 0.321 * thrust, 0.287);
      const size = 0.252 + 0.485 * (launch ? p.launchSize : frac) ** 0.709;
      f.visible = !launch || !p.loss;
      f.position.set(
        x + 0.274 + 0.044 * Math.sin(s.time * 5.388) * frac,
        1.366 + size + (launch ? (p.wind ? 5.04 * t : 4.69 * t * t) : 0),
        0.316,
      );
      f.scale.setScalar(size * (1 + 0.04 * thrust));
      f.rotation.set(
        0.041,
        -0.371 + 0.108 * Math.cos(s.time * 3.163 + i),
        0.096 * Math.sin(s.time * 3.824 + i) + (launch ? -0.622 * t : 0),
      );
      const y = 3.142;
      this.dial.add(x, y, 0.291);
      if (warning) this.vane.add(x, y, 0.471);
      if (gust) {
        for (let k = 0; k < 11; k++) {
          const f = (k * 0.617 + s.time * 1.474) % 1;
          const dx = Math.sin(k * 3.37 + f * 0.95) * 0.866;
          this.spray.add(
            x + 0.23 + dx,
            1.269 + f * 1.78,
            -0.19,
            0.076,
            0.318,
            0x58ffff,
            0.86 * Math.sin(f * Math.PI),
            1,
            0.037,
          );
        }
        if (s.within(frac)) this.glitter(x + 0.274, 1.422 + size, 0.437, s.time, 0.883);
      }
      for (let k = 0; k < Math.min(10, Math.floor(frac * 10)); k++) {
        this.bars[k >= 8 ? 2 : k >= 6 ? 1 : 0].add(x - 1.09 + 0.235 * k, y, 0.429);
      }
      if (launch) {
        if (p.loss) this.spray.burst(v(x + 0.274, 2.044, 0.316), age / 60, 1.095);
        else {
          this.glitter(x + 0.31, 1.699 + t * 0.51, 0.473, s.time, 0.739);
          for (let k = 0; k < 8; k++)
            this.spray.add(
              x + 0.292 + 0.158 * Math.sin(k * 3.479 + age * 0.419),
              f.position.y - size - (k / 8) * 0.683,
              0.071,
              0.123,
              0.134,
              cream,
              0.745,
              2,
            );
        }
      } else if (frac > 0.831) {
        this.spray.add(
          x + 0.281,
          1.931,
          0.022,
          1.779,
          1.779,
          0xff451d,
          0.61 + 0.243 * Math.cos(s.time * 14.723),
        );
        if (frac > 0.923) f.rotation.z += 0.038 * Math.cos(s.time * 61.73);
      }
    }
    const p = s.crew[this.focusSeat],
      pct = p.volume / s.limit(this.focusSeat);
    this.hud.meter(
      'ふくらみ',
      pct,
      Math.floor(pct * 100) + '%',
      pct >= 0.854 ? '#ff4823' : '#18e9fc',
      gust || warning ? s.low : 0.951,
      gust || warning ? s.high + 0.01 : 1,
    );
    const cue = gust
      ? '上昇気流！ 60〜80%で +' + s.bonus + '点'
      : warning
        ? '上昇気流まで ' + (until / 60).toFixed(1) + '秒　60〜80%をキープ'
        : !this.hud.shared && pct > 0.862
          ? '今だ！ 飛ばそう'
          : s.frame < 98
            ? '空気入れを連打！'
            : '';
    this.hud.note(cue, gust ? 'good' : warning ? 'cold' : pct > 0.862 ? 'warn' : 'gold', true);
  }
  protected override gauge(s: Puffer, i: number) {
    return s.scores[i] + '点　' + Math.floor((s.crew[i].volume / s.limit(i)) * 100) + '%';
  }
}
