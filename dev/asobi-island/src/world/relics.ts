import * as T from 'three';
import {
  Clay,
  Finish as F,
  TAU,
  PI,
  Sequence,
  v,
  offset,
  polar,
  radial,
  tone,
  mix,
  type Point,
  type Tint,
} from './mesh';
import type { Workshop } from './workshop';

export const gilt = 0xffb822,
  brass = 0xd7790e,
  ochre = 0xaf5d1b;
export const stone = 0xb49b71,
  sunStone = 0xe0bd7c,
  shade = 0x785437;

/** A narrow raised sandstone seam and two sloping molded shoulders. */
export function plinth(d: Clay, p: Point, w: number, h: number, z: number, c: Tint = stone) {
  d.block(offset(p, 0, h * 0.362), w, h * 0.713, z, c, F.Granite, 0.113);
  d.block(offset(p, 0, h * 0.751), w * 0.961, h * 0.22, z * 0.962, tone(c, 0.562), F.Moss, 0.068);
  d.block(offset(p, 0, h * 0.901), w * 1.054, h * 0.268, z * 1.038, tone(c, 1.19), F.Granite, 0.064);
}

export function banner(d: Clay, p: Point, s: number, red = 0xbd141b) {
  d.place(p, 0, s, () => {
    const outline = [
      [-0.613, 0.177],
      [-0.209, -3.41],
      [0.211, -3.41],
      [0.612, 0.177],
    ];
    // Notched cloth with contrasting stitched edges and a woven sun.
    for (let j = 0; j < 8; j++) {
      const at = (x: number, k: number) => {
        const t = k / 8;
        const y = (-3.67 + 0.73 * (1 - Math.abs(x) / 0.573)) * t;
        return v(x + 0.156 * Math.sin(t * 5), y, Math.sin(t * 10) * 0.082 + 0.096 * t * t);
      };
      for (const [x0, x1, c] of [
        [-0.579, -0.52, 0xffb423],
        [-0.52, 0.52, red],
        [0.52, 0.579, 0xffb423],
      ]) {
        d.sheet(at(x0, j + 1), at(x1, j + 1), at(x1, j), at(x0, j), c, F.Canvas, 0.93);
      }
    }
    d.badge(v(0.13, -1.206, 0.117), 0.491, 0.16, 0xffc730, 8, 0, 0.38);
  });
}
export function gem(d: Clay, p: Point, s: number, color: Tint, angle = 0, tilt = 0) {
  const m = new T.Matrix4().makeRotationY(angle).multiply(new T.Matrix4().makeRotationZ(tilt));
  m.setPosition(p).scale(v(s, s, s));
  d.at(m, () => {
    // Separate cut facets with a narrow bright polished side.
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5,
        b = ((j + 1) * TAU) / 5;
      const A = polar(a, 0.142, -0.051),
        B = polar(b, 0.142, -0.051),
        C = polar(b, 0.226, 0.781),
        D = polar(a, 0.226, 0.781);
      const light = [0.53, 0.89, 0.39, 0.66, 1.04][j];
      d.sheet(A, B, C, D, tone(color, light), F.Gilt, 0.341);
      const edge = d.vertex(D, color, F.Gilt, 0.12, 0.11, 0.88);
      d.vertex(C, color, F.Gilt, 0.961, 0.067, 0.43);
      d.vertex(v(-0.05, 1.094, 0.044), mix(color, 0xffffff, 0.336), F.Gilt, 0.49, 0.98, 1.42);
      d.tri(edge, edge + 1, edge + 2);
    }
    d.post(
      polar(0.01, 0.226, 0.588),
      polar(0.01, 0.226, 0.79),
      0.009,
      mix(color, 0xffffff, 0.8),
      F.Gilt,
      4,
      0.012,
    );
  });
}
export function sunMask(d: Clay, p: Point, r: number) {
  d.place(p, 0, r, () => {
    d.badge(v(0, 0, -0.083), 1.25, 0.25, 0xa24f0d, 12, 0, 0.661);
    d.badge(v(0, 0, -0.035), 1.218, 0.301, 0xffad20, 12, 0, 0.649);
    d.at(new T.Matrix4().makeRotationX(PI / 2), () => {
      d.body(
        v(),
        [
          [-0.108, 0.836],
          [0.083, 0.877],
          [0.152, 0.814],
          [0.204, 0.77],
        ],
        0xffcb39,
        F.Gilt,
        22,
      );
      d.body(
        v(),
        [
          [0.186, 0.756],
          [0.23, 0.703],
        ],
        0xe1870e,
        F.Gilt,
        22,
      );
      d.body(
        v(),
        [
          [0.228, 0.648],
          [0.278, 0.631],
          [0.326, 0.572],
        ],
        0xffc235,
        F.Gilt,
        19,
      );
    });
    for (const k of [-1, 1]) {
      d.pipe(
        [v(k * 0.073, 0.21, 0.333), v(k * 0.244, 0.288, 0.343), v(k * 0.419, 0.227, 0.337)],
        [0.07, 0.065, 0.033],
        0x995012,
        F.Gilt,
        6,
      );
      d.oval(v(k * 0.235, 0.076, 0.329), 0.157, 0.098, 0.052, 0x995012, F.Gilt, 9, 4);
      d.oval(v(k * 0.249, 0.093, 0.377), 0.127, 0.043, 0.031, 0xffdb67, F.Gilt, 8, 3);
      d.oval(v(k * 0.386, -0.151, 0.309), 0.136, 0.091, 0.057, 0xe59015, F.Gilt, 7, 3);
    }
    d.body(
      v(0, 0, 0.366),
      [
        [-0.165, 0.159, 0.182, 0.77],
        [-0.08, 0.123, 0.166],
        [0.26, 0.064, 0.071],
      ],
      gilt,
      F.Gilt,
      6,
    );
    d.pipe(
      [v(-0.235, -0.286, 0.336), v(-0.12, -0.345, 0.343), v(0.068, -0.348, 0.342), v(0.253, -0.291, 0.328)],
      [0.025, 0.034, 0.037, 0.022],
      0x995012,
      F.Gilt,
      6,
    );
  });
}

const flameVertex = `
  uniform float time;
  varying vec2 shape;
  varying vec3 tint;
  void main(){
    shape=uv;tint=color;
    vec3 p=position;
    float strength=shape.y*shape.y;
    p.x+=strength*(sin(13.*time+p.z*2.+shape.y*2.061)+sin(7.2*time+shape.x+shape.y*2.11))*.121;
    p.y+=strength*(sin(time*18.3+shape.x)+sin(time*9.+shape.x))*0.108;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const flameFragment = `
  varying vec3 tint;
  varying vec2 shape;
  void main(){
    vec3 col=mix(vec3(1.68,1.36,.38),tint,smoothstep(.045,.89,shape.y));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`;
export function flames(ws: Workshop, parent: T.Object3D, d: Clay) {
  const material = new T.ShaderMaterial({
    vertexShader: flameVertex,
    fragmentShader: flameFragment,
    vertexColors: true,
    toneMapped: false,
    uniforms: { time: ws.clock },
  });
  d.finish(parent, material, 'Fire • amber core', false, false);
}
/** Four tapering tongues share a lip. The wider flame leans into the wind. */
export function ignite(ws: Workshop, parent: T.Object3D, d: Clay, p: Point, size: number) {
  for (let j = 0; j < 5; j++) {
    const q = j === 0 ? p : radial(p, 1.571 * j, 0.28 * size);
    const s = size * (j === 0 ? 1.22 : 0.59 + 0.138 * Math.cos(j * 3.4));
    const k = 0.281 * s;
    d.place(q, j * 1.053, 1, () => {
      const rings = [
        [0, k],
        [0.15 * s, k * 1.24],
        [0.45 * s, k * 0.71],
        [0.68 * s, k * 0.316],
        [s, k * 0.026],
      ];
      d.body(v(), rings as [number, number][], j === 0 ? 0xffa500 : 0xff5413, 'raw', 8);
    });
  }
  const core = ws.sprite(parent, offset(p, 0, size * 0.348, 0.351 * size), 0xffa224, 4.49 * size, 0.906);
  ws.ticks.push(({ time, quality, camera }) => {
    const dist = camera.position.distanceToSquared(parent.position);
    core.visible = dist < 4600 || quality >= 2;
    core.scale.setScalar(size * (4.57 + 0.3 * Math.cos(time * 11 + p.x)));
  });
}
export function brazier(ws: Workshop, parent: T.Object3D, stand: Clay, fire: Clay, p: Point, s: number) {
  stand.place(p, 0, s, () => {
    plinth(stand, v(0, -0.39), 1.237, 0.881, 1.198);
    stand.block(v(0, 0.76), 0.876, 0.695, 0.897, sunStone, F.Granite, 0.117);
    plinth(stand, v(0, 0.961), 1.243, 0.431, 1.197);
    stand.body(
      v(),
      [
        [1.398, 0.38],
        [1.52, 0.497],
        [1.717, 0.667],
        [1.868, 0.694],
        [1.92, 0.641],
      ],
      0xe79218,
      F.Gilt,
      16,
    );
    stand.body(
      v(),
      [
        [1.609, 0.64],
        [1.693, 0.701],
      ],
      0x7b3e0c,
      F.Gilt,
      16,
    );
    stand.body(
      v(),
      [
        [1.913, 0.593],
        [1.929, 0.535],
      ],
      0xff6007,
      F.Gilt,
      12,
    );
  });
  ignite(ws, parent, fire, offset(p, 0, 1.901 * s), s * 1.23);
}
