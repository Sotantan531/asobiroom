import { Volcanic, type MiniContext, paint } from './base';
import { Rolling, RELEASE, SIDE, AIM_LIMIT, BALL } from '../sim/rolling';
import { Batch, Copies, Skin, v, tau, polar, brass, bronze, iron, copper, medallion } from './models';
import { banner } from '../../feature/stage/sun';

function court() {
  const b = new Batch(184);
  b.box(v(0, -0.58, 0.13), 11.9, 1.06, 14.84, 0x564050, Skin.Crags, 0.15);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 1.49;
    b.box(v(x, -0.12, 0.13), 1.48, 0.241, 14.45, i % 2 ? 0x35657a : 0x376176, Skin.Steel, 0.046);
    for (let k = -6; k <= 5; k++) {
      const z = k * 1.11;
      b.box(v(x, 0.007, z), 1.32, 0.009, 0.018, 0xffe1a7, Skin.Grit);
    }
    b.tri(v(x - 0.16, 0.021, 3.58), v(x + 0.16, 0.021, 3.58), v(x, 0.021, 3.22), brass, Skin.Grit);
  }
  b.box(v(0, 0.011, RELEASE + 0.65), 10.46, 0.013, 0.13, 0xffde8c, Skin.Grit);
  for (const side of [-1, 1]) {
    const x = (SIDE + BALL + 0.26) * side;
    b.box(v(x, 0.21, 0.24), 0.51, 0.63, 14.43, 0x88340c, Skin.Wood, 0.073);
    b.box(v(x, 0.56, 0.24), 0.48, 0.13, 14.47, copper, Skin.Steel, 0.038);
    b.box(v(x - side * 0.22, 0.22, 0.24), 0.12, 0.17, 14.47, 0xff7442, Skin.Melt, 0.023);
    for (let i = 0; i < 11; i++) {
      const z = i * 1.31 - 6.33;
      b.box(v(x, 0.35, z), 0.61, 0.69, 0.16, brass, Skin.Steel, 0.05);
      b.rod(v(x, 0.68, z), v(x, 0.75, z), 0.077, iron, Skin.Steel, 7);
    }
    b.rod(v(side * 5.74, -3.77, -6.61), v(side * 5.74, 3, -6.61), 0.29, bronze, Skin.Steel, 10);
    banner(b, v(side * 5.76, 2.87, -6.49), 1.31, 2.16);
  }
  b.box(v(0, 0.21, -6.93), 11.41, 0.64, 0.39, 0x863820, Skin.Wood, 0.091);
  for (let i = -4; i <= 4; i++) b.box(v(i * 1.25, 0.24, -6.93), 0.18, 0.69, 0.52, brass, Skin.Steel, 0.023);
  return b;
}
function goal() {
  const b = new Batch();
  const colors = [0xf2252e, 0xfff1d5, 0xffc330, 0xfff2cf, 0xe93420];
  for (let i = 0; i < 5; i++) {
    const n = 39,
      r1 = 0.477 * i,
      r2 = 0.477 * (i + 1);
    for (let k = 0; k < n; k++) {
      const a = (tau * k) / n,
        d = (tau * (k + 1)) / n;
      b.quad(polar(a, r1), polar(d, r1), polar(d, r2), polar(a, r2), colors[i], Skin.Grit, 0.91, 1.23);
    }
  }
  b.seal(v(0, 0.021), 0.39, 5, v(1, 0, 0), v(0, 0, -1));
  return b;
}
function ball(i: number) {
  const b = new Batch();
  b.ball(v(), BALL, BALL, BALL, iron, Skin.Steel, 20, 14);
  b.ring(v(), BALL - 0.021, 0.071, paint[i], Skin.Melt, 28);
  for (const y of [-0.19, 0.19]) b.ring(v(0, y), 0.438, 0.026, brass, Skin.Steel, 23);
  for (const s of [-1, 1]) {
    const start = b.size;
    medallion(b, v(0, 0, BALL * 0.948), 0.221, paint[i]);
    b.deform((q) => q.applyAxisAngle(v(1, 0, 0), s * Math.PI * 0.5), start);
  }
  return b;
}
export class RollingView extends Volcanic<Rolling> {
  private flag;
  private balls;
  private lane;
  private halos;
  constructor(ctx: MiniContext) {
    super(ctx, 'vault', 11);
    court().mesh(this.root, this.material);
    this.flag = goal().mesh(this.root, this.material, false);
    this.balls = this.actors.map((_, i) => ball(i).mesh(this.root, this.material));
    const mark = new Batch();
    mark.rod(v(0, -0.01), v(0, 0.011), 0.094, 0xffffff, Skin.Melt, 9);
    this.lane = new Copies(this, mark, 95, false);
    const halo = new Batch();
    halo.ring(v(), 0.567, 0.043, 0xffffff, Skin.Melt, 18);
    this.halos = new Copies(this, halo, 4, false);
  }
  protected present(s: Rolling) {
    const t = s.time;
    const tilt = s.phase === 'aim' ? 0 : Math.min(1, s.elapsed / 72);
    const slide = s.phase === 'result' ? Math.max(0, 1 - s.elapsed / 81) : tilt;
    const lean = this.reduced ? 0 : slide * 0.69 * Math.sign(s.target.x);
    this.cameraTo(v(lean, 12.68, 14.26), v(0, 0.15, 2.62 - 0.17 * slide), 14.36, 13.72, t);
    this.light(0, 0, 0.39);
    const { x, z } = s.target;
    this.flag.position.set(x, 0.052, z);
    this.spray.add(x, 0.24, z, 0.34, 0.42, 0xfff59e, 0.85, 3, t * 2);
    this.lane.clear();
    this.halos.clear();
    for (const [i, m] of this.balls.entries()) {
      const p = s.people[i],
        a = this.actors[i],
        aim = s.phase === 'aim',
        rest = s.phase === 'result';
      m.visible = s.enabled[i] && (aim || p.launched);
      if (!s.enabled[i]) continue;
      const shot = s.phase === 'roll' && s.elapsed < 24;
      a.position(p.start, 0.028, RELEASE + 1.21, Math.PI - p.direction, 0.93);
      a.setAction(
        shot ? 'punch' : rest ? (p.distance < 1.26 ? 'cheer' : 'sad') : p.hold && !p.locked ? 'scared' : 'idle',
        t,
        1,
        shot ? s.elapsed / 60 : undefined,
      );
      a.label(this.labels, 1.87, rest ? (p.launched ? '+' + p.reward : '未投') : p.locked && aim ? 'OK' : '');
      m.position.set(p.x, 0.066 + BALL, p.z);
      m.rotation.set(p.rollX, t * 0.14, p.rollZ);
      if (m.visible) this.halos.at(p.x, 0.081, p.z, 1, 0, 0, 0, paint[i]);
      if (aim) {
        const dx = Math.sin(p.direction),
          dz = -Math.cos(p.direction);
        for (let j = 0; j < 18; j++) {
          const d = 0.67 + j * 0.363;
          const xx = p.x + dx * d,
            zz = p.z + dz * d;
          if (Math.abs(xx) > SIDE + 0.24) break;
          const r = 0.54 + 0.43 * (j % 4 === 0 ? 1 : 0);
          this.lane.at(xx, 0.093, zz, r, 0, 0, 0, paint[i]);
        }
      } else if (s.phase === 'roll' && p.launched) {
        for (let j = 0; j < 7; j++) {
          const u = j / 6;
          this.spray.add(
            p.x - 0.141 * p.vx * u,
            0.17,
            p.z - 0.141 * p.vz * u,
            0.42,
            0.32,
            paint[i],
            0.51 * (1 - u),
          );
        }
      }
      const panel = this.slots.get(i);
      if (!panel) continue;
      if (aim) {
        const left = Math.max(0, (AIM_LIMIT - s.elapsed) / 60);
        const cue = p.locked ? '決定' : p.hold ? '強さ' : '長押し';
        panel
          .info(
            cue,
            p.locked ? Math.round(p.power * 100) + '%' : left.toFixed(1) + '秒',
            p.locked ? 'nice' : left < 1 ? 'alert' : '',
          )
          .gauge(p.power, '#ffae0c');
      } else {
        const dist = p.launched ? Math.round(p.distance * 100) + ' cm' : '未投';
        panel.info(dist, rest ? '+' + p.reward + '点' : '転がし中', p.distance < 1.45 ? 'gold' : '').gauge();
      }
    }
    this.burst(s);
  }
}
