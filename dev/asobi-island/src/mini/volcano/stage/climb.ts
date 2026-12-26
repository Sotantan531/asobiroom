import { Volcanic, type MiniContext, clamp, paint } from './base';
import { Climb, FLOORS, PITCH, SHAFT, SUMMIT, ventRadius, VENT_RADIUS } from '../sim/climb';
import { Batch, Copies, Skin, axisZ, brass, copper, iron, gear, medallion, pick, slate, v } from './models';
import { banner } from '../../feature/stage/sun';
import { pennants } from '../../feature/stage/island';

function rail() {
  const b = new Batch(919);
  for (let i = 0; i < 8; i++) {
    const y = (i * 3 - 0.5) * PITCH;
    b.box(v(0, y, -1), 0.26, 3 * PITCH, 0.64, 0x78311b, Skin.Wood, 0.058);
    for (const x of [-0.131, 0.131]) b.box(v(x, y, -0.68), 0.063, 3 * PITCH, 0.11, brass, Skin.Steel, 0.02);
    b.box(v(0, y, -0.86), 0.39, 0.31, 0.72, iron, Skin.Steel, 0.026);
    b.rod(v(0, y, -0.58), v(0, y, -0.445), 0.078, brass, Skin.Steel, 6);
    const c = i * 3;
    b.beam(v(0.13, y - 2, -1.59), v(1.43, y - 0.89, -1.59), 0.16, 0.15, 0xa75933, Skin.Wood, 0.021);
    b.beam(v(-0.13, y - 2, -1.59), v(-1.43, y - 0.89, -1.59), 0.16, 0.15, 0xa75933, Skin.Wood, 0.021);
    if (c > 0 && c % 2 === 0) medallion(b, v(0, y + 1, -0.63), 0.19);
  }
  return b;
}
function ledge() {
  const b = new Batch(741);
  b.box(v(0, -0.19, -1.65), 0.31, 0.17, 1.51, iron, Skin.Steel, 0.036);
  b.box(v(0, -0.135, -0.45), 1, 0.227, 1.13, 0xc38857, Skin.Stone, 0.061);
  b.box(v(0, -0.171, 0.11), 0.96, 0.116, 0.11, 0xf9ba4c, Skin.Steel, 0.025);
  b.box(v(0, -0.04, 0.13), 0.89, 0.064, 0.063, 0xffda85, Skin.Melt, 0.018);
  for (const x of [-0.382, 0.382]) {
    b.box(v(x, -0.22, -0.39), 0.092, 0.209, 1.19, copper, Skin.Steel, 0.023);
    b.rod(v(x, -0.209, 0.19), v(x, -0.209, 0.242), 0.038, brass, Skin.Steel, 6);
  }
  b.beam(v(-0.27, -0.215, 0.22), v(-0.13, -0.124, 0.22), 0.046, 0.046, 0xffdd73, Skin.Melt);
  b.beam(v(-0.13, -0.124, 0.22), v(0.005, -0.215, 0.22), 0.046, 0.046, 0xffdd73, Skin.Melt);
  b.beam(v(0.016, -0.215, 0.22), v(0.148, -0.124, 0.22), 0.046, 0.046, 0xffdd73, Skin.Melt);
  b.beam(v(0.148, -0.124, 0.22), v(0.276, -0.215, 0.22), 0.046, 0.046, 0xffdd73, Skin.Melt);
  return b;
}
function nozzle(gold = false) {
  const b = new Batch();
  b.box(v(0, -0.082, 0.029), 0.529, 0.21, 0.5, gold ? 0xbb4a0e : 0x10668a, Skin.Steel, 0.037);
  b.rod(v(0, -0.03, 0.03), v(0, 0.05, 0.03), 0.253, gold ? 0xffd413 : 0x56f8ff, Skin.Melt, 12, 0.219);
  b.ring(v(0, 0.046, 0.03), 0.211, 0.031, brass, Skin.Steel, 12);
  for (const sign of [-1, 1])
    for (const y of [-0.097, 0.034]) {
      b.beam(
        v(0, y, 0.29),
        v(sign * 0.144, y - 0.082, 0.29),
        0.043,
        0.053,
        gold ? 0xfffeed : 0x91ffff,
        Skin.Melt,
      );
    }
  return b;
}
function wall() {
  const b = new Batch(11),
    height = FLOORS * PITCH;
  for (let j = 0; j < 18; j++) {
    const y = j * 2.26 - 3.12;
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 2.42 + (j % 2) * 0.61;
      b.rock(
        v(x, y, -5 - b.random() * 0.4),
        1.78,
        2.93 + b.random() * 1.33,
        2.42,
        pick(b, slate),
        Skin.Crags,
        6,
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = 7.52 * s;
    b.box(v(x, 14, -0.78), 0.43, 36, 0.41, 0x973b11, Skin.Wood, 0.053);
    for (let k = 0; k < 6; k++) {
      const y = k * 5.36;
      b.box(v(x, y, -0.81), 1.1, 0.29, 1.22, brass, Skin.Steel, 0.043);
      gear(b, v(x, y, -0.18), 0.57, 0.14, 12, axisZ);
      banner(b, v(x, y + 3.86, -0.56), 0.86, 1.91);
    }
  }
  b.box(v(0, height + 0.3, -1.08), 15.5, 0.33, 0.85, iron, Skin.Steel, 0.048);
  b.box(v(0, height + 2.82, -1.08), 15.81, 0.44, 0.89, copper, Skin.Wood, 0.061);
  b.box(v(0, height + 3, -1.08), 15.82, 0.16, 0.99, brass, Skin.Steel, 0.036);
  medallion(b, v(0, height + 2.89, -0.48), 0.84);
  pennants(
    b,
    v(-7.21, height + 2.58, -0.48),
    v(7.21, height + 2.58, -0.48),
    0.51,
    20,
    [0xff3b0a, 0xfff2cb],
    0.46,
  );
  return b;
}
export class ClimbView extends Volcanic<Climb> {
  private rails;
  private platforms;
  private marker;
  private jets;
  private gold;
  private center = 0;
  private height = 0;
  constructor(ctx: MiniContext) {
    super(ctx, 'shaft', 11);
    this.jets = new Copies(this, nozzle(), 24, false);
    this.gold = new Copies(this, nozzle(true), 4, false);
    this.rails = new Copies(this, rail(), 5, false);
    this.platforms = new Copies(this, ledge(), 4 * (FLOORS + 1));
    const badge = new Batch();
    badge.box(v(0, -0.27, 0.21), 1, 0.051, 0.05, 0xffffff, Skin.Melt, 0.011);
    this.marker = new Copies(this, badge, 4 * (FLOORS + 1), false);
    wall().mesh(this.root, this.material, false);
  }
  protected present(s: Climb, dt: number, reset: boolean) {
    const t = s.time;
    const active = s.active.map((i) => s.people[i]);
    const visible = active.filter((p) => !p.lost && !p.finished);
    if (!visible.length) visible.push(...active.filter((p) => p.finished));
    const high = visible.length ? Math.max(...visible.map((p) => p.y)) : s.lava;
    const low = visible.length ? Math.min(...visible.map((p) => p.y)) : s.lava;
    const center = (high + low) * 0.5 + 1.09;
    const span = Math.max(8.71, (high - low + 5.19) * 1.36);
    this.height += (span - this.height) * (reset ? 1 : clamp(dt * (span > this.height ? 13 : 3.1)));
    this.center += (center - this.center) * (reset ? 1 : clamp(dt * 6.48));
    const pad = active.length * SHAFT;
    const z = Math.max(13.71, this.height * 1.16);
    this.cameraTo(
      v(0.21 * Math.sin(0.42 * t), this.center + 2.48, z),
      v(0, this.center, 0),
      pad + 0.92,
      this.height,
      t,
    );
    this.light(0, this.center, 0);
    this.landscape.floor.position.y = s.lava;
    this.landscape.back.position.y = this.center * 0.44;
    this.jets.clear();
    this.gold.clear();
    this.rails.clear();
    this.platforms.clear();
    this.marker.clear();
    for (let j = 0; j <= active.length; j++) this.rails.at(-pad * 0.5 + j * SHAFT, 0, 0);
    for (const i of s.active) {
      const p = s.people[i],
        a = this.actors[i],
        x = p.base + p.x;
      const y = p.lost ? s.lava - 0.54 : p.y;
      const age = (s.frame - p.lost) / 60;
      const show = !p.lost || age < 0.42;
      const finalJet = p.jet && p.floor === SUMMIT;
      const landed = (s.frame - p.land) / 60;
      if (show) {
        a.position(x, y + 0.035, 0.19, p.vx * 0.141, 0.734, Math.max(p.floor * PITCH, s.lava));
        a.shadow.visible = !p.lost && !p.air;
        a.setAction(
          p.lost
            ? 'fall'
            : p.finished
              ? 'cheer'
              : p.air
                ? 'jump'
                : landed < 0.11
                  ? 'land'
                  : Math.abs(p.vx) > 0.39
                    ? 'run'
                    : 'idle',
          t,
          1,
          p.air ? p.air / 60 : undefined,
        );
        if (!p.lost)
          a.label(this.labels, 1.87, p.finished ? '登頂！' : finalJet ? '頂上へ！' : p.jet ? '3段！' : '');
        if (p.jet)
          for (let j = 0; j < 9; j++) {
            const u = (j / 9 + (s.frame - p.lastJet) * 0.096) % 1;
            this.spray.add(
              x + 0.18 * Math.cos(j * 7),
              y - u * 0.9,
              0.21,
              0.141 + 0.11 * u,
              0.19 + 0.29 * u,
              finalJet ? 0xffe151 : 0x61efff,
              1 - u,
              1,
            );
          }
      } else a.hide();
      for (let n = 0; n <= FLOORS; n++) {
        const h = n * PITCH;
        if (
          h < s.lava - 0.29 ||
          Math.abs(h - this.center) > Math.max(this.height, pad / this.camera.aspect) * 0.61 + 1
        )
          continue;
        const width = s.ledges[n].width,
          xx = p.base + s.position(n);
        this.platforms.at(xx, h, 0, width, 0, 0, 0, undefined, 1, 1);
        this.marker.at(
          xx,
          h,
          0,
          width * 0.7,
          0,
          0,
          0,
          n === FLOORS ? 0xffcc08 : n === s.next(i) ? 0xffffff : paint[i],
          1,
          1,
        );
        if (s.available(i, n) && n > p.floor && !p.lost && !p.finished) {
          const xx = p.base + s.vent(n);
          const special = n === SUMMIT;
          (special ? this.gold : this.jets).at(xx, h, 0, ventRadius(n) / VENT_RADIUS);
          this.spray.add(xx, h + 0.07, 0.16, 0.98, 0.84, special ? 0xffbe07 : 0x19fefe, 0.67);
          for (let j = 0; j < 6; j++) {
            const u = (j / 6 + t * 1.8) % 1;
            this.spray.add(
              xx + 0.104 * Math.cos(j * 13),
              h + 0.13 + 0.74 * u,
              0.16,
              0.079,
              0.33,
              special ? 0xffea43 : 0x7affff,
              1 - u,
              special ? 3 : 4,
            );
          }
        } else if (n === s.next(i) && !p.lost) {
          this.spray.add(xx, h + 0.12, -0.04, width * 1.39, 0.39, 0xffef51, 0.61);
          this.spray.add(xx, h + 0.15, -0.04, 0.41, 0.39, 0xffffaf, 0.95, 3, t * 2);
        }
      }
      const panel = this.slots.get(i);
      if (panel) {
        const risk = y - s.lava < 1.37;
        const shared = this.panels.length > 1;
        const jet = s.available(i, s.next(i));
        const launch =
          s.next(i) === SUMMIT ? (shared ? '金へ！' : '金の噴気口！') : shared ? '青へ！' : '青い噴気口！';
        panel
          .info(
            p.lost
              ? '記録'
              : p.finished
                ? '登頂！'
                : finalJet
                  ? '頂上へ！'
                  : p.jet
                    ? shared
                      ? '3段！'
                      : '3段ジャンプ！'
                    : jet
                      ? launch
                      : risk
                        ? 'マグマ！'
                        : '上へ！',
            p.lost || p.finished
              ? p.best + '段'
              : (shared ? '溶岩 ' : '溶岩まで ') + Math.max(0, y - s.lava).toFixed(1) + 'm',
            p.lost ? 'lost' : p.finished ? 'gold' : risk ? 'alert' : 'nice',
          )
          .gauge(p.best / FLOORS, '#5be543');
      }
    }
    for (let i = 0; i < 47; i++) {
      const a = (i * 0.618 + t * 0.94) % 1;
      this.spray.add(
        Math.sin(i * 19.63) * 7.85,
        s.lava + 0.07 + a * (1 - a) * 1.52,
        0.17 + 0.27 * Math.sin(i),
        0.14,
        0.28,
        0xffd51b,
        1 - a,
        4,
      );
    }
    this.burst(s);
  }
}
