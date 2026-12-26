import {
  T,
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  axisZ,
  type MiniContext,
  seats,
  set4,
} from './base';
import { Dive } from '../rules/dive';
import { noise } from '../../feature/stage/weather';

export function coral(b: Batch, x: number, y: number, z: number, size: number, c: number) {
  const root = v(x, y, z),
    dir = b.random() > 0.5 ? -1 : 1;
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * 0.148;
    const h = size * (0.616 + 0.351 * b.random());
    const joint = v(x + dx * size, y + 0.412 * h, z + 0.107 * i);
    const tip = v(joint.x + dir * 0.33 * dx * h, joint.y + 0.341 * h, joint.z + 0.035);
    b.sweep([root, joint, tip], [0.14 * h, 0.097 * h, 0.062 * h], c, Skin.Cloth, 6);
    b.ball(tip, 0.062 * h, 0.074 * h, 0.062 * h, c, Skin.Cloth, 7, 4);
    for (const side of [-1, 1]) {
      const mid = joint.clone().add(v(side * 0.128, 0.078, 0.021).multiplyScalar(size));
      const crown = mid.clone().add(v(side * 0.027, 0.134 + 0.163 * b.random(), -0.094).multiplyScalar(size));
      b.sweep([joint, mid, crown], [0.068 * h, 0.052 * h, 0.042 * h], c, Skin.Cloth, 5);
      b.ball(crown, 0.043 * h, 0.046 * h, 0.043 * h, c, Skin.Cloth, 6, 4);
    }
  }
}
export function kelp(b: Batch, x: number, y: number, z: number, size: number) {
  for (let k = 0; k < 7; k++) {
    const a = k * 2.399,
      h = size * (0.514 + 0.719 * b.random());
    b.grid(4, 7, k % 2 ? 0x2caa5e : 0x98cf26, Skin.Leaf, (u, w) => {
      const span = 0.173 * (u - 0.5) * Math.sin(Math.PI * w) ** 0.731;
      const d = 0.361 * w;
      return v(
        x + (Math.sin(a) * d + span * Math.cos(a) + 0.082 * Math.sin(6 * w + a)) * h,
        y + w * h,
        z + (Math.cos(a) * d - span * Math.sin(a) + 0.057 * Math.cos(u * 4)) * h,
      );
    });
  }
}
/** Shared reef and rod catch model. The narrow bands follow the changing cross
 * section. Separate fin ribs catch the sun as a fish twists clear of the water. */
export function fish(b: Batch, color: number, accent: number, closeUp = true) {
  const point = (u: number, w: number) => {
    const a = tau * u;
    const r = Math.sin(w * Math.PI) ** 0.653 * (1.175 - 0.355 * w);
    return v(
      0.568 - w * 1.091 + 0.018 * Math.sin(a * 3) * r,
      0.268 * Math.cos(a) * r - 0.019 * w,
      0.151 * Math.sin(a) * r,
    );
  };
  const rims = [0, 0.233, 0.342, 0.613, 0.718, 1];
  for (let k = 0; k < 5; k++) {
    b.grid(
      closeUp ? 16 : 8,
      closeUp ? 6 : 2,
      k % 2 ? cream : color,
      Skin.Plain,
      (u, w) => point(u, rims[k] + (rims[k + 1] - rims[k]) * w),
      (u) => 0.89 + 0.139 * Math.cos(u * tau),
    );
    if (closeUp && k > 0)
      b.sweep(
        Array.from({ length: 17 }, (_, j) => point(j / 16, rims[k])),
        0.01,
        ink,
        Skin.Plain,
        5,
      );
  }
  const fin = (u: number, w: number) => {
    const h = (w - 0.5) * 2,
      r = Math.sin(u * Math.PI * 0.5);
    return v(
      -0.371 - 0.273 * u - 0.047 * u * h * h,
      0.241 * h * (0.218 + r * 0.782) + 0.059 * u * u,
      0.039 * r * Math.cos(tau * u),
    );
  };
  if (!closeUp) {
    // Distant shoals occupy only a few pixels per fish. Keep the fins, stripes
    // and pupils but omit the close-up edge trim, lips and individual fin rays.
    b.grid(4, 4, accent, Skin.Plain, fin);
    b.tri(v(0.197, 0.213, 0), v(-0.119, 0.316, 0), v(-0.32, 0.113, 0), accent);
    for (const side of [-1, 1]) {
      b.ball(v(0.361, 0.047, side * 0.132), 0.079, 0.084, 0.034, cream, Skin.Plain, 7, 4);
      b.ball(v(0.378, 0.047, side * 0.159), 0.056, 0.063, 0.013, ink, Skin.Plain, 7, 4);
    }
    return;
  }
  b.grid(9, 9, accent, Skin.Plain, fin, (_u, w) => 0.926 + 0.254 * Math.sin(Math.PI * w));
  b.sweep(
    Array.from({ length: 10 }, (_, i) => fin(1, i / 9)),
    0.015,
    ink,
    Skin.Plain,
  );
  for (let i = 1; i < 5; i++) {
    b.sweep(
      Array.from({ length: 8 }, (_, j) => fin(j / 7, i / 5)),
      0.009,
      color,
      Skin.Plain,
      5,
    );
  }
  const dorsal = (u: number, w: number) => {
    const rise = Math.sin(Math.PI * u) ** 0.554;
    return v(
      0.204 - 0.461 * u - 0.112 * w,
      0.193 + 0.144 * rise * w - 0.08 * u,
      0.042 * rise * Math.sin(w * 3),
    );
  };
  b.grid(11, 5, accent, Skin.Plain, dorsal);
  b.sweep(
    Array.from({ length: 12 }, (_, i) => dorsal(i / 11, 1)),
    0.013,
    color,
    Skin.Plain,
    7,
  );
  for (const side of [-1, 1]) {
    const eye = v(0.364, 0.048, side * 0.137);
    b.ball(eye, 0.091, 0.092, 0.027, ink, Skin.Plain, 11, 8);
    b.ball(v(0.364, 0.048, side * 0.153), 0.081, 0.086, 0.029, cream, Skin.Plain, 12, 9);
    b.ball(v(0.383, 0.048, side * 0.175), 0.052, 0.057, 0.022, ink);
    b.ball(v(0.403, 0.074, side * 0.193), 0.016, 0.018, 0.011, cream);
    b.sweep(
      [
        v(0.561, -0.028, 0),
        v(0.521, -0.062, side * 0.048),
        v(0.473, -0.068, side * 0.081),
        v(0.451, -0.054, side * 0.096),
      ],
      [0.013, 0.014, 0.009, 0.003],
      ink,
      Skin.Plain,
      6,
    );
    b.grid(8, 4, accent, Skin.Plain, (u, w) => {
      const r = 0.146 * w * Math.sin(Math.PI * u) ** 0.564;
      return v(0.119 - 0.079 * u - 0.22 * w, -0.093 * u - 0.044 * w - r * 0.617, side * (0.123 + r));
    });
    b.sweep(
      [v(0.087, -0.011, side * 0.126), v(0.027, -0.039, side * 0.177), v(-0.143, -0.154, side * 0.258)],
      [0.009, 0.014, 0.006],
      color,
      Skin.Plain,
      5,
    );
  }
}
export function coin(b: Batch, r = 0.231) {
  b.rod(v(0, 0, -0.041), v(0, 0, 0.041), r, brass, Skin.Steel, 21);
  b.ring(v(0, 0, 0.044), r * 0.847, 0.019, 0xffdc54, Skin.Steel, 21, axisZ);
  b.seal(v(0, 0, 0.059), r * 0.742, 5, axisX, axisY, 0xffeb8b);
}
export function gem(b: Batch, color: number, dark: number) {
  const ring = (k: number, h: number, r: number) =>
    v(Math.sin((tau * k) / 7) * r, h, Math.cos((tau * k) / 7) * r);
  for (let k = 0; k < 7; k++) {
    b.tri(ring(k, 0, 0.271), ring(k + 1, 0, 0.271), v(0, -0.293, 0), k % 2 ? color : dark, Skin.Steel);
    b.quad(
      ring(k, 0, 0.271),
      ring(k + 1, 0, 0.271),
      ring(k + 1, 0.169, 0.174),
      ring(k, 0.169, 0.174),
      k % 2 ? dark : color,
      Skin.Melt,
    );
    b.tri(ring(k, 0.169, 0.174), ring(k + 1, 0.169, 0.174), v(0, 0.169, 0), 0xb8eafd, Skin.Steel);
  }
}
export function jewelBox(b: Batch, c: number) {
  b.box(v(0, -0.047, 0), 0.643, 0.318, 0.433, c, Skin.Wood, 0.023);
  b.grid(12, 5, c, Skin.Wood, (u, w) =>
    v(0.637 * (w - 0.5), 0.086 + 0.163 * Math.sin(Math.PI * u), 0.209 * Math.cos(Math.PI * u)),
  );
  b.box(v(0, 0.066, 0), 0.67, 0.052, 0.451, brass, Skin.Steel, 0.014);
  for (const x of [-0.239, 0.239]) {
    b.box(v(x, -0.047, 0), 0.073, 0.331, 0.462, brass, Skin.Steel, 0.013);
    b.sweep(
      Array.from({ length: 11 }, (_, k) =>
        v(x, 0.079 + 0.165 * Math.sin(Math.PI * k * 0.1), 0.207 * Math.cos(Math.PI * k * 0.1)),
      ),
      0.039,
      brass,
      Skin.Steel,
      7,
    );
  }
  b.seal(v(0, 0.016, 0.237), 0.15, 5, axisX, axisY, 0xffe467);
}
export function subMask(b: Batch, tint: number) {
  // Flexible frame sits just outside the cheeks, leaving the eyes and eyebrows visible.
  const path = [
    [-0.228, 0.279, 0.318],
    [-0.198, 0.348, 0.338],
    [-0.076, 0.366, 0.371],
    [0.076, 0.366, 0.371],
    [0.198, 0.348, 0.338],
    [0.228, 0.279, 0.318],
    [0.211, 0.218, 0.331],
    [0.092, 0.181, 0.361],
    [0.032, 0.205, 0.379],
    [0, 0.249, 0.382],
    [-0.032, 0.205, 0.379],
    [-0.092, 0.181, 0.361],
    [-0.211, 0.218, 0.331],
    [-0.228, 0.279, 0.318],
  ];
  b.sweep(
    path.map(([x, y, z]) => v(x, y, z)),
    0.028,
    tint,
    Skin.Plain,
    8,
  );
  b.sweep(
    [v(-0.196, 0.308, 0.344), v(-0.138, 0.334, 0.371), v(-0.092, 0.339, 0.376)],
    0.009,
    cream,
    Skin.Plain,
    6,
  );
  for (const side of [-1, 1])
    b.sweep(
      [v(side * 0.221, 0.274, 0.316), v(side * 0.328, 0.248, 0.211), v(side * 0.35, 0.213, 0.027)],
      0.027,
      ink,
      Skin.Cloth,
    );
  b.sweep(
    [v(0.081, 0.083, 0.285), v(0.322, 0.108, 0.237), v(0.382, 0.31, 0.154), v(0.425, 0.686, 0.077)],
    0.028,
    tint,
    Skin.Plain,
    8,
  );
  b.rod(v(0.421, 0.657, 0.081), v(0.442, 0.748, 0.061), 0.036, brass, Skin.Steel);
}
function relief(b: Batch) {
  b.grid(
    68,
    18,
    0xf2b670,
    Skin.Sand,
    (u, w) => {
      const x = u * 32 - 16,
        z = 6 - w * 16;
      return v(x, -2.512 + 0.066 * Math.cos(x * 2.39 + z * 3.41) + 0.082 * Math.sin(x * 1.13 + z), z);
    },
    (u, w) => 0.83 + 0.27 * Math.sin(7 * u + 12 * w),
  );
  for (let k = 0; k < 17; k++) {
    const x = (k - 8) * 1.33,
      z = -4.14 - b.random() * 3.629;
    const h = 0.596 + b.random() * 1.845;
    b.rock(v(x, -2.906, z), 1.272, h, 1.362, 0x246991, Skin.Crags, 8, 0x298e89);
    if (k % 3 === 0) coral(b, x, -3.002 + h, z, 0.943, 0xf64a63);
    else kelp(b, x, -2.961 + h, z, 0.978);
    const under = -1.83 - b.random() * 0.869;
    if (k % 2) coral(b, x, -2.897, under, 0.716 + 0.453 * b.random(), k % 3 ? 0xe568cf : 0xff8219);
    kelp(b, x + 0.491, -2.83, under - 0.263, 0.76);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = 7.78 * side,
        z = 0.56 - k * 1.448;
      b.rock(v(x, -2.947, z), 1.43, 2.29, 1.351, 0x74457e, Skin.Crags, 9, 0x1ebd91);
      coral(b, x - side * 0.42, -0.789, z, 1.45, k % 2 ? 0xff5763 : 0xf363d1);
      kelp(b, x - side * 0.469, -0.893, z, 1.31);
    }
  }
}
export function waterwall() {
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `
      varying vec2 pos;
      void main(){
        pos=uv;
        vec3 p=position;
        p.y+=.084*pos.y*sin(50.*pos.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${noise}
      varying vec2 pos;
      uniform float t;
      void main(){
        vec2 p=pos;
        float q=p.x-p.y*.088+.01*sin(t*.87);
        float rays=pow(abs(sin(103.*q+.23*t)*sin(46.*q)),3.)*.821;
        float caustic=mist(vec2(12.*p.x,2.*p.y-.256*t));
        vec3 rgb=mix(vec3(.002,.017,.132),vec3(.005,.49,.661),pow(p.y,1.511));
        rgb+=vec3(.027,.339,.417)*rays*p.y*.586+vec3(.016,.177,.261)*caustic*p.y;
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const wall = new T.Mesh(new T.PlaneGeometry(39, 8.11, 94, 2), mat);
  wall.position.set(0, -2.443, -9.364);
  return wall;
}
export class DiveView extends BeachStage<Dive> {
  private readonly rear = waterwall();
  private readonly shoal = [
    this.repeats(11, (b) => fish(b, 0xff6020, 0xff8b16, false)),
    this.repeats(11, (b) => fish(b, 0x387bdb, 0xffc627, false)),
  ];
  private readonly items = [
    this.repeats(8, (b) => coin(b)),
    this.repeats(8, (b) => gem(b, 0x43ffdb, 0x1bdb98)),
    this.repeats(8, (b) => gem(b, 0xff639a, 0xdb165b)),
    this.repeats(8, (b) => jewelBox(b, 0xcc4721)),
  ];
  private readonly vents = this.repeats(
    4,
    (b) => {
      // A blue bubble band with an upward chevron, distinct from treasure glints.
      for (let k = 0; k < 18; k++) {
        const a = (tau * k) / 18;
        const c = (tau * (k + 1)) / 18;
        b.rod(
          v(0.293 * Math.sin(a), 0.293 * Math.cos(a), 0),
          v(0.293 * Math.sin(c), 0.293 * Math.cos(c), 0),
          0.036,
          k < 4 || k > 14 ? cream : 0x45fff8,
          Skin.Melt,
          7,
        );
      }
      for (const side of [-1, 1])
        b.rod(v(0, 0.114, 0.068), v(side * 0.136, -0.034, 0.068), 0.046, cream, Skin.Melt, 7);
      b.rod(v(0, 0.094, 0.079), v(0, -0.142, 0.079), 0.049, cream, Skin.Melt, 7);
      b.ball(v(), 0.279, 0.279, 0.067, 0x018ebd, Skin.Steel, 17, 8);
      b.ball(v(-0.19, 0.179, 0.074), 0.036, 0.036, 0.027, 0xccffff, Skin.Melt, 8, 6);
    },
    false,
  );
  private readonly masks = set4((i) => ({
    head: this.actors[i].hero.root.getObjectByName('Head')!,
    mask: this.part((b) => subMask(b, paint[i])),
  }));
  private readonly divisions = this.repeats(
    8,
    (b) => {
      b.rod(v(0, -2.784, 0), v(0, 1.66, 0), 0.011, 0xffe4a1, Skin.Rope);
      for (let k = 0; k < 7; k++)
        b.ball(v(0, -2.48 + k * 0.67, 0), 0.037, 0.068, 0.037, k % 2 ? cream : 0xff8314);
    },
    false,
  );
  constructor(ctx: MiniContext) {
    super(ctx, 10, 'reef');
    this.part(relief);
    this.root.add(this.rear);
    this.sea.crossSection(-1.137);
    this.sun.color.setHex(0xe2fdff);
    this.hemi.groundColor.setHex(0x68b3d3);
  }
  protected renderGame(s: Dive) {
    this.frameView(11.076, 0.071, -0.113, 0.106, 0, 37.577);
    this.rear.material.uniforms.t.value = s.time;
    this.sea.flow(s.time, 0, 0.476);
    this.divisions.clear();
    this.vents.clear();
    for (const pool of [...this.items, ...this.shoal]) pool.clear();
    for (let k = 0; k < 20; k++) {
      const dir = k % 2 === 1 ? -1 : 1,
        x = dir * (((s.time * (0.581 + 0.126 * (k % 4)) + k * 9.91) % 24) - 12);
      const y = -1.41 + (k % 5) * 0.608 + Math.sin(s.time * 1.831 + k * 2.62) * 0.15;
      this.shoal[k % 2].add(
        x,
        y,
        -4.117 - 0.366 * (k % 9),
        0.421 + 0.149 * Math.cos(k * 7.241),
        dir === 1 ? 0.11 : 3.03,
        0.099 * Math.cos(k + 2 * s.time),
      );
    }
    for (let k = 0; k < (this.hi ? 113 : 62); k++) {
      const t = (s.time * 0.13 + k * 0.717) % 1,
        r = 0.034 + 0.065 * Math.sin(t * 3.14);
      this.spray.add(
        Math.cos(k * 2.741) * 8 + 0.19 * Math.sin(t * 18 + k),
        -2.632 + t * 4.281,
        -1.293 - 0.062 * (k % 23),
        r,
        r,
        0xabeeff,
        0.582,
        2,
      );
    }
    for (const i of seats) {
      const p = s.crew[i],
        mask = this.masks[i];
      mask.mask.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const lane = s.spots[i] * 3.067;
      this.divisions.add(lane - 1.533, 0, -0.132);
      if (s.players.at(-1) === i) this.divisions.add(lane + 1.533, 0, -0.132);
      for (const r of s.seabed[i]) {
        if (r.ready > s.frame) continue;
        const q = r.depth * 2.951 + s.time * 2.381;
        const x = lane + r.x,
          y = 1.591 - 0.893 * r.depth + 0.045 * Math.cos(q);
        this.items[r.kind].add(x, y, 0.096, 0.893, 0.409 * Math.sin(q), 0.064 * Math.cos(q));
        if (r.kind >= 2) this.glitter(x, y - 0.109, 0.223, s.time + 0.41 * r.depth, 0.542);
      }
      const inlet = s.vent(i);
      if (s.breathing(i)) {
        const bx = lane + inlet.x,
          by = 1.603 - 0.893 * inlet.depth;
        this.vents.add(bx, by, -0.753, 1 + 0.065 * Math.sin(4 * s.time));
        for (let j = 0; j < 6; j++) {
          const f = (s.time * 1.118 + j * 0.1667) % 1;
          const size = 0.101 + 0.06 * Math.sin(6 * j + s.time);
          this.spray.add(
            bx + 0.144 * Math.cos(j * 4.2 + f * 3),
            by + 0.32 + f * 0.451,
            0.276,
            size,
            size,
            0x85ffff,
            0.93 - f * 0.75,
            2,
          );
        }
      }
      const x = lane + p.x,
        y = 1.61 - 0.893 * p.depth + 0.067 * Math.cos(s.time * 3.141 + i);
      const rescue = s.recovery(i),
        deposited = s.frame - p.bank < 49;
      const surface = Math.max(0, 1 - p.depth * 1.78);
      const a = this.actor(
        s,
        i,
        x,
        y - 0.638 - 0.357 * surface,
        -0.281,
        0.719,
        rescue ? 'tired' : deposited ? 'happy' : 'swim',
        '-',
        p.vx * 0.201,
      );
      a.model.rotation.x = p.vy * 0.122;
      a.model.rotation.z = -p.vx * 0.106;
      a.shadow.visible = false;
      mask.head.updateWorldMatrix(true, false);
      mask.mask.matrixAutoUpdate = false;
      mask.mask.matrix.copy(mask.head.matrixWorld);
      mask.mask.matrixWorldNeedsUpdate = true;
      a.label(
        this.labels,
        1.834,
        rescue ? '空気切れ' : deposited ? '+' + p.profits : p.jet ? '急浮上！' : p.value ? p.value + '点' : '',
      );
      if (p.jet)
        for (let k = 0; k < 16; k++) {
          const t = (k * 0.371 + s.time * 2) % 1;
          this.spray.add(
            x + Math.sin(k * 2.33) * 0.369,
            y - 0.41 - t * 0.73,
            -0.084,
            0.124 * (1 - t),
            0.247 * (1 - t),
            0x2cfeff,
            1 - t,
            2,
          );
        }
      if (surface > 0.17) {
        const wave = 0.528 + 0.052 * Math.sin(s.time * 6 + i);
        this.spray.add(x, 1.43, 0.262, wave * 1.91, wave * 0.32, 0xc7f8ff, 0.619 * surface, 2);
        this.spray.add(x, 1.431, 0.261, wave * 1.84, wave * 0.296, 0x11e6f2, 0.297 * surface);
      }
      if (p.depth > 0.12)
        for (let j = 0; j < 10; j++) {
          const t = (s.time * 1.448 + 0.718 * j) % 1,
            size = 0.061 + 0.103 * t;
          this.spray.add(
            x + 0.31 + 0.053 * Math.cos(j * 4.73 + t * 8),
            Math.min(1.591, y + 0.24 + t * 0.729),
            0.236,
            size,
            size,
            0xbafcff,
            0.787 - t * 0.738,
            2,
          );
        }
      if (s.frame - p.take < 25) this.glitter(x, y, 0.452, s.time, 0.591);
    }
    const p = s.crew[this.focusSeat];
    const inlet = s.vent(this.focusSeat);
    const ready = s.breathing(this.focusSeat);
    const route = ready && p.depth > inlet.depth - 0.25 && p.bag.length > 0;
    const tip = '青い泡で「浮上」！ 酸素も回復';
    this.hud.note(
      this.hud.shared
        ? s.time < 4.2
          ? tip
          : ''
        : s.recovery(this.focusSeat)
          ? '空気切れ！'
          : p.jet
            ? '酸素回復！ このまま浮上'
            : p.air < 0.341
              ? '急いで浮上！'
              : route || s.time < 2.96
                ? tip
                : p.bag.length === 3
                  ? '満タン！ 海面へ'
                  : '',
      p.jet ? 'good' : p.air < 0.341 ? 'warn' : 'cold',
      s.players.some((i) => s.crew[i].depth < 0.31),
    );
    this.hud.meter('酸素', p.air, Math.ceil(p.air * 100) + '%', p.air < 0.34 ? '#ff5717' : '#19cfea');
  }
  protected override gauge(s: Dive, i: number) {
    return '酸素 ' + Math.ceil(s.crew[i].air * 100) + '%　' + s.crew[i].bag.length + '/3';
  }
}
