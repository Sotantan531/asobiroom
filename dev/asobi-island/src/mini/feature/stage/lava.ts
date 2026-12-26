import * as T from 'three';
import { Batch, Skin, v, type V, tau } from './mesh';
import { at, pick } from './island';
import { cone } from './shore';
import { noise } from './weather';
import type { Stage } from './common';

const cliff = [0x4b3642, 0x583344, 0x422e3b, 0x683c38, 0x4b323d, 0x5d4249];
const hot = [0xff3e06, 0xff7704, 0xffb305];

export function shards(b: Batch, o: V, r: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const angle = (tau * i) / n;
    const len = r * (0.51 + b.random() * 0.86);
    const size = r * (0.12 + b.random() * 0.15);
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r;
    const ring = (j: number, w: number, d: number) => {
      const a = (j * tau) / 5;
      return at(
        o,
        x * (0.264 + w * 0.37) + Math.sin(a) * size * d,
        len * w,
        z * (0.297 + w * 0.34) + Math.cos(a) * size * d,
      );
    };
    for (let k = 0; k < 5; k++) {
      const tint = hot[(k + i) % 3];
      b.quad(
        ring(k, 0, 1),
        ring(k + 1, 0, 1),
        ring(k + 1, 0.69, 0.84),
        ring(k, 0.69, 0.84),
        tint,
        Skin.Melt,
        0.54,
        1.13,
      );
      b.tri(ring(k, 0.69, 0.84), ring(k + 1, 0.69, 0.84), ring(k, 1, 0), tint, Skin.Melt, 1.04, 2.93);
    }
  }
}

function wall(b: Batch, quality: number) {
  const n = quality > 0 ? 47 : 31;
  for (let j = 0; j < n; j++) {
    const side = j % 2 === 0 ? -1 : 1;
    const z = (b.random() - 0.5) * 45;
    const x = side * (24.9 + b.random() * 14.05);
    const h = side < 0 ? 5.11 + b.random() * 4.94 : 8.24 + b.random() * 12.4;
    const p = v(x, -6.4, z);
    b.rock(p, 4.3 + b.random() * 3.5, h, 5.1, pick(b, cliff), Skin.Crags, 8);
    if (j % 5 === 2) shards(b, at(p, 0, h * 0.86, 0), 2.62);
  }
  // Sintered shelves project over the glowing pools.
  for (let i = 0; i < 28; i++) {
    const p = v((i % 2 ? -1 : 1) * (13.84 + b.random() * 8), -7.7, (b.random() - 0.5) * 47.8);
    b.rock(p, 3.4, 2.7 + b.random() * 3.7, 3.24, pick(b, cliff), Skin.Crags, 6);
    if (i % 4 === 0) shards(b, at(p, 0, 3.43, 0), 1.53);
  }
  return b;
}

const magma = `
  vec3 melt(float f){
    vec3 red=vec3(.161,.003,.007),amber=vec3(1.57,.064,.001),bright=vec3(2.30,1.42,.035);
    vec3 base=mix(red,amber,smoothstep(.19,.59,f));
    return mix(base,bright,smoothstep(.66,.90,f));
  }
`;

function magmaPlane(clock: T.IUniform<number>, lite: boolean) {
  const mat = new T.ShaderMaterial({
    uniforms: { t: clock },
    vertexShader: `
    varying vec3 q;
    uniform float t;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      p.y+=.114*sin(p.x*2.8+t*3.14)+.18*sin(p.z*1.35-t*1.52);
      q=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: `
     varying vec3 q;
     uniform float t;
     ${noise}
     ${magma}
     void main(){
       vec2 p=q.xz*vec2(.31,.66)+vec2(t*.14,-t*.19);
       float n=octave(p);
       float w=octave(p*2.56+n+vec2(.01*t,.018*t));
       float cracks=1.-smoothstep(.010,.079,abs(w+n*.25-.575));
       float holes=smoothstep(.25,.43,n);
       vec3 col=melt(.617*n+.221*w+.54*cracks);
       col=mix(vec3(.085,.012,.023),col,holes);
       col=mix(col,vec3(.91,.24,.13),smoothstep(24.,111.,length(cameraPosition-q)));
       gl_FragColor=vec4(col,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  });
  const geometry = new T.PlaneGeometry(117, 178, lite ? 49 : 80, lite ? 66 : 129).rotateX(-Math.PI * 0.5);
  return new T.Mesh(geometry, mat);
}
function flow(clock: T.IUniform<number>) {
  const g = new T.PlaneGeometry(4.7, 17.34, 14, 27);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      h = y / 17.34 + 0.5;
    p.setXYZ(
      i,
      x * (1.27 - 0.46 * h) + Math.sin(h * 6.2) * 1.27,
      y,
      3.76 * Math.sqrt(Math.max(0, 1 - h)) + 0.42 * Math.sin(x * 4.2),
    );
  }
  return new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { t: clock },
      vertexShader: `
    varying vec2 p; varying vec3 q;
    void main(){
      p=uv;
      vec4 w=modelMatrix*vec4(position,1.);
      q=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
      fragmentShader: `
    varying vec2 p; varying vec3 q; uniform float t;
    ${noise}
    ${magma}
    void main(){
      vec2 v=vec2(p.x*9.+sin(p.y*4.),sqrt(max(.0,1.-p.y))*3.53-t*.93);
      float body=octave(v);
      float glint=mist(v*vec2(9.47,1.39));
      float stripe=1.-smoothstep(.15,.47,abs(p.x-.5));
      float edge=smoothstep(.38,.77,body)+stripe*.26;
      vec3 col=melt((body*.83+glint*.31+edge*.13)*(.48+.69*stripe)+.31*pow(1.-p.y,3.));
      col=mix(col,vec3(.67,.23,.22),smoothstep(33.,115.,length(cameraPosition-q)));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
}

export class Caldera {
  private readonly clock = { value: 0 };
  private readonly floor: T.Mesh;
  private readonly rocks: T.Group[] = [];
  private readonly cones: T.Mesh;
  constructor(private stage: Stage) {
    const quality = stage.ctx.quality;
    this.floor = magmaPlane(this.clock, quality === 0);
    stage.root.add(this.floor);
    const block = new T.Group();
    const wallMesh = wall(new Batch(342), quality);
    const river = flow(this.clock);
    for (let i = 0; i < 3; i++) {
      const waterfall = river.clone(),
        side = i === 2 ? -1 : 1;
      const h = i === 2 ? 7.46 : i === 1 ? 15.58 : 11.71;
      const ox = side * (21.32 + i * 1.12),
        z = [-16, 8.46, -1.7][i];
      waterfall.position.set(ox, h * 0.5 - 6.13, z);
      waterfall.rotation.y = -side * 1.27;
      waterfall.scale.set(i === 2 ? 0.68 : 0.96, h / 17.34, 1);
      block.add(waterfall);
      // A hot fissure at a stone lip, with the face of the fall bowing
      // forward away from the cliff as the molten rock descends.
      const lip = v(ox + side * 2, -6.77, z);
      wallMesh.rock(lip, 3.01, h + 0.85, 4.18, 0x633c38, Skin.Crags, 9);
      wallMesh.rock(at(lip, -side * 2.1, h + 0.29, 0), 1.15, 0.62, 2.32, 0xff5e0a, Skin.Melt, 10);
      for (const direction of [-1, 1]) {
        wallMesh.rock(
          at(lip, -side * 1.1, 0, direction * 2.57),
          1.98,
          h + 1.41,
          1.78,
          pick(wallMesh, cliff),
          Skin.Crags,
        );
      }
    }
    wallMesh.mesh(block, stage.material, false, false);
    const b = new Batch(33);
    for (const dir of [-1, 1]) {
      cone(b, v(dir * 32, -3.1, -83), 25, 23 - dir * 2, dir < 0 ? 0x553546 : 0x563444);
      for (let i = 0; i < 17; i++) {
        const h = 8 + b.random() * 7.6;
        b.rock(v((b.random() - 0.5) * 156, -4.7, -106 - b.random() * 13), 16, h, 12, 0x603649, Skin.Crags);
      }
    }
    this.cones = b.mesh(stage.root, stage.material, false, false);
    const number = quality === 0 ? 2 : 3;
    for (let i = 0; i < number; i++) {
      const terrain = i ? block.clone() : block;
      this.rocks.push(terrain);
      stage.root.add(terrain);
    }
  }
  update(d: number, t: number) {
    this.clock.value = t;
    this.floor.position.set(0, -5.81, -d - 32);
    this.cones.position.z = -d * 0.98;
    this.cones.position.x = 6.7 * Math.sin(d * 0.024);
    const first = Math.floor((d + 15) / 48);
    for (let k = 0; k < this.rocks.length; k++) {
      const group = this.rocks[k];
      const index = first + k;
      group.position.z = -index * 48;
      group.rotation.y = index % 2 === 0 ? 0 : Math.PI;
    }
    const spray = this.stage.spray;
    for (let i = 0; i < 119; i++) {
      const age = (t * 0.34 + i * 0.618034) % 1;
      const x = 15.76 * Math.sin(i * 5.728) + 0.55 * Math.cos(age * 8.7 + i);
      const y = -4.21 + age * 12.34;
      const z = -d - ((((i * 12.62 - d) % 47) + 47) % 47) + 3;
      const size = 0.05 + (0.12 * (i % 4)) / 3;
      const glow = Math.sin(age * Math.PI);
      spray.add(x, y, z, size * 4.15, size * 3.9, 0xff430a, 0.36 * glow);
      spray.add(x, y, z, size * 0.58, size * 1.58, 0xffbc2a, 0.98 * glow, 4, 0.47 * Math.sin(i * 2.04));
    }
    for (let i = 0; i < 29; i++) {
      const age = (t * 0.17 + i * 0.618034) % 1;
      const x = 32 * (i % 2 ? 1 : -1) + this.cones.position.x;
      const y = age * 15 + (i % 2 ? 17.84 : 21.73);
      spray.add(
        x + age * 11,
        y,
        -d - 83,
        8 + age * 8,
        9 + age * 12,
        i % 2 ? 0x803748 : 0x7e5061,
        0.21 * (1 - age),
      );
    }
  }
}
