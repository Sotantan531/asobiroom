import { HALF, SPEC } from './physics.js?v=20261220';

const { lanePitch, laneWidth } = SPEC;
const clamp = (a) => Math.max(0, Math.min(1, a));
const frac = (a) => a - Math.floor(a);
const smooth = (x) => x * x * (3 - 2 * x);
const soft = (a, b, value) => smooth(clamp((value - a) / (b - a)));
const tau = 2 * Math.PI;
const w = 39 * 16,
  h = 512;

// A short seamless section of 39 boards. The stagger, warm maple and
// darker joints use the same board dimensions and seed as the GPU finish.
function grain() {
  const image = new Uint8Array(w * h);
  for (let board = 0; board < 39; board++) {
    const seed = frac(Math.sin((board + 8) * 119.375 + 55.67) * 14633.32);
    for (let j = 0; j < h; j++) {
      const v = j / h;
      const y = frac(v * 4 + seed);
      const splice = y < 0.008 ? 0.73 : 1;
      const bend = Math.cos(v * 2 * tau + board) * 2.2 + Math.sin(v * 4 * tau + board * 0.34);
      for (let i = 0; i < 16; i++) {
        const k = board * 16 + i;
        const vein = Math.sin((k / w - 0.5) * laneWidth * 1650 + bend);
        image[j * w + k] = Math.min(
          255,
          (180 + 71 * seed) * (0.965 + 0.035 * vein) * splice * (i === 0 ? 0.81 : 1),
        );
      }
    }
  }
  return image;
}
function lamps() {
  // Reflected rectangular ceiling lights soften at grazing angles.
  const l = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 4; i++) {
    const blur = 0.115 + 0.085 * i;
    for (let y = 0; y < 256; y++) {
      const dy = Math.abs((y / 256 - 0.5) * 4.05);
      const z = soft(0.37 + blur * 1.8, 0.37 - blur * 1.8, dy);
      for (let x = 0; x < 256; x++) {
        const dx = Math.abs((x / 256 - 0.5) * lanePitch);
        l[(i * 256 + y) * 256 + x] = 255 * z * soft(0.42 + blur, 0.42 - blur, dx);
      }
    }
  }
  return l;
}
let timber, lights, encode;
export function paintMaple(target, rig, uniforms) {
  timber ??= grain();
  lights ??= lamps();
  encode ??= Uint8ClampedArray.from(
    { length: 1025 },
    (_, i) => 255 * (i < 4 ? (i / 1024) * 12.92 : 1.055 * (i / 1024) ** (1 / 2.4) - 0.055),
  );
  const { width, height, depth, rgb32 } = target;
  const { fx, fy, fz, rx, rz, ux, uy, uz, eye } = rig;
  const [ex, ey, ez] = eye;
  const oil = uniforms.oil.value;
  const wet = uniforms.oilOn.value > 0;
  const center = uniforms.laneCenter.value;
  const scale = rig.h / (height * rig.zoom);
  const plane = 1 + 3.46 / ey;
  // For an upright camera all points on a horizontal scanline of the
  // lane have equal inverse depth. Read just its top faces, preserving the
  // real geometry of the edges and the troughs in the shared depth buffer.
  for (let row = 0; row < height; row++) {
    const va = (height * 0.5 - row - 0.5) * scale;
    const inv = -(fy + uy * va) / ey;
    if (inv < 0.018) continue;
    const dx = (rx * scale) / inv,
      dz = (rz * scale) / inv;
    const start = (0.5 - width * 0.5) * scale;
    let x = ex + (fx + ux * va + rx * start) / inv;
    let z = ez + (fz + uz * va + rz * start) / inv;
    const inc = clamp(ey * inv);
    const blur = Math.min(3, Math.floor(0.37 / Math.max(0.01, inc)));
    const gloss = 0.45 + 0.45 * soft(0, 0.28, inc);
    const contrast = 1 - soft(0.007, 0.018, Math.abs(dx));
    const tol = inv * 0.00002;
    for (let i = row * width, last = i + width; i < last; i++, x += dx, z += dz) {
      if (Math.abs(depth[i] - inv) > tol) continue;
      const lane = x - Math.round(x / lanePitch) * lanePitch;
      const u = z > 0 ? x : lane;
      const plank = frac(u / laneWidth + 0.5);
      const value = timber[(Math.floor(-z * 78.08) & 511) * w + Math.floor(plank * w)];
      const base = (217 + (value - 217) * contrast) / 255;
      const live = Math.abs(x - center) <= HALF;
      const spots = 0.68 + 0.3 * Math.cos((z - 0.19) * 1.55) + 0.23 / (1 + (z + 18.1) * (z + 18.1));
      const strength = spots * (0.94 - 0.23 * lane * lane) * (live || z > 0 ? 1 : 0.73);
      let red = 0.8 * base * strength,
        green = (0.79 * base - 0.192) * strength,
        blue = (0.333 * base - 0.091) * strength;
      if (z < 0) {
        const edge = soft(0.33, 0.55, Math.abs(lane));
        if (wet && live) {
          const oilMix = 0.61 * soft(oil + 1.2, oil, -z);
          const line = soft(0.04, 0.01, Math.abs(z + oil));
          red += (0.019 - red) * oilMix + 0.1 * line;
          green += (0.27 - green) * oilMix + 0.65 * line;
          blue += (0.43 - blue) * oilMix + 0.78 * line;
        }
        red += edge * 0.03;
        green += edge * 0.088;
        blue += edge * 0.14;
      }
      const roofU = frac((ex + (x - ex) * plane) / lanePitch + 0.5);
      const roofV = frac((ez + (z - ez) * plane + 2.075) / 4.05);
      const lamp = lights[(blur << 16) + (Math.floor(roofV * 256) << 8) + Math.floor(roofU * 256)] / 255;
      const line = soft(0.097, 0, Math.abs(Math.abs(roofU - 0.5) * lanePitch - 0.76));
      const k = gloss * (0.26 + 0.1 * soft(-oil - 2, -oil, z));
      red += k * (0.008 + lamp * 0.822 + 0.042 * line);
      green += k * (0.042 + lamp * 0.768 + 0.37 * line);
      blue += k * (0.07 + lamp * 0.56 + 0.51 * line);
      rgb32[i] =
        0xff000000 |
        encode[Math.min(1024, (red * 1024) | 0)] |
        (encode[Math.min(1024, (green * 1024) | 0)] << 8) |
        (encode[Math.min(1024, (blue * 1024) | 0)] << 16);
    }
  }
}

// The oil map, marks and neighbouring lanes do not change when a pulse
// travels down the active lane. Keep those in the backdrop, then relight
// just the exposed portion of the boards in linear space before the rack.
const linear = Float32Array.from(
  { length: 256 },
  (_, i) => 1024 * (i < 11 ? i / (255 * 12.92) : ((i / 255 + 0.055) / 1.055) ** 2.4),
);
export function reflectPulse(target, rig, uniforms) {
  const flash = uniforms.flash.value;
  const ballZ = uniforms.ballZ.value;
  if (!flash && ballZ > 1.65) return;
  const { width, height, depth, pixels } = target;
  const { fx, fy, fz, rx, rz, ux, uy, uz, eye } = rig;
  const [ex, ey, ez] = eye,
    center = uniforms.laneCenter.value;
  const scale = rig.h / (height * rig.zoom);
  for (let row = 0; row < height; row++) {
    const va = (height * 0.5 - row - 0.5) * scale;
    const inv = -(fy + uy * va) / ey;
    if (inv < 0.018) continue;
    const dx = (rx * scale) / inv,
      dz = (rz * scale) / inv;
    const x0 = ex - center + (fx + ux * va) / inv,
      z0 = ez + (fz + uz * va) / inv;
    // All lane cameras face the pins, so dx is positive.
    const lo = Math.max(0, Math.ceil((width - 1) * 0.5 + (-HALF - x0) / dx));
    const hi = Math.min(width - 1, Math.floor((width - 1) * 0.5 + (HALF - x0) / dx));
    if (lo > hi) continue;
    const left = lo - (width - 1) * 0.5;
    let x = x0 + dx * left,
      z = z0 + dz * left;
    const tol = inv * 0.00002;
    for (let i = row * width + lo, end = i + hi - lo; i <= end; i++, x += dx, z += dz) {
      if (z >= 0 || Math.abs(depth[i] - inv) > tol) continue;
      const wave = Math.max(0, 1 - Math.abs(z - ballZ) * 0.61) * soft(0.33, 0.55, Math.abs(x));
      const light = flash ? soft(12, 18, -z) * flash : 0;
      if (!(wave || light)) continue;
      const j = 4 * i;
      pixels[j] = encode[Math.min(1024, Math.round(linear[pixels[j]] + 1024 * (0.04 * wave + 0.23 * light)))];
      pixels[j + 1] =
        encode[Math.min(1024, Math.round(linear[pixels[j + 1]] + 1024 * (0.392 * wave + 0.136 * light)))];
      pixels[j + 2] =
        encode[Math.min(1024, Math.round(linear[pixels[j + 2]] + 1024 * (0.39 * wave + 0.032 * light)))];
    }
  }
}
