import type { Mesh } from 'three';
import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Lift, TRACE_COST, trace } from '../sim/lift';
import {
  Batch,
  Skin,
  v,
  axisZ,
  at,
  copper,
  bronze,
  iron,
  brass,
  gear,
  medallion,
  Copies,
  type V,
} from './models';
import { Tags } from './tags';

const TOP = 6.17,
  BOTTOM = 2.04;
const spacing = (count: number) => Math.min(3.41, 8.84 / (count - 1));
const column = (index: number, count: number) => (index - (count - 1) * 0.5) * spacing(count);

function scaffold() {
  const b = new Batch(388);
  b.box(v(0, 3.65, -1.29), 10.68, 7.77, 0.95, 0x2d1521, Skin.Bark, 0.12);
  for (let i = 0; i < 10; i++) {
    b.box(v(0, 0.54 + i * 0.71, -0.789), 10.31, 0.702, 0.27, i % 2 ? 0x1d3544 : 0x152432, Skin.Wood, 0.046);
  }
  for (const s of [-1, 1]) {
    b.box(v(5.36 * s, 2.74, -0.46), 0.57, 16, 0.61, 0x994129, Skin.Wood, 0.064);
    b.box(v(5.01 * s, 3.72, -0.49), 0.13, 7.78, 0.47, brass, Skin.Steel, 0.049);
    for (let j = 0; j < 5; j++) {
      b.box(v(5.35 * s, 0.44 + j * 1.69, -0.4), 0.69, 0.27, 0.76, copper, Skin.Steel, 0.057);
      b.rod(
        v(5.35 * s, 0.44 + j * 1.69, -0.12),
        v(5.35 * s, 0.44 + j * 1.69, 0.078),
        0.088,
        brass,
        Skin.Steel,
        7,
      );
    }
    for (const side of [-1, 1]) {
      const x = 6.92 * s + 1.14 * side;
      b.rod(v(x, -5, 0.49), v(x, 9.12, 0.49), 0.119, iron, Skin.Steel, 8);
      for (let j = -2; j < 6; j++) {
        b.rod(v(x, j * 1.66, 0.49), v(x, j * 1.66 + 0.17, 0.49), 0.154, bronze, Skin.Steel, 8);
      }
    }
    b.box(v(s * 6.92, 7.91, 0.29), 3.22, 0.53, 1.03, 0x8b3211, Skin.Wood, 0.067);
    gear(b, v(s * 6.92, 7.82, 0.84), 0.76, 0.16, 14, axisZ);
    medallion(b, v(s * 6.92, 7.82, 1), 0.49);
  }
  for (const y of [0.31, 7.47]) {
    b.box(v(0, y, -0.52), 11.46, 0.47, 0.83, 0x8e3714, Skin.Wood, 0.083);
    b.box(v(0, y + 0.18, -0.18), 11.61, 0.16, 0.44, brass, Skin.Steel, 0.03);
    for (const side of [-1, 1]) medallion(b, v(5.31 * side, y, 0), 0.36);
  }
  return b;
}

function cabin(i: number) {
  const b = new Batch(920 + i);
  b.box(v(0, -0.23, 0), 2.38, 0.44, 1.93, iron, Skin.Steel, 0.063);
  b.box(v(0, -0.29, 0.97), 2.48, 0.28, 0.17, paint[i], Skin.Grit, 0.025);
  medallion(b, v(0, -0.21, 1.21), 0.245, paint[i]);
  for (let j = 0; j < 7; j++) {
    b.box(v(0.33 * (j - 3), -0.02), 0.32, 0.11, 2.02, j % 2 ? 0xb95427 : 0x903917, Skin.Deck, 0.046);
  }
  for (const s of [-1, 1]) {
    const x = s * 1.09;
    b.box(v(x, 0.39, -0.79), 0.26, 1.4, 0.26, copper, Skin.Steel, 0.038);
    b.rod(v(x, 0.72, -0.83), v(x, 0.72, 0.79), 0.076, brass, Skin.Steel, 8);
    b.beam(v(x, -0.03, -0.9), v(x, 0.7, 0.76), 0.12, 0.14, 0x863211, Skin.Wood, 0.022);
    b.rod(v(x, -0.22, 0.68), v(x, 0.77, 0.68), 0.065, brass, Skin.Steel, 8);
    b.ball(v(x, 0.78, 0.68), 0.106, 0.097, 0.096, copper, Skin.Steel, 8, 5);
    gear(b, v(x, -0.23, 1.02), 0.21, 0.11, 8, axisZ);
  }
  b.rod(v(-1, 0.67, -0.8), v(1, 0.67, -0.8), 0.11, brass, Skin.Steel, 7);
  return b;
}

function route(w: Lift['puzzle'], n: number) {
  let cursor = n;
  const line = [v(column(cursor, w.count), TOP, 0)];
  for (const [row, k] of w.swaps.entries()) {
    const to = trace(cursor, [k]);
    const steps = 12;
    for (let j = 1; j <= steps; j++) {
      const u = j / steps;
      const side = (to - cursor) * Math.sin(u * Math.PI);
      const x = column(cursor + (to - cursor) * u * u * (3 - 2 * u), w.count);
      const y = TOP - ((TOP - BOTTOM) * (row + u)) / w.swaps.length;
      line.push(v(x, y, 0.165 * side));
    }
    cursor = to;
  }
  return line;
}

function drawRopes(w: Lift['puzzle']) {
  const b = new Batch();
  for (let n = 0; n < w.count; n++) {
    const line = route(w, n);
    b.sweep(line, 0.083, 0xffc875, Skin.Rope, 8, true, 1.26);
    // Slim collars show the physical twist of each cable.
    let spacing = 0.085;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        c = line[i],
        d = a.distanceTo(c);
      while (spacing < d) {
        b.rod(
          a.clone().lerp(c, spacing / d),
          a.clone().lerp(c, (spacing + 0.038) / d),
          0.091,
          0x9f4c0f,
          Skin.Rope,
          6,
          0.091,
          false,
        );
        spacing += 0.21;
      }
      spacing -= d;
    }
    const x = column(n, w.count);
    b.rod(v(x, TOP - 0.08), v(x, TOP + 0.15), 0.19, brass, Skin.Steel, 9);
    const seat = w.tops.indexOf(n);
    if (seat >= 0) {
      // Gold lock, arched shackle and dark keyhole.
      const arch = [v(x - 0.27, 6.53)];
      for (let k = 0; k <= 11; k++) {
        const a = (k * Math.PI) / 11;
        arch.push(v(x - 0.27 * Math.cos(a), 6.85 + 0.27 * Math.sin(a)));
      }
      arch.push(v(x + 0.27, 6.53));
      b.sweep(arch, 0.087, 0xffef9a, Skin.Steel, 8);
      b.box(v(x, 6.51), 1.03, 0.66, 0.48, 0xffc10e, Skin.Steel, 0.078);
      b.box(v(x, 6.54, 0.27), 0.92, 0.48, 0.093, paint[seat], Skin.Melt, 0.064);
      b.rod(v(x, 6.61, 0.31), v(x, 6.61, 0.376), 0.112, 0x281717, Skin.Grit, 11);
      b.tri(v(x, 6.61, 0.342), v(x - 0.11, 6.351, 0.342), v(x + 0.11, 6.351, 0.342), 0x281717, Skin.Grit);
    } else {
      b.ring(v(x, 6.84), 0.18, 0.061, 0xb84925, Skin.Steel, 12, axisZ);
      b.rod(v(x, 6.24), v(x, 6.71), 0.511, iron, Skin.Steel, 8, 0.34);
      for (const sign of [-1, 1])
        b.rod(v(x + 0.19 * sign, 6.32, 0.438), v(x - 0.19 * sign, 6.62, 0.438), 0.053, 0xff330a, Skin.Melt, 7);
    }
  }
  return b;
}

function ends() {
  const b = new Batch();
  b.rod(v(0, -0.26), v(0, 0.06), 0.114, copper, Skin.Steel, 9);
  b.rod(v(0, -0.14), v(0, -0.03), 0.153, brass, Skin.Steel, 9);
  b.ring(v(0, -0.38), 0.211, 0.052, iron, Skin.Steel, 12, axisZ);
  return b;
}

function shears() {
  const b = new Batch();
  b.rod(v(0.37, 0), v(-0.63, 0), 0.081, 0xf8faf7, Skin.Steel, 6, 0.022);
  b.ring(v(0.44, 0), 0.13, 0.046, 0xe12908, Skin.Grit, 9, axisZ, 6);
  b.rod(v(0, 0, -0.06), v(0, 0, 0.106), 0.085, brass, Skin.Steel, 8);
  return b;
}

export class LiftView extends Volcanic<Lift> {
  private cabins;
  private hooks;
  private cutter;
  private signs;
  private current?: Lift['puzzle'];
  private paths: { seat: number; line: V[]; lit: Mesh }[] = [];
  private board?: Mesh;
  constructor(ctx: MiniContext) {
    super(ctx, 'vault', 10);
    scaffold().mesh(this.root, this.material);
    this.cabins = this.actors.map((_a, i) => cabin(i).mesh(this.root, this.material));
    this.signs = new Tags(this);
    this.hooks = new Copies(this, ends(), 5);
    this.cutter = new Copies(this, shears(), 10);
    this.light(0, 3, -0.72);
  }
  private change(w: Lift['puzzle']) {
    if (this.current === w) return;
    this.current = w;
    for (const m of [this.board, ...this.paths.map((p) => p.lit)]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.board = drawRopes(w).mesh(this.root, this.material);
    this.paths = [];
    w.tops.forEach((n, seat) => {
      if (n < 0) return;
      const line = route(w, n),
        goal = new Batch();
      goal.sweep(
        line.map((p) => at(p, 0, 0, 0.37)),
        0.103,
        paint[seat],
        Skin.Melt,
        7,
        false,
      );
      const lit = goal.mesh(this.root, this.material, false);
      this.paths.push({ line, seat, lit });
    });
  }
  protected present(s: Lift) {
    const t = s.time,
      w = s.puzzle,
      reveal = !!s.reveal;
    this.change(w);
    const u = reveal ? clamp((s.frame - s.reveal) / 37) : 0;
    const smooth = u * u * (3 - 2 * u);
    this.cameraTo(v(0, 4.67, 21.94), v(0, 3.26, 0.12), 17.91, 10.07, t);
    const colors = ['alert', '', 'nice', 'gold'] as const;
    for (const { line, seat, lit } of this.paths) {
      const local = this.slots.has(seat);
      const progress = Math.max(u, local ? s.people[seat].hint : 0);
      lit.visible = progress > 0;
      lit.geometry.setDrawRange(0, Math.floor((lit.geometry.index!.count * progress) / 3) * 3);
      const x = column(w.tops[seat], w.count);
      this.signs.add(x, 6.53, 0.53, seat + 1 + 'P', colors[seat]);
      if (progress > 0) {
        for (let j = 0; j < 9; j++) {
          const k = Math.floor((progress - j * 0.015) * (line.length - 1));
          if (k < 0) continue;
          const p = line[k];
          this.spray.add(p.x, p.y, p.z + 0.67, 0.31, 0.41, j ? paint[seat] : 0xfffd87, 1 - j / 9, 3, t * 6 + j);
        }
      } else if (local) {
        for (let k = 0; k < 4; k++) {
          const a = t * 1.4 + (k * Math.PI) / 2;
          this.spray.add(
            x + 0.69 * Math.cos(a),
            6.61 + 0.55 * Math.sin(a),
            0.54,
            0.13,
            0.28,
            0xffdf28,
            0.88,
            3,
            a,
          );
        }
      }
    }
    this.hooks.clear();
    this.cutter.clear();
    for (let j = 0; j < w.count; j++) {
      const x = column(j, w.count);
      const cut = reveal && s.active.some((i) => s.people[i].locked && s.people[i].choice === j);
      const age = cut ? s.frame - s.reveal : 0;
      const fall = clamp((age - 12) / 24) ** 2;
      if (!cut || fall < 1) this.hooks.at(x, BOTTOM - fall * 3.2, 0.09, 1, 0, 0, fall * 2.65);
      if (cut && age < 29) {
        const scale = clamp(age / 5) * clamp((29 - age) / 9);
        const angle = 0.073 + 0.39 * clamp(1 - age / 12);
        for (const side of [-1, 1])
          this.cutter.at(x + 0.27, BOTTOM, 0.48 + side * 0.063, scale, 0, 0, side * angle);
        if (age > 11) this.spray.burst(v(x, BOTTOM, 0.55), (age - 12) / 60, 0.38);
      }
      const seat = reveal ? w.answers.indexOf(j) : -1;
      this.signs.add(
        x,
        BOTTOM - 0.37,
        0.34,
        seat < 0 ? String(j + 1) : seat + 1 + 'P',
        seat < 0 ? '' : colors[seat],
      );
    }
    for (const [i, m] of this.cabins.entries()) {
      m.visible = s.enabled[i];
      if (!m.visible) continue;
      const a = this.actors[i],
        p = s.people[i];
      const success = !!p.reward;
      const stacked = p.y !== 2.28;
      const high = p.y > 3;
      const shift = stacked ? (success ? 0.27 : high ? -0.34 : -0.81) : success ? 0.73 : -1.13;
      const y =
        p.y + smooth * shift + (reveal ? 0.15 * Math.sin(16 * u) * (1 - u) : 0.039 * Math.cos(2.76 * t));
      m.position.set(p.x, y, 1.24);
      const cut = p.locked ? (s.frame - p.locked) / 60 : 0;
      a.position(p.x, y + 0.053, 1.32, Math.sign(-p.x) * 0.38, stacked ? 0.947 : 1.06);
      a.setAction(
        reveal ? (success ? 'cheer' : 'scared') : p.locked && cut < 0.43 ? 'punch' : 'idle',
        t,
        1,
        p.locked && !reveal && cut < 0.43 ? cut : undefined,
      );
      const caption = reveal ? (success ? '+' + p.reward : '×') : p.locked ? '決定' : '';
      if (stacked)
        this.labels.tag(
          i,
          v(p.x + Math.sign(p.x) * (this.camera.aspect < 0.8 ? 0.52 : 1.04), y + 0.94, 1.61),
          caption,
        );
      else a.label(this.labels, 1.93, caption);
      const panel = this.slots.get(i);
      if (!panel) continue;
      if (reveal) {
        panel
          .info(
            success ? '上昇！' : '落下！',
            success ? '+' + p.reward + '点' : '正解 ' + (w.answers[i] + 1) + ' 番',
            success ? 'nice' : 'alert',
          )
          .choices([], -1);
      } else {
        panel
          .info(
            p.locked ? '決定' : p.choice < 0 ? '左右で選ぶ' : p.hold ? '離すと切る' : '切る',
            p.locked
              ? ''
              : p.hold && p.hint
                ? '−' + Math.round(TRACE_COST * p.hint) + '点'
                : ((w.timeout - s.age) / 60).toFixed(1) + '秒',
            p.locked ? 'nice' : s.frame - p.warn < 36 ? 'alert' : p.hint ? 'gold' : '',
          )
          .choices(
            Array.from({ length: w.count }, (_, k) => String(k + 1)),
            p.choice,
          );
      }
    }
    this.signs.flush();
    this.burst(s);
  }
}
