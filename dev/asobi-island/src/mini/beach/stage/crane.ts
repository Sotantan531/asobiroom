import {
  T,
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
  axisZ,
  clamp,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Crane, prizes, hookRest } from '../rules/crane';
import { waterwall, gem, coin, jewelBox, coral, kelp, fish } from './coral';

const baseline = -1.326;
function channel(b: Batch) {
  b.grid(54, 13, 0x89bd96, Skin.Sand, (u, w) =>
    v((u - 0.5) * 26, -1.428 + 0.08 * Math.sin(u * 42 + 0.78 * w), 8 - w * 16),
  );
  for (let k = 0; k < 80; k++) {
    const x = b.random() * 21 - 10.5,
      z = 0.563 + 5.863 * b.random(),
      y = -1.328,
      r = 0.046 + 0.054 * b.random();
    if (k % 6 === 0) b.seal(v(x, y, z), r * 1.964, 5, axisX, axisZ, 0xff6539);
    else
      b.ball(
        v(x, y - 0.062, z),
        r * 0.988,
        r * 0.445,
        r * 1.307,
        k % 3 === 1 ? 0xffdf99 : 0x62a7a1,
        Skin.Sand,
        7,
        4,
      );
  }
  for (let k = 0; k < 45; k++) {
    const x = k * 0.47 - 10.322,
      z = -1.048 - 2.147 * b.random(),
      h = 0.354 + b.random() * 0.712;
    b.rock(v(x, -1.576, z), 0.793, h, 0.683, 0x39577a, Skin.Crags, 7, 0x3cab91);
    if (k % 3 === 0) coral(b, x, -1.283 + h * 0.39, z, 0.617 + (k % 4) * 0.213, k % 2 ? 0xfd3a75 : 0xf49c21);
    else if (k % 3 === 1) kelp(b, x, -1.324 + h * 0.233, z + 0.051, h + 0.316);
  }
  for (const side of [-1, 1]) {
    const x = 6.379 * side;
    b.rod(v(x, -1.411, 0.031), v(x, 2.131, 0.031), 0.094, 0xb46421, Skin.Bark, 10);
    for (let j = 0; j < 7; j++) b.ring(v(x, -1.041 + j * 0.47, 0.031), 0.114, 0.037, brass, Skin.Rope, 14);
  }
}
function winch(b: Batch, color: number, trim: number) {
  b.box(v(), 0.602, 0.178, 0.576, trim, Skin.Wood, 0.043);
  b.box(v(0, 0.117, 0), 0.679, 0.112, 0.634, color, Skin.Steel, 0.033);
  for (const side of [-1, 1]) {
    b.rod(v(side * 0.233, 0.164, 0.158), v(side * 0.233, 0.519, 0.148), 0.029, 0xad7424, Skin.Steel);
    b.ball(v(side * 0.233, 0.535, 0.138), 0.057, 0.055, 0.057, 0xff4524, Skin.Plain);
    b.rod(v(side * 0.179, -0.093, 0.218), v(side * 0.179, -0.093, 0.371), 0.097, ink, Skin.Steel, 13);
    b.rod(v(side * 0.179, -0.093, 0.373), v(side * 0.179, -0.093, 0.407), 0.059, brass, Skin.Steel, 9);
  }
  b.seal(v(0, 0.061, 0.326), 0.113, 5, axisX, axisY, brass);
}
function ferris(b: Batch) {
  // The wheel is modelled in a unit circle; scale x and y independently to match the sockets.
  for (const r of [0.224, 0.856, 1.023])
    b.ring(v(), r, 0.058, r === 1.023 ? 0x15768f : 0x105568, Skin.Steel, 34, axisZ, 5);
  for (let k = 0; k < 6; k++) {
    const angle = (k * tau) / 6;
    const x = Math.cos(angle),
      y = Math.sin(angle);
    b.rod(v(x * 0.194, y * 0.194, 0), v(x, y, 0), 0.055, 0x4297a8, Skin.Steel, 6);
    b.ring(v(x, y, 0.063), 0.129, 0.041, brass, Skin.Steel, 12, axisZ);
  }
  b.rod(v(0, 0, -0.09), v(0, 0, 0.137), 0.226, ink, Skin.Steel, 16);
  b.seal(v(0, 0, 0.148), 0.203, 8, axisX, axisY, brass);
}
function mine(b: Batch) {
  b.ball(v(), 0.209, 0.221, 0.216, 0x351550, Skin.Steel, 14, 8);
  for (let k = 0; k < 8; k++) {
    const x = Math.cos((k * tau) / 8),
      y = Math.sin((k * tau) / 8);
    b.rod(v(x * 0.179, y * 0.179, 0), v(x * 0.304, y * 0.304, 0), 0.061, 0xff311c, Skin.Plain, 6, 0.007);
  }
  for (const side of [-1, 1])
    b.rod(v(-0.077, 0.077 * side, 0.208), v(0.077, -0.077 * side, 0.208), 0.027, 0xff3c11, Skin.Melt, 6);
}
function gantry(b: Batch, tint: number) {
  b.box(v(0, 3.427, 0), 2.943, 0.166, 0.316, 0x704325, Skin.Deck, 0.019);
  b.box(v(0, 3.441, 0.139), 2.945, 0.077, 0.129, tint, Skin.Steel, 0.017);
  for (const side of [-1, 1]) {
    b.rod(v(side * 1.432, 0.121, -0.347), v(side * 1.432, 3.697, -0.347), 0.062, 0x2a687f, Skin.Steel, 9);
    for (const y of [0.437, 1.241, 2.142, 2.911, 3.56])
      b.ring(v(side * 1.432, y, -0.347), 0.078, 0.022, brass, Skin.Rope, 14);
    b.ball(v(side * 1.431, 3.722, -0.347), 0.086, 0.123, 0.086, 0xff8226, Skin.Melt);
  }
  b.rod(v(0, 0.057, -0.773), v(0, 1.299, -0.773), 0.143, 0x2c4f65, Skin.Steel);
}
export class CraneView extends BeachStage<Crane> {
  private readonly stretch = new T.Matrix4().makeScale(1.044, 0.78, 1);
  private readonly back = waterwall();
  private readonly items = [
    this.repeats(28, (b) => coin(b)),
    this.repeats(28, (b) => gem(b, 0xff417d, 0xb9216d)),
    this.repeats(28, (b) => jewelBox(b, 0xbc4220)),
    this.repeats(28, mine),
  ];
  private readonly zone = this.repeats(
    8,
    (b) => {
      for (let j = 0; j < 10; j++) {
        b.rod(v(-1.281 + j * 0.26, 0, 0), v(-1.124 + j * 0.26, 0, 0), 0.018, 0x31fff3, Skin.Melt, 6);
      }
      for (const side of [-1, 1]) {
        const x = side * 1.231;
        b.tri(v(x, -0.114, 0.041), v(x, 0.114, 0.041), v(x - 0.197 * side, 0, 0.041), 0x35ffe7, Skin.Melt);
      }
    },
    false,
  );
  private readonly wheels = set4(() => this.part(ferris, false));
  private readonly rails = set4((i) => this.part((b) => gantry(b, paint[i])));
  private readonly trolley = set4((i) => this.part((b) => winch(b, paint[i], dark[i])));
  private readonly line = this.repeats(4, (b) => b.rod(v(), v(0, 1, 0), 0.022, ink, Skin.Steel, 6));
  private readonly palms = this.repeats(4, (b) => {
    b.rod(v(0, -0.032, 0), v(0, 0.103, 0), 0.091, ink, Skin.Steel, 9, 0.133);
    b.ring(v(0, 0.069, 0), 0.123, 0.019, brass, Skin.Steel, 11);
    b.ball(v(0, 0.012, 0.109), 0.054, 0.054, 0.021, 0xffa720, Skin.Melt);
  });
  private readonly prongs = [-1, 1].map((side) =>
    this.repeats(4, (b) => {
      b.sweep(
        [v(), v(side * 0.162, -0.088, 0), v(side * 0.216, -0.216, 0.021), v(side * 0.119, -0.331, 0.031)],
        [0.053, 0.048, 0.041, 0.011],
        0xffb52c,
        Skin.Steel,
        7,
      );
      b.ball(v(side * 0.154, -0.077, 0), 0.053, 0.053, 0.056, ink, Skin.Steel, 8, 5);
    }),
  );
  private readonly guide = this.repeats(
    84,
    (b) => b.ball(v(), 0.016, 0.041, 0.016, 0x6fffee, Skin.Melt, 6, 4),
    false,
  );
  private readonly shoal = this.repeats(9, (b) => fish(b, 0x457cec, 0xff9226, false), false);
  constructor(ctx: MiniContext) {
    super(ctx, 57, 'reef');
    this.part(channel);
    this.root.add(this.back);
    this.sea.crossSection(-1.118);
  }
  protected renderGame(s: Crane) {
    this.frameView(11.843, 1.369, 1.074, 0.168, 0, 36.45);
    this.back.material.uniforms.t.value = s.time;
    this.zone.clear();
    this.sea.flow(s.time, 0, 0.447);
    for (const p of [...this.items, this.line, this.palms, ...this.prongs, this.guide, this.shoal]) p.clear();
    for (let j = 0; j < 9; j++) {
      const x = ((j * 2.673 + s.time * 0.76) % 23) - 11.5,
        y = 0.241 + 0.636 * Math.sin(2.861 * j + s.time * 0.891);
      this.shoal.add(x, y, -4.832 - 0.3 * (j % 5), 0.468, 0, 0.121 * Math.sin(s.time * 1.723 + j * 3));
    }
    for (let j = 0; j < 49; j++) {
      const f = (s.time * 0.209 + j * 0.193) % 1,
        r = 0.041 + 0.033 * f;
      this.spray.add(Math.sin(j * 3.719) * 9, -1.344 + f * 2.819, -1.104 - j * 0.059, r, r, 0xb3eeff, 0.54, 2);
    }
    for (const i of seats) {
      const p = s.crew[i],
        x = s.spots[i] * 2.982;
      const wheel = this.wheels[i],
        rail = this.rails[i],
        trolley = this.trolley[i];
      wheel.visible = rail.visible = trolley.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const angle = s.socket(0).a;
      wheel.position.set(x, baseline + 1.249, -0.395);
      // The elliptical scale is in world space; scaling first would deform
      // each socket's path when the wheel turns.
      wheel.matrixAutoUpdate = false;
      wheel.matrix.makeRotationZ(angle);
      wheel.matrix.premultiply(this.stretch);
      wheel.matrix.setPosition(wheel.position);
      wheel.matrixWorldNeedsUpdate = true;
      rail.position.set(x, baseline, 0);
      const px = x + p.x,
        top = baseline + 3.545,
        h = baseline + p.h;
      trolley.position.set(px, top, 0.151);
      this.line.segment(v(px, h + 0.232, 0.326), v(px, top - 0.078, 0.326));
      this.palms.add(px, h + 0.204, 0.34, 0.884);
      for (let j = 0; j < 2; j++)
        this.prongs[j].add(px, h + 0.198, 0.366, 1, 0, (j * 2 - 1) * (p.item === -1 ? 0.491 : 0.047));
      for (let j = 0; j < 6; j++) {
        if (s.frame < p.reload[j]) continue;
        const slot = s.socket(j),
          kind = s.kind(i, j),
          k = p.collected[j] ? clamp((s.frame - p.reload[j]) / 15) : 1;
        this.items[kind].add(
          x + slot.x,
          baseline + slot.y,
          0.069,
          0.881 * k,
          0.183 * Math.sin(s.time + j),
          0.082 * Math.cos(angle + j),
        );
        if (kind === 2) this.glitter(x + slot.x, baseline + slot.y - 0.141, 0.146, s.time, 0.367);
      }
      if (p.phase === 0 || p.phase === 1) {
        for (let j = 0; j < 19; j++) {
          const y = baseline + 0.281 + 0.147 * j;
          if (y < h - 0.159) this.guide.add(px, y, 0.151);
        }
      }
      const rescue = p.item === 3 && !p.magnet;
      if (rescue) {
        this.zone.add(x, baseline + s.bottom, 0.138);
        this.zone.add(x, baseline + s.top, 0.138);
      }
      if (p.magnet || p.charged) {
        this.spray.add(px, h + 0.1, 0.206, 0.871, 0.911, 0xffde37, 0.547, 2);
        this.glitter(px, h + 0.013, 0.298, s.time, 0.61);
      }
      if (p.item >= 0)
        this.items[p.item].add(px, h, 0.281, 0.888, s.time * 0.399, 0.071 * Math.sin(s.time * 7.99));
      const last = s.frame - p.lift,
        over = last < 36;
      const label =
        p.item === 3
          ? rescue && p.h < s.bottom
            ? '青まで待つ'
            : '手放す！'
          : over
            ? p.value > 0
              ? (p.doubled ? '２倍 +' : '+') + p.value
              : p.charged
                ? '次は２倍！'
                : p.value === 0
                  ? '空っぽ'
                  : String(p.value)
            : p.item >= 0
              ? prizes[p.item] * (p.magnet ? 2 : 1) + '点'
              : p.magnet || p.charged
                ? '２倍中！'
                : '';
      const y = p.item === 3 ? baseline + 1.812 : top - 0.621;
      if (label)
        this.hud.pin(label, x, y, 0.411, p.item === 3 ? (s.inBand(i) && rescue ? 'good' : 'warn') : 'gold');
      this.actor(
        s,
        i,
        px,
        top + 0.141,
        0.126,
        0.577,
        over ? (p.value > 0 || p.charged ? 'happy' : 'sad') : 'ride',
        '',
        0.111 * Math.sign(p.dx),
        top + 0.158,
      );
      if (over && p.value > 0) this.spray.burst(v(px, baseline + hookRest, 0.384), last / 60, 0.528);
      if (p.item === 3) this.spray.add(px, h, 0.501, 0.812, 0.812, 0xff2418, 0.64, 2);
    }
    const p = s.crew[this.focusSeat],
      release = p.item === 3;
    this.hud.note(
      this.hud.shared
        ? ''
        : release
          ? p.magnet
            ? '手放そう！'
            : s.inBand(this.focusSeat)
              ? '今、手放そう！'
              : '青い帯でトゲを手放そう'
          : s.frame < 124
            ? '宝箱34　宝石21　金貨13　トゲ −12'
            : p.magnet || p.charged
              ? '次の１個は２倍！'
              : '',
      release ? (s.inBand(this.focusSeat) ? 'good' : 'warn') : 'gold',
      true,
    );
    this.hud.meter(
      'フック',
      p.h / hookRest,
      ['準備OK', '降下中', '巻上げ'][p.phase],
      release ? '#ff4428' : '#26ddef',
      release ? s.bottom / hookRest : 0,
      release ? s.top / hookRest : 0,
    );
  }
  protected override gauge(s: Crane, i: number) {
    const p = s.crew[i];
    return s.scores[i] + '点　' + (p.item === 3 ? '危険！' : ['準備OK', '降下', '巻上げ'][p.phase]);
  }
}
