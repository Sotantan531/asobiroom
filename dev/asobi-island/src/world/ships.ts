import { Clay, Finish as F, PI, v, lerp, offset, type Tint, type Point } from './mesh';
import { lash, swag } from './bridge';
import type { Workshop } from './workshop';

const cedar = 0x814321,
  gold = 0xffb837,
  ivory = 0xffefd2;
const hem = 0xe1b478,
  rum = 0xb35e2b,
  tar = 0x261e2c,
  red = 0xe5282d;
const row = (n: number, f: (t: number) => Point) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

function hull(d: Clay, pirate: boolean) {
  const wood = pirate ? 0x482d2b : cedar;
  /** Cubic flare at the bow, square stern and a keel that narrows below deck. */
  const sheer = (t: number, h: number, side: number) => {
    const z = 1.683 * (0.67 + 0.731 * Math.sin(2.99 * t) - 0.773 * t);
    return v(
      (t - 0.5) * (7.347 + 1.01 * h),
      -1.05 + 2.23 * h + (0.376 * (1 - t) ** 3 + 0.611 * t ** 4) * (0.4 + 0.6 * h),
      z * side * (0.41 + 0.59 * Math.sqrt(h)),
    );
  };
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const c = pirate
        ? [0x472431, 0x402233, tar, wood, 0x7b382a, tar][j]
        : [cedar, 0x713520, 0x874321, 0xa55126, 0xc88037, 0x854523][j];
      const lo = j / 6,
        hi = (j + 1) / 6;
      for (let k = 0; k < 15; k++) {
        const l = (side > 0 ? k : k + 1) / 15,
          r = (side > 0 ? k + 1 : k) / 15;
        d.sheet(
          sheer(l, lo, side),
          sheer(r, lo, side),
          sheer(r, hi, side),
          sheer(l, hi, side),
          c,
          F.Timber,
          0.67,
        );
      }
      d.pipe(
        row(15, (t) => sheer(t, hi, side)),
        j === 5 ? 0.091 : 0.038,
        j === 5 || j === 3 ? gold : wood,
        F.Plank,
        6,
      );
    }
    d.pipe(
      row(15, (t) => sheer(t, 1, side * 0.935)),
      0.114,
      wood,
      F.Timber,
      6,
    );
    for (let j = 1; j < 8; j++) {
      const t = j / 8;
      d.pipe(
        row(6, (h) => sheer(t, 0.19 + 0.801 * h, side)),
        j === 1 ? 0.061 : 0.046,
        wood,
        F.Plank,
        5,
      );
      d.oval(sheer(t, 0.94, side), 0.048, 0.052, 0.046, gold, F.Gilt, 5, 2);
    }
    if (pirate)
      for (let j = 0; j < 4; j++) {
        const t = (j + 1.43) / 6;
        const p = sheer(t, 0.813, side);
        d.block(p, 0.643, 0.542, 0.158, 0xc98330, F.Gilt);
        d.block(offset(p, 0, 0, side * 0.081), 0.493, 0.437, 0.171, 0x161622);
        d.post(p, offset(p, 0, 0.081, 0.581 * side), 0.194, 0x2e2c3e, F.Gilt, 9, 0.167);
        d.post(
          offset(p, 0, 0.057, 0.491 * side),
          offset(p, 0, 0.081, 0.601 * side),
          0.198,
          0x473b44,
          F.Gilt,
          9,
        );
        d.post(
          offset(p, 0, 0.081, 0.607 * side),
          offset(p, 0, 0.081, 0.615 * side),
          0.121,
          0x0c0712,
          F.Moss,
          8,
        );
      }
  }
  for (let j = 0; j < 6; j++) {
    const l = j / 6,
      r = (j + 1) / 6;
    d.sheet(sheer(0, l, -1), sheer(0, l, 1), sheer(0, r, 1), sheer(0, r, -1), wood, F.Plank, 0.67);
  }
  d.post(sheer(0, 1, -1), sheer(0, 1, 1), 0.11, gold, F.Gilt);
  // Recessed deck and thwarts.
  for (let i = 0; i < 16; i++) {
    const l = i / 16,
      r = (i + 1) / 16;
    d.sheet(
      sheer(l, 0.857, 1),
      sheer(r, 0.857, 1),
      sheer(r, 0.857, -1),
      sheer(l, 0.857, -1),
      i % 2 ? 0xb87644 : 0xa2643a,
      F.Plank,
      0.83,
    );
    if (i % 4 === 1 && i < 13) d.beam(sheer(l, 1, -1), sheer(l, 1, 1), 0.47, 0.136, 0xc98543, F.Plank);
  }
  const bow = sheer(1, 1, 1);
  d.post(offset(bow, -1.271, -0.587), offset(bow, 0.751, 0.331), 0.117, wood, F.Plank, 7, 0.078);
  d.oval(offset(bow, 0.711, 0.297), 0.137, 0.131, 0.142, gold, F.Gilt, 7, 3);
}

function mast(d: Clay, x: number, top: number, s: number) {
  const from = v(x, 0.817),
    to = v(x, top);
  d.post(from, to, 0.156 * s, cedar, F.Plank, 10, 0.088 * s);
  for (const y of [1.29, 1.837, top - 0.594]) lash(d, v(x, y), 0.144 * s, 3, 0.051 * s);
  d.oval(offset(to, 0, 0.05), 0.161, 0.163, 0.169, gold, F.Gilt, 7, 4);
  d.pipe(
    row(12, (t) => swag(offset(to, 0, -0.461), v(4.81, 2.11), 0.157, t)),
    0.038,
    hem,
    F.Cord,
    5,
  );
  d.pipe(
    row(12, (t) => swag(offset(to, 0, -0.719), v(-3.97, 1.561), 0.177, t)),
    0.038,
    hem,
    F.Cord,
    5,
  );
  for (const side of [-1, 1])
    d.post(v(x - 0.371, 1.31, 1.15 * side), offset(to, 0, -0.991), 0.029, hem, F.Cord, 5);
  return to;
}

/** Sails are two-sided curved cloth. Their shared Lambert shader adds wind. */
function panel(d: Clay, f: (u: number, t: number) => Point, colors: Tint[]) {
  const n = 11,
    m = colors.length;
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const l = i / n,
        r = (i + 1) / n,
        b = j / m,
        t = (j + 1) / m;
      d.sheet(f(l, b), f(r, b), f(r, t), f(l, t), colors[j], F.Canvas, 0.941);
    }
}

function dinghy(d: Clay, s: Clay) {
  hull(d, false);
  const top = mast(d, 0.812, 7.594, 1);
  d.post(v(-3.43, 2.14), v(0.94, 2.272), 0.066, cedar, F.Timber, 7);
  d.post(v(-1.96, 6.12), v(0.94, 7.026), 0.067, cedar, F.Timber, 7);
  const colors = [red, ivory, ivory, red, ivory, ivory, ivory];
  panel(
    s,
    (u, t) =>
      v(
        lerp(-3.241 + 1.43 * t, 0.716, u) - 0.286 * Math.sin(t * PI) * (1 - u),
        lerp(2.231 + 0.093 * u, 6.061 + 0.84 * u, t),
        0.071 + 0.514 * Math.sin(u * PI) * (0.73 + 0.27 * Math.sin(t * PI)),
      ),
    colors,
  );
  panel(
    s,
    (u, t) =>
      v(
        lerp(1.079, 4.177 - 2.881 * t, u),
        2.291 + t * 3.848 + 0.263 * u * (1 - t),
        -0.217 - 0.257 * Math.sin(u * PI),
      ),
    [ivory, ivory, red, ivory, ivory, ivory],
  );
  panel(
    s,
    (u, t) =>
      offset(
        top,
        -1.41 * u,
        -0.11 - (1 - t) * 0.595 * (1 - 0.571 * u) - u * 0.061,
        0.112 * Math.sin(u * PI * 2),
      ),
    [red, red],
  );
  for (const a of [-1, 1]) {
    d.post(v(-2.212, 1.572, 0.67 * a), v(1.73, 1.492, 1.171 * a), 0.067, 0xae662d, F.Timber, 6);
    d.oval(v(-2.237, 1.582, 0.67 * a), 0.57, 0.091, 0.186, 0xcd8042, F.Plank, 8, 4);
  }
  for (const a of [-1, 1])
    d.pipe(
      row(9, (t) => swag(v(-3.976, 1.519, a * 0.74), v(-2.353, 1.238, a * 1.586), 0.393, t)),
      0.058,
      hem,
      F.Cord,
      6,
    );
}

function raider(d: Clay, s: Clay) {
  hull(d, true);
  const top = mast(d, 0.124, 8.193, 1.074);
  for (let j = 0; j < 2; j++) {
    const a = 2.183 + j * 2.85,
      h = 2.646 - j * 0.34,
      w = 5.297 - 0.81 * j;
    d.post(v(-w * 0.56, a + h), v(w * 0.56, a + h), 0.094, cedar, F.Timber, 7);
    panel(
      s,
      (u, t) =>
        v(
          (u - 0.5) * (w - 0.528 * t + 0.161 * Math.sin(t * PI)),
          a + t * h + 0.207 * Math.sin(u * PI) * (1 - t),
          0.221 + 0.587 * Math.sin(t * PI) + 0.094 * Math.sin(PI * u * 11),
        ),
      j === 0 ? [red, tar, tar, tar, tar, tar, tar] : [tar, tar, tar, tar, red],
    );
  }
  // Bone cross and skull on the mainsail, raised off its belly.
  const emblem = v(0.047, 3.871, 0.894);
  d.oval(emblem, 0.686, 0.521, 0.174, ivory, 0, 11, 5);
  d.block(offset(emblem, 0, -0.312, 0.07), 0.811, 0.519, 0.147, ivory, F.Plain, 0.086);
  for (const a of [-1, 1]) {
    d.oval(offset(emblem, 0.277 * a, -0.039, 0.167), 0.166, 0.15, 0.061, tar, 0, 7, 3);
    const b = offset(emblem, -0.81 * a, -0.511, 0.041),
      c = offset(emblem, 0.81 * a, -0.929, 0.049);
    d.post(b, c, 0.069, ivory, 0, 6);
    for (const p of [b, c]) d.oval(p, 0.141, 0.125, 0.089, ivory, 0, 6, 3);
  }
  panel(
    s,
    (u, t) => offset(top, -1.61 * u, -0.101 - (1 - t) * 0.536 - u * 0.13, 0.114 * Math.sin(u * PI * 2)),
    [tar, tar],
  );
  for (const a of [-1, 1]) {
    const p = v(-3.286, 1.528, a * 0.85);
    d.post(p, offset(p, 0, 1.616), 0.072, cedar, F.Timber, 6);
    d.body(
      offset(p, 0, 1.096),
      [
        [0, 0.213],
        [0.326, 0.183],
        [0.488, 0.071],
      ],
      gold,
      F.Gilt,
      6,
    );
  }
  d.block(v(-3.017, 1.427), 2.118, 0.846, 1.811, cedar, F.Timber);
  d.block(v(-3.017, 1.887), 2.23, 0.235, 2.017, gold, F.Gilt);
}

export function ships(ws: Workshop) {
  for (const [x, z, yaw, size] of [
    [-50.11, 26.483, 0.746, 0.927],
    [57.66, -4.69, -0.396, 1.287],
  ]) {
    const pirate = x > 0;
    const root = ws.add(pirate ? 'Privateer' : 'Tide runner', v(x, 0, z));
    const d = new Clay(),
      s = new Clay();
    if (pirate) raider(d, s);
    else dinghy(d, s);
    d.finish(root, ws.matte, 'Cambered strakes, rigging and caprail');
    s.finish(root, ws.leaves, 'Wind-filled sailcloth');
    root.scale.setScalar(size);
    ws.cut(root, v(x, 3.6 * size, z), 4.53 * size);
    ws.terrain.reef(x, z, 0.772 * size);
    ws.ticks.push(({ time }) => {
      root.position.y = 0.074 * Math.sin(time * 1.483 + x) + 0.038 * Math.sin(time * 2.795);
      root.rotation.set(
        0.051 * Math.sin(time * 1.513 + x),
        yaw + 0.037 * Math.cos(time * 0.93),
        0.038 * Math.sin(time * 1.903),
        'YXZ',
      );
    });
  }
}
