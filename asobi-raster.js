// The fallback projects the very same indexed meshes and material atlases
// as WebGL. Inverse W is both our depth value and the correction for UVs.
// Buffer storage is reused on every frame. No per-face canvas paths or
// painter's sort (which put distant parts in front of the fingers).
const stride = 9,
  near = 0.03;
const encode = Float32Array.from({ length: 2049 }, (_, i) => {
  const t = i / 2048;
  return Math.min(1, t < 0.0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - 0.055);
});
function srgb(value) {
  return encode[Math.min(2048, Math.max(0, Math.round(value * 2048)))];
}
const buffers = new WeakMap();
function texture(map) {
  if (!map?.image) return null;
  const cached = buffers.get(map);
  if (cached?.version === map.version && cached?.source === map.image) return cached.image;
  // Match CanvasTexture.needsUpdate, including displays shared by two meshes.
  const { width, height } = map.image;
  const src = map.image.getContext('2d').getImageData(0, 0, width, height);
  // Read the original bytes without a second texture allocation. Canvas
  // returns aligned RGBA, but leave non-aligned subarrays on the byte path.
  const data = src.data;
  const packed = data.byteOffset % 4 ? null : new Uint32Array(data.buffer, data.byteOffset, width * height);
  const image = { data, packed, width, height };
  buffers.set(map, { source: map.image, version: map.version, image });
  return image;
}

// Cull entire triangles on the hidden side of the camera cutaway. Apply the
// transposed model matrix to the world plane once per batch. Leave triangles
// that straddle the cut intact, so the distant bays never have open seams.
function markCutaway(plane, model, position, mask) {
  const { x, y, z } = plane.normal;
  const e = model.elements;
  const a = x * e[0] + y * e[1] + z * e[2],
    b = x * e[4] + y * e[5] + z * e[6],
    c = x * e[8] + y * e[9] + z * e[10],
    d = x * e[12] + y * e[13] + z * e[14] + plane.constant;
  for (let i = 0; i < position.count; i++) {
    if (a * position.getX(i) + b * position.getY(i) + c * position.getZ(i) + d < 0) mask[i] |= 32;
  }
}

// Blend in object space before projection, clipping or normal transforms.
// Return the original attribute for held poses, and reuse scratch storage
// for transitions. The next instance still needs the unmodified base mesh.
function blendMorph(base, targets, weights, start, baseWeight, work) {
  if (!targets?.length) return base;
  let active = 0, last = 0;
  for (let t = 0; t < targets.length; t++) {
    if (!weights[start + t]) continue;
    active++;
    last = t;
  }
  if (!active && baseWeight === 1) return base;
  if (active === 1 && baseWeight === 0 && weights[start + last] === 1) return targets[last];

  const n = base.count;
  if (work.array.length < 3 * n) work.array = new Float32Array(3 * n);
  work.count = n;
  const dst = work.array;
  for (let i = 0, j = 0; i < n; i++) {
    dst[j++] = base.getX(i) * baseWeight;
    dst[j++] = base.getY(i) * baseWeight;
    dst[j++] = base.getZ(i) * baseWeight;
  }
  for (let t = 0; t < targets.length; t++) {
    const weight = weights[start + t];
    if (!weight) continue;
    const target = targets[t];
    for (let i = 0, j = 0; i < n; i++) {
      dst[j++] += target.getX(i) * weight;
      dst[j++] += target.getY(i) * weight;
      dst[j++] += target.getZ(i) * weight;
    }
  }
  return work;
}

// Repeated horizontal surfaces often cover the same viewport pixel with
// many long triangles. Pre-light a bounded number of tiles once per atlas.
const tiles = new WeakMap();
function tint(tex, r, g, b) {
  const key = (Math.round(r * 1023) << 20) | (Math.round(g * 1023) << 10) | Math.round(b * 1023);
  let cache = tiles.get(tex);
  if (!cache) {
    cache = new Map();
    tiles.set(tex, cache);
  }
  let pixels = cache.get(key);
  if (!pixels) {
    if (cache.size >= 6) return null;
    pixels = new Uint32Array(tex.length / 4);
    for (let i = 0; i < pixels.length; i++) {
      const k = 4 * i;
      pixels[i] =
        0xff000000 |
        Math.round(tex[k] * r) |
        (Math.round(tex[k + 1] * g) << 8) |
        (Math.round(tex[k + 2] * b) << 16);
    }
    cache.set(key, pixels);
  }
  return pixels;
}

export class MeshRaster {
  constructor(T, canvas, { alpha = false } = {}) {
    this.repeat = T.RepeatWrapping;
    this.front = T.FrontSide;
    this.back = T.BackSide;
    this.light = { x: -0.41, y: 0.81, z: -0.415, ambient: 0.54, strength: 0.52 };
    this.canvas = canvas;
    this.layered = alpha;
    this.ctx = canvas.getContext('2d', { alpha });
    if (!this.ctx) throw Error('Canvas unavailable');
    this.view = new T.Matrix4();
    this.frustum = new T.Frustum();
    this.model = new T.Matrix4();
    this.normal = new T.Matrix3();
    this.clip = new T.Matrix4();
    this.instance = new T.Matrix4();
    this.color = new T.Color();
    this.morphPosition = new T.BufferAttribute(new Float32Array(0), 3);
    this.morphNormal = new T.BufferAttribute(new Float32Array(0), 3);
    this.xyzuv = new Float32Array(0);
    this.stencil = new Int8Array(0);
    this.poly = new Int32Array(6);
    this.backgroundKey = '';
    this.sphere = new T.Sphere();
  }
  setPixelRatio() {}
  getPixelRatio() {
    return 1;
  }
  resizeSurface(w, h, k) {
    this.width = this.canvas.width = Math.max(1, Math.round(w * k));
    this.height = this.canvas.height = Math.max(1, Math.round(h * k));
    this.image = this.ctx.createImageData(this.width, this.height);
    this.pixels = this.image.data;
    this.rgb32 = new Uint32Array(this.pixels.buffer);
    this.depth = new Float32Array(this.width * this.height);
    this.staticPixels = this.staticDepth = null;
    this.backgroundKey = '';
  }

  // Cache surfaces contain both colour and inverse depth. The same occlusion
  // test then works for static scenery, animated figures and foreground props.
  project(scene, camera) {
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view);
  }
  background(scene, id = '') {
    const hex = scene.background.getHex();
    const key = id + ':' + hex + ':' + this.view.elements.join(',');
    if (key === this.backgroundKey) {
      this.pixels.set(this.staticPixels);
      this.depth.set(this.staticDepth);
      return false;
    }
    // A pass that is never saved must not become a cache hit.
    this.backgroundKey = '';
    this.pendingBackground = key;
    this.rgb32.fill(0xff000000 | ((hex & 255) << 16) | (hex & 65280) | (hex >> 16));
    this.depth.fill(0);
    return true;
  }
  saveBackground() {
    // Transparent foregrounds and one-shot renders need no second surface.
    this.staticPixels ??= new Uint8ClampedArray(this.pixels.length);
    this.staticDepth ??= new Float32Array(this.depth.length);
    this.staticPixels.set(this.pixels);
    this.staticDepth.set(this.depth);
    this.backgroundKey = this.pendingBackground;
  }
  object(o, m = o.material, group = null) {
    const light = this.light;
    const geo = o.geometry;
    // Printed panels use different inks on the edge, front and back.
    // Keep the shared geometry immutable, including its active draw range.
    if (Array.isArray(m)) {
      for (const part of geo.groups) {
        const ink = m[part.materialIndex];
        if (ink && ink.visible !== false) this.object(o, ink, part);
      }
      return;
    }
    if (!geo?.attributes.position || !m?.color || !m.opacity) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const count = o.isInstancedMesh ? o.count : 1;
    const map = texture(m.map);
    this.tex = map?.data;
    this.packedTexture = map?.packed;
    this.tw = map?.width || 0;
    this.th = map?.height || 0;
    this.loopU = m.map?.repeat.x || 1;
    this.loopV = m.map?.repeat.y || 1;
    this.wrapU = m.map?.wrapS === this.repeat;
    this.wrapV = m.map?.wrapT === this.repeat;
    this.textureAlpha = m.transparent;
    this.cut = m.alphaTest * 255;
    // Repeated tiles use a bounded pre-lit atlas. Clamp-to-edge panels can
    // have many wood tones on one texture, so shade the sampled pixels only.
    this.spanTexture =
      !this.textureAlpha &&
      !this.cut &&
      ((!this.wrapU && !this.wrapV && this.tw > 1 && this.th > 1) ||
        (this.wrapU && this.wrapV && this.tw === this.th && this.tw <= 512 && !(this.tw & (this.tw - 1))));
    this.alpha = m.opacity;
    this.zWrite = m.depthWrite;
    this.side = m.side;
    const { position: rest, uv, color, normal: restNormal } = geo.attributes;
    const image = o.morphTexture?.image;
    const weights = image?.data ?? o.morphTargetInfluences;
    const index = geo.index?.array,
      n = rest.count;
    const size = (n + 3) * stride;
    if (this.xyzuv.length < size) {
      this.xyzuv = new Float32Array(size);
      this.stencil = new Int8Array(n + 3);
    }
    const v = this.xyzuv,
      mask = this.stencil;
    const W = this.width * 0.5,
      H = this.height * 0.5;
    for (let k = 0; k < count; k++) {
      const world = this.model.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(k, this.instance);
        world.multiply(this.instance);
      }
      this.sphere.copy(geo.boundingSphere).applyMatrix4(world);
      if (!this.frustum.intersectsSphere(this.sphere)) continue;
      const c = this.color;
      if (o.instanceColor) {
        o.getColorAt(k, c);
        c.multiply(m.color);
      } else c.copy(m.color);
      let position = rest, normal = restNormal;
      if (weights?.length) {
        // InstancedMesh.setMorphAt stores [base, target0, ...] per row.
        // Plain Mesh stores just the targets and derives the base weight.
        const start = image ? k * image.width + 1 : 0;
        let base = image ? weights[start - 1] : 1;
        if (!image && !geo.morphTargetsRelative) {
          let total = 0;
          for (let t = 0; t < weights.length; t++) total += weights[t];
          base = 1 - total;
        }
        position = blendMorph(rest, geo.morphAttributes.position, weights, start, base, this.morphPosition);
        if (normal && !m.isMeshBasicMaterial)
          normal = blendMorph(restNormal, geo.morphAttributes.normal, weights, start, base, this.morphNormal);
      }
      const M = this.clip.multiplyMatrices(this.view, world).elements;
      const N = this.normal.getNormalMatrix(world).elements;
      for (let i = 0; i < n; i++) {
        const j = i * stride;
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        const d = x * M[3] + y * M[7] + z * M[11] + M[15];
        const nx = x * M[0] + y * M[4] + z * M[8] + M[12],
          ny = x * M[1] + y * M[5] + z * M[9] + M[13];
        // Store homogeneous screen coordinates for clipping.
        v[j] = (d + nx) * W;
        v[j + 1] = (d - ny) * H;
        v[j + 2] = d;
        mask[i] = (d < near ? 1 : 0) | (nx < -d ? 2 : nx > d ? 4 : 0) | (ny < -d ? 8 : ny > d ? 16 : 0);
        v[j + 3] = uv ? uv.getX(i) : 0;
        v[j + 4] = uv ? 1 - uv.getY(i) : 0;
        let level = 1;
        if (normal && !m.isMeshBasicMaterial) {
          const a = normal.getX(i),
            b = normal.getY(i),
            d = normal.getZ(i);
          const i0 = N[0] * a + N[3] * b + N[6] * d,
            i1 = N[1] * a + N[4] * b + N[7] * d,
            i2 = N[2] * a + N[5] * b + N[8] * d;
          const nl = Math.sqrt(i0 * i0 + i1 * i1 + i2 * i2) || 1;
          level = light.ambient + light.strength * Math.max(0, (light.x * i0 + light.y * i1 + light.z * i2) / nl);
        }
        v[j + 5] = srgb(level * c.r * (color ? color.getX(i) : 1));
        v[j + 6] = srgb(level * c.g * (color ? color.getY(i) : 1));
        v[j + 7] = srgb(level * c.b * (color ? color.getZ(i) : 1));
        v[j + 8] = d >= near ? 1 / d : 0;
      }
      if (m.clippingPlanes?.length === 1) markCutaway(m.clippingPlanes[0], world, position, mask);
      const range = geo.drawRange;
      const start = group ? Math.max(group.start, range.start) : range.start;
      const end = Math.min(
        range.start + range.count,
        index?.length ?? n,
        group ? group.start + group.count : Infinity,
      );
      for (let i = start; i + 2 < end; i += 3) {
        const a = index ? index[i] : i,
          b = index ? index[i + 1] : i + 1,
          c = index ? index[i + 2] : i + 2;
        if (mask[a] & mask[b] & mask[c]) continue;
        if ((mask[a] | mask[b] | mask[c]) & 1) this.intersect(a, b, c, n);
        else this.raster(a * stride, b * stride, c * stride);
      }
    }
  }
  intersect(a, b, c, n) {
    const v = this.xyzuv,
      list = this.poly;
    let size = 0,
      prev = c * stride;
    for (let k = 0; k < 3; k++) {
      const next = (k === 0 ? a : k === 1 ? b : c) * stride;
      const l = v[prev + 2],
        r = v[next + 2];
      if (l < near !== r < near) {
        const t = (near - l) / (r - l),
          out = n++ * stride;
        for (let j = 0; j < 8; j++) v[out + j] = v[prev + j] + t * (v[next + j] - v[prev + j]);
        v[out + 8] = 1 / near;
        list[size++] = out;
      }
      if (r >= near) list[size++] = next;
      prev = next;
    }
    for (let j = 2; j < size; j++) this.raster(list[0], list[j - 1], list[j]);
  }
  raster(a, b, c) {
    const v = this.xyzuv,
      wa = v[a + 8],
      wb = v[b + 8],
      wc = v[c + 8];
    const ax = v[a] * wa,
      ay = v[a + 1] * wa,
      bx = v[b] * wb,
      by = v[b + 1] * wb,
      cx = v[c] * wc,
      cy = v[c + 1] * wc;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (
      (this.side === this.front && area >= 0) ||
      (this.side === this.back && area <= 0) ||
      Math.abs(area) < 0.003
    )
      return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      x1 = Math.min(this.width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      y1 = Math.min(this.height - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    if (x1 < x0 || y1 < y0) return;
    const dxB = (cy - ay) / area,
      dxC = (ay - by) / area,
      dyB = (ax - cx) / area,
      dyC = (bx - ax) / area;
    const tex = this.tex,
      depth = this.depth,
      out = this.pixels,
      opacity = this.alpha;

    const size = (x1 - x0) * (y1 - y0);
    if (
      size > 192 &&
      (((!tex || this.spanTexture) && opacity === 1 && this.zWrite) ||
        (!tex && opacity < 1 && !this.zWrite && !this.layered))
    ) {
      const flat =
        v[a + 5] === v[b + 5] &&
        v[a + 5] === v[c + 5] &&
        v[a + 6] === v[b + 6] &&
        v[a + 6] === v[c + 6] &&
        v[a + 7] === v[b + 7] &&
        v[a + 7] === v[c + 7];
      if (!flat && !tex && opacity === 1 && size > 512) {
        this.flatSpan(x0, x1, y0, y1, ax, ay, dxB, dxC, dyB, dyC, a, b, c, null, null);
        return;
      }
      if (flat) {
        const color =
          (0xff000000 |
            Math.round(255 * v[a + 5]) |
            (Math.round(255 * v[a + 6]) << 8) |
            (Math.round(255 * v[a + 7]) << 16)) >>>
          0;
        const tile = tex && (this.wrapU ? tint(tex, v[a + 5], v[a + 6], v[a + 7]) : tex);
        if (!tex || tile) {
          this.flatSpan(x0, x1, y0, y1, ax, ay, dxB, dxC, dyB, dyC, a, b, c, color, tile);
          return;
        }
      }
    }
    // Shared edges of a transparent sheet belong to just one triangle.
    // The other triangle must not wind up blending the same pixel again.
    const edge = this.layered && !this.zWrite;
    const skipA = edge && (by < cy || (by === cy && bx > cx)) === area > 0;
    const skipB = edge && (cy < ay || (cy === ay && cx > ax)) === area > 0;
    const skipC = edge && (ay < by || (ay === by && ax > bx)) === area > 0;
    for (let y = y0; y <= y1; y++) {
      let u = dxB * (x0 + 0.5 - ax) + dyB * (y + 0.5 - ay);
      let w = dxC * (x0 + 0.5 - ax) + dyC * (y + 0.5 - ay);
      let index = y * this.width + x0;
      for (let x = x0; x <= x1; x++, index++, u += dxB, w += dxC) {
        const t = 1 - u - w;
        if (t < -0.000001 || u < -0.000001 || w < -0.000001) continue;
        if (edge && ((skipA && t <= 1e-6) || (skipB && u <= 1e-6) || (skipC && w <= 1e-6))) continue;
        const d = t * wa + u * wb + w * wc;
        if (d <= depth[index]) continue;
        let alpha = opacity;
        let r = 255,
          g = 255,
          blue = 255;
        if (tex) {
          const k = ((t * wa * v[a + 3] + u * wb * v[b + 3] + w * wc * v[c + 3]) * this.loopU) / d;
          const l = ((t * wa * v[a + 4] + u * wb * v[b + 4] + w * wc * v[c + 4]) * this.loopV) / d;
          const col = Math.min(
            this.tw - 1,
            Math.max(0, Math.floor((this.wrapU ? k - Math.floor(k) : k) * this.tw)),
          );
          const row = Math.min(
            this.th - 1,
            Math.max(0, Math.floor((this.wrapV ? l - Math.floor(l) : l) * this.th)),
          );
          const pos = (row * this.tw + col) * 4;
          if (tex[pos + 3] < this.cut) continue;
          if (this.textureAlpha) alpha *= tex[pos + 3] / 255;
          r = tex[pos];
          g = tex[pos + 1];
          blue = tex[pos + 2];
        }
        const i = index * 4;
        // ImageData stores straight colour. Normalise source-over on
        // transparent pixels to avoid black fringes on page backgrounds.
        if (this.layered) {
          const coverage = alpha + (1 - alpha) * (out[i + 3] / 255);
          out[i + 3] = coverage * 255;
          if (coverage > 0) alpha /= coverage;
        }
        out[i] = alpha * r * (t * v[a + 5] + u * v[b + 5] + w * v[c + 5]) + (1 - alpha) * out[i];
        out[i + 1] = alpha * g * (t * v[a + 6] + u * v[b + 6] + w * v[c + 6]) + (1 - alpha) * out[i + 1];
        out[i + 2] = alpha * blue * (t * v[a + 7] + u * v[b + 7] + w * v[c + 7]) + (1 - alpha) * out[i + 2];
        if (this.zWrite) depth[index] = d;
      }
    }
  }

  // Walls and floors have large areas of a single colour. Shade them once.
  // Intersect three half-planes with the current pixel row so long, skinny
  // triangles only visit the pixels inside. Keep depth per pixel for props.
  flatSpan(x0, x1, y0, y1, ax, ay, dxB, dxC, dyB, dyC, a, b, c, color, tile) {
    const packed = this.rgb32,
      depth = this.depth;
    const v = this.xyzuv,
      wa = v[a + 8],
      wb = v[b + 8],
      wc = v[c + 8];
    const dxA = -dxB - dxC,
      step = dxA * wa + dxB * wb + dxC * wc;
    const size = this.tw,
      mask = size - 1;
    const unlit = tile && !this.wrapU && v[a + 5] === 1 && v[a + 6] === 1 && v[a + 7] === 1 && this.packedTexture;
    let ua, ub, uc, va, vb, vc, du, dv;
    // UV / W and 1 / W vary linearly along a span. Divide at the sample,
    // including on steep surfaces where affine coordinates would slide.
    if (tile) {
      const width = size * this.loopU,
        height = this.th * this.loopV;
      ua = v[a + 3] * wa * width;
      ub = v[b + 3] * wb * width;
      uc = v[c + 3] * wc * width;
      va = v[a + 4] * wa * height;
      vb = v[b + 4] * wb * height;
      vc = v[c + 4] * wc * height;
      du = ua * dxA + ub * dxB + uc * dxC;
      dv = va * dxA + vb * dxB + vc * dxC;
    }
    const invA = -1 / dxA,
      invB = -1 / dxB,
      invC = -1 / dxC;
    for (let y = y0; y <= y1; y++) {
      const u = dxB * (x0 + 0.5 - ax) + dyB * (y + 0.5 - ay);
      const w = dxC * (x0 + 0.5 - ax) + dyC * (y + 0.5 - ay);
      const t = 1 - u - w;
      let lo = 0,
        hi = x1 - x0;
      const ka = (t + 0.000001) * invA,
        kb = (u + 0.000001) * invB,
        kc = (w + 0.000001) * invC;
      if (dxA > 0) lo = Math.max(lo, ka);
      else if (dxA < 0) hi = Math.min(hi, ka);
      else if (t < -0.000001) continue;
      if (dxB > 0) lo = Math.max(lo, kb);
      else if (dxB < 0) hi = Math.min(hi, kb);
      else if (u < -0.000001) continue;
      if (dxC > 0) lo = Math.max(lo, kc);
      else if (dxC < 0) hi = Math.min(hi, kc);
      else if (w < -0.000001) continue;
      lo = Math.ceil(lo);
      if (hi < lo) continue;
      let d = t * wa + u * wb + w * wc + step * lo;
      const base = y * this.width + x0,
        end = base + Math.floor(hi);
      if (tile) {
        let k = t * ua + u * ub + w * uc + lo * du;
        let l = t * va + u * vb + w * vc + lo * dv;
        if (unlit) {
          // A fully lit, opaque material needs exactly the stored RGB.
          // Ignore source alpha, like the opaque per-channel shader.
          const last = this.th - 1;
          for (let i = base + lo; i <= end; i++, d += step, k += du, l += dv) {
            if (d <= depth[i]) continue;
            const s = 1 / d;
            const col = Math.min(mask, Math.max(0, Math.floor(k * s)));
            const row = Math.min(last, Math.max(0, Math.floor(l * s)));
            packed[i] = unlit[row * size + col] | 0xff000000;
            depth[i] = d;
          }
          continue;
        }
        if (!this.wrapU) {
          const last = this.th - 1,
            pixels = this.pixels;
          const r = v[a + 5],
            g = v[a + 6],
            blue = v[a + 7];
          for (let i = base + lo; i <= end; i++, d += step, k += du, l += dv) {
            if (d <= depth[i]) continue;
            const s = 1 / d;
            const col = Math.min(mask, Math.max(0, Math.floor(k * s)));
            const row = Math.min(last, Math.max(0, Math.floor(l * s)));
            const src = (row * size + col) * 4,
              dest = i * 4;
            pixels[dest] = tile[src] * r;
            pixels[dest + 1] = tile[src + 1] * g;
            pixels[dest + 2] = tile[src + 2] * blue;
            pixels[dest + 3] = 255;
            depth[i] = d;
          }
          continue;
        }
        for (let i = base + lo; i <= end; i++, d += step, k += du, l += dv) {
          if (d <= depth[i]) continue;
          const s = 1 / d;
          const col = Math.floor(k * s) & mask;
          const row = Math.floor(l * s) & mask;
          packed[i] = tile[row * size + col];
          depth[i] = d;
        }
        continue;
      }
      if (color === null) {
        // A long curved rail can project to a diagonal a pixel wide.
        // Interpolate its three vertex colours over the covered span only.
        const pixels = this.pixels;
        let p = u + lo * dxB,
          q = w + lo * dxC;
        for (let i = base + lo; i <= end; i++, d += step, p += dxB, q += dxC) {
          if (d <= depth[i]) continue;
          const s = 1 - p - q;
          const k = i * 4;
          pixels[k] = 255 * (s * v[a + 5] + p * v[b + 5] + q * v[c + 5]);
          pixels[k + 1] = 255 * (s * v[a + 6] + p * v[b + 6] + q * v[c + 6]);
          pixels[k + 2] = 255 * (s * v[a + 7] + p * v[b + 7] + q * v[c + 7]);
          pixels[k + 3] = 255;
          depth[i] = d;
        }
        continue;
      }
      if (!this.zWrite) {
        // A cutaway wall or ceiling is always drawn after opaque objects.
        const pixels = this.pixels,
          mix = 1 - this.alpha;
        const red = 255 * this.alpha * v[a + 5],
          green = 255 * this.alpha * v[a + 6],
          blue = 255 * this.alpha * v[a + 7];
        for (let i = base + lo; i <= end; i++, d += step) {
          if (d <= depth[i]) continue;
          const dest = i * 4;
          pixels[dest] = red + mix * pixels[dest];
          pixels[dest + 1] = green + mix * pixels[dest + 1];
          pixels[dest + 2] = blue + mix * pixels[dest + 2];
        }
        continue;
      }
      for (let i = base + lo; i <= end; i++, d += step) {
        if (d > depth[i]) {
          packed[i] = color;
          depth[i] = d;
        }
      }
    }
  }
}
