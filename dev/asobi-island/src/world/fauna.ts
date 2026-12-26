import * as T from 'three';
import {
  Clay,
  Finish as F,
  PI,
  TAU,
  v,
  lerp,
  polar,
  radial,
  offset,
  Sequence,
  smooth,
  type Point,
} from './mesh';
import { shadow, type Workshop } from './workshop';
import { makeCrab, makeCrocodile, makeDolphin, makeMonkey } from './animals';
import { blade, vine } from './forest';
import { stream } from './effects';

/** A friendly, articulated toucan sitting on a liana above the rapids. */
function toucan(ws: Workshop, p: Point) {
  const bird = ws.add('Toucan', p);
  const plumage = 0x111431,
    bib = 0xffefae;
  const torso = new Clay(),
    bill = new Clay();
  torso.oval(v(0, 0.591), 0.374, 0.567, 0.475, plumage, 0, 15, 9);
  torso.oval(v(0, 0.766, 0.137), 0.354, 0.387, 0.408, bib, 0, 13, 7);
  for (const k of [-1, 1]) {
    const x = 0.118 * k;
    torso.pipe(
      [
        v(0.294 * k, 0.78, 0.092),
        v(0.339 * k, 0.613, -0.179),
        v(0.311 * k, 0.408, -0.444),
        v(0.24 * k, 0.265, -0.663),
      ],
      [0.208, 0.201, 0.141, 0.018],
      0x143075,
      0,
      9,
    );
    torso.pipe(
      [
        v(0.408 * k, 0.68, 0.002),
        v(0.453 * k, 0.634, -0.179),
        v(0.426 * k, 0.486, -0.361),
        v(0.31 * k, 0.397, -0.518),
      ],
      [0.044, 0.076, 0.048, 0.01],
      0x1560b2,
      0,
      7,
    );
    torso.pipe(
      [v(0.14 * k, 0.42, -0.36), v(0.123 * k, 0.247, -0.628), v(x, 0.043, -0.909), v(x, -0.01, -1.041)],
      [0.143, 0.124, 0.091, 0.046],
      plumage,
      0,
      8,
    );
    torso.post(v(x, 0.416), v(x, 0.034, 0.079), 0.041, 0xed8122, 0, 6);
    for (const j of [-1, 1]) {
      torso.pipe(
        [v(x, 0.074, -0.04), v(x + 0.046 * j, 0.027, 0.158), v(x + 0.068 * j, -0.094, 0.163)],
        [0.05, 0.042, 0.023],
        0xe78724,
        0,
        5,
      );
    }
  }
  torso.finish(bird, ws.gloss, 'Midnight feathers');
  bill.oval(v(), 0.402, 0.417, 0.429, plumage, 0, 15, 9);
  bill.oval(v(0, -0.051, 0.146), 0.384, 0.387, 0.407, bib, 0, 13, 7);
  for (const k of [-1, 1]) {
    bill.oval(v(0.341 * k, 0.057, 0.169), 0.065, 0.126, 0.138, 0x04b0ae, 0, 9, 5);
    bill.oval(v(0.383 * k, 0.059, 0.185), 0.039, 0.084, 0.096, 0x06081c, 0, 9, 5);
    bill.oval(v(0.409 * k, 0.107, 0.206), 0.018, 0.021, 0.023, 0xffffff, 0, 6, 3);
  }
  const rows = [
    [0.336, 0.19, 0.285],
    [0.443, 0.258, 0.361],
    [0.631, 0.263, 0.351],
    [0.855, 0.231, 0.319],
    [1.054, 0.181, 0.246],
    [1.227, 0.131, 0.164],
    [1.351, 0.028, 0.041],
  ];
  for (const side of [-1, 1])
    for (let j = 0; j < rows.length; j++) {
      const [z, w, h] = rows[j];
      const base = 0.129 - 0.18 * (z - 0.639) ** 2 - 0.096 * z * z;
      for (let i = 0; i <= 9; i++) {
        const a = (i / 9) * PI;
        const color = j >= 5 ? 0x21172b : side < 0 ? 0xef690c : i < 3 ? 0xff9421 : i > 6 ? 0xff981e : 0xffca00;
        const l = bill.vertex(
          v(w * Math.cos(a), base + side * h * Math.sin(a) * (side > 0 ? 1 : 0.621), z),
          color,
        );
        if (i && j) {
          if (side > 0) bill.quad(l - 11, l - 10, l, l - 1);
          else bill.quad(l - 11, l - 1, l, l - 10);
        }
      }
    }
  const head = bill.finish(bird, ws.gloss, 'Tangerine bill');
  head.position.y = 1.171;
  bird.rotation.y = 0.95;
  ws.detail(bird, p, 43);
  ws.ticks.push(({ time }) => {
    if (!bird.visible) return;
    head.rotation.y = 0.357 * Math.sin(time * 1.982) + 0.13;
    head.rotation.x = 0.16 * Math.sin(time * 2.78) * Math.sin(time * 0.752);
    bird.position.y = p.y + 0.14 * smooth(0.962, 1, Math.cos(time * 2.113));
  });
}

/** Curved forked branch and woven runner. Local +X reaches toward the trail. */
function perch(ws: Workshop, point: Point, angle: number, crown = false) {
  const bark = new Clay(),
    foliage = new Clay();
  const limb = ws.add('Kapok perch', point);
  limb.rotation.y = angle;
  const root = v(-5.177, -1.64, -0.88),
    elbow = v(-2.871, -0.544, -0.357);
  const russet = 0x583621,
    lichen = 0x628819;
  bark.pipe(
    [
      root,
      v(-4.433, -1.173, -0.549),
      elbow,
      v(-1.937, -0.659, -0.114),
      v(-0.719, -0.364, -0.138),
      v(0, -0.208),
      v(0.734, -0.357, 0.238),
      v(1.566, -0.193, 0.17),
    ],
    [0.771, 0.644, 0.413, 0.366, 0.278, 0.262, 0.177, 0.069],
    russet,
    F.Bark,
    8,
  );
  bark.pipe(
    [
      elbow,
      offset(elbow, 0.249, 0.892, -0.652),
      offset(elbow, 0.263, 1.513, -0.69),
      offset(elbow, 0.831, 2.139, -0.868),
    ],
    [0.273, 0.202, 0.129, 0.033],
    russet,
    F.Bark,
    7,
  );
  if (!crown) {
    bark.pipe(
      [
        v(-3.119, -5.844, -0.182),
        v(-3.327, -2.546, -0.113),
        v(-3.433, -1.49, -0.24),
        elbow,
        v(-2.869, 0.281, -0.777),
        v(-2.991, 1.358, -0.735),
      ],
      [0.628, 0.561, 0.537, 0.379, 0.297, 0.226],
      russet,
      F.Bark,
      8,
    );
  }
  const leaf = (p: Point, a: number, s: number) =>
    blade(foliage, p, a, s, s * 0.339, s * 0.622, s * 0.682, 0x83c71c, 6, 0.153);
  for (let i = 0; i < 8; i++) {
    leaf(v(1.431, -0.221, 0.197), i * 2.398, 0.52 + 0.146 * (i % 3));
    leaf(offset(elbow, 0.827, 2.077, -0.877), i * 2.398, 0.793 + 0.252 * (i % 3));
    if (crown) leaf(offset(root, 0.734, 1.764, -0.37), i * 2.398, 2.58 - 0.249 * (i % 5));
  }
  for (let j = 0; j < 4; j++) {
    const path = [];
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const p = v(
        lerp(-3.56, -0.106, t) + 0.54 * j,
        -0.641 + t * 0.43 - 4 * t * (1 - t) * (2.441 - 0.313 * j),
        -0.11 + 0.357 * Math.sin(3 * t + j),
      );
      path.push(p);
    }
    vine(foliage, path, j === 0 ? 0.058 : 0.035, lichen);
  }
  bark.finish(limb, ws.matte, 'Fork above the pool');
  foliage.finish(limb, ws.leaves, 'Trailing vines');
  ws.cut(limb, offset(point, -1.38, -0.81), 3.37);
  return limb;
}

function residents(ws: Workshop) {
  const crab = makeCrab(),
    monkey = makeMonkey(),
    croc = makeCrocodile(),
    dolphin = makeDolphin();
  const visitors = [crab, monkey, croc, dolphin];
  const land = v(16.6, 1.804, 15.76);
  crab.root.position.copy(land);
  crab.root.rotation.y = -0.178;
  crab.root.scale.setScalar(1.092);
  const ledge = new Clay(),
    occ = new Clay();
  const rand = new Sequence(73628);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.398,
      r = i < 7 ? 1.213 : 2.239;
    const p = radial(land, a, r, -0.196);
    const w = i < 7 ? 1.571 : rand.between(0.61, 0.986);
    ledge.body(
      p,
      [
        [-0.847, w * 0.77, w * 0.748, 0.319],
        [-0.183, w, w * 0.84, 0.704],
        [0.119, w * 0.84, w * 0.68],
        [i < 7 ? 0.198 : 0.124, w * 0.537, w * 0.51],
      ],
      rand.pick([0xa28b77, 0xa78368, 0xae947e, 0x928784, 0xcbb99a]),
      F.Basalt,
      6,
      a,
    );
  }
  shadow(occ, offset(land, 0, 0.037), 2.76, 1.502);
  occ.finish(ws.root, ws.contact, 'Crab shade', false, false);
  ledge.finish(ws.root, ws.matte, 'Crab rock');
  ws.terrain.shade(land.x, land.z, 3.631, 0.691);
  const branch = v(29.127, 7.376, 4.67);
  const arm = perch(ws, branch, PI - 0.298);
  monkey.root.position.copy(branch);
  monkey.root.rotation.y = -0.273;
  const toucanPerch = v(-5.646, 12.67, -3.329);
  perch(ws, toucanPerch, 0.377, true);
  toucan(ws, toucanPerch);
  for (const actor of visitors) ws.root.add(actor.root);
  const monkeyStand = ws.cut(ws.add('Branch cutaway'), offset(branch, 0, 1.27), 1.473);
  monkeyStand.add(monkey.root);
  const spout = stream(ws, 'The dolphin breaches', {
    center: v(0.086, 0.124, 10.748),
    spread: v(0.611, 0.16, 0.124),
    count: 25,
    velocity: v(0.241, 3.11, 0.192),
    vary: v(1.653, 1.741, 1.013),
    acceleration: v(0, -9.771, 0),
    seconds: [0.629, 0.861],
    radius: [0.047, 0.174],
    growth: -0.278,
    color: 0xe0fffe,
    end: 0x89efff,
    seed: 9198,
  });
  ws.ticks.push(({ time, camera, event, overview }) => {
    const eye = camera.position;
    const t = time;
    crab.root.visible = event !== 25 && (overview || eye.distanceToSquared(land) < 2497);
    if (crab.root.visible) crab.pose(t);
    monkey.root.visible = arm.visible && event !== 28 && eye.distanceToSquared(branch) < 1543;
    if (monkey.root.visible) monkey.pose(t * 0.946, 0.129);
    const a = 0.423 * t;
    croc.root.position.set(-1.912 + 2.96 * Math.sin(a), -0.231, 3.861 + 2.729 * Math.cos(a));
    croc.root.rotation.y = PI * 0.5 + a;
    croc.root.visible = eye.distanceToSquared(croc.root.position) < 1271;
    if (croc.root.visible) croc.pose(t * 0.84, 0.07 + 0.17 * Math.sin(t) ** 4);
    const phase = (t + 1.83) % 8.4;
    const angle = (TAU * phase) / 8.4;
    const u = (phase - 2.1) / 0.946;
    const height = 2.047 * (1 - u * u);
    dolphin.root.position.set(
      -0.473 - 4.217 * Math.cos(angle),
      Math.max(-0.528, height),
      9.276 + 1.074 * Math.sin(angle),
    );
    dolphin.root.rotation.set(
      0.672 * smooth(1.329, 0.857, Math.abs(u)) * u,
      Math.atan2(4.217 * Math.sin(angle), 1.074 * Math.cos(angle)),
      0.081 * Math.sin(angle),
      'YXZ',
    );
    dolphin.root.visible = event !== 8 && eye.distanceToSquared(dolphin.root.position) < 1882;
    spout.visible = dolphin.root.visible && Math.abs(u) < 1.36;
    if (dolphin.root.visible) {
      dolphin.pose(t, 0.17);
      spout.position.set(dolphin.root.position.x, 0, dolphin.root.position.z - 10.748);
      spout.material.uniforms.opacity.value =
        smooth(0.421, 0.98, Math.abs(u)) * smooth(1.363, 1.13, Math.abs(u));
    }
  });
}

/** Banked wings are actual ribbons, instanced and flexed around the shoulders. */
function gulls(ws: Workshop) {
  const d = new Clay();
  d.body(
    v(),
    [
      [-0.094, 0.074, 0.231],
      [0, 0.13, 0.366],
      [0.117, 0.076, 0.241],
    ],
    0xfff9e7,
    0,
    7,
  );
  d.oval(v(0, 0.103, 0.293), 0.106, 0.116, 0.101, 0xfffcee, 0, 6, 3);
  d.post(v(0, 0.114, 0.374), v(0, 0.083, 0.521), 0.053, 0xff9115, 0, 5, 0.006);
  for (const k of [-1, 1]) {
    const joints = [
      [0.078, 0.027, -0.186, 0.112],
      [0.391, 0.24, -0.142, 0.18],
      [0.621, 0.307, -0.102, 0.119],
      [0.882, 0.231, -0.141, 0.014],
      [1.014, 0.105, -0.231, -0.156],
    ];
    for (const [j, [x, y, z1, z2]] of joints.entries()) {
      const c = j === 4 ? 0x22263c : 0xfffef5;
      const i = d.vertex(v(x * k, y, z1), c);
      d.vertex(v(x * k, y + 0.04, z2), c);
      if (j) d.quad(i - 2, i - 1, i + 1, i);
    }
    d.sheet(
      v(0.06 * k, 0.061, -0.17),
      v(-0.09 * k, 0.068, -0.18),
      v(-0.01 * k, 0.074, -0.484),
      v(0.191 * k, 0.081, -0.546),
      0xfff4e5,
    );
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.beatTime = ws.clock;
    shader.vertexShader =
      'uniform float beatTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position;float a=sin(beatTime*4.48+instanceMatrix[3].z);transformed.y+=a*max(0.,abs(position.x)-.107)*.332;',
      );
  };
  const qty = 14;
  const flock = new T.InstancedMesh(d.geometry(), material, qty);
  flock.frustumCulled = false;
  flock.name = 'Kittiwakes';
  ws.root.add(flock);
  const o = new T.Object3D();
  ws.ticks.push(({ time: t, overview }) => {
    const n = overview ? qty : 9;
    for (let i = 0; i < n; i++) {
      const a = t * 0.092 + i * 0.147 + Math.floor(i / 3) * 1.273;
      const r = 56 + i * 1.124;
      o.position.set(
        Math.sin(a) * r,
        8 + 5.517 * (i % 3) + 1.56 * Math.sin(t * 0.524 + 3.633 * i),
        -8.372 + Math.cos(a) * (0.67 * r),
      );
      o.rotation.set(0.033, -a + PI * 0.5, 0.16 + 0.067 * Math.sin(t * 0.77 + i), 'YXZ');
      o.scale.setScalar(0.891 + 0.391 * (i % 3));
      o.updateMatrix();
      flock.setMatrixAt(i, o.matrix);
    }
    flock.count = n;
    flock.instanceMatrix.needsUpdate = true;
  });
}

export function fauna(ws: Workshop) {
  residents(ws);
  gulls(ws);
}
