import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Auction, lots, BID } from '../sim/auction';
import { Batch, Skin, v, axisY, axisZ, plinth, medallion, brass, copper, iron, jewel, Copies } from './models';
import { Tags } from './tags';
import { banner } from '../../feature/stage/sun';

function hall() {
  const b = new Batch(103);
  b.box(v(0, -0.46, -0.28), 18.9, 0.87, 10.8, 0x622f29, Skin.Stone, 0.11);
  for (let i = 0; i < 13; i++) {
    b.box(
      v(1.424 * (i - 6), -0.044, -0.34),
      1.412,
      0.131,
      10.66,
      i % 2 ? 0xb97951 : 0xa96948,
      Skin.Deck,
      0.043,
    );
  }
  b.box(v(0, 0.051, -0.79), 6.91, 0.05, 9.52, 0xa40524, Skin.Cloth);
  for (const x of [-3.21, 3.21]) b.box(v(x, 0.078, -0.81), 0.12, 0.02, 9.42, brass, Skin.Grit);
  plinth(b, v(0, 0.89, -1.93), 1.86, 0xd61027);
  plinth(b, v(0, 1.33, -1.93), 1.39, iron, 0.58);
  for (const side of [-1, 1]) {
    b.rod(v(side * 7.84, 0, -3.84), v(side * 7.84, 7.16, -3.84), 0.44, copper, Skin.Steel, 10);
    for (let j = 0; j < 4; j++)
      b.rod(
        v(side * 7.84, 1.81 * j, -3.84),
        v(side * 7.84, 1.81 * j + 0.27, -3.84),
        0.54,
        brass,
        Skin.Steel,
        10,
      );
    banner(b, v(side * 7.84, 5.84, -3.19), 1.54, 3.14);
    medallion(b, v(side * 7.84, 5.8, -2.97), 0.59);
  }
  b.box(v(0, 4.14, -4.18), 14.3, 0.49, 1.02, 0x7e3617, Skin.Wood, 0.055);
  b.box(v(0, 4.4, -4.18), 14.46, 0.14, 1.08, brass, Skin.Steel, 0.032);
  return b;
}
function desk(i: number) {
  const b = new Batch();
  b.box(v(), 2.97, 0.71, 0.92, 0x963d1d, Skin.Wood, 0.061);
  b.box(v(0, 0, 0.461), 2.61, 0.54, 0.106, paint[i], Skin.Grit, 0.044);
  for (const side of [-1, 1]) b.box(v(1.32 * side, 0), 0.14, 0.84, 1.03, brass, Skin.Steel, 0.03);
  b.box(v(0, 0.39), 3.14, 0.18, 1.18, copper, Skin.Steel, 0.053);
  medallion(b, v(0, -0.021, 0.632), 0.31, paint[i]);
  // Folded, wax-sealed envelope. Its appearance never reflects another player's input.
  b.box(v(0, 0.509, -0.05), 0.9, 0.043, 0.53, 0xffebbd, Skin.Grit, 0.022);
  b.rod(v(0, 0.53, -0.05), v(0, 0.577, -0.05), 0.102, 0xd81a1f, Skin.Grit, 9);
  return b;
}
function podium() {
  const b = new Batch();
  b.rod(v(), v(0, 0.088), 0.184, 0xffd131, Skin.Steel, 10);
  b.ring(v(0, 0.089), 0.16, 0.017, 0xffe17b, Skin.Steel, 10, axisY, 4);
  return b;
}
function gavel() {
  const b = new Batch();
  b.rod(v(-0.84, 0), v(0.61, 0), 0.074, 0xb95920, Skin.Wood, 9);
  b.rod(v(0.62, -0.39), v(0.62, 0.39), 0.196, 0x763412, Skin.Wood, 11);
  for (const y of [-0.34, 0.24]) b.rod(v(0.62, y), v(0.62, y + 0.12), 0.228, brass, Skin.Steel, 11);
  b.ring(v(0.62, 0, 0.194), 0.107, 0.021, brass, Skin.Steel, 10, axisZ, 4);
  return b;
}

export class AuctionView extends Volcanic<Auction> {
  private desks;
  private stones;
  private signs;
  private money;
  private hammer;
  constructor(ctx: MiniContext) {
    super(ctx, 'vault', 13, false, 2.98);
    hall().mesh(this.root, this.material);
    this.desks = this.actors.map((_a, i) => desk(i).mesh(this.root, this.material));
    this.stones = lots.map((lot, j) => {
      const b = new Batch();
      jewel(b, v(), 1, lot.tint, lot.base, 7 + (j % 3), j % 2 ? 0.91 : 1.17);
      return new Copies(this, b, 2);
    });
    this.signs = new Tags(this);
    this.money = new Copies(this, podium(), 72);
    this.hammer = gavel().mesh(this.root, this.material);
  }
  protected present(s: Auction) {
    const t = s.time,
      shared = this.panels.length > 1,
      reveal = s.revealed;
    const age = s.age - BID,
      lot = s.jewel;
    this.cameraTo(v(0, 7.46, 17.72), v(0, 1.6, 1.13), 18.17, 11.48, t);
    this.light(0, 1.35, 0);
    this.money.clear();
    const ids = s.active.slice().sort();
    for (const model of this.stones) model.clear();
    for (const [j, n] of s.orderOfSale.entries()) {
      const x = (j - 2.5) * 2.39;
      this.stones[n].at(x, 4.98, -4.05, 0.477, t * 0.68 + j);
      this.signs.add(
        x,
        4.09,
        -3.53,
        j < s.round ? (s.bundle.includes(n) ? '継続' : '終了') : lots[n].value + '点',
        j === s.round ? 'gold' : s.bundle.includes(n) ? 'nice' : '',
      );
    }
    const xOf = (i: number) => (ids.indexOf(i) - (ids.length - 1) * 0.5) * 3.79;
    const k = reveal && s.winner >= 0 ? clamp((age - 25) / 41) : 0;
    const slide = k * k * (3 - 2 * k);
    const gx = slide * xOf(s.winner),
      gz = -1.93 + slide * 4.19;
    const gy = 2.72 + 0.116 * Math.sin(t * 2.94) + 1.15 * Math.sin(slide * Math.PI) - slide * 1.49;
    this.stones[s.index].at(gx, gy, gz, 1.12 - 0.62 * slide, t * 1.1, 0.039 * Math.sin(t * 2.13));
    for (const [j, n] of s.bundle.entries()) {
      const a = t * 1.75 + (j * Math.PI * 2) / s.bundle.length;
      const r = 1 - 0.61 * slide;
      const xx = gx + Math.cos(a) * 1.69 * r,
        yy = gy + Math.sin(a) * 0.416 * r,
        zz = gz + Math.sin(a) * 1.47 * r;
      this.stones[n].at(xx, yy, zz, 0.451 * r, t * 2 + j);
      this.spray.add(xx, yy, zz, 1.56 * r, 1.56 * r, lots[n].tint, 0.56);
    }
    for (let j = 0; j < 14; j++) {
      const a = t * 1.43 + j * 2.399,
        d = (1.18 + (j % 5) * 0.107) * (1 - 0.58 * slide);
      const r = 0.157 + 0.084 * Math.sin(7 * t + j);
      this.spray.add(
        gx + d * Math.sin(a),
        gy + d * 0.77 * Math.cos(a),
        gz + 0.51 * Math.cos(j),
        r,
        0.34,
        0xffe03e,
        0.86,
        3,
        a,
      );
    }
    this.spray.add(gx, gy, gz - 0.73, 3.89, 3.8, lot.tint, 0.57);
    const summary = reveal
      ? s.price === 0
        ? '入札なし'
        : s.winner < 0
          ? s.rollover
            ? '同額！ 次に+' + s.value + '点'
            : '同額で不成立'
          : s.winner + 1 + 'P　' + s.price + '枚で落札！'
      : (s.bundle.length ? '持越し ' + (s.bundle.length + 1) + '品' : lot.name) + '　' + s.value + '点';
    const compact = this.camera.aspect < 0.84;
    this.signs.add(
      0,
      compact ? 6.93 : 1.57,
      compact ? -2.6 : -0.16,
      summary,
      reveal && s.winner < 0 ? 'alert' : 'gold',
    );
    const strike = reveal ? Math.sin(Math.PI * clamp(age / 21)) : 0;
    this.hammer.position.set(2.21, 1.14 - 0.18 * strike, -1.89);
    this.hammer.rotation.z = 0.48 - strike * 0.84;
    for (const [i, table] of this.desks.entries()) {
      table.visible = s.enabled[i];
      if (!table.visible) continue;
      const x = xOf(i),
        p = s.people[i],
        a = this.actors[i],
        panel = this.slots.get(i);
      table.position.set(x, 0.402, 3.49);
      for (let j = 0; j < p.wallet; j++) {
        this.money.at(
          x + (j % 2 ? 1 : -1) * (0.77 + 0.31 * (Math.floor(j / 2) % 2)),
          0.89 + Math.floor(j / 4) * 0.083,
          3.55,
          0.91,
          t * 0.21,
        );
      }
      a.position(x, 0.116, 2.32, -0.061 * x, 1.19);
      a.setAction(reveal ? (s.winner === i ? 'cheer' : s.winner < 0 ? 'surprise' : 'sad') : 'idle', t);
      a.label(this.labels, 1.94, reveal ? p.bids[s.round] + '枚' : p.wallet + '枚');
      if (!panel) continue;
      if (reveal) {
        panel.info(
          s.winner === i ? '落札！' : '残り ' + p.wallet + '枚',
          s.winner === i ? '+' + s.value + '点' : p.score + '点',
          s.winner === i ? 'gold' : '',
        );
      } else if (shared) {
        panel.info('秘密入札', '←−1　＋1→');
      } else {
        const offer = s.ownOffer(i);
        panel.info(
          offer.confirmed ? '入札済み' : '入札額',
          offer.amount + ' / ' + p.wallet + ' 枚',
          offer.confirmed ? 'nice' : '',
        );
      }
      panel.gauge(reveal ? undefined : 1 - s.age / BID, s.age > BID - 65 ? '#ff5721' : '#ffcf19');
    }
    this.signs.flush();
  }
}
