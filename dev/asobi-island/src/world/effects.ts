import * as T from 'three';
import { v, ink, Sequence, type Point, type Tint } from './mesh';
import type { Workshop } from './workshop';

type Range = number | [number, number];
interface Particles {
  count: number;
  center: Point;
  spread?: Point;
  velocity: Point;
  vary?: Point;
  acceleration?: Point;
  seconds: Range;
  radius: Range;
  color: Tint;
  end?: Tint;
  alpha?: number;
  growth?: number;
  additive?: boolean;
  smoke?: boolean;
  vanish?: number;
  seed?: number;
}

/** One instanced stream. Motion is analytical, frame-rate independent and
 * repeatable when the preview jumps to a different point in time. */
export function stream(ws: Workshop, name: string, spec: Particles, parent: T.Object3D = ws.root) {
  const {
    count,
    center,
    velocity,
    spread = v(),
    vary = v(),
    acceleration = v(),
    seconds,
    radius,
    color,
    end = color,
    alpha = 1,
    growth = 0,
    additive = false,
    smoke = false,
    vanish = 1,
    seed = 84387,
  } = spec;
  const mesh = new T.InstancedBufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  mesh.setIndex([0, 1, 2, 2, 1, 3]);
  const r = new Sequence(seed);
  const origin: number[] = [],
    travel: number[] = [],
    size: number[] = [];
  const range = (s: Range) => (typeof s === 'number' ? s : r.between(s[0], s[1]));
  for (let i = 0; i < count; i++) {
    origin.push(
      center.x + r.between(-1, 1) * spread.x,
      center.y + r.between(-1, 1) * spread.y,
      center.z + r.between(-1, 1) * spread.z,
      r.next(),
    );
    travel.push(
      velocity.x + r.between(-1, 1) * vary.x,
      velocity.y + r.between(-1, 1) * vary.y,
      velocity.z + r.between(-1, 1) * vary.z,
      range(seconds),
    );
    size.push(range(radius), r.next());
  }
  mesh.setAttribute('source', new T.InstancedBufferAttribute(new Float32Array(origin), 4));
  mesh.setAttribute('motion', new T.InstancedBufferAttribute(new Float32Array(travel), 4));
  mesh.setAttribute('params', new T.InstancedBufferAttribute(new Float32Array(size), 2));
  const life = typeof seconds === 'number' ? seconds : seconds[1];
  const extent =
    spread.length() +
    (velocity.length() + vary.length()) * life +
    0.5 * acceleration.length() * life * life +
    (typeof radius === 'number' ? radius : radius[1]) * (1 + growth);
  mesh.boundingSphere = new T.Sphere(center, extent);
  mesh.instanceCount = count;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    uniforms: {
      waveTime: ws.clock,
      acceleration: { value: acceleration },
      tint: ws.light,
      from: { value: ink(color) },
      to: { value: ink(end) },
      opacity: { value: alpha },
      growth: { value: growth },
      noiseMap: { value: ws.noise },
      vanish: { value: vanish },
    },
    defines: smoke ? { SMOKE: 1 } : {},
    vertexShader: `
      uniform float waveTime,growth;
      uniform vec3 acceleration;
      attribute vec4 source,motion;
      attribute vec2 params;
      varying vec2 uv0;
      varying float age,seed;
      void main(){
        float a=fract(waveTime/motion.w+source.w);
        float t=a*motion.w;
        vec3 center=source.xyz+motion.xyz*t+.5*acceleration*t*t;
        vec4 eye=modelViewMatrix*vec4(center,1.);
        float size=params.x*(1.+growth*a);
        eye.xy+=position.xy*size;
        gl_Position=projectionMatrix*eye;
        uv0=position.xy;age=a;seed=params.y;
      }`,
    fragmentShader: `
      uniform vec3 from,to,tint;
      uniform float opacity,vanish;
      uniform sampler2D noiseMap;
      varying vec2 uv0;
      varying float age,seed;
      void main(){
        float radius=length(uv0);
        float q=smoothstep(0.,.064,age)*(1.-smoothstep(.42*vanish,vanish,age));
        vec3 col=mix(from,to,age);
        #ifdef SMOKE
          vec2 coords=uv0*.081+vec2(seed,seed-age*.08);
          vec4 t=texture2D(noiseMap,coords);
          radius+=.31*(t.g-.5)+.49*(t.b-.5);
          col*=vec3(.91+t.b*.31+uv0.y*.14)*tint;
          float mask=1.-smoothstep(.08,.993,radius);
        #else
          float mask=1.-smoothstep(.39,1.,radius);
        #endif
        gl_FragColor=vec4(col,mask*q*opacity);
        #include <colorspace_fragment>
      }`,
  });
  const object = new T.Mesh(mesh, mat);
  object.name = name;
  object.renderOrder = 4;
  parent.add(object);
  ws.ticks.push(({ quality }) => (mesh.instanceCount = quality < 1 ? Math.max(1, count >> 1) : count));
  return object;
}
