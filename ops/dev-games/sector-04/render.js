import * as T from '../../billiards/vendor/three.module.min.js';
import { MeshRaster } from '../../asobi-raster.js';
import { disposeModel } from '../../asobi-mesh.js';
import { rooms, clamp, dist } from './route.js';
import { buildWard } from './ward.js';
import { shadows } from './shadows.js';

// One camera and one context for the title, the corridor and the final
// encounter. Falling back does not reinitialise player state or timers.
export function renderer(surface, flat, repaint) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x040709);
  scene.fog = new T.FogExp2(0x05080c, 0.06);
  const camera = new T.PerspectiveCamera(76, 1, 0.035, 160);
  camera.rotation.order = 'YXZ';
  const ward = buildWard(T, scene, rooms);
  const figures = shadows(T, scene);
  scene.add(new T.HemisphereLight(0xacc9de, 0x312628, 1.2));
  const key = new T.DirectionalLight(0xf7fffb, 2.35);
  key.position.set(-3.2, 5.1, -2.4);
  scene.add(key);
  const rim = new T.DirectionalLight(0x63eeec, 4);
  rim.position.set(2.1, 2, 2.4);
  scene.add(rim);
  let gpu,
    software,
    lost = false,
    previous = '',
    w = 0,
    h = 0;
  let scale = 1,
    elapsed = 0,
    frames = 0,
    resizeAt = 0;
  function init() {
    try {
      const context = surface.getContext('webgl2', {
        alpha: false,
        stencil: false,
        antialias: false,
        powerPreference: 'low-power',
      });
      if (context) gpu = new T.WebGLRenderer({ canvas: surface, context, alpha: false, antialias: false });
    } catch {
      gpu = null;
    }
  }
  init();
  function size(force = false) {
    if (!surface.parentNode) return;
    const box = surface.parentNode;
    const a = box.clientWidth,
      b = box.clientHeight;
    if (!a || !b || (!force && a === w && b === h)) return;
    w = a;
    h = b;
    previous = '';
    camera.aspect = w / h;
    const high = !!gpu && !lost;
    flat.hidden = high;
    surface.hidden = !high;
    const coarse = matchMedia('(pointer:coarse)').matches;
    if (high) {
      const ratio =
        Math.min(devicePixelRatio || 1, coarse ? 1.65 : 1.7, Math.sqrt((coarse ? 830000 : 1770000) / w / h)) *
        scale;
      gpu.setPixelRatio(ratio);
      gpu.setSize(w, h, false);
    } else {
      software ??= new Backup(T, flat, ward);
      software.resizeSurface(w, h, Math.min(devicePixelRatio || 1, 1.28, Math.sqrt(290000 / w / h)));
    }
  }
  function contextLost(e) {
    e.preventDefault();
    lost = true;
    size(true);
    repaint();
  }
  function contextRestored() {
    lost = false;
    size(true);
    repaint();
  }
  surface.addEventListener('webglcontextlost', contextLost);
  surface.addEventListener('webglcontextrestored', contextRestored);
  size(true);
  function adapt(dt, t) {
    if (!gpu || lost || t < resizeAt || dt <= 0) return;
    elapsed += dt;
    frames++;
    if (elapsed < 1.65 || frames < 10) return;
    const avg = elapsed / frames;
    const next = clamp(scale + (avg > 0.029 ? -0.1 : avg < 0.019 ? 0.05 : 0), 0.68, 1);
    elapsed = frames = 0;
    if (Math.abs(scale - next) < 0.02) return;
    scale = next;
    resizeAt = t + 2;
    size(true);
  }
  function draw(g, mode, motion, dt = 0) {
    if (!w || !h) return;
    const { t, cut, echo, fov, bob, step, power, reduce } = motion;
    const title = mode === 'title',
      scare = mode === 'scare',
      out = mode === 'exit';
    const dark = !!g?.power.dark;
    const visible = title || scare || dark;
    const aspect = camera.aspect;
    if (mode === 'play') adapt(dt, g.time);
    const thumb = aspect < 1 || w < 460;
    ward.set(power, echo);
    key.intensity = title ? 2.1 : scare ? 3.51 : 1.16;
    rim.intensity = title ? 5.79 : scare ? 3.28 : 3.21;
    if (title) {
      // A real view of room 01, through the doorway, in emergency lighting.
      camera.fov = thumb ? 63 : 58;
      camera.position.set(7.5, thumb ? 1.711 : 1.568, 3.13);
      camera.rotation.set(thumb ? -0.002 : 0.038, Math.PI, 0);
    } else if (scare) {
      const rush = reduce ? 1 : Math.exp(-9 * t);
      const shake = reduce ? 0 : Math.exp(-5 * t) * 0.028;
      camera.fov = 68;
      camera.position.set(
        7.5 + Math.sin(61 * t) * shake,
        1.806 + Math.cos(58 * t) * shake,
        6.1 - 1.17 - rush * 0.92,
      );
      camera.rotation.set(-0.06, Math.PI, Math.sin(74 * t) * shake);
    } else {
      const p = g.player;
      camera.fov = 76 + fov;
      const lateral = bob * 0.033 * Math.sin(step * 0.5);
      camera.position.set(
        p.x + Math.cos(g.yaw) * lateral,
        1.5 + bob * 0.033 * Math.sin(step) - cut * 0.015,
        p.z - Math.sin(g.yaw) * lateral,
      );
      camera.rotation.set(
        g.pitch + cut * 0.008 + out * 0.039,
        g.yaw,
        bob * 0.007 * Math.cos(step * 0.5) + cut * 0.013,
      );
    }
    camera.updateProjectionMatrix();
    for (const [i, { figure, pose }] of figures.entries()) {
      figure.visible = visible && (title ? i === 0 : scare ? i === g.attacker : !!g.enemies[i]);
      if (!figure.visible) continue;
      if (title) {
        figure.position.set(thumb ? 7.49 : 7.5 - Math.min(1.4, aspect * 0.604), 0, thumb ? 6.22 : 5.57);
        figure.rotation.set(0, thumb ? 0 : -0.29, 0);
        pose(0, false, 4, true);
      } else if (scare) {
        figure.position.set(7.5, 0, 6.1);
        figure.rotation.set(0, 0, 0);
        pose(t, true, 0.22, reduce);
      } else {
        const e = g.enemies[i];
        figure.position.set(e.x, 0, e.z);
        figure.rotation.y = Math.atan2(e.x - g.player.x, e.z - g.player.z);
        pose(g.time, !g.room, dist(e, g.player), reduce);
      }
    }
    // Keep a still image while the player is stationary in a lit corridor.
    const token = [
      mode,
      camera.position.x,
      camera.position.y,
      camera.position.z,
      camera.rotation.x,
      camera.rotation.y,
      camera.rotation.z,
      camera.fov,
      power,
      echo,
    ].join('/');
    if (previous === token && (!visible || title)) return false;
    previous = token;
    if (gpu && !lost) {
      try {
        if (gpu.getContext().isContextLost()) return false;
        gpu.render(scene, camera);
      } catch (error) {
        if (!gpu.getContext().isContextLost()) throw error;
        return false;
      }
    } else software.draw(scene, camera, power);
    return true;
  }
  return {
    draw,
    size,
    invalidate() {
      previous = '';
      elapsed = frames = resizeAt = 0;
    },
    dispose() {
      surface.removeEventListener('webglcontextlost', contextLost);
      surface.removeEventListener('webglcontextrestored', contextRestored);
      disposeModel(scene);
      gpu?.dispose();
      software?.dispose();
    },
    get gl() {
      return !!gpu && !lost;
    },
  };
}

// Rasterize the same meshes and tracked poses. Instance colours are kept on
// a separate buffer so restoration cannot double-apply the emergency lights.
class Backup extends MeshRaster {
  constructor(T, canvas, ward) {
    super(T, canvas);
    this.source = ward;
    this.power = -1;
    this.lit = new T.MeshLambertMaterial({ color: 0xffffff });
    this.ward = ward.batches.map((o) => {
      const mesh = Object.create(o);
      mesh.instanceColor = o.instanceColor.clone();
      return mesh;
    });
    this.objects = (o) => {
      if (o.isMesh && !o.userData.ward) this.object(o);
    };
    this.haze = new Uint8Array(2049);
  }
  lightWard(power) {
    if (this.power === power) return;
    this.power = power;
    for (const [j, o] of this.ward.entries()) {
      const copy = o.instanceColor.array,
        base = this.source.batches[j].instanceColor.array;
      const kind = o.geometry.attributes.kind.array;
      for (let i = 0; i < o.count; i++) {
        const k = kind[i];
        let brightness =
          k === 6
            ? 1.97
            : k === 5 || k === 7
              ? 0.87 + 0.2 * power
              : k === 4
                ? power * 1.65 + 0.03
                : 0.025 + 0.84 * power;
        if (k === 8) brightness = 0.64;
        copy[3 * i] = base[3 * i] * brightness * 0.84;
        copy[3 * i + 1] = base[3 * i + 1] * brightness;
        copy[3 * i + 2] = base[3 * i + 2] * brightness * 1.18;
      }
    }
    const density = 0.15 - power * 0.132;
    for (let i = 0; i < this.haze.length; i++) this.haze[i] = 255 * Math.exp(-0.75 * (i * 0.033 * density) ** 2);
  }
  draw(scene, camera, power) {
    this.lightWard(power);
    this.project(scene, camera);
    if (this.background(scene, power)) {
      for (const o of this.ward) this.object(o, this.lit);
      const color = this.pixels,
        z = this.depth;
      for (let i = 0; i < z.length; i++) {
        if (!z[i]) continue;
        const fog = this.haze[Math.min(2048, Math.floor(30.3 / z[i]))],
          j = i * 4;
        color[j] = 4 + ((color[j] * fog) >> 8);
        color[j + 1] = 6 + ((color[j + 1] * fog) >> 8);
        color[j + 2] = 8 + ((color[j + 2] * fog) >> 8);
      }
      this.saveBackground();
    }
    scene.traverseVisible(this.objects);
    this.ctx.putImageData(this.image, 0, 0);
  }
  dispose() {
    this.lit.dispose();
  }
}
