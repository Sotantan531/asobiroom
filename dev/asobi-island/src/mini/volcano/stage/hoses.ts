import { Hoses, windowX, WALL, NOZZLE, flightY, FLIGHT } from '../sim/hoses';
import { Volcanic, type MiniContext, paint, clamp } from './base';
import { Batch, Skin, v, iron, brass, copper, axisZ, medallion, Copies, pick } from './models';
import { fire } from '../../feature/stage/sun';
import { barrel } from '../../feature/stage/island';

function fort(i: number) {
  const b = new Batch(161 + i);
  b.box(v(0, 1.37, -3.49), 4.59, 4.64, 1.03, iron, Skin.Crags, 0.074);
  for (let j = 0; j < 7; j++) {
    for (let n = 0; n < 5; n++) {
      const x = (n - 2) * 0.91;
      b.box(
        v(x, 0.21 + j * 0.438, -3.05),
        0.895,
        0.417,
        0.53,
        pick(b, [0xa27965, 0x84685d, 0x74545c, 0x7d615a]),
        Skin.Stone,
        0.04,
      );
    }
  }
  for (let j = 0; j < 3; j++) {
    const x = windowX(j);
    b.box(v(x, 1.71, WALL), 1.08, 1.34, 0.29, 0x301929, Skin.Crags, 0.073);
    b.box(v(x, 1.1, WALL + 0.08), 1.23, 0.23, 0.62, brass, Skin.Steel, 0.039);
    b.box(v(x, 2.39, WALL + 0.08), 1.23, 0.23, 0.52, copper, Skin.Steel, 0.047);
    b.rod(v(x, 1.45, WALL + 0.151), v(x, 1.45, WALL + 0.172), 0.223, iron, Skin.Steel, 11);
    for (const s of [-1, 1])
      b.rod(v(x + s * 0.48, 1.2, WALL + 0.18), v(x + s * 0.48, 2.37, WALL + 0.18), 0.083, brass, Skin.Steel, 7);
  }
  b.box(v(0, 3.17, -3.39), 4.59, 0.29, 1.53, copper, Skin.Steel, 0.043);
  for (let j = -2; j <= 2; j++) {
    b.box(v(j * 0.937, 3.7, -3.17), 0.742, 0.84, 1.063, 0x9f755b, Skin.Stone, 0.07);
    b.box(v(j * 0.937, 4.17, -3.14), 0.805, 0.139, 1.166, brass, Skin.Steel, 0.047);
  }
  medallion(b, v(0, 3.13, -2.48), 0.417, paint[i]);
  b.box(v(0, -0.57, 3.36), 4.51, 1.14, 3.09, 0x833917, Skin.Wood, 0.076);
  for (let j = 0; j < 9; j++)
    b.box(v((j - 4) * 0.497, 0.018, 3.37), 0.48, 0.11, 3.12, j % 2 ? 0xb16b32 : 0xc26d35, Skin.Deck, 0.039);
  b.box(v(0, -0.11, 4.98), 4.45, 0.31, 0.203, paint[i], Skin.Grit, 0.059);
  barrel(b, v(1.67, 0.077, 3.77), 1.19);
  b.rod(v(0, 0, NOZZLE + 0.31), v(0, 0.69, NOZZLE + 0.31), 0.47, 0x244d71, Skin.Steel, 12, 0.27);
  b.sweep(
    [v(0, 0.36, NOZZLE + 0.49), v(0.21, 0.2, 3.31), v(1.29, 0.159, 3.49), v(1.52, 0.44, 3.68)],
    0.114,
    0x1c8ada,
    Skin.Grit,
    7,
  );
  return b;
}
function hose(i: number) {
  const b = new Batch();
  b.rod(v(0, 0, 0.67), v(0, 0, -0.85), 0.218, paint[i], Skin.Steel, 14, 0.136);
  for (const z of [-0.68, -0.41, 0.31, 0.61]) b.ring(v(0, 0, z), 0.221, 0.066, brass, Skin.Steel, 13, axisZ, 6);
  b.rod(v(0, 0, -0.64), v(0, 0, -0.97), 0.259, iron, Skin.Steel, 11, 0.311);
  b.rod(v(-0.57, 0, 0.22), v(0.53, 0, 0.22), 0.054, copper, Skin.Steel, 8);
  return b;
}
function waterCask() {
  const b = new Batch();
  b.rod(v(0, -0.532), v(0, -0.061), 0.376, 0x159bff, Skin.Grit, 14, 0.482);
  b.rod(v(0, -0.061), v(0, 0.392), 0.482, 0x0dbcee, Skin.Grit, 14, 0.386);
  for (const sign of [-1, 1]) {
    b.rod(v(0, 0.414 * sign - 0.05), v(0, 0.414 * sign + 0.041), 0.456, brass, Skin.Steel, 14);
    b.rod(v(0, 0.301 * sign - 0.036), v(0, 0.301 * sign + 0.016), 0.469, 0x235276, Skin.Steel, 14);
  }
  b.tri(v(0, 0.27, 0.494), v(-0.182, -0.082, 0.49), v(0.182, -0.082, 0.49), 0xdefeff, Skin.Melt);
  b.rod(v(0, -0.088, 0.47), v(0, -0.088, 0.511), 0.181, 0xf1ffff, Skin.Melt, 12);
  return b;
}
export class HosesView extends Volcanic<Hoses> {
  private buildings;
  private cannons;
  private stream;
  private reticle;
  private casks;
  constructor(ctx: MiniContext) {
    super(ctx, 'pier', 12, false, 3.62);
    this.buildings = this.actors.map((_a, i) => fort(i).mesh(this.root, this.material));
    this.cannons = this.actors.map((_a, i) => hose(i).mesh(this.root, this.material));
    const drop = new Batch();
    drop.ball(v(), 0.118, 0.103, 0.258, 0x3fbeff, Skin.Melt, 6, 4);
    this.stream = new Copies(this, drop, 144, false);
    const aim = new Batch();
    aim.ring(v(), 0.397, 0.044, 0x50f2ff, Skin.Melt, 20, axisZ, 5);
    for (let j = -1; j <= 1; j += 2) {
      aim.box(v(j * 0.397, 0), 0.22, 0.048, 0.038, 0xe1faff, Skin.Melt);
      aim.box(v(0, j * 0.397), 0.048, 0.21, 0.038, 0xe1faff, Skin.Melt);
    }
    this.reticle = new Copies(this, aim, 4, false);
    this.casks = new Copies(this, waterCask(), 4, false);
  }
  protected present(s: Hoses) {
    const t = s.time,
      span = 4.62 * s.active.length + 1;
    const tiered = this.splitRows(s, 4.61, 8.42, 5.64, 2.82);
    if (tiered)
      this.cameraTo(v(0, 21.63, 24.76), v(0, this.panels.length > 1 ? 4.24 : 4.68, 1.87), 11.37, 29.68, t);
    else this.cameraTo(v(0, 9.8, 17.66), v(0, 0.62, 1.78), span * 1.13, 11.02, t);
    if (!tiered) this.light(0, 1, 0);
    this.reticle.clear();
    this.casks.clear();
    this.stream.clear();
    for (const [i, m] of this.buildings.entries()) {
      const gun = this.cannons[i];
      m.visible = gun.visible = s.enabled[i];
      if (!m.visible) continue;
      const a = this.actors[i],
        p = s.people[i],
        x = p.x + this.shifts[i].x,
        y = this.shifts[i].y,
        z = this.shifts[i].z;
      m.position.set(x, y, z);
      a.position(x - 0.8, y + 0.096, z + 3.24, 2.33 - p.aim * 0.12, 1.1);
      a.setAction(p.stream ? 'item' : p.low ? 'tired' : 'idle', t);
      const double = s.frame - p.burst < 44 && p.together === 2;
      if (tiered) this.labels.tag(i, v(x - 1.54, y + 1.36, z + 4.19));
      else a.label(this.labels, 1.89, double ? '同時消火！' : p.low ? (s.keys[i].a ? '離す！' : '給水中') : '');
      gun.position.set(x, y + 0.793, z + NOZZLE + 0.57);
      gun.rotation.set(0.349 + Number(p.stream) * 0.038 * Math.cos(t * 43), -Math.atan2(p.aim, 5.2), 0, 'YXZ');
      this.reticle.at(x + p.aim, y + 1.72, z + WALL + (p.tank ? 1.17 : 0.64));
      if (p.tank) {
        const urgent = p.expires - s.frame < 29;
        this.casks.at(
          x,
          y + 1.81 + 0.048 * Math.sin(9 * t),
          z + WALL + 0.48,
          1,
          0,
          0,
          Math.sin(18 * t) * (urgent ? 0.23 : 0.058),
        );
        this.spray.add(x, y + 1.89, z + WALL + 0.56, 1.99, 1.99, urgent ? 0xffdc1e : 0x40ddff, 0.89, 2, t);
        for (const sign of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            const k = (t * 1.67 + j * 0.25) % 1;
            this.stream.at(
              x + sign * (0.41 + 0.79 * k),
              y + 1.89 + 0.47 * Math.sin(k * Math.PI),
              z + WALL + 0.67,
              0.462,
              1.57,
            );
          }
        }
      }
      if (s.frame - p.burst < 28) {
        const u = (s.frame - p.burst) / 28;
        for (let k = 0; k < 32; k++) {
          const r = (k % 2 ? 1 : -1) * (1.02 + (k % 5) * 0.24);
          const h = 0.31 + (k % 8) * 0.265;
          this.spray.add(
            x + r * u,
            y + 1.8 + h * 4 * u * (1 - u) - u,
            z + WALL + 0.93 + 0.4 * Math.cos(k),
            0.19,
            0.29,
            0x50e7ff,
            1 - u,
            4,
            -r,
          );
        }
      }
      for (const [j, f] of p.fires.entries()) {
        const dx = x + windowX(j),
          age = s.frame - f.extinguished;
        if (f.hp) {
          const h = 0.94 + f.hp * 0.091;
          for (const q of [-1, 0, 1])
            fire(
              this.spray,
              dx + q * 0.239,
              y + 1.23,
              z + WALL + 0.29,
              q ? h * 0.65 : h,
              t + j * 0.271 + q * 0.12,
            );
        }
        if ((age >= 0 && age < 46) || (p.hit > s.frame - 4 && Math.abs(p.aim - windowX(j)) < 0.62)) {
          for (let k = 0; k < 11; k++) {
            const u = (k * 0.618 + t * 2.66) % 1;
            this.spray.add(
              dx + u * 0.66 * Math.cos(k),
              y + 1.56 + u * 1.74,
              z + WALL + 0.72,
              0.55 + u,
              0.73,
              0xa7f6ff,
              1 - u,
              0,
            );
          }
        }
      }
      // Extend the discrete droplets back to the actual cannon muzzle.
      const stream = (aim: number, u: number) => {
        const dx = aim * (0.161 + 0.839 * u);
        this.stream.at(
          x + dx,
          y + flightY(u) + 0.055 * (1 - u),
          z + NOZZLE - 0.298 + (WALL - NOZZLE + 0.298) * u,
          1,
          -aim * 0.173,
          0.71 - 1.24 * u,
        );
      };
      if (p.stream) for (let k = 0; k < 4; k++) stream(p.aim, k * 0.042);
      for (const q of p.projectiles) {
        for (let k = 0; k < 4; k++) stream(q.x, clamp((s.frame - q.began + k * 0.75) / FLIGHT));
      }
      this.slots
        .get(i)
        ?.info(
          p.low
            ? s.keys[i].a
              ? '離して給水'
              : '給水中'
            : p.tank
              ? '青タル'
              : double
                ? '+117点'
                : p.stream
                  ? '放水！'
                  : '水量',
          p.saved + '件',
          p.low ? 'alert' : p.tank ? 'nice' : double ? 'gold' : '',
        )
        .gauge(p.water, '#13dcff');
    }
    this.burst(s);
  }
}
