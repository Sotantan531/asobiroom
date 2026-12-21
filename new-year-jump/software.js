// Canvas fallback for a missing or lost WebGL 2 context. Use the original
// articulated costumes, props and particle transforms, including the off-axis
// projection that leaves room for the clock and the phone controls.
import { MeshRaster } from '../asobi-raster.js?v=1';

function smooth(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// The moon set's globe normally uses a custom fragment shader. Sample its
// coastline, weather and atmospheric rim once, in normal space.
function earth(T) {
  const geo = new T.SphereGeometry(3.18, 128, 80);
  const normal = geo.attributes.normal;
  const color = new T.BufferAttribute(new Float32Array(normal.count * 3), 3);
  const { sin, cos, pow } = Math;
  for (let i = 0; i < normal.count; i++) {
    const x = normal.getX(i),
      y = normal.getY(i),
      z = normal.getZ(i);
    const coast =
      sin(8 * x + 2 * y) +
      cos(8 * y - 5 * z) +
      0.67 * sin(11 * y + 5 * x + z) +
      0.32 * sin(22 * z) +
      0.12 * cos(54 * x + 19 * y);
    const t = y + 0.095 * sin(3 * x + 2 * z) + 0.029 * sin(11 * z + 2 * y);
    const cloud = sin(27 * t + 1.6 * sin(5 * x) + 1.4 * z) + 0.25 * sin(47 * z + 9 * y + 0.6 * sin(56 * y));
    const bands = 0.52 + 0.27 * cos(6 * x + 7 * y) + 0.22 * cos(9 * z - 4 * y);
    const cover = Math.max(smooth(0.83, 0.92, Math.abs(y)), bands * smooth(0.66, 1.07, cloud));
    const sun = 0.08 + 0.97 * smooth(-0.25, 0.48, -0.414 * x + 0.703 * y + 0.579 * z);
    const edge = pow(1 - Math.max(0, 0.31 * x + 0.12 * y + 0.943 * z), 3.1);
    const land = smooth(0.74, 0.8, coast);
    const shade = (water, ground, ice, rim) =>
      ((water + (ground - water) * land) * (1 - cover) + ice * cover) * sun * (1 - edge) + edge * rim;
    color.setXYZ(i, shade(0.015, 0.06, 0.88, 0.33), shade(0.133, 0.4, 0.94, 0.79), shade(0.51, 0.28, 1, 1));
  }
  geo.setAttribute('color', color);
  return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }));
}
export class SoftwareTheatre extends MeshRaster {
  constructor(T, canvas, stage, effects) {
    super(T, canvas);
    this.T = T;
    this.stage = stage;
    this.effects = effects;
    this.point = new T.Vector3();
    this.position = new T.Vector4();
    this.viewModel = new T.Matrix4();
    this.sun = new T.Vector3();
    this.light.ambient = 0.38;
    this.light.strength = 0.95;
    this.lamps = [];
    this.shadow = new MeshRaster(T, document.createElement('canvas'));
    this.shadow.resizeSurface(128, 128, 1);
  }
  setSize(w, h) {
    const k = Math.min(devicePixelRatio, 1.6, 1280 / w, 1100 / h, Math.sqrt(820000 / (w * h)));
    if (Math.round(w * k) !== this.width || Math.round(h * k) !== this.height) this.resizeSurface(w, h, k);
  }
  focus({ x, y }, zoom, hold) {
    // Keep the camera nodal point fixed on the CPU path. Optical zoom about
    // the off-axis principal point preserves perspective and lets the animated
    // figure use the exact same depth buffer as the set.
    this.canvas.style.transformOrigin = x * 100 + '% ' + y * 100 + '%';
    this.canvas.style.transform = zoom ? 'scale(' + 1 / (1 - zoom) + ')' : '';
    this.hold = hold;
  }
  render(scene, camera) {
    this.project(scene, camera);
    const { stage, effects } = this;
    // The countdown and jump use a clean plate. At midnight the figures
    // hold their exact poses and we can reuse that same storage for them.
    if (this.photo && this.photo !== stage.poseKey) this.backgroundKey = '';
    if (this.background(scene, stage.set.id)) {
      this.photo = null;
      this.shaded = new Uint32Array(this.pixels.buffer);
      this.guestShadows = null;
      this.sun.copy(stage.key.position).normalize();
      const { x, y, z } = this.sun;
      Object.assign(this.light, { x, y, z });
      this.lamps.length = 0;
      stage.set.traverseVisible((o) => {
        if (o.isPoints) this.points(o, camera);
        else if (o.isMesh && !o.parent.userData.joint) {
          if (o.geometry.attributes.offset) this.lamps.push(o);
          else if (o.userData.globe) {
            this.earth ??= earth(this.T);
            this.earth.matrixWorld.copy(o.matrixWorld);
            this.object(this.earth);
          } else this.object(o);
        }
      });
      if (scene.fog) this.haze(scene.fog);
      for (const lamp of this.lamps) this.points(lamp, camera);
      if (!this.hold) this.saveBackground();
    }
    if (!this.photo) {
      // The guests keep both feet planted until the cheer. Their breathing
      // still animates, but their floor shadows can be reused until takeoff.
      if (stage.guests.length) {
        const saved = this.guestShadows;
        if (saved && !this.hold) {
          for (let i = 0; i < saved.length; i += 2) this.shaded[saved[i]] = saved[i + 1];
        } else {
          const changes = this.hold ? null : [];
          for (const actor of stage.guests) this.footlight(camera, actor, actor.floor, changes);
          if (changes) this.guestShadows = Uint32Array.from(changes);
        }
      }
      this.footlight(camera, stage.player, stage.ground);
      const draw = (o) => {
        if (o.isMesh) this.object(o);
      };
      for (const actor of stage.guests) actor.root.traverseVisible(draw);
      stage.player.root.traverseVisible(draw);
      if (this.hold) {
        this.saveBackground();
        this.photo = stage.poseKey;
      }
    }
    effects.group.traverseVisible((o) => {
      if (o.isMesh) this.object(o);
      if (o.isPoints) this.points(o, camera);
    });
    this.ctx.putImageData(this.image, 0, 0);
  }
  haze(fog) {
    const hex = fog.color.getHex(),
      r = hex >> 16,
      g = (hex >> 8) & 255,
      b = hex & 255;
    const p = this.pixels,
      d = this.depth,
      limit = fog.density * 5;
    for (let i = 0; i < d.length; i++) {
      if (!d[i] || d[i] > limit) continue;
      const k = i * 4;
      // A smooth rolloff from the near plane into the blue evening sky.
      const v = fog.density / d[i] - 0.2;
      const weight = (v * v) / (1 + v * v);
      p[k] += (r - p[k]) * weight;
      p[k + 1] += (g - p[k + 1]) * weight;
      p[k + 2] += (b - p[k + 2]) * weight;
    }
  }
  points(o, camera) {
    const { position, offset, color } = o.geometry.attributes;
    const model = this.viewModel.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
    const W = this.width * 0.5,
      H = this.height * 0.5;
    const { material } = o;
    for (let i = 0; i < position.count; i += offset ? 6 : 1) {
      const p = this.position.set(position.getX(i), position.getY(i), position.getZ(i), 1).applyMatrix4(model);
      if (offset) p.z += 0.32;
      p.applyMatrix4(camera.projectionMatrix);
      if (p.w <= 0 || Math.abs(p.z) > p.w) continue;
      const d = 1 / p.w,
        x = W * (1 + p.x * d),
        y = H * (1 - p.y * d);
      if (offset) {
        this.dot(x, y, d, offset.getZ(i) * camera.projectionMatrix.elements[5] * H * d, 0xff8724, 0.45, true);
      } else {
        const hex = (color ? this.color.fromBufferAttribute(color, i) : material.color).getHex();
        this.dot(x, y, d, Math.max(0.76, material.size * H * d * 0.69), hex, material.opacity, false);
      }
    }
  }
  dot(x, y, d, r, hex, opacity, glow) {
    const w = this.width,
      x0 = Math.max(0, Math.floor(x - r)),
      x1 = Math.min(w, Math.ceil(x + r));
    const y0 = Math.max(0, Math.floor(y - r)),
      y1 = Math.min(this.height, Math.ceil(y + r));
    const red = hex >> 16,
      green = (hex >> 8) & 255,
      blue = hex & 255;
    const p = this.pixels;
    for (let py = y0; py < y1; py++) {
      const dy = (py + 0.5 - y) / r;
      for (let px = x0; px < x1; px++) {
        const i = py * w + px;
        if (d < this.depth[i]) continue;
        const dx = (px + 0.5 - x) / r,
          q = dx * dx + dy * dy;
        if (q >= 1) continue;
        const falloff = glow ? 1 - smooth(0.01, 1, Math.sqrt(q)) : 1 - smooth(0.43, 1, q);
        const alpha = opacity * (glow ? falloff * falloff : falloff),
          k = i * 4;
        const base = glow ? 1 : 1 - alpha;
        p[k] = p[k] * base + alpha * red;
        p[k + 1] = p[k + 1] * base + alpha * green;
        p[k + 2] = p[k + 2] * base + alpha * blue;
      }
    }
  }
  footlight(camera, actor, floor, changes) {
    const { spot } = this.effects,
      point = this.point,
      root = actor.root;
    const ground = floor + 0.008,
      w = this.width,
      h = this.height;
    const { position: eye, matrixWorld, projectionMatrix } = camera;
    const P = projectionMatrix.elements,
      M = matrixWorld.elements;
    const x = root.position.x,
      z = root.position.z;
    const cx = x + 0.75,
      cz = z - 1.1;
    // A four-metre patch under the actor, projected along the key light.
    // Reuse one small orthographic silhouette for all costumes.
    let left = w,
      right = 0,
      top = h,
      bottom = 0;
    for (const u of [cx - 2, cx + 2])
      for (const v of [cz - 2, cz + 2]) {
        point.set(u, ground, v).project(camera);
        left = Math.min(left, (1 + point.x) * w * 0.5);
        right = Math.max(right, (1 + point.x) * w * 0.5);
        top = Math.min(top, (1 - point.y) * h * 0.5);
        bottom = Math.max(bottom, (1 - point.y) * h * 0.5);
      }
    const x0 = Math.max(0, Math.floor(left)),
      x1 = Math.min(w, Math.ceil(right));
    if (x0 >= x1 || bottom < 0 || top >= h) return;
    const { shadow, sun } = this,
      L = sun.x / sun.y,
      K = sun.z / sun.y;
    // prettier-ignore
    shadow.view.set(
      .5, -L*.5, 0, (L*ground-cx)*.5,
      0, K*.5, -.5, (cz-K*ground)*.5,
      0, -.5, 0, .5+ground*.5,
      0, 0, 0, 1
    );
    shadow.frustum.setFromProjectionMatrix(shadow.view);
    const mask = shadow.depth;
    mask.fill(0);
    root.traverseVisible((o) => {
      if (o.isMesh) shadow.object(o);
    });
    const main = actor === this.stage.player;
    const rx = main ? spot.scale.x * 0.5 : 0.47,
      rz = main ? spot.scale.y * 0.5 : 0.32;
    const density = main ? spot.material.uniforms.density.value : 0.4 - 0.63 * (root.position.y - floor);
    const p = this.pixels;
    for (let py = Math.max(0, Math.floor(top)); py < Math.min(h, bottom); py++) {
      const ny = (1 - (2 * (py + 0.5)) / h + P[9]) / P[5];
      // The camera keeps Y vertical so the plane depth is constant on a row.
      const t = (ground - eye.y) / (M[5] * ny - M[9]);
      const dx = (2 * t * M[0]) / (w * P[0]),
        dz = (2 * t * M[2]) / (w * P[0]);
      const nx = ((2 * (x0 + 0.5)) / w - 1 + P[8]) / P[0];
      let wx = eye.x + t * (M[0] * nx + M[4] * ny - M[8]);
      let wz = eye.z + t * (M[2] * nx + M[6] * ny - M[10]);
      for (let px = x0; px < x1; px++, wx += dx, wz += dz) {
        const i = py * w + px;
        if (this.depth[i] > 1 / t || this.depth[i] < 1 / (t + 0.21)) continue;
        const u = (wx - cx) * 32 + 63.5,
          v = (wz - cz) * 32 + 63.5;
        if (u < 0 || v < 0 || u >= 127 || v >= 127) continue;
        const l = Math.floor(u),
          m = Math.floor(v),
          k = l + 128 * m;
        const a = u - l,
          b = v - m;
        const cast =
          (1 - b) * ((1 - a) * mask[k] + a * mask[k + 1]) + b * ((1 - a) * mask[k + 128] + a * mask[k + 129]);
        const ex = (wx - x) / rx,
          ez = (wz - z - spot.position.z) / rz;
        const q = ex * ex + ez * ez;
        if (q >= 1 && !cast) continue;
        const base = q >= 1 ? 0 : density * (1 - smooth(0.1, 1, Math.sqrt(q)));
        const weight = base + 0.38 * cast * (1 - base),
          j = i * 4;
        p[j] += (22 - p[j]) * weight;
        p[j + 1] += (12 - p[j + 1]) * weight;
        p[j + 2] += (41 - p[j + 2]) * weight;
        if (changes) changes.push(i, this.shaded[i]);
      }
    }
  }
}
