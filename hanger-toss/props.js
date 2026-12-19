import { HOOK, hookPoints, rackSegments } from './rig.js?v=20261220';

// Loft the two shoulders as one piece. Sections are elliptical at the tips,
// flatter through the body and taper into a smooth neck. Length in metres.
function shoulders(T) {
  const stations = [
    [0, 0.0835, 0.016, 0.014],
    [0.007, 0.082, 0.015, 0.014],
    [0.015, 0.077, 0.014, 0.013],
    [0.041, 0.049, 0.012, 0.011],
    [0.051, 0.04, 0.012, 0.011],
    [0.059, 0.0325, 0.012, 0.011],
    [0.091, 0.002, 0.011, 0.011],
    [0.112, -0.018, 0.011, 0.012],
    [0.115, -0.021, 0.011, 0.012],
    [0.12, -0.026, 0.011, 0.012],
    [0.124, -0.0295, 0.011, 0.012],
    [0.137, -0.041, 0.011, 0.012],
    [0.155, -0.057, 0.012, 0.012],
    [0.173, -0.073, 0.012, 0.013],
    [0.184, -0.084, 0.012, 0.013],
    [0.19, -0.09, 0.011, 0.012],
    [0.193, -0.093, 0.009, 0.01],
    [0.1955, -0.095, 0.006, 0.007],
    [0.1967, -0.096, 0.003, 0.0035],
    [0.197, -0.0965, 0, 0],
  ];
  const span = stations
    .slice(1)
    .reverse()
    .map(([x, ...q]) => [-x, ...q])
    .concat(stations);
  const n = 12,
    xyz = [],
    uv = [],
    index = [],
    rgb = [];
  for (const [i, [x, y, a, b]] of span.entries()) {
    const lo = span[Math.max(i - 1, 0)],
      hi = span[Math.min(i + 1, span.length - 1)];
    const th = Math.atan2(hi[1] - lo[1], hi[0] - lo[0]);
    const grain = Math.abs(x);
    const color = new T.Color(
      grain > 0.05 && grain < 0.06 ? '#98401e' : grain > 0.114 && grain < 0.121 ? '#fcd388' : '#e98a3e',
    );
    for (let j = 0; j <= n; j++) {
      const u = (j * 2 * Math.PI) / n,
        s = a * Math.cos(u);
      xyz.push(x - s * Math.sin(th), y + s * Math.cos(th), b * Math.sin(u));
      uv.push(x / 0.394 + 0.5, j / n);
      rgb.push(color.r, color.g, color.b);
      const k = i * (n + 1) + j;
      if (i && j) {
        if (i > 1) index.push(k - n - 2, k - n - 1, k - 1);
        if (i < span.length - 1) index.push(k - 1, k - n - 1, k);
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [key, values, count] of [
    ['position', xyz, 3],
    ['color', rgb, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, count));
  g.setIndex(index);
  g.computeVertexNormals();
  // Weld the lighting at the UV seam. End caps share a tangent normal.
  const normals = g.attributes.normal,
    v = new T.Vector3(),
    w = v.clone();
  for (let i = 0; i < span.length; i++) {
    const start = i * (n + 1);
    if (i === 0 || i === span.length - 1) {
      v.set(Math.sign(span[i][0]), -1, 0).normalize();
      for (let j = 0; j <= n; j++) normals.setXYZ(start + j, v.x, v.y, v.z);
    } else {
      v.fromBufferAttribute(normals, start)
        .add(w.fromBufferAttribute(normals, start + n))
        .normalize();
      normals.setXYZ(start, v.x, v.y, v.z);
      normals.setXYZ(start + n, v.x, v.y, v.z);
    }
  }
  return g;
}
const half = Math.PI / 2;
function finish(batch, root, T, options) {
  const mesh = batch.mesh(root, new T.MeshStandardMaterial(options));
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
export function coatHanger(T, Batch, wood) {
  const model = new T.Group(),
    rail = new Batch(),
    metal = new Batch(),
    trim = new Batch();
  rail.add(shoulders(T));
  rail.lathe(
    '#ce702e',
    [0, -0.09, 0],
    [
      [0, -0.19],
      [0.008, -0.19],
      [0.009, -0.178],
      [0.009, 0.178],
      [0.008, 0.19],
      [0, 0.19],
    ],
    12,
    [0, 0, half],
  );
  const bronze = '#fac16d',
    enamel = '#11504e',
    steel = '#e3eff9';
  for (const side of [-1, 1]) {
    trim.lathe(
      enamel,
      [side * 0.154, -0.09, 0],
      [
        [0.008, -0.013],
        [0.0097, -0.012],
        [0.0097, 0.012],
        [0.008, 0.013],
      ],
      14,
      [0, 0, half],
    );
    metal.lathe(
      bronze,
      [side * 0.171, -0.09, 0],
      [
        [0.008, -0.003],
        [0.0097, -0.002],
        [0.0097, 0.002],
        [0.008, 0.003],
      ],
      14,
      [0, 0, half],
    );
    // Recessed cap on both faces of the neck.
    metal.lathe(
      bronze,
      [0, 0.084, 0.012 * side],
      [
        [0, 0],
        [0.006, 0],
        [0.005, 0.003],
        [0.004, 0.0035],
        [0, 0.0035],
      ],
      14,
      [side * half, 0, 0],
    );
    trim.box('#673615', [0, 0.084, 0.0156 * side], [0.006, 0.001, 0.0005], [0, 0, -0.55]);
  }
  trim.lathe(
    enamel,
    [0, 0.09, 0],
    [
      [0.008, 0],
      [0.011, 0.004],
      [0.011, 0.014],
      [0.009, 0.016],
      [0, 0.016],
    ],
    16,
  );
  metal.lathe(
    bronze,
    [0, 0.103, 0],
    [
      [0.007, 0],
      [0.011, 0],
      [0.011, 0.003],
      [0.009, 0.005],
      [0.007, 0.005],
    ],
    18,
  );
  metal.lathe(
    steel,
    [0, 0, 0],
    [
      [HOOK.wire, 0.104],
      [HOOK.wire, HOOK.y - HOOK.r],
    ],
    12,
  );
  metal.add(
    new T.TorusGeometry(HOOK.r, HOOK.wire, 10, 48, (260 * Math.PI) / 180),
    steel,
    [0, HOOK.y, 0],
    [0, 0, (10 * Math.PI) / 180],
  );
  const cap = new T.SphereGeometry(HOOK.wire, 12, 8);
  for (const point of [hookPoints[0], hookPoints.at(-1)]) metal.add(cap, steel, point);
  finish(rail, model, T, { map: wood, roughness: 0.36, metalness: 0.04 });
  finish(trim, model, T, { roughness: 0.43, metalness: 0.13 });
  finish(metal, model, T, { metalness: 0.84, roughness: 0.205, envMapIntensity: 1.38 });
  return model;
}

export function coatRack(T, Batch) {
  const model = new T.Group(),
    metal = new Batch(),
    rubber = new Batch(),
    colour = new Batch();
  const joint = '#203737',
    tipped = '#f4bd70',
    chrome = '#cfe3e7';
  for (const [i, [a, b, r]] of rackSegments.entries()) {
    const mid = a.map((v, k) => (v + b[k]) * 0.5);
    const l = Math.hypot(...a.map((v, k) => v - b[k])) * 0.5;
    const rotation = l === 0.59 ? [0, 0, half] : a[2] !== b[2] ? [half, 0, 0] : [0, 0, 0];
    if (r === 0.032) {
      rubber.lathe(
        '#192d30',
        mid,
        [
          [0, -l - 0.025],
          [0.028, -l - 0.025],
          [r, -l - 0.021],
          [r, l - 0.003],
          [0.025, l],
          [0, l],
        ],
        12,
      );
      colour.lathe(
        0xffffff,
        mid,
        [
          [0.031, 0.004],
          [0.0325, 0.006],
          [0.0325, 0.013],
          [0.031, 0.014],
        ],
        12,
      );
    } else if (i === 0) {
      // The target is a continuous steel rod, including the two ends.
      metal.lathe(
        tipped,
        mid,
        [
          [0, -l],
          [r, -l],
          [r, l],
          [0, l],
        ],
        20,
        rotation,
      );
    } else {
      const post = l > 0.7;
      const profile = post
        ? [
            [0, -l],
            [r, -l],
            [r, 0.02],
            [0.016, 0.031],
            [0.016, l],
            [0, l],
          ]
        : [
            [0, -l],
            [r, -l],
            [r, l],
            [0, l],
          ];
      metal.lathe(chrome, mid, profile, 14, rotation);
    }
  }
  for (const x of [-0.59, 0.59]) {
    for (const y of [0.079, 0.8, 1.495]) {
      rubber.lathe(
        joint,
        [x, y, 0],
        [
          [0.014, -0.026],
          [0.023, -0.022],
          [0.023, 0.018],
          [0.02, 0.023],
          [0.014, 0.023],
        ],
        16,
      );
      colour.lathe(
        0xffffff,
        [x, y, 0],
        [
          [0.022, -0.008],
          [0.0235, -0.007],
          [0.0235, 0.006],
          [0.022, 0.007],
        ],
        16,
      );
    }
    metal.lathe(
      tipped,
      [x, 1.517, 0],
      [
        [0.014, -0.012],
        [0.021, -0.01],
        [0.021, 0.012],
        [0.018, 0.017],
        [0, 0.017],
      ],
      16,
    );
    colour.lathe(
      0xffffff,
      [x, 0.425, 0],
      [
        [0.018, -0.293],
        [0.0195, -0.291],
        [0.0195, 0.29],
        [0.018, 0.292],
      ],
      16,
    );
    for (const z of [-0.296, 0.296])
      rubber.lathe(
        joint,
        [x, 0.055, z],
        [
          [0.018, -0.011],
          [0.021, 0],
          [0.018, 0.011],
        ],
        12,
        [half, 0, 0],
      );
    for (const sign of [-1, 1]) {
      metal.lathe(
        chrome,
        [x, 0.81, 0.021 * sign],
        [
          [0.005, 0],
          [0.006, 0.002],
          [0.004, 0.004],
          [0, 0.004],
        ],
        10,
        [half * sign, 0, 0],
      );
    }
  }
  finish(rubber, model, T, { roughness: 0.66, metalness: 0.22 });
  finish(metal, model, T, { roughness: 0.265, metalness: 0.79, envMapIntensity: 1.26 });
  finish(colour, model, T, { roughness: 0.38, metalness: 0.24 }).name = 'lacquer';
  return model;
}
