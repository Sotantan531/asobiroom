// Custom profile meshes for the jaw, cheek, ears and swept hair. Expressions
// stay composed. The variations share the same reference for kuchiwari.
import { T, Batch, smooth } from './engine.js?v=kyudo20261227';
import { skin, knit, sweep, deform, cut } from './tailoring.js?v=kyudo20261227';

export const hairstyles = ['short', 'parted', 'crop', 'bob', 'bun', 'pony'];

function portrait(detail) {
  const face = new Batch();
  const oval = new T.SphereGeometry(1, detail ? 10 : 5, detail ? 7 : 3);
  const ball = (color, pos, size, rot) => face.add(oval, color, pos, rot, size);
  const ink = 0x33252b;
  face.add(knit([
    [-0.113, 0.006, 0.012, 0, -0.049, 0.78],
    [-0.109, 0.028, 0.042, 0, -0.049, 0.79],
    [-0.101, 0.045, 0.056, 0, -0.039, 0.89],
    [-0.091, 0.059, 0.068, 0, -0.029, 0.96],
    [-0.074, 0.074, 0.078, 0, -0.02],
    [-0.059, 0.081, 0.084, 0, -0.017],
    [-0.037, 0.086, 0.093, 0, -0.009],
    [-0.02, 0.087, 0.101, 0, -0.003],
    [-0.005, 0.085, 0.099, 0, -0.002],
    [0.012, 0.084, 0.102, 0, 0.001, 0.93],
    [0.027, 0.086, 0.103, 0, 0.001],
    [0.054, 0.087, 0.101, 0, 0.004],
    [0.082, 0.08, 0.09, 0, 0.006],
    [0.109, 0.051, 0.061, 0, 0.011],
    [0.117, 0.01, 0.018, 0, 0.013],
  ], detail ? 32 : 11, ([x,y,z,shade], a) => {
    const jaw = smooth((-y - 0.05) / 0.064);
    return [x, y + jaw * (z + 0.08) * 0.21, z + (z < 0 ? z * Math.sin(2 * a) ** 2 * 0.076 : 0), shade];
  }), skin);
  face.add(knit([
    [-0.039, 0.006, 0.007, 0, -0.1], [-0.034, 0.014, 0.011, 0, -0.105],
    [-0.028, 0.012, 0.016, 0, -0.106], [-0.023, 0.008, 0.015, 0, -0.104],
    [-0.005, 0.006, 0.009, 0, -0.101], [0.019, 0.009, 0.007, 0, -0.1],
  ], detail ? 13 : 6), 0xe5a987);
  for (const s of [-1, 1]) {
    ball(0xe0a27e, [0.085 * s, -0.024, 0.009], [0.013, 0.026, 0.019], [-0.27, 0, 0]);
    const rot = [0, -s * 0.42, 0.09 * s];
    ball(0xfaf3ed, [s * 0.039, 0.001, -0.096], [0.017, 0.0064, 0.004], rot);
    // The head stops slightly short of the target. The pupils complete
    // monomi by looking the last few degrees toward the shooting line.
    ball(0x483334, [s * 0.039 - 0.003, 0.001, -0.0996 - s * 0.0013], [0.0064, 0.0067, 0.0028], rot);
    face.add(sweep([
      [s * 0.014, 0.021, -0.104, 0.0012],
      [s * 0.022, 0.023, -0.103, 0.0039],
      [s * 0.043, 0.029, -0.094, 0.0037],
      [s * 0.055, 0.029, -0.086, 0.0025],
      [s * 0.065, 0.025, -0.074, 0.0004],
    ], detail ? 6 : 4, [0, 1, 0], detail ? 10 : 4), ink);
    face.add(sweep([
      [s * 0.021, -0.001, -0.104, 0.0006],
      [s * 0.03, 0.006, -0.102, 0.0017],
      [s * 0.041, 0.0078, -0.1, 0.002],
      [s * 0.052, 0.006, -0.094, 0.0018],
      [s * 0.059, 0.005, -0.087, 0.0004],
    ], detail ? 5 : 4, [0, 1, 0], detail ? 11 : 4), ink);
    if (detail) {
      ball(0xae6b56, [s * 0.095, -0.023, 0.007], [0.0036, 0.015, 0.011]);
      face.tube(0xe7ae8c, [[s * 0.097, -0.03, 0.006], [s * 0.099, -0.017, 0.012], [s * 0.096, -0.013, 0]], 0.0029, 5, 8);
      ball(0x221c20, [s * 0.039 - 0.003, 0.001, -0.101 - s * 0.0013], [0.004, 0.0054, 0.0022], rot);
      ball(0xfffbf0, [s * 0.039 - 0.005, 0.0034, -0.1036 - s * 0.002], [0.0014, 0.0014, 0.0014]);
      face.tube(0xbc8067, [[s * 0.027, -0.004, -0.102], [s * 0.041, -0.005, -0.097], [s * 0.055, 0, -0.09]], 0.0008, 4, 7);
      ball(0xa96355, [s * 0.009, -0.035, -0.113], [0.004, 0.0016, 0.0016], rot);
    }
  }
  face.add(sweep([
    [-0.022, -0.06, -0.101, 0.0004], [-0.009, -0.061, -0.103, 0.003],
    [0, -0.061, -0.104, 0.002], [0.009, -0.061, -0.103, 0.003], [0.022, -0.06, -0.101, 0.0004],
  ], 6, [0, 1, 0], detail ? 11 : 4), 0x9a5850);
  if (detail) ball(0xd58a78, [0, -0.065, -0.101], [0.016, 0.0038, 0.003]);
  // Face shape, bridge, brow and eye set vary together without moving the
  // arrow contact or the right eye away from the optical reference.
  return deform(face.geometry(), (x, y, z) => {
    const jaw = smooth((-y - 0.061) / 0.055);
    const front = smooth((-z - 0.067) / 0.028);
    const eyes = smooth((0.031 - Math.abs(y)) / 0.019) * front;
    return [x * (1 + 0.24 * jaw - 0.057 * eyes),
      y - y * 0.22 * eyes - 0.005 * jaw, z - smooth((-z - 0.105) / 0.017) * 0.005];
  });
}

function haircut(style, detail) {
  const hair = new Batch(), bob = style === 'bob', short = style === 'short', crop = style === 'crop';
  const split = style === 'parted' || bob;
  const radius = crop ? 0.091 : bob ? 0.105 : 0.099;
  const n = detail ? 32 : 11;
  // Wrap the hairline around the ears and taper it towards the nape.
  hair.add(knit([
    [-0.07, 0.073, 0.091, 0, 0.029, 0.63],
    [-0.042, radius * 0.95, 0.109, 0, 0.019, 0.83],
    [0.01, radius, 0.117, 0, 0.015],
    [0.067, radius, 0.119, 0, 0.01],
    [0.096, radius * 0.92, 0.1, 0, 0.013],
    [0.119, radius * 0.65, 0.074, 0, 0.014],
    [0.132, 0.033, 0.038, 0, 0.014],
    [0.136, 0.0005, 0.001, 0, 0.014],
  ], n, ([x,y,z,shade], a, i) => {
    const f = Math.sin(a);
    const hairline = 0.137 * smooth((0.48 - f) / 1.31);
    const edge = Math.max(0, 1 - i / 3.3);
    const streak = Math.cos(12 * a + 0.72 * i);
    // Tuck the shooting-side hair behind the ear above the shaft.
    const tuck = smooth((x - 0.024) / 0.041) * edge;
    return [x * (1 + 0.015 * streak - 0.16 * tuck), y + edge * (hairline + (bob ? -0.057 * smooth((f + 0.88) / 0.72) : 0))
      - (crop && i > 3 ? 0.013 : 0), z + 0.001 * streak, shade * (1.11 + 0.18 * streak)];
  }));
  const counts = crop ? 3 : split ? 6 : 5;
  for (const s of [-1, 1]) {
    const l = bob && s === -1 ? -0.089 : crop ? 0.006 : -0.02;
    hair.add(knit([
      [l, 0.002, bob ? 0.014 : 0.003, s * 0.085, -0.04],
      [l + 0.023, 0.008, bob ? 0.033 : 0.015, s * 0.084, -0.038],
      [0.037, 0.017, 0.034, s * 0.082, -0.035],
      [0.086, 0.021, 0.039, s * 0.068, -0.026],
    ], detail ? 13 : 5));
    if (!detail && s === -1) continue;
    for (let i = 0; i < (detail ? counts : 3); i++) {
      const t = i / counts, k = 1 - t, part = split ? -0.034 : 0;
      const x = s * (split ? 0.06 : 0.016) * k + s * 0.074 * t;
      const y = crop ? 0.069 - 0.021 * t : short ? 0.04 + 0.018 * Math.sin(i * 2.3 + s) : 0.061 - 0.032 * t;
      const start = split ? -0.11 + 0.03 * t : -0.111 + 0.038 * t;
      hair.add(sweep([
        [x, y, start + (split ? 0.014 : 0), 0.0007, 0.0004],
        [x - 0.011 * s, y + 0.02, start - 0.001, 0.016, 0.007],
        [part + s * 0.066 * t, 0.094 - t * 0.016, -0.085 + 0.024 * t, 0.021, 0.012],
        [s * 0.064 * t, 0.132 - 0.027 * t, -0.026, 0.024, 0.009],
        [s * 0.058 * t, 0.124 - 0.032 * t, 0.051, 0.017, 0.005],
      ], detail ? 6 : 4, [1, 0, 0], detail ? 10 : 4), i % 2 ? 0xf4f2ef : 0xffffff);
    }
  }
  if (style === 'bun') hair.add(knit([
    [0.002, 0.016, 0.014, 0, 0.138], [0.014, 0.043, 0.046, 0, 0.145],
    [0.043, 0.058, 0.052, 0, 0.149], [0.072, 0.056, 0.048, 0, 0.144],
    [0.093, 0.034, 0.038, 0, 0.141], [0.105, 0.004, 0.005, 0, 0.136],
  ], n, ([x,y,z],a,i) => [x, y, z, 1 + 0.25 * Math.cos(6 * a + i)]));
  return hair.geometry();
}

export function portraits(detail) {
  const band = new Batch(), embroidery = new Batch(), tie = new Batch();
  band.add(knit([[0.038, 0.103, 0.126, 0, 0.01], [0.041, 0.109, 0.131, 0, 0.01],
    [0.068, 0.109, 0.134, 0, 0.01], [0.071, 0.1, 0.126, 0, 0.01]], detail ? 32 : 12), 0xfffde9);
  embroidery.box(0xffffff, [0, 0.056, -0.123], [0.039, 0.015, 0.005]);
  tie.add(sweep([
    [0, 0, 0, 0.029], [0, 0.007, 0.029, 0.042, 0.034],
    [-0.003, -0.039, 0.067, 0.044, 0.041], [0, -0.136, 0.089, 0.038, 0.034],
    [0.01, -0.205, 0.115, 0.03, 0.021], [0.019, -0.244, 0.143, 0.008, 0.007],
  ], detail ? 16 : 6, [1, 0, 0], detail ? 20 : 6));
  const out = { face: portrait(detail), ...cut({ band, embroidery, tie }) };
  for (const style of hairstyles) out['hair-' + style] = haircut(style, detail);
  return out;
}
