import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, TAU, v, offset, midway, smooth, lerp } from '../../../world/mesh';
import { blade } from '../../../world/forest';
import { brazier, gilt, plinth } from '../../../world/relics';
import { bollard, bunting, lash } from '../../../world/bridge';
import { stream } from '../../../world/effects';
import { slots, seats, cap } from '../rules/base';
import {
  Archery,
  VineJump,
  Sentinel,
  LogRoll,
  vineTop,
  ringX,
  ringGap,
  bowY,
  bullY,
  drawFrames,
  radius,
  targetZ,
} from '../rules/skills';
import { color } from './overlay';
import { SetScene } from './set';
import { Grove, tuft, cobble } from './grove';
import { hoop, idol, log, wood, hemp } from './props';

export class VineView extends SetScene<VineJump> {
  private readonly lianas: T.Group[] = [];
  private readonly bars: T.Mesh[] = [];
  private readonly flags: T.Mesh[] = [];
  private readonly wreaths: T.Mesh[] = [];
  private readonly gates: T.Mesh[] = [];
  private readonly lights: T.Sprite[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 19, 19);
    const g = new Grove(this.ws, 19),
      d = g.art;
    g.canopy(-10, -1, 10, 7, 27);
    g.river(5, 0, 75, 40, -0.53);
    g.waterfall(v(3, -0.53, -5.94), 5.16, 10.8, true);
    g.waterfall(v(14.36, -0.53, -6.46), 3.68, 7.91);
    g.gate(v(20, -0.19, -6), 1.48);
    for (let k = 0; k < 18; k++) {
      const t = k * 2.06 - 5;
      const hill = v(27.4, -0.7, -9 + t);
      const top = 4.7 + 2.7 * Math.sin(0.733 * k);
      d.body(
        hill,
        [
          [0, 2.67, 3.06, 0.67],
          [top * 0.83, 2.01, 2.22, 0.86],
          [top, 1.87, 1.98],
        ],
        0x415136,
        F.Basalt,
        8,
      );
      d.oval(offset(hill, 0, top), 2.47, 1.42, 2.2, 0x367926, F.Moss, 9, 4);
      tuft(g.green, g.rng, offset(hill, -1.66, top + 0.36), 1.73, 8);
    }
    // A second arc of forest rings the far end of the landing meadow.
    for (let k = 0; k < 17; k++) {
      const t = k * 2.37,
        top = 9.437 + 2.26 * Math.cos(1.39 * k) + 1.244 * Math.sin(0.81 * k);
      const summit = v(34.86 + 2 * Math.sin(t), -0.924, -22.66 + t);
      d.body(
        summit,
        [
          [0, 4.07, 3.17, 0.53],
          [top * 0.81, 3.22, 2.683, 0.819],
          [top, 2.731, 2.234],
        ],
        0x1b5436,
        F.Basalt,
        7,
      );
      for (const i of [-1, 0, 1]) {
        const q = offset(summit, 0.376 * i, top + 0.745 * Math.sin(i + 1), 1.544 * i);
        d.oval(q, 2.677, 1.716, 2.159, i ? 0x257035 : 0x3f8e2b, F.Moss, 8, 4);
        if (!i) tuft(g.green, g.rng, offset(q, -1.4, 1.105), 2.14, 5);
      }
    }
    for (let k = 0; k < 9; k++) {
      const t = k * 2.53;
      cobble(d, v(25.12 + 0.3 * Math.sin(k), -0.62, -9 + t), 1.68 + 0.97 * Math.sin(0.46 * k), 0x735746);
      g.bloom(v(25.13, 1.14, -9 + t), 1.34);
    }
    // The measuring lines are in metres and share the x-axis of the flight.
    g.court(5.576, 0, 35.05, 9.21, 0, true, 2.4);
    for (let i = 0; i <= 23; i++) {
      const bold = i % 5 === 0;
      d.block(v(i, 0.012, 0), bold ? 0.149 : 0.041, 0.032, 9.12, bold ? 0xffe789 : 0xffeccc, F.Canvas, 0.01);
      d.block(v(i + 0.023, 0.021, -4.33), 0.14, 0.055, 0.43, gilt, F.Gilt, 0.01);
      if (bold) bollard(d, v(i, 0, -4.28), 1.36, 0.118);
    }
    d.post(v(-8.74, -1.42, -2.84), v(-8.12, vineTop + 2, -3.44), 0.767, 0x794628, F.Bark, 11, 0.65);
    d.pipe(
      [v(-8.4, 5.81, -3.22), v(-7.1, 7.89, -2.64), v(-3.83, 8.88, -0.14), v(0, 8.94, 0.16)],
      [0.69, 0.544, 0.41, 0.3],
      wood,
      F.Bark,
      8,
    );
    d.post(v(0, vineTop + 0.18, -4.13), v(0, vineTop + 0.18, 4.13), 0.241, wood, F.Bark, 10);
    bunting(d, v(-8.19, 7.8, -3.31), v(3.76, 8.62, -5.06), 1.74, 16, [0xf74238, 0xffd43a, 0x0c9352, 0x17aaf2]);
    for (const i of seats) {
      const rim = this.prop(
        'Trade wind hoop',
        (a) => {
          a.at(new T.Matrix4().makeRotationZ(PI * 0.5), () => {
            hoop(a, v(), ringGap + 0.093, 0.074, 0xff9b08, 28);
            hoop(a, v(), ringGap + 0.154, 0.04, 0xffeb52);
            hoop(a, v(), ringGap + 0.015, 0.019, 0xfff8bf);
          });
          for (let j = 0; j < 8; j++) {
            const t = j * PI * 0.25,
              y = Math.cos(t) * (ringGap + 0.14),
              z = Math.sin(t) * (ringGap + 0.14);
            a.oval(v(0, y, z), 0.119, 0.088, 0.087, j % 2 === 0 ? 0xffffae : 0xffbc27, F.Gilt, 8, 4);
          }
          for (const sign of [-1, 1])
            a.beam(v(-0.25, 1.224, 0.291 * sign), v(0.19, 1.224), 0.128, 0.076, 0xffe662, F.Gilt, 0.015);
        },
        this.ws.gloss.clone(),
      );
      this.gates.push(rim);
      this.lights.push(this.ws.sprite(this.root, v(), 0xffe966, 2.753, 0.41));
      const rope = this.ws.add('Liana');
      this.lianas.push(rope);
      this.prop(
        'Twisting creeper',
        (a) => {
          const path = slots(24, (j) => v(0, (-6.6 * j) / 23, 0.019 * Math.cos(j * 1.77)));
          a.pipe(path, 0.049, 0x4e7111, F.Cord, 7);
          for (let j = 1; j < 20; j += 3) {
            const p = path[j];
            blade(a, p, 1.6 * j, 0.31, 0.13, 0.084, 0.32, j % 2 ? 0xa4d312 : 0x56ab18, 4);
          }
          for (const j of [0, -6.41]) lash(a, v(0, j), 0.073, 4, 0.031, hemp);
        },
        this.ws.leaves,
        rope,
      );
      this.bars.push(
        this.prop(
          'Swing handle',
          (a) => {
            a.post(v(-0.51, 0), v(0.51, 0), 0.067, 0xe29041, F.Timber, 8);
            for (const side of [-1, 1]) a.oval(v(side * 0.493, 0), 0.07, 0.109, 0.115, color[i], F.Gilt, 8, 4);
          },
          this.ws.gloss,
        ),
      );
      this.flags.push(
        this.prop('Landing stake', (a) => {
          a.post(v(), v(0, 1.18), 0.032, 0xd89e39, F.Timber, 6);
          a.block(v(0.233, 0.984), 0.451, 0.292, 0.062, color[i], F.Canvas, 0.015);
          a.badge(v(0.236, 0.988, 0.035), 0.117, 0.019, 0xffed9d);
        }),
      );
      this.wreaths.push(this.prop('Landing zone', (a) => hoop(a, v(), 0.63, 0.056, color[i]), this.ws.unlit));
    }
    for (const i of [-1, 1]) g.bloom(v(-1.6, 0, i * 4.36), 1.32);
    g.seal();
  }
  protected draw(s: VineJump) {
    let xlo = Infinity,
      xhi = -Infinity,
      ylo = Infinity,
      yhi = -Infinity;
    for (const i of s.active) {
      const p = s.people[i];
      xlo = Math.min(xlo, p.x);
      xhi = Math.max(xhi, p.x);
      ylo = Math.min(ylo, p.y);
      yhi = Math.max(yhi, p.y);
    }
    const range = xhi - xlo;
    const yaw = -1.034 + 0.48 * smooth(1, 12, range);
    const width = Math.max(12.86 + range * 0.93, (yhi - ylo + 4.5) * 2.17);
    this.frame(
      v((xlo + xhi) * 0.5 + 0.46, (ylo + yhi) * 0.5 + 1.36, 0),
      width,
      16.5 + 6 * smooth(0, 17, range),
      yaw,
      29,
    );
    for (const i of seats) {
      const p = s.people[i],
        rope = this.lianas[i],
        bar = this.bars[i],
        flag = this.flags[i],
        wreath = this.wreaths[i];
      const ring = this.gates[i],
        glow = this.lights[i];
      ring.visible = glow.visible = rope.visible = bar.visible = s.mask[i];
      flag.visible = wreath.visible = s.mask[i] && !!p.landed;
      if (!s.mask[i]) continue;
      const z = this.lane(i, 2.34),
        flight = (s.frame - p.released) / 60;
      const line = !p.released && s.through(i);
      const burst = p.boosted && s.frame - p.boosted < 41 ? 1 - (s.frame - p.boosted) / 41 : 0;
      ring.position.set(ringX, s.height, z);
      const close = p.landed || p.x > ringX + 0.471;
      ring.visible = glow.visible = !close;
      ring.scale.setScalar((1 + burst * 0.26) * (1 - smooth(0.02, 0.47, p.x - ringX)));
      const mat = ring.material as T.MeshStandardMaterial;
      mat.emissive.setHex(line ? 0x80ff8f : 0xffbb14);
      mat.emissiveIntensity = line ? 1.139 : 0.196 + burst;
      glow.position.copy(ring.position);
      glow.material.opacity = line ? 0.927 : 0.119 + 0.691 * burst;
      glow.material.color.setHex(line ? 0x18ff6b : 0xffcf2c);
      if (line && this.local.includes(i))
        this.ui.caption('wind' + i, v(ringX, s.height + 1.241, z), '離す！', 'good');
      const tilt = p.released
        ? (p.angle * Math.cos(flight * 1.2) + (p.w / 1.2) * Math.sin(flight * 1.2)) * Math.exp(-flight * 0.12)
        : p.angle;
      const retract = p.released ? 1 - smooth(0.041, 0.371, flight) : 1;
      rope.visible = bar.visible = retract > 0.04;
      rope.scale.y = retract;
      rope.position.set(0.075, vineTop, z + 0.346);
      rope.rotation.z = tilt;
      bar.position.copy(rope.position).add(v(6.6 * retract * Math.sin(tilt), -6.6 * retract * Math.cos(tilt)));
      bar.rotation.y = 0.19;
      const action: Motion = p.landed ? (p.result >= 1000 ? 'happy' : 'land') : p.released ? 'jump' : 'ride';
      const q = v(p.x, p.y + (p.released ? 0.473 * (1 - smooth(0, 0.38, flight)) : 0.473), z);
      const text = p.landed
        ? (p.result / 100).toFixed(2) + 'm'
        : p.released
          ? p.boosted
            ? '追い風！'
            : ''
          : line
            ? '離す！'
            : s.canPump(i)
              ? 'こぐ'
              : '';
      const body = this.actor(
        i,
        q,
        p.landed ? -0.43 : p.released ? 0.15 : 0.19,
        action,
        1.135,
        0,
        undefined,
        text,
      );
      body.rotation.x = p.landed ? 0 : -0.083 * Math.sin(tilt);
      if (p.landed) {
        flag.position.set(p.x - 0.84, 0.03, z);
        wreath.position.set(p.x, 0.04, z);
      }
    }
    const p = s.people[this.focus];
    this.ui.ribbon(
      p.released
        ? p.boosted
          ? '追い風！'
          : '飛距離'
        : s.through(this.focus)
          ? '緑の輪！ 今離そう'
          : '金の輪で追い風',
      p.released ? Math.max(0, p.x).toFixed(2) + ' m' : Math.abs(p.w * 6.6).toFixed(1) + ' m/s',
      !p.released ? Math.abs(p.w) / 1.645 : undefined,
    );
  }
}

export class LogView extends SetScene<LogRoll> {
  private readonly wakes: T.Mesh[] = [];
  private readonly lifelines: T.Mesh[] = [];
  private readonly barrel: T.Group;
  private readonly halos: T.Mesh[] = [];
  private readonly drips: T.Group[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 26);
    const g = new Grove(this.ws, 26),
      d = g.art;
    g.canopy(-15, -0.6, 10, 5, 24);
    g.river(0, 0, 58, 58, -0.112, true);
    g.waterfall(v(7, -0.112, -8.46), 5.65, 9.5, true);
    g.waterfall(v(-2.77, -0.112, -12), 3.35, 8.41);
    g.banks(-14, 6, 8.82);
    g.court(9.51, -3, 4, 9, 0.33);
    g.rail(v(7.69, 0.34, -7), v(7.69, 0.34, 1.3), 4, 1.05, true);
    for (const x of [2.74, 10.91]) {
      idol(d, v(x, 0.04, -7.69), 1.93);
      g.bloom(v(x - 0.26, 0.15, -7), 1.39);
    }
    const trunk = this.ws.add('Balance drum');
    trunk.rotation.y = -PI / 2;
    this.barrel = this.ws.add('Roll', v(), trunk);
    this.prop(
      'Cedar',
      (a) => {
        log(a, 1.206, 10.62);
        for (const k of [-1, 1]) {
          a.at(new T.Matrix4().makeRotationZ(PI * 0.5), () => {
            lash(a, v(0, k * 4.71), 1.214, 5, 0.076);
            hoop(a, v(0, k * 5.133), 1.205, 0.074, gilt);
          });
        }
        for (let i = 0; i < 9; i++) {
          const t = (TAU * i) / 9,
            p = v(0, 1.208 * Math.cos(t), 1.208 * Math.sin(t));
          a.post(offset(p, -4.31), offset(p, 4.31), 0.027, i % 3 === 1 ? 0xffdb72 : 0x5c2b14, F.Plank, 5);
        }
      },
      this.ws.matte,
      this.barrel,
    );
    for (const i of seats) {
      this.lifelines.push(
        this.prop('Braided rescue loop', (a) => {
          a.at(new T.Matrix4().makeRotationX(PI * 0.5), () => {
            hoop(a, v(), 0.23, 0.055, 0xeb8e16);
            hoop(a, v(0, -0.038), 0.236, 0.02, 0xfff19a);
          });
          a.post(v(0, 0.209), v(0, 7.94), 0.061, hemp, F.Timber, 8);
          lash(a, v(0, 0.349), 0.07, 4, 0.041, color[i]);
          // The bright strand twists up through the canopy, out of frame.
          const twist = slots(76, (j) =>
            v(0.055 * Math.cos(j * 1.27), 0.526 + 0.079 * j, 0.055 * Math.sin(j * 1.27)),
          );
          a.pipe(twist, 0.017, 0xffe28b, F.Marble, 5);
          for (let k = 0; k < 4; k++)
            blade(a, v(0, 1.82 + k * 0.762), (k % 2 ? 1 : -1) * 1.25, 0.464, 0.123, 0.126, 0.189, 0x86c51b, 4);
        }),
      );
      this.wakes.push(
        this.prop(
          'Counter warning',
          (a) => {
            hoop(a, v(), 0.711, 0.051, 0xffd605);
            hoop(a, v(), 0.814, 0.023, 0xfff978);
            for (let k = 0; k < 8; k++) {
              const t = k * PI * 0.25;
              a.beam(
                v(0.81 * Math.cos(t), 0.03, 0.81 * Math.sin(t)),
                v(0.926 * Math.cos(t), 0.03, 0.926 * Math.sin(t)),
                0.064,
                0.048,
                0xffec23,
                F.Gilt,
                0.012,
              );
            }
          },
          this.ws.unlit,
        ),
      );
      this.halos.push(this.prop('Balance marker', (a) => hoop(a, v(), 0.612, 0.039, color[i]), this.ws.gloss));
      const wake = this.ws.add('Wake');
      this.drips.push(wake);
      stream(
        this.ws,
        'Splashes',
        {
          count: 41,
          center: v(),
          spread: v(0.41, 0.036, 0.38),
          velocity: v(0, 1.71, 0.08),
          vary: v(1.45, 1.65, 0.87),
          acceleration: v(0, -5.9, 0),
          seconds: [0.44, 0.81],
          radius: [0.024, 0.216],
          color: 0xeefaff,
          alpha: 0.75,
        },
        wake,
      );
    }
    g.seal();
  }
  protected draw(s: LogRoll) {
    this.frame(v(0, this.local.length > 1 ? 2.13 : 1.89, 0), 13.48, 20.8, -0.916, 34);
    const bob = 0.061 * Math.sin(4 * this.time) + 0.038 * Math.sin(3.72 * this.time);
    this.barrel.position.y = bob;
    this.barrel.rotation.x = -s.spin;
    for (const i of seats) {
      const h = this.halos[i],
        p = s.people[i],
        w = this.drips[i];
      const ring = this.wakes[i],
        line = this.lifelines[i];
      line.visible = s.mask[i] && !!p.cling;
      h.visible = s.mask[i] && !p.out;
      ring.visible = h.visible && !!(p.threat || p.cling);
      w.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const t = p.out ? (s.frame - p.out) / 60 : 0,
        drop = Math.min(1, t / 0.42);
      const side = Math.sign(p.angle) || 1;
      const climb = p.cling ? Math.min(1, p.pull / 10) : 0;
      const x = Math.sin(p.angle) * 1.2 + side * (drop * 0.95 - climb * 0.233);
      const y = p.out ? lerp(0.53, -0.68, drop) + bob : Math.cos(p.angle) * 1.211 + bob + 0.173 * climb;
      const z = this.lane(i, 2.64);
      if (line.visible) {
        line.position.set(x - 0.228 * side - 0.186, y + 1.131, z - 0.272 * side + 0.125);
        line.rotation.set(0.013 * Math.sin(s.time * 8), -0.915, 0.296 * side, 'YXZ');
      }
      const action: Motion = p.out
        ? 'swim'
        : p.cling
          ? 'ride'
          : p.kick > 54
            ? 'punch'
            : Math.abs(p.angle) > 0.54
              ? 'scared'
              : Math.abs(p.lean) > 0.27
                ? 'run'
                : 'idle';
      const actor = this.actor(
        i,
        v(x, y, z),
        -0.91 + p.lean * 0.48,
        action,
        1.12,
        p.out ? null : y,
        undefined,
        p.out
          ? ''
          : p.cling
            ? p.angle < 0
              ? '右へ！ →'
              : '← 左へ！'
            : p.threat
              ? '回す！'
              : p.counter && s.frame - p.counter < 36
                ? '反撃＋9'
                : p.saved && s.frame - p.saved < 27
                  ? '回復＋6'
                  : p.angle < -0.56
                    ? '右 →'
                    : p.angle > 0.56
                      ? '← 左'
                      : '',
      );
      actor.rotation.z = p.out
        ? 0
        : p.cling
          ? -p.angle * (0.574 - 0.246 * climb)
          : -p.angle * 0.56 + p.lean * 0.27;
      h.position.set(x, y + 0.023, z);
      h.rotation.z = -p.angle;
      ring.position.copy(h.position).y += 0.035;
      ring.rotation.set(0, p.tilt * this.time * 4, -p.angle, 'ZXY');
      ring.scale.setScalar(
        p.cling ? 0.65 + (0.28 * (p.cling - s.frame)) / 60 : 1 + (0.121 * (p.threat - s.frame)) / 24,
      );
      w.position.set(p.out ? x : side * 1.16, 0.046, z);
      w.scale.setScalar(p.out ? 1 : cap(Math.abs(s.omega) * 0.47, 0.16, 1));
    }
    const p = s.people[this.focus];
    if (!p.out)
      this.ui.ribbon(
        p.cling
          ? 'つかまって！'
          : p.threat
            ? '蹴り返そう！'
            : p.kick
              ? 'バランス'
              : p.rope
                ? '救助ロープ 1'
                : '最後のチャンス',
        p.angle < -0.23 ? '右へ →' : p.angle > 0.23 ? '← 左へ' : '安定',
        p.cling ? (p.cling - s.frame) / 60 : 1 - Math.abs(p.angle) / 1.08,
      );
    else this.ui.ribbon('生存時間', (p.out / 60).toFixed(1) + ' 秒');
  }
}

function bow(d: Clay, i: number) {
  const path = slots(18, (j) => {
    const a = j / 17;
    return v(0, (a - 0.5) * 1.63, -0.344 * Math.sin(PI * a));
  });
  d.pipe(
    path,
    slots(18, (k) => 0.029 + 0.047 * Math.sin((k * PI) / 17)),
    wood,
    F.Timber,
    8,
  );
  for (const k of [-1, 1]) {
    d.oval(v(0, 0.801 * k), 0.067, 0.092, 0.069, gilt, F.Gilt);
    d.oval(v(0, 0.439 * k, -0.247), 0.079, 0.091, 0.074, color[i], F.Marble);
  }
}
function target(d: Clay) {
  const fills = [
    0xfbf4d4, 0xf9eacb, 0x2a2421, 0x352628, 0x00aafa, 0x0587ce, 0xf4301f, 0xe9290f, 0xffcc05, 0xffe034,
  ];
  d.at(new T.Matrix4().makeRotationX(PI * 0.5), () => {
    d.body(
      v(),
      [
        [-0.396, radius * 1.06],
        [-0.057, radius * 1.076],
        [0, radius * 1.024],
      ],
      wood,
      F.Timber,
      40,
    );
    for (let i = 0; i < 10; i++) {
      const r = radius * (1 - i * 0.1);
      d.body(
        v(),
        [
          [i * 0.009, r],
          [(i + 1) * 0.009, r],
        ],
        fills[i],
        F.Marble,
        42,
      );
      if (i % 2 === 0) hoop(d, v(0, i * 0.009 + 0.009), r, 0.014, 0x4c2319, 42);
    }
  });
}
export class ArcheryView extends SetScene<Archery> {
  private readonly boards: T.Group[] = [];
  private readonly bows: T.Group[] = [];
  private readonly strings: T.Mesh[][] = [];
  private readonly arrows: T.Mesh[] = [];
  private readonly apples: T.Mesh[] = [];
  private readonly shine: T.Sprite[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 27, 22);
    this.ctx.scene.fog = new T.FogExp2(0x99d9d8, 0.007);
    const g = new Grove(this.ws, 27);
    g.canopy(-26, 0, 11);
    g.waterfall(v(0.77, -1.28, -22), 6.23, 12.31);
    g.court(0, -7.9, 22.38, 23.6, 0, true, 2.56);
    g.court(0, 0.05, 22.7, 3.75, 0.17);
    g.river(0, -19, 62, 48, -1.28);
    g.banks(-20, 2, 11.8);
    for (const k of [-1, 1]) g.rail(v(k * 10.6, 0.033, -16.99), v(k * 10.6, 0.033, -1.46), 5, 1.3, true);
    for (const i of seats) {
      const board = this.ws.add('Archery lane');
      this.boards.push(board);
      this.prop('Target rings', target, this.ws.gloss, board);
      const fruit = this.prop(
        'Golden mango',
        (a) => {
          a.oval(v(), 0.398, 0.415, 0.273, 0xffb302, F.Gilt, 18, 8);
          a.oval(v(-0.143, 0.173, 0.197), 0.115, 0.067, 0.064, 0xfffcf4, F.Marble, 8, 5);
          a.post(v(0, 0.314), v(0.143, 0.612), 0.034, 0x9c4920, F.Bark, 7, 0.023);
          a.oval(v(0.261, 0.451), 0.244, 0.094, 0.082, 0x6fea32, F.Leaf, 9, 4);
          a.at(new T.Matrix4().makeRotationX(PI * 0.5), () => hoop(a, v(), 0.468, 0.031, 0xfff781, 19));
          a.badge(v(0.048, -0.051, 0.261), 0.164, 0.037, 0xffec78);
        },
        this.ws.gloss,
        board,
      );
      this.apples.push(fruit);
      this.shine.push(this.ws.sprite(board, v(), 0xffd434, 1.49, 0.57));
      this.prop(
        'Tripod',
        (a) => {
          for (const line of [-1, 1])
            a.beam(v(0, 0.07, -0.55), v(line * 0.96, -bullY, -0.71), 0.15, 0.16, wood, F.Bark, 0.022);
          a.block(v(0, -bullY + 0.051, 7.2), 0.055, 0.055, 13.7, color[i], F.Canvas, 0.016);
        },
        this.ws.matte,
        board,
      );
      const b = this.ws.add('Bow');
      this.bows.push(b);
      this.prop('Yew limbs', (a) => bow(a, i), this.ws.gloss, b);
      const strings = slots(2, () =>
        this.prop(
          'Bowstring',
          (a) => a.post(v(0, -0.5), v(0, 0.5), 0.009, 0xfff1d1, F.Cord, 5),
          this.ws.matte,
          b,
        ),
      );
      this.strings.push(strings);
      this.arrows.push(
        this.prop(
          'Bamboo arrow',
          (a) => {
            a.post(v(0, 0, -0.76), v(0, 0, 0.23), 0.034, 0xf6c569, F.Plank, 6);
            a.post(v(0, 0, -0.69), v(0, 0, -0.94), 0.088, 0x73797d, F.Gilt, 6, 0.003);
            for (let j = 0; j < 3; j++) {
              a.at(new T.Matrix4().makeRotationZ((j * TAU) / 3), () =>
                a.block(v(0, 0.066, 0.161), 0.019, 0.13, 0.216, color[i], F.Canvas, 0.008),
              );
            }
          },
          this.ws.gloss,
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Archery) {
    const span = s.active.length === 4 ? 24.06 : s.active.length === 3 ? 20.35 : 16.51;
    const pressure = cap(s.people[this.focus].draw / drawFrames, 0, 1);
    this.frame(v(0, 1.379, -8.78), span, 10.9, 0, s.active.length === 4 ? 19.2 : 16.3);
    for (const i of seats) {
      const p = s.people[i],
        board = this.boards[i],
        b = this.bows[i],
        arrow = this.arrows[i];
      board.visible = s.mask[i];
      b.visible = s.mask[i];
      arrow.visible = s.mask[i];
      if (!s.mask[i]) continue;
      const x = this.lane(i, 4.81),
        t = Math.min(1, p.draw / drawFrames);
      board.position.set(x, bullY, -targetZ);
      const mango = this.apples[i],
        flare = this.shine[i],
        fruit = s.fruit();
      mango.position.set(fruit.x, fruit.y - bullY, 0.339);
      mango.rotation.z = 0.14 * Math.sin(3.4 * this.time);
      mango.visible = flare.visible = !p.gold;
      flare.position.copy(mango.position).z += 0.13;
      const pos = v(x - 0.17, 0.184, 0);
      const motion: Motion = p.impact
        ? p.points > 7
          ? 'cheer'
          : p.points
            ? 'happy'
            : 'sad'
        : p.draw
          ? 'punch'
          : 'idle';
      this.actor(
        i,
        pos,
        p.impact ? -0.17 : PI - 0.28,
        motion,
        1.173,
        pos.y,
        p.fired ? 0.132 : undefined,
        p.impact ? p.points + '点' : this.local.includes(i) ? Math.round(t * 100) + '%' : '',
      );
      b.position.set(x + 0.26, bowY, -0.29);
      b.rotation.x = p.fired ? -0.21 : Math.atan2(p.y, targetZ);
      b.rotation.y = p.fired ? -0.18 : -Math.atan2(p.x, targetZ);
      for (let k = 0; k < 2; k++) {
        const string = this.strings[i][k],
          a = v(0, k ? 0.802 : -0.802),
          q = v(0, 0, p.fired ? 0 : t * 0.586);
        string.position.copy(midway(a, q));
        string.scale.y = a.distanceTo(q);
        string.quaternion.setFromUnitVectors(v(0, 1), q.sub(a).normalize());
      }
      if (!p.fired) {
        arrow.visible = !p.impact;
        arrow.position.set(x + 0.25, bowY, -0.48 + t * 0.63);
        arrow.rotation.copy(b.rotation);
        if (this.local.includes(i)) {
          this.ui.mark('aim' + i, v(x + p.x, bowY + p.y, -targetZ + 0.2), '', 'aim', i);
        }
      } else {
        arrow.position.set(x + p.ax, p.ay, -p.az + 0.95);
        const flyTime = p.az / p.vz;
        arrow.rotation.set(
          Math.atan2(p.vy - 9.81 * flyTime, p.vz),
          -Math.atan2(p.vx + s.wind * flyTime, p.vz),
          0,
        );
      }
      if (p.impact)
        this.ui.mark(
          'impact' + i,
          v(x, bullY + 0.39, -targetZ + 0.25),
          p.gold ? '金の実！ 16点' : p.points ? p.points + '点' : 'ミス',
          p.points > 7 ? 'glow' : '',
        );
    }
    this.ui.ribbon(s.forecast, '金の実 16点', pressure);
  }
}

export class SentinelView extends SetScene<Sentinel> {
  private readonly head: T.Group;
  private readonly shafts: T.Mesh[] = [];
  private readonly eyes: T.Sprite[] = [];
  private readonly path: T.Group[] = [];
  private readonly charge: T.Mesh[] = [];
  private readonly flags: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 31, 18);
    const g = new Grove(this.ws, 31),
      d = g.art;
    g.canopy(-50, -0.33, 12);
    g.banks(-45, 4, 7.46);
    for (const side of [-1, 1])
      for (let n = 0; n < 12; n++) {
        const x = side * (14.55 + 0.53 * Math.cos(n)),
          p = v(x, -1.4, -n * 4.52 + 4.61);
        const h = g.rng.between(5.5, 13.51),
          q = offset(p, 0, h);
        d.body(
          p,
          [
            [0, 3.16, 4.1, 0.47],
            [h * 0.87, 3.37, 3.75, 0.78],
            [h, 3, 2.91],
          ],
          0x344829,
          F.Basalt,
          7,
        );
        d.oval(q, 3.11, 2.64, 3.74, 0x31651e, F.Moss, 8, 4);
        tuft(g.green, g.rng, offset(q, -1.01 * side, 1.24), 2.74, 7);
      }
    g.court(0, -18, 15.6, 48, 0, false, 2.13);
    g.gate(v(0, 0.02, -43), 2.2);
    g.waterfall(v(7.52, -1.2, -43), 3.73, 13.78);
    g.waterfall(v(-7.66, -1.2, -43), 3.74, 12.34);
    plinth(d, v(0, 0, -38.8), 8, 1.22, 7, 0xbd8e53);
    this.head = this.ws.add('Turntable guardian', v(0, 1.18, -38.7));
    this.prop('Red-light guardian', (a) => idol(a, v(), 4.14, true), this.ws.gloss, this.head);
    for (const k of [-1, 1]) {
      const h = v(1.18 * k, 4.47, 2.53);
      this.eyes.push(this.ws.sprite(this.head, h, 0xff1611, 3.72, 0.97));
      const cone = new T.ConeGeometry(3.261, 24, 32, 1, true).rotateX(-PI * 0.5).translate(0, 0, 12);
      const shaft = new T.Mesh(
        cone,
        new T.MeshBasicMaterial({
          color: 0xff3825,
          transparent: true,
          opacity: 0.13,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      shaft.position.copy(h);
      this.head.add(shaft);
      this.shafts.push(shaft);
      for (let j = 0; j < 7; j++) {
        const q = v(6.62 * k, 0, -4.2 - j * 5.87);
        if (j % 2) brazier(this.ws, this.root, d, g.fire, q, 0.83);
        else {
          plinth(d, q, 1.43, 1.35, 1.4);
          idol(d, offset(q, 0, 1.32), 1.17);
        }
        g.bloom(offset(q, 0.66 * k), 1.27);
      }
    }
    d.block(v(0, 0.009, -34), 11.62, 0.033, 0.261, gilt, F.Gilt, 0.013);
    for (const i of seats) {
      const lane = this.ws.add('Statue lane');
      this.prop(
        'Inlaid lane',
        (a) => {
          for (let j = 0; j < 34; j++) a.block(v(0, 0.021, -j), 0.103, 0.028, 0.46, color[i], F.Marble, 0.01);
        },
        this.ws.gloss,
        lane,
      );
      this.path.push(lane);
      this.charge.push(
        this.prop(
          'Starting halo',
          (a) => {
            hoop(a, v(), 0.675, 0.063, 0x32f697);
            hoop(a, v(), 0.786, 0.036, 0xe2ffad);
            for (const dir of [-1, 1])
              for (let j = 0; j < 3; j++) {
                a.beam(
                  v(dir * 0.304, 0.064, 1.21 + j * 0.314),
                  v(0, 0.064, 0.99 + j * 0.314),
                  0.127,
                  0.086,
                  0x7ef66a,
                  F.Marble,
                  0.02,
                );
              }
          },
          this.ws.unlit,
        ),
      );
      this.flags.push(
        this.prop(
          'Ready light',
          (a) => {
            a.oval(v(), 0.329, 0.332, 0.313, 0x14ff95, F.Marble, 16, 8);
            a.oval(v(-0.082, 0.146, 0.265), 0.068, 0.069, 0.062, 0xffffff, F.Marble, 8, 4);
          },
          this.ws.unlit,
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Sentinel) {
    const playing = this.local.filter((i) => s.mask[i] && !s.people[i].finished);
    const players = playing.length ? playing : s.active;
    const distances = players.map((i) => s.people[i].distance);
    const lo = Math.min(...distances),
      hi = Math.max(...distances);
    const mid = Math.min(33.31, lo + 3.4 + Math.max(0, hi - lo - 8) * 0.44);
    this.frame(v(0, 2.23, -mid), 17.64 + Math.max(0, hi - lo - 7) * 0.64, 5.28, 0, 34);
    this.head.rotation.y = PI * (1 - s.gaze);
    for (const beam of this.shafts) {
      beam.visible = s.gaze > 0.58;
      beam.rotation.set(0.172, 0.21 * Math.sign(beam.position.x), 0);
      beam.scale.z = 1.51;
    }
    for (const eye of this.eyes) eye.visible = s.gaze > 0.34;
    this.hemi.color.setHex(s.watching ? 0xffbcb4 : s.green ? 0xbfffad : s.warning ? 0xffe298 : 0xf2ffff);
    for (const i of seats) {
      const p = s.people[i];
      this.path[i].visible = s.mask[i];
      const ring = this.charge[i],
        flag = this.flags[i];
      ring.visible = s.mask[i] && !p.finished && (p.ready || !!p.burst);
      flag.visible = s.mask[i] && !p.finished && s.green;
      if (!s.mask[i]) continue;
      const x = this.lane(i, 2.87);
      this.path[i].position.x = x;
      const motion: Motion = p.finished
        ? 'cheer'
        : p.stun
          ? 'trip'
          : p.speed > 0.43
            ? 'run'
            : s.watching
              ? 'scared'
              : 'stop';
      const q = v(x, 0.038, -p.distance);
      ring.position.copy(q).y += 0.067;
      flag.position.copy(q).add(v(0.846, 1.868, 0));
      this.actor(
        i,
        q,
        p.finished || p.stun ? 0 : PI,
        motion,
        1.15,
        0.038,
        p.speed > 0.43 ? p.stride * 0.32 : undefined,
        p.stun
          ? '−3 m'
          : p.finished
            ? 'ゴール'
            : p.ready
              ? 'ため成功'
              : p.burst
                ? '加速！'
                : s.green
                  ? '離す！'
                  : '',
      );
    }
    const p = s.people[this.focus];
    this.ui.ribbon(
      s.watching
        ? '止まれ！'
        : s.green
          ? '緑！ 今離そう！'
          : s.warning
            ? s.before > 33
              ? '緑で離そう'
              : 'ブレーキ！'
            : p.burst
              ? '加速！'
              : '進め！',
      Math.floor((100 * p.distance) / s.length) + '%',
      p.distance / s.length,
    );
  }
}
