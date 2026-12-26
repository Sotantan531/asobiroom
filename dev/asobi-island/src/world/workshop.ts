import * as T from 'three';
import type { WorldFrame } from '../contracts';
import { Clay, Finish, hash, lerp, TAU, v, type Point, Sequence } from './mesh';
import { Terrain } from './terrain';

/** Four-by-four hand-drawn surface library. Generated once, sampled per object.
 * The red channel carries the relief for the matching bump map. */
function finishLibrary() {
  const c = document.createElement('canvas');
  const size = 192;
  c.width = c.height = size * 4;
  const g = c.getContext('2d')!;
  const rand = new Sequence(39693);
  function colour(level: number, a = 1) {
    const i = Math.round(level);
    return 'rgba(' + i + ',' + i + ',' + i + ',' + a + ')';
  }
  function field(cell: Finish) {
    g.save();
    g.translate(size * (cell % 4), size * (3 - Math.floor(cell / 4)));
    g.beginPath();
    g.rect(0, 0, size, size);
    g.clip();
    g.fillStyle = colour(247);
    g.fillRect(0, 0, size, size);
    const grain = (amt: number, k: number, streak: number) => {
      for (let i = 0; i < amt; i++) {
        const x = rand.next() * size,
          y = rand.next() * size;
        g.fillStyle = colour(rand.between(30, 255), rand.next() * k * 0.34);
        g.fillRect(x, y, 1 + rand.next(), 1 + rand.next() * streak);
      }
    };
    function stroke(
      x: number,
      y: number,
      end: number,
      dy: number,
      width: number,
      level: number,
      a: number,
      curve = 0,
    ) {
      g.beginPath();
      g.strokeStyle = colour(level, a);
      g.lineWidth = width;
      g.moveTo(x, y);
      g.quadraticCurveTo((x + end) * 0.5 + curve, y + dy * 0.5, end, y + dy);
      g.stroke();
    }
    switch (cell) {
      case Finish.Bark:
      case Finish.Timber:
      case Finish.Plank:
      case Finish.Thatch: {
        const straw = cell === Finish.Thatch;
        const bark = cell === Finish.Bark;
        for (let i = 0; i < (straw ? 370 : 185); i++) {
          const x = rand.between(-4, size + 4),
            y = rand.between(-100, size);
          const dx = rand.between(-3, 3),
            cur = rand.between(-8, 8),
            dy = rand.between(12, 200);
          const w = rand.between(0.4, straw ? 4 : 2.5);
          stroke(x, y, x + dx, dy, w, rand.between(15, 170), rand.between(0.07, straw ? 0.65 : 0.36), cur);
          stroke(x + w * 0.7, y, x + w * 0.7 + dx, dy, 0.7, 255, 0.58, cur);
        }
        for (let i = 0; i < (bark ? 6 : 3); i++) {
          const y = rand.next() * size;
          if (bark) {
            stroke(0, y, size, rand.between(-24, 24), 7, 72, 0.46, 14);
            stroke(0, y + 3, size, rand.between(-12, 12), 2, 255, 0.58, 16);
          } else if (!straw) {
            const x = rand.next() * size;
            for (let j = 0; j < 3; j++) {
              g.beginPath();
              g.ellipse(x, y, 1.6 + j * 2, 6 + j * 7, 0.04, 0, TAU);
              g.strokeStyle = colour(67, 0.25);
              g.lineWidth = 1.8;
              g.stroke();
            }
          }
        }
        grain(900, 0.21, 4);
        break;
      }
      case Finish.Leaf:
      case Finish.Petal: {
        const rad = g.createLinearGradient(0, 0, 0, size);
        rad.addColorStop(0, '#ffffff');
        rad.addColorStop(0.54, '#e8e8e8');
        rad.addColorStop(1, '#b6b6b6');
        g.fillStyle = rad;
        g.fillRect(0, 0, size, size);
        if (cell === Finish.Leaf)
          for (let i = -1; i < 19; i++) {
            const y = i * 13;
            for (const end of [-10, size + 10]) {
              stroke(size / 2, y, end, -rand.between(28, 65), 4, 99, 0.33, -13);
              stroke(size / 2, y + 2, end, -rand.between(28, 65), 1.4, 255, 0.9, -13);
            }
          }
        stroke(96, 0, 96, size, 7, 55, 0.27);
        stroke(94, 0, 94, size, 3, 255, 0.8);
        grain(120, 0.2, 18);
        break;
      }
      case Finish.Cord:
      case Finish.Canvas:
        if (cell === Finish.Cord)
          for (let i = -3; i < 15; i++) {
            stroke(0, i * 15, size, 55, 6, 66, 0.56);
            stroke(0, i * 15 + 5, size, 55, 3, 255, 0.67);
          }
        else {
          for (let i = 0; i < 192; i += 4) {
            stroke(i, 0, i, size, 0.65, 22, 0.33);
            stroke(0, i, size, 0, 0.72, 30, 0.32);
          }
        }
        grain(4500, 0.23, 2);
        break;
      case Finish.Moss: {
        g.fillStyle = '#424242';
        g.fillRect(0, 0, size, size);
        for (let j = 0; j < 530; j++) {
          const x = rand.between(-9, size + 9),
            y = rand.between(-14, size + 14);
          const r = rand.between(2.7, 7.1),
            a = rand.angle();
          const bright = rand.between(184, 255);
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.fillStyle = colour(18, 0.62);
          g.beginPath();
          g.ellipse(0, 1.9, r * 1.18, r * 2.26, 0, 0, TAU);
          g.fill();
          for (const k of [-1, 1]) {
            g.beginPath();
            g.moveTo(0, -r * 2.23);
            g.quadraticCurveTo(r * k * 1.79, -0.34 * r, 0, r * 2.04);
            g.closePath();
            g.fillStyle = colour(bright - (k === 1 ? 32 : 0));
            g.fill();
          }
          stroke(0, -1.72 * r, 0, 2.78 * r, 0.64, 255, 0.7);
          g.restore();
        }
        grain(3600, 0.23, 2);
        break;
      }
      case Finish.Gilt: {
        for (let i = 0; i < 3; i++) {
          const x = rand.next() * size;
          stroke(x, 0, x - 49, 192, 7, 48, 0.045);
        }
        grain(400, 0.07, 6);
        break;
      }
      case Finish.Plain:
        g.fillStyle = 'white';
        g.fillRect(0, 0, size, size);
        break;
      case Finish.Sand:
        grain(14200, 0.285, 1);
        break;
      default: {
        const dark = cell === Finish.Basalt;
        for (let i = 0; i < 92; i++) {
          const x = rand.next() * size,
            y = rand.next() * size,
            r = rand.between(4, 37);
          const shade = rand.between(40, 245);
          const rad = g.createRadialGradient(x, y, 0, x, y, r);
          rad.addColorStop(0, colour(shade, rand.next() * (dark ? 0.6 : 0.24)));
          rad.addColorStop(1, colour(shade, 0));
          g.fillStyle = rad;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        for (let i = 0; i < (dark ? 8 : 3); i++) {
          let x = rand.next() * size,
            y = rand.between(-30, size);
          for (let j = 0; j < 6; j++) {
            const dx = rand.between(-20, 35),
              dy = rand.between(-4, 21);
            stroke(x, y, x + dx, dy, 1.4, 36, dark ? 0.52 : 0.28);
            stroke(x + 1, y, x + 1 + dx, dy, 0.85, 255, 0.67);
            x += dx;
            y += dy;
          }
        }
        grain(7632, 0.52, 1.8);
      }
    }
    g.restore();
  }
  for (let i = 0; i < 16; i++) field(i);
  // Keep painted seams and wood grain, but quiet the texture behind the pawns.
  g.fillStyle = colour(240, 0.27);
  g.fillRect(0, 0, c.width, c.height);
  const atlas = new T.CanvasTexture(c);
  atlas.anisotropy = 4;
  atlas.colorSpace = T.SRGBColorSpace;
  return atlas;
}

/** Four periodic noise bands, from fine ripples to clouds. */
function oceanNoise() {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const index = (z * n + x) * 4;
      const q = hash(x, z);
      data[index] = q * 255;
      let s = 0;
      for (let k = 1; k <= 6; k++) {
        const m = 1 << k,
          p = x / m,
          r = z / m,
          i = p | 0,
          j = r | 0,
          fx = p - i,
          fz = r - j;
        const mask = (n >> k) - 1;
        const a = hash(i, j),
          b = hash((i + 1) & mask, j),
          c = hash(i, (j + 1) & mask),
          d = hash((i + 1) & mask, (j + 1) & mask);
        s += lerp(lerp(a, b, fx), lerp(c, d, fx), fz) * m;
        if (k % 2 === 0) data[index + k / 2] = (s / (2 * m - 2)) * 255;
      }
    }
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
export function radialTexture(hardness: number, stops: readonly number[] = [1, 0.57, 0]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, hardness * 64, 64, 64, 64);
  stops.forEach((a, i) => grad.addColorStop(i / (stops.length - 1), 'rgba(255,255,255,' + a + ')'));
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

export type Tick = (frame: WorldFrame) => void;

// The same cutaway is used for buildings, tall plants and hanging props.
export class Workshop {
  root = new T.Group();
  atlas = finishLibrary();
  noise = oceanNoise();
  glow = radialTexture(0, [1, 0.58, 0.16, 0.034, 0]);
  shade = radialTexture(0.31, [0.98, 0.76, 0.22, 0]);
  clock = { value: 0 };
  light = { value: new T.Color(0xffffff) };
  night = { value: 0 };
  matte = new T.MeshStandardMaterial({
    map: this.atlas,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.061,
  });
  gloss = new T.MeshStandardMaterial({ map: this.atlas, vertexColors: true, roughness: 0.45, metalness: 0.08 });
  bronze = new T.MeshStandardMaterial({
    map: this.atlas,
    vertexColors: true,
    roughness: 0.43,
    metalness: 0.39,
  });
  leaves = new T.MeshLambertMaterial({ map: this.atlas, vertexColors: true, side: T.DoubleSide });
  unlit = new T.MeshBasicMaterial({
    map: this.atlas,
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  contact = new T.MeshBasicMaterial({
    map: this.shade,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  ticks: Tick[] = [];
  readonly headlands: { p: Point; size: number }[] = [];
  private hideables: { obj: T.Object3D; center: Point; radius: number }[] = [];
  private w = v();
  private ray = v();
  private delta = v();
  readonly focus = v();
  // At most three other occupied pads. Reuse these rays across all instanced
  // families and only trim foreground pieces that can block a party member.
  private readonly seats = Array.from({ length: 3 }, () => ({ ray: v(), distance: 0 }));
  private peerCount = 0;
  peerKey = 0;
  blocksPeer(delta: Point, distSq: number, radius: number) {
    for (let i = 0; i < this.peerCount; i++) {
      const { ray, distance } = this.seats[i];
      const along = delta.dot(ray);
      if (along < 0 || along > distance) continue;
      const limit = radius * 0.88 + (1.82 * along) / distance;
      if (distSq - along * along < limit * limit) return true;
    }
    return false;
  }
  private center = v();
  private sprites = new Map<string, T.SpriteMaterial>();
  private distanceLOD: { obj: T.Object3D; pos: Point; distance: number }[] = [];
  constructor(
    public scene: T.Scene,
    private land?: Terrain,
  ) {
    this.root.name = 'Island';
    scene.add(this.root);
    this.leaves.onBeforeCompile = (shader) => {
      shader.uniforms.worldTime = this.clock;
      shader.vertexShader =
        'uniform float worldTime;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `vec4 mvPosition=vec4(transformed,1.);
         #ifdef USE_INSTANCING
           mvPosition = instanceMatrix * mvPosition;
         #endif
         mvPosition = modelMatrix * mvPosition;
         float sway = 0.065*(.81+.19*sin(mvPosition.y*1.8))*
           sin(0.43*mvPosition.x+0.27*mvPosition.z+worldTime*2.3);
         mvPosition.xz += vec2(sway,sway*0.42);
         mvPosition = viewMatrix * mvPosition;
         gl_Position = projectionMatrix * mvPosition;`,
        );
    };
  }
  /** A stand-alone stage can share these surface materials without an island. */
  get terrain() {
    return (this.land ??= new Terrain());
  }
  get spots() {
    return this.terrain.spots;
  }
  add(id: string, at = v(), parent: T.Object3D = this.root) {
    const group = new T.Group();
    group.name = id;
    group.position.copy(at);
    parent.add(group);
    return group;
  }
  sprite(parent: T.Object3D, p: Point, color: number, scale: number, opacity = 0.68, additive = true) {
    const key = [color, opacity, additive].join(':');
    let m = this.sprites.get(key);
    if (!m) {
      m = new T.SpriteMaterial({
        color,
        map: this.glow,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: additive ? T.AdditiveBlending : T.NormalBlending,
        toneMapped: false,
      });
      this.sprites.set(key, m);
    }
    const obj = new T.Sprite(m);
    obj.scale.setScalar(scale);
    obj.position.copy(p);
    parent.add(obj);
    return obj;
  }
  /** To keep the hero clear, omit a compact prop if it occludes the focal volume. */
  cut(obj: T.Object3D, center: Point, radius: number) {
    this.hideables.push({ obj, center, radius });
    return obj;
  }
  detail(obj: T.Object3D, pos: Point, distance: number) {
    this.distanceLOD.push({ obj, pos, distance });
    return obj;
  }
  update(frame: WorldFrame) {
    const { camera, active, overview, quality } = frame;
    this.clock.value = frame.time;
    const eye = camera.position;
    this.peerKey = this.peerCount = 0;
    if (!overview && active >= 0) {
      if (frame.peers)
        for (const tile of frame.peers) {
          const seat = this.seats[this.peerCount++];
          const target = this.spots[tile];
          seat.ray.subVectors(target, eye);
          seat.ray.y += 1.63;
          seat.distance = seat.ray.length();
          seat.ray.normalize();
          this.peerKey = this.peerKey * 82 + tile + 1;
        }
      this.focus.copy(frame.focus ?? this.spots[active]);
      const target = this.center.copy(this.focus).addScaledVector(this.w.set(0, 1, 0), 2.1);
      const length = this.ray.subVectors(target, eye).length();
      this.ray.normalize();
      for (const { obj, center, radius } of this.hideables) {
        const along = this.delta.subVectors(center, eye).dot(this.ray);
        if (along >= length + 0.216 * radius || along < -radius) {
          obj.visible = true;
          continue;
        }
        const limit = radius + Math.max(0.1, (2.5 * along) / length);
        obj.visible = this.delta.lengthSq() - along * along > limit * limit;
      }
    } else {
      for (const { obj } of this.hideables) obj.visible = true;
    }
    for (const { obj, pos, distance } of this.distanceLOD)
      obj.visible = pos.distanceToSquared(eye) < distance * distance * (0.65 + 0.27 * quality);
    for (const tick of this.ticks) tick(frame);
  }
  dispose() {
    const geo = new Set<T.BufferGeometry>();
    const mats = new Set<T.Material>();
    const tex = new Set<T.Texture>([this.atlas, this.noise, this.glow, this.shade]);
    this.root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite) {
        if (!(o instanceof T.Sprite)) geo.add(o.geometry);
        if (o instanceof T.InstancedMesh) o.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
        else mats.add(o.material);
      }
      if (o instanceof T.DirectionalLight) o.shadow.dispose();
    });
    for (const m of mats) {
      const props = m as T.MeshStandardMaterial;
      if (props.map) tex.add(props.map);
      if (props.bumpMap) tex.add(props.bumpMap);
      if (m instanceof T.ShaderMaterial)
        for (const { value } of Object.values(m.uniforms)) if (value instanceof T.Texture) tex.add(value);
      m.dispose();
    }
    for (const t of tex) t.dispose();
    for (const g of geo) g.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.ticks.length = this.hideables.length = this.distanceLOD.length = 0;
  }
}

export function shadow(d: Clay, p: Point, rx: number, rz: number, c = 0x432226) {
  const a = d.vertex(v(p.x - rx, p.y, p.z + rz), c, 'raw', 0, 0);
  d.vertex(v(p.x + rx, p.y, p.z + rz), c, 'raw', 1, 0);
  d.vertex(v(p.x + rx, p.y, p.z - rz), c, 'raw', 1, 1);
  d.vertex(v(p.x - rx, p.y, p.z - rz), c, 'raw', 0, 1);
  d.quad(a, a + 1, a + 2, a + 3);
}
