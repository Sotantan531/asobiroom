// Ink ridges, flowering cherries or autumn maple. All artwork is generated
// locally, once per venue. Only the few windborne petals move during a shot.
import { T, Batch, TAU, pigment, sequence, surface } from './engine.js?v=20261220';

function oval(c, x, y, a, b) {
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, TAU);
  c.fill();
}
function horizon(autumn) {
  const random = sequence(autumn ? 242 : 812);
  return pigment(2048, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, 450);
    for (const [k, col] of autumn
      ? [
          [0, '#486283'],
          [0.41, '#88819c'],
          [0.68, '#ec9c83'],
          [0.85, '#ffce82'],
          [1, '#ffedb3'],
        ]
      : [
          [0, '#608cab'],
          [0.36, '#93cddc'],
          [0.61, '#bfe4e4'],
          [0.8, '#fbefda'],
          [1, '#fff2d8'],
        ])
      sky.addColorStop(k, col);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const sx = autumn ? 1108 : 950,
      sy = autumn ? 322 : 287;
    const glow = c.createRadialGradient(sx, sy, 0, sx, sy, 230);
    glow.addColorStop(0, '#fffad5');
    glow.addColorStop(0.24, '#ffe7b2b5');
    glow.addColorStop(1, '#fffbd000');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff8d9';
    oval(c, sx, sy, 23, 32);
    for (let i = 0; i < 39; i++) {
      const x = random() * w,
        y = 128 + random() * 199;
      c.fillStyle = autumn ? '#fff5cb35' : '#fffdf767';
      for (let j = 0; j < 17; j++) {
        const vx = random() - 0.5;
        oval(c, x + vx * 155, y + (random() - 0.5) * 10 + vx * 6, 9 + random() * 36, 1 + random() * 4);
      }
    }
    for (let l = 0; l < 4; l++) {
      const color = (
        autumn ? ['#dd9580', '#bf7777', '#8e6270', '#564c67'] : ['#9dbac2', '#89abae', '#719b99', '#557f77']
      )[l];
      const wash = c.createLinearGradient(0, 253, 0, 442);
      wash.addColorStop(0, color);
      wash.addColorStop(1, autumn ? '#ffdba1' : '#d4e6cb');
      c.fillStyle = wash;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x++) {
        const a = (x / w) * TAU;
        const y =
          296 +
          l * 31 +
          (32 - l * 3) * Math.cos(8 * a + l * 21) +
          9 * Math.cos(16 * a + l * 11) +
          Math.sin(47 * a - l) * 4 +
          Math.sin(159 * a) * 1.7 +
          random() * 2;
        c.lineTo(x, y);
      }
      c.lineTo(w, h);
      c.fill();
      c.fillStyle = '#fffde345';
      for (let j = 0; j < 34; j++)
        oval(c, random() * w, 332 + l * 25 + random() * 19, random() * 120, random() * 2);
    }
    // Jagged lateral sprays and a wash of morning mist between ridges.
    // Keep each tree continuous across the cylindrical texture seam.
    const forest = autumn ? ['#85555e', '#71464c', '#553641'] : ['#728e85', '#496e65', '#315656'];
    for (let row = 0; row < 3; row++) {
      c.fillStyle = forest[row];
      c.fillRect(0, 432 + row * 18, w, 80);
      c.beginPath();
      for (let i = 0; i < 172; i++) {
        const x = ((i + random()) * w) / 172,
          base = 444 + row * 16;
        const y = 372 + row * 23 + Math.sin(((TAU * x) / w) * 7 + row) * 9 + random() * 26;
        const size = 6 + random() * 14;
        for (const offset of [0, x < 24 ? w : x > w - 24 ? -w : null]) {
          if (offset === null) continue;
          const cx = x + offset;
          c.moveTo(cx, y);
          for (const side of [1, -1]) {
            for (let n = 1; n <= 10; n++) {
              const f = side === 1 ? n / 10 : (11 - n) / 10;
              const bx = cx + side * size * Math.sqrt(f) * (0.79 + 0.35 * random()),
                by = y + (base - y) * f;
              c.lineTo(bx - side * size * 0.35, by - side * 5);
              c.lineTo(bx, by - 2);
              c.lineTo(bx - side * 1.3, by + 1);
              c.lineTo(bx + side * 1.7, by + 3);
              c.lineTo(bx - side * size * 0.42, by + side * 2);
            }
          }
          c.closePath();
        }
      }
      c.fill();
      const haze = c.createLinearGradient(0, 371 + row * 25, 0, 470);
      haze.addColorStop(0, '#ffeace00');
      haze.addColorStop(1, autumn ? '#ffa66470' : '#ecf3d694');
      c.fillStyle = haze;
      c.fillRect(0, 350, w, 162);
    }
  });
}

// Boughs are tapered sweeps. Place groups of leaves across several depth
// planes, with one alpha-tested atlas per garden instead of blended spheres.
function crownTexture(autumn) {
  const random = sequence(autumn ? 924 : 302);
  return pigment(256, 192, (c, w, h) => {
    const colors = autumn
      ? ['#94323a', '#c24226', '#e2582b', '#f48031', '#f19235', '#ffc14a', '#ffe491']
      : ['#9e6061', '#cf8793', '#e995a5', '#f3acb4', '#ffc7cb', '#ffdcda', '#fff2ec'];
    for (let j = 0; j < 50; j++) {
      const t = random() * TAU,
        r = Math.sqrt(random()),
        cx = w * 0.5 + r * w * 0.357 * Math.cos(t),
        cy = h * 0.52 + r * h * 0.307 * Math.sin(t);
      for (let k = 0; k < 90; k++) {
        const theta = random() * TAU,
          d = Math.sqrt(random()),
          x = cx + d * 30 * Math.cos(theta),
          y = cy + d * 24 * Math.sin(theta);
        const light = (cy - y) / 32 + random() * 0.66 + 0.54 - (y / h) * 0.48;
        c.fillStyle = colors[Math.max(0, Math.min(6, Math.floor(light * 6)))];
        if (k < 48) oval(c, x, y, 3 + random() * 4, 2 + random() * 3.5);
        else c.fillRect(x, y, 1 + random() * 3, 1 + random() * 3);
      }
    }
    for (let i = 0; i < 200; i++) {
      c.fillStyle = colors[3 + (i % 4)];
      oval(c, random() * w, random() * h, 0.6 + random(), 0.4 + random() * 1.8);
    }
  });
}
function orchard(scene, wood, autumn, soft) {
  const random = sequence(68);
  const leaves = new Batch(),
    sheet = new T.PlaneGeometry(1, 1);
  const tree = (x, z, h) => {
    const f = h / 6.8;
    const yaw = random() * TAU;
    wood.space([x, -0.12, z], [0, yaw, 0], [f, f, f]);
    const bark = autumn ? 0x512c2b : 0x483238;
    wood.tube(
      bark,
      [
        [0, -0.1, 0],
        [0.22, 1, 0],
        [0.04, 2.4, -0.11],
        [-0.36, 3.4, 0.15],
      ],
      0.224,
      6,
      6,
    );
    for (let i = 0; i < (soft ? 5 : 9); i++) {
      const angle = i * 2.4 + yaw,
        spread = 1.25 + random() * 1.7;
      const px = spread * Math.sin(angle),
        pz = spread * Math.cos(angle);
      const y = 3.5 + (3.6 - spread) * 1.17 + random();
      const tip = [
        [0.085, 2.14 + random(), 0],
        [-0.14 + 0.27 * px, 3.3 + 0.2 * (y - 4), 0.33 * pz],
        [0.78 * px, 3.6 + 0.44 * (y - 4), 0.7 * pz],
        [px, y, pz],
      ];
      wood.tube(i % 2 ? bark : 0x654440, tip, 0.097, 5, 4);
      if (!soft) {
        const fork = [1.05 * px + 0.62, 0.94 * y, pz - 0.3];
        const mid = tip[1].map((value, k) => (value + fork[k]) * 0.5);
        mid[1] -= 0.09;
        wood.tube(0x593c36, [tip[1], mid, fork], 0.051, 4, 4);
      }
      const lx = x + f * (Math.cos(yaw) * px + Math.sin(yaw) * pz),
        lz = z + f * (-Math.sin(yaw) * px + Math.cos(yaw) * pz);
      leaves.add(
        sheet,
        i % 3 ? 0xffffff : 0xc8c8ce,
        [lx, y * f - 0.1, lz],
        [0.03 + random() * 0.43, Math.atan2(-x, -15 - z) + random() * 0.6 - 0.3, random() * 0.54 - 0.27],
        [f * (4 + random() * 1.25), f * (2.8 + random() * 0.73), 1],
      );
    }
  };
  for (const s of [-1, 1]) {
    for (let z = 5; z >= -37; z -= 6.71) tree(s * (16 + random() * 1.35), z, 5.1 + random() * 4.71);
    for (const x of [1.9, 8.6, 14.3]) tree(s * x, -35 - random() * 3, 5.2 + random() * 3.2);
  }
  const blossom = leaves.mesh(
    scene,
    new T.MeshBasicMaterial({ map: crownTexture(autumn), alphaTest: 0.49, toneMapped: false, side: T.DoubleSide }),
  );
  blossom.name = autumn ? 'momiji' : 'sakura';
  blossom.userData.canopy = true;
  wood.space();
}
function field(autumn) {
  const random = sequence(543);
  return pigment(1024, 1024, (c, w, h) => {
    const wash = c.createLinearGradient(0, 0, 0, h);
    const colors = autumn
      ? ['#867048', '#d8a95a', '#bd8d43', '#635537']
      : ['#587e51', '#abc960', '#a9be58', '#42694a'];
    [0, 0.27, 0.71, 1].forEach((k, i) => wash.addColorStop(k, colors[i]));
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 72000; i++) {
      const x = random() * w,
        y = random() * h;
      c.fillStyle = i % 3 === 2 ? '#103d303b' : '#fff9a232';
      c.fillRect(x, y, random() * 3, random() * 3);
    }
    for (const s of [0, 1])
      for (let j = 0; j < 24; j++) {
        const x = s * w + (random() - 0.5) * 172,
          y = random() * h;
        c.fillStyle = autumn ? '#39273927' : '#0a493628';
        oval(c, x, y, 158, 97);
        for (let i = 0; i < 26; i++)
          oval(c, x + random() * 350 - 175, y + random() * 148 - 74, random() * 24, random() * 20);
      }
    for (let i = 0; i < 980; i++) {
      c.fillStyle = (autumn ? ['#e87539', '#edbd68', '#a4432d'] : ['#f7d5b4', '#ffc9df', '#ffe1be'])[i % 3];
      const x = i % 2 ? w : 0;
      oval(c, x + (random() - 0.5) * random() * w, random() * h, 1 + random() * 1.5, 0.65 + random() * 1.2);
    }
  });
}

function lantern(b, x, z) {
  b.space([x, -0.1, z]);
  b.lathe(
    0x687272,
    [0, 0, 0],
    [
      [0.3, 0],
      [0.298, 0.12],
      [0.19, 0.21],
      [0.17, 0.26],
      [0.103, 0.3],
      [0.091, 0.78],
      [0.15, 0.83],
      [0.27, 0.88],
      [0.32, 0.965],
      [0, 0.97],
    ],
    8,
  );
  b.box(0xffce87, [0, 1.16, 0], [0.33, 0.43, 0.33]);
  for (const s of [-1, 1])
    for (const v of [-1, 1]) b.box(0x525653, [s * 0.165, 1.165, v * 0.165], [0.046, 0.42, 0.046]);
  b.lathe(
    0x46494a,
    [0, 1.367, 0],
    [
      [0, 0],
      [0.45, 0],
      [0.455, 0.043],
      [0.22, 0.111],
      [0.14, 0.22],
      [0, 0.232],
    ],
    6,
  );
  b.lathe(
    0xb69764,
    [0, 1.59, 0],
    [
      [0.075, 0],
      [0.1, 0.08],
      [0.06, 0.12],
      [0, 0.205],
    ],
    8,
  );
  b.space();
}
function gate(b) {
  b.space([-1, 0.06, -39], [0, -0.02, 0]);
  for (const s of [-1, 1]) {
    b.lathe(
      0xbe4126,
      [s * 3.84, 0, 0],
      [
        [0.43, 0],
        [0.33, 8.9],
        [0, 8.9],
      ],
      16,
      [0, 0, 0.032 * s],
    );
    b.lathe(
      0x242439,
      [s * 3.84, 0, 0],
      [
        [0.58, 0],
        [0.58, 0.23],
        [0.51, 0.3],
        [0.46, 2.03],
        [0.48, 2.1],
        [0.43, 2.22],
      ],
      12,
      [0, 0, 0.032 * s],
    );
    b.box(0xd9a752, [s * 4.04, 6.5, 0], [0.1, 0.9, 0.42]);
  }
  b.box(0xd64a28, [0, 6.72, 0], [10.5, 0.52, 0.55]);
  b.box(0xcb3e25, [0, 8.41, 0], [11.66, 0.54, 0.74]);
  b.box(0x9c3923, [0, 7.6, 0], [0.84, 1.44, 0.37]);
  b.box(0x2d3740, [0, 7.6, 0.24], [0.62, 1.13, 0.13]);
  for (const h of [8.81, 9.05])
    b.tube(
      h > 9 ? 0x252736 : 0xd4472e,
      [
        [-6.4, h + 0.46, 0],
        [-4, h + 0.085, 0],
        [0, h - 0.015, 0],
        [4, h + 0.085, 0],
        [6.4, h + 0.46, 0],
      ],
      0.324,
      8,
      18,
    );
  b.space();
}
export function plantGarden(scene, b, autumn, soft) {
  const sky = surface(
    scene,
    new T.CylinderGeometry(53, 53, 61, 72, 1, true),
    new T.MeshBasicMaterial({ map: horizon(autumn), side: T.BackSide, fog: false, toneMapped: false }),
    [0, 22.5, -11],
  );
  sky.name = 'ridge';
  sky.userData.backdrop = true;
  const grass = surface(
    scene,
    new T.PlaneGeometry(34, 26, 8, 8),
    new T.MeshBasicMaterial({ map: field(autumn), toneMapped: false }),
    [0, -0.115, -15.12],
    [-Math.PI / 2, 0, 0],
  );
  grass.name = 'moss';
  b.box(0x71725a, [0, -0.29, -14], [68, 0.12, 57]);
  const random = sequence(80),
    stone = new T.IcosahedronGeometry(1, 0);
  if (autumn) gate(b);
  for (const s of [-1, 1]) {
    // A gravel margin and a timber screen along the two non-shooting sides.
    b.box(autumn ? 0xb7a38d : 0xbebbb0, [s * 13.4, -0.118, -15.5], [2.4, 0.043, 27]);
    b.box(0x604f41, [s * 14.5, 0.57, -14.5], [0.16, 1.35, 33]);
    for (let i = 0; i < 45; i++) {
      const z = -31 + i * 0.72;
      b.box(i % 3 ? 0x92765e : 0x75594b, [s * 14.39, 0.66, z], [0.102, 1.4, 0.53]);
      if (!soft || i % 3 === 0)
        for (let j = 0; j < 3; j++)
          b.add(
            stone,
            0xb9b5a5,
            [s * (12 + random() * 1.7), -0.083, z + random()],
            [random(), 0, 0],
            [0.041, 0.035, 0.09],
          );
    }
    for (const y of [0.26, 1.1, 1.4]) b.box(0x3e3c38, [s * 14.35, y, -14.5], [0.27, 0.093, 33.14]);
    if (autumn) for (const z of [-4, -10, -17, -24]) lantern(b, s * 12.96, z);
  }
  orchard(scene, b, autumn, soft);
}
