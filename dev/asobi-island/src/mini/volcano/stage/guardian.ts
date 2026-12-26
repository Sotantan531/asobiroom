import { Volcanic, type MiniContext, paint } from './base';
import { Guardian, BASIN, PREVIEW, RECOVER, COUNTER, STAR_REWARD } from '../sim/guardian';
import { Batch, Copies, Skin, v, axisZ, copper, brass, bronze, medallion, emberBall, pick } from './models';
import { solar, banner, torch, fire } from '../../feature/stage/sun';

const lanes = ['左', '中央', '右'];
function statue(i: number) {
  const b = new Batch(411);
  const gold = 0xfac328;
  const p = (x: number, y: number, z: number) => v(x, y, z);
  b.box(v(0, 0.54), 2.42, 1.09, 2.17, bronze, Skin.Crags, 0.086);
  b.box(v(0, 1.12), 2.56, 0.19, 2.26, brass, Skin.Steel, 0.067);
  b.box(v(0, 0.24), 2.58, 0.21, 2.21, copper, Skin.Steel, 0.048);
  b.rod(v(0, 1.19), v(0, 2.72), 0.78, gold, Skin.Steel, 8, 0.93);
  b.box(v(0, 2.26), 1.93, 0.42, 1.31, brass, Skin.Steel, 0.14);
  b.ring(v(0, 1.94), 0.89, 0.083, paint[i], Skin.Steel, 16);
  medallion(b, v(0, 2.16, 0.84), 0.37, paint[i]);
  for (const s of [-1, 1]) {
    b.box(p(s * 0.49, 1.41, 0.61), 0.84, 0.39, 0.73, brass, Skin.Steel, 0.126);
    b.ball(p(s * 0.84, 2.29, 0.36), 0.37, 0.39, 0.38, gold, Skin.Steel, 9, 6);
    b.beam(p(s * 0.95, 2.24, 0.33), p(s * 0.85, 1.87, 0.8), 0.42, 0.36, copper, Skin.Steel, 0.093);
    b.ball(p(s * 0.76, 1.97, 0.84), 0.29, 0.34, 0.29, gold, Skin.Steel, 7, 5);
  }
  solar(b, p(0, 3.23, 0.22), 1.49);
  return b;
}
function shield(i: number) {
  const b = new Batch();
  b.rod(v(), v(0, 0, 0.11), 0.67, bronze, Skin.Steel, 10, 0.69);
  b.rod(v(0, 0, 0.1), v(0, 0, 0.15), 0.64, paint[i], Skin.Steel, 10, 0.579);
  b.ring(v(0, 0, 0.099), 0.656, 0.083, brass, Skin.Steel, 10, axisZ, 6);
  medallion(b, v(0, 0, 0.192), 0.36);
  for (let j = 0; j < 10; j++) {
    const a = (Math.PI * j) / 5;
    b.ball(v(0.546 * Math.sin(a), 0.546 * Math.cos(a), 0.154), 0.046, 0.046, 0.046, brass, Skin.Steel, 6, 3);
  }
  return b;
}
function hall() {
  const b = new Batch(224);
  const blocks = [0xb48b6d, 0x956852, 0x815033, 0xb78354];
  for (let j = 0; j < 8; j++) {
    const z = j * 1.43 - 5.43;
    for (let i = -5; i <= 5; i++)
      b.box(v(i * 1.698, -0.41, z), 1.68, 0.82, 1.415, pick(b, blocks), Skin.Stone, 0.09);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = s * (8.61 - j * 0.34),
        z = 1.56 - j * 2.87;
      b.box(v(x, 0.44, z), 0.83, 0.96, 0.94, pick(b, blocks), Skin.Stone, 0.071);
      b.box(v(x, 1.02, z), 1.01, 0.24, 1.05, brass, Skin.Steel, 0.08);
      torch(b, v(x, 1.59, z), 1.47);
    }
    banner(b, v(s * 7.61, 5.63, -3.81), 1.11, 2.24);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.49;
    b.box(v(x, 1.02, -6.29), 2.46, 2.04, 1.41, pick(b, blocks), Skin.Crags, 0.13);
    b.box(v(x, 2.11, -6.29), 2.51, 0.17, 1.68, brass, Skin.Steel, 0.042);
  }
  return b;
}
const TERRACE = 7.86,
  DEPTH = 3.51;
function dais() {
  const b = new Batch(381);
  const colours = [0xb48b6d, 0x956852, 0x815033, 0xb78354];
  for (let n = 0; n < 6; n++)
    for (let j = -2; j <= 2; j++)
      b.box(v(j * 1.694, -0.25, -3.52 + n * 1.46), 1.68, 0.49, 1.447, pick(b, colours), Skin.Stone, 0.057);
  b.box(v(0, -0.47, 4.48), 8.46, 0.167, 0.158, copper, Skin.Steel, 0.04);
  for (const sign of [-1, 1]) {
    const x = sign * 4.05;
    b.box(v(x, -3.96, -1.32), 0.62, 7.93, 0.73, 0x765242, Skin.Crags, 0.058);
    for (const y of [-6.72, -1.19]) b.box(v(x, y, -1.32), 0.69, 0.31, 0.79, brass, Skin.Steel, 0.037);
    medallion(b, v(x, -0.27, 4.58), 0.249);
  }
  return b;
}
export class GuardianView extends Volcanic<Guardian> {
  private shrines;
  private tier;
  private shields;
  private rocks;
  private paths;
  private stars;
  constructor(ctx: MiniContext) {
    super(ctx, 'shrine', 10);
    hall().mesh(this.root, this.material);
    this.tier = dais().mesh(this.root, this.material);
    this.tier.position.set(0, TERRACE, -DEPTH);
    this.shrines = this.actors.map((_a, i) => statue(i).mesh(this.root, this.material));
    this.shields = this.actors.map((_a, i) => shield(i).mesh(this.root, this.material));
    this.rocks = new Copies(this, emberBall(), 12);
    const token = new Batch();
    medallion(token, v(), 0.48, 0xffbd04);
    token.ring(v(0, 0, 0.084), 0.451, 0.044, 0xffed65, Skin.Melt, 20, axisZ);
    this.stars = new Copies(this, token, 4, false);
    const tile = new Batch();
    tile.box(v(), 0.23, 0.034, 0.31, 0xffffff, Skin.Grit, 0.009);
    this.paths = new Copies(this, tile, 81, false);
  }
  protected present(s: Guardian) {
    const t = s.time;
    const width = s.active.length * BASIN + 1.86;
    this.tier.visible = this.splitRows(s, BASIN, TERRACE, DEPTH);
    if (this.tier.visible) this.cameraTo(v(0, 13.97, 20.77), v(0, 4.71, -0.7), 10.74, 23.83, t);
    else
      this.cameraTo(
        v(0.14 * Math.cos(t * 0.21), 6.73, 12.35),
        v(0, 1.26, 0.32),
        width,
        Math.max(8.17, width / 1.78),
        t,
      );
    this.paths.clear();
    this.stars.clear();
    this.rocks.clear();
    for (const i of [0, 1, 2, 3]) {
      const shrine = this.shrines[i],
        shield = this.shields[i],
        a = this.actors[i];
      shrine.visible = shield.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const p = s.people[i],
        shot = s.pattern[p.next],
        age = s.frame - p.raised;
      const up = p.counter || (age >= 0 && age <= 24),
        since = s.frame - p.stamp,
        recent = since <= 19;
      const missed = p.parry === 0 && recent;
      const shift = this.shifts[i];
      const mid = p.x + shift.x,
        Y = shift.y,
        Z = shift.z;
      shrine.position.set(mid, Y, Z - 2.56);
      shrine.rotation.z = missed ? 0.083 * Math.sin(1.33 * since) : 0;
      const guard = p.direction * 0.78;
      a.position(mid, Y + 0.03, Z + 0.19, guard * 0.86, 1.19);
      a.setAction(missed ? 'hit' : up ? 'punch' : 'item', t, 1, up ? Math.min(age / 60, 0.172) : undefined);
      const target = up ? 0.83 : 0.49;
      shield.position.set(
        mid + target * Math.sin(guard) - (up ? 0 : 0.49),
        Y + (up ? 1.12 : 0.675),
        Z + 0.22 + target * Math.cos(guard),
      );
      shield.rotation.set(up ? -0.09 : 0.32, guard, up ? 0 : 0.13, 'YXZ');
      shield.scale.setScalar(up ? 1.08 : 0.78);
      const left = shot?.frame - s.frame;
      const show = shot && left < PREVIEW;
      const flight = s.frame - p.sent;
      const response = flight < 21;
      const aim = p.star > p.lastLane ? '右 →' : '← 左';
      const cue = p.counter
        ? '★ ' + aim
        : response
          ? p.recalled
            ? '反撃 +' + STAR_REWARD
            : '惜しい！'
          : recent
            ? missed
              ? 'ミス'
              : p.parry === 2
                ? '完全防御！'
                : '防御！'
            : show
              ? lanes[shot.lane + 1]
              : '';
      a.label(this.labels, 1.91, cue);
      for (const side of [-1, 0, 1]) {
        const active = !p.counter && show && side === shot.lane;
        for (let k = 0; k < 5; k++) {
          const u = k / 4,
            xx = mid + side * (0.69 + 0.74 * u),
            z = Z + 1.47 + u * 2.33;
          this.paths.at(
            xx,
            Y + 0.047,
            z,
            0.86,
            side * 0.34,
            0,
            0,
            active ? 0xff4026 : p.direction === side ? 0xffd532 : 0x6e472e,
          );
        }
      }
      if (p.counter || flight < 14) {
        const starX = mid + p.star * 1.29;
        const u = p.counter ? 0 : Math.min(1, flight / 14);
        if (p.counter || !p.recalled || u < 0.93) {
          const height = Y + (this.tier.visible ? 0.72 : 1.46);
          this.stars.at(starX, height, Z + 3.44, 1 + 0.08 * Math.sin(14 * t), 0, -0.29);
          this.spray.add(starX, height + 0.03, Z + 3.44, 1.92, 1.92, 0xffda12, 0.54);
        }
        const x = shield.position.x * (1 - u) + (mid + p.direction * 1.29) * u;
        const y = Y + 1.21 + u * (this.tier.visible ? -0.49 : 0.21) + u * (1 - u) * 1.19;
        const z = shield.position.z + 0.41 + 2.13 * u;
        this.rocks.at(x, y, z, 0.29, t * 3, t * 4, i);
        this.spray.add(x, y, z, 0.95, 0.94, 0xff7310, 0.49);
      }
      if (show && !p.counter) {
        const u = 1 - left / PREVIEW;
        const x = mid + shot.lane * (1.61 - u * 0.96);
        const y = Y + 0.92 + 0.69 * (1 - u) + u * (1 - u) * 2.19,
          z = Z + 5.85 - u * 4.82;
        this.rocks.at(x, y, z, 0.391, t * 2.04, -t * 3, i);
        this.spray.add(x, y, z, 1.5, 1.5, 0xfc3708, 0.47);
        for (let j = 0; j < 7; j++) {
          const w = (t * 2.54 + 0.618 * j) % 1;
          this.spray.add(x + 0.23 * Math.sin(j), y + 0.12 * w, z + w * 0.91, 0.13, 0.21, 0xffce30, 1 - w, 4);
        }
      }
      if (up)
        this.spray.add(shield.position.x, Y + 1.11, shield.position.z + 0.14, 1.91, 1.97, 0x86fbfe, 0.87, 2);
      const slot = this.slots.get(i);
      if (slot) {
        if (p.counter) {
          slot
            .info('星へ', aim, 'gold')
            .gauge(1 - since / COUNTER, '#ffdb07')
            .choices([], 0);
          continue;
        }
        if (response && flight < 17) {
          slot
            .info(
              p.recalled ? '反撃！' : '惜しい！',
              p.recalled ? '+' + STAR_REWARD + '点' : '',
              p.recalled ? 'nice' : '',
            )
            .gauge()
            .choices([], 0);
          continue;
        }
        const aligned = shot && p.direction === shot.lane;
        const state = recent
          ? cue
          : age < RECOVER
            ? '回復中'
            : !show
              ? '構える'
              : !aligned
                ? '向き'
                : left <= 24
                  ? 'ガード！'
                  : '待つ';
        const shared = this.panels.length > 1;
        slot
          .info(
            shared
              ? recent
                ? missed
                  ? 'ミス'
                  : '成功'
                : aligned && left <= 24
                  ? '今！'
                  : lanes[p.direction + 1]
              : state,
            shared && show ? '岩 ' + lanes[shot.lane + 1] : '',
            recent ? (missed ? 'alert' : 'gold') : !aligned && show ? 'alert' : left <= 24 ? 'nice' : '',
          )
          .gauge(
            show ? left / PREVIEW : 0,
            '#37bfff',
            show ? left / PREVIEW : undefined,
            3 / PREVIEW,
            24 / PREVIEW,
          )
          .choices(
            shared ? [] : lanes.map((text, j) => (show && j === shot.lane + 1 ? '◆' + text : text)),
            p.direction + 1,
          );
      }
    }
    for (const sign of [-1, 1])
      for (let j = 0; j < 3; j++) fire(this.spray, sign * (8.61 - j * 0.34), 1.59, 1.56 - j * 2.87, 1.47, t);
    this.burst(s);
  }
}
