import { Dials, DETENT, OPEN, correct } from '../sim/dials';
import { Tags } from './tags';
import { Volcanic, clamp, paint, type MiniContext } from './base';
import { Batch, Copies, Skin, axisZ, v, tau, brass, copper, iron, medallion, pick, jewel } from './models';

const radius = [1.64, 1.128, 0.638];
const colors = [0x24ccff, 0xff8619, 0xa989ff];
function gate(i: number) {
  const b = new Batch(84 + i);
  const sand = [0xa0673d, 0xba8047, 0x9d6737, 0xb57743];
  b.box(v(0, -0.48, 0.62), 4.53, 0.48, 3.32, 0xb16d32, Skin.Stone, 0.091);
  b.box(v(0, -0.37, 2.29), 4.47, 0.16, 0.13, paint[i], Skin.Grit, 0.037);
  b.box(v(0, 2.1, -1.18), 4.29, 5.26, 0.83, 0x35233d, Skin.Stone, 0.08);
  for (let n = 0; n < 8; n++) {
    for (const side of [-1, 1]) {
      b.box(v(2.026 * side, 0.06 + 0.574 * n, -0.41), 0.451, 0.562, 0.93, pick(b, sand), Skin.Stone, 0.037);
      if (n % 3 === 1)
        b.box(v(2.026 * side, 0.06 + 0.574 * n, -0.396), 0.49, 0.137, 0.97, copper, Skin.Steel, 0.042);
    }
  }
  b.box(v(0, 4.62, -0.54), 4.45, 0.25, 1.12, brass, Skin.Steel, 0.041);
  b.box(v(0, 4.83, -0.58), 4.49, 0.24, 1.43, 0xae7640, Skin.Stone, 0.046);
  b.rod(v(0, 2.45, -0.83), v(0, 2.45, -0.221), 1.92, 0x1e1a33, Skin.Crags, 39);
  b.ring(v(0, 2.45, -0.12), 1.89, 0.085, brass, Skin.Steel, 34, axisZ, 6);
  b.tri(v(-0.26, 4.59, 0.32), v(0.26, 4.59, 0.32), v(0, 4.26, 0.32), 0xffff89, Skin.Melt);
  b.box(v(0, 0.19, -0.14), 3.64, 0.44, 0.92, iron, Skin.Steel, 0.062);
  medallion(b, v(0, 0.21, 0.36), 0.31, paint[i]);
  for (const x of [-1.83, 1.83]) medallion(b, v(x, 4.65, 0.17), 0.254);
  return b;
}
function dial(j: number, size: number) {
  const b = new Batch();
  const r = radius[j],
    inside = r - 0.211,
    out = r + 0.214;
  const pt = (a: number, d: number, z: number) => v(Math.sin(a) * d, Math.cos(a) * d, z);
  for (let k = 0; k < size; k++) {
    const b0 = ((k - 0.49) * tau) / size;
    for (let step = 0; step < 5; step++) {
      const a = b0 + (0.98 * step * tau) / (5 * size),
        c = a + (0.98 * tau) / (5 * size);
      const face = k === 0 ? colors[j] : k % 2 ? 0x564149 : 0x795b51;
      b.quad(
        pt(a, inside, 0.076),
        pt(a, out, 0.076),
        pt(c, out, 0.076),
        pt(c, inside, 0.076),
        face,
        Skin.Stone,
      );
      b.quad(pt(a, out, 0.076), pt(a, out, -0.186), pt(c, out, -0.186), pt(c, out, 0.076), copper, Skin.Steel);
      b.quad(
        pt(a, inside, 0.076),
        pt(c, inside, 0.076),
        pt(c, inside, -0.15),
        pt(a, inside, -0.15),
        iron,
        Skin.Steel,
      );
    }
    const mid = (k * tau) / size;
    if (k !== 0) {
      const p = pt(mid, r, 0.066);
      b.rod(p, pt(mid, r, 0.124), 0.047, brass, Skin.Steel, 6);
    }
  }
  b.ring(v(0, 0, 0.082), inside, 0.023, brass, Skin.Steel, 31, axisZ, 5);
  b.ring(v(0, 0, 0.082), out, 0.023, brass, Skin.Steel, 31, axisZ, 5);
  b.tri(v(-0.17, r - 0.133, 0.129), v(0.17, r - 0.133, 0.129), v(0, r + 0.179, 0.129), 0xfffb91, Skin.Melt);
  b.tri(v(0, r + 0.179, 0.129), v(0.17, r - 0.133, 0.129), v(0, r - 0.067, 0.197), 0xff930a, Skin.Steel);
  return b;
}

function goldenKey() {
  const b = new Batch(714);
  b.ring(v(0, 0.56), 0.43, 0.137, 0xffc600, Skin.Steel, 18, axisZ, 7);
  medallion(b, v(0, 0.56, 0), 0.339, 0xda5004);
  b.rod(v(0, -0.927), v(0, 0.27), 0.128, 0xffbf00, Skin.Steel, 8);
  b.box(v(0.143, -0.822), 0.521, 0.211, 0.256, 0xffcd1e, Skin.Steel, 0.035);
  b.box(v(0.106, -0.486), 0.422, 0.166, 0.198, 0xffb21f, Skin.Steel, 0.027);
  b.box(v(0, -0.07), 0.417, 0.184, 0.281, 0xffec62, Skin.Steel, 0.043);
  return b;
}

export class DialsView extends Volcanic<Dials> {
  private gates;
  private bands;
  private suns;
  private selector;
  private gems;
  private keys;
  private labels3d;
  constructor(ctx: MiniContext) {
    super(ctx, 'shrine', 12, false, 2.65);
    this.gates = this.actors.map((_a, i) => gate(i).mesh(this.root, this.material));
    this.bands = [6, 8].map((size) => radius.map((_r, j) => new Copies(this, dial(j, size), 4, false)));
    const hub = new Batch();
    medallion(hub, v(), 0.38, 0x983212);
    this.suns = new Copies(this, hub, 4, false);
    const pulse = new Batch();
    pulse.ring(v(), 1, 0.027, 0xffed57, Skin.Melt, 36, axisZ, 6);
    this.selector = new Copies(this, pulse, 4, false);
    const orb = new Batch();
    jewel(orb, v(), 0.47, 0xffdd39, 0xffa20b);
    this.gems = new Copies(this, orb, 4, false);
    this.keys = new Copies(this, goldenKey(), 4, false);
    this.labels3d = new Tags(this);
  }
  protected present(s: Dials) {
    const t = s.time,
      ids = s.active.slice().sort(),
      wide = this.camera.aspect > 1.31;
    const cols = wide ? ids.length : Math.min(ids.length, 2);
    const rows = Math.ceil(ids.length / cols);
    this.cameraTo(
      v(0, 4.23, 19.79),
      v(0, this.panels.length > 1 ? 1.435 : 1.69, 0),
      4.55 * cols + 0.72,
      Math.max(8.48, 7.4 * rows),
      t,
    );
    this.light(0, 2, 0);
    for (const row of this.bands) for (const b of row) b.clear();
    this.suns.clear();
    this.selector.clear();
    this.gems.clear();
    this.keys.clear();
    for (const [i, gate] of this.gates.entries()) {
      gate.visible = s.enabled[i];
      if (!gate.visible) continue;
      const p = s.people[i],
        a = this.actors[i],
        w = s.lock(i),
        n = ids.indexOf(i);
      const x = ((n % cols) - (cols - 1) / 2) * 4.56,
        y = ((rows - 1) * 0.5 - Math.floor(n / cols)) * 5.79;
      gate.position.set(x, y, 0);
      const rev = p.clear ? s.frame - p.clear - DETENT : -1;
      const open = clamp(rev / 31),
        shrink = 1 - open * 0.991;
      const cy = y + 2.45;
      const k = p.last ? clamp((s.frame - p.last) / DETENT) : 1,
        move = k * k * (3 - 2 * k);
      for (let j = 0; j < w.count; j++) {
        const from = p.last ? p.previous[j] : p.index[j];
        const angle = (tau * (from + (p.index[j] - from) * move)) / w.size;
        this.bands[w.size === 6 ? 0 : 1][j].at(x, cy, 0, shrink, 0, 0, -angle - open * tau * 0.27);
        if (!p.clear && p.choice === j) {
          this.selector.at(x, cy, 0.146, radius[j] + 0.209);
        }
        if (!p.clear && correct(p.index[j], w.size) === 0 && k >= 1) {
          this.spray.add(x, cy + radius[j], 0.247, 0.49, 0.49, 0x26ff64, 0.79, 2, t);
        }
      }
      this.suns.at(x, cy, 0.089, (w.count === 2 ? 2.19 : 0.97) * shrink, 0, 0, open * tau);
      if (open > 0) {
        if (p.prize)
          this.keys.at(
            x,
            cy,
            0.5 + open,
            open * 1.18,
            Math.sin(3.9 * t) * 0.58,
            0,
            -0.44 + 0.11 * Math.sin(4 * t),
          );
        else this.gems.at(x, cy, 0.46 + open, 1.68 * open, t * 3);
        this.spray.add(x, cy, 0.018, 4 * open, 4 * open, 0xff9400, 0.86);
        for (let j = 0; j < 12; j++) {
          const u = (t * 1.41 + j * 0.618) % 1;
          this.spray.add(
            x + Math.sin(j) * u * 1.6,
            cy + Math.cos(j) * u * 1.6,
            1.13,
            0.21,
            0.36,
            0xfff879,
            1 - u,
            3,
            t + j,
          );
        }
      }
      a.position(x - 1.28, y - 0.211, 1.06, 0.42, 0.841);
      a.setAction(open ? 'cheer' : k < 1 ? 'item' : 'idle', t, 1.18);
      a.label(this.labels, 1.85);
      this.labels3d.add(
        x + 0.692,
        y + 0.263,
        1.092,
        p.clear
          ? p.prize
            ? '+' + p.prize + '点'
            : '成功！'
          : p.chance
            ? '鍵 あと' + (w.minimum - p.spins) + '手'
            : p.spins + '手',
        p.chance ? 'gold' : '',
      );
      const slot = this.slots.get(i);
      if (slot) {
        const name = p.finished ? '開門！' : p.clear ? '成功！' : '扉 ' + (p.trial + 1);
        const links = w.signs[p.choice];
        const note = links ? (links < 0 ? '逆回転' : '同回転') : '単独';
        if (p.clear)
          slot
            .info(name, p.prize ? '金の鍵！' : p.spins + '手', 'gold')
            .choices([], -1)
            .gauge(p.finished ? undefined : 1 - clamp(rev / OPEN));
        else
          slot
            .info(name, note)
            .choices(w.count === 2 ? ['外', '内'] : ['外', '中', '内'], p.choice)
            .gauge();
      }
    }
    this.labels3d.flush();
  }
}
