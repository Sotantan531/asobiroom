import * as T from 'three';
import { Batch, Skin, v, tau, axisX, axisZ } from './mesh';
import { Stage } from './common';
import { at, pennants, pick } from './island';
import { solar } from './sun';
import { Temple, tuft } from './temple';
import { Horizon } from './weather';
import { Prompt } from './prompt';
import type { MiniContext, MiniSim } from '../../../contracts';
import { clamp, seats, smooth } from '../sim/base';
import {
  BOULDER_RADIUS as R,
  RUN_JUMP,
  RUN_LANE,
  RUN_LENGTH,
  SLIDE,
  runTarget,
  type Boulder,
  type Danger,
} from '../sim/boulder';

function giant() {
  const b = new Batch(57);
  const sample = (u: number, w: number, h = 0) => {
    const longitude = u * tau,
      latitude = Math.PI * (w - 0.5);
    const stone =
      R +
      h +
      0.089 * Math.sin(longitude * 13.0) * Math.cos(latitude * 19.0) +
      0.072 * Math.cos(longitude * 9 + latitude * 16);
    return v(
      Math.sin(longitude) * Math.cos(latitude) * stone,
      Math.sin(latitude) * stone,
      Math.cos(longitude) * Math.cos(latitude) * stone,
    );
  };
  // Tile real stone facets over a sphere. A sculpted solar mask is wrapped
  // onto each quarter turn, preserving the spin and a readable silhouette.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 5; j++) {
      b.grid(7, 7, pick(b, [0x896c58, 0x9d7d5b, 0x876f5d, 0x8f7959]), Skin.Crags, (u, w) =>
        sample((i + u) / 10, (j + w) / 5),
      );
    }
  for (let i = 0; i < 4; i++) {
    const start = b.size;
    b.ring(v(), 3.2, 0.15, 0x473526, Skin.Stone, 62, axisZ, 7);
    b.ring(v(0, 0, 0.12), 3.08, 0.1, 0xc1a374, Skin.Stone, 60, axisZ, 6);
    b.ring(v(0, 0, 0.042), 2.87, 0.087, 0x533820, Skin.Glyph, 56, axisZ, 6);
    for (let k = 0; k < 20; k++) {
      const a = (tau * k) / 20;
      const p = (delta: number, r: number, h: number) => v(Math.sin(a + delta) * r, Math.cos(a + delta) * r, h);
      b.quad(
        p(-0.142, 2.89, 0.08),
        p(-0.142, 3.1, 0.103),
        p(0.142, 3.1, 0.1),
        p(0.142, 2.88, 0.08),
        0xe3ae69,
        Skin.Glyph,
      );
    }
    solar(b, v(0, 0, 0.075), 2.66);
    b.deform((p) => {
      p.z += Math.sqrt(Math.max(0, R * R - p.x * p.x - p.y * p.y)) + 0.079;
      return p.applyAxisAngle(axisX, i * Math.PI * 0.5);
    }, start);
  }
  for (let j = 0; j < 5; j++) {
    const theta = -Math.PI * 0.5 + (j * Math.PI) / 4;
    const x = Math.sin(theta) * R * 0.71;
    const rad = Math.sqrt(R * R - x * x);
    b.ring(v(x, 0, 0), rad + 0.058, 0.057, 0x44311c, Skin.Crags, 49, axisX);
    if (j === 0 || j === 4) b.ring(v(x * 0.967, 0, 0), rad + 0.14, 0.086, 0xc39047, Skin.Glyph, 49, axisX);
  }
  for (let k = 0; k < 120; k++) {
    const angle = k * 2.399963,
      span = R * (0.69 + b.random() * 0.29),
      x = k % 2 ? span : -span;
    const radius = Math.sqrt(R * R - x * x);
    const p = v(x, radius * Math.sin(angle), radius * Math.cos(angle));
    const size = 0.11 + b.random() * 0.26;
    b.rock(p, size * 1.82, size, size * 1.29, pick(b, [0x74a207, 0x539413, 0x96b915, 0x809606]), Skin.Crown, 5);
  }
  return b;
}
function obstacle(kind: Danger | 'coin') {
  const b = new Batch(53304);
  if (kind === 'rock') {
    b.rock(v(), 0.88, 1.73, 0.68, 0x665854, Skin.Crags, 9, 0x779024);
    b.rock(v(0.55, 0, 0.28), 0.35, 0.81, 0.39, 0x614c4a, Skin.Crags);
    b.rock(v(-0.42, 0, 0.51), 0.44, 0.41, 0.35, 0x856c60, Skin.Stone);
    tuft(b, v(-0.39, 1.36, 0.02), 0.71);
    b.rod(v(0, 0.92, 0.56), v(0, 0.92, 0.765), 0.397, 0xce1210, Skin.Cloth, 14);
    b.ring(v(0, 0.92, 0.768), 0.371, 0.04, 0xffbd3c, Skin.Steel, 20, axisZ);
    for (const dir of [-1, 1])
      b.beam(
        v(0.178 * dir, 0.731, 0.788),
        v(-0.178 * dir, 1.11, 0.788),
        0.118,
        0.1,
        0xfff9dc,
        Skin.Plain,
        0.022,
        axisZ,
      );
  } else if (kind === 'gate') {
    b.beam(v(-0.935, 1.29, 0), v(0.935, 1.29, 0), 0.37, 0.36, 0x703716, Skin.Bark, 0.048);
    for (const dir of [-1, 1]) {
      b.rod(v(0.8 * dir, -0.24, 0), v(0.8 * dir, 1.63, 0), 0.071, 0x693516, Skin.Bark, 8, 0.061);
      for (let k = 0; k < 3; k++)
        b.ring(v((0.74 + k * 0.048) * dir, 1.29, 0), 0.232, 0.039, 0xefe19c, Skin.Rope, 10, axisX, 5);
    }
    for (let k = 0; k < 6; k++) {
      const x = k * 0.228 - 0.684;
      b.quad(
        v(x, 1.149, 0.188),
        v(x + 0.138, 1.149, 0.188),
        v(x + 0.26, 1.435, 0.188),
        v(x + 0.124, 1.435, 0.188),
        k % 2 === 0 ? 0x2b82ee : 0x2cbdeb,
        Skin.Cloth,
        1.34,
        1.77,
      );
    }
    b.rod(v(0, 1.29, 0.19), v(0, 1.29, 0.27), 0.264, 0x0086db, Skin.Cloth, 14);
    for (const side of [-1, 1])
      b.beam(v(0, 1.18, 0.291), v(side * 0.172, 1.38, 0.291), 0.062, 0.064, 0xfffada, Skin.Plain, 0.018, axisZ);
    for (let j = 0; j < 4; j++) tuft(b, v(b.random() * 1.4 - 0.7, 1.42, 0), 0.24);
  } else if (kind === 'log') {
    const a = v(-0.93, 0.334, 0.044),
      end = v(0.93, 0.328, -0.062);
    b.rod(a, end, 0.346, 0x854321, Skin.Bark, 15, 0.319);
    for (const dir of [-1, 1]) {
      const q = dir === 1 ? end : a;
      b.rod(q, at(q, 0.025 * dir, 0, 0), 0.305, 0xd7964a, Skin.Wood, 14);
      for (let j = 1; j < 4; j++)
        b.ring(at(q, 0.029 * dir, 0, 0), 0.068 * j, 0.013, 0xaa611c, Skin.Wood, 12, axisX, 4);
    }
    const p = v(0.33, 0.5, 0.12);
    b.rod(p, at(p, 0.25, 0.324, 0.24), 0.126, 0x70401b, Skin.Bark, 7, 0.088);
    for (let j = 0; j < 7; j++) {
      const p = v(b.random() * 1.76 - 0.88, 0.57, 0.078);
      b.rock(p, 0.22, 0.105, 0.126, 0x94af09, Skin.Crown, 5);
      if (j % 2) tuft(b, p, 0.23);
    }
    for (const side of [-1, 1])
      b.ring(v(side * 0.709, 0.325, -0.05 * side), 0.342, 0.04, 0xffab1d, Skin.Rope, 13, axisX, 5);
  } else if (kind === 'coin') {
    b.rod(v(0, 0, -0.044), v(0, 0, 0.044), 0.208, 0xffc12c, Skin.Steel, 19);
    for (const side of [1, -1]) {
      b.ring(v(0, 0, 0.048 * side), 0.192, 0.021, 0xffe24e, Skin.Steel, 18, axisZ, 5);
      b.seal(v(0, 0, 0.051 * side), 0.173, 5, v(side, 0, 0));
    }
  }
  return b.geometry();
}
class Hurdles {
  private slots;
  private made: Record<string, T.BufferGeometry>;
  private finishLine;
  constructor(private stage: Stage) {
    this.made = {
      log: obstacle('log'),
      rock: obstacle('rock'),
      gate: obstacle('gate'),
      coin: obstacle('coin'),
    };
    this.slots = Array.from({ length: 3 }, () =>
      Array.from({ length: 7 }, (_, k) => {
        const mesh = new T.Mesh(this.made[k < 5 ? 'log' : 'coin'], stage.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        stage.root.add(mesh);
        return mesh;
      }),
    );
    const b = new Batch();
    for (const side of [-1, 1]) {
      const x = side * 4.84;
      b.beam(v(x, 0), v(x, 4.72), 0.196, 0.195, 0x774023, Skin.Bark, 0.034);
      b.seal(v(x, 4.72), 0.38, 8);
    }
    for (let i = 0; i < 28; i++) {
      const x = (i / 28 - 0.5) * 9.58;
      for (let j = 0; j < 2; j++) {
        const color = (i + j) % 2 ? 0xfff5cd : 0x142334;
        b.box(v(x + 0.171, 0.047, j * 0.34), 0.344, 0.026, 0.34, color, Skin.Plain);
        b.box(v(x + 0.171, 3.91 + j * 0.34, 0), 0.344, 0.35, 0.051, color, Skin.Plain);
      }
    }
    pennants(b, v(-4.77, 4.45), v(4.77, 4.45), 0.31, 19);
    this.finishLine = b.mesh(stage.root, stage.material, true);
    this.finishLine.position.z = RUN_LENGTH;
  }
  update(s: Boulder, follow: number, d: number) {
    for (const slot of this.slots) for (const cell of slot) cell.visible = false;
    this.finishLine.visible = d >= RUN_LENGTH - 12;
    for (let k = 0; k < s.rows.length; k++) {
      const row = s.rows[k],
        remaining = row.d - d;
      if (remaining > 7 || remaining < -21 || row.d < s.rock - 1.51) continue;
      const slot = this.slots[k % 3];
      for (let j = 0; j < 5; j++) {
        const kind = row.cells[j];
        if (!kind) continue;
        const mesh = slot[j],
          x = (j - 2) * RUN_LANE;
        mesh.visible = true;
        mesh.geometry = this.made[kind];
        mesh.position.set(x, 0, row.d);
        mesh.scale.y = 1 - 0.93 * smooth((remaining - 2.3) / 2.05);
        if (kind === 'gate' && remaining > 0) mesh.scale.y = 1 - 0.16 * smooth((remaining - 0.28) / 2.1);
        if (remaining < 0 && s.rock > row.d - 3.4)
          mesh.scale.y *= 1 - 0.96 * smooth((s.rock - row.d + 3.4) / 2.15);
      }
      if (s.people[follow].bonusRow > k || remaining > 1.68) continue;
      for (let j = 0; j < row.medals.length; j++) {
        const m = slot[j + 5],
          x = (row.medals[j] - 2) * RUN_LANE;
        m.visible = true;
        m.position.set(x, 0.84 + 0.11 * Math.sin(s.time * 4 + j * 2.4), row.d + 3.8);
        m.rotation.y = s.time * 4.07;
        this.stage.spray.add(x, m.position.y, m.position.z, 0.91, 0.94, 0xffcc06, 0.44);
      }
    }
  }
  dispose() {
    for (const g of Object.values(this.made)) g.dispose();
  }
}

export class BoulderView extends Stage {
  private readonly temple: Temple;
  private readonly ball: T.Mesh;
  private readonly stoneShade: T.Mesh;
  private readonly sky: Horizon;
  private readonly hazards: Hurdles;
  private readonly prompts: Prompt[];
  private lastWarn = seats.map(() => -1);
  private previousDist = -1;
  private followD = 0;
  private shake = 0;
  constructor(ctx: MiniContext) {
    super(ctx, 9.6);
    ctx.scene.background = new T.Color(0x87d9ff);
    ctx.scene.fog = new T.FogExp2(0x98c96f, 0.027);
    this.hemi.color.setHex(0xb0f0ff);
    this.hemi.groundColor.setHex(0xffb15a);
    this.sunDirection.set(-6.2, 11.8, 4.4);
    this.sun.intensity = 2.72;
    const backlight = new T.DirectionalLight(0xffe9a3, 1.31);
    backlight.position.set(2.2, 4.0, -5.9);
    this.root.add(backlight);
    this.sky = new Horizon(this);
    this.temple = new Temple(this);
    this.ball = giant().mesh(this.root, this.material, true);
    this.stoneShade = new T.Mesh(
      new T.PlaneGeometry(12.46, 9.82).rotateX(-Math.PI * 0.5),
      new T.MeshBasicMaterial({
        color: 0x351912,
        map: this.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.87,
        toneMapped: false,
      }),
    );
    this.root.add(this.stoneShade);
    this.hazards = new Hurdles(this);
    this.prompts = this.labels.local.map((seat) => new Prompt(this.labels, 5, seat));
  }
  private rockFX(s: Boulder) {
    const t = s.time,
      z = s.rock - R,
      glow = this.spray;
    this.ball.position.set(Math.sin(s.rock * 0.23) * 0.17, R - 0.118, z);
    this.ball.rotation.set((s.rock + 9) / R - 0.19, 0, 0.036 * Math.sin(s.rock * 0.38), 'ZXY');
    this.stoneShade.position.set(0, 0.061, z + 0.34);
    for (let j = 0; j < 106; j++) {
      const phase = (j * 0.618 + t * 0.98) % 1,
        side = j % 2 ? 1 : -1;
      const x = (0.7 + phase * 3.4 + 0.86 * Math.sin(j * 8.72)) * side;
      const h = 0.16 + phase * (0.8 + 0.37 * (j % 6));
      const rad = 0.7 + phase * (2 + 0.57 * (j % 5));
      glow.add(
        x,
        h,
        z + 3.7 + Math.sin(j * 1.57) - phase * 3.9,
        rad,
        rad * 0.98,
        j % 3 ? 0xffdda7 : 0xa77145,
        0.49 * (1 - phase),
      );
    }
    for (let j = 0; j < 31; j++) {
      const phase = (j * 0.618 + t * 1.2) % 1,
        side = j % 2 ? 1 : -1;
      const x = (1.4 + phase * 2.2 + 0.52 * Math.sin(j * 2.34)) * side;
      const h = 0.49 + phase * (4 + (j % 5)) - phase * phase * 7.91;
      const rad = 0.093 + (j % 4) * 0.067;
      glow.add(
        x,
        h,
        z + 3.24 + Math.cos(j * 1.673) - phase * 0.53,
        rad,
        rad * 1.17,
        j % 2 ? 0x724020 : 0xa97741,
        0.91,
        4,
        phase * 9,
      );
    }
  }
  private runner(s: Boulder, i: number, d: number) {
    const p = s.people[i],
      a = this.actors[i];
    const x = p.x,
      z = p.distance,
      t = s.time;
    if (!s.enabled[i] || (p.out && t - p.eliminated > 0.81) || z < d - 17 || z > d + 3.26) {
      a.hide();
      return;
    }
    const strafe = clamp((p.lane * RUN_LANE - x) * 0.84, -1, 1);
    const passed = z - d;
    const scale = 1.116 * (1 - 0.62 * smooth((passed - 1.46) / 1.8));
    const y = p.height + 0.047;
    a.position(x, y, z, strafe * 0.26, scale, 0.041);
    const active = p.finished
      ? 'cheer'
      : p.out
        ? 'fall'
        : p.stun
          ? 'trip'
          : p.air
            ? 'jump'
            : p.slide
              ? 'slide'
              : p.land
                ? 'land'
                : p.speed > 0.51
                  ? 'run'
                  : 'idle';
    const time =
      active === 'run'
        ? p.stride / 3.09 + i * 0.074
        : active === 'jump'
          ? (RUN_JUMP - p.air) * 0.7
          : active === 'slide'
            ? SLIDE - p.slide
            : active === 'land'
              ? 0.13 - p.land
              : active === 'trip'
                ? 0.51 - p.stun
                : undefined;
    a.setAction(active, t, 1, time);
    a.model.rotateZ(-strafe * 0.126);
    if (p.out) {
      const f = (s.time - p.eliminated) / 0.81;
      a.model.position.y += Math.sin(f * Math.PI) * 2.4;
      a.model.rotateX(-f * Math.PI * 1.6);
      a.model.scale.multiplyScalar(1 - f * 0.88);
      return;
    }
    a.label(
      this.labels,
      p.slide ? 1.23 : p.stun ? 1.48 : 1.9,
      p.finished
        ? 'ゴール！'
        : p.boost && (i === this.focus || this.labels.local.includes(i))
          ? p.chain >= 2
            ? p.chain + '連続！'
            : '加速！'
          : '',
    );
    if (p.finished || p.air || p.speed < 1.4) return;
    const count = p.slide ? 26 : 12;
    for (let j = 0; j < count; j++) {
      const f = (t * 3.65 + j * 0.618) % 1;
      const w = 0.093 + 0.34 * f;
      this.spray.add(
        x + 0.34 * Math.sin(j * 2.39),
        0.061 + f * (p.slide ? 0.3 : 0.52),
        z - 0.129 - f * 1.69,
        w,
        w * 1.12,
        p.boost ? 0xffd83c : j % 3 ? 0xffefc3 : 0xeec08f,
        0.72 * (1 - f),
      );
    }
    if (p.boost)
      for (let j = 0; j < 7; j++) {
        const f = (t * 2.97 + j * 0.614) % 1;
        this.spray.add(
          x + Math.sin(j * 4) * 0.64,
          0.7 + f * Math.cos(j * 3.7),
          z - f * 1.35,
          0.33,
          0.39,
          0xffdc4c,
          1 - f,
          3,
        );
      }
  }
  update(raw: MiniSim, dt: number) {
    const s = raw as Boulder,
      t = s.time;
    const focus = s.people[this.focus];
    const racing = (i: number) => !s.people[i].finished && !s.people[i].out;
    const follow =
      focus.finished || focus.out
        ? (this.labels.local.find(racing) ?? s.order.find(racing) ?? s.order[0])
        : this.focus;
    const p = s.people[follow],
      leader = s.people[s.order[0]].distance;
    const desired = p.distance + 0.84 * smooth((leader - p.distance) / 2.51);
    const reset = this.previousDist < 0 || t < this.previousDist || dt > 0.25;
    if (reset) this.followD = desired;
    else this.followD += (desired - this.followD) * Math.min(1, dt * 18.6);
    this.previousDist = t;
    const d = this.followD;
    const aspect = this.camera.aspect;
    const fov = (2 * Math.atan(Math.tan(0.47) * Math.max(1, 1.71 / aspect)) * 180) / Math.PI;
    this.shake = Math.max(0, this.shake - dt * 3.7);
    const quake = this.reduced ? 0 : 0.006 + 0.016 * clamp((8 - p.distance + s.rock) / 7) + this.shake * 0.101;
    const jiggle = quake * Math.sin(t * 32.8);
    const cx = p.x * 0.109;
    this.see(
      v(cx + jiggle, 2.36 + quake * Math.sin(t * 48.1), d + 5.84),
      v(cx * 0.48, 1.4 + 0.13 * p.height, d),
      fov,
      -jiggle * 0.14,
    );
    this.light(0, 0, d - 1.77);
    this.sky.update(t);
    this.temple.update(d, t);
    this.hazards.update(s, follow, d);
    this.rockFX(s);
    for (const i of seats) this.runner(s, i, d);
    for (const prompt of this.prompts) {
      const id = prompt.seat,
        r = s.people[id],
        rank = s.order.indexOf(id) + 1;
      this.labels.rank(id, rank + '位');
      if (r.out || r.finished) {
        prompt.status(
          r.out ? '追いつかれた！' : 'ゴール！',
          r.finished ? r.finished.toFixed(2) + ' 秒' : Math.floor(r.distance) + ' m',
        );
        continue;
      }
      const row = s.rows[r.row];
      if (!row || row.d - r.distance > 22) {
        prompt.status(
          '残り ' + Math.ceil(s.length - r.distance) + ' m',
          '岩まで ' + Math.max(0, Math.floor(r.distance - s.rock)) + ' m',
        );
        continue;
      }
      const cue = prompt.runner(row, r.distance, r.speed, runTarget(r.x));
      if (cue && r.row !== this.lastWarn[id]) {
        this.sound('warn', t, 0.58);
        this.lastWarn[id] = r.row;
      }
    }
    this.labels.alert(focus.finished && this.prompts.length === 1 ? 'ゴール！' : '');
    for (const e of s.effects) {
      const age = t - e.time;
      if (age > 0.79 || Math.abs(e.z - d) > 12) continue;
      if (e.kind === 'coin' || e.kind === 'finish')
        this.spray.burst(v(e.x, e.kind === 'finish' ? 1.36 : e.y, e.z + age * 7.2), age, 1.08);
      if (e.kind === 'trip' || e.kind === 'caught') {
        this.spray.burst(v(e.x, e.y, e.z + age * 2.5), age, 1.32);
        if (age < 0.056 && e.player === this.focus) this.shake = 1;
      }
    }
    this.finish(s);
  }
  override dispose() {
    this.hazards.dispose();
    super.dispose();
  }
}
