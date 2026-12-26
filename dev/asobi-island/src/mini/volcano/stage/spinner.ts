import { Spinner, STOMP_WINDOW } from '../sim/spinner';
import { Volcanic, clamp, paint, type MiniContext } from './base';
import { Batch, Skin, axisZ, brass, copper, gear, iron, medallion, plinth, polar, tau, v } from './models';
import { torch, fire } from '../../feature/stage/sun';

function furnace() {
  const b = new Batch(97);
  for (const [y, r, h, c] of [
    [-4.3, 1.32, 3.6, iron],
    [-0.81, 1.41, 0.21, copper],
    [-0.56, 1.31, 0.34, 0x9e471c],
    [-0.17, 1.22, 0.12, brass],
    [-0.1, 0.53, 2.35, iron],
  ]) {
    b.rod(v(0, y), v(0, y + h), r, c, Skin.Steel, 18);
  }
  for (let n = 0; n < 14; n++) {
    const a = (n * tau) / 14;
    b.rod(polar(a, 0.52, 0.02), polar(a, 0.52, 1.83), 0.063, 0xff4e09, Skin.Melt, 7);
    b.box(
      polar(a, 1.26, -0.39),
      0.38,
      0.21,
      0.19,
      n % 2 ? brass : 0xff5500,
      n % 2 ? Skin.Steel : Skin.Melt,
      0.025,
      a,
    );
  }
  for (const y of [0.02, 0.93, 1.91]) gear(b, v(0, y), y === 0.02 ? 1.26 : 0.84, 0.14, 14);
  for (const s of [-1, 1]) {
    b.ring(v(0.72 * s, 1.89), 0.21, 0.04, copper, Skin.Steel, 11, axisZ, 5);
  }
  b.rod(v(0, 1.96), v(0, 2.3), 0.39, copper, Skin.Steel, 11, 0.55);
  medallion(b, v(0, 1.01, 0.61), 0.39);
  torch(b, v(0, 2.42), 1.31);
  return b;
}
function arm(low: boolean) {
  const b = new Batch();
  const bright = low ? 0xffde23 : 0x17f3ff,
    base = low ? 0xff9502 : 0x006bff;
  b.rod(v(0, 0, 0.4), v(0, 0, 5.71), 0.185, bright, Skin.Melt, 12);
  b.rod(v(0, 0, 0.24), v(0, 0, 1.25), 0.29, copper, Skin.Steel, 10);
  for (const y of [0.81, 1.21, 2.08, 4.93, 5.35]) {
    b.rod(v(0, 0, y - 0.083), v(0, 0, y + 0.083), 0.26, iron, Skin.Steel, 10);
    b.ring(v(0, 0, y - 0.072), 0.245, 0.035, brass, Skin.Steel, 12, axisZ, 5);
    b.ring(v(0, 0, y + 0.072), 0.245, 0.035, brass, Skin.Steel, 12, axisZ, 5);
  }
  for (let a = 0; a < 2; a++)
    b.sweep(
      Array.from({ length: 70 }, (_, j) => {
        const q = j * 0.57 + Math.PI * a;
        return v(0.18 * Math.cos(q), 0.18 * Math.sin(q), 1.07 + j * 0.063);
      }),
      0.072,
      base,
      Skin.Melt,
      6,
    );
  b.ball(v(0, 0, 5.56), 0.33, 0.33, 0.33, base, Skin.Melt, 10, 6);
  b.ring(v(0, 0, 5.56), 0.34, 0.059, brass, Skin.Steel, 14, axisZ, 6);
  b.ring(v(0, 0, 5.56), 0.34, 0.049, brass, Skin.Steel, 14);
  medallion(b, v(0, 0, 5.85), 0.21);
  if (low)
    for (const z of [2.64, 3.95, 4.56]) {
      medallion(b, v(0, 0.223, z), 0.303, 0xffc913, false);
      b.ring(v(0, 0.244, z), 0.278, 0.041, 0xffec54, Skin.Melt, 14);
    }
  return b;
}

export class SpinnerView extends Volcanic<Spinner> {
  private posts;
  private arms;
  private core;
  constructor(ctx: MiniContext) {
    super(ctx, 'kiln');
    this.landscape.floor.position.y = -2.78;
    this.core = furnace().mesh(this.root, this.material);
    this.posts = this.actors.map((_a, i) => {
      const b = new Batch(53);
      plinth(b, v(), 1.41, paint[i], 3.87);
      for (let k = 0; k < 10; k++) {
        const a = (k * tau) / 10;
        b.beam(polar(a, 1.29, -0.63), polar(a, 1.09, -2.93), 0.27, 0.21, copper, Skin.Steel, 0.035);
        b.rod(polar(a + 0.25, 1.22, -0.63), polar(a + 0.25, 1.19, -2.93), 0.064, paint[i], Skin.Melt, 6);
      }
      return b.mesh(this.root, this.material);
    });
    this.arms = [arm(true), arm(false)].map((b) => b.mesh(this.root, this.material));
  }
  protected present(s: Spinner) {
    const t = s.time;
    const crowded = this.panels.length > 1 && this.camera.aspect > 1.24;
    this.cameraTo(
      v(0.52 * Math.sin(t * 0.34), 6.35, 13.19),
      v(0, crowded ? 1.014 : 1.06, crowded ? 0.32 : 0),
      13.96,
      crowded ? 9.92 : 9.58,
      t,
    );
    this.core.rotation.y = s.angle * 0.29;
    fire(this.spray, 0, 2.42, 0, 1.35, t);
    for (const i of [0, 1]) {
      const low = s.low(i),
        h = 1.52 - 1.029 * low;
      const arm = this.arms[low > 0.5 || (low === 0.5 && i === 0) ? 0 : 1];
      arm.position.y = h;
      arm.rotation.y = s.angle + i * Math.PI;
      for (let k = 0; k < 47; k++) {
        const u = (k * 0.618 + t * 2.95) % 1;
        const a = arm.rotation.y - 0.24 * u;
        const d = 1.16 + (k % 13) * 0.378;
        const radius = 0.067 + 0.095 * (k % 3);
        this.spray.add(
          Math.sin(a) * d,
          h + u * 0.46 * Math.sin(k * 9.6),
          Math.cos(a) * d,
          radius,
          radius,
          low > 0.5 ? 0xff9d0a : 0x50eeff,
          0.82 * (1 - u),
          k % 4 === 0 ? 3 : 1,
        );
      }
    }
    for (const [i, m] of this.posts.entries()) {
      m.visible = s.enabled[i];
      if (!m.visible) continue;
      const p = s.people[i],
        a = this.actors[i],
        e = s.next(i),
        after = s.frame - p.stamp;
      m.position.set(p.x, 0, p.z);
      a.position(p.x, p.height + 0.022, p.z, -0.21 * Math.sign(p.x), 1.06, 0.014);
      a.setAction(
        p.stun ? 'hit' : p.air ? 'jump' : p.duck ? 'slide' : s.done ? 'cheer' : 'idle',
        t,
        1,
        p.air ? p.air / 60 : p.duck ? 0.12 + Math.min(0.23, p.duck / 60) : undefined,
      );
      const left = s.window(i);
      if (left) {
        for (let j = 0; j < 2; j++) {
          const u = 1 - left / STOMP_WINDOW;
          const w = 1.4 - 0.64 * u + j * 0.15;
          this.spray.add(p.x, 0.28, p.z, w * 1.54, w * 0.62, 0xffff36, 0.98, 2);
        }
      }
      if (s.frame - p.impact < 19) this.spray.burst(v(p.x, 0.16, p.z), (s.frame - p.impact) / 60, 1.08);
      const cue = e?.low ? 'ジャンプ' : 'しゃがむ';
      a.label(
        this.labels,
        p.duck ? 1.18 : 1.97,
        left ? '↓ 踏む！' : after < 23 ? p.feedback : e && e.left < 0.91 ? cue : '',
      );
      const panel = this.slots.get(i);
      if (!panel) continue;
      if (left) {
        panel.info('↓ しゃがむ！', p.points + '点', 'gold').gauge(left / STOMP_WINDOW, '#ffff64');
      } else if (e) {
        const hit = after < 15;
        panel
          .info(
            hit ? p.feedback : cue,
            p.points + '点',
            hit ? (p.stun ? 'alert' : 'gold') : e.left < 0.29 ? 'alert' : e.low ? 'gold' : 'nice',
          )
          .gauge(clamp(e.left / 1.37), e.low ? '#ffbb18' : '#2ef6fc');
      } else panel.info(p.feedback, p.points + '点', p.stun ? 'alert' : 'nice').gauge();
    }
    this.burst(s);
  }
}
