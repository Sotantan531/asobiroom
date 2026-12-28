import { MeshRaster } from '../asobi-raster.js?v=stadium1228a';
// Project the actual Three scene, including the hand and the sweet spot.
// No parallel pitch clock or camera interpolation on the compatibility path.
export class FieldView extends MeshRaster {
  constructor(T, canvas, scene, camera) {
    super(T, canvas);
    this.T = T;
    this.scene = scene;
    this.camera = camera;
    this.stands = new WeakMap();
    this.alphaMeshes = [];
    this.point = new T.Vector4();
  }
  resize(w, h, r) {
    const k = Math.min(r, 1280 / w, 1150 / h, Math.sqrt((this.reduced?320000:750000) / (w * h)));
    this.ratio = k;
    if (this.width !== Math.round(w * k) || this.height !== Math.round(h * k)) this.resizeSurface(w, h, k);
  }
  dispose() {
    this.canvas.width = this.canvas.height = 1;
    skies.length = 0;
  }
  // Use the gallery shader's clock. Only the CPU copy of each instance
  // changes, so a WebGL restore always sees the original sitting pose.
  crowd(people) {
    const t = people.userData.surge?.value;
    if (!Number.isFinite(t) || t <= 0 || t >= 4) return people;
    let group = this.stands.get(people);
    if (!group) {
      group = new this.T.InstancedMesh(people.geometry, people.material, people.count);
      group.instanceColor = people.instanceColor;
      group.matrixWorld.copy(people.matrixWorld);
      this.stands.set(people, group);
    }
    const data = group.instanceMatrix.array,
      rest = people.instanceMatrix.array;
    data.set(rest.subarray(0, data.length));
    const smooth = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
    for (let i = 0; i < data.length; i += 16) {
      const tick = t - Math.abs(data[i + 12]) * 0.008;
      if (tick <= 0 || tick >= 3) continue;
      const up = smooth(tick / 0.24) * (1 - smooth((tick - 1.6) / 1.3));
      data[i + 5] *= 1 + up * (0.29 + 0.1 * Math.sin(tick * 13 + data[i + 14]));
    }
    return group;
  }
  pointAt(x, y, z) {
    const p = this.point.set(x, y, z, 1).applyMatrix4(this.view);
    if (p.w < 0.16 || p.z < -p.w || p.z > p.w) return null;
    p.x = (p.x / p.w + 1) * 0.5 * this.width;
    p.y = (1 - p.y / p.w) * 0.5 * this.height;
    return p;
  }
  visible(p) {
    if (!p || p.x < 0 || p.y < 0 || p.x >= this.width || p.y >= this.height) return false;
    const d = this.depth[Math.floor(p.y) * this.width + Math.floor(p.x)];
    return d * (p.w - 0.085) <= 1;
  }
  // Feed the same world-space spark pool and lifetimes to both renderers.
  sparks(pool) {
    if (!pool.visible) return;
    const { position, color, size, alpha } = pool.geometry.attributes;
    const { pixels, width, height } = this;
    for (let i = 0; i < position.count; i++) {
      const a = alpha.getX(i);
      if (!a) continue;
      const p = this.pointAt(position.getX(i), position.getY(i), position.getZ(i));
      if (!this.visible(p)) continue;
      const r = Math.min(24, Math.max(1.2, (size.getX(i) * 110) / Math.max(1, p.w)));
      const x0 = Math.max(0, Math.floor(p.x - r)),
        x1 = Math.min(width, Math.ceil(p.x + r));
      const y0 = Math.max(0, Math.floor(p.y - r)),
        y1 = Math.min(height, Math.ceil(p.y + r));
      const red = 255 * a * color.getX(i),
        green = 255 * a * color.getY(i),
        blue = 255 * a * color.getZ(i);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const dx = x + 0.5 - p.x,
            dy = y + 0.5 - p.y;
          const f = 1 - (dx * dx + dy * dy) / (r * r);
          if (f <= 0) continue;
          const k = (y * width + x) * 4;
          pixels[k] += f * f * red;
          pixels[k + 1] += f * f * green;
          pixels[k + 2] += f * f * blue;
        }
    }
  }
  trail(ball, { ribbon, shock, halo }) {
    const c = this.ctx,
      scale = this.camera.projectionMatrix.elements[5] * this.height * 0.5;
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (ribbon.visible) {
      const { position } = ribbon.geometry.attributes;
      const length = ribbon.geometry.drawRange.count / 6;
      const { color, opacity } = ribbon.material.uniforms;
      c.strokeStyle = color.value.getStyle();
      c.lineCap = 'round';
      let last = false,
        x,
        y;
      for (let i = 0; i <= length; i++) {
        const a = i * 6,
          v = position.array;
        const p = this.pointAt((v[a] + v[a + 3]) * 0.5, (v[a + 1] + v[a + 4]) * 0.5, (v[a + 2] + v[a + 5]) * 0.5);
        if (!p) {
          last = false;
          continue;
        }
        if (last) {
          const strength = 1 - i / (position.count / 2);
          const w = (Math.hypot(v[a] - v[a + 3], v[a + 1] - v[a + 4], v[a + 2] - v[a + 5]) * scale) / p.w;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(p.x, p.y);
          c.lineWidth = Math.max(1, w * 0.66);
          c.globalAlpha = 0.093 * strength * opacity.value;
          c.stroke();
          c.globalAlpha = 0.5 * strength * opacity.value;
          c.lineWidth = Math.max(1, w * 0.21);
          c.stroke();
        }
        last = true;
        x = p.x;
        y = p.y;
      }
    }
    if (shock.visible) {
      const u = shock.material.uniforms;
      const w = shock.position,
        p = this.pointAt(w.x, w.y, w.z);
      if (p) {
        const r = ((shock.scale.x * scale) / p.w) * 0.375;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, Math.PI * 2);
        c.strokeStyle = u.color.value.getStyle();
        c.lineWidth = Math.max(1, r * 0.062);
        c.globalAlpha = 1 - u.age.value;
        c.stroke();
      }
    }
    if (ball.visible) {
      const b = ball.position,
        p = this.pointAt(b.x, b.y, b.z);
      if (this.visible(p)) {
        const r = (scale * 0.075) / p.w;
        if (halo.visible) {
          const a = Math.max(r * 4, 4 * this.ratio);
          c.globalAlpha = halo.material.opacity * 0.65;
          c.drawImage(halo.material.map.image, p.x - a, p.y - a, 2 * a, 2 * a);
        }
        // Keep a distant pitch at least as readable as the original dot.
        const min = 3 * this.ratio;
        if (r < min) {
          c.globalCompositeOperation = 'source-over';
          c.globalAlpha = 1;
          c.fillStyle = ball.material.color.getStyle();
          c.strokeStyle = '#192342';
          c.lineWidth = 1.2 * this.ratio;
          c.beginPath();
          c.arc(p.x, p.y, min, 0, Math.PI * 2);
          c.stroke();
          c.fill();
        }
      }
    }
    c.restore();
  }
  draw(park, team, layers) {
    const { scene, camera } = this;

    this.project(scene, camera);

    // A fixed home-run camera can still see the crowd rise and settle.
    const age = park.crowdAge.value;
    const key = age > 0 && age < 4 ? park.group.id + '/' + age : park.group.id;
    const resting=team.resting;
    if (this.background(scene, resting ? key + '/ready' : key)) {
      this.light =
        park.lamps ? {x:-.48,y:.72,z:.50,ambient:.68,strength:.85} : park.id === 'bay'
          ? { x: 0.59, y: 0.74, z: 0.32, ambient: 0.88, strength: 0.55 }
          : { x: -0.46, y: 0.79, z: 0.39, ambient: 0.97, strength: 0.58 };
      let sky;
      park.group.traverseVisible((o) => {
        if (!o.isMesh) return;
        if (o.material.uniforms?.noiseTex) sky = o;
        else if (o !== park.scorePanel) this.object(o.userData.surge ? this.crowd(o) : o);
      });
      if (sky) drawSky(this, camera, sky);
      if(resting){
        this.light = { x: -0.41, y: 0.65, z: 0.64, ambient: 0.68, strength: 0.96 };
        for(const mesh of resting)if(mesh.visible)this.object(mesh);
      }
      this.saveBackground();
    }
    // Keep the live scoreboard out of the cached plate.
    this.object(park.scorePanel);

    this.light = { x: -0.41, y: 0.65, z: 0.64, ambient: 0.68, strength: 0.96 };
    const transparent = this.alphaMeshes;
    transparent.length = 0;
    const draw = (o) => {
      if (!o.isMesh || !o.material.color) return;
      if (o.material.transparent) transparent.push(o);
      else this.object(o);
    };
    for (const k of scene.children) if (k !== park.group && !resting?.includes(k)) k.traverseVisible(draw);

    for (const m of transparent) this.object(m);

    this.sparks(layers.points);
    this.ctx.putImageData(this.image, 0, 0);
    this.trail(team.ball, layers);
  }
}

// Cache the shader's directional colours along the four faces of a box.
// Only pixels still open to the sky need to project a ray. The sunset and
// daytime parks share one deterministic noise table and differ in lighting.
const size = 512,
  rows = 264,
  skies = [];
function cloudLayer(source) {
  const uniforms = source.material.uniforms;
  const sunset = uniforms.sunset.value, night = uniforms.night.value;
  const { data, width: n } = uniforms.noiseTex.value.image;
  const pixels = new Uint32Array(size * 4 * rows);
  const sx = sunset ? 0.32 : -0.45,
    sy = sunset ? 0.18 : 0.45,
    sl = 1 / Math.hypot(sx, sy, 1);
  const high = night?[.016,.049,.15]:sunset ? [0.37, 0.32, 0.64] : [0.065, 0.43, 0.76];
  const low = night?(sunset?[.62,.30,.46]:[.16,.31,.52]):sunset ? [1, 0.75, 0.42] : [0.94, 0.99, 1];
  const edge = night?[.23,.29,.46]:sunset ? [1, 0.73, 0.62] : [0.95, 0.98, 1];
  const glow = [0.95, 0.7, 0.45];
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  function mist(x, y) {
    x = x * n - 0.5;
    y = y * n - 0.5;
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j,
      mask = n - 1,
      x0 = i & mask,
      x1 = (i + 1) & mask,
      y0 = (j & mask) * n,
      y1 = ((j + 1) & mask) * n;
    return (
      ((1 - b) * ((1 - a) * data[y0 + x0] + a * data[y0 + x1]) +
        b * ((1 - a) * data[y1 + x0] + a * data[y1 + x1])) /
      255
    );
  }
  // Sample the three remaining faces on demand. Most of their area
  // stays behind the stands or outside the range of the chase camera.
  function sample(index) {
    const row = Math.floor(index / (size * 4));
    const col = index - row * size * 4;
    const u = (2 * ((col % size) + 0.5)) / size - 1,
      v = row / (rows - 1);
    const d = 1 / Math.sqrt(1 + u * u + v * v);
    const x = (col < size * 2 ? u : col < size * 3 ? -1 : 1) * d;
    const y = v * d;
    const z = (col >= size * 2 ? u : col < size ? -1 : 1) * d;
    const ch = Math.max(0, Math.min(1, y * 2.15));
    const px = (x / Math.max(0.055, y)) * 0.014,
      py = (z / Math.max(0.055, y)) * 0.02;
    const cloud = mist(px, py) * 0.59 + mist(px * 2.1, py * 2.1) * 0.26 + mist(px * 5.7, py * 5.7) * 0.15;
    const cutoff = (sunset ? 0.54 : 0.48) + ch * 0.105;
    const cover = smooth((cloud - cutoff) / 0.12) * (night?.39:0.92 - ch * 0.18) * smooth((ch - 0.08) / 0.16);
    const light = Math.max(0, (sx * x + sy * y - z) * sl);
    const shine = night?0:0.43 * light ** 30 + 0.6 * light ** 220 + smooth((light - 0.9992) / 0.00025);
    let color = 0xff000000;
    for (let j = 0; j < 3; j++) {
      const channel = (low[j] + (high[j] - low[j]) * ch ** 0.65) * (1 - cover) + edge[j] * cover + glow[j] * shine;
      color |= Math.min(255, Math.round(channel * 255)) << (8 * j);
    }
    pixels[index] = color;
  }
  // Precompute the forward face used by the plate and first chase.
  for (let row = 0; row < rows; row++) {
    const start = row * size * 4;
    for (let j = start; j < start + size; j++) sample(j);
  }
  return { pixels, sample };
}

function drawSky(raster, camera, source) {
  const key = source.material.uniforms.sunset.value+source.material.uniforms.night.value*2;
  const { pixels, sample } = (skies[key] ??= cloudLayer(source));
  const { width, height, depth, rgb32 } = raster;
  const p = camera.projectionMatrix.elements,
    m = camera.matrixWorld.elements;
  const step = 2 / (p[0] * width),
    left = (1 / width - 1 + p[8]) / p[0];
  const dx = step * m[0],
    dy = step * m[1],
    dz = step * m[2];
  for (let row = 0; row < height; row++) {
    const y0 = (1 - (2 * row + 1) / height + p[9]) / p[5];
    let x = left * m[0] + y0 * m[4] - m[8],
      y = left * m[1] + y0 * m[5] - m[9],
      z = left * m[2] + y0 * m[6] - m[10];
    const end = (row + 1) * width;
    for (let i = row * width; i < end; i++, x += dx, y += dy, z += dz) {
      if (depth[i]) continue;
      const front = Math.abs(z) >= Math.abs(x);
      const side = front ? (z < 0 ? 0 : 1) : x < 0 ? 2 : 3;
      const scale = 1 / Math.max(0.00001, Math.abs(front ? z : x));
      const u = Math.max(0, Math.min(size - 1, Math.floor(((front ? x : z) * scale + 1) * 0.5 * size)));
      const v = Math.round(Math.max(0, Math.min(1, y * scale)) * (rows - 1));
      const index = (v * 4 + side) * size + u;
      if (side && !pixels[index]) sample(index);
      rgb32[i] = pixels[index];
    }
  }
}
