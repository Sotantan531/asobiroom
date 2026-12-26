import { Batch, Skin, v, axisY, axisX, axisZ, tau, brass, cream, ink } from './base';
import { pennants, post } from '../../feature/stage/island';

/** Shaped fore and aft sections. The keel narrows to a point well before the upper fairing. */
export function waterbike(b: Batch, color: number, trim: number) {
  type Profile = [z: number, height: number, halfWidth: number, depth: number];
  const hull = (rows: Profile[], tint: number, metal = false) => {
    b.grid(
      24,
      rows.length - 1,
      tint,
      metal ? Skin.Steel : Skin.Plain,
      (u, _w, _k, j) => {
        const [z, y, x, d] = rows[j],
          a = u * tau,
          sz = Math.sin(a),
          sy = Math.cos(a);
        return v(-Math.sign(sz) * Math.abs(sz) ** 0.68 * x, y + d * Math.sign(sy) * Math.abs(sy) ** 0.74, z);
      },
      (u, w) => 0.79 + 0.21 * Math.cos(tau * u) + 0.17 * w,
    );
  };
  hull(
    [
      [-1.258, 0.045, 0.31, 0.01],
      [-1.216, 0.064, 0.487, 0.198],
      [-0.84, 0.042, 0.591, 0.206],
      [-0.29, 0.037, 0.648, 0.224],
      [0.46, 0.076, 0.637, 0.259],
      [0.883, 0.159, 0.523, 0.211],
      [1.232, 0.282, 0.342, 0.159],
      [1.433, 0.353, 0.152, 0.079],
      [1.453, 0.357, 0.008, 0.003],
    ],
    trim,
  );
  hull(
    [
      [-1.27, 0.184, 0.324, 0.019],
      [-1.212, 0.201, 0.489, 0.053],
      [-0.73, 0.197, 0.633, 0.062],
      [0.018, 0.204, 0.682, 0.059],
      [0.66, 0.248, 0.622, 0.059],
      [1.097, 0.333, 0.429, 0.059],
      [1.452, 0.379, 0.17, 0.043],
      [1.462, 0.403, 0.006, 0.004],
    ],
    cream,
  );
  hull(
    [
      [-1.216, 0.26, 0.418, 0.026],
      [-0.646, 0.256, 0.577, 0.05],
      [0.065, 0.291, 0.621, 0.09],
      [0.56, 0.36, 0.565, 0.146],
      [0.85, 0.415, 0.49, 0.122],
      [1.26, 0.446, 0.291, 0.082],
      [1.47, 0.423, 0.092, 0.016],
    ],
    color,
  );
  hull(
    [
      [0.112, 0.294, 0.225, 0.035],
      [0.25, 0.399, 0.287, 0.121],
      [0.43, 0.502, 0.349, 0.185],
      [0.645, 0.543, 0.396, 0.237],
      [0.95, 0.49, 0.356, 0.164],
      [1.28, 0.458, 0.208, 0.062],
      [1.39, 0.459, 0.028, 0.012],
    ],
    color,
  );
  b.ball(v(0, 0.644, 0.614), 0.286, 0.205, 0.268, 0x163b5b, Skin.Steel, 18, 9);
  b.ball(v(0, 0.697, 0.634), 0.28, 0.168, 0.252, 0x34a2d7, Skin.Steel, 18, 9);
  b.sweep(
    [v(-0.336, 0.422, 0.323), v(-0.177, 0.663, 0.326), v(0.177, 0.663, 0.326), v(0.336, 0.422, 0.323)],
    0.047,
    ink,
    Skin.Steel,
    10,
  );
  b.rod(v(-0.267, 0.737, 0.335), v(0.267, 0.737, 0.335), 0.043, ink, Skin.Plain);
  b.ball(v(0, 0.35, -0.59), 0.291, 0.179, 0.612, ink, Skin.Cloth);
  b.ball(v(0, 0.429, -0.644), 0.251, 0.117, 0.526, trim, Skin.Cloth);
  for (const a of [-1, 1]) {
    b.rod(v(a * 0.114, 0.736, 0.335), v(a * 0.285, 0.736, 0.335), 0.049, trim, Skin.Plain, 9);
    b.sweep(
      [
        v(a * 0.567, 0.221, -1),
        v(a * 0.669, 0.246, -0.29),
        v(a * 0.693, 0.251, 0.284),
        v(a * 0.6, 0.314, 0.73),
        v(a * 0.387, 0.393, 1.119),
        v(a * 0.065, 0.441, 1.46),
      ],
      0.029,
      ink,
      Skin.Plain,
      7,
    );
    b.sweep(
      [
        v(a * 0.355, 0.537, 0.489),
        v(a * 0.411, 0.56, 0.661),
        v(a * 0.314, 0.554, 1.069),
        v(a * 0.081, 0.486, 1.323),
      ],
      [0.023, 0.044, 0.039, 0.009],
      cream,
      Skin.Plain,
      7,
    );
    b.sweep(
      [v(a * 0.321, 0.452, 1.023), v(a * 0.228, 0.49, 1.203), v(a * 0.089, 0.456, 1.389)],
      0.029,
      brass,
      Skin.Steel,
      6,
    );
  }
  b.seal(v(0, 0.585, 1.107), 0.139, 5, axisX, v(0, 0.421, -0.907), brass);
  b.rod(v(0, 0.109, -1.125), v(0, 0.109, -1.332), 0.193, ink, Skin.Steel);
  b.ring(v(0, 0.109, -1.332), 0.176, 0.029, brass, Skin.Steel, 18, axisZ);
}

export function buoy(b: Batch, tint: number) {
  b.ball(v(0, 0, 0), 0.175, 0.279, 0.175, tint, Skin.Plain);
  b.rod(v(0, -0.055, 0), v(0, 0.061, 0), 0.182, cream, Skin.Plain);
  b.ring(v(0, -0.082, 0), 0.161, 0.034, tint, Skin.Plain, 14);
  b.rod(v(0, 0.182, 0), v(0, 0.41, 0), 0.041, ink, Skin.Steel);
  b.ball(v(0, 0.413, 0), 0.061, 0.061, 0.061, 0xffba35, Skin.Melt);
}
export function startGate(b: Batch) {
  for (const x of [-5.21, 5.21]) {
    post(b, v(x, -0.53, 0), 3.758, 0.145, 3);
    b.rod(v(x, 3.22, 0), v(x, 3.49, 0), 0.081, ink, Skin.Steel, 9);
    b.seal(v(x, 3.44, 0.117), 0.334, 8);
  }
  pennants(b, v(-5.21, 3.21, 0), v(5.21, 3.21, 0), 0.536, 21, [0xff3a28, 0xffca28, cream, 0x12c5ea], 0.351);
}
export function finFish(b: Batch) {
  const body = (half: number, tint: number) => {
    b.grid(
      12,
      18,
      tint,
      Skin.Plain,
      (u, w) => {
        const t = (u + half) * Math.PI,
          r = Math.sin(w * Math.PI) ** 0.628 * (0.291 + 0.391 * w);
        return v(-r * Math.cos(t), 0.015 + r * Math.sin(t) * 0.879 + 0.068 * w, r * 0.09 - 1.517 + 3.21 * w);
      },
      (_u, w) => 0.718 + 0.26 * Math.sin(w * Math.PI),
    );
  };
  body(0, 0x3680b5);
  body(1, 0xe5f4f8);
  for (const side of [-1, 1]) {
    b.grid(5, 7, 0x22649b, Skin.Plain, (u, w) =>
      v(
        side * (0.286 + u * 0.782),
        0.069 - u * 0.23 + 0.08 * Math.sin(w * Math.PI),
        -0.049 - u * 0.497 + w * 0.46 * (1 - u),
      ),
    );
    b.ball(v(side * 0.308, 0.161, 1.198), 0.079, 0.096, 0.1, cream, Skin.Plain);
    b.ball(v(side * 0.323, 0.146, 1.26), 0.066, 0.074, 0.064, 0x162239);
    b.ball(v(side * 0.324, 0.181, 1.303), 0.022, 0.026, 0.027, cream);
    b.sweep(
      [v(side * 0.298, 0.256, 1.249), v(side * 0.212, 0.209, 1.354), v(side * 0.16, 0.201, 1.386)],
      [0.038, 0.034, 0.013],
      ink,
      Skin.Plain,
    );
    for (let j = 0; j < 3; j++)
      b.sweep(
        [
          v(side * 0.472, 0.142, 0.594 - j * 0.121),
          v(side * 0.509, 0.037, 0.55 - j * 0.121),
          v(side * 0.482, -0.057, 0.572 - j * 0.121),
        ],
        0.013,
        ink,
      );
    b.tri(v(side * 0.16, 0.15, -1.192), v(0, 0.73 * side, -1.857), v(-side * 0.156, -0.163, -1.32), 0x2a6c9b);
  }
  b.grid(7, 6, 0x326f9c, Skin.Plain, (u, w) =>
    v(
      Math.sin(w * tau) * 0.153 * (1 - u),
      0.25 + u * 0.757,
      0.042 - u * 0.429 + 0.381 * Math.cos(w * tau) * (1 - u),
    ),
  );
  b.ball(v(0, -0.156, 1.313), 0.309, 0.174, 0.259, 0x771521, Skin.Plain, 16, 8);
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.071,
      z = 1.588 - x * x * 0.98;
    b.tri(v(x - 0.041, -0.079, z - 0.028), v(x, -0.186, z), v(x + 0.041, -0.079, z - 0.028), cream);
    b.tri(v(x - 0.038, -0.24, z - 0.031), v(x, -0.186, z), v(x + 0.038, -0.24, z - 0.031), cream);
  }
}
export function swimRing(b: Batch, r = 0.58) {
  for (let j = 0; j < 8; j++) {
    const path = Array.from({ length: 5 }, (_, k) => {
      const a = (tau * (j + k * 0.25)) / 8;
      return v(Math.cos(a) * r, 0.024, Math.sin(a) * r);
    });
    b.sweep(path, 0.171, j % 2 ? cream : 0xff4121, Skin.Plain, 11);
  }
  b.ring(v(0, 0.046, 0), r + 0.18, 0.022, 0xe4ae5b, Skin.Rope);
}
export function reef(b: Batch) {
  b.rock(v(0, -0.46, 0), 0.634, 1.117, 0.632, 0x66566d, Skin.Crags, 9, 0x358272);
  for (const x of [-0.521, 0.521]) {
    b.rock(v(x, -0.36, 0.12), 0.41, 0.728, 0.48, 0x62475c);
    b.sweep(
      [v(x, -0.04, 0.362), v(x + 0.09, 0.31, 0.446), v(x, 0.53, 0.31)],
      [0.076, 0.069, 0.014],
      0xff4c17,
      Skin.Cloth,
      8,
    );
  }
  b.seal(v(0, 0.283, 0.56), 0.183, 5, axisX, axisY, 0xff8f18);
}
