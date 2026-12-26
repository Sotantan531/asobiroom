import { Volcanic, type MiniContext, clamp, paint } from './base';
import { Honeycomb, cell, lattice, deckY, SIZE, DROP, ROW_DELAY } from '../sim/honeycomb';
import { Batch, Skin, Copies, v, tau, polar, tile } from './models';
import { Tags } from './tags';

const dyes = [
  [0x56e2e6, 0x6bcae7, 0x69d5da],
  [0xffc858, 0xffdc7e, 0xffb94b],
  [0xdfa7ff, 0xc394ff, 0xd884ff],
];
const deckNames = ['3階', '2階', '1階'];

function block() {
  const b = new Batch(397);
  tile(b, v(), SIZE * 0.97, 0.47, 6, 0, 0xf5f4fe);
  for (let n = 0; n < 6; n++) {
    const a = (n * tau) / 6,
      c = ((n + 1) * tau) / 6;
    const at = (angle: number, r: number, y: number) => polar(angle, r, y);
    b.quad(
      at(a, 0.514, 0.008),
      at(c, 0.514, 0.008),
      at(c, 0.551, 0.008),
      at(a, 0.551, 0.008),
      0x5e545d,
      Skin.Grit,
    );
    b.quad(
      at(a, 0.571, 0.008),
      at(c, 0.571, 0.008),
      at(c, 0.603, 0.008),
      at(a, 0.603, 0.008),
      0xfff9ed,
      Skin.Steel,
    );
    b.quad(
      at(a, 0.805, -0.11),
      at(c, 0.805, -0.11),
      at(c, 0.803, -0.18),
      at(a, 0.803, -0.18),
      0xeed8cd,
      Skin.Steel,
    );
    const p = at(a, 0.651, 0.007),
      q = at(a + 0.08, 0.596, 0.007);
    b.tri(p, q, at(a - 0.08, 0.596, 0.007), 0xe1e0e5, Skin.Steel);
  }
  b.rod(v(0, 0.004), v(0, 0.031), 0.164, 0xdbd7c9, Skin.Steel, 6, 0.121);
  return b;
}
function breaks() {
  const b = new Batch();
  for (let n = 0; n < 3; n++) {
    const a = (n * tau) / 3;
    const p = polar(a + 0.59, 0.27, 0.042),
      q = polar(a, 0.52, 0.042);
    b.sweep(
      [v(0, 0.056), p, q, polar(a + 0.13, 0.76, 0.042)],
      [0.076, 0.053, 0.045, 0.018],
      0x431826,
      Skin.Grit,
      5,
    );
    b.rod(q, polar(a - 0.49, 0.69, 0.036), 0.025, 0x6e1834, Skin.Grit, 4, 0.011);
    b.rod(p, polar(a + 0.89, 0.45, 0.035), 0.018, 0x311426, Skin.Grit, 4, 0.031);
  }
  return b;
}

function triggerIcon() {
  const b = new Batch();
  b.rod(v(0, 0.019), v(0, 0.082), 0.56, 0xffd42e, Skin.Steel, 18, 0.534);
  b.rod(v(0, 0.082), v(0, 0.097), 0.491, 0x331523, Skin.Grit, 18);
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      b.rod(v(s * 0.147, 0.121, side * 0.221), v(s * 0.372, 0.121, 0), 0.073, 0xfff348, Skin.Melt, 6);
    }
  }
  return b;
}
function lightning() {
  const b = new Batch();
  // Alternating bars keep the collapsing stripe visible on gold and cyan floors.
  b.box(v(0, 0.036), 1.38, 0.037, 0.312, 0x8f1814, Skin.Grit);
  for (const x of [-0.535, -0.18, 0.18, 0.535]) {
    b.box(v(x, 0.071), 0.202, 0.047, 0.303, 0xffda1d, Skin.Melt, 0.012, 0.21);
  }
  return b;
}

interface Layout {
  x: number;
  z: number;
  y: number;
  s: number;
}
const anchor = (x = 0, z = 0, s = 1, y = 0): Layout => ({ x, z, s, y });

// When a player falls their former floor would otherwise obscure the entire
// game below it. Use a cutaway of the same three simulated floors, presenting
// each occupied one exactly once, with equal sizes for shared-screen play.
export class HoneycombView extends Volcanic<Honeycomb> {
  private blocks;
  private cracks;
  private switches;
  private strips;
  private signs;
  private halos;
  private align = [anchor(), anchor(), anchor()];
  private centered = -1;
  private portrait?: boolean;
  constructor(ctx: MiniContext) {
    super(ctx, 'steps', 13, true);
    this.labels.root.classList.add('volcano-pad');
    this.blocks = new Copies(this, block(), 183);
    this.cracks = new Copies(this, breaks(), 183, false);
    this.switches = new Copies(this, triggerIcon(), 12, false);
    this.strips = new Copies(this, lightning(), 183, false);
    const halo = new Batch();
    halo.ring(v(), 0.65, 0.058, 0xffffff, Skin.Melt, 21);
    this.halos = new Copies(this, halo, 4, false);
    this.signs = new Tags(this);
  }
  private layout(s: Honeycomb, dt: number, reset: boolean) {
    const a = this.camera.aspect,
      portrait = a < 1.02,
      shared = this.panels.length > 1;
    const actors = s.alive;
    const focus = actors.includes(this.focus) ? this.focus : s.order[0];
    const main = s.people[focus].level;
    const needs = [...new Set(actors.map((i) => s.people[i].level))].sort();
    const group = shared && needs.length > 1;
    const first = needs[0] ?? main;
    const target = [anchor(0, 0, 0), anchor(0, 0, 0), anchor(0, 0, 0)];
    if (!group) {
      target[main] = anchor();
      const others = [(main + 2) % 3, (main + 1) % 3];
      for (const [side, d] of others.entries()) {
        const sign = side === 0 ? -1 : 1;
        target[d] = portrait ? anchor(sign * 4.38, -7.8, 0.393) : anchor(sign * 9.15, -0.34, 0.377);
      }
    } else {
      const pair = needs.length === 2;
      for (const [order, d] of needs.entries()) {
        const index = order - (needs.length - 1) * 0.5;
        target[d] = portrait
          ? anchor(0, index * (pair ? 9.32 : 6.39), pair ? 0.683 : 0.472)
          : anchor(index * (pair ? 11.29 : 7.51), 0, pair ? 0.805 : 0.534);
      }
    }
    const locked =
      reset ||
      this.portrait !== portrait ||
      this.reduced ||
      this.centered < 0 ||
      (!group && this.centered !== main);
    this.portrait = portrait;
    this.centered = group ? first + 10 : main;
    for (let d = 0; d < 3; d++) {
      const now = this.align[d],
        q = target[d];
      const k = locked || now.s < 0.03 || q.s === 0 ? 1 : 1 - Math.exp(-dt * 11.24);
      now.x += (q.x - now.x) * k;
      now.z += (q.z - now.z) * k;
      now.s += (q.s - now.s) * k;
      now.y += (q.y - now.y) * k;
    }
    const width = portrait ? Math.max(15.97, 24.3 * a) : 24.56;
    const h = portrait ? 24.3 : shared ? 16.47 : 14.7;
    const follow = !portrait && shared ? 0.82 : 0.67;
    this.cameraTo(v(0, 26.4, 17.9 + follow), v(0, 0.24, follow), width, h, s.time);
  }
  protected present(s: Honeycomb, dt: number, reset: boolean) {
    const t = s.time;
    this.layout(s, dt, reset);
    this.blocks.clear();
    this.cracks.clear();
    this.switches.clear();
    this.strips.clear();
    this.halos.clear();
    for (const [d, m] of this.align.entries()) {
      if (!m.s) continue;
      let present = 0;
      for (const [j, q] of lattice.entries()) {
        const plate = s.cracks[d][j],
          left = plate.until - s.frame;
        if (left < -28) continue;
        const x = m.x + q.x * m.s,
          z = m.z + q.z * m.s,
          base = m.y;
        const fall = clamp(-left / 28),
          urgent = left <= 23;
        const pulse = Math.sin(t * 32 + j * 0.79);
        const due = left <= 65;
        const breaking = !!plate.pressed || due;
        const tint = breaking
          ? urgent
            ? pulse > 0.41
              ? 0xff744a
              : 0xf33929
            : 0xffa60d
          : plate.switch
            ? 0xff930a
            : dyes[d][(j + q.ring) % 3];
        const y = base + m.s * (urgent ? 0.044 * pulse : 0) - m.s * 4.48 * fall * fall;
        const ry = 0,
          rx = fall * 0.56 * Math.sin(j),
          rz = fall * 0.92 * Math.cos(j) + (urgent ? 0.05 * pulse : 0);
        const scale = m.s * (1 - fall * 0.22);
        this.blocks.at(x, y, z, scale, ry, rx, rz, tint);
        if (left > 0) present++;
        if (plate.switch && !breaking) {
          this.switches.at(x, y, z, scale);
          const h = scale * (0.089 + 0.069 * Math.sin(t * 4 + j));
          this.spray.add(
            x + h * 2.1,
            y + scale * 0.154,
            z - h * 1.15,
            h,
            h * 1.31,
            0xfffd75,
            0.91,
            3,
            t * 2.2 + j,
          );
        }
        if (plate.blast && left > 0) {
          this.strips.at(x, y, z, scale, ry, rx, rz);
          const u = clamp((s.frame - plate.blast) / ROW_DELAY);
          const span = scale * (0.31 + 0.53 * u);
          this.spray.add(x, y + 0.1, z, span * 2.04, span * 0.75, 0xff4507, 0.43 + 0.16 * Math.sin(32 * t));
        }
        if (breaking) {
          this.cracks.at(x, y, z, scale, ry, rx, rz);
          if (urgent && left > 0) {
            this.spray.add(x, y + 0.014, z, scale * 1.41, scale * 1.41, 0xff4b07, 0.29 + 0.14 * pulse);
            for (let k = 0; k < 3; k++) {
              const u = (t * 2.26 + k * 0.35 + j * 0.27) % 1;
              const a = k * 2.04 + t * 0.38 + j;
              this.spray.add(
                x + scale * 0.33 * Math.cos(a),
                y + scale * u * 0.64,
                z + scale * 0.33 * Math.sin(a),
                0.069 * scale,
                0.22 * scale,
                0xffdf45,
                1 - u,
                4,
                0.67 * Math.sin(a),
              );
            }
          }
        }
      }
      if (present && m.s > 0.29 && m.s < 0.96) {
        const side = this.camera.aspect < 1.02 ? -6.75 : -4.34;
        this.signs.add(
          m.x + side * m.s,
          0.07,
          m.z - (side < -5 ? 3.99 : 5.92) * m.s,
          deckNames[d],
          d === 2 ? 'alert' : d === 1 ? 'gold' : 'nice',
        );
      }
    }
    this.signs.flush();
    for (const i of s.active) {
      const a = this.actors[i],
        p = s.people[i],
        d = p.level,
        m = this.align[d];
      const slot = this.slots.get(i);
      if (p.lost || m.s < 0.02) {
        a.hide();
        slot?.info('落下！', (p.lost / 60).toFixed(1) + '秒', 'lost').gauge();
        continue;
      }
      const tx = m.x + p.x * m.s,
        tz = m.z + p.z * m.s;
      const h = p.y - deckY(d),
        y = m.y + h * m.s;
      const id = cell(p.x, p.z),
        left = s.remaining(d, id);
      const jump = p.takeoff && !p.grounded && h > -0.16 && p.vy > -7.55;
      a.position(tx, y + 0.041 * m.s, tz, p.yaw, m.s * (m.s < 0.6 ? 1.16 : 1.024), m.y + 0.021 * m.s);
      const move = p.speed > 0.22;
      const landed = s.frame - p.land < 11 && p.land > 0;
      a.setAction(
        p.grounded ? (landed ? 'land' : move ? 'run' : 'idle') : jump ? 'jump' : 'fall',
        t,
        1,
        jump ? (s.frame - p.takeoff) / 60 : move && p.grounded && !landed ? p.stride / 3.54 : undefined,
      );
      a.shadow.visible = left > 0 && h > -0.086;
      a.label(this.labels, 1.92);
      if (this.slots.has(i) && h > -0.19) {
        this.halos.at(tx, Math.max(0.119, y + 0.097), tz, m.s, 0, 0, 0, paint[i]);
      }
      if (slot) {
        const current = deckNames[d];
        const stripe = p.grounded && id >= 0 && !!s.cracks[d][id].blast;
        const danger = p.grounded && (left < 14 || stripe);
        slot
          .info(
            current,
            stripe
              ? '列が落ちる！'
              : s.frame - p.triggered < ROW_DELAY
                ? '列を起動！'
                : p.grounded
                  ? danger
                    ? '跳んで！'
                    : '足場'
                  : jump
                    ? 'ジャンプ'
                    : '落下中',
            danger ? 'alert' : d === 2 ? 'gold' : '',
          )
          .gauge(p.grounded ? clamp(left / 38) : undefined, danger ? '#ff4029' : '#6bef39');
      }
    }
    for (const fx of s.effects) {
      const elapsed = t - fx.time;
      if (elapsed > 0.58) continue;
      const m = this.align[clamp(Math.round(-fx.y / DROP), 0, 2)];
      if (m.s < 0.1) continue;
      const x = m.x + fx.x * m.s,
        z = m.z + fx.z * m.s;
      if (fx.kind === 'push' || fx.kind === 'trip')
        this.spray.burst(v(x, m.y + 0.54 * m.s, z), elapsed, 0.58 * m.s);
      if (fx.kind === 'splash') {
        for (let j = 0; j < 16; j++) {
          const k = elapsed / 0.58;
          const a = (tau * j) / 16;
          this.spray.add(
            x + Math.cos(a) * k,
            -1.14 + 7.96 * k * (1 - k),
            z + Math.sin(a) * k,
            0.14,
            0.31,
            j % 3 ? 0xff7907 : 0xffdb22,
            1 - k,
            4,
            a,
          );
        }
      }
    }
  }
}
