// A stepped, continuous bowl. The seated fans and their folding chairs
// are instanced by section so the eye-level camera can cull the other side.
import { T, Batch, TAU, pigment, sequence } from './engine.js?v=kyudo20261227';

export function hallFloor() {
  const random = sequence(610);
  const map = pigment(1536, 1200, (c, w, h) => {
    c.fillStyle = '#789f9e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 92; i++) {
      c.fillStyle = i % 2 ? '#0d5d6607' : '#ecf9eb0b';
      c.fillRect(0, (i * h) / 92, w, h / 92);
      c.fillStyle = '#2347461a';
      c.fillRect(0, (i * h) / 92, w, 0.62);
    }
    for (let i = 0; i < 4600; i++) {
      c.fillStyle = i % 2 ? '#45756b0c' : '#baf0ef11';
      c.fillRect(random() * w, random() * h, 5 + random() * 63, random() * 1.8);
    }
    const light = c.createRadialGradient(w * 0.5, h * 0.52, 22, w * 0.5, h * 0.52, 644);
    light.addColorStop(0, '#c0ece124');
    light.addColorStop(0.54, '#daece319');
    light.addColorStop(0.91, '#133c5d83');
    light.addColorStop(1, '#112642aa');
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    // Fixed pools of light beneath the truss and contact on the podium.
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        const x = 350 + i * 167,
          y = 368 + j * 127;
        const beam = c.createRadialGradient(x, y, 8, x, y, 86);
        beam.addColorStop(0, '#c9f4ff2a');
        beam.addColorStop(1, '#e3ffff00');
        c.fillStyle = beam;
        c.fillRect(x - 87, y - 87, 174, 174);
      }
    c.shadowColor = '#1334449d';
    c.shadowBlur = 18;
    c.fillStyle = '#315360';
    c.fillRect(w * 0.19, h * 0.614, w * 0.62, h * 0.059);
    c.fillRect(w * 0.182, h * 0.286, w * 0.636, h * 0.013);
    c.shadowBlur = 5;
    c.fillStyle = '#30424c88';
    // Same metre-to-atlas transform as the 90 x 82 m floor sheet.
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 36; i++) {
        const x = w * (0.5 + (-26.3 + 1.5 * i) / 90);
        const y = h * (0.5 + (15.8 + 1.25 * row) / 82);
        c.fillRect(x - 4, y - 3, 9, 7);
      }
    for (const x of [-10, 10]) c.fillRect(w * (0.5 + (x - 2.29) / 90), h * (0.5 + 17.69 / 82), 79, 16);
  });
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

function strip(b, tier, front, top, color) {
  const p = [],
    idx = [],
    steps = 112;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    for (const [delta, y] of [front, top]) {
      const r = delta + tier * 3.2;
      p.push(Math.cos(a) * (35 + r), y + tier * 3.1, -12 + Math.sin(a) * (28 + r));
    }
    if (!i) continue;
    const j = 2 * (i - 1);
    idx.push(j, j + 2, j + 1, j + 2, j + 3, j + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  b.add(geo, color);
}

function fan() {
  const b = new Batch();
  // Shoulder yoke, neck and a short fringe, in local seat coordinates.
  b.space([0, 0.052, 0], [0.098, 0, 0], [1, 1, 0.69]);
  b.lathe(
    0x8b9eae,
    [0, 0, 0],
    [
      [0.164, 0.006],
      [0.168, 0.205],
      [0.19, 0.412],
      [0.153, 0.491],
      [0.07, 0.523],
    ],
    8,
  );
  b.space();
  b.lathe(
    0xdca582,
    [0, 0.55, 0.056],
    [
      [0.056, 0],
      [0.058, 0.069],
      [0.094, 0.103],
      [0.101, 0.178],
      [0.082, 0.202],
    ],
    7,
  );
  b.lathe(
    0x333343,
    [0, 0.673, 0.047],
    [
      [0.102, 0],
      [0.119, 0.06],
      [0.08, 0.113],
      [0, 0.13],
    ],
    7,
  );
  b.tube(
    0xe9e2d4,
    [
      [-0.07, 0.566, 0.067],
      [0, 0.498, 0.157],
      [0.07, 0.566, 0.067],
    ],
    0.014,
    4,
    3,
  );
  for (const s of [-1, 1]) {
    b.tube(
      0x283145,
      [
        [s * 0.104, 0.12, -0.094],
        [s * 0.115, 0.083, 0.284],
        [s * 0.122, 0.045, 0.365],
        [s * 0.126, -0.27, 0.37],
        [s * 0.125, -0.32, 0.46],
      ],
      0.071,
      5,
      5,
    );
    b.tube(
      0x8194ae,
      [
        [s * 0.131, 0.489, 0.059],
        [s * 0.2, 0.372, 0.089],
        [s * 0.212, 0.232, 0.163],
        [s * 0.08, 0.203, 0.31],
      ],
      0.056,
      5,
      4,
    );
    b.lathe(
      0xf2bf88,
      [s * 0.066, 0.183, 0.315],
      [
        [0.033, 0],
        [0.042, 0.046],
        [0.019, 0.062],
      ],
      5,
    );
  }
  return b.geometry();
}
function seats() {
  const b = new Batch();
  b.box(0x355371, [0, 0.005, 0], [0.542, 0.092, 0.505]);
  b.box(0x476682, [0, 0.25, -0.222], [0.536, 0.47, 0.082], [-0.14, 0, 0]);
  b.box(0x222e45, [0, -0.204, -0.085], [0.107, 0.37, 0.133]);
  b.box(0x4c5e6c, [0, -0.407, 0], [0.355, 0.043, 0.42]);
  return b.geometry();
}
export function gallery(g, trim, signs, soft) {
  const random = sequence(304);
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
  const terrain = new Batch();
  const person = fan(),
    chair = seats(),
    start = new T.Object3D();
  const sectionCount = 15;
  const pieces = Array.from({ length: sectionCount }, () => ({ people: [], chairs: [] }));
  const outfit = [0xb7d4e2, 0xeab9ae, 0xffdfa2, 0xc8c0dc, 0xe9e5da, 0xf1eedf];
  const at = (r, a, y) => [(35 + r) * Math.cos(a), y, -12 + (28 + r) * Math.sin(a)];
  for (let tier = 0; tier < 2; tier++) {
    const y0 = 3.1 * tier,
      r0 = tier * 3.2;
    // Kick plate, coloured balcony band, bright lip and rail.
    strip(terrain, tier, [0, -0.109], [0, 0.25], 0x334559);
    strip(terrain, tier, [0, 0.25], [0, 1.405], tier ? 0x516985 : 0x49617c);
    strip(terrain, tier, [0, 1.405], [0, 1.598], 0xd8c197);
    strip(terrain, tier, [0, 1.598], [0.16, 1.598], 0xdfdfce);
    strip(terrain, tier, [0.16, 1.598], [0.16, 0.694], 0x354457);
    strip(terrain, tier, [0.16, 0.694], [0.25, 0.694], 0x394758);
    strip(terrain, tier, [0.049, 2.064], [0.049, 2.108], 0xb5c4c9);
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU;
      trim.box(0x93a5ad, at(r0 + 0.06, a, 1.827 + y0), [0.032, 0.52, 0.032]);
    }
    for (let row = 0; row < 3; row++) {
      const deck = 0.694 + row * 0.44,
        r = 0.25 + row * 0.91;
      strip(terrain, tier, [r, deck], [r + 0.91, deck], 0x98a6b3);
      strip(terrain, tier, [r + 0.91, deck], [r + 0.91, deck + 0.44], 0x324867);
      const count = 90;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        const part = pieces[Math.floor((i * sectionCount) / count)];
        // Leave aisles free between groups. Seats are bolted to each step.
        if (i % 9 === 8) continue;
        for (const side of [-1, 1]) {
          const angle = a + 0.009 * side;
          const [x, y, z] = at(r0 + r + 0.538, angle, y0 + deck + 0.428);
          const turn = Math.atan2(-x, -z - 12);
          part.chairs.push({ x, y, z, turn, scale: 1 });
          const occupancy = soft ? 0.19 : 0.36;
          if (random() < occupancy) {
            part.people.push({
              x,
              y,
              z,
              turn: turn + (random() - 0.5) * 0.22,
              scale: 0.88 + random() * 0.21,
              color: outfit[Math.floor(random() * outfit.length)],
            });
          }
        }
      }
    }
    strip(terrain, tier, [2.98, 2.014], [3.2, 2.014], 0x536379);
    strip(terrain, tier, [3.2, 2.014], [3.2, tier ? 3.9 : 3.01], 0x263955);
    if (tier) continue;
    for (let i = 0; i < 12; i++) {
      const a = (TAU * (i + 0.4)) / 12,
        [x, y, z] = at(-0.097, a, 0.884);
      signs.push([
        '選手権　' + String(i + 1).padStart(2, '0'),
        3.41,
        0.81,
        x,
        y,
        z,
        '#eae7d5',
        '#334d6a',
        Math.atan2(-x, -z - 12),
      ]);
    }
  }
  terrain.mesh(g, new T.MeshStandardMaterial({ roughness: 0.81, side: T.DoubleSide })).name =
    'gallery-risers';
  for (const part of pieces) {
    for (const [geo, data] of [
      [person, part.people],
      [chair, part.chairs],
    ]) {
      if (!data.length) continue;
      const mesh = new T.InstancedMesh(geo, cloth, data.length);
      mesh.name = geo === person ? 'stands-audience' : 'stands-seats';
      data.forEach(({ x, y, z, scale, turn, color }, i) => {
        start.position.set(x, y, z);
        start.rotation.y = turn;
        start.scale.set(1, scale, 1);
        start.updateMatrix();
        mesh.setMatrixAt(i, start.matrix);
        if (color) mesh.setColorAt(i, new T.Color(color));
      });
      mesh.computeBoundingSphere();
      g.add(mesh);
    }
  }
}
