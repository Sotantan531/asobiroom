import { Volcanic, Rings, paint, type MiniContext, clamp } from './base';
import { Fuse, PIT, REACH, SPRINT, posts, FLINT } from '../sim/bomb';
import {
  Batch,
  Skin,
  brass,
  bronze,
  iron,
  copper,
  medallion,
  v,
  polar,
  tau,
  axisZ,
  pick,
  belt,
} from './models';
import { barrel, post, sag, woods } from '../../feature/stage/island';
import { fire } from '../../feature/stage/sun';

function deck() {
  const b = new Batch(1123),
    r = PIT + 0.51;
  b.rod(v(0, -0.74), v(0, -0.08), r - 0.19, 0x481d16, Skin.Bark, 40, r);
  for (let j = 0; j < 22; j++) {
    const a = ((2 * j) / 22 - 1) * r + 0.014,
      z = a + (2 * r) / 22 - 0.028;
    const half = (y: number) => Math.sqrt(Math.max(0, r * r - y * y));
    const n = 1 + Math.floor((half(a) + half(z)) / 3.43);
    const joins = Array.from(
      { length: n + 1 },
      (_, k) => (2 * (k === 0 || k === n ? k : k + b.random() * 0.48 - 0.24)) / n - 1,
    );
    for (let k = 0; k < n; k++) {
      const color = pick(b, woods);
      const x0 = joins[k],
        x1 = joins[k + 1];
      const a0 = v(x0 * half(a) + 0.012, 0, a),
        a1 = v(x1 * half(a) - 0.012, 0, a);
      const z0 = v(x0 * half(z) + 0.012, 0, z),
        z1 = v(x1 * half(z) - 0.012, 0, z);
      b.quad(z0, z1, a1, a0, color, Skin.Wood, 0.8, 1.19);
      for (const side of [x0, x1]) {
        const x = side * (half(a) + half(z)) * 0.5;
        b.rod(v(x, -0.095, (a + z) * 0.5), v(x, 0.014, (a + z) * 0.5), 0.046, iron, Skin.Steel, 6);
      }
    }
  }
  belt(b, v(), 4.84, 0.009, 0x351c1c, 0.157);
  belt(b, v(), 1.72, 0.018, brass, 0.079, 43);
  belt(b, v(), 1.91, 0.019, bronze, 0.029, 43);
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40;
    b.quad(
      polar(a, 4.69, 0.017),
      polar(a + 0.072, 4.69, 0.017),
      polar(a + 0.113, 4.98, 0.017),
      polar(a + 0.041, 4.98, 0.017),
      0xffc011,
      Skin.Grit,
    );
    if (i % 4 === 0)
      b.beam(polar(a, 4.81, -0.22), polar(a, 5.41, -3.44), 0.46, 0.45, pick(b, woods), Skin.Wood, 0.08);
  }
  b.seal(v(0, 0.017), 1.39, 6, v(1, 0, 0), v(0, 0, -1), 0xd78b24);
  for (const p of posts) {
    barrel(b, v(p.x, 0.008, p.z), 1.29);
    b.rod(v(p.x, 0.39, p.z), v(p.x, 0.89, p.z), 0.62, 0xa60c0c, Skin.Cloth, 18);
    b.ring(v(p.x, 0.38, p.z), 0.59, 0.047, brass, Skin.Steel, 18);
    b.ring(v(p.x, 0.9, p.z), 0.6, 0.047, brass, Skin.Steel, 18);
    medallion(b, v(p.x, 0.65, p.z + 0.621), 0.21);
  }
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16;
    post(b, polar(a, r - 0.049, -0.47), j > 4 && j < 12 ? 1.32 : 0.79, 0.141, 1);
    const first = polar(a, r - 0.049, 0.17),
      last = polar(a + tau / 16, r - 0.049, 0.17);
    sag(b, first, last, 0.12, 0.047);
    if (j >= 5 && j < 11) sag(b, first.setY(0.57), last.setY(0.57), 0.23, 0.044);
  }
  return b;
}
function bomb() {
  const b = new Batch();
  b.ball(v(), 0.57, 0.583, 0.57, 0x212036, Skin.Steel, 22, 13);
  b.ring(v(0, -0.11, 0), 0.575, 0.041, copper, Skin.Steel, 22);
  b.rod(v(0, 0.51), v(0, 0.73), 0.19, brass, Skin.Steel, 12, 0.17);
  b.sweep(
    [v(0, 0.66), v(0.04, 0.83), v(0.21, 0.92), v(0.39, 0.83), v(0.46, 0.68)],
    0.064,
    0x713619,
    Skin.Rope,
    7,
  );
  b.ring(v(0, 0, 0.545), 0.21, 0.032, brass, Skin.Steel, 19, axisZ);
  b.rod(v(0, 0, 0.45), v(0, 0, 0.56), 0.201, 0xd52515, Skin.Melt, 17);
  b.box(v(0, 0.05, 0.595), 0.061, 0.17, 0.045, 0xffe89e, Skin.Melt, 0.02);
  b.ball(v(0, -0.099, 0.595), 0.049, 0.049, 0.039, 0xfff5d5, Skin.Melt, 6, 4);
  return b;
}

export class FuseView extends Volcanic<Fuse> {
  private orb;
  private ring;
  private flint;
  constructor(ctx: MiniContext) {
    super(ctx, 'pier', 10, true);
    this.labels.root.classList.add('volcano-pad');
    deck().mesh(this.root, this.material);
    this.orb = bomb().mesh(this.root, this.material);
    this.ring = new Rings(this, 4);
    const trigger = new Batch();
    trigger.rod(v(0, 0.03), v(0, 0.092), FLINT, 0xbb0e03, Skin.Steel, 22);
    trigger.ring(v(0, 0.11), FLINT - 0.08, 0.064, 0xffab11, Skin.Melt, 21);
    // Three gold tongues around the ignition plate stand out from the
    // red reach marker even when another player runs across the centre.
    trigger.ring(v(0, 0.135), FLINT - 0.137, 0.031, 0xffec7a, Skin.Melt, 24);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      trigger.tri(
        polar(a, 0.86, 0.141),
        polar(a - 0.119, 1.22, 0.06),
        polar(a + 0.119, 1.22, 0.06),
        0xffe025,
        Skin.Melt,
      );
    }
    trigger.tri(v(-0.473, 0.141, 0.29), v(-0.239, 0.141, -0.3), v(0.166, 0.141, 0.448), 0xff8b18, Skin.Melt);
    trigger.tri(v(-0.268, 0.143, -0.58), v(0.025, 0.143, -0.146), v(-0.251, 0.143, 0.343), 0xffd535, Skin.Melt);
    trigger.tri(v(-0.258, 0.147, 0.403), v(0.482, 0.147, 0.204), v(0.361, 0.147, -0.41), 0xffb411, Skin.Melt);
    trigger.tri(v(0, 0.151, -0.298), v(-0.227, 0.151, 0.272), v(0.219, 0.151, 0.273), 0xfff3ae, Skin.Melt);
    this.flint = trigger.mesh(this.root, this.material, false);
  }
  protected present(s: Fuse) {
    const t = s.time;
    const crowded = this.panels.length > 1 && this.camera.aspect > 1.24;
    this.cameraTo(
      v(0.37 * Math.cos(t * 0.31), 10.45, 12.9),
      v(0, 0.73, crowded ? 1.28 : this.panels.length > 1 ? 0.77 : 0.41),
      14.31,
      crowded ? 12.89 : this.panels.length > 1 ? 12.13 : 11.52,
      t,
    );
    this.ring.clear();
    this.flint.visible = s.armed;
    if (s.armed) {
      this.ring.add(0, 0.153, 0, FLINT, 1, 0xff0802, 0.55 + 0.29 * Math.cos(t * 8));
      fire(this.spray, 0, 0.21, 0, 1.14, t);
      for (let j = 0; j < 7; j++) {
        const a = t * 1.14 + (tau * j) / 7,
          u = (t * 1.82 + j * 0.618) % 1;
        const r = 0.74 * (1 - u * 0.34);
        this.spray.add(
          Math.cos(a) * r,
          0.14 + u * 0.94,
          Math.sin(a) * r,
          0.089,
          0.17,
          0xffdf45,
          1 - u * 0.6,
          4,
          Math.cos(a) * 0.31,
        );
      }
    }
    if (s.frame - s.lit < 27) this.spray.burst(v(0, 0.28, 0), (s.frame - s.lit) / 60, 1.43);
    const carrier = s.people[s.owner],
      victim = carrier ? s.target(s.owner) : -1;
    this.orb.visible = !!carrier;
    if (carrier) {
      const tip = (p: typeof carrier) => v(p.x + 0.61, 1.83 + 0.1 * Math.cos(t * 7), p.z + 0.14);
      const u = clamp((s.frame - s.since) / 13);
      const from = s.people[s.previous];
      const q = from ? tip(from) : tip(carrier).setY(4.62);
      q.lerp(tip(carrier), u);
      q.y += u * (1 - u) * 3.51;
      this.orb.position.copy(q);
      this.orb.rotation.z = 0.13 * Math.cos(t * 7);
      this.orb.scale.setScalar(0.93 + Math.cos(t * (s.remaining < 100 ? 19 : 9.84)) * 0.047);
      fire(this.spray, q.x + 0.42, q.y + 0.79, q.z, 0.35, t * 1.6);
      this.spray.add(q.x, q.y, q.z, 2.21, 2.21, 0xff3005, s.remaining < 120 ? 0.46 : 0.21);
      this.ring.add(
        carrier.x,
        0.041,
        carrier.z,
        REACH,
        s.remaining / s.times[s.round],
        s.locked ? 0xff8411 : 0xf72308,
        0.76,
      );
      if (victim >= 0) {
        const p = s.people[victim];
        this.ring.add(p.x, 0.046, p.z, 0.63, 1, paint[victim], 0.91);
      }
    }
    for (const i of s.active) {
      const p = s.people[i],
        a = this.actors[i],
        fresh = s.frame - p.attempt < 18,
        hold = i === s.owner;
      const age = (s.frame - p.lost) / 60;
      if (p.lost && age > 0.78) a.hide();
      else {
        const h = p.lost ? age * (2.45 - age * 4.21) : 0;
        a.position(p.x, h + 0.037, p.z, p.yaw, 0.94, 0.029);
        a.setAction(
          p.lost
            ? 'fall'
            : fresh
              ? 'punch'
              : p.dash
                ? 'jump'
                : p.speed > 0.59
                  ? 'run'
                  : hold
                    ? 'scared'
                    : 'idle',
          t,
          1,
          fresh
            ? (s.frame - p.attempt) / 60
            : !p.lost && !p.dash && p.speed > 0.59
              ? p.stride / 3.4
              : undefined,
        );
        if (!p.lost)
          a.label(
            this.labels,
            1.94,
            hold
              ? s.frame - s.lit < 48
                ? '点火！'
                : s.remaining < 150
                  ? (s.remaining / 60).toFixed(1) + '秒'
                  : '爆弾'
              : p.safe
                ? 'セーフ'
                : '',
          );
        this.sprint(p, 0.02, t, i);
      }
      const slot = this.slots.get(i);
      if (!slot) continue;
      if (p.lost) slot.info('観戦中', s.order.indexOf(i) + 1 + '位', 'lost').gauge();
      else {
        const cue = hold
          ? s.locked
            ? '待って'
            : victim < 0
              ? '追いかける！'
              : '渡せる！'
          : carrier
            ? '逃げろ！'
            : '次の爆弾';
        slot
          .info(cue, hold && s.armed ? '中央で点火' : 'ダッシュ', hold ? (victim >= 0 ? 'gold' : 'alert') : '')
          .gauge(1 - p.cool / SPRINT);
      }
    }
    for (const e of s.effects) {
      if (e.kind !== 'caught' || t - e.time > 0.82) continue;
      const age = t - e.time;
      this.spray.burst(v(e.x, e.y, e.z), age, 2.51);
      for (let j = 0; j < 18; j++) {
        const d = 0.41 + age * (1.32 + (j % 4) * 0.54);
        this.spray.add(
          e.x + d * Math.cos(2.39 * j),
          e.y + age * (j % 4) * 1.22,
          e.z + d * Math.sin(2.39 * j),
          1.02 + age,
          1.32 + age,
          j % 2 ? 0x562831 : 0xff6721,
          0.84 * clamp(1.15 - age * 1.64),
        );
      }
      if (age < 0.16) this.shake = 1;
    }
    this.burst(s);
  }
}
