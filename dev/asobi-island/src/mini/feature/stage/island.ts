import { Batch, Skin, v, tau, axisY, axisZ, type V } from './mesh';
export const woods = [0x9b5125, 0xb9632b, 0xc97936, 0xd28645, 0xa9562a];
export const stone = [0x837575, 0x7b7078, 0x695a64, 0x917d70, 0x998786];
const leaf = [0xbded17, 0x6eba0f, 0x369015, 0x006c34, 0x099239, 0xc4e830];
export const pick = (b: Batch, colors: number[]) => colors[Math.floor(b.random() * colors.length)];
export const at = (p: V, x: number, y: number, z: number) => v(p.x + x, p.y + y, p.z + z);

export function palm(b: Batch, origin: V, h: number, lean = 0, wide = 1, detail = 1) {
  const rand = b.random;
  const trunk = (u: number) => at(origin, h * lean * u * u, h * u, h * 0.07 * Math.sin(Math.PI * u));
  const radius = (u: number) => h * (0.047 - 0.024 * u + 0.006 * Math.sin(Math.PI * u));
  const count = detail ? 14 : 7;
  for (let i = 0; i < count; i++) {
    const u = i / count,
      w = (i + 1) / count;
    b.rod(trunk(u), trunk(w), radius(u) * 0.94, pick(b, woods), Skin.Bark, 7, radius(w) * 1.06, false);
    if (detail)
      b.rod(
        trunk((i + 0.86) / count),
        trunk(w),
        radius(w) * 1.084,
        0xffb861,
        Skin.Bark,
        7,
        radius(w) * 1.07,
        false,
      );
  }
  const top = trunk(1);
  const leaves = detail ? 17 : 11;
  for (let j = 0; j < leaves; j++) {
    const phase = j * 2.39996 + rand() * 0.19;
    const velocity = 1 - j / leaves;
    const f = v(Math.sin(phase), 0, Math.cos(phase));
    const s = v(f.z, 0, -f.x);
    const curve = 0.44 + rand() * 0.19;
    const l = h * (0.32 + velocity * 0.19) * wide;
    const spread = l * (0.12 + rand() * 0.055);
    const bend = rand() * 0.17 - 0.085;
    const c = j < 6 ? leaf[1 + (j % 4)] : leaf[j % 3];
    const frond = (u: number, x: number, k: number) => {
      const w =
        spread * Math.sin(Math.max(0.07, Math.min(3.1, u * Math.PI))) ** 0.72 * x * (k % 3 === 0 ? 0.75 : 1);
      return top
        .clone()
        .addScaledVector(f, l * u)
        .addScaledVector(s, bend * u * l + w)
        .addScaledVector(
          axisY,
          h * ((0.56 + 0.2 * (1 - velocity)) * u - curve * u * u - 0.38 * velocity * u) - Math.abs(w) * 0.45,
        );
    };
    b.grid(
      2,
      detail ? 12 : 6,
      c,
      Skin.Leaf,
      (x, u, _i, k) => frond(u, x * 2 - 1, k),
      (x, u) => 0.48 + u * 0.98 + Math.sin(x * Math.PI) * 0.32,
    );
    if (detail && j < 12) {
      // Split blades in different planes on each side of the central rachis.
      for (const side of [-1, 1])
        for (let k = 2; k < 13; k++) {
          const u = k / 14;
          const a = frond(u - 0.05, side * 0.53, 1),
            d = frond(u + 0.028, side * 0.57, 1);
          const tip = frond(u + 0.078, side * (1.03 + rand() * 0.34), 1);
          tip.y -= h * rand() * 0.022;
          b.tri(a, tip, d, c, Skin.Leaf, 0.92, 1.24);
        }
    }
    if (detail && j % 2 === 0)
      b.sweep(
        [0, 0.25, 0.5, 0.75, 0.93].map((u) => frond(u, 0, 1)),
        [0.012 * h, 0.007 * h, 0.005 * h, 0.004 * h, 0.001 * h],
        0xd9ea45,
        Skin.Leaf,
        4,
        false,
      );
  }
  for (let j = 0; j < 4; j++)
    b.ball(
      at(top, h * 0.055 * Math.cos(j * 1.6), -h * 0.045, h * 0.049 * Math.sin(j * 1.6)),
      0.037 * h,
      0.049 * h,
      0.037 * h,
      j % 2 ? 0xe8901d : 0x957224,
      Skin.Grit,
      6,
      4,
    );
}

export function bush(b: Batch, base: V, r: number, n = 9) {
  for (let j = 0; j < n; j++) {
    const a = j * 2.39 + b.random() * 0.26;
    const f = v(Math.sin(a), 0, Math.cos(a)),
      s = v(f.z, 0, -f.x);
    const length = r * (0.39 + 0.61 * b.random()),
      peak = r * (0.42 + 0.44 * b.random());
    const lean = b.random() - 0.5;
    b.grid(
      2,
      4,
      pick(b, leaf),
      Skin.Leaf,
      (x, u) => {
        const w = (0.012 + Math.sin(Math.PI * u)) * (x - 0.5) * length * 0.52;
        return base
          .clone()
          .addScaledVector(f, u * length * 0.87)
          .addScaledVector(s, w + lean * u * length * 0.4)
          .addScaledVector(axisY, peak * (2 * u - 1.34 * u * u) - 0.48 * Math.abs(w));
      },
      (x, u) => 0.35 + 1.02 * u + Math.sin(x * Math.PI) * 0.3,
    );
  }
}
export function hibiscus(b: Batch, p: V, r: number, color = 0xff2218) {
  const origin = at(p, 0, 0, r * 0.33);
  for (let j = 0; j < 5; j++) {
    const angle = (j * tau) / 5;
    const f = v(Math.cos(angle), Math.sin(angle), 0),
      s = v(-f.y, f.x, 0);
    b.grid(
      3,
      4,
      color,
      Skin.Cloth,
      (x, u) => {
        const w = Math.sin(u * Math.PI * 0.892) * (0.5 - x) * r * 0.93;
        return origin
          .clone()
          .addScaledVector(f, r * u)
          .addScaledVector(s, w)
          .addScaledVector(axisZ, r * (0.1 * u + 0.21 * Math.sin(Math.PI * u)) + 0.37 * Math.abs(w));
      },
      (_x, u) => 0.27 + 1.32 * u,
    );
  }
  b.ball(at(origin, 0, 0, 0.18 * r), 0.2 * r, 0.2 * r, 0.24 * r, 0xffc31c, Skin.Steel, 8, 4);
}
export function post(b: Batch, o: V, h: number, r: number, loops = 2) {
  const end = at(o, 0, h, 0);
  b.rod(o, end, r, 0x9d5325, Skin.Bark, 9, r * 0.94);
  b.rod(end, at(end, 0, r * 0.09, 0), r * 0.93, 0xfaca88, Skin.Wood, 9, r * 0.87);
  for (let j = 0; j < loops; j++)
    b.ring(at(end, 0, -r * (0.52 + j * 0.39), 0), r, r * 0.207, 0xffcd7c, Skin.Rope, 10, axisY, 5);
}
export function sag(b: Batch, a: V, c: V, drop: number, r: number, color = 0xffc369) {
  const path = Array.from({ length: 11 }, (_, i) => {
    const u = i / 10,
      p = a.clone().lerp(c, u);
    p.y -= drop * 4 * u * (1 - u);
    return p;
  });
  b.sweep(path, r, color, Skin.Rope, 6, false);
}

export function hut(b: Batch, base: V, size: number) {
  const p = (x: number, y: number, z: number) => at(base, x * size, y * size, z * size);
  const radius = size * 1.62;
  const postR = 0.088 * size;
  b.box(p(0, 0.29, 0), 3.06 * size, 0.35 * size, 2.14 * size, 0x9d5222, Skin.Deck, 0.05);
  b.box(p(0, 0.2, 1.18), 3.48 * size, 0.2 * size, 1.18 * size, 0xd89a52, Skin.Deck, 0.045);
  for (const x of [-1.41, 1.41])
    for (const z of [-0.85, 1.48]) {
      post(b, p(x, 0, z), 2.1 * size, postR);
      b.beam(p(x, 1.39, z), p(x * 0.66, 1.95, z), 0.11 * size, 0.11 * size, 0xc57830, Skin.Wood);
    }
  b.box(p(0, 1.02, -0.24), 2.75 * size, 1.64 * size, 0.81 * size, 0xb55e23, Skin.Deck);
  b.box(p(0, 1.18, 0.2), 1.95 * size, 1.16 * size, 0.12 * size, 0x321c17, Skin.Bark);
  b.box(p(0, 0.83, 0.51), 2.57 * size, 0.17 * size, 0.9 * size, 0xe08c36, Skin.Wood, 0.04);
  b.beam(p(-1.5, 1.95, 1.39), p(1.5, 1.95, 1.39), 0.2 * size, 0.22 * size, 0x7c3f21, Skin.Wood);
  for (let i = 0; i < 3; i++)
    b.box(p(0, 0.08 + i * 0.1, 2.24 - i * 0.25), 1.2 * size, 0.1 * size, 0.3 * size, 0xd68e41, Skin.Wood);
  for (let j = 0; j < 3; j++) {
    const r0 = radius * (1.28 - 0.34 * j),
      h = 1.82 + j * 0.46;
    const c = [0xb75d1f, 0xe58632, 0xffc568][j];
    b.grid(
      40,
      3,
      c,
      Skin.Thatch,
      (u, w) => {
        const t = u * tau,
          rad = r0 * (1 - w * (j === 2 ? 0.92 : 0.46));
        return v(
          base.x + Math.cos(t) * rad,
          base.y + size * (h + w * 0.83 + Math.sin(t * 14) * 0.039 * (1 - w)),
          base.z + Math.sin(t) * rad + 0.15 * size,
        );
      },
      (u, w) => 0.71 + 0.32 * w + 0.18 * Math.sin(tau * u * 15),
    );
    for (let i = 0; i < 28; i++) {
      const t = (i * tau) / 28;
      b.rod(
        v(base.x + Math.cos(t) * r0, base.y + size * (h - 0.07), base.z + 0.15 * size + Math.sin(t) * r0),
        v(
          base.x + Math.cos(t) * r0 * 0.6,
          base.y + size * (h + 0.46),
          base.z + 0.15 * size + Math.sin(t) * r0 * 0.6,
        ),
        size * 0.056,
        i % 2 ? 0xffc072 : 0xe8953e,
        Skin.Thatch,
        4,
        size * 0.028,
        false,
      );
    }
  }
  b.rod(p(0, 3.44, 0.15), p(0, 3.94, 0.15), size * 0.18, 0x8c481d, Skin.Bark, 8, size * 0.078);
  b.seal(p(0, 1.96, 1.56), 0.29 * size, 8);
  for (let j = 0; j < 11; j++) {
    const x = (j - 5) * 0.19;
    const y = 0.91;
    const tint = [0xed3725, 0x45bfff, 0xffc32d, 0x53cd23][j % 4];
    b.ball(p(x, y, 0.46), 0.075 * size, 0.081 * size, 0.079 * size, tint, Skin.Grit, 5, 3);
  }
  for (let j = 0; j < 9; j++) {
    const x = (j - 4) * 0.32,
      y = 1.9 - 0.25 * (1 - (x / 1.44) ** 2);
    b.tri(
      p(x - 0.14, y, 1.48),
      p(x + 0.14, y, 1.48),
      p(x, y - 0.38, 1.49),
      [0xfecc0a, 0xee230d, 0xfff7e6][j % 3],
      Skin.Cloth,
      1.4,
    );
  }
  for (let j = 0; j < 9; j++) {
    const x = -1.36 + j * 0.34;
    b.beam(
      p(x, 0.47, 0.39),
      p(x, 0.75, 0.39),
      0.29 * size,
      0.13 * size,
      pick(b, woods),
      Skin.Wood,
      0.016 * size,
    );
  }
}

export function parasol(b: Batch, base: V, r: number) {
  b.rod(base, at(base, 0, r * 1.9, 0), r * 0.039, 0xe09343, Skin.Wood);
  for (let i = 0; i < 10; i++) {
    const tint = i % 2 ? 0xf32424 : 0xfffaf2;
    b.grid(
      4,
      3,
      tint,
      Skin.Cloth,
      (u, w) => {
        const angle = (tau * (i + u)) / 10;
        return at(
          base,
          Math.sin(angle) * r * (0.01 + w),
          r * (1.89 - 0.43 * w * w - 0.15 * Math.sin(u * Math.PI) * w * w),
          Math.cos(angle) * r * (0.01 + w),
        );
      },
      (u, w) => 0.71 + 0.29 * Math.sin(Math.PI * u) + w * 0.22,
    );
  }
  b.ball(at(base, 0, r * 1.94, 0), r * 0.077, r * 0.11, r * 0.08, 0xffb80e, Skin.Steel, 8, 5);
}
export function crab(b: Batch, center: V, size: number) {
  const p = (x: number, y: number, z: number) => at(center, x * size, y * size, z * size);
  b.ball(p(0, 0.45, 0), 0.65 * size, 0.4 * size, 0.45 * size, 0xe7300d, Skin.Grit, 16);
  b.ball(p(0, 0.3, 0.2), 0.46 * size, 0.24 * size, 0.31 * size, 0xffd492, Skin.Grit);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      b.sweep(
        [
          p(0.48 * s, 0.38, 0.36 - j * 0.25),
          p((0.72 + 0.09 * j) * s, 0.46, 0.46 - j * 0.28),
          p((1 + j * 0.08) * s, 0.02, 0.57 - j * 0.37),
        ],
        [0.085 * size, 0.12 * size, 0.044 * size],
        0xf22b08,
        Skin.Grit,
        6,
      );
    }
    b.sweep(
      [p(0.4 * s, 0.36, 0.24), p(0.86 * s, 0.54, 0.23), p(0.96 * s, 0.87, 0.32)],
      [0.13 * size, 0.14 * size, 0.13 * size],
      0xf6430d,
      Skin.Grit,
      8,
    );
    b.ball(p(0.88 * s, 0.87, 0.32), 0.25 * size, 0.21 * size, 0.21 * size, 0xf93e14, Skin.Grit, 10);
    for (const a of [-1, 1]) {
      b.sweep(
        [
          p((0.88 + 0.12 * a) * s, 0.86, 0.33),
          p((0.88 + 0.2 * a) * s, 1.09, 0.36),
          p((0.77 + 0.07 * a) * s, 1.29, 0.34),
        ],
        [0.125 * size, 0.13 * size, 0.012 * size],
        0xff4615,
        Skin.Grit,
        7,
      );
    }
    b.rod(p(0.19 * s, 0.65, 0.02), p(0.23 * s, 1.02, 0.08), 0.05 * size, 0xc71804, Skin.Grit);
    b.ball(p(0.23 * s, 0.98, 0.083), 0.154 * size, 0.154 * size, 0.154 * size, 0xfffbec);
    b.ball(p(0.23 * s, 1, 0.205), 0.085 * size, 0.085 * size, 0.081 * size, 0x111c40);
    b.ball(p(0.212 * s, 1.04, 0.28), 0.027 * size, 0.027 * size, 0.025 * size, 0xffffff, Skin.Plain, 6, 4);
  }
  b.sweep(
    [p(-0.15, 0.5, 0.438), p(0, 0.447, 0.469), p(0.15, 0.5, 0.438)],
    size * 0.018,
    0x671412,
    Skin.Plain,
    5,
  );
}

// Break the broad crown into smaller clusters, then add blade-shaped leaves
// around the light-facing silhouette. Every layer has its own depth.
export function crown(b: Batch, base: V, r: number, n = 16, bright = false) {
  const rand = b.random;
  const c = bright ? [0xb6df16, 0x7cc414, 0x47950c] : [0x318015, 0x15631f, 0x56a30d];
  b.rock(at(base, 0, -r * 0.51, 0), r * 0.82, r * 1.1, r * 0.76, c[1], Skin.Crown, 8);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const sy = (i + 0.3) / n;
    const h = Math.sqrt(1 - sy * sy);
    const x = Math.sin(a) * h,
      z = Math.cos(a) * h;
    const o = at(base, x * r * 0.71, (sy - 0.27) * r * 0.74, z * r * 0.68);
    const radius = r * (0.18 + rand() * 0.24);
    const green = c[rand() < sy ? 0 : rand() < 0.66 ? 1 : 2];
    b.rock(at(o, 0, -radius * 0.55, 0), radius * 1.21, radius * 1.31, radius, green, Skin.Crown, 6);
    if (i % 3 === 1 || z < -0.44) continue;
    const tip = at(o, 0, radius * 0.68, 0);
    for (let j = 0; j < 12; j++) {
      const q = j * 2.39996;
      const reach = radius * (0.62 + rand() * 0.64);
      const leaf = at(tip, Math.sin(q) * reach, (rand() - 0.77) * radius * 0.86, Math.cos(q) * reach);
      const mid = leaf.clone().lerp(tip, 0.46);
      mid.y += reach * 0.17;
      const dx = Math.cos(q) * reach * 0.31,
        dz = -Math.sin(q) * reach * 0.31;
      b.quad(tip, at(mid, dx, 0, dz), leaf, at(mid, -dx, 0, -dz), pick(b, c), Skin.Leaf, 0.52, 1.55);
    }
  }
}

export function pennants(
  b: Batch,
  a: V,
  end: V,
  drop: number,
  count: number,
  tint = [0xfa281e, 0xfffbee],
  h = 0.4,
) {
  sag(b, a, end, drop, h * 0.071, 0xffe7b6);
  for (let i = 0; i < count; i++) {
    const p = (u: number) =>
      a
        .clone()
        .lerp(end, u)
        .addScaledVector(axisY, -drop * 4 * u * (1 - u));
    const u = (i + 0.5) / count;
    const one = p((i + 0.098) / count),
      two = p((i + 0.88) / count);
    const tip = p(u).add(v((b.random() - 0.5) * h * 0.42, -h, h * 0.24));
    const fold = one
      .clone()
      .lerp(two, 0.5)
      .add(v(0.024, 0, h * 0.24));
    b.tri(one, tip, fold, tint[i % tint.length], Skin.Cloth, 0.85, 1.04);
    b.tri(fold, tip, two, tint[i % tint.length], Skin.Cloth, 1.23, 0.86);
  }
}

export function barrel(b: Batch, o: V, h = 1.13) {
  const r = h * 0.379;
  const point = (j: number, u: number, extra = 0) => {
    const a = (j * tau) / 14,
      l = r * (0.79 + 0.23 * Math.sin(u * Math.PI) + extra);
    return at(o, Math.sin(a) * l, h * u, Math.cos(a) * l);
  };
  for (let j = 0; j < 14; j++) {
    const tint = pick(b, woods);
    for (let k = 0; k < 4; k++) {
      const u = k / 4,
        w = (k + 1) / 4;
      b.quad(
        point(j, u),
        point(j + 0.99, u),
        point(j + 0.99, w),
        point(j, w),
        tint,
        Skin.Bark,
        0.62 + u * 0.31,
        0.85 + w * 0.3,
      );
    }
    for (const u of [0.1, 0.83])
      b.quad(
        point(j, u, 0.022),
        point(j + 1, u, 0.022),
        point(j + 1, u + 0.062, 0.022),
        point(j, u + 0.062, 0.022),
        0x524240,
        Skin.Steel,
      );
  }
  b.rod(at(o, 0, h * 0.92, 0), at(o, 0, h * 0.99, 0), r * 0.81, 0xf3a155, Skin.Deck, 14);
}
