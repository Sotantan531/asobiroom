import {
  AmbientLight,
  DirectionalLight,
  Group,
  OrthographicCamera,
  PointLight,
  Quaternion,
  Scene,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { Die, Metal, Toss } from '../game/dice';
import { cap } from '../game/random';
import { alignFace, readTrajectories, trajectory } from './diceMotion';
import { disposeDice, makeDie } from './diceMesh';
import { glint } from './shine';

const P = Math.PI,
  y = new Vector3(0, 1, 0),
  x = new Vector3(1, 0, 0);
const hover = (metal: Metal, id: number): Die => ({
  metal,
  value: metal === 'gold' ? 6 : metal === 'bronze' ? 2 : metal === 'silver' ? 3 : id % 2 === 0 ? 5 : 4,
});
const smooth = (n: number) => {
  const a = cap(n, 0, 1);
  return a * a * (3 - 2 * a);
};
export const tumbleLength = 1.38;
export const bonusTime = 2.13;
const q = new Quaternion();
const position = new Vector3(),
  rotate = new Quaternion();
type Sfx = (name: string, gain?: number) => void;
export class DiceView {
  scene = new Scene();
  cam = new OrthographicCamera(-8, 8, 2.68, -7.32, 0.1, 50);
  raw: Int16Array;
  slots = Array.from({ length: 4 }, () => {
    const root = new Group();
    const shine = glint('glow', 0xffad35, 2.7);
    const stars = Array.from({ length: 11 }, (_, i) =>
      glint(i % 4 ? 'star' : 'glow', i % 3 ? 0xffedbc : 0xffab21, 0.22),
    );
    const trail = glint('trail', 0xfffaaa, 2.18);
    root.add(shine, trail, ...stars);
    this.scene.add(root);
    return { root, shine, stars, trail, die: null as Group | null, metal: '' as Metal | '', height: 0 };
  });
  key = '';
  physics: ReturnType<typeof trajectory>[] = [];
  values: Die[] = [];
  time = 0;
  static async load(env: Texture) {
    const r = await fetch('./physics/toss.bin');
    if (!r.ok) throw Error('ダイスの読み込みに失敗しました');
    return new DiceView(readTrajectories(await r.arrayBuffer()), env);
  }
  constructor(raw: Int16Array, env: Texture) {
    this.raw = raw;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.95;
    this.cam.position.set(0, 18, 7);
    this.cam.lookAt(0, 0, 0);
    const key = new DirectionalLight(0xfff5eb, 2.65);
    key.position.set(-4, 9, 2);
    const soft = new DirectionalLight(0xffba53, 2.95);
    soft.position.set(2, -1, 3);
    const kicker = new DirectionalLight(0xfff9cc, 4.6);
    kicker.position.set(-3, 0, -4);
    const warm = new PointLight(0xffb841, 19, 11);
    warm.position.set(0, 0.2, 4);
    this.scene.add(key, soft, kicker, warm, new AmbientLight(0xffeee2, 1.08));
  }
  dispose() {
    for (const slot of this.slots) {
      slot.shine.material.dispose();
      slot.trail.material.dispose();
      for (const s of slot.stars) s.material.dispose();
    }
    disposeDice();
  }
  update(metals: Metal[], toss: Toss | undefined, time: number, aspect: number, sound: Sfx) {
    const bonus = !!toss?.extra && time >= bonusTime;
    const starting = bonus ? time - bonusTime : time;
    const count = toss ? toss.dice.filter((x) => !!x.extra === bonus).length : metals.length;
    const key = toss ? String(toss.seed) + '-' + Number(bonus) : metals.join(',');
    if (this.key !== key) {
      this.key = key;
      this.time = 0;
      this.values = toss ? toss.dice.filter((x) => !!x.extra === bonus) : metals.map(hover);
      const seed = toss ? toss.seed + (bonus ? 7 : 0) : 0;
      if (toss) this.physics = this.values.map((_, i) => trajectory(this.raw, seed, this.values, i));
      this.slots.forEach((slot, i) => {
        if (!(slot.root.visible = i < count)) return;
        const metal = this.values[i].metal;
        if (metal !== slot.metal) {
          slot.metal = metal;
          if (slot.die) slot.root.remove(slot.die);
          slot.die = makeDie(metal);
          slot.root.add(slot.die);
          slot.shine.material.color.set(metal === 'silver' ? 0x8cdfff : metal === 'gold' ? 0xffb212 : 0xffad52);
        }
        slot.height = 2;
      });
    }
    if (toss && this.time < tumbleLength && starting >= tumbleLength)
      sound(toss.match && !bonus ? 'match' : 'settle');
    this.time = starting;
    const portrait = aspect < 1;
    const size = Math.min(1, aspect * 1.68) * (count > 2 ? 3.05 / count : 1);
    this.cam.left = -5 * aspect;
    this.cam.right = 5 * aspect;
    this.cam.top = portrait ? 2.99 : 2.68;
    this.cam.bottom = this.cam.top - 10;
    this.cam.updateProjectionMatrix();
    const bob = new Vector3(),
      scale = size * 1.39;
    for (let i = 0; i < count; i++) {
      const val = this.values[i],
        slot = this.slots[i],
        { die, shine, stars, root } = slot;
      if (!die) continue;
      const side = i % 2 ? 1 : -1,
        off = i - (count - 1) / 2;
      const angle = starting * 0.99 + i * 1.88;
      const tray = smooth((starting - 1.28) * 4.2);
      if (toss) {
        const sample = this.physics[i](starting * 1.11);
        const h = sample.p.y;
        if (h <= 0.64 && slot.height > 0.64 && starting > 0.13) sound('die', 0.72);
        slot.height = h;
        position.copy(sample.p);
        position.y -= 0.5;
        position.x *= 1.035;
        position.lerp(bob.set(off * 1.45, 0, 0), tray);
        const front = new Vector3(0, 0, 1).applyQuaternion(sample.q);
        if (Math.abs(front.y) > 0.93) front.set(0, -1, 0).applyQuaternion(sample.q);
        const yaw = Math.atan2(front.x, front.z);
        rotate.setFromAxisAngle(y, (-yaw + Math.round(yaw / (P * 0.5)) * (P * 0.5)) * tray).multiply(sample.q);
        root.position.copy(position).multiplyScalar(scale);
        root.scale.setScalar(scale * (1 + 0.08 * Math.sin(tray * P)));
        die.quaternion.copy(rotate);
      } else {
        root.position.set(off * 2.14 * size, 0.07 * Math.sin(angle) * size, 0);
        root.scale.setScalar(scale * (0.88 + 0.12 * smooth(starting * 3.6)));
        die.quaternion.setFromAxisAngle(x, 0.097 * Math.cos(angle) - 0.032);
        die.quaternion.multiply(q.setFromAxisAngle(y, -side * 0.354 + 0.12 * Math.sin(angle * 0.81)));
        die.quaternion.multiply(
          q.setFromAxisAngle(new Vector3(0, 0, 1), 0.14 * side + 0.095 * Math.sin(angle)),
        );
        die.quaternion.multiply(alignFace(q.identity(), val));
      }
      slot.trail.visible = val.metal === 'gold' || bonus;
      slot.trail.position.set(0, -0.82, -0.32);
      slot.trail.material.rotation = 0.3 * Math.sin(angle * 1.73) + (toss ? 2 * tray : 0);
      slot.trail.material.opacity = toss?.match ? 1 : 0.94;
      shine.position.set(0, -1, -0.35);
      shine.material.opacity = (val.metal === 'gold' ? 1 : 0.7) + 0.07 * Math.sin(angle * 4);
      for (const [j, s] of stars.entries()) {
        const a = j * 2.4 + i * 1.4 + time * 0.33,
          r = 0.73 + ((j * 31) % 49) * 0.008;
        const pulse = Math.pow(Math.max(0, Math.sin(time * (3.6 + (j % 4)) + 0.4 * i + j * 0.71)), 2);
        s.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.36 + 0.15, -Math.sin(a) * r * 0.93);
        s.material.rotation = 0.1 * Math.sin(a * 2.6);
        s.material.opacity = 0.16 + 0.84 * pulse;
        s.scale.setScalar((0.13 + 0.205 * pulse) * (j % 4 === 1 ? 1.35 : j % 4 === 0 ? 1.87 : 0.72));
      }
    }
  }
  draw(renderer: WebGLRenderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.cam);
  }
}
