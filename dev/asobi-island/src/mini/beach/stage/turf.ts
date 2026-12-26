import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  dark,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  clamp,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Turf, turfX, turfZ, spacing } from '../rules/turf';
import { palm, post, hibiscus, crab, bush, barrel, parasol } from '../../feature/stage/island';
import { buoy } from './rides';

function island(b: Batch) {
  // A low sand spit bordered on four sides by tidal pools. The field uses raised
  // tiles so footprints and the short dash trail can be distinguished from claims.
  for (const side of [-1, 1]) {
    const x = side * 4.904;
    b.box(v(x, -0.064, 0), 0.148, 0.261, 6.32, 0xea8629, Skin.Deck, 0.038);
    b.box(v(0, -0.069, side * 3.137), 9.88, 0.253, 0.139, 0xd78027, Skin.Deck, 0.038);
    for (let j = 0; j < 9; j++) {
      const z = (j - 4) * 0.757;
      post(b, v(side * 5.013, -0.467, z), 0.549, 0.083, 1);
      b.ball(v(x, 0.113, z), 0.068, 0.065, 0.069, j % 2 ? cream : 0xff5035, Skin.Plain, 7, 4);
    }
    for (let j = 0; j < 10; j++) {
      const ix = side * (6.37 + 0.595 * Math.sin(2.387 * j)),
        iz = j * 0.938 - 4.781;
      b.rock(
        v(ix, -0.942, iz),
        1.153,
        0.912 + b.random() * 0.575,
        1.124,
        0x906c56,
        Skin.Crags,
        7,
        j % 2 ? 0x83b824 : 0x659825,
      );
      if (j % 3 === 1) {
        bush(b, v(ix, 0.176, iz), 0.883, 9);
        hibiscus(b, v(ix - side * 0.24, 0.448, iz + 0.13), 0.231, j % 2 ? cream : 0xff1725);
      }
    }
    palm(b, v(side * 7.114, 0.136, -1.279), 3.078, side * 0.177, 0.881, 0);
    for (let k = 0; k < 5; k++) {
      const n = b.size;
      buoy(b, k % 2 ? 0xfa4228 : 0xffda53);
      b.deform((p) => p.multiplyScalar(0.743).add(v(side * (0.563 + k * 1.099), 0, 3.808)), n);
    }
    crab(b, v(side * 5.889, 0.287, 1.25), 0.644);
    barrel(b, v(side * 5.748, 0.337, -2.291), 0.673);
    parasol(b, v(side * 6.407, 0.296, -3.188), 1.151);
  }
  b.box(v(0, -0.196, 0), 9.708, 0.421, 6.17, 0xffdda1, Skin.Sand, 0.03);
  for (let x = -5; x <= 5; x++)
    for (let z = -3; z <= 3; z++) {
      b.box(
        v(spacing * x, 0.016, spacing * z),
        spacing - 0.022,
        0.07,
        spacing - 0.022,
        (x + z) % 2 ? 0xffdf9e : 0xf3c880,
        Skin.Sand,
        0.016,
      );
      for (let k = 0; k < 3; k++)
        b.ball(
          v(spacing * x + 0.244 * Math.cos(2.151 * k), 0.055, spacing * z + 0.269 * Math.sin(3.77 * k)),
          0.049,
          0.008,
          0.047,
          0xd69249,
          Skin.Sand,
          6,
          4,
        );
    }
}
function patch(b: Batch, i: number) {
  const color = paint[i];
  // Ragged edge of a splash, cut off inside the tile boundary.
  b.box(v(), 0.823, 0.052, 0.823, color, Skin.Plain, 0.021);
  for (let k = 0; k < 11; k++) {
    const a = (tau * k) / 11;
    b.ball(v(Math.cos(a) * 0.358, 0.007, Math.sin(a) * 0.358), 0.091, 0.024, 0.087, color, Skin.Plain, 7, 4);
  }
  // Keep ownership legible even if red and green look similar. All four
  // emblems are built into the per-seat instanced patch, without extra draws.
  b.ring(v(0, 0.036, 0), 0.263, 0.012, dark[i], Skin.Plain, 20);
  if (i === 0) b.ring(v(0, 0.039, 0), 0.145, 0.034, cream, Skin.Plain, 16);
  if (i === 1) b.rod(v(0, 0.033, 0), v(0, 0.043, 0), 0.187, cream, Skin.Plain, 4);
  if (i === 2) {
    for (const a of [0, 2.094, 4.189])
      b.ball(v(0.101 * Math.sin(a), 0.04, -0.101 * Math.cos(a)), 0.092, 0.016, 0.092, cream, Skin.Plain, 8, 5);
  }
  if (i === 3) b.seal(v(0, 0.045, 0), 0.203, 5, axisX, v(0, 0, -1), cream);
}
function tool(b: Batch, color: number) {
  b.sweep(
    [
      v(0, 0.081, 0),
      v(0, -0.179, 0.02),
      v(0.201, -0.237, 0.074),
      v(0.201, -0.484, 0.074),
      v(-0.047, -0.484, 0.074),
    ],
    0.021,
    0xe5dbc9,
    Skin.Steel,
    7,
  );
  b.rod(v(0, 0.11, 0), v(0, -0.137, 0), 0.041, ink, Skin.Plain, 7);
  b.rod(v(-0.185, -0.484, 0.074), v(0.184, -0.484, 0.074), 0.101, color, Skin.Cloth, 12);
  for (const x of [-0.179, 0.173])
    b.rod(v(x - 0.013, -0.484, 0.074), v(x + 0.013, -0.484, 0.074), 0.093, cream, Skin.Steel, 12);
}
export class TurfView extends BeachStage<Turf> {
  private readonly claims = set4((i) => this.repeats(77, (b) => patch(b, i), false));
  private readonly ends = set4((i) =>
    this.repeats(
      1,
      (b) => {
        b.ring(v(), 0.272, 0.056, cream, Skin.Melt, 22);
        b.ring(v(0, 0.008, 0), 0.269, 0.032, paint[i], Skin.Melt, 22);
        b.seal(v(0, 0.03, 0), 0.181, 5, axisX, v(0, 0, -1), brass);
      },
      false,
    ),
  );
  private readonly rollers = set4((i) => ({
    mesh: this.part((b) => tool(b, paint[i])),
    hand: this.actors[i].hero.root.getObjectByName('LHand')!,
  }));
  private readonly halos = set4((i) =>
    this.repeats(
      1,
      (b) => {
        b.ring(v(), 0.368, 0.043, dark[i], Skin.Plain, 19);
        b.ring(v(0, 0.031, 0), 0.359, 0.027, paint[i], Skin.Melt, 19);
        b.tri(v(-0.103, 0.061, 0.343), v(0.103, 0.061, 0.343), v(0, 0.061, 0.547), cream, Skin.Melt);
      },
      false,
    ),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 55, 'water');
    this.part(island);
  }
  protected renderGame(s: Turf) {
    this.frameView(
      7.717,
      this.hud.shared ? 14.151 : 12.93,
      0.022,
      this.hud.shared ? 0.591 : 0.124,
      0.001,
      35.2,
    );
    this.sea.flow(s.time, s.time * 0.617, 0.584);
    const pulse = s.frame % s.interval;
    for (const p of this.claims) p.clear();
    for (const p of this.halos) p.clear();
    for (const p of this.ends) p.clear();
    let close = false;
    for (const i of this.labels.local) {
      if (!s.enabled[i]) continue;
      const k = s.opportunity(i);
      if (k < 0) continue;
      close = true;
      const size = 1 + 0.097 * Math.cos(s.time * 8);
      this.ends[i].add(turfX(k), 0.174 + i * 0.018, turfZ(k), size, s.time * 0.476);
    }
    for (let j = 0; j < s.tiles.length; j++) {
      const tile = s.tiles[j];
      if (tile.owner === -1) continue;
      const age = s.frame - tile.fresh,
        x = turfX(j),
        z = turfZ(j);
      const fade = clamp((s.life - age) / 46);
      const entry = 0.84 + 0.16 * clamp(age / 5);
      const size = (0.64 + 0.36 * fade) * entry;
      this.claims[tile.owner].add(x, 0.079 + 0.049 * clamp(1 - pulse / 23), z, size);
      if (s.frame - tile.repainted < 22) this.glitter(x, 0.148, z, s.time, 0.456);
      if (age < 12) this.spray.add(x, 0.163, z, 0.43, 0.471, paint[tile.owner], 1 - age / 12, 2);
      if (pulse < 23)
        this.spray.add(x, 0.18 + (0.27 * pulse) / 23, z, 0.33, 0.473, 0xffeb5d, 1 - pulse / 23, 3);
    }
    for (const i of seats) {
      const p = s.crew[i],
        r = this.rollers[i];
      r.mesh.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const move = Math.hypot(p.dx, p.dz) > 0.009;
      const yaw = move ? Math.atan2(p.dx, p.dz) : 0;
      const age = s.frame - p.dash;
      const sprint = age < s.boost;
      const text =
        s.frame - p.captured < 38
          ? 'はさみ ' + p.crossed + '枚'
          : pulse < 33 && s.frame >= s.interval
            ? '+' + p.credit
            : p.tiles + 'マス';
      const actor = this.actor(
        s,
        i,
        p.x,
        0.157,
        p.z,
        0.664,
        sprint ? 'slide' : move ? 'run' : 'idle',
        text,
        yaw,
        0.122,
        s.time,
        sprint ? 1.7 : 1.21,
      );
      actor.model.rotation.x = sprint ? 0.127 : -0.121;
      r.hand.getWorldPosition(r.mesh.position);
      r.mesh.rotation.set(-0.18, yaw, -0.16);
      r.mesh.scale.setScalar(0.629);
      this.halos[i].add(p.x, 0.157, p.z, sprint ? 1.255 : 1, yaw);
      for (let j = 0; j < p.trail.length && move; j++) {
        const t = j / p.trail.length,
          pos = p.trail[j];
        this.spray.add(
          pos.x + 0.062 * Math.cos(j * 2.39),
          0.213 + Math.sin(t * 3.14) * 0.139,
          pos.z + 0.089 * Math.sin(j * 4.73),
          0.093 + 0.182 * t,
          0.123 + 0.207 * t,
          paint[i],
          t * 0.92,
          1,
        );
        if (sprint) this.spray.add(pos.x, 0.421, pos.z, 0.42 * t, 0.539 * t, cream, t * 0.627, 3);
      }
    }
    const p = s.crew[this.focusSeat],
      charge = clamp((s.frame - p.dash) / s.cooldown);
    this.hud.meter(
      'ダッシュ',
      charge,
      charge === 1 ? 'OK' : Math.ceil(((1 - charge) * s.cooldown) / 60) + '秒',
      charge === 1 ? '#31ed5a' : '#43def7',
    );
    if (this.camera.aspect > 1.19) {
      const x = clamp(50 - 58.4 / this.camera.aspect, 10, 18);
      this.hud.badge(
        pulse < 23 && s.frame >= s.interval ? '陣地ボーナス' : '集計まで',
        x,
        38.4,
        pulse < 23 ? 'gold' : 'cold',
      );
      this.hud.badge(((s.interval - pulse) / 60).toFixed(1) + ' 秒', x, 44.4, pulse > 79 ? 'warn' : '');
      if (close || s.frame < 149) {
        this.hud.badge(close ? '★で挟める！' : '縦・横に', 100 - x, 38.4, 'gold');
        this.hud.badge('挟むと奪取', 100 - x, 44.4, '');
      }
    } else
      this.hud.note(
        pulse < 25
          ? '陣地ボーナス！'
          : pulse > 79
            ? 'あと ' + ((s.interval - pulse) / 60).toFixed(1) + '秒'
            : '',
        pulse < 25 ? 'gold' : 'cold',
      );
  }
  protected override gauge(s: Turf, i: number) {
    return s.scores[i] + '点　' + (s.frame - s.crew[i].dash >= s.cooldown ? 'OK' : '充電');
  }
}
