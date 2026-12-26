import { Crystal, HEIGHT, FLYER, movement, RISK_HALF } from '../sim/crystal';
import { Volcanic, paint, type MiniContext } from './base';
import { Batch, Skin, v, iron, brass, copper, medallion, Copies, jewel, pick } from './models';

function grotto(i: number) {
  const b = new Batch(772 + i),
    rock = [0x26293f, 0x29233f, 0x482c4d, 0x362746];
  b.box(v(0, 2.16, -1.87), 10.29, 5.28, 1.04, 0x22213d, Skin.Crags, 0.16);
  for (let j = 0; j < 24; j++)
    b.rock(
      v(b.random() * 10.16 - 5.08, -0.67 + b.random() * 5.31, -1.86),
      0.31 + b.random() * 0.91,
      0.73 + b.random() * 1.2,
      0.93,
      pick(b, rock),
      Skin.Crags,
      6,
    );
  for (const side of [-1, 1]) {
    const y = side > 0 ? HEIGHT + 0.14 : -0.17;
    b.box(v(0, y), 10.29, 0.33, 3.1, iron, Skin.Crags, 0.054);
    b.box(v(0, y, 1.46), 10.28, 0.23, 0.24, copper, Skin.Steel, 0.029);
    b.box(v(0, y, 1.64), 9.9, 0.103, 0.139, paint[i], Skin.Grit, 0.019);
    const x = side * 4.99;
    b.box(v(x, 2.11, 1.24), 0.32, 5.19, 0.42, brass, Skin.Steel, 0.043);
    b.box(v(x, 2.11, 1.51), 0.18, 5.03, 0.14, 0x904313, Skin.Wood, 0.037);
    medallion(b, v(x, y, 1.66), 0.258, paint[i]);
  }
  return b;
}

function spike() {
  const b = new Batch();
  for (let j = 0; j < 6; j++) {
    const pt = (n: number, y: number, r: number) => v(Math.sin(n * 1.047) * r, y, Math.cos(n * 1.047) * r);
    b.quad(
      pt(j, 0, 0.428),
      pt(j + 1, 0, 0.428),
      pt(j + 1, 0.59, 0.34),
      pt(j, 0.59, 0.34),
      j % 2 ? 0x871a67 : 0xd2278d,
      Skin.Steel,
    );
    b.tri(pt(j, 0.59, 0.34), pt(j + 1, 0.59, 0.34), v(-0.046, 1), j % 2 ? 0xff4d91 : 0xffbfde, Skin.Melt);
  }
  return b;
}
function jet(i: number) {
  const b = new Batch();
  b.ball(v(), 0.651, 0.237, 0.319, paint[i], Skin.Steel, 11, 7);
  b.rod(v(-0.52, 0), v(-0.8, 0), 0.193, iron, Skin.Steel, 8, 0.222);
  b.box(v(-0.04, 0.11), 0.85, 0.08, 1.28, brass, Skin.Steel, 0.035);
  for (const d of [-0.55, 0.55]) {
    b.rod(v(-0.268, 0.126, d), v(0.118, 0.126, d), 0.117, paint[i], Skin.Grit, 8, 0.077);
  }
  medallion(b, v(0.15, -0.03, 0.31), 0.156);
  return b;
}
export class CrystalView extends Volcanic<Crystal> {
  private booths;
  private rides;
  private spikes;
  private coins;
  private glitter;
  private golden;
  private divider;
  constructor(ctx: MiniContext) {
    super(ctx, 'steps', 14);
    this.labels.root.classList.add('volcano-pad');
    this.booths = this.actors.map((_a, i) => grotto(i).mesh(this.root, this.material));
    this.rides = this.actors.map((_a, i) => jet(i).mesh(this.root, this.material));
    this.spikes = new Copies(this, spike(), 48);
    // At a fork the middle bank is shallow. Silhouette it with a crystal
    // tooth on each side and a hot seam between the two openings.
    const barrier = new Batch();
    for (const sign of [-1, 1]) {
      const x = sign * 0.336;
      barrier.tri(v(x - 0.171, 0, 0.28), v(x + 0.171, 0, 0.28), v(x, 0.75, 0.31), 0xff4384, Skin.Melt);
      barrier.tri(v(x + 0.171, 0, 0.28), v(x - 0.171, 0, 0.28), v(x, -0.75, 0.31), 0xffa5c8, Skin.Melt);
    }
    barrier.box(v(0, 0, 0.396), 1.069, 0.414, 0.053, 0xff2864, Skin.Melt);
    barrier.box(v(0, 0, 0.444), 0.782, 0.183, 0.042, 0xffffda, Skin.Melt);
    this.divider = new Copies(this, barrier, 8, false);
    const orb = new Batch();
    jewel(orb, v(), 0.351, 0xffc731, 0xffa019, 7, 1.24);
    this.golden = new Copies(this, orb, 13, false);
    const blue = new Batch();
    jewel(blue, v(), 0.292, 0x50f7ff, 0x207bff, 7, 1.19);
    this.coins = new Copies(this, blue, 13, false);
    const streak = new Batch();
    streak.box(v(), 0.63, 0.036, 0.044, 0x6ddaff, Skin.Melt);
    this.glitter = new Copies(this, streak, 54, false);
  }
  protected present(s: Crystal) {
    const t = s.time,
      ids = s.active.slice().sort(),
      cols = this.camera.aspect < 0.79 ? 1 : 2;
    const rows = Math.ceil(ids.length / cols),
      shared = this.panels.length > 1;
    // Lower the lava behind the bottom lane in a four-high phone layout.
    this.landscape.floor.position.y = Math.min(-5.18, -(rows - 1) * 2.615 - 1.65);
    const target = cols === 1 && rows > 2 ? (shared ? 0.39 : 0.81) : shared ? 1.47 : 1.76;
    this.cameraTo(
      v(0, 0.86, 29.64),
      v(0, target, 0),
      cols * 11.04,
      Math.max(rows * (cols === 1 ? (shared ? 9.43 : 8.71) : 8.43), 11.97),
      t,
    );
    this.spikes.clear();
    this.divider.clear();
    this.coins.clear();
    this.golden.clear();
    this.glitter.clear();
    this.light(0, 1, 0);
    for (const [i, b] of this.booths.entries()) {
      const model = this.rides[i],
        p = s.people[i],
        a = this.actors[i];
      b.visible = model.visible = s.enabled[i];
      if (!b.visible) continue;
      const n = ids.indexOf(i),
        x = ((n % cols) - (cols - 1) * 0.5) * 10.36;
      const y = ((rows - 1) * 0.5 - Math.floor(n / cols)) * 5.23;
      b.position.set(x, y, 0);
      const tx = x + FLYER,
        ty = y + p.y;
      model.position.set(tx, ty - 0.334, 0.38);
      model.rotation.z = p.vy * 0.057;
      a.position(tx, ty - 0.263, 0.38, 1.05, 0.573);
      a.setAction(p.ouch ? 'hit' : 'ride', t);
      a.shadow.visible = false;
      const captured = s.frame - p.took < 43;
      this.labels.tag(i, v(tx - 1.06, ty + 0.363, 0.56), p.ouch ? '！' : captured ? '金！' : '');
      const thrust = s.keys[i].a;
      for (let j = 0; j < 9; j++) {
        const u = (j * 0.618 + t * 4) % 1;
        this.spray.add(
          tx - 0.64 - u * (thrust ? 1.58 : 0.56),
          ty - 0.32 + 0.062 * Math.sin(j) - p.vy * u * 0.063,
          0.38,
          0.63,
          0.31,
          thrust ? 0xff920c : 0x3bc9fa,
          1 - u,
        );
      }
      for (let j = 0; j < 11; j++) {
        const k = (t * 0.52 + j * 0.618) % 1;
        this.glitter.at(
          x + 4.56 - k * 9.12,
          y + 0.23 + ((j * 2.18) % 4.01),
          -0.735,
          0.44 + 0.52 * (j % 3) * 0.5,
        );
      }
      for (const g of s.gates) {
        const gx = FLYER + (g.cross - s.frame) * movement;
        if (Math.abs(gx) > 4.67) continue;
        const wideLow = g.y - g.half,
          wideHigh = g.y + g.half;
        const low = g.risk ? Math.min(wideLow, g.risk - RISK_HALF) : wideLow;
        const high = HEIGHT - (g.risk ? Math.max(wideHigh, g.risk + RISK_HALF) : wideHigh);
        if (g.risk) {
          const from = Math.min(wideHigh, g.risk + RISK_HALF);
          const to = Math.max(wideLow, g.risk - RISK_HALF);
          const height = (to - from) / 2;
          const mid = y + from + height;
          this.spikes.at(x + gx, mid, 0.31, 1, 0, 0, 0, undefined, height, 1);
          this.spikes.at(x + gx, mid, 0.31, 1, 0, 0, Math.PI, undefined, height, 1);
          this.divider.at(x + gx, mid, 0.31, 1, 0, 0, 0, undefined, height, 1);
          if (g.cross >= s.frame) {
            this.golden.at(x + gx, y + g.risk, 0.411, 1.29, t * 3.1);
            // Lead-in dots reveal the two different centrelines before a
            // rider has committed to the narrower upper or lower tunnel.
            for (let j = 0; j < 4; j++) {
              const xx = gx - 0.816 - j * 0.342;
              if (xx < FLYER + 0.78) break;
              const alpha = 0.72 + 0.22 * Math.cos(t * 7 - j * 0.96);
              this.spray.add(x + xx, y + g.risk, 0.39, 0.147, 0.147, 0xffcc05, alpha, 3);
              this.spray.add(x + xx, y + g.y, 0.39, 0.119, 0.119, 0x4ef5ff, alpha, 3);
            }
            this.spray.add(x + gx, y + g.risk, 0.54, 1.43, 1.43, 0xffdb13, 0.84, 2, t);
            this.spray.add(x + gx, y + g.risk, 0.74, 1.6, 1.6, 0xffca2a, 0.34);
            for (let j = 0; j < 3; j++) {
              const a = t * 3.87 + j * 2.0944;
              this.spray.add(
                x + gx + 0.54 * Math.sin(a),
                y + g.risk + 0.5 * Math.cos(a),
                0.79,
                0.127,
                0.243,
                0xfffd88,
                0.93,
                3,
                a,
              );
            }
          }
        }
        this.spikes.at(x + gx, y, 0.31, 1, 0, 0, 0, undefined, low, 1);
        this.spikes.at(x + gx, y + HEIGHT, 0.31, 1, 0, 0, Math.PI, undefined, high, 1);
        if (g.cross >= s.frame) {
          this.coins.at(x + gx, y + g.y, 0.43, 1, t * 3.1);
          this.spray.add(x + gx, y + g.y, 0.47, 0.79, 0.84, 0x39faff, 0.52, 2, t);
        }
      }
      if (p.ouch) this.spray.burst(v(tx, ty, 0.59), (s.frame - p.last) / 60, 0.55);
      const next = s.gates[s.next];
      const branch = next?.risk && next.cross - s.frame < 97 ? (next.risk > next.y ? '金 ↑' : '金 ↓') : '';
      this.slots
        .get(i)
        ?.info(
          p.ouch ? '接触！' : captured ? '+214点' : branch || p.combo + '連続',
          p.collect + '個',
          p.ouch ? 'alert' : captured || branch ? 'gold' : thrust ? 'nice' : '',
        );
    }
  }
}
