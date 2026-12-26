import * as T from 'three';
import { type Motion } from '../contracts';
import { seats } from '../game/random';
import { glint } from './shine';
import type { Host } from './host';
export type StudioMode = 'title' | 'crew' | 'champion' | 'podium' | 'results' | 'pick';
const pedestal = [
  [0, 0.002],
  [1.09, 0],
  [1.12, 0.02],
  [1.12, 0.07],
  [1.09, 0.1],
  [1.03, 0.113],
  [1.03, 0.47],
  [1.07, 0.49],
  [1.089, 0.527],
  [1.071, 0.58],
  [0.992, 0.61],
  [0, 0.61],
].map(([x, y]) => new T.Vector2(x, y));
import { Sandbar } from './sandbar';
export class Studio {
  sandbar: Sandbar;
  private scene: T.Scene;
  private cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 50);
  private lights: T.DirectionalLight;
  private shadowMat: T.MeshBasicMaterial;
  private shades: T.Mesh[];
  private stands: T.Mesh[];
  private podiumGeo = new T.LatheGeometry(pedestal, 48);
  private floor = new T.PlaneGeometry(1, 1);
  private shade: T.Texture;
  private medals: T.MeshStandardMaterial[];
  private world: T.Group;
  constructor(private host: Host) {
    const scene = (this.scene = host.scene());
    scene.background = null;
    this.sandbar = new Sandbar(host);
    this.world = new T.Group();
    scene.add(this.world);
    scene.environmentIntensity = 0.45;
    this.lights = new T.DirectionalLight(0xfff4ce, 2.47);
    this.lights.position.set(-4, 6, 4);
    scene.add(this.lights);
    const rim = new T.DirectionalLight(0xfff4de, 2.2);
    rim.position.set(4, 3, -4);
    const hemi = new T.HemisphereLight(0xfff8f1, 0xffd9ac, 1.6);
    scene.add(hemi, rim);
    const stamp = glint('shadow', 0, 1);
    this.shade = stamp.material.map!;
    stamp.material.dispose();
    this.shadowMat = new T.MeshBasicMaterial({
      color: 0x2b1008,
      map: this.shade,
      transparent: true,
      opacity: 0.61,
      depthWrite: false,
    });
    this.shades = seats.map(() => {
      const blob = new T.Mesh(this.floor, this.shadowMat);
      blob.rotation.x = -Math.PI / 2;
      scene.add(blob);
      return blob;
    });
    this.medals = [0xffbf0b, 0xc1e0f4, 0xcb702f, 0x137e91].map(
      (color) => new T.MeshStandardMaterial({ color, metalness: 0.54, roughness: 0.39 }),
    );
    this.stands = this.medals.map((mat) => {
      const m = new T.Mesh(this.podiumGeo, mat);
      scene.add(m);
      return m;
    });
  }
  paint(kind: StudioMode, time: number, ids: readonly number[] = seats, selected = -1, elapsed = time) {
    const { cam, host, world } = this;
    const ratio = host.camera.aspect,
      portrait = ratio < 1;
    const ground = this.sandbar.set(time, kind, portrait);
    cam.left = -5 * ratio;
    cam.right = 5 * ratio;
    cam.top = 5;
    cam.bottom = -5;
    cam.position.set(0, 2.34, 26);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    const scale = Math.min(1, ratio / 1.64);
    for (const hero of host.heroes) {
      if (hero.root.parent !== world) world.add(hero.root);
      hero.root.visible = false;
    }
    const order = ids.length === 2 ? [1, 0] : ids.length === 3 ? [1, 0, 2] : [1, 0, 2, 3];
    this.stands.forEach((m, i) => (m.visible = this.shades[i].visible = false));
    for (const [i, id] of ids.entries()) {
      const hero = host.heroes[id],
        root = hero.root,
        focused = id === selected;
      let high = 4.28 * scale,
        x = (i - 1.5) * 4.1 * scale,
        y = -1.86,
        z = 0;
      let motion: Motion = 'idle',
        yaw = -0.077 * (i - 1.5),
        // A hard cut to the scores can happen while the clock is paused.
        // Start outside the 113 ms blend-in to avoid a stale losing pose.
        phase =
          (kind === 'results' || kind === 'podium' || kind === 'champion' ? elapsed + 0.16 : time) + 0.52 * i;
      const stand = this.stands[i],
        shade = this.shades[i];
      switch (kind) {
        case 'title': {
          const side = i >= 2 ? 1 : -1,
            near = i === 0 || i === 3;
          x = side * (near ? 7.21 : 4.94) * scale;
          high = scale * (near ? 5.86 : 4.79);
          y = -6.66 + (near ? 0 : 0.15);
          z = near ? 1 : -1;
          if (portrait) {
            x = ratio * [-3.6, -1.23, 1.23, 3.6][i];
            high = ratio * 3.74;
            y = -2.45;
          }
          motion = near ? 'win' : i === 1 ? 'idle' : 'happy';
          yaw = -0.31 * side;
          break;
        }
        case 'crew': {
          yaw = -0.146 * (i - 1.5);
          motion = (['happy', 'idle', 'idle', 'happy'] as const)[i];
          if (portrait) {
            x = (i % 2 ? 1 : -1) * 2.17 * ratio;
            high = Math.min(2.56, 3.95 * ratio);
            y = i < 2 ? 0.74 : -2.46;
          }
          if (portrait) {
            z = (ground - y) / 0.312;
            y += z * 0.09;
          }
          if (focused) {
            high *= 1.084;
            motion = (['win', 'cheer', 'happy', 'win'] as const)[i];
            yaw = 0.24 * Math.sin(time * 0.81);
            z += 0.18;
            y += 0.016;
          }
          break;
        }
        case 'podium':
        case 'champion': {
          high = scale * (i === 0 ? 4.23 : 3.61);
          const slot = order.indexOf(i);
          x = (slot - (ids.length - 1) / 2) * 3.56 * scale;
          if (portrait) high *= 1.21;
          y = portrait ? 0.38 : -1.28;
          z = i === 0 ? 0.57 : 0;
          const h = [1.32, 0.87, 0.62, 0.45][i] * Math.max(0.51, scale);
          stand.scale.set(1.5 * scale, h / 0.61, 1.5 * scale);
          stand.position.set(x, y - h * 0.76, z);
          stand.visible = true;
          y += 0.24 * h;
          motion = i === 0 ? 'win' : i === 3 ? 'sad' : 'clap';
          yaw = i === 0 ? 0.15 : -x * 0.053;
          break;
        }
        case 'results':
        case 'pick': {
          if (i > 0) continue;
          high = portrait ? 2.7 : 6.26 * scale;
          y = portrait ? 0.89 : -3.07;
          x = portrait ? 0 : -5.01 * scale;
          yaw = 0.31;
          motion = kind === 'pick' ? 'idle' : 'win';
          break;
        }
      }
      root.visible = true;
      root.position.set(x, y, z);
      root.scale.setScalar(high / 1.817);
      root.rotation.set(0, yaw, 0);
      hero.pose(motion, phase);
      if (kind !== 'title' || portrait) {
        shade.visible = true;
        shade.rotation.x = -Math.PI / 2 + (kind === 'podium' ? 0 : 0.219);
        shade.position.set(x, y + 0.025, z);
        shade.scale.set(high * 1.08, high * 0.84, 1);
      }
    }
    this.host.renderer.clearDepth();
    this.sandbar.paint(cam);
    this.host.paint(this.scene, cam);
  }
  dispose() {
    this.sandbar.dispose();
    this.floor.dispose();
    this.shadowMat.dispose();
    this.podiumGeo.dispose();
    this.medals.forEach((m) => m.dispose());
  }
}
