import { BufferAttribute } from 'three';
import { J, Kai, Luna, Marine, Roy, designs } from './design';
import { SKIN, SIDES, Surface, TAU, blend, clamp, mix, signed, smooth, sq, stain } from './geometry';
import type { Paint, V } from './geometry';

// Cross sections of the skull from chin to crown. The jaw is flattened and the
// cheek and eye regions are subtly shaped independently of the cranial volume.
const sections: [number, number, number, number][] = [
  [0.954, 0.025, 0.041, 0.079],
  [0.96, 0.087, 0.114, 0.072],
  [0.98, 0.153, 0.186, 0.064],
  [1.018, 0.225, 0.245, 0.042],
  [1.074, 0.283, 0.273, 0.029],
  [1.145, 0.318, 0.285, 0.02],
  [1.22, 0.327, 0.293, 0.012],
  [1.282, 0.322, 0.294, 0.009],
  [1.35, 0.325, 0.303, 0.005],
  [1.421, 0.33, 0.306, 0],
  [1.493, 0.311, 0.291, -0.002],
  [1.565, 0.26, 0.245, -0.008],
  [1.617, 0.16, 0.181, -0.011],
  [1.651, 0.068, 0.083, -0.012],
  [1.661, 0.008, 0.009, -0.012],
];
function spline(y: number, col: 1 | 2 | 3) {
  const last = sections.length - 1;
  let k = 0;
  while (k < last - 1 && sections[k + 1][0] < y) k++;
  const a = sections[Math.max(0, k - 1)],
    b = sections[k],
    c = sections[k + 1],
    d = sections[Math.min(k + 2, last)];
  const span = c[0] - b[0],
    f = clamp((y - b[0]) / span);
  const m0 = ((c[col] - a[col]) / (c[0] - a[0])) * span,
    m1 = ((d[col] - b[col]) / (d[0] - b[0])) * span;
  return mix(b[col], c[col], smooth(f)) + f * (1 - f) * ((1 - f) * m0 - f * m1);
}
// Store the smooth head profile at sub-millimetre intervals. All expression loops share it.
const curves = new Float32Array(1026 * 3);
for (let i = 0; i <= 1025; i++) {
  const y = 0.954 + (i * 0.707) / 1024;
  curves[i * 3] = spline(y, 1);
  curves[i * 3 + 1] = spline(y, 2);
  curves[i * 3 + 2] = spline(y, 3);
}
function cheek(x: number, y: number) {
  return 0.014 * Math.exp(-sq((Math.abs(x) - 0.186) / 0.1) - sq((y - 1.153) / 0.077));
}
export function muzzle(x: number, y: number, breadth = 1) {
  const v = clamp((y - 0.954) * (1024 / 0.707), 0, 1024),
    k = Math.floor(v) * 3,
    f = v - Math.floor(v);
  const r = mix(curves[k], curves[k + 3], f) * breadth;
  const curve = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / r), 2.31)), 1 / 2.31);
  return mix(curves[k + 2], curves[k + 5], f) + mix(curves[k + 1], curves[k + 4], f) * curve + cheek(x, y);
}
const width = (id: number) => (id === Roy ? 1.056 : id === Luna ? 0.997 : 1.014);

export function sculptHead(s: Surface, id: number) {
  const c = designs[id];
  s.bone = J.Head;
  s.finish = SKIN;
  const scale = width(id);
  const rows = s.detail ? 54 : 29;
  const count = s.detail ? 62 : 36;
  const start = s.patch(
    count,
    rows,
    (u, v) => {
      const t = u * TAU,
        y = 0.954 + 0.707 * (0.5 - 0.5 * Math.cos(Math.PI * v));
      const a = Math.sin(t),
        b = Math.cos(t);
      const x = spline(y, 1) * scale * signed(a, 0.866);
      const z = spline(y, 3) + spline(y, 2) * signed(b, 0.866) + smooth(b * 1.7) * cheek(x, y);
      return [x, y, z];
    },
    (_, __, [x, y, z]) => {
      const warmth = clamp((z - 0.065) * 8);
      const blush = Math.exp(-sq((Math.abs(x) - 0.197) / 0.104) - sq((y - 1.165) / 0.067)) * warmth;
      const occluded =
        0.41 * Math.exp(-sq((y - 1.428) / 0.103)) + 0.31 * smooth((1.064 - y) / 0.106) + 0.145 * (1 - warmth);
      return blend(blend(c.tone, c.shade, occluded), c.blush, 0.88 * blush);
    },
  );
  s.cap(start, count, rows);
  // Short button nose and warm shadow under its tip.
  const nr = id === Roy ? 1.22 : 0.95;
  s.orb(
    [0, 1.194, 0.304],
    [0.034 * nr, 0.022 * nr, 0.03 * nr],
    (_, v) => blend(c.shade, blend(c.tone, c.blush, 0.13), smooth(v * 1.69)),
    18,
    10,
  );
  for (const sign of SIDES) {
    s.at([sign * 0.318 * scale, 1.165, 0.003], [0.03, sign * 0.72, 0.1 * sign], () => {
      s.orb([0, 0, 0], [0.077, 0.09, 0.043], c.tone, 16, 10);
      const ear = s.patch(
        22,
        6,
        (u, v) => {
          const a = u * TAU,
            r = 0.1 + 0.9 * v;
          return [
            0.076 * Math.sin(a) * r,
            0.088 * Math.cos(a) * r,
            0.044 + 0.019 * Math.sin(v * Math.PI) - 0.026 * smooth((v - 0.75) / 0.25),
          ];
        },
        (_, v) => blend(c.shade, c.tone, smooth((v - 0.12) * 1.8)),
      );
      s.cap(ear, 22, 6);
      s.sweep(
        [
          [-sign * 0.022, 0.013, 0.058],
          [sign * 0.007, 0.029, 0.052],
          [sign * 0.018, 0.007, 0.05],
          [sign * 0.01, -0.011, 0.047, 0.003],
        ],
        0.009,
        blend(c.shade, c.tone, 0.63),
        6,
      );
    });
  }
}

export const expressions = [
  'smile',
  'laugh',
  'surprise',
  'furious',
  'worried',
  'hurt',
  'blinkR',
  'blinkL',
  'lookLeft',
  'lookRight',
  'lookUp',
] as const;
export type Expression = (typeof expressions)[number];
type Mouth = [halfWidth: number, y: number, upturn: number, open: number, teeth: number, tongue: number];
function smile(id: number): Mouth {
  if (id === Roy) return [0.076, 1.12, 0.027, 0.009, 0.04, 0.02];
  if (id === Luna) return [0.081, 1.132, 0.021, 0.053, 0.922, 0.012];
  if (id === Marine) return [0.065, 1.131, 0.017, 0.066, 0.157, 0.504];
  return [0.083, 1.134, 0.017, 0.084, 0.208, 0.503];
}
function emotion(id: number, ex: Expression): Mouth {
  switch (ex) {
    case 'laugh':
      return [id === Marine ? 0.081 : 0.095, 1.139, 0.022, 0.1, 0.193, 0.47];
    case 'surprise':
      return [0.041, 1.137, -0.028, 0.08, 0.031, 0.33];
    case 'worried':
      return [0.069, 1.136, -0.029, 0.061, 0.27, 0.33];
    case 'furious':
      return [0.08, 1.12, -0.018, 0.047, 0.881, 0.032];
    case 'hurt':
      return [0.049, 1.112, -0.022, 0.012, 0.04, 0.04];
    default:
      return smile(id);
  }
}
/**
 * Author each expression from identical edge loops. The shader interpolates
 * actual eyelids, lashes, irises, lips, teeth and tongue without switching a sprite.
 */
function features(id: number, ex: Expression, detail: boolean, base?: Float32Array, eyes?: [number, number][]) {
  const s = new Surface(detail, 4200, base);
  const gazeOnly = ex.startsWith('look'),
    blinkOnly = ex.startsWith('blink');
  const c = designs[id],
    tone = width(id),
    female = id === Marine || id === Luna;
  s.finish = SKIN;
  s.bone = J.Head;
  function skin(x: number, y: number, bias: number): V {
    return [x, y, muzzle(x, y, tone) + bias];
  }
  const amused = ex === 'laugh',
    angry = ex === 'furious',
    sad = ex === 'worried' || ex === 'hurt',
    surprise = ex === 'surprise';
  for (const sign of SIDES) {
    const open = ex === (sign < 0 ? 'blinkR' : 'blinkL') ? 0.007 : 1;
    const wink = 1 - open;
    const skip = blinkOnly && !wink;
    s.muted = skip || gazeOnly;
    const cx = sign * (id === Roy ? 0.128 : 0.124) * tone,
      cy = 1.252 + (female ? 0.005 : 0);
    const ax = (female ? 0.085 : 0.084) * tone,
      ay = id === Roy ? 0.089 : female ? 0.087 : 0.084;
    const gaze = ex === 'lookLeft' ? -0.015 : ex === 'lookRight' ? 0.015 : 0;
    const ink = id === Luna ? 0x331205 : 0x201014;
    function arc(x: number) {
      return Math.sqrt(clamp(1 - sq(x)));
    }
    function cap(x: number) {
      const outward = x * sign;
      return smooth((outward + 1) * 0.5);
    }
    function lid(x: number) {
      return (
        cy +
        (angry ? 0.029 * sign * x : sad ? -0.023 * sign * x : 0.007 * sign * x) +
        ay *
          ((angry ? 0.61 : amused ? 0.964 : surprise ? 1.12 : 1) * arc(x) * open +
            wink * (0.57 * arc(x) - 0.265))
      );
    }
    function bottom(x: number) {
      return (
        cy +
        (angry ? 0.029 * sign * x : sad ? -0.023 * sign * x : 0.007 * sign * x) +
        ay * ((amused ? -0.653 : surprise ? -0.99 : -0.812) * arc(x) * open + wink * (0.57 * arc(x) - 0.265))
      );
    }
    const lidRatio = (angry ? 1.422 : amused ? 1.617 : surprise ? 2.11 : 1.812) / 1.812;
    function eye(x: number, v: number, z: number) {
      const y = mix(bottom(x), lid(x), v);
      return skin(cx + ax * x, y, 0.006 + z + 0.016 * open * lidRatio * arc(x) * Math.sin(v * 3.14159));
    }
    // Concentrate contour samples at the two rounded corners of the aperture.
    const edgeX = (u: number) => -Math.cos(Math.PI * u) * 0.99995;
    const eyeStart = s.vertices;
    const contour = detail ? 28 : 16;
    // Sclera, dark top rim and a thin translucent warm line along the lower lid.
    s.patch(
      contour,
      10,
      (u, v) => eye(edgeX(u), v, 0),
      (u, v) => blend(0xfffcf5, 0x8d6873, 0.06 + 0.53 * smooth((v - 0.53) / 0.47) + 0.172 * (u * 2 - 1) ** 2),
      false,
    );
    s.patch(
      contour,
      2,
      (u, v) => {
        const x = edgeX(u);
        return skin(cx + x * ax, bottom(x) - (0.004 + 0.003 * cap(x)) * (1 - v) * arc(x), 0.0065);
      },
      blend(c.shade, c.tone, 0.47),
      false,
    );
    // Limbi, radial iris gradients, pupils and two catchlights per eye.
    s.muted = skip;
    const eyeCenter = (gaze - sign * 0.004) / ax;
    const hx = id === Roy ? 0.692 : female ? 0.723 : 0.714;
    function lens(a: number, b: number, lift: number) {
      const x = eyeCenter + a * hx;
      const center = ex === 'lookUp' ? 0.567 : 0.462;
      // Compress the hemispheres into the aperture when the lids close.
      const k = clamp(0.5 + (center - 0.5 + b * 0.473) / Math.max(0.075, arc(x)), 0.014, 0.986);
      return eye(x, k, lift);
    }
    function disk(
      x: number,
      y: number,
      rx: number,
      ry: number,
      bias: number,
      paint: Paint,
      n: number,
      m: number,
    ) {
      s.patch(
        n,
        m,
        (u, v) => {
          const a = u * TAU,
            r = 0.00005 + v * 0.99995;
          return lens(x + Math.sin(a) * rx * r, y + Math.cos(a) * ry * r, bias);
        },
        paint,
      );
    }
    disk(
      0,
      0.017,
      1,
      1,
      0.0023,
      (u, r) => {
        const y = Math.cos(u * TAU);
        const glow = 1 - smooth(y * r * 0.92 + 0.589);
        const striation = 1 - 0.14 * sq(Math.sin(u * TAU * 9));
        const base = blend(0x1a1021, c.iris, clamp(0.021 + glow + r * 0.044) * striation);
        const sheen = blend(
          stain(base, 1 + glow * 0.9),
          id === Marine ? 0x72fbff : id === Luna ? 0xb7ff5a : 0xffc652,
          (0.22 + 0.26 * sq(Math.max(0, -y))) * glow * smooth((r - 0.45) * 3.6),
        );
        return blend(sheen, 0x1e111b, smooth((r - 0.789) * 5.09));
      },
      detail ? 36 : 20,
      8,
    );
    disk(
      0,
      0.095,
      0.69,
      0.662,
      0.0041,
      (u, v) => blend(0x110911, id === Marine ? 0x293762 : 0x443137, smooth(Math.cos(u * TAU) * v) * 0.81),
      20,
      5,
    );
    disk(-0.346, 0.427, 0.269, 0.235, 0.006, 0xfffefb, 16, 3);
    disk(0.42, -0.293, 0.118, 0.105, 0.006, id === Marine ? 0xe5fbff : 0xffefc9, 12, 2);
    eyes?.push([eyeStart, s.vertices]);
    s.muted = skip || gazeOnly;
    const t = detail ? 28 : 18;
    s.patch(
      t,
      3,
      (u, v) => {
        const x = edgeX(u);
        return skin(
          cx + ax * x + sign * cap(x) * v * 0.008,
          lid(x) + (0.009 + 0.012 * cap(x) + (female ? 0.006 : 0)) * (v - 0.29) * Math.sqrt(arc(x)),
          0.013,
        );
      },
      ink,
      false,
    );
    if (female) {
      for (let i = 0; i < 3; i++) {
        const x = sign * (0.64 + i * 0.155),
          y = lid(x);
        s.sweep(
          [
            [...skin(cx + ax * x, y + 0.004, 0.014), 0.007, 0.003],
            [...skin(cx + ax * x + 0.012 * sign, y + 0.01, 0.013), 0.006, 0.003],
            [...skin(cx + ax * x + 0.018 * sign, y + 0.023 - i * 0.003, 0.012), 0.0007, 0.0008],
          ],
          0.006,
          ink,
          5,
          2,
        );
      }
    }
    s.muted = blinkOnly || gazeOnly;
    // Brow centre and taper vary by explorer and expression.
    s.patch(
      detail ? 16 : 10,
      4,
      (u, v) => {
        const t = sign > 0 ? u : 1 - u;
        const x = sign * (0.041 + 0.169 * t) * tone;
        const arch = Math.sin(t * Math.PI);
        const y =
          1.357 +
          arch * (id === Kai ? 0.022 : 0.035) +
          (t - 0.5) * (sad ? -0.069 : angry ? 0.088 : id === Kai ? 0.049 : id === Luna ? 0.029 : 0) +
          (surprise ? 0.026 : angry ? -0.018 : sad ? 0.002 : 0);
        const thick =
          (id === Roy ? 0.022 : id === Kai ? 0.018 : 0.013) *
          (0.49 + 0.63 * Math.pow(arch, 0.42)) *
          (1 - 0.67 * t * t * t);
        return skin(x, y + thick * (v * 2 - 1), 0.009 + 0.005 * Math.sin(v * Math.PI));
      },
      (_, v) => blend(id === Luna ? 0x832309 : 0x2d1617, c.hair, v * 0.69),
      false,
    );
    s.muted = base !== undefined;
    // Freckles for Luna, short reflected warm strokes on the other cheeks.
    const count = id === Luna ? 17 : 3;
    for (let i = 0; i < count; i++) {
      const x = sign * (id === Luna ? 0.131 + 0.0153 * (i % 7) : 0.16 + i * 0.021);
      const y =
        1.163 + (id === Luna ? 0.012 * Math.floor(i / 7) + Math.sin(i * 20) * 0.008 - 0.011 : 0.003 * i);
      if (id === Luna || id === Roy) {
        const r = id === Luna ? 0.0035 + 0.0011 * Math.sin(i * 13) : 0.002;
        s.patch(
          7,
          1,
          (u, v) => skin(x + Math.sin(u * TAU) * r * v, y + Math.cos(u * TAU) * r * v, 0.0022),
          blend(c.shade, c.blush, 0.24),
        );
      } else {
        s.patch(
          5,
          1,
          (u, v) => {
            const d = Math.sin(u * Math.PI);
            return skin(x + (u - 0.5) * 0.017, y + (u - 0.5) * 0.017 + d * 0.008 * (v - 0.5), 0.0023);
          },
          blend(c.blush, c.shade, 0.29),
          false,
        );
      }
    }
  }
  s.muted = blinkOnly || gazeOnly;
  const [w, y, tilt, height, teeth, tongue] = emotion(id, ex);
  function mouth(x: number, v: number, offset: number) {
    // Round the corners back into the cheeks, including when easing
    // between a tiny smile and an open laugh.
    const cheek = Math.sqrt(1 - x * x);
    const turn = clamp((Math.abs(x) - 0.75) * 4);
    const top = y + tilt * x * x - Math.min(0.013, height * 0.2) * (1 - Math.sqrt(1 - turn * turn));
    const oralHeight = height * cheek;
    return skin(x * w, top - oralHeight * (1 - v), 0.006 + offset);
  }
  const m = detail ? 32 : 18;
  const across = (u: number) => -Math.cos(Math.PI * u);
  s.patch(
    m,
    7,
    (u, v) => mouth(across(u) * 0.999, v, 0),
    (_, v) => blend(0xd34c52, 0x560f26, smooth(v * 1.19)),
    false,
  );
  s.patch(
    m,
    4,
    (u, v) => {
      const x = across(u) * 0.9;
      return mouth(x, 1 - teeth * (1 - v) * Math.pow(1 - sq(x / 0.904), 0.28), 0.002);
    },
    (u, v) => blend(0xfffdf8, 0x92646a, 0.04 + 0.34 * (sq(u * 2 - 1) + v * v)),
    false,
  );
  s.patch(
    m,
    4,
    (u, v) => {
      const x = across(u) * 0.634;
      return mouth(x, tongue * v * Math.pow(1 - sq(x / 0.639), 0.89), 0.002);
    },
    (_, v) => blend(0xf04057, 0xff9895, v),
    false,
  );
  for (const edge of [0, 1]) {
    s.patch(
      m,
      2,
      (u, v) => {
        const x = across(u) * 0.9997;
        const p = mouth(x, edge, 0.0027);
        return skin(p[0], p[1] + (v - 0.5) * (0.0068 - 0.0044 * sq(x)), 0.0087);
      },
      edge === 1 ? 0x591917 : 0x8b3427,
      false,
    );
  }
  return s;
}
export function makeFace(id: number, detail: boolean) {
  const layerRanges: [number, number][] = [];
  const base = features(id, 'smile', detail, undefined, layerRanges);
  const g = base.finishGeometry();
  g.morphTargetsRelative = true;
  g.morphAttributes.position = expressions.slice(1).map((expression) => {
    const record = features(id, expression, detail, base.pos.subarray(0, base.vertices * 3));
    if (record.vertices !== base.vertices) throw new Error('Invalid expression surface: ' + expression);
    for (let i = 0; i < record.pos.length; i++) record.pos[i] -= base.pos[i];
    const attribute = new BufferAttribute(record.pos, 3);
    attribute.name = expression;
    return attribute;
  });
  // Iris and sclera sit under the lids. A separate layer per eye retracts the
  // highlights and the whites as a whole, even when another expression is active.
  for (const [k, [start, end]] of layerRanges.entries()) {
    const delta = new Float32Array(base.vertices * 3);
    for (let v = start; v < end; v++) delta[v * 3 + 2] = -0.102;
    const attribute = new BufferAttribute(delta, 3);
    attribute.name = k ? 'closeL' : 'closeR';
    g.morphAttributes.position.push(attribute);
  }
  return g;
}
