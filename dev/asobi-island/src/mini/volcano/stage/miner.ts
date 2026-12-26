import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Miner, metals, RECOVERY } from '../sim/miner';
import {
  Batch,
  Copies,
  Skin,
  at,
  axisZ,
  brass,
  copper,
  iron,
  pick,
  slate,
  v,
  jewel,
  medallion,
} from './models';
import { barrel, woods, pennants } from '../../feature/stage/island';

function gallery() {
  const b = new Batch(774);
  for (let k = -10; k <= 10; k++) {
    const x = k * 0.94;
    b.box(v(x, -0.17, -0.27), 0.92, 0.33, 5.4, pick(b, woods), Skin.Wood, 0.036, Math.PI);
    b.box(v(x, -0.53, 1.91), 0.85, 0.75, 0.62, pick(b, slate), Skin.Crags, 0.053);
    for (const z of [-2.29, 2.11]) b.rod(v(x, -0.12, z), v(x, 0.016, z), 0.079, brass, Skin.Steel, 6);
  }
  for (const y of [-0.46, -0.81]) b.box(v(0, y, 2.1), 19.3, 0.28, 0.24, copper, Skin.Steel, 0.064);
  for (let j = -6; j <= 6; j++) {
    const x = j * 1.83;
    for (let k = 0; k < 4; k++) {
      const p = v(x, k * 2.83 - 2, -7.7 + b.random() * 0.6);
      b.rock(p, 1.74, 4.71, 1.7, pick(b, slate), Skin.Crags, 7);
      if (k === 1) {
        const o = at(p, 0, 1.47, 1.89);
        b.rod(at(o, 0, 0.76, 0), at(o, 0, 3.25, 0), 0.031, brass, Skin.Steel, 6);
        b.rod(at(o, 0, 0.22, 0), at(o, 0, 0.81, 0), 0.065, copper, Skin.Steel, 7);
        b.rod(at(o, 0, 0.21, 0), at(o, 0, 0.29, 0), 0.29, brass, Skin.Steel, 8, 0.21);
        b.ring(at(o, 0, -0.06, 0), 0.545, 0.033, copper, Skin.Steel, 13, axisZ, 6);
        jewel(b, o, 0.46, j % 3 === 0 ? 0x1bffff : 0xffde35, j % 3 === 0 ? 0x1c78e9 : 0xffb006, 5);
      }
    }
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 3.9;
    b.box(v(x, 2.27, -3.6), 0.43, 7.61, 0.54, 0x993f19, Skin.Wood, 0.047);
    for (const y of [0.08, 3.93]) b.box(v(x, y, -3.53), 0.56, 0.49, 0.84, copper, Skin.Steel, 0.046);
    for (const side of [-1, 1])
      b.beam(v(x, 3.5, -3.69), v(x + 1.25 * side, 4.88, -3.69), 0.31, 0.29, 0xa03e19, Skin.Wood, 0.036);
    medallion(b, v(x, 3.97, -3.07), 0.29);
    if (j < 2) pennants(b, v(x, 4.77, -2.89), v(x + 3.9, 4.77, -2.89), 0.48, 6, [0xffdc42, 0xff3613], 0.32);
  }
  b.box(v(0, 5.47, -5.41), 23, 0.41, 1.41, copper, Skin.Wood, 0.051);
  b.box(v(0, 5.04, -3.54), 18.1, 0.39, 0.93, 0xbc622c, Skin.Wood, 0.06);
  b.box(v(0, 5.27, -3.54), 18.2, 0.16, 1.02, brass, Skin.Steel, 0.03);
  for (const s of [-1, 1]) {
    barrel(b, v(s * 8.23, 0, -1.12), 1.92);
    barrel(b, v(s * 8.56, 0, 0.46), 1.33);
    for (let j = 0; j < 6; j++) {
      const p = v(s * (7.73 + b.random()), 0.12, -2.27 + b.random() * 1.23);
      jewel(b, p, 0.33, 0xffd332, copper, 6);
    }
  }
  return b;
}
const MEZZANINE = 5.58;
function upperDeck() {
  const b = new Batch(778);
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.94;
    b.box(v(x, -0.162, -0.27), 0.92, 0.323, 5.4, pick(b, woods), Skin.Wood, 0.036, Math.PI);
    for (const z of [-2.29, 2.11]) b.rod(v(x, -0.12, z), v(x, 0.016, z), 0.079, brass, Skin.Steel, 6);
  }
  b.box(v(0, -0.38, 2.1), 8.43, 0.22, 0.24, copper, Skin.Steel, 0.053);
  for (const x of [-3.9, 0, 3.9]) {
    b.box(v(x, 1.82, -2.91), 0.43, 4.42, 0.54, 0x993f19, Skin.Wood, 0.04);
    b.box(v(x, 3.89, -2.91), 0.58, 0.32, 0.66, copper, Skin.Steel, 0.043);
    medallion(b, v(x, 3.89, -2.54), 0.29);
    if (x < 3.9) pennants(b, v(x, 3.82, -2.83), v(x + 3.9, 3.82, -2.83), 0.4, 6, [0xffdc42, 0xff3613], 0.32);
  }
  b.box(v(0, 4.15, -2.86), 8.46, 0.33, 0.67, copper, Skin.Wood, 0.052);
  return b;
}

function ore(n: number) {
  const b = new Batch(42 + n);
  b.rock(v(), 0.55, 0.56, 0.49, 0x574350, Skin.Crags, 8);
  const c = metals[n].color;
  jewel(b, v(0, 0.51, 0), 0.358, c, [0x9a3619, 0x5599bf, 0xff8100, 0x059feb][n], 6, 1.71);
  for (const s of [-1, 1]) {
    const k = b.size;
    jewel(b, v(), 0.196, c, [0x943c16, 0x3284b8, 0xee7300, 0x1566db][n], 5, 1.56);
    b.deform((p) => p.applyAxisAngle(axisZ, -s * 0.56).add(v(s * 0.29, 0.34, 0.24)), k);
  }
  b.ball(v(0, 0.31, 0.45), 0.13, 0.13, 0.12, c, Skin.Steel, 6, 3);
  return b;
}
function pickaxe() {
  const b = new Batch();
  b.rod(v(0, -0.25), v(0, 0.91), 0.051, 0xbd611d, Skin.Wood, 9, 0.071);
  b.rod(v(0, -0.28), v(0, -0.15), 0.071, brass, Skin.Steel, 9);
  b.box(v(0, 0.87), 0.27, 0.24, 0.36, copper, Skin.Steel, 0.033);
  b.ball(v(0, 0.91), 0.094, 0.09, 0.22, brass, Skin.Steel, 7, 4);
  for (const s of [-1, 1]) {
    b.sweep(
      [v(0, 0.87, 0.14 * s), v(0, 0.82, 0.37 * s), v(0, 0.73, 0.55 * s), v(0, 0.52, 0.68 * s)],
      [0.13, 0.11, 0.082, 0.006],
      0xb4c4e4,
      Skin.Steel,
      5,
      false,
    );
  }
  return b;
}
export class MinerView extends Volcanic<Miner> {
  private rocks;
  private selection;
  private shovels;
  private hands;
  private stands;
  private deck;
  constructor(ctx: MiniContext) {
    super(ctx, 'forge');
    gallery().mesh(this.root, this.material);
    this.deck = upperDeck().mesh(this.root, this.material);
    this.deck.position.y = MEZZANINE;
    this.rocks = metals.map((_, k) => new Copies(this, ore(k), 12));
    const hoop = new Batch();
    hoop.ring(v(), 0.61, 0.039, 0xffef51, Skin.Melt, 24);
    this.selection = new Copies(this, hoop, 4);
    this.shovels = this.actors.map(() => pickaxe().mesh(this.root, this.material));
    this.hands = ctx.heroes.map((a) => a.root.getObjectByName('RHand'));
    this.stands = this.actors.map((_, i) => {
      const b = new Batch();
      b.box(v(0, -0.16, 1.01), 3.69, 0.34, 1.25, 0x663340, Skin.Crags, 0.064);
      b.box(v(0, -0.23, 1.63), 3.48, 0.17, 0.13, paint[i], Skin.Grit, 0.065);
      for (let j = -1; j <= 1; j++)
        b.rod(
          v(j * 1.12, -0.09, j === 0 ? 1.1 : 0.76),
          v(j * 1.12, 0.034, j === 0 ? 1.1 : 0.76),
          0.548,
          iron,
          Skin.Steel,
          12,
        );
      for (const x of [-1.73, 1.73]) b.rod(v(x, -0.13, 1.4), v(x, -0.13, 1.72), 0.081, brass, Skin.Steel, 6);
      return b.mesh(this.root, this.material);
    });
  }
  protected present(s: Miner) {
    const t = s.time;
    const scale = s.active.length >= 4 ? 1.32 : 1.48;
    const width = s.active.length * 3.93 + 1.37;
    this.deck.visible = this.splitRows(s, 3.9, MEZZANINE);
    if (this.deck.visible) this.cameraTo(v(0, 9.21, 19.62), v(0, 3.29, 0.1), 9.21, 17.87, t);
    else this.cameraTo(v(0, 5.43, 12.41), v(0, 1.03, 0.25), width, Math.max(6.8, width / 1.77), t);
    for (const pool of this.rocks) pool.clear();
    this.selection.clear();
    for (const [i, a] of this.actors.entries()) {
      const tool = this.shovels[i],
        plinth = this.stands[i];
      tool.visible = plinth.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const p = s.people[i],
        age = s.frame - p.last,
        k = p.choice,
        metal = s.metal(i, k),
        bright = s.flash === k;
      const swing = age < RECOVERY * 0.72;
      const dx = (swing ? p.struck : k) - 1;
      const { x: offset, y } = this.shifts[i];
      plinth.position.set(p.x + offset, y + 0.14, 0);
      a.position(p.x + offset + dx * 0.58, y + 0.033, -0.77, dx * 0.28, scale);
      a.setAction(swing ? 'punch' : 'item', t, 1, swing ? age / 60 : undefined);
      const hand = this.hands[i];
      if (hand) tool.position.copy(hand.localToWorld(v(0.02, -0.084, 0.012)));
      else tool.position.copy(a.model.position).add(v(-0.41, 1, 0.44));
      const lift = age < 11 ? Math.sin((age * Math.PI) / 22) : clamp(1 - (age - 11) / 10);
      const endpoint = tool.position.clone().add(v(-0.36, 0.72, 0.37));
      const q = s.source(i, p.struck);
      const dir = endpoint.lerp(v(q.x + offset, y + 0.36, q.z), lift).sub(tool.position);
      tool.scale.set(1.13, dir.length() / 0.91, 1.13);
      tool.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
      a.label(
        this.labels,
        1.9,
        age < 25
          ? p.reward
            ? (p.matched ? 'ペア +' : '+') + p.reward
            : 'ミス'
          : p.saved >= 0
            ? metals[p.saved].name + ' あと1個'
            : '',
      );
      for (let j = 0; j < 3; j++) {
        const { x: base, z } = s.source(i, j),
          x = base + offset,
          node = p.nodes[j],
          style = s.metal(i, j),
          shiny = j === s.flash;
        const appear = clamp((s.frame - node.broke - 7) / 13);
        const size = 0.94 * appear * (j === k ? 1.11 : 1);
        this.rocks[style].at(x, y + 0.186, z, size, 0.25 * Math.sin(j) + t * 0.06);
        if (j === k) this.selection.at(x, y + 0.217, z, 0.956 + 0.021 * Math.cos(t * 9.6));
        if (style === p.saved && appear > 0.5) {
          this.spray.add(x, y + 0.69, z + 0.24, 1.23, 1.26, 0x38fff4, 0.97, 2);
          this.spray.add(x, y + 0.94, z + 0.25, 0.28, 0.36, 0x68ffff, 0.97, 3, t * 2.1);
        }
        if (shiny && appear > 0.5) {
          this.spray.add(x, y + 0.91, z, 1.86, 1.97, 0xffcc15, 0.58);
          for (let n = 0; n < 6; n++) {
            const u = (t * 1.21 + n * 0.618) % 1;
            this.spray.add(
              x + 0.41 * Math.cos(n * 3.43),
              y + 0.37 + 1.23 * u,
              z + 0.27,
              0.26,
              0.36,
              0xfff9c9,
              1 - u,
              3,
            );
          }
        }
      }
      const slot = this.slots.get(i);
      if (!slot) continue;
      const progress = clamp(1 - (p.ready - s.frame) / RECOVERY);
      const text = (metal === p.saved ? 'ペア' : metals[metal].name) + (bright ? ' ×2' : '');
      slot
        .info(text, p.score + '点', bright ? 'gold' : progress < 1 ? '' : 'nice')
        .gauge(progress, progress < 1 ? '#6693cb' : '#11edb6', s.cursor * 0.5 + 0.5, 0.402, 0.598);
    }
    this.burst(s);
  }
}
