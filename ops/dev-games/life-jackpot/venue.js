// Six venue paintings and the original lathed trophy, isolated from the
// score ticker so the set is painted only on entry or a size change.
import { linear } from './paint.js';
export function auditorium(g, config, w, h) {
  const col = config.color,
    scene = config.scene;
  g.save();
  g.scale(w / 480, h / 260);
  const G = (x, y, x2, y2, stops) => linear(g, x, y, x2, y2, ...stops);
  const poly = (pts, fill, stroke) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    }
  };
  const rect = (x, y, w, h, fill) => {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  };
  rect(
    0,
    0,
    480,
    260,
    G(0, 0, 0, 260, [
      [0, '#080c19'],
      [0.52, '#243445'],
      [1, '#0c111c'],
    ]),
  );
  if (scene === 'arena') {
    rect(
      0,
      0,
      480,
      110,
      G(0, 0, 0, 110, [
        [0, '#18283d'],
        [1, '#657b8e'],
      ]),
    );
    for (let j = 0; j < 6; j++) {
      const y = 41 + j * 12;
      rect(0, y, 480, 10, j % 2 ? '#283240' : '#43505a');
      for (let i = 0; i < 65; i++) {
        g.fillStyle = ['#a2abb4', '#60717c', '#c7b79a', '#373b48'][(i * 7 + j * 3) % 4];
        g.fillRect(i * 7.5, y + 2, 3, 4);
      }
    }
    poly(
      [
        [0, 112],
        [480, 112],
        [480, 260],
        [0, 260],
      ],
      G(0, 112, 0, 260, [
        [0, '#526b4c'],
        [1, '#224b37'],
      ]),
    );
    poly(
      [
        [110, 115],
        [370, 115],
        [480, 260],
        [0, 260],
      ],
      G(0, 112, 0, 260, [
        [0, '#b47b65'],
        [1, '#673b3a'],
      ]),
    );
    for (let i = 0; i <= 6; i++) {
      g.strokeStyle = '#e5cfc0';
      g.beginPath();
      g.moveTo(110 + i * 43, 115);
      g.lineTo(i * 80, 260);
      g.stroke();
    }
    for (const x of [25, 455]) {
      rect(x - 3, 9, 6, 105, '#76818d');
      rect(x - 20, 8, 40, 11, '#c4d9e0');
      for (let i = 0; i < 5; i++) rect(x - 18 + i * 8, 10, 5, 6, '#fff4cc');
    }
  } else if (scene === 'lab') {
    for (let i = 0; i < 7; i++) {
      const x = 17 + i * 68;
      rect(x, 22, 58, 78, '#111a29');
      rect(
        x + 3,
        25,
        52,
        54,
        G(x, 25, x + 52, 79, [
          [0, '#193c52'],
          [1, '#0c1725'],
        ]),
      );
      for (let j = 0; j < 8; j++) {
        rect(x + 8, 30 + j * 5, 10 + ((i * 13 + j * 7) % 29), 1.6, j % 3 ? col : '#94b9e5');
      }
      rect(x + 25, 80, 8, 12, '#71838c');
      rect(x + 10, 92, 38, 3, '#647580');
    }
    poly(
      [
        [0, 117],
        [480, 117],
        [480, 260],
        [0, 260],
      ],
      '#172430',
    );
    for (let i = 0; i < 5; i++) {
      const x = 16 + i * 100;
      poly(
        [
          [x, 130],
          [x + 62, 130],
          [x + 82, 170],
          [x - 10, 170],
        ],
        '#263947',
        '#7792a0',
      );
      rect(x, 123, 62, 31, '#0a1420');
      rect(x + 3, 126, 56, 25, '#204255');
      for (let j = 0; j < 4; j++) rect(x + 7, 129 + j * 5, 25 + ((j * 7) % 22), 1.5, col);
    }
  } else if (scene === 'exam') {
    for (let i = 0; i < 5; i++) {
      const x = 12 + i * 98;
      rect(x, 14, 74, 72, '#526a7d');
      rect(
        x + 4,
        18,
        66,
        64,
        G(x, 18, x + 66, 82, [
          [0, '#c4d4dd'],
          [1, '#68899c'],
        ]),
      );
      rect(x + 35, 18, 3, 64, '#3b5265');
      rect(x + 4, 49, 66, 3, '#3b5265');
    }
    rect(0, 91, 480, 169, '#4a4c50');
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5; i++) {
        const y = 105 + j * 45,
          x = 48 + i * 96 + (i - 2) * j * 7,
          ww = 50 + j * 15;
        poly(
          [
            [x - ww / 2, y],
            [x + ww / 2, y],
            [x + ww * 0.6, y + 13 + j * 3],
            [x - ww * 0.6, y + 13 + j * 3],
          ],
          '#bda181',
          '#634e42',
        );
        rect(x - ww * 0.45, y + 14, 4, 24, '#343e47');
        rect(x + ww * 0.45, y + 14, 4, 24, '#343e47');
        rect(x - 11, y + 3, 22, 8, '#eee9d9');
      }
  } else if (scene === 'gallery') {
    rect(
      0,
      12,
      480,
      145,
      G(0, 12, 0, 157, [
        [0, '#50535c'],
        [1, '#1c2530'],
      ]),
    );
    for (let i = 0; i < 5; i++) {
      const x = 24 + i * 94;
      rect(x, 40, 69, 76, '#d4b582');
      rect(x + 4, 44, 61, 68, '#e9dcc9');
      poly(
        [
          [x + 8, 101],
          [x + 23, 64],
          [x + 39, 94],
          [x + 60, 58],
          [x + 60, 108],
          [x + 8, 108],
        ],
        ['#537f8d', '#a55c62', '#59876d', '#af9454', '#7e6e9c'][i],
      );
      rect(x + 20, 119, 29, 5, '#c6c2b5');
    }
    poly(
      [
        [0, 157],
        [480, 157],
        [480, 260],
        [0, 260],
      ],
      '#33343a',
    );
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = '#626069';
      g.beginPath();
      g.moveTo(240 + (i - 4) * 35, 157);
      g.lineTo(i * 70 - 30, 260);
      g.stroke();
    }
  } else {
    const stage = scene === 'stage';
    for (const side of [0, 1]) {
      g.save();
      g.translate(side ? 480 : 0, 0);
      g.scale(side ? -1 : 1, 1);
      for (let i = 0; i < 12; i++)
        rect(
          i * 8,
          0,
          8,
          170,
          G(i * 8, 0, i * 8 + 8, 0, [
            [0, stage ? '#321221' : '#263649'],
            [0.5, stage ? '#7a324a' : '#415267'],
            [1, stage ? '#210f20' : '#192334'],
          ]),
        );
      g.restore();
    }
    rect(110, 25, 260, 103, '#090d18');
    rect(
      115,
      30,
      250,
      93,
      G(115, 30, 365, 123, [
        [0, '#182d46'],
        [1, '#2f203e'],
      ]),
    );
    for (let i = 0; i < 10; i++) rect(120, 39 + i * 8, 240, 1, '#b7cce314');
    poly(
      [
        [100, 145],
        [380, 145],
        [480, 208],
        [0, 208],
      ],
      G(0, 145, 0, 208, [
        [0, '#b49a7e'],
        [1, '#51453e'],
      ]),
    );
    rect(0, 208, 480, 10, '#30252a');
    if (scene === 'hall') {
      poly(
        [
          [218, 100],
          [262, 100],
          [271, 152],
          [209, 152],
        ],
        '#3e2b25',
        '#c49b68',
      );
      rect(210, 99, 60, 8, '#c6a77d');
      g.strokeStyle = '#b8bdc6';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(240, 99);
      g.lineTo(240, 82);
      g.lineTo(250, 76);
      g.stroke();
    }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 15; i++) {
        let x = i * 34 + (j % 2) * 12,
          y = 221 + j * 14;
        g.fillStyle = ['#101019', '#1c1c29', '#242231'][(i + j) % 3];
        g.beginPath();
        g.ellipse(x, y, 6, 7, 0, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(x, y + 12, 12, 10, 0, 0, Math.PI * 2);
        g.fill();
      }
  }
  for (const x of [40, 170, 310, 440]) {
    const target = 240 + (x - 240) * 0.35;
    poly(
      [
        [x - 4, 0],
        [x + 4, 0],
        [target + 70, 210],
        [target - 70, 210],
      ],
      G(x, 0, target, 210, [
        [0, col + '44'],
        [1, col + '00'],
      ]),
    );
    rect(x - 9, 1, 18, 7, '#111721');
    rect(x - 5, 8, 10, 3, '#fff0bd');
  }
  const dark = g.createRadialGradient(240, 130, 40, 240, 130, 280);
  dark.addColorStop(0, '#0000');
  dark.addColorStop(1, '#02030dbb');
  rect(0, 0, 480, 260, dark);
  g.restore();
}

const AWARD_MESH = (() => {
  const vertices = [],
    faces = [];
  const push = (p) => {
    vertices.push(p);
    return vertices.length - 1;
  };
  function lathe(profile, n, mat) {
    const rings = profile.map(([r, y]) =>
      Array.from({ length: n }, (_, i) =>
        push([r * Math.cos((i * 2 * Math.PI) / n), y, r * Math.sin((i * 2 * Math.PI) / n)]),
      ),
    );
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        faces.push({ ids: [rings[j][i], rings[j + 1][i], rings[j + 1][k], rings[j][k]], mat });
      }
  }
  lathe(
    [
      [0, -0.64],
      [0.32, -0.64],
      [0.39, -0.61],
      [0.39, -0.55],
      [0.31, -0.52],
      [0.19, -0.5],
      [0.11, -0.46],
      [0.09, -0.33],
      [0.14, -0.29],
      [0.18, -0.27],
      [0.19, -0.24],
      [0.12, -0.21],
      [0.11, -0.08],
      [0.17, -0.01],
      [0.28, 0.05],
      [0.38, 0.15],
      [0.46, 0.31],
      [0.5, 0.48],
      [0.53, 0.58],
      [0.55, 0.6],
      [0.55, 0.63],
      [0.53, 0.65],
      [0.49, 0.65],
      [0.47, 0.62],
      [0.47, 0.58],
      [0.43, 0.45],
      [0.39, 0.3],
      [0.32, 0.17],
      [0.22, 0.08],
      [0.11, 0.03],
      [0, 0.03],
    ],
    40,
    0,
  );
  lathe(
    [
      [0, -0.82],
      [0.4, -0.82],
      [0.47, -0.79],
      [0.47, -0.69],
      [0.43, -0.65],
      [0, -0.65],
    ],
    32,
    1,
  );
  for (const side of [-1, 1]) {
    const rings = [];
    for (let j = 0; j <= 22; j++) {
      const t = j / 22,
        x = side * (0.4 + 0.34 * Math.sin(t * Math.PI)),
        y = 0.49 - 0.46 * t,
        z = 0;
      const dx = side * 0.34 * Math.PI * Math.cos(t * Math.PI),
        dy = -0.46,
        len = Math.hypot(dx, dy),
        nx = -dy / len,
        ny = dx / len,
        r = 0.039 + 0.008 * Math.sin(t * Math.PI);
      rings.push(
        Array.from({ length: 8 }, (_, i) => {
          const b = (i * Math.PI) / 4;
          return push([x + nx * r * Math.cos(b), y + ny * r * Math.cos(b), z + r * Math.sin(b)]);
        }),
      );
    }
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < 8; i++)
        faces.push({
          ids: [rings[j][i], rings[j][(i + 1) % 8], rings[j + 1][(i + 1) % 8], rings[j + 1][i]],
          mat: 0,
        });
  }

  // Compute each flat normal once. At both poles a pair of vertices
  // coincides, so use the diagonals of each quad to avoid a zero vector.
  for (const face of faces) {
    const [a, b, c, d] = face.ids.map((i) => vertices[i]);
    const u = c.map((q, i) => q - a[i]),
      v = d.map((q, i) => q - b[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    face.normal = n.map((r) => r / (length || 1));
    face.z = 0;
  }
  return { vertices, faces, points: vertices.map(() => new Float32Array(3)) };
})();

// A warm key above the stage, cool edge reflected from the auditorium.
// Reuse a bounded palette, projected vertices and the depth list per frame.
const metals = [
  [109, 46, 15, 255, 204, 55],
  [32, 21, 32, 127, 64, 40],
].map(([r, g, b, R, G, B]) => {
  const lut = [];
  for (let i = 0; i < 64; i++) {
    const t = i / 46,
      above = Math.min(1, Math.max(0, t - 1) * 2.75);
    const component = (low, high) => Math.round(low + (high - low) * Math.min(1, t) + (255 - high) * above);
    lut.push('rgb(' + component(r, R) + ',' + component(g, G) + ',' + component(b, B) + ')');
  }
  return lut;
});
export function trophy(g, x, y, scale, angle) {
  const ca = Math.cos(angle),
    sa = Math.sin(angle),
    ct = Math.cos(0.17),
    st = Math.sin(0.17);
  const { vertices, points, faces } = AWARD_MESH;
  for (let i = 0; i < points.length; i++) {
    const [a, b, c] = vertices[i],
      pt = points[i];
    const X = a * ca + c * sa,
      Z = -a * sa + c * ca;
    pt[2] = b * st + Z * ct;
    const k = (scale * 3.6) / (3.6 - pt[2]);
    pt[0] = x + k * X;
    pt[1] = y - k * (b * ct - Z * st);
  }
  for (const f of faces) {
    const [a, b, c, d] = f.ids;
    f.z = points[a][2] + points[b][2] + points[c][2] + points[d][2];
  }
  faces.sort((a, b) => a.z - b.z);
  g.save();
  g.lineJoin = 'round';
  g.lineWidth = 0.55 / Math.max(0.24, Math.abs(g.getTransform().a));
  for (const f of faces) {
    const [a, b, c] = f.normal;
    const nx = a * ca + c * sa,
      zz = -a * sa + c * ca,
      ny = b * ct - zz * st,
      nz = b * st + zz * ct;
    const rim = 1 - Math.abs(nz);
    const band = 0.5 + 0.5 * Math.cos(Math.atan2(nx, nz) * 5 + 1.1);
    const light = 0.24 + 0.48 * Math.abs(nx * -0.41 + ny * 0.64 + nz * 0.58) + 0.48 * band ** 4 + 0.22 * rim ** 3;
    const spec = 0.62 * Math.abs(nx * 0.17 + ny * 0.27 + nz * 0.946) ** 22;
    const color = metals[f.mat][Math.min(63, Math.round((light + spec) * 46))];
    const [i, j, k, l] = f.ids;
    g.beginPath();
    g.moveTo(points[i][0], points[i][1]);
    g.lineTo(points[j][0], points[j][1]);
    g.lineTo(points[k][0], points[k][1]);
    g.lineTo(points[l][0], points[l][1]);
    g.closePath();
    g.fillStyle = g.strokeStyle = color;
    g.fill();
    g.stroke();
  }
  g.restore();
}
