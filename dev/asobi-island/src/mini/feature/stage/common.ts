import * as T from 'three';
import { v, stageMaterial, type V } from './mesh';
import { Overlay } from './overlay';
import { seats, clamp, type EffectName, type Contest } from '../sim/base';
import type { MiniContext, Motion, Hero } from '../../../contracts';

export const paint = [0xf52c2a, 0x0091fb, 0x00c464, 0xffac06];
export const dark = [0x8b1519, 0x00428a, 0x0b6738, 0xb05b0c];
const sounds: Record<EffectName, string> = {
  splash: 'splash',
  charge: 'boost',
  block: 'thud',
  push: 'hit',
  guard: 'click',
  jump: 'jump',
  land: 'step',
  slide: 'slide',
  caught: 'crash',
  trip: 'hit',
  coin: 'coin',
  boost: 'boost',
  derail: 'crash',
  recover: 'pop',
  finish: 'cheer',
  warn: 'warn',
  brake: 'slide',
};
export const cssColors = ['#f52c2a', '#0091fb', '#00c464', '#ffac06'];

function spriteMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const radial = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, '#fff');
  radial.addColorStop(0.25, '#ffffffe4');
  radial.addColorStop(0.6, '#ffffff7d');
  radial.addColorStop(1, '#ffffff00');
  g.fillStyle = radial;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

// All splashes, dust, cinders, impact rings and speed sparks fit into a
// single instanced batch with per-sprite shape and a small fixed memory budget.
export class Spray {
  readonly mesh: T.Mesh;
  private readonly geom = new T.InstancedBufferGeometry();
  private readonly centers: T.InstancedBufferAttribute;
  private readonly looks: T.InstancedBufferAttribute;
  private readonly colors: T.InstancedBufferAttribute;
  private count = 0;
  private color = new T.Color();
  constructor(
    parent: T.Object3D,
    readonly capacity = 1300,
  ) {
    const plane = new T.PlaneGeometry(1, 1);
    this.geom.index = plane.index;
    this.geom.setAttribute('position', plane.attributes.position);
    this.geom.setAttribute('uv', plane.attributes.uv);
    const buffer = (name: string, n: number) => {
      const buf = new T.InstancedBufferAttribute(new Float32Array(n * capacity), n);
      buf.setUsage(T.DynamicDrawUsage);
      this.geom.setAttribute(name, buf);
      return buf;
    };
    this.centers = buffer('anchor', 3);
    this.looks = buffer('look', 4);
    this.colors = buffer('tone', 4);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      vertexShader: `
        attribute vec3 anchor; attribute vec4 look; attribute vec4 tone;
        varying vec2 tex;varying vec4 tint;varying float shape;
        void main(){
          float c=cos(look.z),s=sin(look.z);
          vec4 p=modelViewMatrix*vec4(anchor,1.);
          vec2 q=position.xy*look.xy;
          p.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
          tex=uv*2.-1.;tint=tone;shape=look.w;gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec4 tint; varying float shape; varying vec2 tex;
        void main(){
          vec2 t=abs(tex);float r=length(t);float a;
          if(shape<.5)a=(1.-smoothstep(.0,1.,r))*(1.-r*.32);
          else if(shape<1.5)a=1.-smoothstep(.65,1.,r);
          else if(shape<2.5)a=(1.-smoothstep(.0,.12,abs(r-.76)));
          else if(shape<3.5)a=1.-smoothstep(.79,.95,sqrt(t.x)+sqrt(t.y));
          else a=1.-smoothstep(.57,.98,t.x+t.y);
          gl_FragColor=vec4(tint.rgb,tint.a*a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new T.Mesh(this.geom, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    parent.add(this.mesh);
  }
  add(x: number, y: number, z: number, w: number, h: number, tint: number, a = 1, shape = 0, angle = 0) {
    if (this.count >= this.capacity || a <= 0.001) return;
    const i = this.count++;
    this.color.setHex(tint);
    this.centers.setXYZ(i, x, y, z);
    this.looks.setXYZW(i, w, h, angle, shape);
    this.colors.setXYZW(i, this.color.r, this.color.g, this.color.b, clamp(a));
  }
  flush() {
    this.geom.instanceCount = this.count;
    for (const b of [this.centers, this.looks, this.colors]) {
      b.clearUpdateRanges();
      if (this.count) {
        b.addUpdateRange(0, this.count * b.itemSize);
        b.needsUpdate = true;
      }
    }
    this.count = 0;
  }
  burst(center: V, t: number, radius: number, water = false) {
    if (t < 0 || t >= 0.7) return;
    const alpha = 1 - t / 0.7;
    const { x, y, z } = center;
    if (!water) {
      this.add(x, y, z, radius * 2, radius * 2, 0xffb410, alpha * 0.67);
      this.add(x, y, z, radius * 1.2, radius * 1.2, 0xfff2a2, alpha, 3, t * 2);
      this.add(x, y, z, radius * (0.54 + t * 3.8), radius * (0.54 + t * 3.8), 0xffdf74, alpha * 0.69, 2);
    }
    for (let i = 0; i < (water ? 36 : 18); i++) {
      const angle = i * 2.399,
        rad = radius * (0.09 + t * (0.84 + (i % 5) * 0.47));
      const h = water ? 0.22 + t * (1.6 + (i % 6) * 0.91) - 6.6 * t * t : Math.sin(angle) * rad;
      const size = (0.095 + 0.052 * (i % 4)) * radius;
      this.add(
        x + Math.cos(angle) * rad,
        y + h,
        z + (water ? Math.sin(angle) : Math.sin(i)) * rad * 0.77,
        size * 0.64,
        size * (water ? 1.7 : 2.7),
        water ? 0xddfaff : i % 2 ? 0xffac0f : 0xfffbd7,
        alpha,
        water ? 1 : 4,
        water ? -0.64 * Math.cos(angle) : angle + Math.PI * 0.5,
      );
    }
  }
}

export class Performer {
  readonly model = new T.Group();
  readonly shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly clip = new T.Vector3();
  private action: Motion = 'idle';
  private since = 0;
  constructor(
    readonly hero: Hero,
    root: T.Group,
    map: T.CanvasTexture,
    readonly i: number,
  ) {
    const actor = hero.root;
    actor.position.set(0, 0, 0);
    actor.rotation.set(0, 0, 0);
    actor.scale.setScalar(1);
    actor.visible = true;
    this.model.add(actor);
    root.add(this.model);
    const m = new T.MeshBasicMaterial({
      color: 0x1c0c14,
      map,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
      toneMapped: false,
    });
    this.shadow = new T.Mesh(new T.PlaneGeometry(1.57, 1.04).rotateX(-Math.PI * 0.5), m);
    this.shadow.renderOrder = 2;
    root.add(this.shadow);
  }
  setAction(motion: Motion, t: number, speed = 1, local?: number) {
    if (motion !== this.action || this.since > t) {
      this.since = t;
      this.action = motion;
    }
    this.hero.pose(motion, local ?? (t - this.since) * speed);
  }
  label(ui: Overlay, dy = 1.91, text = '') {
    this.clip.copy(this.model.position);
    this.clip.y += dy * this.model.scale.y;
    ui.tag(this.i, this.clip, text);
  }
  position(x: number, y: number, z: number, yaw: number, scale: number, shadeY = y) {
    this.model.visible = this.shadow.visible = true;
    this.model.position.set(x, y, z);
    this.model.rotation.set(0, yaw, 0, 'YXZ');
    this.model.scale.setScalar(scale);
    this.shadow.position.set(x, shadeY + 0.018, z);
    this.shadow.scale.setScalar(scale * (1 + Math.max(0, y - shadeY) * 0.18));
    this.shadow.material.opacity = 0.71 / (1 + Math.max(0, y - shadeY) * 1.5);
    this.shadow.rotation.set(0, yaw, 0, 'YXZ');
  }
  hide() {
    this.model.visible = this.shadow.visible = false;
  }
}

export class Stage {
  readonly root = new T.Group();
  readonly material: T.MeshStandardMaterial;
  readonly labels: Overlay;
  readonly spray: Spray;
  readonly actors: Performer[];
  readonly sun = new T.DirectionalLight(0xfff1d5, 2.35);
  readonly hemi = new T.HemisphereLight(0xe5faff, 0xffdbab, 1.65);
  readonly shadow = spriteMap();
  readonly sunDirection = v(-7, 12, 5);
  readonly focus: number;
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly camera: T.PerspectiveCamera;
  private recent = new Map<string, number>();
  private lastEffect = -1;
  private previous: number = -1;
  private readonly startCamera;
  private readonly beforeFog;
  private readonly beforeBG;
  private readonly original;
  constructor(
    readonly ctx: MiniContext,
    shadowRadius = 9,
  ) {
    const { scene, camera, quality } = ctx;
    this.focus = ctx.focus;
    this.camera = camera;
    this.startCamera = {
      near: camera.near,
      far: camera.far,
      fov: camera.fov,
      position: camera.position.clone(),
      quaternion: camera.quaternion.clone(),
      up: camera.up.clone(),
    };
    this.beforeFog = scene.fog;
    this.beforeBG = scene.background;
    this.material = stageMaterial(quality);
    scene.add(this.root);
    this.labels = new Overlay(ctx);
    this.spray = new Spray(this.root, quality >= 2 ? 1500 : 940);
    this.original = ctx.heroes.map(({ root }) => ({
      parent: root.parent,
      pos: root.position.clone(),
      rot: root.rotation.clone(),
      scale: root.scale.clone(),
      visible: root.visible,
    }));
    this.actors = seats.map((i) => new Performer(ctx.heroes[i], this.root, this.shadow, i));
    this.root.add(this.sun, this.sun.target, this.hemi);
    const size = quality >= 3 ? 2048 : 1024;
    this.sun.castShadow = quality >= 1;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -shadowRadius;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = shadowRadius;
    this.sun.shadow.camera.near = 0.35;
    this.sun.shadow.camera.far = 48;
    this.sun.shadow.normalBias = 0.024;
    this.sun.shadow.bias = -0.00026;
    this.sun.shadow.radius = 2;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.camera.near = 0.13;
    this.camera.far = 260;
    this.camera.up.copy(T.Object3D.DEFAULT_UP);
    this.camera.updateProjectionMatrix();
  }
  light(x: number, y: number, z: number) {
    this.sun.target.position.set(x, y, z);
    this.sun.position.copy(this.sun.target.position).add(this.sunDirection);
  }
  see(eye: V, target: V, fov: number, roll = 0) {
    const cam = this.camera;
    cam.position.copy(eye);
    cam.lookAt(target);
    if (roll && !this.reduced) cam.rotateZ(roll);
    if (fov !== cam.fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }
  sound(name: string, t: number, volume: number, spacing = 0.11) {
    if (t - (this.recent.get(name) ?? -5) > spacing) {
      this.ctx.sound(name, volume);
      this.recent.set(name, t);
    }
  }
  finish(sim: Contest) {
    if (sim.time < this.previous) {
      this.lastEffect = -1;
      this.recent.clear();
    }
    for (const fx of sim.effects) {
      if (fx.index <= this.lastEffect) continue;
      this.lastEffect = fx.index;
      if (sim.time - fx.time < 0.35)
        this.sound(sounds[fx.kind], sim.time, fx.player === this.focus ? 0.87 : 0.39);
    }
    this.previous = sim.time;
    this.spray.flush();
    this.labels.render();
  }
  dispose() {
    this.actors.forEach((a, i) => {
      const { root } = a.hero,
        from = this.original[i];
      root.removeFromParent();
      if (from.parent) from.parent.add(root);
      root.position.copy(from.pos);
      root.rotation.copy(from.rot);
      root.scale.copy(from.scale);
      root.visible = from.visible;
    });
    this.labels.dispose();
    this.ctx.scene.fog = this.beforeFog;
    this.ctx.scene.background = this.beforeBG;
    const saved = this.startCamera,
      cam = this.camera;
    cam.near = saved.near;
    cam.far = saved.far;
    cam.fov = saved.fov;
    cam.position.copy(saved.position);
    cam.quaternion.copy(saved.quaternion);
    cam.up.copy(saved.up);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    disposeTree(this.root);
    this.sun.shadow.dispose();
  }
}

export function disposeTree(root: T.Object3D, keep?: T.Material) {
  root.removeFromParent();
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>(),
    maps = new Set<T.Texture>();
  root.traverse((obj) => {
    const mesh = obj as T.Mesh;
    if (obj instanceof T.InstancedMesh) obj.dispose();
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
        if (m !== keep) materials.add(m);
      });
    }
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    const texture = (m as T.MeshBasicMaterial).map;
    if (texture) maps.add(texture);
    m.dispose();
  }
  for (const map of maps) map.dispose();
}
