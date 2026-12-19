import * as T from './vendor/three.module.min.js';
import { Craft, map } from './craft.js?v=20261220';

const FLOOR = -1.56,
  W = 6.4,
  L = 7.6;
function panel() {
  return map(1536, 640, (a, w, h, random) => {
    // Recessed panel, pinstriped cloth and the house lettering. Wall
    // lamps and the frame casting shadows here have matching 3D profiles.
    const wash = a.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#0a191b');
    wash.addColorStop(0.56, '#224142');
    wash.addColorStop(1, '#101c1e');
    a.fillStyle = wash;
    a.fillRect(0, 0, w, h);
    a.fillStyle = '#08182757';
    for (let x = 0; x < w; x += 12) a.fillRect(x, 0, 1.4, h);
    a.fillStyle = '#231713';
    a.fillRect(0, 464, w, 180);
    for (let x = 4; x < w; x += 128) {
      a.strokeStyle = '#48281d';
      a.lineWidth = 5;
      a.strokeRect(x, 480, 116, 141);
      a.strokeStyle = '#1a1110';
      a.strokeRect(x + 5, 485, 106, 131);
    }
    for (const x of [330, 1206]) {
      const lamp = a.createRadialGradient(x, 258, 8, x, 258, 271);
      lamp.addColorStop(0, '#ffdb8c');
      lamp.addColorStop(0.14, '#ffad5094');
      lamp.addColorStop(0.55, '#ee8a3727');
      lamp.addColorStop(1, '#ee8a3700');
      a.fillStyle = lamp;
      a.fillRect(x - 272, 0, 544, h);
    }
    a.save();
    a.shadowColor = '#000';
    a.shadowBlur = 30;
    a.shadowOffsetY = 13;
    a.fillStyle = '#102728';
    a.fillRect(513, 183, 510, 186);
    a.restore();
    a.strokeStyle = '#c39250';
    a.lineWidth = 3;
    a.strokeRect(523, 193, 490, 166);
    a.lineWidth = 1;
    a.strokeRect(530, 200, 476, 152);
    a.textAlign = 'center';
    a.fillStyle = '#e2b674';
    a.font = 'bold 19px Georgia,serif';
    a.fillText('◆     A S O B I R O O M     ◆', 768, 233);
    a.fillStyle = '#ffedc8';
    a.font = 'bold 63px Georgia,serif';
    a.fillText('BILLIARDS', 768, 298);
    a.font = 'bold 21px Georgia,serif';
    a.fillStyle = '#d8a55a';
    a.fillText('─    C L U B    ─', 768, 334);
    for (let i = 0; i < 6200; i++) {
      a.fillStyle = i % 2 ? '#ebebc207' : '#0001';
      a.fillRect(random() * w, random() * h, 1, 1);
    }
  });
}
function city() {
  return map(768, 384, (a, w, h, rand) => {
    const blue = a.createLinearGradient(0, 0, 0, h);
    blue.addColorStop(0, '#08192a');
    blue.addColorStop(0.52, '#325477');
    blue.addColorStop(0.75, '#a87063');
    blue.addColorStop(1, '#192035');
    a.fillStyle = blue;
    a.fillRect(0, 0, w, h);
    a.fillStyle = '#ddfbff94';
    for (let i = 0; i < 80; i++) a.fillRect(rand() * w, rand() * 184, 1.3, 1.3);
    for (let j = 0; j < 2; j++) {
      for (let x = -5; x < w; ) {
        const y = h * 0.42 + rand() * 155 + 40 * j,
          d = 22 + rand() * 70;
        a.fillStyle = j ? '#0e2235' : '#203954';
        a.fillRect(x, y, d, h - y);
        for (let i = x + 4; i < x + d - 5; i += 8)
          for (let k = y + 5; k < h; k += 10) {
            if (rand() < 0.68) continue;
            a.fillStyle = rand() > 0.6 ? '#ffca82ba' : '#b7daff9c';
            a.fillRect(i, k, 4, 5);
          }
        x += d + 2;
      }
    }
    const reflection = a.createLinearGradient(0, 0, w, -100);
    for (const [x, v] of [
      [0, 0],
      [0.18, 0.09],
      [0.3, 0.03],
      [0.8, 0.17],
      [1, 0.01],
    ])
      reflection.addColorStop(x, 'rgba(255,205,128,' + v + ')');
    a.fillStyle = reflection;
    a.fillRect(0, 0, w, h);
  });
}
function parquet() {
  return map(768, 896, (a, w, h, rand) => {
    for (let x = 0; x < w; x += 48) {
      for (let y = -rand() * 310; y < h; y += 312) {
        a.fillStyle = 'hsl(22 32% ' + (13 + rand() * 7) + '%)';
        a.fillRect(x, y, 48, 313);
        a.strokeStyle = '#211611';
        a.strokeRect(x, y, 48, 312);
        for (let j = 0; j < 53; j++) {
          a.fillStyle = rand() < 0.5 ? '#ffd58a0e' : '#0a00000d';
          a.fillRect(x + rand() * 46, y + rand() * 150, 1 + rand(), 50 + 110 * rand());
        }
      }
    }
    a.fillStyle = '#040c10ab';
    a.fillRect(234, 199, 300, 500);
    a.strokeStyle = '#775c37';
    a.lineWidth = 3;
    a.strokeRect(241, 206, 286, 486);
    a.shadowBlur = 40;
    a.shadowColor = '#000';
    a.fillStyle = '#0009';
    a.fillRect(293, 272, 182, 352);
  });
}
export function buildLounge(scene) {
  const panels = new Craft(),
    bar = new Craft(),
    gold = new Craft(),
    brass = new Craft(),
    glass = new Craft(),
    glow = new Craft();
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * W + 0.1, 2 * L + 0.1),
    new T.MeshBasicMaterial({ map: parquet() }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  scene.add(floor);
  const ceiling = new T.Mesh(new T.PlaneGeometry(W * 2, L * 2), new T.MeshBasicMaterial({ color: 0x101713 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 4.43;
  scene.add(ceiling);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2,
      back = i % 2 === 0,
      dist = back ? L : W,
      half = back ? W : L;
    for (const g of [panels, bar, gold, brass, glow, glass])
      g.space(-dist * Math.sin(angle), 0, -dist * Math.cos(angle), angle);
    panels.add(new T.PlaneGeometry(2 * half, 6), 0xffffff, 0, FLOOR + 3, 0);
    bar.box(0x432515, 0, 0.105, 0.036, 2 * half, 0.118, 0.12);
    gold.box(0xc59552, 0, 0.152, 0.101, 2 * half, 0.019, 0.011);
    bar.box(0x28160d, 0, 4.17, 0.062, 2 * half, 0.22, 0.16);
    for (const side of [-1, 1]) {
      const x = side * half * 0.57;
      brass.turned(
        0x8f6733,
        x,
        2.06,
        0.087,
        [
          [0.138, -0.038],
          [0.168, 0],
          [0.118, 0.06],
          [0.005, 0.068],
        ],
        16,
        Math.PI / 2,
      );
      gold.box(0xb58742, x, 1.996, 0.174, 0.042, 0.055, 0.26);
      glow.turned(
        0xffe3ad,
        x,
        2.09,
        0.27,
        [
          [0.001, -0.25],
          [0.091, -0.178],
          [0.106, 0.16],
          [0.077, 0.24],
          [0.003, 0.249],
        ],
        14,
      );
      for (const dy of [-0.174, 0.169])
        gold.turned(
          0xeca748,
          x,
          2.09 + dy,
          0.27,
          [
            [0.11, 0],
            [0.116, 0.024],
          ],
          14,
        );
      for (let j = 0; j < 5; j++)
        bar.box(0x332118, side * (half - 0.1 - j * 0.081), 1.46, 0.032, 0.05, 5.97, 0.13);
      if (back) {
        // Brass-trimmed cue stand and staggered shafts.
        const rack = side * 4.94;
        bar.box(0x1c1811, rack, 1.29, 0.099, 1.37, 3.26, 0.16);
        for (const y of [-0.14, 2.47]) {
          bar.box(0x734124, rack, y, 0.256, 1.43, 0.13, 0.24);
          gold.box(0xb3864c, rack, y, 0.381, 1.44, 0.029, 0.014);
        }
        for (let n = -3; n <= 3; n++) {
          const handle = rack + n * 0.178;
          bar.turned(
            n % 2 ? 0x5c2d19 : 0x382d23,
            handle,
            -0.096,
            0.233,
            [
              [0.031, 0],
              [0.024, 1.09],
            ],
            8,
          );
          bar.turned(
            0xd9a66b,
            handle,
            -0.096,
            0.233,
            [
              [0.024, 1.09],
              [0.011, 2.9],
            ],
            8,
          );
          gold.turned(
            0xd9bc76,
            handle,
            -0.096,
            0.233,
            [
              [0.026, 1.04],
              [0.026, 1.11],
            ],
            8,
          );
        }
      }
    }
    if (back) {
      for (const z of [0, 1]) bar.box(0x5d3920, 0, 1.01 + z * 1.76, 0.068, 4.36, 0.075, 0.13);
      for (const side of [-1, 1]) bar.box(0x5d3920, 2.14 * side, 1.89, 0.068, 0.069, 1.75, 0.13);
    } else {
      glass.add(new T.PlaneGeometry(7.9, 3.63), 0xffffff, 0, 2.04, 0.09);
      for (let n = -4; n <= 4; n++) bar.box(0x17201c, n * 0.996, 2, 0.144, 0.057, 3.87, 0.089);
      for (const y of [0.22, 1.97, 3.86]) bar.box(0x171511, 0, y, 0.14, 8.03, 0.08, 0.091);
      for (const side of [-1, 1]) {
        const z = side * 2.47;
        // Curved padded stools flank a turned cocktail table.
        brass.turned(
          0x80532e,
          z,
          FLOOR,
          1.38,
          [
            [0.438, 0.001],
            [0.371, 0.09],
            [0.096, 0.18],
            [0.051, 0.53],
            [0.06, 1.36],
            [0.31, 1.61],
          ],
          24,
        );
        bar.turned(
          0x6a3a21,
          z,
          0.04,
          1.38,
          [
            [0.62, 0],
            [0.676, 0.066],
            [0.67, 0.112],
            [0.636, 0.14],
            [0, 0.14],
          ],
          32,
        );
        for (const s of [-1, 1]) {
          const x = z + s * 0.829;
          brass.turned(
            0xb88c51,
            x,
            FLOOR,
            1.94,
            [
              [0.31, 0.002],
              [0.31, 0.034],
              [0.085, 0.14],
              [0.048, 0.49],
              [0.053, 0.99],
              [0.263, 1.063],
            ],
            20,
          );
          bar.turned(
            0x823e29,
            x,
            FLOOR + 1.055,
            1.94,
            [
              [0.253, 0],
              [0.323, 0.04],
              [0.34, 0.166],
              [0.305, 0.207],
              [0.215, 0.233],
              [0, 0.236],
            ],
            28,
          );
          gold.add(new T.TorusGeometry(0.327, 0.012, 6, 24), 0xd6a668, x, -0.366, 1.94, Math.PI / 2);
        }
      }
    }
  }
  panels.finish(scene, new T.MeshBasicMaterial({ map: panel() }));
  glass.finish(scene, new T.MeshBasicMaterial({ map: city() }));
  bar.finish(scene, new T.MeshStandardMaterial({ roughness: 0.57 }));
  gold.finish(scene, new T.MeshBasicMaterial());
  brass.finish(scene, new T.MeshStandardMaterial({ metalness: 0.31, roughness: 0.33 }));
  glow.finish(scene, new T.MeshBasicMaterial());
  const holder = new T.Group();
  scene.add(holder);
  const fixture = new Craft(),
    lights = new Craft();
  fixture.box(0xb6945f, 0, 3.56, 0, 0.042, 0.042, 2.66);
  for (const z of [-1.26, 0, 1.26]) {
    fixture.turned(
      0x265045,
      0,
      2.72,
      z,
      [
        [0.45, 0.003],
        [0.464, 0.03],
        [0.446, 0.054],
        [0.32, 0.16],
        [0.14, 0.232],
        [0.089, 0.272],
        [0.086, 0.351],
        [0.062, 0.36],
      ],
      32,
    );
    fixture.turned(
      0xd0ae6f,
      0,
      2.72,
      z,
      [
        [0.455, -0.004],
        [0.464, 0.005],
        [0.464, 0.026],
      ],
      32,
    );
    fixture.turned(
      0xbc894c,
      0,
      3.03,
      z,
      [
        [0.045, 0],
        [0.044, 0.055],
        [0.012, 0.088],
        [0.012, 1.4],
      ],
      12,
    );
    lights.turned(
      0xffeed3,
      0,
      2.72,
      z,
      [
        [0.001, -0.03],
        [0.35, -0.014],
        [0.439, 0.011],
      ],
      32,
    );
  }
  fixture.finish(holder, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.47 }));
  lights.finish(holder, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  return holder;
}
