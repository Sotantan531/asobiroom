import { Batch, Skin, v, brass, ink, cream, tau, axisX, axisY } from './base';
export function melon(b: Batch) {
  // Irregular longitudinal dark stripes run from stem to blossom.
  const point = (u: number, w: number, n = 0) => {
    const a = tau * u + 0.029 * Math.sin(w * 21 + u * 24);
    const r = (0.353 + n) * Math.sin(w * Math.PI);
    return v(Math.sin(a) * r, -Math.cos(w * Math.PI) * 0.347, Math.cos(a) * r);
  };
  b.grid(
    34,
    19,
    0x80cc20,
    Skin.Plain,
    (u, w) => point(u, w),
    (_u, w) => 0.72 + 0.592 * w,
  );
  for (let i = 0; i < 11; i++)
    b.grid(5, 24, i % 2 ? 0x126238 : 0x158039, Skin.Leaf, (u, w) => {
      const width = 0.03 * (0.97 + 0.18 * Math.sin(w * 37 + i * 7) + 0.14 * Math.sin(w * 48));
      return point(i / 11 + (u - 0.5) * width + 0.007 * Math.cos(w * 8 + i), w, 0.007);
    });
  b.sweep(
    [v(0, 0.318, 0), v(0.02, 0.393, 0.01), v(0.071, 0.421, 0.018), v(0.097, 0.4, 0.027)],
    [0.035, 0.021, 0.02, 0.012],
    0x44491c,
    Skin.Bark,
  );
  b.sweep(
    [v(0.026, 0.379, 0.009), v(-0.064, 0.407, 0.018), v(-0.136, 0.378, 0.059)],
    [0.016, 0.052, 0.003],
    0x359c22,
    Skin.Leaf,
  );
}
export function half(b: Batch) {
  for (let k = 0; k < 11; k++)
    b.grid(4, 11, k % 2 ? 0x7fbc20 : 0x13813b, Skin.Leaf, (u, w) => {
      const a = (tau * (k + u)) / 11,
        r = 0.351 * Math.sin((w * Math.PI) / 2);
      return v(Math.cos(a) * r, Math.sin(a) * r, -0.35 * Math.cos((w * Math.PI) / 2));
    });
  b.rod(v(0, 0, -0.026), v(0, 0, 0.007), 0.334, 0xfff8cd, Skin.Plain, 26);
  b.rod(v(0, 0, 0.007), v(0, 0, 0.012), 0.294, 0xff2621, Skin.Plain, 26);
  for (let k = 0; k < 12; k++) {
    const a = (tau * k) / 12,
      r = 0.163 + 0.054 * Math.cos(3 * a + 0.42);
    b.sweep(
      [
        v(Math.cos(a) * r, Math.sin(a) * r, 0.013),
        v(Math.cos(a) * (r + 0.043), Math.sin(a) * (r + 0.043), 0.013),
      ],
      [0.02, 0.005],
      0x451919,
      Skin.Plain,
      7,
    );
  }
}
function sprig(b: Batch, h: number) {
  b.sweep(
    [v(0, h - 0.056, 0), v(-0.023, h + 0.026, 0), v(0.027, h + 0.1, 0)],
    [0.031, 0.021, 0.019],
    0x674017,
    Skin.Wood,
  );
  b.grid(5, 7, 0x3aa312, Skin.Leaf, (u, w) =>
    v(
      -w * 0.227,
      h + 0.041 + 0.047 * Math.sin(w * 2.86) + 0.036 * Math.cos(u * Math.PI),
      Math.sin(w * Math.PI) * (u - 0.5) * 0.13,
    ),
  );
}
export function fruit(b: Batch, kind: number) {
  if (kind === 2) {
    melon(b);
    b.deform((p) => p.multiplyScalar(0.691));
    return;
  }
  if (kind === 4) {
    b.ball(v(), 0.231, 0.222, 0.236, 0x5c257e, Skin.Steel, 14, 7);
    for (let k = 0; k < 15; k++) {
      const y = (k - 7) / 7,
        r = Math.sqrt(1 - y * y);
      const a = 2.399 * k,
        dir = v(Math.cos(a) * r, y, Math.sin(a) * r);
      if (dir.z > 0.6 && Math.abs(y) < 0.65) continue;
      b.rod(
        dir.clone().multiplyScalar(0.178),
        dir.clone().multiplyScalar(0.352),
        0.082,
        0x27384f,
        Skin.Steel,
        7,
        0.004,
      );
    }
    for (const s of [-1, 1]) {
      b.ball(v(s * 0.078, 0.032, 0.217), 0.042, 0.048, 0.024, cream);
      b.ball(v(s * 0.066, 0.028, 0.238), 0.022, 0.037, 0.012, 0xd51210, Skin.Melt);
      b.rod(v(s * 0.032, 0.061, 0.24), v(s * 0.126, 0.102, 0.217), 0.021, ink, Skin.Plain);
    }
    b.sweep(
      [v(-0.097, -0.067, 0.205), v(-0.024, -0.039, 0.245), v(0.042, -0.076, 0.236), v(0.093, -0.045, 0.22)],
      0.021,
      cream,
    );
    return;
  }
  if (kind === 1) {
    b.ball(v(), 0.185, 0.235, 0.185, 0xff9a07, Skin.Plain, 13, 9);
    for (let k = 0; k < 8; k++) {
      const a = (tau * k) / 8;
      b.grid(4, 5, k % 2 ? 0x267926 : 0x67b917, Skin.Leaf, (u, w) => {
        const r = 0.03 + w * w * 0.152,
          q = a + (u - 0.5) * 0.79;
        return v(
          Math.sin(q) * r,
          0.159 + w * (k % 2 ? 0.204 : 0.134) + 0.039 * Math.sin(w * Math.PI),
          Math.cos(q) * r,
        );
      });
      for (const sign of [-1, 1]) {
        b.sweep(
          Array.from({ length: 7 }, (_, j) => {
            const y = -0.202 + j * 0.067,
              r = 0.187 * Math.sqrt(1 - (y / 0.236) ** 2),
              q = a + sign * j * 0.337;
            return v(Math.sin(q) * r, y, Math.cos(q) * r);
          }),
          0.011,
          0xffc64d,
          Skin.Plain,
          4,
        );
      }
    }
    return;
  }
  const gold = kind === 3;
  const skin = gold ? Skin.Steel : Skin.Plain;
  b.grid(
    23,
    13,
    gold ? 0xffbe19 : 0xff471a,
    skin,
    (u, w) => {
      const a = tau * u,
        h = w * Math.PI,
        r = (gold ? 0.237 : 0.201) * Math.sin(h) ** 0.77 * (0.989 - 0.115 * Math.cos(h));
      return v(
        Math.sin(a) * r,
        -0.203 * Math.cos(h) + 0.023 * Math.cos(3 * h) + 0.008 * Math.cos(5 * a),
        Math.cos(a) * r,
      );
    },
    (u, w) => 0.72 + 0.63 * w + 0.08 * Math.cos(5 * u * tau),
  );
  sprig(b, 0.176);
  if (gold) b.seal(v(0, 0, 0.237), 0.149, 5, axisX, axisY, 0xfff295);
}
export function crate(b: Batch, tint: number) {
  const radius = 0.471;
  for (let k = 0; k < 5; k++)
    b.rod(
      v(0, -0.271 + k * 0.076, 0),
      v(0, -0.208 + k * 0.076, 0),
      radius - 0.114 + k * 0.021,
      k === 3 ? tint : 0xd77826,
      Skin.Rope,
      24,
      radius - 0.083 + k * 0.021,
    );
  for (let k = 0; k < 16; k++) {
    const a = (tau * k) / 16,
      x = Math.sin(a),
      z = Math.cos(a);
    b.rod(v(x * 0.356, -0.252, z * 0.356), v(x * 0.459, 0.108, z * 0.459), 0.027, 0xf8b957, Skin.Rope, 5);
  }
  b.ring(v(0, 0.112, 0), radius, 0.052, tint, Skin.Cloth, 24);
  b.ring(v(0, 0.157, 0), radius - 0.004, 0.027, 0xffd469, Skin.Rope, 24);
  b.rod(v(0, 0.107, 0), v(0, 0.116, 0), radius - 0.047, 0x894117, Skin.Wood, 23);
  b.seal(v(0, -0.01, 0.487), 0.122, 5);
}
export function blindfold(b: Batch, tint: number) {
  const point = (u: number, w: number) => {
    const a = (u - 0.5) * 3.02;
    return v(
      0.372 * Math.sin(a),
      0.272 + (w - 0.5) * 0.189 + 0.018 * Math.sin(2.1 * a),
      0.024 + 0.362 * Math.cos(a),
    );
  };
  b.grid(34, 5, ink, Skin.Cloth, point);
  for (const h of [0, 1])
    b.sweep(
      Array.from({ length: 34 }, (_, k) => point(k / 33, h)),
      0.014,
      tint,
      Skin.Cloth,
      5,
    );
  b.seal(v(0, 0.257, 0.394), 0.071, 5, axisX, axisY, brass);
  b.ball(v(-0.353, 0.262, 0.07), 0.092, 0.061, 0.087, tint, Skin.Cloth);
  b.sweep(
    [v(-0.358, 0.26, 0.07), v(-0.452, 0.32, 0.132), v(-0.534, 0.237, 0.251)],
    [0.058, 0.049, 0.012],
    tint,
    Skin.Cloth,
  );
  b.sweep(
    [v(-0.368, 0.26, 0.06), v(-0.441, 0.226, 0.067), v(-0.459, 0.115, 0.178)],
    [0.049, 0.042, 0.012],
    tint,
    Skin.Cloth,
  );
}
export function staff(b: Batch, tint: number) {
  b.rod(v(0, -0.156, 0), v(0, 0.946, 0), 0.038, 0xca7b31, Skin.Wood, 10, 0.049);
  b.rod(v(0, 0.77, 0), v(0, 0.953, 0), 0.064, tint, Skin.Cloth, 10);
  b.ball(v(0, 0.962, 0), 0.062, 0.042, 0.062, brass, Skin.Steel);
  b.rod(v(0, -0.156, 0), v(0, 0.092, 0), 0.047, 0xa04b19, Skin.Rope, 9);
}
