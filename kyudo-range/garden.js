// Ink ridges, flowering cherries or autumn maple. All artwork is generated
// locally, once per venue. Only the few windborne petals move during a shot.
import { T, Batch, TAU, pigment, sequence, surface, smooth } from './engine.js?v=kyudo20261227';

import { noise, raisedTexture } from './relief.js?v=kyudo20261227';

function oval(c, x, y, a, b) {
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, TAU);
  c.fill();
}
export function horizon(autumn, summer = false) {
  const random = sequence(autumn ? 242 : 812);
  return pigment(2048, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, 450);
    for (const [k, col] of summer
      ? [[0, '#3076b6'], [0.53, '#71b9df'], [0.76, '#beebf1'], [1, '#f7efc8']]
      : autumn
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
    if (summer) {
      // Banks of summer cloud over the ridges. A darkened underside
      // keeps the sunlit scallops distinct from the mist on the horizon.
      for (const [x, y, size] of [[122,261,44], [549,310,55], [833,235,37], [1100,254,57],
        [1214,275,42], [1540,283,54], [1810,204,49]]) {
        for (let i = 0; i < 48; ++i) {
          const t = random() * 2 - 1;
          const h = size * (1 - t*t);
          const r = 5 + random() * h * 0.41;
          const cy = y - random() * h + 3;
          const cloud = c.createLinearGradient(0, cy - r, 0, cy + r);
          cloud.addColorStop(0, '#fffdf5e0');
          cloud.addColorStop(0.75, '#e5f5fb73');
          cloud.addColorStop(1, '#bddfea3c');
          c.fillStyle = cloud;
          oval(c, x + 1.66 * size * t, cy, r * 1.42, r);
        }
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
function crownTexture(autumn, summer) {
  const random = sequence(autumn ? 924 : 302);
  return pigment(256, 192, (c, w, h) => {
    const colors = summer
      ? ['#174438', '#2d6245', '#3e774c', '#58893e', '#75a344', '#95bd56', '#cbdb71']
      : autumn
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
function branch(batch, bark, points, thickness, sides, steps, taper = 0.91) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, steps, thickness, sides);
  const p = geo.attributes.position;
  const v = new T.Vector3();
  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const centre = curve.getPointAt(t);
    const k = taper * t ** 1.45;
    for (let col = 0; col <= sides; col++) {
      const i = row * (sides + 1) + col;
      v.fromBufferAttribute(p, i).lerp(centre, k);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  batch.add(geo, bark);
}

export function orchard(scene, autumn, soft, summer = false) {
  const random = sequence(68);
  let leaves, wood;
  const material = new T.MeshStandardMaterial({ roughness: 0.88 });
  const foliage = new T.MeshBasicMaterial({
    map: crownTexture(autumn, summer),
    alphaTest: 0.49,
    toneMapped: false,
    side: T.DoubleSide,
  });
  // Curve each cluster around its supporting branch. Flat leaves viewed
  // across the line become a sliver in the high spectator camera.
  const sheet = new T.PlaneGeometry(1, 1, soft ? 2 : 4, soft ? 2 : 3);
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setZ(i, 0.36 - 1.47 * x * x - 1.18 * y * y);
  }
  sheet.computeVertexNormals();
  const tree = (x, z, h) => {
    const f = h / 6.8;
    const yaw = random() * TAU;
    wood.space([x, -0.12, z], [0, yaw, 0], [f, f, f]);
    const bark = autumn ? 0x512c2b : 0x483238;
    branch(
      wood,
      bark,
      [
        [0, -0.1, 0],
        [0.22, 1, 0],
        [0.04, 2.4, -0.11],
        [-0.36, 3.4, 0.15],
      ],
      0.233,
      6,
      6,
      0.67,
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
      branch(wood, i % 2 ? bark : 0x654440, tip, 0.097, 5, 4);
      if (!soft) {
        const fork = [1.05 * px + 0.62, 0.94 * y, pz - 0.3];
        const mid = tip[1].map((value, k) => (value + fork[k]) * 0.5);
        mid[1] -= 0.09;
        branch(wood, 0x593c36, [tip[1], mid, fork], 0.051, 4, 4);
      }
      const lx = x + f * (Math.cos(yaw) * px + Math.sin(yaw) * pz),
        lz = z + f * (-Math.sin(yaw) * px + Math.cos(yaw) * pz);
      // The enteki camera travels past the trees. Give the crowns a
      // second facet so the boughs stay covered from both ends of the field.
      if (summer)
        leaves.add(sheet, 0xbcd3ba, [lx,y*f - 0.27,lz],
          [0.23, Math.atan2(-x, -30-z) + 1.45, 0.14], [f*4.25, f*2.84, 1]);
      leaves.add(
        sheet,
        i % 3 ? 0xffffff : 0xc8c8ce,
        [lx, y * f - 0.1, lz],
        [0.03 + random() * 0.43, Math.atan2(-x, (summer ? -30 : -15) - z) + random() * 0.6 - 0.3, random() * 0.54 - 0.27],
        [f * (4 + random() * 1.25), f * (2.8 + random() * 0.73), 1],
      );
    }
  };
  // Batch per side. A close-up of the target can cull both side gardens.
  for (const side of [-1, 0, 1]) {
    leaves = new Batch();
    wood = new Batch();
    if (summer) {
      if (side) {
        for (let z = 6; z > -67; z -= 8.67)
          tree(side * (16 + random() * 2.7), z, 5.3 + random() * 4.6);
        // Dense ground cover behind the arrow retrieval path, with a
        // second, deeper line of shrubs ascending the bank.
        for (let i=0; i<48; ++i) {
          const x = side * (14.8 + random()*0.9), z = 5 - i*1.51;
          const h = 1.6 + random()*0.84;
          leaves.add(sheet, 0xa3ba89, [x,h*0.3,z], [0.46,-side*1.57,0.13], [3.9,h,1]);
          leaves.add(sheet, 0x678574, [x + side*6.2,0.9,z], [0.18,-side*1.48,-0.19],
            [6.8,4.2+random()*1.89,1.2]);
        }
      } else {
        for (let x = -19; x <= 19; x += 6.1)
          tree(x, -69 - random() * 3, 4.3 + random() * 3.3);
        for (let x = -29; x <= 29; x += 2.12)
          leaves.add(sheet,0x6d947e,[x,1.25,-67-random()*1.34],
            [0.56,0,-0.2],[5.28,4.9+random()*1.45,1.4]);
      }
    } else if (side) {
      for (let z = 5; z >= -37; z -= 6.71) tree(side * (16 + random() * 1.35), z, 5.1 + random() * 4.71);
    } else {
      for (const x of [-14.3, -8.6, -1.9, 1.9, 8.6, 14.3]) tree(x, -35 - random() * 3, 5.2 + random() * 3.2);
    }
    wood.mesh(scene, material).name = 'orchard';
    const blossom = leaves.mesh(scene, foliage);
    blossom.name = summer ? 'keyaki' : autumn ? 'momiji' : 'sakura';
    blossom.userData.canopy = true;
  }
}
function field(autumn, soft) {
  const w = soft ? 768 : 1280,
    h = soft ? 640 : 1024;
  const random = sequence(543);
  const tufts = noise(w, h, 285, [
    [7, 6, 8],
    [21, 19, 6],
    [111, 83, 7],
    [289, 198, 9],
  ]);
  const maps = raisedTexture(
    w,
    h,
    1,
    (pixels, relief) => {
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const shade = 1 - smooth(v / 0.148) + smooth((v - 0.692) / 0.306) + 0.46 * smooth((v - 0.83) / 0.027);
        for (let x = 0, i = y * w; x < w; x++, i++) {
          const u = x / w;
          const lawn = Math.sin(u * 58 + v * 3.2);
          const blade = (random() - 0.5) * 37;
          const d = tufts[i] + blade + lawn * 4.4;
          const light = 1 - 0.31 * shade - 0.12 * smooth((Math.abs(u - 0.5) - 0.19) / 0.16);
          pixels[4 * i] = ((autumn ? 179 : 129) + d * 1.28) * light - shade * 12;
          pixels[4 * i + 1] = ((autumn ? 145 : 162) + d * 0.96) * light;
          pixels[4 * i + 2] = ((autumn ? 78 : 79) + d * 0.66) * light + shade * 8;
          pixels[4 * i + 3] = 255;
          relief[i] = 125 + tufts[i] + blade * 4.8;
        }
      }
    },
    !soft,
  );
  const c = maps.map.image.getContext('2d');
  // Filtered sunlight beneath the canopy along the gravel walks. The
  // central flight corridor remains clear for low trajectories.
  for (const side of [-1, 1]) {
    const scale = w / 1280;
    for (let i = 0; i < 9; i++) {
      const u = w * 0.5 + side * w * (0.343 + 0.076 * random());
      const v = ((i + random()) * h) / 9;
      const r = (122 + random() * 97) * scale;
      const shadow = c.createRadialGradient(u, v, 5, u, v, r);
      shadow.addColorStop(0, '#0e2d33a1');
      shadow.addColorStop(0.63, '#0e2d334b');
      shadow.addColorStop(1, '#0e2d3300');
      c.fillStyle = shadow;
      c.fillRect(u - r, v - r, 2 * r, 2 * r);
      for (let k = 0; k < 460; k++) {
        const a = random() * TAU,
          d = random() * r;
        c.fillStyle = k % 4 ? '#021a2516' : '#ffe8aa29';
        oval(
          c,
          u + d * Math.cos(a),
          v + d * Math.sin(a),
          1 + random() * 12 * scale,
          2 + random() * 7 * scale,
        );
      }
    }
    for (let i = 0; i < 760; i++) {
      c.fillStyle = (autumn ? ['#df7c38', '#edb464', '#954231'] : ['#f1d6c2', '#f3b3ba', '#f5e5cd'])[i % 3];
      const u = 0.36 - random() * random() * 0.33;
      oval(c, w * (0.5 + side * u), random() * h, scale * (0.5 + random()), scale * (0.4 + random()));
    }
  }
  return new T.MeshStandardMaterial({ ...maps, bumpScale: 0.006, roughness: 0.993 });
}

function gravel() {
  const w = 288,
    h = 288;
  const random = sequence(2896);
  const map = pigment(w, h, (c) => {
    c.fillStyle = '#8d8273';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9352; i++) {
      c.fillStyle = ['#645d57', '#b9af98', '#928777', '#8b8275', '#c5bca8', '#a69d8f'][i % 6];
      oval(c, random() * w, random() * h, random() * 2.6 + 1, random() * 2.1 + 1);
    }
    const edge = c.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, '#27221b90');
    edge.addColorStop(0.06, '#27221b00');
    edge.addColorStop(0.66, '#27221b00');
    edge.addColorStop(1, '#27221bae');
    c.fillStyle = edge;
    c.fillRect(0, 0, w, h);
  });
  map.wrapT = T.RepeatWrapping;
  map.repeat.y = 13;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.976 });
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
export function plantGarden(scene, autumn, soft) {
  const b = new Batch();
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
    field(autumn, soft),
    [0, -0.115, -15.12],
    [-Math.PI / 2, 0, 0],
  );
  grass.name = 'moss';
  const undergrowth = pigment(256, 256, (c) => {
    const random = sequence(239);
    c.fillStyle = autumn ? '#6a5640' : '#354f38';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = ['#6d774a44', '#101a2440', '#ccbe7152', autumn ? '#f3bc444c' : '#d1b9a72a'][i % 4];
      oval(c, random() * 256, random() * 256, 0.6 + random() * 5, 0.5 + random() * 3);
    }
  });
  undergrowth.wrapS = undergrowth.wrapT = T.RepeatWrapping;
  undergrowth.repeat.set(16, 12);
  surface(
    scene,
    new T.PlaneGeometry(86, 76),
    new T.MeshStandardMaterial({ map: undergrowth }),
    [0, -0.136, -14],
    [-Math.PI / 2, 0, 0],
  ).name = 'undergrowth';
  const stones = gravel();
  const random = sequence(80),
    stone = new T.IcosahedronGeometry(1, 0);
  if (autumn) gate(b);
  for (const s of [-1, 1]) {
    // A gravel margin and a timber screen along the two non-shooting sides.
    surface(
      scene,
      new T.PlaneGeometry(2.32, 27),
      stones,
      [s * 13.35, -0.098, -15.5],
      [-Math.PI / 2, 0, s < 0 ? Math.PI : 0],
    ).name = 'gravel';
    b.box(0x7a735f, [s * 12.16, -0.092, -15.5], [0.097, 0.065, 27]);
    b.box(0x475051, [s * 14.37, 1.483, -14.5], [0.398, 0.088, 33.24]);
    b.box(0x2b353b, [s * 14.37, 1.552, -14.5], [0.265, 0.052, 33.24]);
    b.box(0x604f41, [s * 14.5, 0.57, -14.5], [0.16, 1.35, 33]);
    for (let i = 0; i < 45; i++) {
      const z = -31 + i * 0.72;
      b.box(i % 3 ? 0x92765e : 0x75594b, [s * 14.39, 0.66, z], [0.102, 1.4, 0.53]);
      if (i % 4 === 0) {
        b.box(0x45352b, [s * 14.27, 0.678, z], [0.121, 1.546, 0.143]);
        b.box(0x939083, [s * 14.27, -0.008, z], [0.184, 0.205, 0.215]);
      }
      if (!soft || i % 3 === 0)
        for (let j = 0; j < 3; j++)
          b.add(
            stone,
            0xb9b5a5,
            [s * (12.24 + random() * 1.7), -0.103, z + random()],
            [random(), 0, 0],
            [0.031, 0.025, 0.049],
          );
    }
    for (const y of [0.26, 1.1, 1.4]) b.box(0x3e3c38, [s * 14.35, y, -14.5], [0.27, 0.093, 33.14]);
    if (autumn) for (const z of [-4, -10, -17, -24]) lantern(b, s * 12.96, z);
  }
  b.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.84 })).name = 'garden-border';
  orchard(scene, autumn, soft);
}
