import * as T from 'three';
import type { MiniContext, MiniSim, MiniView } from '../../../contracts';
import { Stage, paint, dark } from '../../feature/stage/common';
import { DT, clamp, seats, type Volcano, type Body } from '../sim/base';
import { panels, type Panel } from './panel';
import { Landscape, type Site } from './landscape';
import { ArenaMarkers } from './markers';
import { v, tau, type V } from './models';

export { paint, dark, DT, clamp, seats };
export type { MiniContext };

export abstract class Volcanic<TSim extends Volcano> extends Stage implements MiniView {
  readonly landscape: Landscape;
  readonly panels: Panel[];
  readonly slots = new Map<number, Panel>();
  private last = -1;
  private readonly markers?: ArenaMarkers;
  protected shake = 0;
  protected readonly shifts = seats.map(() => v());
  constructor(ctx: MiniContext, site: Site, radius = 9, arena = false, clearance = 0) {
    super(ctx, radius);
    const { scene } = ctx;
    scene.background = new T.Color(0xff9f74);
    scene.fog = new T.Fog(0xf3887c, 12.5, site === 'shaft' ? 124 : 128);
    this.hemi.color.setHex(0xc8d7ff);
    this.hemi.groundColor.setHex(0xff7928);
    this.hemi.intensity = 1.74;
    this.sunDirection.set(-5.91, 10.24, 6.18);
    this.sun.color.setHex(0xffefcf);
    this.sun.intensity = 2.55;
    this.light(0, 0, 0);
    const rim = new T.DirectionalLight(0xff9845, 2.13);
    rim.position.set(6.6, 3.22, -6.24);
    this.root.add(rim);
    this.landscape = new Landscape(this, site, clearance);
    this.panels = panels(this.labels);
    if (arena) this.markers = new ArenaMarkers(this);
    for (const p of this.panels) this.slots.set(p.seat, p);
  }
  protected abstract present(s: TSim, dt: number, reset: boolean): void;
  update(raw: MiniSim, dt: number) {
    const s = raw as TSim,
      t = s.time;
    const reset = this.last < 0 || t < this.last || dt > 0.22;
    if (reset) this.shake = 0;
    this.shake = Math.max(0, this.shake - dt * 4.72);
    for (const i of seats) {
      if (!s.enabled[i]) this.actors[i].hide();
      this.labels.rank(i, s.order.indexOf(i) + 1 + '位');
    }
    this.present(s, dt, reset);
    this.landscape.update(t);
    this.finish(s);
    this.markers?.draw();
    this.last = t;
  }
  cameraTo(eye: V, target: V, width: number, height: number, t = 0, roll = 0) {
    const distance = eye.distanceTo(target);
    const h = Math.max(height, width / this.camera.aspect);
    const k = this.reduced ? 0 : this.shake;
    eye.y += 0.064 * k * Math.sin(t * 58);
    eye.x += 0.054 * k * Math.cos(t * 49);
    this.see(
      eye,
      target,
      (Math.atan((0.5 * h) / distance) * 360) / Math.PI,
      roll + k * 0.006 * Math.sin(t * 66),
    );
  }
  // Keep independent workstations large enough to read on a portrait phone.
  // Only the view moves. Collision coordinates and replayed commands stay in
  // each lane's original space, including while the device rotates.
  protected splitRows(s: TSim, spacing: number, rise: number, depth = 0, front = 0) {
    const n = s.active.length;
    const stacked = n > 2 && this.camera.aspect < (n === 3 ? 0.68 : 0.86);
    let lane = 0;
    for (const i of seats) {
      const shift = this.shifts[i].set(0, 0, 0);
      if (!stacked || !s.enabled[i]) continue;
      const top = lane < 2;
      const index = top ? lane - 0.5 : lane - 2 - (n - 3) * 0.5;
      shift.set((index - lane + (n - 1) * 0.5) * spacing, top ? rise : 0, front - (top ? depth : 0));
      lane++;
    }
    this.light(0, stacked ? rise * 0.5 : 0, stacked ? front - depth * 0.5 : 0);
    return stacked;
  }
  burst(s: TSim) {
    for (const e of s.effects) {
      const age = s.time - e.time;
      if (age > 0.7) continue;
      const move = this.shifts[e.player];
      const x = e.x + (move?.x ?? 0),
        y = e.y + (move?.y ?? 0),
        z = e.z + (move?.z ?? 0);
      const hard = e.kind === 'caught' || e.kind === 'push' || e.kind === 'trip' || e.kind === 'derail';
      if (hard && age < 0.08 && e.player === this.focus) this.shake = 0.85;
      if (hard || e.kind === 'finish' || e.kind === 'block') {
        this.spray.burst(v(x, y, z), age, e.kind === 'finish' ? 1.72 : 1);
      } else if (e.kind === 'coin' || e.kind === 'boost' || e.kind === 'land') {
        for (let i = 0; i < 10; i++) {
          const a = i * 2.399,
            d = 0.21 + age * (0.66 + (i % 3) * 0.38),
            r = 0.13 + 0.084 * (i % 4);
          this.spray.add(
            x + Math.sin(a) * d,
            y + age * (0.77 + (i % 4) * 0.42),
            z + Math.cos(a) * d,
            r,
            r * 1.23,
            e.kind === 'land' ? 0xffc187 : i % 2 ? 0xffffd2 : 0xffc319,
            1 - age / 0.7,
            e.kind === 'land' ? 0 : 3,
          );
        }
      }
    }
  }
  sprint(p: Body, y: number, t: number, seat: number) {
    if (!p.dash && p.speed < 2) return;
    const n = p.dash ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const u = (t * 2.54 + i * 0.618) % 1;
      const x = p.x - p.vx * u * 0.17,
        z = p.z - p.vz * u * 0.17;
      const size = 0.12 + 0.27 * u;
      this.spray.add(
        x + 0.16 * Math.sin(i),
        y + 0.14 + u * 0.38,
        z + 0.16 * Math.cos(i),
        size,
        size,
        p.dash ? paint[seat] : 0xffcba0,
        0.68 * (1 - u),
      );
    }
  }
}

// Impact warnings are oriented in the plane of play and share one draw call.
// Each ring empties in proportion to the remaining time before contact.
export class Rings {
  private mesh: T.InstancedMesh;
  private pivot = new T.Object3D();
  private ticks: T.InstancedBufferAttribute;
  private tone = new T.Color();
  constructor(stage: Stage, capacity = 24) {
    const g = new T.PlaneGeometry(2.16, 2.16).rotateX(-Math.PI * 0.5);
    this.ticks = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('timer', this.ticks);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `attribute vec2 timer;
       varying vec2 p; varying vec2 clock; varying vec3 tint;
       void main(){
         p=position.xz;
         tint=instanceColor;clock=timer;
         gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
       }`,
      fragmentShader: `
       varying vec2 p; varying vec2 clock; varying vec3 tint;
       void main(){
         float d=length(p); if(d>1.045)discard;
         float angle=(atan(p.x,-p.y)+3.141593)/6.283186;
         float lip=1.-smoothstep(.023,.043,abs(d-.99));
         float ticks=smoothstep(.76,.92,cos(150.796*angle));
         float zone=1.-smoothstep(.024,.045,abs(d-.89));
         float timer=zone*step(angle,clock.x);
         float guide=smoothstep(.67,.72,d)*(1.-smoothstep(.78,.84,d))*ticks;
         float core=1.-smoothstep(.05,.44,d);
         float shadow=1.-smoothstep(.19,.33,d);
         vec3 c=tint*(1.-shadow*.49);
         c=mix(c,vec3(1.,.75,.14),timer);
         c+=vec3(.68,.28,.15)*(lip+guide);
         float alpha=.26+core*.48+(lip+zone*.91+guide)*.78;
         gl_FragColor=vec4(c,min(1.,alpha)*clock.y);
         #include <colorspace_fragment>
       }`,
    });
    this.mesh = new T.InstancedMesh(g, mat, capacity);
    this.mesh.setColorAt(0, this.tone);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    stage.root.add(this.mesh);
  }
  clear() {
    this.mesh.count = 0;
  }
  add(x: number, y: number, z: number, r: number, left: number, tint = 0xee1007, opacity = 1, normal?: V) {
    const m = this.mesh;
    if (m.count >= this.ticks.count) return;
    const j = m.count++;
    this.pivot.position.set(x, y, z);
    this.pivot.scale.setScalar(r);
    if (normal) this.pivot.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, normal);
    else this.pivot.quaternion.identity();
    this.pivot.updateMatrix();
    m.setMatrixAt(j, this.pivot.matrix);
    m.instanceMatrix.needsUpdate = true;
    m.setColorAt(j, this.tone.setHex(tint));
    m.instanceColor!.needsUpdate = true;
    this.ticks.setXY(j, clamp(left), clamp(opacity));
    this.ticks.needsUpdate = true;
  }
}
export function orbit(t: number, j: number, count: number) {
  return tau * (j / count + t);
}
