import * as T from 'three';
import type { MiniContext, MiniSim, MiniView, Motion } from '../../../contracts';
import { Stage, paint, dark } from '../../feature/stage/common';
import { Batch, Skin, v, axisX, axisY, axisZ, tau } from '../../feature/stage/mesh';
import { barrel, bush, crab, hibiscus, hut, palm, parasol, pennants, post } from '../../feature/stage/island';
import { Horizon } from '../../feature/stage/weather';
import { Shore } from '../../feature/stage/shore';
import { BeachHud } from './hud';
import { Lagoon } from './ocean';
import { type BeachGame, seats, clamp, set4 } from '../rules/base';

export { T, Batch, Skin, v, axisX, axisY, axisZ, tau, paint, dark, clamp, set4, seats };
export type { MiniContext, Motion };
export const brass = 0xffbc2d,
  cream = 0xfff5dd,
  ink = 0x142842;
export type SetKind = 'beach' | 'water' | 'river' | 'reef' | 'pier' | 'boat';
function sandbank(b: Batch, quality: number, seed: number) {
  const high = quality > 0;
  const yAt = (x: number, z: number) =>
    -0.026 - 0.131 * Math.max(0, z - 3.5) ** 1.58 + 0.008 * Math.cos(x * 4 + z * 1.74);
  for (let j = -4; j < 3; j++)
    for (let i = -5; i < 5; i++) {
      b.grid(
        7,
        6,
        0xffdc9d,
        Skin.Sand,
        (u, w) => {
          const x = (u + i) * 3.1,
            z = (1 - w + j) * 2.96;
          return v(x, yAt(x, z), z);
        },
        (u, w) =>
          1.019 +
          0.059 * Math.sin((u + i) * 5.21 + (j + 1 - w) * 3.14) +
          0.046 * Math.cos((u + i) * 2.41 - (j + 1 - w) * 2.54),
      );
    }
  for (const side of [-1, 1]) {
    const sx = (n: number) => n * side;
    const highPalm = 5 + Math.abs(seed % 4) * 0.43;
    palm(b, v(sx(6.82), -0.12, -3.32), highPalm, -side * 0.21, 1.24, +high);
    palm(b, v(sx(8.8), -0.08, -7.32), highPalm * 0.82, side * 0.14, 1.24, 0);
    if ((seed % 2 === 0) === side > 0) {
      hut(b, v(sx(4.3), -0.06, -7.3), 1.17);
      barrel(b, v(sx(3.4), -0.06, -4.98), 0.87);
      barrel(b, v(sx(4.19), -0.06, -4.49), 0.74);
      for (let i = 0; i < 3; i++) {
        const t = side * (5.43 + 0.36 * i),
          h = 1.65 + 0.38 * Math.cos(i * 3.4);
        b.ball(v(t, h * 0.44, -4.8), 0.266, h * 0.53, 0.101, [0xff3722, 0x00c4ed, 0xfbba15][i], Skin.Plain);
        b.ball(v(t, h * 0.44, -4.734), 0.061, h * 0.46, 0.059, cream, Skin.Cloth);
      }
    } else {
      parasol(b, v(sx(4.72), 0.05, -5.37), 1.59);
      crab(b, v(sx(3.91), -0.01, -4.52), 0.72);
      const x = sx(2.24);
      palm(b, v(x, 0, -8.81), 4.21, -side * 0.12, 1.25, 0);
    }
    for (let k = 0; k < 8; k++) {
      const x = sx(([4, 5, 7, 16].includes(seed) ? 7.97 : 5.98) + b.random() * 1.17),
        z = -5.04 + k * 0.946;
      const h = 0.71 + b.random() * 0.79;
      b.rock(v(x, -0.23, z), 0.69, h * 0.81, 0.89, 0x77685e, Skin.Crags, 9, 0x427a17);
      bush(b, v(x - side * 0.51, 0.36, z), h * 1.12, high ? 19 : 9);
      if (k % 2 === 0) hibiscus(b, v(x - side * 0.79, 0.5, z + 0.17), 0.269, k === 2 ? cream : 0xff2e17);
    }
    for (let k = 0; k < 13; k++) {
      const z = b.random() * 6 - 2.2,
        x = sx(([4, 5, 7, 16].includes(seed) ? 6.1 : 4.85) + b.random() * 0.63);
      b.rock(v(x, -0.08, z), 0.084, 0.152, 0.111, 0xffbf78, Skin.Sand, 6);
    }
  }
  for (let i = 0; i < 88; i++) {
    const z = 3.98 + b.random() * 0.8,
      x = b.random() * 14 - 7;
    if (i % 9 === 0) b.seal(v(x, yAt(x, z) + 0.047, z), 0.132 + b.random() * 0.112, 5, axisX, axisZ, 0xff5a22);
    else b.ball(v(x, yAt(x, z) + 0.014, z), 0.03, 0.027, 0.061, i % 2 ? cream : 0xffab5d, Skin.Sand, 6, 4);
  }
}

function reefbank(b: Batch, side: number, bank: number) {
  for (let j = 0; j < 12; j++) {
    const z = -10 + j * 1.73,
      x = side * (bank + 0.26 * Math.cos(j * 2.67));
    const h = 0.55 + b.random() * 1.2;
    b.rock(v(x, -0.71, z), 1.46, h + 0.62, 1.31, j % 2 ? 0x75615b : 0x908373, Skin.Crags, 10, 0x54831d);
    bush(b, v(x - side * 0.52, h * 0.77, z), 1.45, 16);
    if (j % 3 === 1) hibiscus(b, v(x - side * 0.7, h + 0.29, z), 0.37, j === 7 ? 0xffd621 : 0xff2919);
  }
  palm(b, v(bank * side, 0.74, -4.5), 5.6, -side * 0.35, 1.2, 1);
  palm(b, v((bank + 0.91) * side, 0.91, -7.5), 6.7, side * 0.25, 1.03, 0);
}
function dock(b: Batch) {
  for (let k = -13; k < 14; k++) {
    const x = k * 0.452;
    b.box(v(x, -0.089, 0), 0.454, 0.18, 3.44, k % 2 ? 0xcc7d39 : 0xc87633, Skin.Deck, 0.025);
  }
  for (let i = 0; i <= 6; i++)
    for (const z of [-1.59, 1.59]) {
      const x = -6 + i * 2;
      post(b, v(x, -1.24, z), 1.44, 0.11, 1);
    }
}
function festival(b: Batch) {
  const ends = [v(-6.16, 3.78, -4.85), v(6.16, 3.78, -4.85)];
  for (const p of ends) post(b, v(p.x, -0.5, p.z), 4.31, 0.107);
  pennants(b, ends[0], ends[1], 0.49, 24, [0xf41c22, cream, 0xffc320, 0x00c8ed], 0.346);
}
export abstract class BeachStage<S extends BeachGame> extends Stage implements MiniView {
  readonly sea: Lagoon;
  readonly hud: BeachHud;
  private readonly horizon: Horizon;
  private readonly shore: Shore;
  protected focusSeat: number;
  readonly hi: boolean;
  constructor(
    ctx: MiniContext,
    readonly id: number,
    readonly kind: SetKind,
  ) {
    super(ctx, 10.6);
    this.hi = ctx.quality > 0;
    this.focusSeat = ctx.focus;
    this.hud = new BeachHud(ctx);
    this.labels.root.classList.add('beach-labels');
    this.horizon = new Horizon(this, [6, 13, 15, 51, 53].includes(id));
    this.sea = new Lagoon(
      this,
      kind === 'beach',
      kind === 'beach'
        ? -0.233
        : kind === 'pier'
          ? -0.69
          : kind === 'reef'
            ? 1.581
            : id === 51
              ? -0.211
              : id === 55
                ? -0.122
                : 0,
    );
    this.shore = new Shore(this);
    const set = new Batch(2881 + id * 67);
    if (kind === 'beach') {
      sandbank(set, ctx.quality, id);
      if ([2, 7, 11, 15].includes(id)) festival(set);
    }
    if (kind === 'river') for (const side of [-1, 1]) reefbank(set, side, 7.53);
    if (kind === 'pier') dock(set);
    if (set.size > 0) set.mesh(this.root, this.material, true, true);
    this.ctx.scene.background = new T.Color(0x73d5fa);
    this.ctx.scene.fog = new T.FogExp2(0x83deff, 0.0115);
    this.light(0, 0, -1);
  }
  protected part(build: (b: Batch) => void, shadow = true, receive = true) {
    const b = new Batch(177 + this.id);
    build(b);
    return b.mesh(this.root, this.material, shadow, receive);
  }
  protected repeats(capacity: number, build: (b: Batch) => void, shadow = true) {
    const b = new Batch(519 + this.id);
    build(b);
    const mesh = new T.InstancedMesh(b.geometry(), this.material, capacity);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.root.add(mesh);
    const item = new T.Object3D();
    return {
      clear() {
        mesh.count = 0;
      },
      segment(a: T.Vector3, b: T.Vector3) {
        if (mesh.count >= capacity) return;
        const delta = b.clone().sub(a);
        item.position.copy(a);
        item.scale.set(1, Math.max(0.001, delta.length()), 1);
        item.quaternion.setFromUnitVectors(axisY, delta.normalize());
        item.updateMatrix();
        mesh.setMatrixAt(mesh.count++, item.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      },
      add(x: number, y: number, z: number, scale = 1, yaw = 0, tilt = 0, pitch = 0) {
        if (mesh.count >= capacity) return;
        item.position.set(x, y, z);
        item.rotation.set(pitch, yaw, tilt, 'YXZ');
        item.scale.setScalar(scale);
        item.updateMatrix();
        mesh.setMatrixAt(mesh.count++, item.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }
  protected frameView(
    distance: number,
    height: number,
    targetY: number,
    targetZ = 0,
    yaw = 0,
    fov = 38,
    roll = 0,
  ) {
    const adjust = Math.max(1, 1.682 / this.camera.aspect);
    this.see(
      v(Math.sin(yaw) * distance * adjust, height * adjust, targetZ + Math.cos(yaw) * distance * adjust),
      v(0, targetY, targetZ),
      fov,
      roll,
    );
  }
  protected actor(
    s: S,
    i: number,
    x: number,
    y: number,
    z: number,
    scale: number,
    motion: Motion,
    text = '',
    yaw = 0,
    shadeY = 0,
    time = s.time,
    rate = 1,
  ) {
    const actor = this.actors[i];
    actor.model.rotation.set(0, 0, 0);
    actor.position(x, y, z, yaw, scale, shadeY);
    actor.setAction(motion, time, rate);
    if (text !== '-') actor.label(this.labels, 1.952, text);
    return actor;
  }
  protected glitter(x: number, y: number, z: number, t: number, strength = 1) {
    for (let i = 0; i < 6; i++) {
      const age = (i * 0.713 + t * 0.745) % 1,
        size = strength * (0.14 + 0.15 * Math.sin(i)) * Math.sin(Math.PI * age);
      this.spray.add(
        x + Math.cos(i * 2.4) * strength * 0.63,
        y + age * strength,
        z + 0.12,
        size,
        size,
        0xfff9a1,
        0.9,
        3,
        i * 0.2,
      );
    }
  }
  protected wake(x: number, y: number, z: number, t: number, speed: number, radius = 0.61, angle = 0) {
    const f = clamp(speed);
    if (f < 0.035) return;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const side of [-1, 1])
      for (let k = 0; k < (this.hi ? 25 : 14); k++) {
        const r = (k * 0.712 + t * (0.76 + (k % 4) * 0.106 + f * 0.67)) % 1;
        const a = side * (radius * (0.53 + r * 0.94) + Math.sin(k * 9.1) * 0.102);
        const b = -r * (1.04 + 0.11 * (k % 5)) * f;
        const peak = Math.sin(r * Math.PI) * (0.16 + 0.065 * (k % 6)) * f;
        const size = (0.103 + 0.086 * (k % 3)) * (0.6 + r);
        this.spray.add(
          x + a * c + b * s,
          y + 0.025 + peak,
          z + b * c - a * s,
          size * 0.86,
          size * 1.64,
          k % 3 ? 0xedffff : 0x85eeff,
          0.92 * (1 - r) * f,
          k % 4 ? 1 : 0,
          -side * 0.72,
        );
      }
  }
  protected gauge(s: S, i: number) {
    return s.scores[i] + '点';
  }
  protected abstract renderGame(sim: S, dt: number): void;
  update(sim: MiniSim, dt: number) {
    const s = sim as S;
    this.focusSeat = s.enabled[this.ctx.focus] ? this.ctx.focus : s.players[0];
    for (const a of this.actors) a.hide();
    this.sea.clear();
    this.sea.flow(s.time);
    this.horizon.update(s.time);
    this.shore.update(s.time);
    this.renderGame(s, dt);
    if (this.hud.shared)
      for (const i of this.labels.local) {
        const slot = this.labels.slots.get(i);
        if (slot) slot.hidden = !s.enabled[i];
        this.labels.rank(i, s.enabled[i] ? this.gauge(s, i) : '');
      }
    this.hud.release();
    this.finish(s);
  }
  override dispose() {
    this.hud.dispose();
    super.dispose();
  }
}
