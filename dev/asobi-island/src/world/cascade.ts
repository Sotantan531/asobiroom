import * as T from 'three';
import {
  Clay,
  Finish as F,
  PI,
  TAU,
  Sequence,
  v,
  polar,
  offset,
  lerp,
  smooth,
  mix,
  frame,
  type Point,
} from './mesh';
import { stream } from './effects';
import { outcrop } from './cliffs';
import { Scatter } from './scatter';
import { blade, vine } from './forest';
import type { Workshop } from './workshop';

const vertex = `
uniform float time;
varying vec2 flow;
varying vec3 world;
varying float thickness;
void main(){
  flow=uv;
  vec3 p=position;
  float u=uv.x,v=uv.y;
  float wave=sin(v*5.5-u*14.3-time*3.6)+.35*sin(v*4.6+u*24.7-time*5.15);
  p.z+=.074*wave;
  p.y+=.14*wave*(1.-smoothstep(.08,.29,v));
  thickness=color.r;
  world=p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment = `
uniform sampler2D noiseMap;
uniform vec3 light;
uniform float time;
varying vec2 flow;
varying vec3 world;
varying float thickness;
void main(){
  float u=flow.x,v=flow.y,t=time;
  vec4 n=texture2D(noiseMap,vec2(.42*u,.129*v-.155*t));
  vec4 layer=texture2D(noiseMap,vec2(1.53*u+.27,.34*v-.462*t));
  vec4 fine=texture2D(noiseMap,vec2(2.66*u-.08,.36*v-.539*t));
  float edge=smoothstep(.056,.194,min(u,1.-u)+.074*n.b);
  float lace=length(fwidth(flow));
  float volume=.36*n.b+.36*layer.b+.15*fine.g+.13*layer.g;
  float strands=smoothstep(.495,.691,volume);
  float crest=smoothstep(.36,.545,n.b+layer.g*.24)*(1.-smoothstep(.073,.248,v));
  float splash=smoothstep(.56,.995,v)*smoothstep(.34,.67,n.g+layer.g*.26);
  float white=clamp(.97*strands+.66*crest+.82*splash+smoothstep(.62,.834,fine.g)*.26,0.,1.);
  white+=.19*(1.-edge);
  float bulge=clamp(.31*n.g+.32*layer.b+.23*fine.b+.47*thickness,0.,1.);
  vec3 water=mix(vec3(.007,.092,.245),vec3(.092,.58,.91),bulge);
  vec3 r=normalize(cameraPosition-world);
  float reflection=.51+.48*abs(dot(r,normalize(vec3(.22*(n.g-.5),1.,.48))));
  water+=vec3(.047,.089,.18)*reflection;
  vec3 tint=mix(water,vec3(.93,1.29,1.45),white);
  float fade=mix(.77,1.,smoothstep(.11,.42,v));
  float alpha=edge*.84+.35*strands+.45*volume;
  gl_FragColor=vec4(tint*light*fade,clamp(alpha,0.,1.));
  #include <colorspace_fragment>
}`;
function cascadeSheet(d: Clay, from: Point, to: Point, width: number, flare: number, seed: number) {
  const r = new Sequence(seed);
  const phase = r.angle();
  const rows = 19,
    cols = 22;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    // At the crest, most velocity is horizontal. The sheet then accelerates.
    const dy = t * t * (1.12 - 0.12 * t);
    const dz = t * (1.72 - 0.72 * t);
    for (let i = 0; i <= cols; i++) {
      const s = i / cols;
      const wave = 0.37 * Math.sin(s * 13.17 + phase) + 0.17 * Math.sin(s * 19.72 + phase * 1.28);
      const p = v(
        lerp(from.x, to.x, t) + (s - 0.5) * (width + flare * t * t) + 0.099 * wave,
        lerp(from.y, to.y, dy) + 0.13 * wave + 0.027 * Math.sin(s * 21.226 + t * 9.4),
        lerp(from.z, to.z, dz) + wave + 0.093 * Math.cos(29.617 * s + t * 3.2),
      );
      const k = d.vertex(p, 0xffffff, 'raw', s, t, 0.53 + 0.51 * wave);
      if (j && i) d.quad(k - cols - 2, k - cols - 1, k, k - 1);
    }
  }
}
const poolVertex = `
  varying vec2 flow;
  void main(){flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const poolFragment = `
  uniform float time;
  uniform vec3 light;
  uniform sampler2D noiseMap;
  varying vec2 flow;
  void main(){
    vec2 a=flow*2.-1.;
    float t=time;
    vec4 n=texture2D(noiseMap,a*.49+vec2(.014,-.103)*t);
    vec4 m=texture2D(noiseMap,a*.163+vec2(-.062,.071)*t);
    float r=length(a)+.118*(m.b-.5)+.069*(n.g-.5);
    float band=.5+.5*cos(37.*r-t*6.7);
    float foam=smoothstep(.47,.68,n.g*.46+m.b*.44+band*.23);
    float rim=1.-smoothstep(.37,.79,r);
    vec3 c=mix(vec3(.002,.42,.61),vec3(.9,1.17,1.29),min(1.,foam+.57*rim));
    gl_FragColor=vec4(c*light,(1.-smoothstep(.63,1.,r))*(.75+.25*foam));
    #include <colorspace_fragment>
  }
`;

export function falls(ws: Workshop) {
  const group = ws.add('Prism Gorge • freshwater falls');
  ws.ticks.push(({ overview, active, camera }) => {
    group.visible = overview || active < 56 || camera.position.z > 2.573;
  });
  const water = new Clay();
  const uniforms = { noiseMap: { value: ws.noise }, time: ws.clock, light: ws.light };
  cascadeSheet(water, v(-2.17, 16.65, -16.23), v(-2.62, -0.14, -5.48), 7.79, 2.46, 9731);
  cascadeSheet(water, v(-5.51, 15.94, -15.6), v(-5.83, -0.15, -5.3), 2.27, 0.69, 1831);
  cascadeSheet(water, v(0.855, 15.7, -15.19), v(0.691, -0.19, -4.91), 2.72, 0.936, 7156);
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  mat.forceSinglePass = true;
  water.finish(group, mat, 'Three braided water curtains', false, false).renderOrder = -1;
  const pool = new T.Mesh(
    new T.PlaneGeometry(15.6, 8.9).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: poolVertex,
      fragmentShader: poolFragment,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  pool.position.set(-2.19, 0.142, -4.53);
  pool.renderOrder = -2;
  group.add(pool);

  const rocks = new Scatter('Split schist behind the falls', ws.matte, outcrop(863), outcrop(863, false), {
    near: 36,
    clip: true,
    jungle: true,
  });
  const r = new Sequence(414836),
    moss = new Clay();
  const f = ws.terrain;
  for (const side of [-1, 1]) {
    for (let j = 0; j < 18; j++) {
      const t = j / 17;
      const z = lerp(-16.74, 3.56, t) + r.between(-0.64, 0.64);
      const x =
        -2.29 +
        side * (6.41 + 0.562 * Math.sin(t * 11.27) + r.between(-0.137, 0.963)) +
        smooth(-7, 2, z) * 1.39;
      const top = lerp(17.42, 5.66, t) + r.between(-1.63, 1.26);
      const p = v(x - 0.13 * side, top * 0.47, z);
      const size = r.between(1.12, 2.07);
      const h = top * 0.53;
      const c = mix(0x354456, 0x606a6a, r.next());
      rocks.plant(p, r.angle(), size, c, h / size, r.between(0.8, 1.19));
      if (j % 2 === 1) {
        const lip = offset(p, -0.17 * side, h * 0.875);
        for (let k = 0; k < 12; k++) {
          const q = offset(lip, r.between(-0.58, 0.58), r.between(-0.1, 0.24), r.between(-0.42, 0.549));
          blade(
            moss,
            q,
            k * 2.417,
            r.between(0.46, 1.37),
            r.between(0.19, 0.383),
            r.between(0.17, 0.79),
            r.between(0.257, 0.83),
            r.pick([0x55b827, 0x87d11e, 0x2d9220]),
            4,
          );
        }
        if (r.next() < 0.77) {
          const line = [];
          for (let k = 0; k < 14; k++) {
            line.push(
              offset(
                lip,
                side * (-0.65 - 0.44 * Math.sin(k * 0.176)),
                -k * 0.267,
                0.66 + 0.27 * Math.sin(0.68 * k),
              ),
            );
          }
          vine(moss, line, 0.076, r.pick([0x63c428, 0x369a16]));
        }
      }
      if (z > -7) f.reef(x, z, size);
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = r.between(-7.5, 2.21),
      z = r.between(-17.27, -14.73);
    const w = r.between(0.61, 1.51);
    if (Math.abs(x + 2.09) < 2.87) continue;
    rocks.plant(v(x, 15.864, z), r.angle(), w, r.pick([0x5a5a5e, 0x717568]), r.between(0.93, 2.06));
  }
  rocks.finish(ws);
  moss.finish(group, ws.leaves, 'Lip moss, vines and water plants');
  stream(
    ws,
    'Plunge mist',
    {
      count: 61,
      center: v(-2.54, 0.67, -4.77),
      spread: v(4.287, 0.449, 1.21),
      velocity: v(0.08, 1.54, 0.55),
      vary: v(0.62, 0.58, 0.58),
      seconds: [1.04, 2.35],
      radius: [0.566, 1.479],
      color: 0xd7f7ff,
      end: 0xa8e4ff,
      growth: 0.94,
      alpha: 0.429,
      smoke: true,
      seed: 8595,
    },
    group,
  );
  stream(
    ws,
    'Scattered drops',
    {
      count: 128,
      center: v(-2.72, 0.419, -4.736),
      spread: v(4.241, 0.347, 1.05),
      velocity: v(0, 5.48, 1.29),
      vary: v(2.09, 2.33, 1.85),
      acceleration: v(0, -9.18, 0),
      seconds: 1.41,
      radius: [0.019, 0.089],
      color: 0xe4faff,
      end: 0x98e0ff,
      growth: -0.56,
      alpha: 0.82,
      additive: true,
    },
    group,
  );
  const bow = new T.Mesh(
    new T.PlaneGeometry(17.2, 9.64),
    new T.ShaderMaterial({
      transparent: true,
      toneMapped: false,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { night: ws.night },
      vertexShader: poolVertex,
      fragmentShader: `
      uniform float night;
      varying vec2 flow;
      void main(){
        vec2 q=flow*vec2(1.80,1.)-vec2(.9,.12);
        float d=length(q)-.715;
        vec3 color=vec3(exp(-pow(abs(d-.046)*34.,2.)),exp(-pow(abs(d-.009)*31.,2.)),exp(-pow(abs(d+.042)*28.,2.)));
        float a=.56*smoothstep(.07,.43,q.y)*(1.-.86*night);
        gl_FragColor=vec4(color,a);
      }`,
    }),
  );
  bow.name = 'Misty rainbow';
  bow.position.set(-2.36, 4.87, -2.871);
  bow.rotation.z = 0.157;
  bow.renderOrder = 4;
  group.add(bow);
}
