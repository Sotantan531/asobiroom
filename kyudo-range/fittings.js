// Built in metres. Timberwork and equipment stay outside the approach from
// honza to the shooting line. The rear wall faces -Z, towards the targets.
import { T, Batch, pigment, sequence, surface, smooth } from './engine.js?v=kyudo20261227';
import { noise, raisedTexture } from './relief.js?v=kyudo20261227';

export function cypressDeck(autumn, soft) {
  const w = soft ? 1024 : 1536,
    h = soft ? 384 : 640;
  const rand = sequence(22431);
  const rows = 32,
    step = h / rows;
  const grain = noise(w, h, 314, [
    [18, rows * 4, 5],
    [9, rows * 12, 7],
    [50, h, 4.4],
  ]);
  const wood = raisedTexture(
    w,
    h,
    2,
    (rgba, relief) => {
      for (let row = 0; row < rows; row++) {
        const end = Math.round(rand() * (w / 3 - 1)),
          shade = 12 * (rand() - 0.5);
        const cx = w * (0.1 + rand() * 0.8),
          cy = step * (0.1 + 0.8 * rand());
        const phase = rand() * 6.28,
          slope = (rand() - 0.5) * 0.013;
        for (let dy = 0; dy < step; dy++) {
          const y = row * step + dy,
            z = y / h;
          const edge = dy < 1 ? -41 : dy === 1 ? 15 : dy === step - 1 ? -10 : 0;
          const warm = autumn ? 6 : 0;
          const sun = 1 - smooth((z - 0.19) / 0.026);
          const bounce = 1 - smooth((z - 0.11) / 0.84);
          const r = 97 + 66 * bounce + 58 * sun + warm;
          const g = 67 + 52 * bounce + 70 * sun;
          const b = 53 + 31 * bounce + 57 * sun - warm;
          for (let x = 0, i = y * w; x < w; x++, i++) {
            const dx = (x - cx) * 0.16,
              py = dy - cy;
            const d2 = dx * dx + py * py;
            const rings = dy + slope * x + grain[i] * 0.077 - (28 * py) / (d2 + 24);
            const knot = Math.max(0, 18 - d2) * 1.98;
            const joint = Math.abs((x + end) % (w / 3)) < 1;
            const texture = grain[i] + 3.3 * Math.sin(rings * 2.03 + phase) + (rand() - 0.5) * 5;
            const value = shade + texture + edge - knot - (joint ? 32 : 0);
            rgba[4 * i] = r + value;
            rgba[4 * i + 1] = g + value * 0.85;
            rgba[4 * i + 2] = b + value * 0.72;
            rgba[4 * i + 3] = 255;
            relief[i] = 149 + edge * 2 + texture - knot - (joint ? 92 : 0);
          }
        }
      }
    },
    !soft,
  );
  return new T.MeshStandardMaterial({ ...wood, roughness: 0.49, bumpScale: 0.003 });
}

// Penumbra along the wall, behind columns and under the bow racks. A single
// fixed projection avoids shadow map passes over the four archery fields.
function contact(scene, autumn) {
  const map = pigment(1024, 320, (c, w, h) => {
    c.scale(w / 28, h / 8);
    c.translate(14, 3.2);
    const falloff = c.createLinearGradient(0, 2.5, 0, 4.68);
    falloff.addColorStop(0, '#21101c00');
    falloff.addColorStop(0.82, '#1f11174e');
    falloff.addColorStop(1, '#1d0c18dc');
    c.fillStyle = falloff;
    c.fillRect(-14, 2.5, 28, 2.3);
    c.shadowColor = '#1c121d9d';
    for (const side of [-1, 1]) {
      c.shadowBlur = 21;
      c.fillStyle = '#180d1942';
      c.fillRect(side * 13.8 - 0.48, -3.1, 0.96, 7.9);
      c.fillRect(side * 12.14 - 0.43, -1.31, 0.86, 2.58);
      c.fillRect(side * 12.14 - 0.24, 2.04, 0.48, 1.87);
      c.fillRect(side * 8.27 - 0.88, 4, 1.76, 0.66);
      c.shadowBlur = 4;
      for (const u of [10.6, 13.5]) {
        const x = u * side,
          offset = autumn ? 1.9 : 1.22;
        c.fillStyle = '#2b172086';
        c.beginPath();
        c.moveTo(x - 0.11, -2.96);
        c.lineTo(x + 0.11, -2.96);
        c.lineTo(x + offset + 0.11, -1.54);
        c.lineTo(x + offset - 0.11, -1.54);
        c.fill();
        for (const z of [-2.85, 4.47]) c.fillRect(x - 0.13, z - 0.13, 0.26, 0.26);
      }
    }
  });
  surface(
    scene,
    new T.PlaneGeometry(27.95, 7.95),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    [0, 0.0003, 0.8],
    [-Math.PI / 2, 0, 0],
  ).name = 'timber-shadows';
}

function screens(scene, b, autumn) {
  const wood = autumn ? 0x743728 : 0x604231;
  const panels = new Batch(),
    sheet = new T.PlaneGeometry(1.44, 1.93);
  const paper = pigment(192, 256, (c, w, h) => {
    const rand = sequence(539);
    const light = c.createLinearGradient(0, 0, w * 0.28, h);
    light.addColorStop(0, '#b6aa91');
    light.addColorStop(0.23, '#f4e9ca');
    light.addColorStop(0.7, '#d5c9af');
    light.addColorStop(1, '#a59984');
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      c.fillStyle = i % 2 ? '#fffadc24' : '#80715c18';
      c.fillRect(rand() * w, rand() * h, rand() * 3 + 0.4, 1);
    }
    c.shadowColor = '#572e1e6b';
    c.shadowOffsetY = 2;
    c.shadowBlur = 5;
    c.fillStyle = '#755239';
    for (let j = 1; j < 8; j++) c.fillRect(0, (j * h) / 8, w, 2.2);
  });
  // Timber wainscot, two tracks of sliding screens, brass finger cups and
  // an open transom. The centre bay is reserved for the scroll.
  b.box(0x452f27, [0, 0.33, 4.615], [27.24, 0.66, 0.135]);
  for (const h of [0.083, 0.68, 2.68, 3.38]) b.box(wood, [0, h, 4.545], [27.24, 0.11, 0.151]);
  b.box(0x9d7853, [0, 0.724, 4.52], [27.24, 0.029, 0.17]);
  b.box(0x392b27, [0, 3.01, 4.66], [27.24, 0.58, 0.048]);
  for (let i = -9; i < 9; i++) {
    const x = i * 1.5 + 0.75;
    for (let j = -2; j <= 2; j++) {
      const u = x + j * 0.295;
      b.box(j % 2 ? 0x80573d : 0x8a6047, [u, 0.38, 4.542], [0.282, 0.495, 0.025]);
      b.box(wood, [u, 3.01, 4.575], [0.047, 0.59, 0.056]);
    }
    if (Math.abs(x) < 1.5) continue;
    const z = 4.598 + (i % 2 ? -0.027 : 0.015);
    panels.add(sheet, i % 3 ? 0xffffff : 0xf0efeb, [x, 1.69, z], [0, Math.PI, 0]);
    for (const dx of [-0.48, -0.24, 0, 0.24, 0.48])
      b.box(0x795137, [x + dx, 1.69, z - 0.011], [0.017, 1.932, 0.021]);
    const u = x + (i % 2 ? -0.68 : 0.68);
    b.box(wood, [u, 1.69, z - 0.012], [0.065, 1.93, 0.032]);
    b.box(0x201d22, [u, 1.07, z - 0.03], [0.033, 0.132, 0.008]);
  }
  panels.mesh(scene, new T.MeshBasicMaterial({ map: paper, toneMapped: false })).name = 'shoji';
  for (const s of [-1, 1]) {
    const x = s * 13.59;
    for (const z of [-2.76, -0.72, 0.96, 2.73, 4.53]) b.box(wood, [x, 1.97, z], [0.14, 3.94, 0.13]);
    b.box(0x623f2b, [x, 0.397, 0.8], [0.083, 0.796, 7.29]);
    b.box(0xcaba99, [x, 3.23, 0.8], [0.088, 1.22, 7.29]);
    for (const h of [0.09, 0.81, 2.59, 3.38]) b.box(wood, [x, h, 0.8], [0.21, 0.103, 7.37]);
    for (let j = 0; j < 30; j++) {
      const z = j * 0.24 - 2.64;
      b.box(0x925e3e, [x - s * 0.049, 0.44, z], [0.013, 0.61, 0.227]);
      b.box(0x543524, [x, 1.7, z], [0.073, 1.79, 0.039]);
    }
  }
}

function alcove(scene, b, autumn) {
  b.box(0xc8b48f, [0, 1.389, 4.48], [2.87, 2.52, 0.106]);
  b.box(0x593024, [0, 0.095, 4.23], [2.99, 0.19, 0.78]);
  b.box(0xae8451, [0, 0.189, 4.23], [3, 0.025, 0.788]);
  for (const x of [-1.46, 1.46]) b.box(0x493024, [x, 1.35, 4.421], [0.093, 2.69, 0.181]);
  b.box(autumn ? 0x823e2d : 0x3e5346, [0, 1.49, 4.401], [0.556, 1.84, 0.023]);
  for (const y of [0.573, 2.416])
    b.lathe(
      0x46291c,
      [0.346, y, 4.398],
      [
        [0, 0],
        [0.025, 0],
        [0.025, 0.692],
        [0, 0.692],
      ],
      8,
      [0, 0, Math.PI / 2],
    );
  const paper = pigment(160, 480, (c, w, h) => {
    c.fillStyle = '#f2e4c4';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#262320';
    c.font = '700 91px "Yu Mincho", "Hiragino Mincho ProN", serif';
    c.textAlign = 'center';
    [...'正射必中'].forEach((ch, i) => c.fillText(ch, w / 2, 108 + 104 * i));
    c.fillStyle = '#a5371e';
    c.fillRect(13, h - 39, 15, 23);
  });
  surface(
    scene,
    new T.PlaneGeometry(0.47, 1.41),
    new T.MeshBasicMaterial({ map: paper }),
    [0, 1.556, 4.386],
    [0, Math.PI, 0],
  ).name = 'kakejiku';
  b.lathe(
    0x2f5252,
    [0.962, 0.2, 4.093],
    [
      [0, 0],
      [0.064, 0],
      [0.119, 0.08],
      [0.112, 0.15],
      [0.045, 0.247],
      [0.044, 0.309],
      [0.054, 0.317],
      [0.042, 0.317],
      [0.034, 0.252],
    ],
    14,
  );
  const petal = new T.IcosahedronGeometry(1, 0);
  for (let i = -2; i <= 2; i++) {
    const tip = [0.965 + i * 0.13, 0.949 - i * i * 0.048, 4.095 + Math.sin(i * 4) * 0.1];
    b.tube(0x405a39, [[0.962, 0.46, 4.093], [0.96 + 0.031 * i, 0.57, 4.102], tip], 0.007, 4, 5);
    b.add(petal, autumn ? 0xd78830 : 0xf5cbce, tip, [0, 0, -i * 0.42], [0.045, 0.08, 0.052]);
  }
}

export function furnishings(scene, autumn) {
  const b = new Batch();
  const wood = new T.MeshStandardMaterial({ roughness: 0.701 });
  contact(scene, autumn);
  screens(scene, b, autumn);
  alcove(scene, b, autumn);
  b.mesh(scene, wood).name = 'tokonoma';
}
