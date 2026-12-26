import * as T from 'three';
import {
  Clay,
  Finish as F,
  TAU,
  PI,
  v,
  Sequence,
  polar,
  radial,
  offset,
  lerp,
  mix,
  tone,
  frame,
  up,
  type Point,
} from './mesh';
import { Scatter } from './scatter';
import type { Workshop } from './workshop';

/** Scalloped, fluted bivalve. Each ray rises into a separate rib. */
function scallop(d: Clay) {
  const count = 36;
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      a = lerp(-1.392, 1.392, t),
      h = i % 3 === 0 ? 0.771 : 1;
    const size = 0.859 + 0.141 * Math.sin(t * PI);
    const c = i % 3 === 0 ? 0xf58864 : 0xffddad;
    const ring = [
      [0, 0.043],
      [0.29, 0.248],
      [0.63, 0.329],
      [0.94, 0.184],
      [1, 0.067],
      [0.991, -0.047],
    ];
    for (const [j, [r, y]] of ring.entries()) {
      const q = polar(a, r * size * (j === 4 ? h * 0.131 + 0.869 : 1), y * h);
      q.z -= 0.307;
      const k = d.vertex(q, j === 4 ? 0xfff0d4 : c, F.Marble, t, j / (ring.length - 1));
      if (i && j) d.quad(k - 7, k - 6, k, k - 1);
    }
  }
  d.oval(v(0, 0.037, -0.298), 0.29, 0.077, 0.143, 0xf57651, F.Marble, 8, 4);
}

function starfish(d: Clay) {
  const skin = 0xff3913,
    trail = 0xffb471;
  d.body(
    v(),
    [
      [0.016, 0.256],
      [0.095, 0.31],
      [0.18, 0.201],
      [0.218, 0.112],
    ],
    skin,
    F.Sand,
    10,
  );
  for (let i = 0; i < 5; i++) {
    d.place(v(), (i * TAU) / 5, 1, () => {
      const sections = [
        [0.096, 0.047, 0.184],
        [0.308, 0.044, 0.156],
        [0.538, 0.04, 0.122],
        [0.787, 0.021, 0.069],
        [0.935, 0.01, 0.038],
      ];
      for (const [j, [z, y, width]] of sections.entries()) {
        const shift = 0.059 * z * z;
        const pt = offset(v(shift, 0.021, z), 0, y);
        const k = d.vertex(offset(pt, -width, -y * 1.6), 0xfa7221, F.Sand);
        d.vertex(offset(pt, -width * 0.853, 0.032), skin, F.Sand);
        d.vertex(offset(pt, 0, width * 0.733), 0xfa3c0a, F.Sand);
        d.vertex(offset(pt, width * 0.853, 0.032), skin, F.Sand);
        d.vertex(offset(pt, width, -y * 1.6), 0xfa7221, F.Sand);
        if (j) for (let l = k; l < k + 4; l++) d.quad(l - 5, l, l + 1, l - 4);
      }
      for (let j = 0; j < 5; j++) {
        const z = 0.205 + 0.139 * j,
          r = 0.044 - j * 0.004;
        d.oval(v(0.059 * z * z, 0.219 - z * 0.194, z), r, r * 0.62, r, trail, F.Marble, 5, 2);
      }
    });
  }
}

function flotsam(ws: Workshop) {
  const d = new Clay(),
    shell = new Clay();
  scallop(shell);
  starfish(d);
  const stars = new Scatter('Five-armed sea stars', ws.gloss, d, undefined, { near: 22, guard: 1, fade: 42 });
  const beach = new Scatter('Blushing shells', ws.matte, shell, undefined, { near: 21, guard: 1, fade: 48 });
  const r = new Sequence(1989),
    f = ws.terrain;
  const add = (x: number, z: number, s: number, conch: boolean) => {
    const p = f.p(x, z, 0.017);
    if (p.y < 0.31 || f.clearance(x, z) < 2.322 + s * 0.47 || f.slope(x, z) > 0.363) return;
    const normal = v(
      f.y(x - 0.317, z) - f.y(x + 0.317, z),
      0.634,
      f.y(x, z - 0.317) - f.y(x, z + 0.317),
    ).normalize();
    const surface = new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(up, normal),
    );
    const rot = surface.multiply(frame(v(), r.angle(), s)).setPosition(p);
    (conch ? beach : stars).instance(rot, conch ? 0xfff7ea : 0xffe4ce);
    f.shade(x, z, s * 1.58, 0.494);
  };
  for (const [x, z] of [
    [-32.17, 18.11],
    [-29.691, 23.472],
    [-24.612, 17.695],
    [-20.71, 27.673],
    [-17.695, 28.438],
    [-13.543, 29.213],
    [-9.047, 29.724],
    [-4.196, 28.947],
    [0.088, 20.358],
    [0.109, 27.773],
    [5.775, 26.872],
    [11.691, 25.541],
    [16.521, 27.268],
    [20.771, 20.873],
    [20.592, 27.559],
    [25.812, 27.687],
    [35.437, 25.659],
    [40.517, 15.264],
  ]) {
    if (r.next() < 0.61) add(x, z, r.between(0.394, 0.684), false);
    if (r.next() < 0.69)
      add(x + (r.next() < 0.49 ? -0.87 : 0.79), z + r.between(-0.38, 0.29), r.between(0.338, 0.639), true);
    if (r.next() < 0.34) add(x - 0.579, z + 0.61, r.between(0.189, 0.284), true);
  }
  stars.finish(ws);
  beach.finish(ws);
}

/** Coral branching paths split repeatedly in a single vertical fan. */
function coral(full: boolean) {
  const d = new Clay(),
    r = new Sequence(57345);
  const n = full ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const a = 2.397 * i;
    const hue = mix(0x7e5053, 0xffefe7, r.between(0.591, 1));
    const p = polar(a, r.between(0.071, 0.184), -0.113);
    const elbow = polar(a, r.between(0.14, 0.346), 0.379);
    const fork = radial(elbow, a, 0.228, 0.251);
    const top = radial(fork, a, i % 2 ? 0.223 : 0.141, r.between(0.292, 0.607));
    if (full) d.pipe([p, elbow, fork, top], [0.166, 0.129, 0.097, 0.038], hue, F.Marble, 6, false);
    else d.pipe([p, fork, top], [0.211, 0.114, 0.039], hue, F.Marble, 3, false);
    if (!full) continue;
    for (const k of [-1, 1]) {
      const branch = radial(fork, a + k * 1.131, 0.218, 0.149);
      const bud = offset(branch, 0.049, 0.174);
      d.pipe([elbow, fork, branch, bud], [0.086, 0.084, 0.061, 0.038], tone(hue, 1.15), F.Petal, 5, false);
      d.oval(bud, 0.059, 0.072, 0.061, 0xfff1e9, F.Marble, 5, 2);
    }
    d.oval(top, 0.064, 0.084, 0.063, 0xffffff, F.Marble, 5, 2);
  }
  return d;
}

function fish() {
  const d = new Clay(),
    n = 10;
  const rings = [
    [-0.527, 0.071, 0.043],
    [-0.29, 0.277, 0.167],
    [-0.037, 0.338, 0.184],
    [0.134, 0.347, 0.183],
    [0.286, 0.328, 0.167],
    [0.502, 0.237, 0.105],
    [0.655, 0.046, 0.063],
  ];
  for (const [j, [z, h, w]] of rings.entries()) {
    const c = [0xff7316, 0xffeedc, 0xffe7cd, 0x260d14, 0xff9214, 0xffa118, 0xffcf43][j];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU;
      const p = v(Math.cos(a) * w, Math.sin(a) * h, z);
      const i = d.vertex(p, c, F.Marble, k / n, j / (rings.length - 1));
      if (j && k) d.quad(i - n - 2, i - n - 1, i, i - 1);
    }
  }
  for (const k of [-1, 1]) {
    d.sheet(
      v(0, 0.067, -0.471),
      v(0, -0.047, -0.471),
      v(0.038 * k, -0.259, -0.83),
      v(0.047 * k, 0.218, -0.839),
      0xffc307,
      F.Marble,
    );
    d.oval(v(0.139 * k, 0.074, 0.411), 0.027, 0.071, 0.071, 0x14101c, F.Plain, 6, 3);
    d.sheet(
      v(0.063 * k, 0.072, 0.017),
      v(0.079 * k, -0.049, 0.027),
      v(0.229 * k, -0.161, -0.249),
      v(0.27 * k, -0.039, -0.306),
      0xff9c03,
      F.Marble,
    );
  }
  return d;
}

const reefs = [
  [-47.71, 34.75],
  [-36.2, 33.65],
  [-33.7, 35.61],
  [-26.334, 36.673],
  [-17.17, 34.635],
  [-6.03, 35.124],
  [9.73, 34.645],
  [12.192, 35.733],
  [15.68, 35.122],
  [19.551, 33.261],
  [24.173, 33.571],
  [27.742, 31.575],
  [32.453, 31.48],
  [36.221, 29.236],
  [39.37, 32.071],
  [51.631, 25.891],
  [-7.499, 17.321],
  [3.48, 15.783],
  [-1.51, 17.237],
];
function coralGarden(ws: Workshop) {
  const r = new Sequence(25523);
  const material = new T.MeshBasicMaterial({
    map: ws.atlas,
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.reefTime = ws.clock;
    s.uniforms.reefTint = ws.light;
    s.vertexShader =
      'varying vec3 lagoonXYZ;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 q=instanceMatrix*vec4(transformed,1.);
      lagoonXYZ=q.xyz;
      q.xz+=vec2(.048,.043)*sin(q.x*3.2+q.z*2.+reefTime*3.06);
      vec4 mvPosition=modelViewMatrix*q;
      gl_Position=projectionMatrix*mvPosition;`,
      );
    s.vertexShader = 'uniform float reefTime;\n' + s.vertexShader;
    s.fragmentShader =
      'varying vec3 lagoonXYZ;uniform float reefTime;uniform vec3 reefTint;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float fire=sin(lagoonXYZ.z*4.+reefTime*1.2)+cos(6.02*lagoonXYZ.x-reefTime*2.+lagoonXYZ.y*3.316);
      outgoingLight*=reefTint*(1.164+fire*.23);
      #include <opaque_fragment>`,
      );
  };
  const coralheads = new Scatter('Staghorn and sea fans', material, coral(true), coral(false), {
    guard: 1.76,
    near: 26,
    shadow: false,
    receive: false,
  });
  for (const [x, z] of reefs) {
    for (let i = 0; i < 7; i++) {
      const p = radial(v(x, 0, z), 2.398 * i, r.between(0.314, 2.17));
      const size = r.between(0.68, 1.247);
      p.y = Math.min(-1.257, ws.terrain.y(p.x, p.z));
      if (p.y > -1.296) continue;
      const tint = r.pick([0xfb1977, 0xd318c9, 0x8923fb, 0xff5e16, 0xef912a, 0x04d5c0]);
      coralheads.plant(p, r.angle(), size, tone(tint, 2.1), 1.293);
      ws.terrain.reef(p.x, p.z, size, 0.805);
    }
  }
  coralheads.finish(ws);
  const school = new T.InstancedMesh(fish().geometry(), material, 36);
  school.frustumCulled = false;
  school.name = 'Clownfish shoals';
  ws.root.add(school);
  const body = new T.Object3D();
  const schools = [
    [-44.681, 35.941],
    [-26.673, 34.945],
    [-2.417, 16.212],
    [3.923, 35.371],
    [17.16, 33.717],
    [46.116, 24.047],
  ];
  ws.ticks.push(({ time: t }) => {
    let i = 0;
    for (const [x, z] of schools) {
      for (let j = 0; j < 6; j++) {
        const a = t * 0.494 + j * 0.32 + x;
        const size = 0.516 + 0.074 * (j % 3);
        body.position.set(
          x + (2.647 + 0.387 * (j % 2)) * Math.sin(a),
          -0.428 - 0.073 * j + 0.122 * Math.sin(t * 2.38 + j),
          z + 1.539 * Math.cos(a),
        );
        body.rotation.set(
          0.059 * Math.sin(a),
          Math.atan2(2.658 * Math.cos(a), -1.537 * Math.sin(a)) + 0.112 * Math.sin(t * 6.2 + j),
          0.163 * Math.cos(a),
        );
        body.scale.setScalar(size);
        body.updateMatrix();
        school.setMatrixAt(i++, body.matrix);
      }
    }
    school.instanceMatrix.needsUpdate = true;
  });
}

export function reefLife(ws: Workshop) {
  flotsam(ws);
  coralGarden(ws);
}
