import {
  pushPosition,
  nozzle,
  direction,
  launch,
  railSeconds,
  TIME_STEP,
  checkerCenters,
  checkerZ,
  surface,
} from './layout.js';
import { cabinet } from './cabinet.js';
import { pieces } from './mint.js';
import { screenReels, screenWheel, screenChase } from './display.js';
import { beams, surface as art } from './art.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function studio(T, canvas, mirror, reduced) {
  const scene = new T.Scene();
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!context) throw new Error('WebGL 2 unavailable');
  const renderer = new T.WebGLRenderer({
    context,
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const camera = new T.PerspectiveCamera(45, 1, 0.1, 65),
    v = new T.Vector3();
  const soft = new T.HemisphereLight(0xe3edff, 0x785074, 1.42);
  scene.add(soft);
  for (const [color, i, x, y, z] of [
    [0xffeaaf, 3.16, -4, 9, 4],
    [0x83dcff, 1.96, 7, 4, -4],
    [0xff4c48, 1, -7, 4, -5],
  ]) {
    const f = new T.DirectionalLight(color, i);
    f.position.set(x, y, z);
    scene.add(f);
  }
  const images = [];
  function texture(image, color = true) {
    const tex = new T.CanvasTexture(image);
    if (color) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    images.push(tex);
    return tex;
  }
  const light = texture(beams());
  light.mapping = T.EquirectangularReflectionMapping;
  const pm = new T.PMREMGenerator(renderer);
  const reflection = pm.fromEquirectangular(light);
  pm.dispose();
  light.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 1.16;
  const c = art(768, 320),
    cab = cabinet(T, scene, texture, c.canvas),
    coins = pieces(T, scene, texture);
  const m = mirror.getContext('2d');
  let width = 0,
    height = 0,
    dpr = 0,
    prevView = -1,
    angle = 0,
    pitch = 0.787,
    turn = 0,
    orbit = null,
    priorAspect = 0;
  const views = [
    [0, 0.767],
    [0.535, 0.664],
    [0, 1.245],
  ];
  // The tilted back panel, glass shields and front tray, not an arbitrary
  // portrait multiplier, determine the camera's field of view.
  const silhouette = [
    [0, 4.24, -4.55],
    [0, -1.3, 3.8],
    [0, 1.97, 2.53],
  ];
  for (const s of [-1, 1])
    silhouette.push(
      [s * 2.93, 3.67, -4.57],
      [s * 3.29, 1.42, -4.48],
      [s * 3.29, 1.42, 3.5],
      [s * 3.43, 0.64, 3.8],
      [s * 3.42, -1.29, 3.8],
      [s * 3.37, 2.1, 2.57],
      [s * 3.37, -1.29, -4.4],
    );

  const narrow = matchMedia('(pointer:coarse)');
  // Reduce only the backing store if misses persist. Use a much longer
  // recovery window so alternating fast and slow frames do not resize it.
  let scale = 1,
    lastFrame = 0,
    misses = 0,
    samples = 0,
    quick = 0;
  function budget(now) {
    const dt = now - lastFrame;
    lastFrame = now;
    if (dt <= 0 || dt > 850) return;
    if (dt > 34) misses++;
    if (++samples < 30) return;
    const previous = scale;
    if (misses > 17) scale = Math.max(0.55, scale - 0.15);
    quick = misses < 3 ? quick + 1 : 0;
    if (quick >= 8) {
      scale = Math.min(1, scale + 0.15);
      quick = 0;
    }
    samples = misses = 0;
    if (previous !== scale) resize();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return false;
    const limit = narrow.matches ? 2 : 1.75;
    const native = Math.min(
      devicePixelRatio || 1,
      limit,
      Math.sqrt((narrow.matches ? 1740000 : 2560000) / (w * h)),
    );
    const ratio = Math.min(native, Math.max(Math.min(1, 368 / Math.min(w, h)), native * scale));
    if (width === w && height === h && Math.abs(dpr - ratio) < 0.001) return false;
    width = w;
    height = h;
    dpr = ratio;
    renderer.setDrawingBufferSize(w, h, dpr);
    camera.aspect = w / h;
    priorAspect = 0;
    return true;
  }
  function look(view, t, kick = 0) {
    if (view !== prevView) {
      const aim = view === -1 ? [0.33, 0.647] : views[view];
      turn = t;
      orbit = { from: [angle, pitch], to: aim, duration: prevView < 0 || view < 0 || reduced ? 0 : 0.54 };
      prevView = view;
    }
    if (!orbit && priorAspect === camera.aspect && !kick) return;
    if (orbit) {
      const x = orbit.duration ? clamp((t - turn) / orbit.duration, 0, 1) : 1;
      const h = x * x * (3 - 2 * x);
      angle = (1 - h) * orbit.from[0] + h * orbit.to[0];
      pitch = (1 - h) * orbit.from[1] + h * orbit.to[1];
      if (x === 1) orbit = null;
    }
    const d = 13.8,
      k = d * Math.cos(pitch);
    camera.position.set(Math.sin(angle) * k, 0.77 + Math.sin(pitch) * d, Math.cos(angle) * k - 0.28);
    camera.lookAt(0, 0.77, -0.28);
    camera.updateMatrixWorld(true);
    let x1 = Infinity,
      y1 = Infinity,
      x2 = -Infinity,
      y2 = -Infinity;
    for (const p of silhouette) {
      v.fromArray(p).applyMatrix4(camera.matrixWorldInverse);
      const x = v.x / -v.z,
        y = v.y / -v.z;
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x);
      y1 = Math.min(y1, y);
      y2 = Math.max(y2, y);
    }
    const span = Math.max((x2 - x1) / camera.aspect, y2 - y1) * 0.508;
    camera.fov = (Math.atan(span) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    const m = camera.projectionMatrix.elements;
    m[8] = (x1 + x2) * 0.5 * m[0];
    m[9] = (y1 + y2) * 0.5 * m[5] + (reduced ? 0 : kick);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    priorAspect = kick ? 0 : camera.aspect;
  }
  function project(x, y, z) {
    v.set(x, y, z).project(camera);
    return { x: (0.5 + 0.5 * v.x) * width, y: (0.5 - 0.5 * v.y) * height };
  }
  function aim(i, a) {
    const p = launch(i, a),
      samples = [];
    const time = (-0.22 + Math.sqrt(0.22 * 0.22 + 19.62 * (p.y - 0.65 - 0.0375))) / 9.81;
    for (let j = 0; j <= 13; j++) {
      const t = (time * j) / 13;
      samples.push(project(p.x + p.vx * t, p.y + p.vy * t - 4.905 * t * t, p.z + p.vz * t));
    }
    return samples;
  }
  function handle(i) {
    const o = cab.launchers[i].grip;
    o.getWorldPosition(v);
    return project(v.x, v.y, v.z);
  }
  function rail(i, angle, flight) {
    const arm = cab.launchers[i],
      feed = coins.feeds[i];
    const d = direction(i, angle);
    arm.pivot.rotation.y = Math.atan2(d.x, d.z);
    feed.visible = flight >= 0;
    if (!feed.visible) return;
    const p = nozzle(i, angle);
    arm.path[4].set(p.x, p.y, p.z);
    let len = clamp(flight / railSeconds, 0, 1) * arm.total,
      index = 0;
    while (index < 3 && len > arm.lengths[index]) len -= arm.lengths[index++];
    feed.position.copy(arm.path[index]).lerp(arm.path[index + 1], len / arm.lengths[index]);
    feed.position.y += 0.0625;
    feed.rotation.y = flight * 5;
  }
  let latest = -2,
    lastSlot = '',
    prevWheel = null;
  let mirrorHalf = 0,
    mirrorLast = null;
  function refreshLCD(f, time, force = false) {
    const s = f.slot,
      wheel = s.wheel;
    const key = wheel
      ? 'wheel-' + wheel.type + (wheel.result ? ' stop' : '')
      : s.active
        ? 'spin' + s.reach + s.style + s.digits.map((d) => +d.done).join('')
        : 'idle' + f.info.waiting + s.stop + (s.hold > 0);
    if (
      force ||
      key !== lastSlot ||
      latest > time ||
      ((s.active || (wheel && !wheel.result)) && time - latest >= 1 / 45)
    ) {
      if (wheel) {
        screenWheel(m, f);
        screenChase(c, f, time);
      } else screenReels(c, f, time);
      cab.screen.needsUpdate = true;

      latest = time;
      lastSlot = key;
    }
    if (!!wheel !== prevWheel) {
      mirror.hidden = !wheel;
      prevWheel = !!wheel;
      mirrorHalf = 0;
    }
    if (wheel) {
      if (force || !mirrorHalf) mirrorHalf = mirror.offsetHeight * 0.5;
      const center = project(0, 2.385, -3.5);
      const y = Math.max(0, Math.round(center.y - mirrorHalf - 4));
      if (y !== mirrorLast) {
        mirror.style.setProperty('--mirror-dy', y + 'px');
        mirrorLast = y;
      }
    }
  }
  function render({ frame, alpha, time }, view, angles, shine, bonus, kick, force = false) {
    if (!frame) return;
    if (!width) resize();
    look(view, time, kick);
    const slide = pushPosition(time);
    cab.move.position.z = slide;
    for (let i = 0; i < 2; i++) {
      const q = frame.rails[i];
      rail(i, angles[i], q.flight < 0 ? -1 : Math.max(0, q.flight + (alpha - 1) * TIME_STEP));
    }
    coins.sync(frame, alpha, slide);
    refreshLCD(frame, time, force);
    const hot = frame.slot.reach || frame.slot.wheel || bonus > time;
    for (let i = 0; i < 3; i++) {
      cab.pockets[i].color.setHex(shine[i] > time ? 0xfff297 : 0xff3958);
      const cycle = reduced ? i : (i + Math.floor(time * (hot ? 8 : 3))) % 3;
      cab.lamps[i].color.setHex((hot ? [0xfffcce, 0x51edff, 0xff9c46] : [0xfff5ad, 0xff496b, 0xff9d47])[cycle]);
    }
    renderer.render(scene, camera);
  }
  function dispose() {
    const geo = new Set(),
      mat = new Set();
    scene.traverse((o) => {
      if (o.geometry) geo.add(o.geometry);
      if (o.material) mat.add(o.material);
    });
    for (const resource of [...geo, ...mat, ...images, reflection]) resource.dispose();
    renderer.dispose();
  }
  return {
    render,
    resize,
    aim,
    handle,
    project,
    dispose,
    checker(i, t) {
      return project(checkerCenters[i], surface(checkerZ), checkerZ + pushPosition(t));
    },
    budget,
    get size() {
      return { width, height };
    },
    get info() {
      return renderer.info;
    },
  };
}
