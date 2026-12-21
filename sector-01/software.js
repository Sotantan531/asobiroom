// A genuine z-buffered fallback for 2D-only browsers. Project each indexed
// vertex once. Store surface normals and material IDs for the nearest fragment,
// then sample the same generated materials in a single screen-space pass.
import { adaptiveScale } from './webgl.js?v=20261220';
import { NEAR, FAR } from './vision.js?v=20261220';
import { gardenSize, gardenDepth } from './layout.js?v=20261220';
import { material as M } from './metalwork.js?v=20261220';

const colors = [
  [151, 148, 129],
  [50, 92, 61],
  [117, 116, 106],
  [79, 52, 31],
  [12, 26, 21],
  [51, 59, 63],
  [255, 189, 102],
  [200, 198, 180],
  [12, 14, 16],
  [42, 228, 251],
  [190, 118, 53],
  [199, 133, 62],
  [47, 88, 49],
  [252, 32, 10],
  [117, 110, 103],
  [14, 14, 14],
  [1, 1, 2],
  [255, 199, 58],
  [129, 128, 118],
  [231, 155, 58],
  [63, 116, 147],
  [42, 99, 85],
  [183, 191, 197],
  [121, 73, 26],
];
const unit = (x) => Math.max(0, Math.min(1, x));
const rgb = (r, g, b) => 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
const sample = (x, y) => 4 * ((Math.floor(x) & 511) + 512 * (Math.floor(y) & 511));
const atlas = (x, y) => 4 * ((Math.floor(x) & 255) + 256 * (Math.floor(y) & 255));

export function software(canvas, scene) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const {
    leaves: { data: leaf },
    slate: { data: slate },
    mineral: { data: rock },
    shadow: { data: shadow },
    radiance: { data: lamp },
  } = scene.maps;
  const quality = adaptiveScale();
  let depth,
    faces,
    image,
    pixels,
    focusX,
    focusY,
    frame,
    view,
    W = 0,
    H = 0;
  let xyz = new Float64Array(0),
    flags = new Uint8Array(0),
    clip = new Float64Array(27),
    other = new Float64Array(27);
  function triangle(ax, ay, az, bx, by, bz, cx, cy, cz, attr) {
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
    if (x0 > x1 || y0 > y1) return;
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) return;
    const ux = (by - cy) / det,
      uy = (cx - bx) / det,
      vx = (cy - ay) / det,
      vy = (ax - cx) / det;
    const mx = x0 - cx,
      d1 = az - cz,
      d2 = bz - cz;
    for (let y = y0; y <= y1; y++) {
      let u = ux * mx + uy * (y - cy),
        v = vx * mx + vy * (y - cy),
        k = y * W + x0;
      for (let x = x0; x <= x1; x++, u += ux, v += vx, k++) {
        if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue;
        const iz = cz + u * d1 + v * d2;
        if (iz > depth[k]) {
          depth[k] = iz;
          faces[k] = attr;
        }
      }
    }
  }
  function clipped(a, b, c, mask, attr) {
    for (let k = 0; k < 3; k++) {
      clip[k] = xyz[a + k];
      clip[3 + k] = xyz[b + k];
      clip[6 + k] = xyz[c + k];
    }
    let count = 9;
    for (let flag = 1; flag <= 2; flag *= 2) {
      if (!(mask & flag) || !count) continue;
      const z = flag === 1 ? NEAR : FAR;
      let n = 0,
        l = count - 3;
      for (let i = 0; i < count; i += 3) {
        const p = clip[l + 2] - z,
          q = clip[i + 2] - z;
        const prev = flag === 1 ? p >= 0 : p <= 0,
          next = flag === 1 ? q >= 0 : q <= 0;
        if (prev !== next) {
          const t = p / (p - q);
          other[n++] = clip[l] + (clip[i] - clip[l]) * t;
          other[n++] = clip[l + 1] + (clip[i + 1] - clip[l + 1]) * t;
          other[n++] = z;
        }
        if (next) {
          other[n++] = clip[i];
          other[n++] = clip[i + 1];
          other[n++] = clip[i + 2];
        }
        l = i;
      }
      count = n;
      const swap = clip;
      clip = other;
      other = swap;
    }
    for (let j = 0; j < count; j += 3) {
      const inv = 1 / clip[j + 2];
      clip[j] = (W - 1) / 2 + clip[j] * focusX * inv;
      clip[j + 1] = (H - 1) / 2 - clip[j + 1] * focusY * inv;
      clip[j + 2] = inv;
    }
    for (let j = 3; j + 5 < count; j += 3)
      triangle(
        clip[0],
        clip[1],
        clip[2],
        clip[j],
        clip[j + 1],
        clip[j + 2],
        clip[j + 3],
        clip[j + 4],
        clip[j + 5],
        attr,
      );
  }
  function draw(mesh, x = 0, y = 0, z = 0, yaw = 0, arrest = 1, alarm = 0) {
    const v = mesh.vertices,
      i = mesh.index,
      cr = Math.cos(yaw),
      sr = Math.sin(yaw);
    const { sn, cs, st, ct, tx, ty } = view;
    const dx = x - frame.pos[0],
      dy = y - frame.pos[1],
      dz = z - frame.pos[2];
    const n = v.length / 7;
    if (flags.length < n) {
      flags = new Uint8Array(n);
      xyz = new Float64Array(6 * n);
    }
    let all = 63;
    for (let k = 0; k < n; k++) {
      const j = 7 * k,
        r = k * 6;
      const X = v[j] * cr + v[j + 2] * sr + dx,
        Y = v[j + 1] + dy,
        Z = -v[j] * sr + v[j + 2] * cr + dz;
      const f = X * sn + Z * cs,
        h = X * cs - Z * sn,
        t = Y * ct - f * st,
        l = f * ct + Y * st;
      const mask =
        (l < NEAR ? 1 : l > FAR ? 2 : 0) |
        (h < -l * tx ? 4 : h > l * tx ? 8 : 0) |
        (t < -l * ty ? 16 : t > l * ty ? 32 : 0);
      flags[k] = mask;
      all &= mask;
      xyz[r] = h;
      xyz[r + 1] = t;
      xyz[r + 2] = l;
      if (mask & 3) continue;
      xyz[r + 3] = (W - 1) / 2 + (h * focusX) / l;
      xyz[r + 4] = (H - 1) / 2 - (t * focusY) / l;
      xyz[r + 5] = 1 / l;
    }
    if (all) return;
    for (let j = 0; j < i.length; j += 3) {
      const A = i[j],
        B = i[j + 1],
        C = i[j + 2];
      if (flags[A] & flags[B] & flags[C]) continue;
      const a = A * 7,
        b = B * 7,
        c = C * 7,
        m = v[a + 6];
      const x = (v[a + 3] + v[b + 3] + v[c + 3]) * 0.333333,
        y = (v[a + 4] + v[b + 4] + v[c + 4]) * 0.333333,
        z = (v[a + 5] + v[b + 5] + v[c + 5]) * 0.333333;
      let id = m;
      if (alarm) id = m === M.alarm ? M.red : m === M.iron ? 26 : m;
      if (arrest < 1 && m !== M.void && Math.abs(v[a + 1] - 1.18 + arrest * 1.41) < 0.082) id = 24;
      const attr =
        id |
        ((128 + 126 * (x * cr + z * sr)) << 8) |
        ((128 + 126 * y) << 16) |
        ((128 + 126 * (z * cr - x * sr)) << 24);
      const mask = flags[A] | flags[B] | flags[C];
      if (mask & 3) clipped(A * 6, B * 6, C * 6, mask, attr);
      else {
        const u = A * 6 + 3,
          t = B * 6 + 3,
          w = C * 6 + 3;
        triangle(
          xyz[u],
          xyz[u + 1],
          xyz[u + 2],
          xyz[t],
          xyz[t + 1],
          xyz[t + 2],
          xyz[w],
          xyz[w + 1],
          xyz[w + 2],
          attr,
        );
      }
    }
  }

  function sky(x, y, z) {
    if (frame.studio) return rgb(14, 21, 24);
    const inv = 1 / Math.sqrt(x * x + y * y + z * z),
      p = x * inv,
      q = y * inv,
      r = z * inv;
    const dot = unit((-0.38 * p + 0.62 * q + 0.79 * r) * 0.9323);
    const u = 0.92 - 0.71 * unit(q / 0.84);
    const c = rock[atlas(p * 121, r * 121)] / 255,
      glare = dot ** 72;
    const disk = dot > 0.9989 ? 192 : 0;
    return rgb(
      9 + u * 16 + c * 8 + 64 * glare + disk,
      19 + u * 24 + c * 10 + 110 * glare + disk,
      26 + u * 28 + c * 14 + 133 * glare + disk * 0.61,
    );
  }
  function shade() {
    const { sn, cs, st, ct } = view,
      { pos, portrait, time } = frame;
    const fogScale = 1 / (frame.fog * frame.fog * 1.1236);
    for (let y = 0, j = 0; y < H; y++) {
      const up = ((H - 1) / 2 - y) / focusY,
        fy = ct - st * up,
        vy = ct * up + st;
      for (let x = 0; x < W; x++, j++) {
        const side = (x - (W - 1) / 2) / focusX,
          vx = fy * sn + side * cs,
          vz = fy * cs - side * sn;
        if (!depth[j]) {
          pixels[j] = sky(vx, vy, vz);
          continue;
        }
        const d = 1 / depth[j],
          X = pos[0] + vx * d,
          Y = pos[1] + vy * d,
          Z = pos[2] + vz * d;
        const attr = faces[j],
          m = attr & 255;
        const nx = (((attr >>> 8) & 255) - 128) / 126,
          ny = (((attr >>> 16) & 255) - 128) / 126,
          nz = ((attr >>> 24) - 128) / 126;
        const stone = m === M.marble || m === M.hair || m === M.weep || m === M.void;
        const U = Math.abs(ny) > 0.72 ? X : Math.abs(nx) > 0.62 ? Z : X,
          V = Math.abs(ny) > 0.72 ? Z : Y;
        const k = atlas(U * 284, V * 284);
        const cell = sample((X * 512) / gardenSize, (Z * 512) / gardenDepth);
        const light = lamp[cell] / 255;
        const base = colors[m] || colors[7];
        let r = base[0],
          g = base[1],
          b = base[2],
          factor = 0.711 + rock[k] * 0.00137 + rock[k + 1] * 0.00087;
        if (m === M.boxwood) {
          const a = sample(U * 486 + rock[k] * 0.039, V * 486);
          r = leaf[a];
          g = leaf[a + 1];
          b = leaf[a + 2];
          factor *= 0.46 + 0.52 * unit(Y * 1.72);
        } else if (m === M.pavement) {
          const a = sample(X * 144.896, Z * 144.896);
          r = g = slate[a];
          b = r * 0.947;
          factor *= 1 - lamp[cell + 1] * 0.0026;
        } else if (m === M.brick) {
          const row = V * 4.94,
            brick = U * 2.38 + 0.5 * (Math.floor(row) & 1);
          if (brick - Math.floor(brick) < 0.05 || row - Math.floor(row) < 0.076) factor *= 0.51;
        } else if (stone) factor *= 1 - rock[k + 2] * 0.00176 - rock[k + 3] * 0.00092;
        if (m === 24) {
          r = 168;
          g = 238;
          b = 255;
        } else if (m === 26) {
          r = 86;
          g = 21;
          b = 16;
        } else if (m === M.sun || m === M.cyan || m === M.ember || m === M.red) {
          const pulse = 0.92 + 0.079 * Math.sin(time * (m === M.red ? 15 : 4));
          r *= pulse;
          g *= pulse;
          b *= pulse;
        } else if (stone && portrait) {
          const key = Math.max(0, -nx * 0.693 + ny * 0.619 - nz * 0.441),
            bounce = Math.max(0, nx * 0.72 - ny * 0.46 - nz * 0.4);
          const rim = Math.max(0, nx * 0.481 + ny * 0.31 + nz * 0.82);
          r *= factor * (0.161 + 0.61 * key + 0.37 * bounce + 0.21 * rim);
          g *= factor * (0.197 + 0.74 * key + 0.23 * bounce + 0.43 * rim);
          b *= factor * (0.223 + 0.81 * key + 0.12 * bounce + 0.55 * rim);
        } else {
          const offset = sample(((X + nx * 0.085) * 512) / gardenSize, ((Z + nz * 0.085) * 512) / gardenDepth);
          const lit = Y > 1.89 ? 1 : shadow[offset + Math.max(0, Math.min(3, Math.round(Y / 0.58)))] / 255;
          const s = lit * Math.max(0, -nx * 0.357 + ny * 0.58 + nz * 0.737);
          const warmth = light * (0.53 + 0.61 * Math.max(0, ny));
          r *= factor * (0.165 + 0.39 * s + warmth);
          g *= factor * (0.286 + 0.68 * s + 0.477 * warmth);
          b *= factor * (0.396 + 0.98 * s + 0.144 * warmth);
          if (m === M.gold) {
            r += 80;
            g += 40;
            b += 6;
          }
        }
        const fog =
          portrait && stone
            ? 1
            : Math.exp(
                -d *
                  d *
                  (vx * vx + vy * vy + vz * vz) *
                  fogScale *
                  (0.66 + 0.58 * Math.exp(-Math.max(0, Y) * 1.6)),
              );
        pixels[j] = rgb(21 + (r - 21) * fog, 40 + (g - 40) * fog, 54 + (b - 54) * fog);
      }
    }
  }
  function render(next, c, width, height, time) {
    view = c;
    frame = next;
    const size = next.portrait ? 710000 : 187000;
    const ratio = Math.min(1, Math.sqrt(size / (width * height))) * (next.portrait ? 1 : quality.sample(time));
    const w = Math.max(1, Math.round(width * ratio)),
      h = Math.max(1, Math.round(height * ratio));
    if (W !== w || H !== h || !image) {
      canvas.width = W = w;
      canvas.height = H = h;
      image = ctx.createImageData(W, H);
      pixels = new Uint32Array(image.data.buffer);
      depth = new Float32Array(W * H);
      faces = new Uint32Array(W * H);
    }
    depth.fill(0);
    focusX = (0.5 * W) / c.tx;
    focusY = (0.5 * H) / c.ty;
    scene.paint(frame, view, draw);
    shade();
    ctx.putImageData(image, 0, 0);
  }
  return {
    render,
    reset: quality.reset,
    kind: 'software',
    dispose() {
      pixels = depth = faces = image = frame = view = null;
      xyz = new Float64Array(0);
      flags = new Uint8Array(0);
    },
  };
}
