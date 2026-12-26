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
import { Juice } from '../rules/juice';
import { fruit } from './produce';
import { hibiscus, bush, barrel } from '../../feature/stage/island';

const colors = [0xff3c18, 0xffbc0d, 0x68cb2e];
function stall(b: Batch, i: number) {
  const tint = paint[i],
    trim = dark[i];
  // Bamboo slats around a serving counter, cloth awning and an enamel order board.
  for (const x of [-1.389, 1.389]) {
    b.rod(v(x, 0, -0.517), v(x, 3.516, -0.517), 0.067, 0xcc7922, Skin.Bark, 9);
    for (let k = 0; k < 7; k++) b.ring(v(x, 0.167 + 0.509 * k, -0.517), 0.069, 0.018, 0xffce6e, Skin.Rope, 10);
    b.rod(v(x, 3.353, -0.517), v(x, 2.946, 0.34), 0.039, 0xb96529, Skin.Wood);
    b.rod(v(x, 0.649, 0.551), v(x, 2.808, 0.338), 0.036, 0xdab052, Skin.Rope, 6);
  }
  for (let k = 0; k < 14; k++) {
    const x = (k - 6.5) * 0.202;
    b.rod(v(x, 0.007, 0.427), v(x, 0.671, 0.427), 0.104, k % 2 ? 0xb8601b : 0xe19139, Skin.Bark, 9);
  }
  b.box(v(0, 0.602, 0.533), 2.878, 0.991, 0.26, trim, Skin.Wood, 0.052);
  b.box(v(0, 0.606, 0.661), 2.801, 0.891, 0.093, tint, Skin.Cloth, 0.034);
  b.box(v(0, 1.03, 0.34), 2.936, 0.106, 0.786, 0xfaac53, Skin.Deck, 0.03);
  b.rod(v(-1.426, 0.131, 0.703), v(1.426, 0.131, 0.703), 0.041, 0xffcf83, Skin.Rope);
  b.box(v(0, 2.819, 0.311), 2.821, 0.741, 0.161, 0xac5517, Skin.Wood, 0.077);
  b.box(v(0, 2.819, 0.395), 2.712, 0.641, 0.084, ink, Skin.Plain, 0.057);
  for (let k = 0; k < 9; k++) {
    const x = (k - 4) * 0.322;
    const color = k % 2 === 0 ? tint : cream;
    const left = x - 0.161,
      right = x + 0.161;
    b.quad(
      v(left, 3.613, -1.084),
      v(right, 3.613, -1.084),
      v(right, 3.322, 0.493),
      v(left, 3.322, 0.493),
      color,
      Skin.Cloth,
    );
    b.grid(8, 2, color, Skin.Cloth, (u, w) =>
      v(
        left + u * 0.322,
        3.333 - w * (0.072 + 0.123 * Math.sin(Math.PI * u)),
        0.49 + 0.027 * Math.sin(Math.PI * w),
      ),
    );
  }
  for (const side of [-1, 1]) {
    b.ball(v(side * 1.26, 2.818, 0.466), 0.046, 0.046, 0.042, brass, Skin.Steel);
    hibiscus(b, v(side * 1.324, 3.16, 0.492), 0.147, side > 0 ? 0xff3a1b : cream);
  }
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.875;
    b.rod(v(x, 0.58, 0.719), v(x, 0.58, 0.785), 0.363, cream, Skin.Plain, 19);
    b.rod(v(x, 0.58, 0.782), v(x, 0.58, 0.806), 0.336, 0x143453, Skin.Plain, 19);
    b.ring(v(x, 0.58, 0.797), 0.341, 0.018, brass, Skin.Steel, 22, axisZ);
  }
  const x = 0.835;
  b.rod(v(x, 1.09, 0.246), v(x, 1.145, 0.246), 0.202, cream, Skin.Steel, 14);
  b.rod(v(x, 1.14, 0.246), v(x, 1.18, 0.246), 0.173, ink, Skin.Plain, 14);
  b.ring(v(x, 1.674, 0.246), 0.232, 0.023, cream, Skin.Plain);
  for (const side of [-1, 1])
    b.rod(v(x + side * 0.145, 1.138, 0.251), v(x + side * 0.229, 1.674, 0.251), 0.015, 0x9af7ff, Skin.Plain, 5);
  b.rod(v(x + 0.037, 1.189, 0.122), v(x + 0.177, 1.907, 0.131), 0.022, 0xff3725, Skin.Plain);
  b.rod(v(x + 0.177, 1.907, 0.131), v(x + 0.321, 1.952, 0.166), 0.021, cream, Skin.Plain);
  b.seal(v(x, 1.292, 0.459), 0.115, 5);
}
function extras(b: Batch) {
  for (const side of [-1, 1]) {
    barrel(b, v(side * 6.323, 0.012, 0.478), 0.976);
    barrel(b, v(side * 6.86, 0.012, -0.261), 0.947);
    bush(b, v(side * 6.47, 0.104, 1.176), 0.924, 11);
    for (let k = 0; k < 8; k++) {
      const a = k * 2.399;
      b.ball(
        v(side * 6.323 + 0.183 * Math.sin(a), 0.939 + 0.171 * Math.sin(1.86 * k), 0.465 + 0.202 * Math.cos(a)),
        0.129,
        0.151,
        0.131,
        colors[k % 3],
        Skin.Plain,
        8,
        6,
      );
    }
  }
}
export class JuiceView extends BeachStage<Juice> {
  private readonly stalls = set4((i) => this.part((b) => stall(b, i)));
  private readonly produce = colors.map((_, k) => this.repeats(36, (b) => fruit(b, k)));
  private readonly layers = colors.map((c) =>
    this.repeats(20, (b) => b.rod(v(0, 0, 0), v(0, 0.092, 0), 0.161, c, Skin.Plain, 13, 0.177)),
  );
  private readonly highlight = this.repeats(4, (b) => {
    b.ring(v(), 0.373, 0.043, 0xffc415, Skin.Melt, 26, axisZ);
    b.ring(v(0, 0, 0.023), 0.336, 0.016, cream, Skin.Melt, 26, axisZ);
    b.tri(v(-0.099, 0.489, 0.02), v(0.099, 0.489, 0.02), v(0, 0.365, 0.062), 0xffbe19, Skin.Melt);
  });
  private readonly links = this.repeats(
    16,
    (b) => {
      for (const d of [-1, 1])
        b.rod(v(d * 0.078, 0, 0.004), v(d * 0.019, 0, 0.004), 0.021, brass, Skin.Melt, 6);
      b.seal(v(0, 0, 0.031), 0.064, 5, axisX, axisY, cream);
    },
    false,
  );
  private readonly chosen = this.repeats(20, (b) => {
    b.rod(v(0, 0, -0.031), v(0, 0, 0.011), 0.112, 0x149438, Skin.Plain, 12);
    b.sweep(
      [v(-0.067, 0.008, 0.028), v(-0.023, -0.049, 0.028), v(0.066, 0.059, 0.028)],
      0.022,
      cream,
      Skin.Melt,
      6,
    );
  });
  private readonly warning = this.repeats(20, (b) => {
    b.rod(v(0, 0, -0.031), v(0, 0, 0.011), 0.122, 0xe22218, Skin.Plain, 13);
    for (const d of [-1, 1])
      b.rod(v(-0.059, d * 0.059, 0.019), v(0.059, -d * 0.059, 0.019), 0.018, cream, Skin.Melt, 6);
  });
  private readonly pointer = this.repeats(4, (b) => {
    b.tri(v(0, 0.101, 0), v(-0.122, -0.076, 0), v(0.122, -0.076, 0), 0xffdf39, Skin.Melt);
    b.ring(v(0, 0.367, -0.246), 0.235, 0.022, brass, Skin.Melt, 21, axisZ);
  });
  constructor(ctx: MiniContext) {
    super(ctx, 52, 'beach');
    this.part(extras);
  }
  protected renderGame(s: Juice) {
    this.frameView(11.371, 2.308, 1.559, 0.347, 0, 35.97);
    for (const pool of [
      ...this.produce,
      ...this.layers,
      this.highlight,
      this.pointer,
      this.warning,
      this.chosen,
      this.links,
    ])
      pool.clear();
    for (const i of seats) {
      const stall = this.stalls[i],
        p = s.crew[i];
      stall.visible = s.enabled[i];
      if (!stall.visible) continue;
      const x = s.spots[i] * 3.029;
      stall.position.set(x, 0, 0);
      const recipe = s.recipe(i),
        ok = s.correct(i),
        fault = ok < p.tray.length;
      const elapsed = s.frame - p.finished,
        served = elapsed < 26,
        recent = s.frame - p.mixed < 22;
      const actor = this.actor(
        s,
        i,
        x - 0.338,
        0.263,
        -0.181,
        0.986,
        served ? 'win' : fault ? 'surprise' : recent ? 'item' : 'happy',
        '-',
        0.33,
      );
      if (recent && !served) actor.hero.pose('item', (s.frame - p.mixed) / 46);
      actor.label(this.labels, 3.392, '');
      for (let k = 0; k < 3; k++) {
        const dx = x + (k - 1) * 0.875,
          selected = k === p.cursor;
        const bob = selected ? 0.027 * Math.cos(s.time * 8) : 0;
        this.produce[k].add(
          dx,
          0.546 + bob,
          0.951,
          selected ? 1.031 : 0.86,
          selected ? s.time * 1.877 : 0,
          0.085 * Math.sin(k * 9 + s.time * 3),
        );
        if (selected) this.highlight.add(dx, 0.58, 0.891, 0.996 + 0.037 * Math.cos(9.92 * s.time));
      }
      for (let k = 0; k < recipe.length; k++) {
        const dx = x + (k - (recipe.length - 1) * 0.5) * 0.487;
        this.produce[recipe[k]].add(dx, 2.802, 0.582, 0.807, 0.144 * Math.cos(s.time * 4.822 + k));
        if (k > 0 && recipe[k - 1] === recipe[k]) this.links.add(dx - 0.244, 2.759, 0.682, 1.141);
        if (k < p.tray.length) {
          const good = k < ok;
          (good ? this.chosen : this.warning).add(dx + 0.147, 2.695, 0.883);
          this.layers[p.tray[k]].add(x + 0.835, 1.177 + k * 0.091, 0.245, 1 + 0.017 * k);
        } else if (k === ok && !served) this.pointer.add(dx, 2.451 + 0.027 * Math.cos(s.time * 9), 0.724);
      }
      if (served) {
        this.spray.burst(v(x + 0.82, 1.54, 0.27), elapsed / 60, 0.821);
        this.glitter(x + 0.767, 1.411, 0.37, s.time, 0.832);
        this.hud.pin((p.bonus ? 'まとめ ' : '') + '+' + p.gain, x + 0.71, 1.979, 0.641, 'gold');
      } else if (fault) this.hud.pin('戻す！', x + 0.758, 1.989, 0.532, 'warn');
      if (!served && !fault) {
        const same = recipe[ok] === p.cursor;
        const group = same && recipe[ok + 1] === p.cursor;
        if (p.stream >= 0 && s.frame - p.stream > 4) {
          this.hud.pin(same ? 'そのまま' : '離そう！', x + 0.791, 1.962, 0.532, same ? 'good' : 'warn');
        } else if (group) this.hud.pin('長押し', x + 0.791, 1.962, 0.532, 'gold');
        if (s.frame - p.lastShift < 18) this.glitter(x + 0.796, 1.431, 0.363, s.time, 0.601);
      }
      if (!served && !fault && recent && p.removed < p.mixed) {
        const t = (s.frame - p.mixed) / 22;
        this.produce[p.inserted].add(
          x + (p.inserted - 1) * 0.875 * (1 - t) + 0.835 * t,
          0.873 + t * 0.66 + Math.sin(t * 3.142) * 0.491,
          0.869 - 0.597 * t,
          0.636 - 0.473 * t,
          t * 6.28,
        );
      }
    }
    const p = s.crew[this.focusSeat],
      n = s.correct(this.focusSeat),
      size = s.recipe(this.focusSeat).length;
    const follows = s.recipe(this.focusSeat)[n] === p.cursor;
    const ready = p.stream >= 0;
    if (ready)
      this.hud.meter(
        '次の１個',
        (s.frame - p.stream) / s.flow,
        follows ? '続ける' : '離す',
        follows ? '#38ffac' : '#ff4928',
      );
    else this.hud.meter('注文', n / size, n + ' / ' + size, n < p.tray.length ? '#f04a1f' : '#43ed6e');
    this.hud.note(
      s.frame < 102 && !this.hud.shared ? '左から順番に！' : s.frame < 319 ? '同じ実が続いたら長押し！' : '',
      'gold',
      true,
    );
  }
  protected override gauge(s: Juice, i: number) {
    const p = s.crew[i];
    return (
      p.served +
      '杯　' +
      (p.stream >= 0 && s.recipe(i)[s.correct(i)] !== p.cursor
        ? '離そう！'
        : s.correct(i) + ' / ' + s.recipe(i).length)
    );
  }
}
