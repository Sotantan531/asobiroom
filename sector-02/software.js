// The 2D-only path renders the same indexed meshes and articulated poses.
// Clip in camera space, then keep perspective-correct attributes only for
// visible samples. The material/light pass runs exactly once per pixel.
import { NEAR, FAR } from './lens.js?v=20261220';
import { STRIDE, MAT as M, identity, clamp, smooth, mix } from './forms.js?v=20261220';

const pitch = 12;
const sample = (x, y) => 4 * ((Math.floor(x) & 255) + 256 * (Math.floor(y) & 255));
function rgb(r, g, b) {
  return 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
}
function convert(value, fog, haze) {
  return 255 * Math.sqrt(Math.max(0.0004, mix(value / (0.92 + value), haze, fog)));
}
function box(x, y, w, h, k) {
  const a = Math.max(0, Math.abs(x) - w),
    b = Math.max(0, Math.abs(y) - h);
  return 1 - smooth((a * a + b * b) / k);
}

export function software(canvas, map) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  let w = 0,
    h = 0,
    focusX,
    focusY,
    cx,
    cy,
    depth,
    image,
    pixels,
    samples;
  let verts = new Float64Array(0),
    flags = new Uint8Array(0);
  let poly = new Float64Array(pitch * 8),
    other = new Float64Array(pitch * 8);
  function triangle(v, a, b, c) {
    const ax = v[a],
      ay = v[a + 1],
      bx = v[b],
      by = v[b + 1],
      dx = v[c],
      dy = v[c + 1];
    const det = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy);
    if (det >= -1e-10) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx))),
      x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, dx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, dy))),
      y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, dy)));
    if (x0 > x1 || y0 > y1) return;
    const az = v[a + 2],
      bz = v[b + 2],
      cz = v[c + 2],
      material = v[a + 11];
    const ux = (by - dy) / det,
      uy = (dx - bx) / det,
      vx = (dy - ay) / det,
      vy = (ax - dx) / det;
    const start = x0 - dx;
    for (let y = y0; y <= y1; y++) {
      let u = start * ux + (y - dy) * uy,
        t = start * vx + (y - dy) * vy,
        k = y * w + x0;
      for (let x = x0; x <= x1; x++, k++, u += ux, t += vx) {
        const l = 1 - u - t;
        if (u < -1e-7 || l < -1e-7 || t < -1e-7) continue;
        const iz = az * u + bz * t + cz * l;
        if (iz <= depth[k]) continue;
        depth[k] = iz;
        const i = k * 9,
          alpha = (az * u) / iz,
          beta = (bz * t) / iz,
          gamma = (cz * l) / iz;
        samples[i] = material;
        for (let j = 1; j <= 8; j++)
          samples[i + j] = v[a + 2 + j] * alpha + v[b + 2 + j] * beta + v[c + 2 + j] * gamma;
      }
    }
  }
  function project(v, j) {
    const iz = 1 / v[j + 2];
    v[j] = cx + focusX * iz * v[j];
    v[j + 1] = cy - focusY * iz * v[j + 1];
    v[j + 2] = iz;
  }
  function clipped(a, b, c, mask) {
    for (let j = 0; j < pitch; j++) {
      poly[j] = verts[a + j];
      poly[j + pitch] = verts[b + j];
      poly[j + pitch * 2] = verts[c + j];
    }
    let count = 3 * pitch;
    for (let flag = 1; flag <= 2; flag *= 2) {
      if (!(mask & flag) || !count) continue;
      const z = flag === 1 ? NEAR : FAR;
      let next = 0,
        previous = count - pitch;
      for (let i = 0; i < count; i += pitch) {
        const p = poly[previous + 2] - z,
          q = poly[i + 2] - z;
        const from = flag === 1 ? p >= 0 : p <= 0,
          to = flag === 1 ? q >= 0 : q <= 0;
        if (from !== to) {
          const t = p / (p - q);
          for (let j = 0; j < pitch; j++) other[next++] = mix(poly[previous + j], poly[i + j], t);
        }
        if (to) for (let j = 0; j < pitch; j++) other[next++] = poly[i + j];
        previous = i;
      }
      count = next;
      const swap = poly;
      poly = other;
      other = swap;
    }
    for (let j = 0; j < count; j += pitch) project(poly, j);
    for (let j = pitch; j + pitch < count; j += pitch) triangle(poly, 0, j, j + pitch);
  }
  function draw({ mesh: { v, i }, matrix: m = identity, actor = false }, camera) {
    const { front, right, up, eye, tx, ty, shift, rise } = camera;
    const left = -tx * (1 + 2 * shift),
      east = tx * (1 - 2 * shift),
      top = ty * (1 + 2 * rise),
      bottom = -ty * (1 - 2 * rise);
    const count = v.length / STRIDE;
    if (flags.length < count) {
      flags = new Uint8Array(count);
      verts = new Float64Array(count * pitch);
    }
    const x0 = m[9] - eye[0],
      y0 = m[10] - eye[1],
      z0 = m[11] - eye[2];
    let all = 63;
    for (let k = 0; k < count; k++) {
      const j = k * STRIDE,
        t = k * pitch;
      const x = v[j],
        y = v[j + 1],
        z = v[j + 2];
      const X = x * m[0] + y * m[3] + z * m[6] + x0,
        Y = x * m[1] + y * m[4] + z * m[7] + y0,
        Z = x * m[2] + y * m[5] + z * m[8] + z0;
      const f = X * front[0] + Y * front[1] + Z * front[2];
      const q = X * right[0] + Y * right[1] + Z * right[2],
        r = X * up[0] + Y * up[1] + Z * up[2];
      const mask =
        (f < NEAR ? 1 : f > FAR ? 2 : 0) |
        (q < left * f ? 4 : 0) |
        (q > east * f ? 8 : 0) |
        (r < bottom * f ? 16 : 0) |
        (r > top * f ? 32 : 0);
      flags[k] = mask;
      all &= mask;
      verts[t] = q;
      verts[t + 1] = r;
      verts[t + 2] = f;
      const nx = v[j + 3],
        ny = v[j + 4],
        nz = v[j + 5];
      verts[t + 3] = nx * m[0] + ny * m[3] + nz * m[6];
      verts[t + 4] = nx * m[1] + ny * m[4] + nz * m[7];
      verts[t + 5] = nx * m[2] + ny * m[5] + nz * m[8];
      verts[t + 6] = v[j + 6];
      verts[t + 7] = v[j + 7];
      verts[t + 8] = v[j + 8];
      verts[t + 9] = v[j + 10] * 256;
      verts[t + 10] = v[j + 11] * 256;
      verts[t + 11] = v[j + 9] + (actor ? 32 : 0);
    }
    if (all) return;
    // Clip before dividing the shared camera-space positions by depth.
    for (let j = 0; j < i.length; j += 3) {
      const a = i[j],
        b = i[j + 1],
        c = i[j + 2];
      const mask = flags[a] | flags[b] | flags[c];
      if (mask & 3 && !(flags[a] & flags[b] & flags[c])) clipped(a * pitch, b * pitch, c * pitch, mask);
    }
    for (let k = 0; k < count; k++) if (!(flags[k] & 3)) project(verts, k * pitch);
    for (let j = 0; j < i.length; j += 3) {
      const a = i[j],
        b = i[j + 1],
        c = i[j + 2];
      if (flags[a] & flags[b] & flags[c] || (flags[a] | flags[b] | flags[c]) & 3) continue;
      triangle(verts, a * pitch, b * pitch, c * pitch);
    }
  }
  function light(f, c) {
    const { front, right, up, eye } = c;
    const { feet, night = 1, flash = 0, attack = 0, skylight = 0, portrait = false } = f;
    const d0 = (0.118 - 0.075 * clamp(flash)) ** 2;
    const wash = mix(0.61, 1.02, smooth(flash / 0.94));
    const clear = f.clear || [0.028, 0.028, 0.059],
      blank = rgb(clear[0] * 255, clear[1] * 255, clear[2] * 255);
    for (let j = 0, k = 0; j < h; j++) {
      const dy = (cy - j) / focusY;
      for (let i = 0; i < w; i++, k++) {
        if (!depth[k]) {
          pixels[k] = blank;
          continue;
        }
        const zbuf = 1 / depth[k],
          dx = (i - cx) / focusX;
        const vx = -(front[0] + dx * right[0] + dy * up[0]),
          vy = -(front[1] + dx * right[1] + dy * up[1]),
          vz = -(front[2] + dx * right[2] + dy * up[2]);
        const x = eye[0] - vx * zbuf,
          y = eye[1] - vy * zbuf,
          z = eye[2] - vz * zbuf;
        const inverse = 1 / Math.sqrt(1 + dy * dy + dx * dx),
          dist = zbuf / inverse;
        const index = 9 * k,
          kind = samples[index] & 31,
          actor = samples[index] >= 32;
        const a = samples[index + 1],
          b = samples[index + 2],
          d = samples[index + 3];
        const nl = 1 / Math.sqrt(a * a + b * b + d * d + 1e-8),
          nx = a * nl,
          ny = b * nl,
          nz = d * nl;
        let r = samples[index + 4],
          g = samples[index + 5],
          blue = samples[index + 6];
        const u = samples[index + 7],
          v = samples[index + 8],
          p = sample(u, v);
        const strength = kind >= M.sky || actor ? 1 : clamp(3.5 / dist, 0.11, 1);
        const dirt = (map[p] / 255 - 0.5) * strength,
          vein = (map[p + 1] / 255 - 0.5) * strength;
        if (kind === M.sky || kind === M.moon) {
          if (kind === M.sky) {
            const clouds =
              smooth((dirt + 0.04 + 0.62 * (map[sample(u * 1.53 + 189, v * 2.74 + 189)] / 255 - 0.5)) / 0.26) *
              0.48;
            r = mix(r, 0.64, clouds);
            g = mix(g, 0.63, clouds);
            blue = mix(blue, 0.82, clouds);
          } else {
            const lunar = 1.02 + dirt * 0.39;
            r *= lunar;
            g *= lunar;
            blue *= lunar;
          }
          pixels[k] = rgb(255 * r, 255 * g, 255 * blue);
          continue;
        }
        let shine = 0.005,
          ao = 1,
          tint = 1 + dirt * 0.21;
        if (kind === M.stone || kind === M.foliage) tint += dirt * 0.67;
        if (kind === M.wood || kind === M.floor) {
          tint += 0.32 * vein + 0.38 * dirt;
          shine = kind === M.floor ? 0.063 : 0.039;
        }
        if (kind === M.damask) tint *= 0.77 + (map[p + 3] / 255) * 0.89 + 0.56 * dirt;
        if (kind === M.brass || kind === M.iron) {
          tint += dirt * 0.5 - map[p + 2] * 0.00074;
          shine = kind === M.brass ? 0.62 : 0.23;
        }
        if (kind === M.velvet && y < 0.046) {
          tint *= 0.63 + (0.76 * map[p + 3]) / 255;
          if (Math.abs(Math.abs(z - 2.5) - 0.347) < 0.027) {
            r += 0.17;
            g += 0.128;
            blue += 0.096;
          }
        }
        if (kind === M.skin || kind === M.bone) {
          tint += 0.29 * dirt - map[p + 2] * 0.00251;
          shine = 0.041;
        }
        if (kind === M.hair) {
          tint += 0.61 * vein;
          shine = 0.014;
        }
        if (kind === M.glass) shine = 0.042;
        if (kind === M.slate) {
          tint *= 0.86 + 0.47 * dirt - (0.16 * map[p + 2]) / 255;
          shine = 0.225;
        }
        const face = clamp((nx * vx + ny * vy + nz * vz) * inverse);
        const cone = (flash * inverse ** 6) / (1 + 0.006 * dist * dist);
        let red,
          green,
          indigo,
          sun = 0,
          cold = 0;
        if (actor) {
          const key = clamp(-0.65 * nx + 0.63 * ny + 0.44 * nz),
            rim = (1 - face) ** 3;
          const fill = (0.14 + 0.86 * key) * (portrait ? 1.23 : 0.63);
          const edge = clamp(0.6 * nx + 0.36 * ny - 0.67 * nz) * 1.5;
          const heat = (0.25 + Math.max(0, -ny) * 0.71) * attack;
          red = 0.12 + 0.62 * fill + edge + 0.9 * heat + 0.156 * rim;
          green = 0.073 + 0.81 * fill + edge * 0.53 + 0.8 * heat + 0.27 * rim;
          indigo = 0.16 + fill + edge * 0.37 + 0.73 * heat + 0.39 * rim;
          cold = shine * clamp((key + face) * 0.56) ** 23;
          if (kind === M.ink) shine = 0.001;
        } else {
          const absolute = Math.abs(x),
            hall = smooth((absolute - 1.08) / 1.62);
          const place = clamp(4 + 5 * Math.floor((absolute - 1.5) / 5), 4, 19);
          const exterior = smooth((-z - 1.61) / 1.16),
            outside = z < -3.26;
          const sx = Math.sign(x) * (outside ? 1.79 : mix(1.014, place, hall)) - x;
          const sy = (outside ? 2.68 : mix(1.875, 2.145, hall)) - y,
            sz = (outside ? -9.06 : mix(-0.948, z < 2.5 ? 1.84 : 3.16, hall)) - z;
          const dist2 = sx * sx + sy * sy + sz * sz,
            rate = outside ? 1 / (0.4 + 0.6 * dist2) : (0.25 * night) / (0.35 + dist2 * 1.34);
          const inv = 1 / Math.sqrt(0.00001 + dist2);
          const nDotL = (nx * sx + ny * sy + nz * sz) * inv;
          const light = rate * ((outside ? 0.67 : 0.172) + (outside ? 2 : 1.67) * Math.max(0, nDotL));
          const moon =
            ((0.32 + skylight * 0.917) / (1 + 0.076 * x * x)) * (0.11 + clamp(0.26 * nx + 0.7 * ny - 0.69 * nz)) +
            exterior * (0.28 + 0.8 * clamp(-0.65 * nx + 0.63 * ny + 0.44 * nz));
          red = 0.055 + light + 0.4 * moon;
          green = 0.052 + light * 0.5 + 0.69 * moon;
          indigo = 0.11 + light * 0.2 + moon;
          if (shine > 0.01) {
            const q = (sx * vx + sy * vy + sz * vz) * inv * inverse;
            sun = rate * shine * 3.8 * clamp((nDotL + face) / Math.sqrt(Math.max(0.000001, 2 + 2 * q))) ** 52;
          }
          if (outside && kind === M.slate) {
            const trace = x - (eye[2] - z) * 0.115;
            cold += (smooth((dirt + 0.09 + vein * 0.28) / 0.29) * 0.46) / (1 + trace * trace * 10);
            ao *= 0.44 + 0.56 * smooth((1.31 - absolute) / 0.32);
          }
          if (z >= -1.79) {
            const wall = Math.abs(ny),
              gap = mix(1.26 - absolute, 0.96 - Math.abs(z - 2.5), hall);
            ao = 1 - (0.63 * (1 - smooth(y / 0.34)) + 0.39 * smooth((y - 2.23) / 0.34)) * (1 - wall);
            ao *= 1 - 0.57 * wall * (1 - smooth((gap + 0.06) / 0.37));
            if (y < 0.046) {
              let stain =
                0.72 * box(absolute - 5, z - 3.145, 0.18, 0.13, 0.107) +
                0.88 * box(absolute - 10, z - 1.72, 0.58, 0.19, 0.12) +
                0.84 * box(absolute - 16, z - 3.16, 0.637, 0.192, 0.09) +
                0.74 * box(absolute - 1.7, z - 3.275, 0.11, 0.11, 0.104) +
                0.78 * box(absolute, z + 1.56, 1.21, 0.022, 0.105);
              if (feet) {
                stain +=
                  0.53 *
                  box(
                    x - (feet[0][0] + feet[1][0]) * 0.5,
                    z - (feet[0][2] + feet[1][2]) * 0.5,
                    0.03,
                    0.104,
                    0.196,
                  );
                for (let j = 0; j < 2; j++)
                  stain +=
                    0.68 *
                    box(x - feet[j][0], z - feet[j][2], 0.081, 0.061, 0.015) *
                    clamp(1 - (feet[j][1] - 0.104) * 4);
              }
              ao *= 1 - Math.min(0.93, stain);
            }
            if (kind === M.damask)
              ao *= 0.39 + 0.61 * smooth(Math.min(Math.abs(y - 0.92), Math.abs(y - 2.407)) / 0.55);
          }
        }
        const flood = cone * (0.18 + face * 2.3);
        if (cone) cold += cone * shine * 2 * face ** 32;
        if (kind === M.skin && r < 0.21) cold = 0;
        if (kind === M.glow) {
          red = green = indigo = 5;
          ao = 1;
        }
        const power = tint * tint;
        const R = (r * r * power * (red + 0.85 * flood) + sun + 0.52 * cold) * ao;
        const G = (g * g * power * (green + 1.07 * flood) + sun * 0.5 + 0.78 * cold) * ao;
        const B = (blue * blue * power * (indigo + 1.32 * flood) + sun * 0.2 + cold) * ao;
        let hazeR = 0.0013,
          hazeG = 0.001,
          hazeB = 0.006,
          mist = 1 - Math.exp(-dist * dist * d0 * (actor ? 0.61 : 1));
        if (z < -2) {
          const level = smooth((y - 0.15) / 4.65),
            further = smooth((dist - 14) / 29) * 0.082;
          const transition = smooth((-z - 2) / 1.28);
          hazeR = mix(hazeR, mix(0.095, 0.032, level) + further, transition);
          hazeG = mix(hazeG, mix(0.184, 0.063, level) + further, transition);
          hazeB = mix(hazeB, mix(0.31, 0.144, level) + further, transition);
          mist = 1 - Math.exp(-((dist * mix(0.079, 0.052, smooth((y - 0.31) / 3.69))) ** 2));
        }
        if (kind === M.glow) mist *= 0.45;
        // Same night exposure and colour response as the fragment shader.
        const aR = convert(R, mist, hazeR),
          aG = convert(G, mist, hazeG),
          aB = convert(B, mist, hazeB);
        const silver = 0.268 * aR + 0.613 * aG + 0.119 * aB;
        const lift = actor ? (portrait ? 0.87 : 1.015) : kind === M.glow ? 0.57 : wash;
        const chroma = actor ? 0.22 : 0.162;
        const threshold = 255 * (actor ? 0.028 : 0.022);
        const outside = Math.max(smooth((-z - 1.73) / 1.47), skylight * 0.61);
        pixels[k] = rgb(
          mix(Math.max(0, mix(0.96 * silver, aR, chroma) * lift - threshold) * 1.055 + 4.59, aR, outside),
          mix(Math.max(0, mix(0.908 * silver, aG, chroma) * lift - threshold) * 1.055 + 4.08, aG, outside),
          mix(Math.max(0, mix(1.105 * silver, aB, chroma) * lift - threshold) * 1.055 + 7.905, aB, outside),
        );
      }
    }
  }
  function render(f, c, width, height) {
    if (w !== width || h !== height) {
      w = canvas.width = width;
      h = canvas.height = height;
      depth = new Float32Array(w * h);
      samples = new Float32Array(w * h * 9);
      image = ctx.createImageData(w, h);
      pixels = new Uint32Array(image.data.buffer);
    }
    focusX = (w * 0.5) / c.tx;
    focusY = (h * 0.5) / c.ty;
    cx = w * (0.5 + c.shift) - 0.5;
    cy = h * (0.5 + c.rise) - 0.5;
    depth.fill(0);
    for (const o of f.objects) draw(o, c);
    light(f, c);
    ctx.putImageData(image, 0, 0);
  }
  function dispose() {
    samples = depth = image = pixels = poly = other = verts = flags = null;
  }
  return { render, dispose, kind: 'software' };
}
