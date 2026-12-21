// Parametric weeping garden figures. Each pose and expression is built
// independently, only on first use. The same indexed triangles are used by
// WebGL, the CPU rasterizer and the exact screen-edge visibility test.
const cache = new Map();
export const statueScale = 0.55;
export function stone(key) {
  if (!cache.has(key)) {
    const small = key.startsWith('small'),
      head = key.includes('head'),
      scare = key === 'scarehead';
    const n = scare ? 2 : Number(key.slice(-1));
    if (!(n >= 0 && n <= 3)) throw Error('Unknown sculpture ' + key);
    cache.set(key, sculpt(n, head, small, scare));
  }
  return cache.get(key);
}
function sculpt(id, head, small, jumpscare) {
  const pose = id,
    expression = id,
    lod = small ? 0.36 : 0.75;
  const points = [],
    index = [];
  const stone = 7,
    hair = 14,
    stain = 15,
    PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t;
  const unit = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => a.map((x, i) => x - b[i]);

  // Work on one grid per patch. Build each sample once and average its
  // incident normals. Keep the original coordinates (and their float rounding)
  // of the gameplay silhouettes, including fingertips and the split sockets.
  function surface(fn, U, V, m, outward) {
    U = Math.max(5, Math.ceil(U * lod));
    V = Math.max(3, Math.ceil(V * lod));
    const base = points.length / 7,
      step = U + 1;
    const pos = [],
      normals = [],
      axes = [];
    for (let j = 0; j <= V; j++)
      for (let i = 0; i <= U; i++) {
        const u = i / U,
          v = j / V,
          p = fn(u, v);
        pos.push(p);
        normals.push([0, 0, 0]);
        axes.push(outward(p, u, v));
      }
    const faces = [];
    function add(a, b, c) {
      const n = cross(sub(pos[b], pos[a]), sub(pos[c], pos[a]));
      const len = Math.hypot(...n);
      if (len < 1e-11) return;
      const radial = axes[a].map((v, i) => v + axes[b][i] + axes[c][i]);
      const scale = (n[0] * radial[0] + n[1] * radial[1] + n[2] * radial[2] < 0 ? -1 : 1) / len;
      for (const k of [a, b, c]) {
        const q = normals[k];
        q[0] += n[0] * scale;
        q[1] += n[1] * scale;
        q[2] += n[2] * scale;
      }
      faces.push(a, b, c);
    }
    for (let j = 0; j < V; j++)
      for (let i = 0; i < U; i++) {
        const a = j * step + i,
          b = a + 1,
          c = a + step,
          d = c + 1;
        add(a, b, d);
        add(a, d, c);
      }
    // Close lighting at the wrap of a turned surface and at its poles.
    for (let j = 0; j <= V; j++) {
      const a = j * step,
        b = a + U;
      if (Math.hypot(...sub(pos[a], pos[b])) > 1e-7) continue;
      const pole = Math.hypot(...sub(pos[a], pos[a + (U >> 1)])) < 1e-7;
      let sum = [0, 0, 0];
      for (let i = a; i <= b; i += pole ? 1 : U) for (let k = 0; k < 3; k++) sum[k] += normals[i][k];
      if (Math.hypot(...sum) > 1e-8) for (let i = a; i <= b; i += pole ? 1 : U) normals[i] = sum;
    }
    for (let i = 0; i < pos.length; i++) {
      const n =
        Math.hypot(...normals[i]) > 1e-8
          ? unit(normals[i])
          : Math.hypot(...axes[i]) > 1e-8
            ? unit(axes[i])
            : [0, 1, 0];
      points.push(...pos[i], ...n, m);
    }
    for (const f of faces) index.push(base + f);
  }
  function interp(r, t) {
    let v = clamp(t, 0, 1) * (r.length - 1),
      i = Math.min(r.length - 2, Math.floor(v)),
      u = v - i;
    return r[i].map((a, k) => mix(a, r[i + 1][k], u));
  }
  function ell(x, y, z, w, h, d, m = stone, U = 24, V = 16) {
    surface(
      (u, v) => {
        let a = u * 2 * PI,
          b = clamp(v, 0, 1) * PI;
        return [x + w * Math.sin(b) * Math.cos(a), y + h * Math.cos(b), z + d * Math.sin(b) * Math.sin(a)];
      },
      U,
      V,
      m,
      (p) => [p[0] - x, p[1] - y, p[2] - z],
    );
  }
  function strand(points, radii, m = stone, U = 12, V = 14, grooves = 0) {
    const widths = radii.map((x) => [x]);
    // A fixed reference for each high-resolution lock of hair prevents
    // a sudden twist where a segment crosses the vertical axis.
    const full = unit(sub(points.at(-1), points[0]));
    const ref = Math.hypot(...full) < 0.9 ? [0, 0, 1] : Math.abs(full[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0];
    surface(
      (u, v) => {
        const c = interp(points, v),
          t = unit(sub(interp(points, v + 0.002), interp(points, v - 0.002))),
          a = unit(cross(t, !small ? ref : Math.abs(t[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])),
          b = cross(t, a),
          r = interp(widths, v)[0],
          q = u * 2 * PI,
          rr = r * (1 + grooves * Math.cos(q * 6 + v * 3));
        return c.map((x, k) => x + rr * (a[k] * Math.cos(q) + b[k] * Math.sin(q)));
      },
      U,
      V,
      m,
      (p, u, v) => sub(p, interp(points, v)),
    );
  }
  if (!head) {
    const robe = [
      [0.018, 0.355, 0.245],
      [0.12, 0.34, 0.235],
      [0.29, 0.31, 0.22],
      [0.52, 0.27, 0.196],
      [0.78, 0.235, 0.165],
      [1.02, 0.205, 0.148],
      [1.19, 0.235, 0.185],
      [1.4, 0.29, 0.17],
      [1.52, 0.13, 0.115],
    ];
    surface(
      (u, v) => {
        let t = u * 2 * PI,
          [y, w, d] = interp(robe, v);
        const fold = 1 + 0.1 * Math.cos(t * 13 + y * 2.1) + 0.035 * Math.sin(t * 24 - y * 5.3),
          hem = (1 - v) ** 8 * (0.018 + 0.012 * Math.sin(t * 19) + 0.01 * Math.cos(t * 31));
        return [w * Math.cos(t) * fold, y + hem, d * Math.sin(t) * fold - 0.025 * Math.sin(v * PI)];
      },
      72,
      48,
      stone,
      (p) => [p[0], 0, p[2]],
    );
    // Layered drapery panels: sculpted folds with uneven, eroded edges, never a pedestal.
    for (const side of [-1, 1]) {
      surface(
        (u, v) => {
          let y = 1.46 - v * 1.4,
            t = mix(0.12, 1.23, u) * side,
            w = 0.25 + 0.1 * v,
            d = 0.18 + 0.075 * v;
          let ripple = 0.021 * Math.cos(u * PI * 8 + v * 4);
          return [
            Math.sin(t) * (w + ripple),
            y + 0.024 * Math.sin(u * PI * 7) * v,
            -Math.cos(t) * (d + ripple) - 0.033 * Math.sin(v * PI),
          ];
        },
        24,
        30,
        stone,
        () => [0, 0, -1],
      );
    }
    // The inspection/close-up LOD resolves the undercloth between the raised
    // bands. Keep the exact gameplay silhouette used in the pursuit checks.
    if (!small) {
      surface(
        (u, v) => {
          const a = Math.sin(PI * u),
            x = (u - 0.5) * 0.609;
          const top = 1.491 + 0.047 * a;
          const bottom = 1.213 - 0.176 * a + 0.014 * Math.sin(13 * u);
          const roll = 0.5 - 0.5 * Math.cos(PI * 2 * (4.3 * v + 0.1 * a + 0.032 * Math.sin(8 * u + 4 * v)));
          const depth =
            (0.073 + 0.151 * a + 0.034 * roll + 0.006 * Math.cos(24 * u + 2 * v)) *
            Math.min(1, 0.18 + v * 4.7, 0.53 + (1 - v) * 7.8);
          return [x, mix(top, bottom, v) - 0.031 * a * Math.sin(v * PI), -depth];
        },
        56,
        68,
        stone,
        () => [0, 0, -1],
      );
      // Rolled collar lies under the hair, resting on the carved mantle.
      const collar = Array.from({ length: 17 }, (_, i) => {
        const a = ((i - 8) * PI) / 16;
        return [0.28 * Math.sin(a), 1.484 - 0.07 * Math.cos(a), -0.066 - 0.181 * Math.cos(a)];
      });
      strand(collar, [0.029, 0.031, 0.029], stone, 14, 30, 0.068);
      // A small weathered stone clasp, with a recessed lozenge.
      const corners = [
        [0, 1.473, -0.267],
        [0.044, 1.419, -0.274],
        [0, 1.364, -0.27],
        [-0.044, 1.419, -0.274],
        [0, 1.473, -0.267],
      ];
      strand(corners, [0.011, 0.012, 0.011], 14, 10, 32);
      ell(0, 1.42, -0.264, 0.029, 0.045, 0.017, stone, 16, 12);
    }
    // Shoulder mantle and diagonal folds, carved into the torso.
    if (small)
      for (let j = 0; j < 4; j++) {
        const points = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16,
            x = (t - 0.5) * 0.52;
          points.push([
            x,
            1.44 - j * 0.069 - 0.13 * Math.sin(t * PI) + 0.025 * (t - 0.5),
            -0.155 - 0.06 * Math.sin(t * PI),
          ]);
        }
        strand(points, [0.019, 0.026, 0.021], stone, 10, 20, 0.09);
      }
    ell(0, 1.55, 0, 0.1, 0.145, 0.095);
    const arms = [
      [
        [
          [-0.28, 1.42, 0],
          [-0.35, 1.1, -0.08],
          [-0.06, 1.02, -0.22],
        ],
        [
          [0.28, 1.42, 0],
          [0.34, 1.15, -0.11],
          [0.07, 1.12, -0.24],
        ],
      ],
      [
        [
          [-0.28, 1.42, 0],
          [-0.36, 1.17, -0.13],
          [-0.26, 1.27, -0.46],
        ],
        [
          [0.28, 1.42, 0],
          [0.36, 1.17, -0.13],
          [0.26, 1.27, -0.46],
        ],
      ],
      [
        [
          [-0.28, 1.42, 0],
          [-0.37, 1.08, -0.1],
          [-0.36, 0.74, -0.12],
        ],
        [
          [0.28, 1.42, 0],
          [0.36, 1.21, -0.13],
          [0.085, 1.43, -0.24],
        ],
      ],
      [
        [
          [-0.28, 1.42, 0],
          [-0.36, 1.2, -0.12],
          [-0.36, 1.33, -0.48],
        ],
        [
          [0.28, 1.42, 0],
          [0.36, 1.19, -0.12],
          [0.11, 1.34, -0.23],
        ],
      ],
    ][pose % 4];
    for (let a = 0; a < 2; a++) {
      const side = a ? 1 : -1,
        [shoulder, elbow, wrist] = arms[a],
        mid = elbow.map((v, i) => mix(v, wrist[i], 0.46));
      ell(...shoulder, 0.125, 0.13, 0.12);
      strand([shoulder, elbow, mid], [0.122, 0.101, 0.081], stone, 24, 24, 0.085);
      strand([elbow, mid, wrist], [0.073, 0.063, 0.043], stone, 20, 20);
      // Flared, hanging stone sleeve and carved cuff.

      surface(
        (u, v) => {
          const p = interp([shoulder, elbow, mid], v),
            t = u * 2 * PI,
            rr = 0.128 - 0.037 * v + 0.012 * Math.cos(t * 9 + v * 4);
          return [
            p[0] + rr * Math.cos(t),
            p[1] - (0.09 + 0.16 * v) * Math.max(0, Math.sin(t)) * v,
            p[2] + rr * Math.sin(t),
          ];
        },
        32,
        24,
        stone,
        (p, u, v) => sub(p, interp([shoulder, elbow, mid], v)),
      );
      strand(
        [mid.map((v, i) => mix(v, wrist[i], 0.05)), mid.map((v, i) => mix(v, wrist[i], 0.17))],
        [0.085, 0.083],
        stone,
        20,
        4,
        0.07,
      );
      // Palm and articulated tapered fingers. The hand follows the forearm.
      const d = unit(sub(wrist, mid)),
        across = unit(cross(d, Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])),
        up = unit(cross(across, d));
      const at = (l, w, h) => wrist.map((v, i) => v + d[i] * l + across[i] * w + up[i] * h);
      strand([wrist, at(0.04, 0, 0), at(0.089, 0, 0)], [0.043, 0.055, 0.041], stone, 20, 12);
      for (let k = 0; k < 4; k++) {
        let w = (k - 1.5) * 0.023,
          l = [0.077, 0.094, 0.089, 0.069][k],
          b = at(0.078, w, 0),
          kn = at(0.11, w * 1.07, 0.008),
          tip = at(0.078 + l, w * 1.25, -0.014 - (pose === 1 ? 0.014 : 0));
        strand([b, kn, tip], [0.0125, 0.011, 0.0075], stone, 10, 10);
        ell(...tip, 0.0075, 0.0075, 0.0075, stone, 10, 6);
      }
      strand(
        [at(0.026, -side * 0.036, 0), at(0.06, -side * 0.062, 0.011), at(0.095, -side * 0.057, -0.005)],
        [0.016, 0.012, 0.008],
        stone,
        12,
        10,
      );
    }
  } else {
    // Open-faced sculpture with hair parted over the temples, no hood.
    // Four completely dark-eyed expressions. The mouth is an actual opening in the facial mesh.
    const ex = jumpscare ? 2 : expression % 4,
      jawDrop = [0, 0.012, 0.104, 0.026][ex];
    const face = [
      [1.585, 0.023, 0.04, -0.045],
      [1.62, 0.079, 0.068, -0.041],
      [1.67, 0.114, 0.098, -0.039],
      [1.73, 0.146, 0.12, -0.027],
      [1.79, 0.151, 0.126, -0.024],
      [1.85, 0.146, 0.126, -0.019],
      [1.92, 0.127, 0.109, -0.011],
      [1.973, 0.086, 0.077, -0.002],
      [2.0, 0.008, 0.012, 0],
    ].map(([y, w, d, z]) => {
      const j = clamp((1.735 - y) / 0.15, 0, 1);
      return [y - j * jawDrop, w * (1 - 0.1 * j * (ex === 2 ? 1 : 0)), d, z - 0.022 * j * (ex === 2 ? 1 : 0)];
    });
    function skin(u, v, offset = 0) {
      let [y, w, d, z] = interp(face, v);
      const t = u * 2 * PI,
        front = Math.max(0, Math.cos(t));
      const angle = Math.atan2(Math.sin(t), Math.cos(t));
      const gauss = (x, a, b) => Math.exp(-((x / a) ** 2 + (y - b[0]) ** 2 / b[1] ** 2));
      const socket =
        0.035 * (gauss(angle - 0.49, 0.22, [1.795, 0.028]) + gauss(angle + 0.49, 0.22, [1.795, 0.028]));
      const nose = 0.039 * gauss(angle, 0.16, [1.747, 0.038]) + 0.013 * gauss(angle, 0.24, [1.721, 0.014]);
      const cheek =
        (ex === 1 || ex === 3 ? 0.021 : 0.012) *
        (gauss(angle - 0.72, 0.25, [1.745, 0.028]) + gauss(angle + 0.72, 0.25, [1.745, 0.028]));
      return [
        w * Math.sin(t) + offset * Math.sin(t),
        y,
        z - d * Math.cos(t) + front * (socket - nose - cheek) - offset * Math.cos(t),
      ];
    }
    const yV = (y) => {
      let i = face.findIndex((r) => r[0] >= y);
      if (i < 0) return 1;
      if (i === 0) return 0;
      return (i - 1 + (y - face[i - 1][0]) / (face[i][0] - face[i - 1][0])) / (face.length - 1);
    };
    const patch = (fn, U, V, m) => surface(fn, U, V, m, () => [0, 0, -1]);
    const eyeOpen = [0.023, 0.025, 0.032, 0.022][ex],
      mouthHalf = [0.43, 0.94, 0.73, 0.83][ex],
      eyeBandLow = 1.751,
      eyeBandHigh = 1.841,
      eyeHalf = 0.335,
      eyeBlack = 16;
    const faceNormal = (p) => [p[0], p[1] - 1.79, p[2] + 0.025];
    function mouthY(t, lower) {
      const q = clamp(t, -1, 1),
        w = Math.max(0, 1 - q * q),
        corner = [0.004, 0.053, 0.023, 0.034][ex] * q * q + (ex === 3 ? 0.018 * q : 0);
      return 1.668 + corner + (lower ? -[0.005, 0.019, 0.112, 0.027][ex] : [0.003, 0.009, 0.02, 0.006][ex]) * w;
    }
    // Keep the rear and sides closed, then connect the upper/lower face to the opening.
    // Split the face at the eye band. No pale facial triangles exist inside either socket.
    const eyeLowV = yV(eyeBandLow),
      eyeHighV = yV(eyeBandHigh);
    surface(
      (u, v) => skin(mix(mouthHalf, 2 * PI - mouthHalf, u) / (2 * PI), mix(0, eyeLowV, v)),
      68,
      36,
      stone,
      faceNormal,
    );
    for (const lower of [false, true])
      surface(
        (u, v) => {
          const t = 2 * u - 1,
            edge = yV(mouthY(t, lower));
          return skin((t * mouthHalf) / (2 * PI), lower ? mix(0, edge, v) : mix(edge, eyeLowV, v));
        },
        44,
        24,
        stone,
        faceNormal,
      );
    surface((u, v) => skin(u - 0.5, mix(eyeHighV, 1, v)), 72, 24, stone, faceNormal);
    const eyeCenter = 0.49;
    for (const [lo, hi] of [
      [-PI, -eyeCenter - eyeHalf],
      [-eyeCenter + eyeHalf, eyeCenter - eyeHalf],
      [eyeCenter + eyeHalf, PI],
    ]) {
      surface(
        (u, v) => skin(mix(lo, hi, u) / (2 * PI), mix(eyeLowV, eyeHighV, v)),
        Math.max(8, Math.ceil((hi - lo) * 13)),
        12,
        stone,
        faceNormal,
      );
    }
    for (const side of [-1, 1]) {
      const edgeY = (t, lower) =>
        1.797 + (lower ? -1 : 1) * eyeOpen * Math.sqrt(Math.max(0, 1 - t * t)) + 0.003 * side * t;
      // Precisely adjacent top/bottom stone surfaces meet a fully black concave socket.
      for (const lower of [false, true])
        surface(
          (u, v) => {
            const t = 2 * u - 1,
              a = (side * eyeCenter + eyeHalf * t) / (2 * PI),
              edge = yV(edgeY(t, lower));
            return skin(a, lower ? mix(eyeLowV, edge, v) : mix(edge, eyeHighV, v));
          },
          40,
          12,
          stone,
          faceNormal,
        );
      patch(
        (u, v) => {
          const t = 2 * u - 1,
            a = (side * eyeCenter + eyeHalf * t) / (2 * PI),
            y = mix(edgeY(t, true), edgeY(t, false), v),
            p = skin(a, yV(y), 0.0008);
          p[2] += 0.012 * Math.max(0, 1 - t * t) * Math.sin(PI * clamp(v, 0, 1));
          return p;
        },
        40,
        16,
        eyeBlack,
      );
    }
    // Concave mineral-black mouth interior, not a flat decal. Its rear sits inside the skull.
    patch(
      (u, v) => {
        const t = 2 * u - 1,
          theta = (t * mouthHalf) / (2 * PI),
          lo = mouthY(t, true),
          hi = mouthY(t, false),
          y = mix(lo, hi, v),
          p = skin(theta, yV(y), 0.0015);
        const recess = (ex === 2 ? 0.073 : 0.034) * Math.max(0, 1 - t * t) * Math.sin(PI * clamp(v, 0, 1));
        p[2] += Math.min(recess, Math.max(0, -0.106 - p[2]));
        return p;
      },
      44,
      22,
      stain,
    );
    for (const lower of [false, true]) {
      const lip = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 12 - 1;
        lip.push(skin((t * mouthHalf) / (2 * PI), yV(mouthY(t, lower)), 0.003));
      }
      strand(lip, lower ? [0.003, 0.006, 0.003] : [0.003, 0.005, 0.003], stone, 10, 28);
    }
    // Broad asymmetrical smile and wide jaw both have carved, dark stone inner ridges.
    // No bright teeth or eyeballs: leave the cavity predominantly black.
    if (ex === 1 || ex === 2 || ex === 3) {
      for (const lower of [false, true]) {
        const ridge = [];
        for (let i = 0; i <= 16; i++) {
          const t = (i / 8 - 1) * 0.76,
            lo = mouthY(t, true),
            hi = mouthY(t, false);
          const y = mix(lo, hi, lower ? 0.15 : 0.83),
            p = skin((t * mouthHalf) / (2 * PI), yV(y), -0.008);
          p[2] += 0.005;
          ridge.push(p);
        }
        strand(ridge, [0.003, 0.005, 0.003], 14, 8, 18, 0.18);
      }
    }
    for (const side of [-1, 1]) {
      // Black recessed sockets only, with a carved eyelid edge and uneven rain streaks.
      const brow = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        brow.push(
          skin(
            (side * 0.49 + (u - 0.5) * 0.59) / (2 * PI),
            yV(
              1.797 +
                eyeOpen +
                0.016 +
                (ex === 2 ? -0.008 : ex === 3 ? 0.01 : 0) * (u - 0.5) * side +
                0.004 * Math.sin(u * PI),
            ),
            0.005,
          ),
        );
      }
      strand(brow, [0.004, 0.006, 0.004], stone, 10, 14);
      // Each streak starts INSIDE the black socket and follows its curved lower edge.
      // Extra offset compensates for the triangulated skin approximation at low LOD.
      for (let k = 0; k < 3; k++) {
        const len = [0.124, 0.098, 0.073][k] + 0.01 * (side === 1 ? 1 : 0),
          start = side * eyeCenter + (k - 1) * 0.115;
        const streak = (u, v) => {
          const t = clamp(v, 0, 1),
            w = (0.17 - 0.141 * t) * (1 + 0.12 * Math.sin(t * 29 + k)),
            theta = start + side * (0.13 * t + 0.024 * Math.sin(t * 9) * t) + (u - 0.5) * w;
          const q = clamp((theta - side * eyeCenter) / eyeHalf, -1, 1),
            lower = 1.797 - eyeOpen * Math.sqrt(Math.max(0, 1 - q * q)) + 0.003 * side * q;
          const floor = mouthY(clamp(theta / mouthHalf, -1, 1), false) + 0.009;
          return skin(theta / (2 * PI), yV(Math.max(floor, lower + 0.012 - len * t)), 0.012);
        };
        patch(streak, 12, 32, stain);
        // Unlit black root overlaps the socket and the stain: no light-coloured seam.
        patch((u, v) => streak(u, v * 0.23), 12, 10, eyeBlack);
      }
      // Broken stone creases next to the smile pull toward the cheeks.
      if (ex === 1 || ex === 3) {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8,
            theta = side * (mouthHalf + 0.15 * t);
          pts.push(skin(theta / (2 * PI), yV(mouthY(side, false) + 0.028 * t), 0.003));
        }
        strand(pts, [0.004, 0.003, 0.0015], stain, 7, 12);
      }
    }
    // Hair cap and long stone tresses. Each ribbon is a curved, grooved 3D surface.
    surface(
      (u, v) => {
        let t = u * 2 * PI,
          b = clamp(v, 0, 1) * 1.5;
        let width = 0.161 * (1 + 0.025 * Math.cos(t * 22)),
          d = 0.149 * (1 + 0.028 * Math.cos(t * 22));
        return [
          width * Math.sin(b) * Math.sin(t),
          1.845 + 0.174 * Math.cos(b),
          0.004 + d * Math.sin(b) * Math.cos(t),
        ];
      },
      64,
      22,
      hair,
      (p) => [p[0], p[1] - 1.84, p[2]],
    );
    for (let k = 0; k < 24; k++) {
      const a = -PI * 0.69 + (k / 23) * PI * 1.38,
        side = a < 0 ? -1 : 1;
      const x = Math.sin(a),
        z = Math.cos(a),
        len = 0.6 + 0.065 * Math.sin(k * 1.9);
      const points = [
        [0.1 * x, 1.965 + 0.015 * z, 0.085 * z],
        [0.164 * x, 1.84, 0.145 * z],
        [0.178 * x + side * 0.017, 1.65, 0.135 * z],
        [0.19 * x + side * 0.038, 1.965 - len, 0.105 * z - 0.017],
      ];
      strand(points, [0.025, 0.031, 0.027, 0.014], hair, 12, 24, 0.13);
    }
    for (const side of [-1, 1])
      for (let k = 0; k < 7; k++) {
        const t = k / 6,
          points = [
            [side * (0.018 + 0.04 * t), 1.998 - 0.012 * t, -0.043 - 0.035 * t],
            [side * (0.115 + 0.047 * t), 1.915 - 0.019 * t, -0.114 + 0.024 * t],
            [side * (0.157 + 0.048 * t), 1.77, -0.104 + 0.026 * t],
            [side * (0.171 + 0.062 * t), 1.56, -0.125 + 0.03 * t],
            [side * (0.187 + 0.059 * t), 1.32 + 0.07 * Math.sin(k * 1.4), -0.157 + 0.032 * t],
          ];
        strand(points, [0.019, 0.025, 0.023, 0.022, 0.009], hair, 12, 30, 0.15);
      }
    // Thin surface mineral trails down the chin and neck; no glowing eyes.
    // Only stain the solid chin below the opening, never span its empty center.
    for (let k = 0; k < 3; k++) {
      const t = (k - 1) * 0.21,
        top = mouthY(t, true) - 0.012,
        bottom = face[0][0] + 0.012;
      if (top > bottom)
        patch(
          (u, v) => {
            const y = mix(top, bottom, v),
              theta = t * mouthHalf + 0.035 * Math.sin(v * 5 + k) + (u - 0.5) * (0.065 - 0.042 * v);
            return skin(theta / (2 * PI), yV(y), 0.004);
          },
          5,
          14,
          stain,
        );
    }

    // Bake a head-only tilt; it is stable while observed. The neck is anchored to the body.
    const tilt = jumpscare ? 0 : [-0.23, 0.31, -0.39, 0.14][ex],
      cs = Math.cos(tilt),
      sn = Math.sin(tilt),
      pivot = 1.58;
    for (let i = 0; i < points.length; i += 7) {
      const x = points[i],
        y = points[i + 1] - pivot,
        nx = points[i + 3],
        ny = points[i + 4];
      points[i] = x * cs - y * sn;
      points[i + 1] = pivot + x * sn + y * cs;
      points[i + 3] = nx * cs - ny * sn;
      points[i + 4] = nx * sn + ny * cs;
    }
  }

  const vertices = new Float32Array(points);
  if (small)
    for (let i = 0; i < vertices.length; i += 7) for (let j = 0; j < 3; j++) vertices[i + j] *= statueScale;
  // Orient triangles against their final, smoothed vertex normals, after
  // quantization. Drop collapsed triangles at the poles or ends of slits.
  let n = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 7,
      b = index[i + 1] * 7,
      c = index[i + 2] * 7;
    const ax = vertices[b] - vertices[a],
      ay = vertices[b + 1] - vertices[a + 1],
      az = vertices[b + 2] - vertices[a + 2];
    const bx = vertices[c] - vertices[a],
      by = vertices[c + 1] - vertices[a + 1],
      bz = vertices[c + 2] - vertices[a + 2];
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    if (nx * nx + ny * ny + nz * nz < 1e-22) continue;
    const d =
      nx * (vertices[a + 3] + vertices[b + 3] + vertices[c + 3]) +
      ny * (vertices[a + 4] + vertices[b + 4] + vertices[c + 4]) +
      nz * (vertices[a + 5] + vertices[b + 5] + vertices[c + 5]);
    index[n++] = a / 7;
    index[n++] = (d < 0 ? c : b) / 7;
    index[n++] = (d < 0 ? b : c) / 7;
  }
  if (vertices.length / 7 > 65535) throw Error('Stone mesh index overflow');
  index.length = n;
  return { vertices, index: new Uint16Array(index) };
}
