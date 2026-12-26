import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Furnace, seconds, VISIBLE, TOP_UP_COST } from '../sim/furnace';
import {
  Batch,
  Skin,
  v,
  at,
  Copies,
  axisZ,
  copper,
  iron,
  brass,
  bronze,
  medallion,
  gear,
  pick,
} from './models';
import { fire } from '../../feature/stage/sun';
import { Tags } from './tags';

function kiln(i: number) {
  const b = new Batch(103 + i);
  const bricks = [0x6b3931, 0x934530, 0x643d3f, 0x7c443c, 0x9f634e];
  b.box(v(0, -0.41, 0), 3.87, 0.76, 4.81, pick(b, bricks), Skin.Crags, 0.094);
  b.box(v(0, -0.24, 2.42), 3.79, 0.34, 0.19, copper, Skin.Steel, 0.048);
  b.box(v(0, -0.19, 2.56), 3.11, 0.15, 0.11, paint[i], Skin.Grit, 0.046);
  medallion(b, v(0, -0.23, 2.69), 0.33);
  for (let j = 0; j < 4; j++)
    for (let k = 0; k < 3; k++) {
      b.box(v(-1.44 + j * 0.96, 0.014, k * 1.52 - 1.54), 0.941, 0.12, 1.49, 0x9e725c, Skin.Stone, 0.038);
    }
  b.box(v(0.51, 1.43, -1.67), 2.51, 2.95, 1.27, 0x4b2726, Skin.Crags, 0.084);
  const o = v(0.51, 1.16, -0.98);
  b.rod(at(o, 0, 0, -0.16), o, 0.89, 0xf64a0f, Skin.Melt, 21);
  b.ring(at(o, 0, 0, 0.08), 0.934, 0.151, bronze, Skin.Steel, 19, axisZ, 6);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    b.rod(
      at(o, 0.94 * Math.sin(a), 0.94 * Math.cos(a), 0.09),
      at(o, 0.94 * Math.sin(a), 0.94 * Math.cos(a), 0.25),
      0.065,
      brass,
      Skin.Steel,
      6,
    );
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const c = pick(b, bricks);
      b.box(v(0.51 + side * 1.16, 0.31 + j * 0.464, -1.1), 0.39, 0.452, 0.81, c, Skin.Stone, 0.039);
    }
    b.rod(
      v(0.51 + side * 0.86, 2.78, -1.51),
      v(0.51 + side * 0.86, 4.48, -1.51),
      0.37,
      iron,
      Skin.Steel,
      10,
      0.27,
    );
    for (let j = 0; j < 3; j++) {
      b.rod(
        v(0.51 + side * 0.86, 2.92 + j * 0.72, -1.51),
        v(0.51 + side * 0.86, 3.06 + j * 0.72, -1.51),
        0.41 - j * 0.034,
        copper,
        Skin.Steel,
        10,
      );
    }
  }
  b.box(v(0.51, 2.62, -1.38), 2.61, 0.17, 1.77, brass, Skin.Steel, 0.038);
  b.box(v(0.51, 2.93, -1.38), 2.79, 0.31, 1.96, copper, Skin.Steel, 0.07);
  gear(b, v(0.51, 2.72, -0.43), 0.46, 0.098, 11, axisZ);
  medallion(b, v(0.51, 2.72, -0.31), 0.34, paint[i]);
  for (let j = 0; j < 5; j++) {
    const x = 0.51 + (j - 2) * 0.27;
    b.rod(v(x, 1.28, -0.66), v(x, 2.09, -0.66), 0.047, iron, Skin.Steel, 7);
  }
  b.box(v(0.51, 0.48, 0.31), 1.13, 0.81, 2.53, pick(b, bricks), Skin.Stone, 0.116);
  for (let j = 0; j < 10; j++) {
    b.rod(v(-0.15, 0.91, -0.78 + j * 0.237), v(1.17, 0.91, -0.78 + j * 0.237), 0.105, iron, Skin.Steel, 8);
  }
  for (const side of [-1, 1]) {
    b.box(v(0.51 + side * 0.64, 0.91, 0.29), 0.13, 0.31, 2.76, brass, Skin.Steel, 0.041);
  }
  b.box(v(0.51, 0.45, 1.64), 1.21, 0.81, 0.23, iron, Skin.Steel, 0.114);
  gear(b, v(0.51, 0.45, 1.78), 0.32, 0.16, 10, axisZ);
  return b;
}
function ingot() {
  const b = new Batch();
  b.box(v(0, 0.195), 0.94, 0.412, 1.25, 0xfafcfb, Skin.Steel, 0.074);
  b.deform((q) => v(q.x * (1 - 0.47 * q.y), q.y, q.z * (1 - 0.39 * q.y)));
  b.seal(v(0, 0.414), 0.292, 5, v(1, 0, 0), v(0, 0, -1), 0xffea63);
  return b;
}
export class FurnaceView extends Volcanic<Furnace> {
  private ovens;
  private bars;
  private signs;
  private waiting = -1;
  private heardAt = [-1, -1, -1, -1];
  constructor(ctx: MiniContext) {
    super(ctx, 'forge', 9, false, 1.82);
    this.ovens = this.actors.map((_, i) => kiln(i).mesh(this.root, this.material));
    this.bars = new Copies(this, ingot(), 4);
    this.signs = new Tags(this);
  }
  protected present(s: Furnace) {
    const t = s.time,
      span = s.active.length * 3.92 + 1.09;
    const reveal = !!s.reveal;
    if (this.splitRows(s, 3.92, 6.68)) this.cameraTo(v(0, 9.12, 20.43), v(0, 4.19, 0.27), 9.45, 20.39, t);
    else this.cameraTo(v(0, 5.1, 13.47), v(0, 1.28, 0.41), span, Math.max(6.47, span / 1.83), t);
    if (this.waiting !== s.round) {
      this.waiting = s.round;
      this.heardAt.fill(-1);
    }
    this.bars.clear();
    for (const [i, m] of this.ovens.entries()) {
      const a = this.actors[i],
        p = s.people[i];
      m.visible = s.enabled[i];
      if (!m.visible) continue;
      const local = this.slots.get(i),
        show = !!local && this.panels.length === 1;
      const valid = p.start && p.stop;
      const timer = show && !reveal ? s.ownTimer(i) : { ...p, again: 0, end: 0 };
      const active = show && !reveal ? !!timer.start && (!timer.stop || (!!timer.again && !timer.end)) : true;
      const y = this.shifts[i].y,
        mid = p.x + this.shifts[i].x;
      const x = mid + 0.51;
      const success = valid && p.reward + (p.twice ? TOP_UP_COST : 0) >= 509;
      const u = reveal ? clamp((s.frame - s.reveal) / 24) : 0;
      m.position.set(mid, y, 0);
      const z = active ? 0.06 + 0.91 * u : 0.97;
      const tint = reveal ? (success ? 0xffb82c : 0x776275) : active ? 0xff4c0d : 0xb6aebb;
      this.bars.at(x, y + 1.06, z, 1, 0, 0, 0, tint);
      a.position(mid - 0.71, y + 0.114, 0.72, 0.47, 1.19);
      const gesture = reveal ? (success ? 'cheer' : 'sad') : active ? 'item' : 'idle';
      a.setAction(gesture, t);
      if (!reveal) a.label(this.labels, 1.94);
      else
        this.signs.add(
          mid - 0.56,
          y + 2.79,
          0.74,
          valid ? (p.twice ? '合計 ' : '') + seconds(p.measured) + '秒' : '時間切れ',
          success ? 'nice' : 'alert',
        );
      fire(this.spray, x, y + 1.02, -0.75, 1.34, t * 0.76);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const k = (t * 0.42 + j * 0.618) % 1;
          this.spray.add(
            x + side * 0.86 + 0.13 * Math.sin(j + 4 * k),
            y + 4.59 + 1.83 * k,
            -1.51,
            0.56 + k,
            0.61 + k,
            0xf8c2ac,
            0.7 * (1 - k),
          );
        }
      }
      if (active) {
        this.spray.add(x, y + 1.27, z, 0.94, 1.18, reveal && success ? 0xfef168 : 0xff4405, 0.89);
        this.spray.add(x, y + 1.24, z + 0.41, 1.07, 0.51, 0xff7806, 0.53);
      }
      if (local) {
        const elapsed = timer.start ? (timer.stop || s.frame) - timer.start : 0,
          time = elapsed <= VISIBLE ? seconds(elapsed) + '秒' : '？.？？秒';
        if (reveal) {
          const d = p.measured - s.target;
          local.info(
            valid ? (d >= 0 ? '+' : '') + seconds(d) + '秒' : '時間切れ',
            '+' + p.reward + '点',
            success ? 'gold' : '',
          );
        } else if (!show) local.info('合計' + (s.target / 60).toFixed(1) + '秒', '2回まで', 'gold');
        else if (timer.end) local.info('完了', '結果を待とう', 'nice');
        else if (timer.again) local.info('追加加熱', '離すと完了', 'alert');
        else if (timer.stop) local.info('もう1回可', '追加は−' + TOP_UP_COST + '点', 'nice');
        else if (timer.start) local.info('加熱中', time, 'alert');
        else local.info('長押し', (s.target / 60).toFixed(1) + '秒', 'gold');
        const lit = timer.again || timer.start;
        if (this.heardAt[i] !== lit && lit && show && !reveal) {
          this.sound('click', t, 0.66);
          this.heardAt[i] = lit;
        }
      }
    }
    this.signs.flush();
    this.burst(s);
  }
}
