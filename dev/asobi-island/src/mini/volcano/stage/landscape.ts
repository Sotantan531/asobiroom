import * as T from 'three';
import {
  Batch,
  Skin,
  at,
  axisZ,
  brass,
  copper,
  gear,
  iron,
  pick,
  polar,
  slate,
  tau,
  v,
  medallion,
  type V,
} from './models';
import type { Stage } from '../../feature/stage/common';
import { noise, Horizon } from '../../feature/stage/weather';
import { cone } from '../../feature/stage/shore';
import { shards } from '../../feature/stage/lava';
import { banner, fire, solar, torch } from '../../feature/stage/sun';
import { pennants, sag } from '../../feature/stage/island';

export type Site =
  'kiln' | 'rim' | 'forge' | 'shrine' | 'shaft' | 'pier' | 'steam' | 'abyss' | 'vault' | 'steps';
const seeds: Record<Site, number> = {
  kiln: 901,
  rim: 907,
  forge: 309,
  shrine: 773,
  shaft: 432,
  pier: 418,
  steam: 974,
  abyss: 192,
  vault: 4128,
  steps: 430,
};

function liquid(clock: T.IUniform<number>, drop: boolean, lite: boolean) {
  const mat = new T.ShaderMaterial({
    uniforms: { t: clock },
    defines: { FALL: drop ? 1 : 0, LITE: lite ? 1 : 0 },
    side: T.DoubleSide,
    vertexShader: `
    uniform float t;
    varying vec3 p;
    varying vec2 tex;
    void main(){
      vec4 q=modelMatrix*vec4(position,1.);
      #if FALL==0
        q.y+=.072*sin(2.3*q.x+t*2.71)+.073*cos(q.z*2.24-t*2.34);
      #else
        q.z+=.05*cos(q.x*2.61+q.y+t*4.53)+1.63*exp(-uv.y*5.);
      #endif
      p=q.xyz;tex=uv;
      gl_Position=projectionMatrix*viewMatrix*q;
    }
   `,
    fragmentShader: `
    uniform float t;varying vec3 p;varying vec2 tex;
    ${noise}
    void main(){
      #if FALL==0
       vec2 uv=p.xz*vec2(.62,.95);
       float mask=octave(uv*.42+vec2(.07,-.12)*t);
       float cells=octave(uv*1.14+mask*1.75+vec2(.03,t*.18));
       float glint=1.-smoothstep(.008,.051,abs(cells-.566));
       float streak=1.-smoothstep(.007,.091,abs(mask+.23*cells-.62));
       float islands=1.-smoothstep(.34,.52,mask+.12*cells);
       float heat=mask*.43+cells*.26+.107+.36*streak+.27*glint;
       #if LITE==0
         heat+=.085*mist(uv*11.+cells);
       #endif
       vec3 warm=mix(vec3(.37,.013,.002),vec3(1.73,.121,.002),smoothstep(.28,.71,heat));
       warm=mix(warm,vec3(2.36,1.38,.029),smoothstep(.71,1.03,heat));
       vec3 col=mix(warm,vec3(.056,.018,.051)+.059*cells,islands);
      #else
       vec2 uv=p.xy*vec2(2.84,.17)+vec2(.21*sin(p.y+3.15*t),.86*t);
       float line=octave(uv);
       float rim=smoothstep(.21,.48,abs(tex.x-.5));
       float heat=.72*line+.77*pow(1.-tex.y,4.)+.26*mist(uv.x*4.+uv*2.7)-.18*rim;
       vec3 col=mix(vec3(.35,.014,.002),vec3(2.,.17,.003),smoothstep(.09,.49,heat));
       col=mix(col,vec3(2.,1.1,.09),smoothstep(.48,.81,heat));
      #endif
      col=mix(col,vec3(.86,.25,.15),smoothstep(18.,118.,length(cameraPosition-p)));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
   `,
  });
  const g = drop
    ? new T.PlaneGeometry(1, 1, 9, 16)
    : new T.PlaneGeometry(149, 164, lite ? 33 : 79, lite ? 38 : 71).rotateX(-Math.PI * 0.5);
  return new T.Mesh(g, mat);
}

function scaffold(b: Batch, x: number, z: number, top: number, size: number) {
  const p = (dx: number, dy: number, dz: number) => v(x + dx * size, top + dy * size, z + dz * size);
  for (const a of [-1, 1]) {
    for (const h of [-1, 1]) {
      b.beam(p(a * 1.55, -8, h), p(a, 0, h), 0.32 * size, 0.3 * size, 0xb8501c, Skin.Wood, 0.04);
      for (let i = 0; i < 3; i++) {
        b.box(
          p(a * (1 + 0.17 * i), -i * 2.24 - 0.9, h),
          0.43 * size,
          0.25 * size,
          0.44 * size,
          brass,
          Skin.Steel,
          0.021,
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      b.beam(
        p(1, -i * 2.34 - 2.5, a * 0.87),
        p(-1, -i * 2.34 - 0.21, a * 0.87),
        0.17 * size,
        0.18 * size,
        0x973c1a,
        Skin.Wood,
        0.033,
      );
      b.beam(
        p(-1, -i * 2.34 - 2.5, a * 1.13),
        p(1, -i * 2.34 - 0.21, a * 1.13),
        0.17 * size,
        0.18 * size,
        0xd37c33,
        Skin.Wood,
        0.033,
      );
    }
  }
  b.box(p(0, 0.13, 0), 3.13 * size, 0.42 * size, 2.97 * size, 0x93451a, Skin.Wood, 0.048);
  b.box(p(0, 0.38, 0), 3.03 * size, 0.13 * size, 2.9 * size, copper, Skin.Steel, 0.027);
  b.rod(p(-1, 0.44, 1.13), p(-1, 2.7, 1.13), 0.13 * size, iron, Skin.Steel);
  b.rod(p(1, 0.44, 1.13), p(1, 2.7, 1.13), 0.13 * size, iron, Skin.Steel);
  b.box(p(0, 2.52, 1.13), 2.88 * size, 0.31 * size, 0.43 * size, 0x853219, Skin.Wood, 0.06);
  medallion(b, p(0, 2.51, 1.385), 0.46 * size);
  return p;
}
function ruins(b: Batch, o: V, h: number) {
  const p = (x: number, y: number, z: number) => at(o, x, y + h, z);
  const deep = [0x7f4b38, 0xac7041, 0xa76a42, 0x875443];
  b.box(p(0, -4.1, -2), 9.92, 10.2, 3.19, pick(b, deep), Skin.Crags);
  for (let i = 0; i < 6; i++) {
    b.box(p(0, -i * 0.23 - 0.103, 1 + i * 0.47), 4.66, 0.25, 0.83, pick(b, deep), Skin.Stone, 0.04);
  }
  b.box(p(0, 1, 0.13), 3.74, 4.85, 0.39, 0x2b1c31, Skin.Crags);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      b.box(p(s * 2.53, i * 0.72 - 0.66, 0.51), 1.17, 0.698, 1.21, pick(b, deep), Skin.Stone, 0.093);
      b.box(p(s * 3.67, i * 0.72 - 0.69, -0.29), 1.02, 0.72, 1.81, pick(b, deep), Skin.Stone, 0.063);
    }
    banner(b, p(s * 3.72, 2.81, 0.72), 1.03, 2.41);
    b.box(p(s * 2.51, 3.88, 0.53), 1.48, 0.29, 1.49, brass, Skin.Steel, 0.031);
  }
  b.box(p(0, 4.31, 0), 9.36, 0.78, 3.02, pick(b, deep), Skin.Stone, 0.09);
  b.box(p(0, 4.82, 0), 10.22, 0.25, 3.28, brass, Skin.Steel, 0.08);
  b.box(p(0, 5.12, 0), 8.88, 0.41, 2.43, pick(b, deep), Skin.Stone, 0.072);
  solar(b, p(0, 4.18, 1.82), 1.54);
}

export class Landscape {
  readonly sky: Horizon;
  readonly floor;
  readonly clock = { value: 0 };
  readonly fires: V[] = [];
  readonly chimneys: V[] = [];
  readonly falls: V[] = [];
  readonly pinions: T.Mesh[] = [];
  readonly back = new T.Group();
  constructor(
    private stage: Stage,
    readonly site: Site,
    clearance = 0,
  ) {
    const b = new Batch(seeds[site]);
    const low = stage.ctx.quality === 0;
    stage.root.add(this.back);
    this.sky = new Horizon(stage, true);
    this.floor = liquid(this.clock, false, low);
    this.floor.position.y = -3.32;
    stage.root.add(this.floor);
    const h = site === 'shaft' ? 35 : site === 'abyss' ? 13 : 10;
    const wide = site === 'vault' || site === 'shrine';
    const industrial = site === 'kiln' || site === 'forge' || site === 'shaft' || site === 'steam';
    const n = low ? 38 : 58;
    if (site === 'steps') clearance = 4.28;
    for (let i = 0; i < n; i++) {
      const a = tau * (0.27 + b.random() * 0.46);
      const d = 19 + b.random() * 14;
      const p = polar(a, d, -7.4);
      const height = 5 + b.random() * h * (0.31 + 0.88 * Math.abs(Math.sin(a)));
      b.rock(p, 3.7 + 3.9 * b.random(), height, 4.23 + b.random() * 2.5, pick(b, slate), Skin.Crags, 7);
      if (i % 6 === 0) shards(b, at(p, 0, height * 0.96, 0), 0.91 + b.random() * 1.67);
    }
    for (let i = 0; i < 29; i++) {
      const side = i % 2 ? 1 : -1,
        z = -16 + 27 * b.random(),
        radius = 1.47 + b.random() * 2.26;
      const p = v(side * (11.36 + clearance + b.random() * 4.22), -5.1, z);
      const h = 0.94 + 2.58 * b.random() + (z < 0 ? 2.2 : 0);
      b.rock(p, radius, h, 1.7 + b.random() * 2.1, pick(b, slate), Skin.Crags, 6);
      if (i % 4 === 0) shards(b, at(p, 0, h * 0.92, 0), 1.01 + b.random());
    }
    if (site !== 'shaft') {
      const x = (site === 'rim' ? -4.5 : 9) * Math.sin(seeds[site]);
      const main = v(x, -4.16, -49);
      cone(b, main, 24.1, 15.1, 0x794750);
      this.chimneys.push(at(main, 0, 15.4, 0));
      for (const side of [-1, 1]) cone(b, v(34 * side, -5, -54), 22, 13, 0x5a435e);
    }
    const flow = liquid(this.clock, true, low);
    for (const side of [-1, 1]) {
      const x = side * (wide ? 11.4 : 9.6) + b.random() * 1.4,
        z = -15 - b.random() * 3.5;
      const height = (site === 'shaft' ? 18 : 2.18) + b.random() * 4.7,
        w = 2.12 + b.random() * 1.54;
      b.rock(v(x, -7, z - 2.22), w * 1.24, height + 7, 2.8, pick(b, slate), Skin.Crags, 8);
      const river = flow.clone();
      river.scale.set(w, height + 5.22, 1);
      river.position.set(x, (height - 5.22) * 0.5, z + 1.45);
      this.back.add(river);
      this.falls.push(v(x, -2.68, z + 2.66));
    }
    if (wide) ruins(b, v(0, -2.8, -11.11), 4.3);
    if (site === 'steam') {
      for (let j = -8; j <= 8; j++) {
        const z = -7.6 - Math.cos(j * 0.19) * 1.2;
        b.box(v(j * 0.96, 0.24, z), 0.935, 0.28, 3.75, j % 2 ? 0x8b3920 : 0xa85827, Skin.Wood, 0.048);
        if (j % 4 === 0) {
          b.rod(v(j * 0.96, -4, z + 1.18), v(j * 0.96, 4.82, z + 1.18), 0.19, iron, Skin.Steel, 10);
          for (const y of [0.31, 2.25, 3.99])
            b.rod(v(j * 0.96, y, z + 1.18), v(j * 0.96, y + 0.16, z + 1.18), 0.23, brass, Skin.Steel);
          banner(b, v(j * 0.96, 4.07, z + 1.47), 1.09, 1.82);
        }
      }
      b.box(v(0, 4.44, -6.52), 16.5, 0.48, 0.88, 0x8c4123, Skin.Wood, 0.043);
      for (const x of [-6.1, -2.31, 2.33, 6.29]) {
        const z = -8.38;
        b.rod(v(x, 0.31, z), v(x, 2.11, z), 0.97, copper, Skin.Steel, 16, 1.13);
        b.ring(v(x, 2.15, z), 1.08, 0.107, brass, Skin.Steel, 18);
        b.rod(v(x, 1.82, z), v(x, 2.16, z), 1.09, 0xff5307, Skin.Melt, 18);
        medallion(b, v(x, 1.43, z + 1.03), 0.48);
        this.chimneys.push(v(x, 2.13, z));
      }
    }
    if ((industrial && site !== 'steam') || site === 'pier') {
      const p = scaffold(b, -8, -7.8, 1.68 + b.random() * 2, 1.21);
      const q = scaffold(b, 8.42, -8.7, 1.5 + b.random() * 2, 1.19);
      const line = p(1, 2.49, 0.97),
        end = q(-1, 2.5, 0.98);
      if (site !== 'shaft') {
        pennants(b, line, end, 1.53, 19, [0xf52a12, 0xfff7cc], 0.62);
        sag(b, at(line, 0, 0.21, -0.2), at(end, 0, 0.38, -0.1), 1.12, 0.037);
      }
      for (const pos of [p(-0.9, 0.59, -0.64), q(0.92, 0.6, -0.69)]) {
        b.rod(pos, at(pos, 0, 3.72, 0), 0.55, iron, Skin.Steel, 10, 0.37);
        for (const u of [0.19, 1.36, 2.22, 3.68])
          b.rod(at(pos, 0, u, 0), at(pos, 0, u + 0.14, 0), 0.61 - 0.034 * u, brass, Skin.Steel, 12);
        this.chimneys.push(at(pos, 0, 3.9, 0));
        const gearBatch = new Batch();
        gear(gearBatch, v(), 1.04, 0.26, 14, axisZ);
        const pinion = gearBatch.mesh(this.back, stage.material, false);
        pinion.position.copy(at(pos, 0, -0.15, 2.51));
        this.pinions.push(pinion);
      }
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const p = v(side * (7.67 + clearance + 0.54 * b.random() + 0.42 * i), -5, -5.38 + 3 * i);
        const h = 4.82 + b.random() * 0.94;
        b.rock(p, 1.38, h, 1.64, pick(b, slate), Skin.Crags, 6);
        if (i % 2 === 0) {
          const o = at(p, 0, h + 0.21, 0);
          b.rod(at(o, 0, -0.78, 0), o, 0.52, copper, Skin.Steel, 9, 0.41);
          torch(b, o, 0.98);
          this.fires.push(o);
        } else shards(b, at(p, 0, h - 0.3, 0), 0.87);
      }
    }
    b.mesh(this.back, stage.material, false, false);
  }
  update(t: number) {
    this.sky.update(t);
    this.clock.value = t;
    const { spray } = this.stage,
      h = this.back.position.y;
    for (const pin of this.pinions) pin.rotation.z = t * 0.65 * Math.sign(pin.position.x);
    for (const p of this.fires) fire(spray, p.x, p.y + h, p.z, 0.94, t);
    for (const p of this.chimneys) {
      for (let i = 0; i < 12; i++) {
        const u = (t * 0.238 + 0.618 * i) % 1,
          r = 0.69 + u * 2.12;
        spray.add(
          p.x + u * (0.6 + Math.sin(i * 2.74)),
          p.y + h + u * 4.83,
          p.z,
          r,
          r * 1.16,
          0xffcaae,
          (1 - u) * 0.43,
        );
      }
    }
    for (const p of this.falls) {
      spray.add(p.x, p.y + h, p.z, 6, 3.1, 0xff8509, 0.58);
      for (let i = 0; i < 19; i++) {
        const u = (t * 1.17 + 0.618 * i) % 1;
        spray.add(
          p.x + 1.5 * Math.sin(i * 7.12),
          p.y + h + u * (1 - u) * 5.14,
          p.z + u,
          0.12,
          0.24,
          0xffdb40,
          1 - u,
          4,
          0.47 * Math.cos(i),
        );
      }
    }
    const n = this.stage.ctx.quality ? 146 : 77;
    for (let i = 0; i < n; i++) {
      const k = (t * (0.12 + 0.033 * (i % 5)) + i * 0.618) % 1;
      const x = Math.sin(2.54 * i) * 10.48 + 0.96 * Math.sin(k * 7 + i);
      const z = Math.cos(4.833 * i) * 8.7 - 0.68;
      const y = this.floor.position.y - 0.25 + k * 8.26;
      const c = i % 3 === 0 ? 0xff5203 : 0xffc20b,
        r = 0.044 + 0.027 * (i % 4);
      spray.add(x, y, z, r, r * 2.18, c, 0.87 * (1 - k), 4, Math.sin(8 * k + i) * 0.78);
    }
  }
}
