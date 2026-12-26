import * as T from 'three';
import type { MiniContext, MiniSim, Motion } from '../../../contracts';
import { clamp, seats, smooth } from '../sim/base';
import { DASH_RELOAD, RAFT_RADIUS, type Raft } from '../sim/raft';
import { Batch, Skin, v, tau, axisY } from './mesh';
import { Stage } from './common';
import { Horizon, Surf } from './weather';
import { at, pick } from './island';
import { Shore } from './shore';

function raftMesh(b: Batch) {
  const R = RAFT_RADIUS;
  const plankCount = 21,
    span = (2 * R) / plankCount;
  const xy = (x: number, y: number, z: number) => v(x, y, z);
  // Planks terminate on two different chords of the disk, not a square
  // floating under a circular border. Wet side joints catch the sunlight.
  for (let i = 0; i < plankCount; i++) {
    const z0 = -R + i * span + 0.012,
      z1 = z0 + span - 0.024;
    const width = (z: number) => Math.sqrt(Math.max(0, R * R - z * z));
    const a = width(z0),
      d = width(z1);
    const n = Math.max(1, Math.ceil((a + d) / 4.18));
    const join = [0, ...Array.from({ length: n - 1 }, (_, k) => (k + 1 + (b.random() - 0.5) * 0.46) / n), 1];
    for (let j = 1; j <= n; j++) {
      const c = pick(b, [0xc4864e, 0xc2713f, 0xb96438, 0xc98254, 0xb5623e]);
      const lo = 2 * join[j - 1] - 1,
        hi = 2 * join[j] - 1;
      const x0 = lo * a + 0.009,
        x1 = hi * a - 0.009,
        x2 = hi * d - 0.009,
        x3 = lo * d + 0.009;
      const y = -0.005 - b.random() * 0.007;
      const top = [
        xy(x0 + 0.015, y, z0 + 0.015),
        xy(x1 - 0.015, y, z0 + 0.015),
        xy(x2 - 0.015, y, z1 - 0.015),
        xy(x3 + 0.015, y, z1 - 0.015),
      ];
      const mid = [xy(x0, y - 0.025, z0), xy(x1, y - 0.025, z0), xy(x2, y - 0.025, z1), xy(x3, y - 0.025, z1)];
      b.quad(top[3], top[2], top[1], top[0], c, Skin.Wood, 0.92, 1.29);
      b.quad(
        at(mid[3], 0, -0.052, 0),
        at(mid[2], 0, -0.052, 0),
        at(mid[1], 0, -0.052, 0),
        at(mid[0], 0, -0.052, 0),
        0x401d13,
        Skin.Bark,
        0.56,
      );
      // Pitch, oil and caulking in every seam.
      b.quad(mid[2], mid[3], at(mid[3], 0, 0, 0.026), at(mid[2], 0, 0, 0.026), 0x482221, Skin.Wood, 0.48);
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4;
        b.quad(top[k], top[l], mid[l], mid[k], c, Skin.Wood, 1.26, 0.41);
        b.quad(
          mid[k],
          mid[l],
          at(mid[l], 0, -0.32, 0),
          at(mid[k], 0, -0.32, 0),
          0x93441f,
          Skin.Bark,
          0.89,
          0.46,
        );
      }
      if (j > 1)
        for (const dx of [-0.083, 0.083]) {
          const x = (x0 + x3) * 0.5 + dx;
          b.rod(
            v(x, y - 0.01, (z0 + z1) * 0.5),
            v(x, y + 0.008, (z0 + z1) * 0.5),
            0.038,
            0x634331,
            Skin.Steel,
            7,
          );
        }
    }
  }
  const polar = (a: number, r: number, h = 0) => v(Math.sin(a) * r, h, Math.cos(a) * r);
  // A braided gunwale: three twisted strands, with regular binding wraps.
  for (let braid = 0; braid < 3; braid++) {
    const path = Array.from({ length: 481 }, (_, k) => {
      const a = (k / 480) * tau,
        t = a * 51 + (braid * tau) / 3;
      return polar(a, R - 0.12 + 0.061 * Math.cos(t), 0.063 + 0.061 * Math.sin(t));
    });
    b.sweep(path, 0.081, [0xe6ac5b, 0xf6bf73, 0xc98b48][braid], Skin.Rope, 6, false);
  }
  b.ring(v(0, -0.22), R - 0.04, 0.13, 0xc98539, Skin.Bark, 76, axisY, 7);
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24,
      center = polar(a, R - 0.12, 0.045);
    const dir = v(Math.cos(a), 0, -Math.sin(a));
    for (let j = -1; j <= 1; j++)
      b.ring(center.clone().addScaledVector(dir, j * 0.083), 0.146, 0.049, 0xffda8a, Skin.Rope, 12, dir, 5);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    b.beam(polar(a, 0.27, -0.28), polar(a, R - 0.1, -0.28), 0.38, 0.3, 0x88502c, Skin.Bark, 0.04);
  }
  // Inlaid sun-rose, broken into facets with a secondary ring and tick marks.
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      r = i % 2 === 0 ? 2.72 : 2.1;
    const left = polar(a - 0.18, 1.1, 0.007),
      right = polar(a + 0.18, 1.1, 0.007);
    const center = polar(a, 0.69, 0.007),
      tip = polar(a, r, 0.007);
    b.tri(left, center, tip, 0xffdd67, Skin.Grit, 1.23, 1.39);
    b.tri(right, tip, center, 0xf2a033, Skin.Grit, 1.32, 0.94);
  }
  for (const [r, w, c] of [
    [0.68, 0.08, 0x99491a],
    [1.13, 0.065, 0xffd360],
    [2.63, 0.055, 0xffdc6b],
    [2.74, 0.027, 0xffba3a],
  ]) {
    for (let i = 0; i < 88; i++) {
      const a = (i * tau) / 88,
        z = ((i + 1) * tau) / 88;
      b.quad(
        polar(a, r - w, 0.013),
        polar(z, r - w, 0.013),
        polar(z, r + w, 0.013),
        polar(a, r + w, 0.013),
        c,
        Skin.Wood,
        1.19,
      );
    }
  }
  b.rod(v(0, -0.15, 0), v(0, 0.017, 0), 0.62, 0xf9c447, Skin.Steel, 36);
  b.seal(v(0, 0.026, 0), 0.46, 8, v(1, 0, 0), v(0, 0, -1));
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32;
    b.quad(
      polar(a - 0.017, 2.85, 0.002),
      polar(a + 0.017, 2.85, 0.002),
      polar(a + 0.027, 3.05, 0.002),
      polar(a - 0.027, 3.05, 0.002),
      0xffd268,
      Skin.Wood,
    );
  }
}

export class RaftView extends Stage {
  private readonly sky: Horizon;
  private readonly sea: Surf;
  private readonly deck: T.Mesh;
  private readonly fall;
  private shakes = 0;
  private zoom = 0;
  private lift = 0;
  constructor(ctx: MiniContext) {
    super(ctx, 7.4);
    ctx.scene.background = new T.Color(0x45bffc);
    ctx.scene.fog = new T.Fog(0x58bcf4, 8.4, 140);
    this.hemi.groundColor.setHex(0xffbb82);
    this.hemi.color.setHex(0x99dcff);
    this.hemi.intensity = 1.51;
    this.sunDirection.set(-5.5, 11, -4.6);
    this.sun.intensity = 2.63;
    const bounce = new T.DirectionalLight(0xffddc3, 0.94);
    bounce.position.set(1, 2, 4);
    this.root.add(bounce);
    this.light(0, 0, 0);
    this.sky = new Horizon(this);
    this.sea = new Surf(this);
    this.fall = new Shore(this);
    const b = new Batch(1324);
    raftMesh(b);
    this.deck = b.mesh(this.root, this.material, true);
  }
  update(raw: MiniSim, dt: number) {
    const s = raw as Raft,
      t = s.time;
    const { camera, deck, spray, labels } = this;
    this.fall.update(t);
    const aspect = camera.aspect;
    const active = s.people.filter((p) => !p.lost || t - p.lost < 0.55);
    const maxR = Math.max(0, ...active.map((p) => Math.hypot(p.x, p.z)));
    const near = Math.max(0, ...active.map((p) => p.z));
    const crowd = active.length >= 3 ? smooth((3.1 - maxR) / 1.35) : 0;
    this.lift += (crowd - this.lift) * Math.min(1, Math.max(dt, 0.016) * 2.26);
    const targetZoom = this.reduced ? 0 : smooth((4.1 - maxR) / 2.6);
    this.zoom +=
      Math.min(1, Math.max(dt, 0.016) * (targetZoom < this.zoom ? 5.0 : 1.9)) * (targetZoom - this.zoom);
    const fov =
      (2 * Math.atan(Math.tan(0.43 + 0.035 * smooth((near - 2.5) / 1.85)) * Math.max(1, 1.64 / aspect)) * 180) /
      Math.PI;
    const shake = this.reduced ? 0 : this.shakes;
    this.see(
      v(
        0.27 * Math.sin(t * 0.4) + 0.53 * this.lift,
        3.9 +
          0.12 * Math.sin(t * 1.15) +
          shake * 0.084 * Math.sin(69 * t) -
          this.zoom * 0.17 +
          this.lift * 1.63,
        8.92 - this.zoom * 1.34,
      ),
      v(0, 1.29 + s.h * 0.33 - 0.28 * this.lift, 0.66 * smooth((near - 2.42) / 1.81)),
      fov,
      Math.sin(0.62 * t) * 0.008,
    );
    this.sky.update(t);
    this.sea.update(s);
    deck.position.y = s.h;
    const normal = v(-s.sx, 1, -s.sz).normalize();
    deck.quaternion.setFromUnitVectors(axisY, normal);
    const focus = s.people[this.focus];
    if (labels.local.length > 1) labels.reserves(s);
    else if (focus.lost) labels.hideCharge();
    else labels.charge(1 - focus.cool / DASH_RELOAD, focus.stamina, !!focus.broken);
    const alert = t > 22 && t < 24.6 ? '大波に注意！' : '';
    labels.alert(alert, (t - 22) / 2.6, true);
    for (const i of seats) {
      const p = s.people[i],
        actor = this.actors[i];
      if (!s.enabled[i]) {
        actor.hide();
        continue;
      }
      const { x, z, yaw } = p;
      const wet = s.water(x, z),
        y = s.deck(x, z);
      if (p.lost) {
        const age = t - p.lost;
        if (age >= 1.55) {
          actor.hide();
          continue;
        }
        const plunge = smooth(age / 0.45);
        actor.position(x, (1 - plunge) * (y + age * 3.38) + plunge * (wet - 1.12), z, yaw, 1.12);
        actor.model.rotation.x = -Math.sin(Math.PI * plunge) * 1.02;
        actor.shadow.visible = false;
        actor.setAction(age < 0.48 ? 'fall' : 'swim', t);
        continue;
      }
      actor.position(x, y + 0.026, z, yaw, 1.23);
      actor.shadow.quaternion.copy(deck.quaternion);
      actor.model.quaternion.premultiply(deck.quaternion);
      actor.model.rotateX(p.guard ? 0.16 : p.dash ? 0.23 : p.recoil ? -0.15 : 0.035);
      const speed = Math.hypot(p.vx, p.vz);
      const motion: Motion = p.dash
        ? 'punch'
        : p.recoil
          ? 'hit'
          : p.guard
            ? 'scared'
            : speed > 1
              ? 'run'
              : 'idle';
      actor.setAction(motion, t, 1, motion === 'run' ? p.stride / 3.18 : p.dash ? 0.21 - p.dash : undefined);
      const guarded =
        p.guard &&
        s.effects.some(
          (e) => e.kind === 'block' && t - e.time < 0.26 && Math.hypot(e.x - p.x, e.z - p.z) < 0.95,
        );
      actor.label(
        labels,
        p.guard ? 1.75 : 1.92,
        p.counterUntil > t ? 'はじき返し！' : guarded ? 'ガード！' : '',
      );
      if (p.guard) {
        spray.add(x, y + 0.15, z, 1.96, 0.57, 0x43f6f6, 0.92, 2);
        for (let j = 0; j < 6; j++) {
          const a = (j * tau) / 6 + t * 4;
          spray.add(
            x + Math.cos(a) * 0.66,
            y + 0.7 + Math.sin(t * 6 + j) * 0.25,
            z + Math.sin(a) * 0.66,
            0.092,
            0.15,
            0xb1faff,
            0.94,
            3,
          );
        }
      }
      if (speed > 2.4 || p.recoil) {
        for (let j = 0; j < 12; j++) {
          const d = (t * 3.34 + j * 0.618) % 1;
          spray.add(
            x - p.vx * 0.18 * d + 0.17 * Math.sin(j * 9),
            y + 0.12 + d * 0.42,
            z - p.vz * 0.18 * d + 0.17 * Math.cos(j * 9),
            0.1 + d * 0.34,
            0.1 + d * 0.19,
            wet > y - 0.3 ? 0xbbfbff : 0xffdcad,
            0.67 * (1 - d),
          );
        }
      }
    }
    this.shakes = Math.max(0, this.shakes - dt * 6.5);
    for (const e of s.effects) {
      const age = t - e.time;
      if (age > 0.7) continue;
      if (e.kind === 'splash') spray.burst(v(e.x, e.y, e.z), age - 0.18, 1.32, true);
      if (e.kind === 'push' || e.kind === 'block') {
        spray.burst(v(e.x, e.y, e.z), age, e.kind === 'block' ? 1.2 : 1.64);
        if (age < 0.055 && e.player === this.focus) this.shakes = 1;
      }
    }
    // Each breaking wave throws clustered white spray in ballistic arcs.
    for (let i = 0; i < 56; i++) {
      const a = i * 2.399 + 0.04 * t;
      const swell = 0.5 + 0.5 * Math.cos(t * 1.67 + i * 4.93);
      const k = (t * 1.15 + i * 0.633) % 1;
      const d = RAFT_RADIUS + 0.11 + k * 0.72;
      const x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      const wave = clamp(0.6 + s.water(x, z) - s.deck(x, z));
      const h = s.water(x, z) + wave * (0.14 + 3.88 * k * (1 - k)) * (0.4 + swell);
      for (let j = 0; j < 7; j++) {
        const w = 0.061 + (j % 4) * 0.018;
        spray.add(
          x + 0.19 * Math.sin(j * 3.5 + i),
          h + wave * 0.47 * Math.sin(j * 2.31 + i) * k,
          z + 0.18 * Math.cos(j + i),
          w,
          w * 1.24,
          0xe4fdff,
          wave * (1 - k) * 1.15,
          1,
        );
      }
    }
    for (let j = 0; j < 161; j++) {
      const angle = j * 2.399 + t * 0.18;
      const d = (t * 1.65 + j * 0.329) % 1;
      const x = Math.sin(angle) * (RAFT_RADIUS + 0.28 + d * 0.66),
        z = Math.cos(angle) * (RAFT_RADIUS + 0.28 + d * 0.66);
      const gap = s.water(x, z) - s.deck(x, z);
      const force = clamp((gap + 0.8) * 1.74);
      const h = s.water(x, z) + d * (1 - d) * force * 3.04;
      spray.add(
        x,
        h,
        z,
        0.03 + force * 0.079,
        0.061 + force * 0.095,
        0xefffff,
        force * 0.96 * (1 - d),
        1,
        -0.65 * Math.sin(angle),
      );
    }
    this.finish(s);
  }
}
