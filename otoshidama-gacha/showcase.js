import { PaperStage } from './paper-stage.js?v=20261220';
import { T, envelope, model, dispose, moneyArtwork, newYearRoom } from './models.js?v=20261220b';

export { moneyArtwork };
const clamp = (t) => Math.min(1, Math.max(0, t));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

function fan(o, p) {
  for (const part of o.userData.fanParts || []) {
    const f = part.userData.fan;
    part.position.set(f.pos.x * p, f.pos.y * p, f.pos.z);
    part.rotation.z = f.rot * p;
  }
}

// Share the geometry and draw call of repeated room fittings. All of these
// share a material and have the same local box UVs. Keep their world sizes.
function fitRoom(room) {
  const groups = new Map();
  for (const mesh of room.children) {
    if (mesh.geometry?.type !== 'BoxGeometry') continue;
    if (Array.isArray(mesh.material)) continue;
    if (!groups.has(mesh.material)) groups.set(mesh.material, []);
    groups.get(mesh.material).push(mesh);
  }
  const size = new T.Vector3(),
    matrix = new T.Matrix4();
  for (const [material, group] of groups) {
    if (group.length < 3) continue;
    const boxes = new T.InstancedMesh(new T.BoxGeometry(), material, group.length);
    group.forEach((mesh, index) => {
      const { width, height, depth } = mesh.geometry.parameters;
      mesh.updateMatrix();
      boxes.setMatrixAt(index, matrix.copy(mesh.matrix).scale(size.set(width, height, depth)));
      mesh.removeFromParent();
      mesh.geometry.dispose();
    });
    room.add(boxes);
  }
}

function hardware(canvas) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw Error('WebGL2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  let envMap;
  try {
    envMap = lighting(renderer);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  return { renderer, envMap };
}
function lighting(renderer) {
  const pmrem = new T.PMREMGenerator(renderer),
    room = new T.Scene();
  room.background = new T.Color('#8d8790');
  for (const [x, y, z, w, h] of [
    [0, 4, 1, 5, 3],
    [-4, 1, 2, 2, 5],
    [4, 2, -2, 3, 4],
  ]) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(2.1, 2.0, 1.85), side: T.DoubleSide }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  // r170 fromScene always uses a 256px target. Bake the same panels at
  // the intended 128px per face, then convolve this explicit cubemap.
  const cube = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType });
  const probe = new T.CubeCamera(0.1, 100, cube);
  try {
    probe.update(renderer, room);
    return pmrem.fromCubemap(cube.texture);
  } finally {
    cube.dispose();
    dispose(room);
    pmrem.dispose();
  }
}
function software() {
  return { renderer: new PaperStage(T, document.createElement('canvas')), envMap: null };
}

export function createShowcase(host, backdrop, failed, empty, refresh) {
  let driver;
  try {
    driver = hardware(document.createElement('canvas'));
  } catch {
    driver = software();
  }
  let { renderer, envMap } = driver;
  let canvas = renderer.domElement,
    recovery = null;
  host.append(canvas);
  const scene = new T.Scene();
  scene.environment = envMap?.texture || null;
  scene.environmentIntensity = 1.05;
  const camera = new T.PerspectiveCamera(37, 1, 0.1, 50);
  camera.position.z = 6.65;
  scene.add(new T.HemisphereLight('#ffecca', '#826b7d', 1.39));
  const light = new T.DirectionalLight('#fff1d8', 2.42);
  light.position.set(3, 5, 5);
  scene.add(light);
  const rim = new T.DirectionalLight('#ffd89d', 2.1);
  rim.position.set(-3, 1, -4);
  scene.add(rim);
  const bag = envelope(),
    flap = bag.userData.flap;
  scene.add(bag);
  const interior = newYearRoom();
  fitRoom(interior.scene);
  const roomImage = document.createElement('canvas');
  roomImage.style.cssText = 'display:block;width:100%;height:100%';
  const brush = roomImage.getContext('2d', { alpha: false });
  backdrop.prepend(roomImage);
  let roomKey = '',
    roomTimer = 0,
    lost = false,
    reward = null;
  let base = 1,
    fit = 1,
    depth = 1.4,
    span = 3,
    width = 0,
    height = 0,
    lookingAtMoney = false;
  const bounds = new T.Box3(),
    size = new T.Vector3(),
    verified = new Set();
  function renderRoom() {
    const w = backdrop.clientWidth,
      h = backdrop.clientHeight;
    if (!w || !h || !brush || lost) return;
    const key = Math.round(w / 8) + 'x' + Math.round(h / 8);
    if (key === roomKey) return;
    try {
      roomKey = key;
      const ratio = Math.min(1, 990 / Math.max(w, h));
      renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
      interior.camera.aspect = w / h;
      interior.camera.fov = w / h < 0.8 ? 58 : 47;
      interior.camera.updateProjectionMatrix();
      renderer.render(interior.scene, interior.camera);
      roomImage.width = canvas.width;
      roomImage.height = canvas.height;
      brush.drawImage(canvas, 0, 0);
    } catch (e) {
      console.warn('Room backdrop', e);
    } finally {
      renderer.setSize(width, height, false);
      if (!lost) paint();
    }
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h || lost) return;
    if (width !== w || height !== h) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = Math.max(6.65, 4.32 / camera.aspect);
      camera.updateProjectionMatrix();
      span = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      base = Math.min(1.21, (1.48 * camera.aspect * camera.position.z) / 6.65);
      framePrize();
      refresh();
    }
    clearTimeout(roomTimer);
    if (!roomKey) renderRoom();
    else roomTimer = setTimeout(renderRoom, 140);
  }
  function framePrize() {
    if (!reward) return;
    // The object is centred by model(). Leave room for spring overshoot,
    // turning in depth, and the lower touch instruction.
    const wide = Math.max(size.x, size.z),
      high = Math.max(size.y, size.z * 0.75);
    const z = camera.position.z;
    fit = Math.min(
      1.14,
      (span * 0.72) / (high + (span * 0.72 * wide * 0.44) / z),
      (span * camera.aspect * 0.89) / (wide + (span * camera.aspect * 0.89 * size.z * 0.5) / z),
    );
    depth = size.z * fit;
  }
  function clearPrize() {
    if (!reward) return;
    scene.remove(reward);
    dispose(reward);
    reward = null;
  }
  function prepare(item, currency) {
    clearPrize();
    reward = model(item);
    lookingAtMoney = currency;
    bounds.setFromObject(reward).getSize(size);
    if (!Number.isFinite(size.length()) || size.length() <= 0) {
      clearPrize();
      throw Error('Empty prize ' + item.id);
    }
    reward.visible = false;
    scene.add(reward);
    framePrize();
  }
  function tie(p) {
    let sign = -1;
    for (const half of bag.userData.ribbon) {
      half.position.set(sign * p * 0.87, -0.005 - p * p * 0.44, 0.13 + 0.48 * p);
      half.rotation.z = sign * (-p * 1.45);
      half.scale.setScalar(1 - 0.55 * p);
      half.visible = p < 1;
      sign = 1;
    }
  }
  function rest(t, tilt = 0) {
    const p = 1 - ease(t);
    bag.visible = true;
    flap.rotation.x = 0;
    tie(0);
    bag.position.set(0, p * -0.42, 0);
    bag.rotation.set(0.03, p * 0.51 - 0.11 + tilt, -0.126 + p * 0.12);
    bag.scale.setScalar(base * (1 - 0.22 * p));
    if (reward) reward.visible = false;
    paint();
  }
  function open(p, special) {
    const loosen = smooth((p - 0.11) / 0.21);
    const unfold = ease((p - 0.28) / 0.21);
    const recoil = smooth((p - 0.41) / 0.45);
    const release = special ? clamp((p - 0.43) / 0.57) : p;
    const jump = ease(release),
      spread = ease((release - 0.27) / 0.73);
    const oscillation = Math.sin(p * 46) * Math.sin(Math.PI * clamp(p / 0.34));
    const x = special ? recoil : jump;
    const shrink = base * (1 - 0.19 * smooth(p / 0.44) - 0.59 * x);
    bag.visible = x < 0.985;
    bag.position.set(0, -x * span * 0.71, -x * 0.22);
    bag.rotation.set(
      -0.24 * unfold,
      0.11 * Math.sin(p * 7),
      -0.126 * (1 - smooth(p / 0.32)) + 0.041 * oscillation,
    );
    bag.scale.set(shrink, shrink * (1 - 0.065 * Math.sin(2 * Math.PI * clamp(p / 0.28))), shrink);
    flap.rotation.x = -3.12 * (special ? unfold : jump);
    tie(special ? loosen : jump);
    if (reward) {
      reward.visible = release > 0.012;
      reward.position.set(
        0,
        (-0.15 * (1 - jump) + 0.25 * Math.sin(Math.PI * jump) - 0.024 * jump) * span,
        -(0.16 + 0.35 * depth) * (1 - spread),
      );
      reward.scale.setScalar(fit * (0.12 + 0.36 * jump + 0.52 * spread + 0.075 * Math.sin(Math.PI * spread)));
      reward.rotation.set(-0.14 * (1 - spread), 0.8 * (1 - spread), 0.165 * (1 - spread));
      fan(reward, spread);
    }
    paint();
  }
  function show(time, spin, tip) {
    bag.visible = false;
    if (reward) {
      const drift = clamp(1 - time / 9000);
      const kick = Math.exp(-time / 130) * Math.sin(time / 52);
      const t = Math.max(0, time) / 1000;
      reward.visible = true;
      reward.position.set(0, -0.024 * span + drift * Math.sin(t * 1.7) * 0.07, 0);
      reward.scale.setScalar(fit * (1 + 0.05 * kick));
      reward.rotation.set(
        tip + 0.09 * Math.sin(t * 1.49) * drift,
        spin + Math.sin(t * 1.22) * drift * (lookingAtMoney ? 0.25 : 0.57),
        -0.028 * kick,
      );
      fan(reward, 1);
    }
    paint();
  }
  function paint() {
    if (lost || document.hidden) return;
    try {
      renderer.render(scene, camera);
    } catch (e) {
      console.warn('Display unavailable', e);
      onLost();
    }
  }
  // Check the prize in isolation. Never replace a valid mesh on the basis
  // of contrast on the room background. Recheck after context restoration.
  function checkCurrency(id) {
    if (lost || !reward || !lookingAtMoney || verified.has(id)) return;
    if (!renderer.isWebGLRenderer) {
      if (renderer.visible()) verified.add(id);
      else {
        clearPrize();
        empty();
      }
      return;
    }
    const previous = renderer.getRenderTarget();
    const target = new T.WebGLRenderTarget(96, 96, { depthBuffer: true });
    try {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      const pixels = new Uint8Array(96 * 96 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 96, 96, pixels);
      let covered = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 35) covered++;
      if (covered < 8) {
        clearPrize();
        empty();
      } else verified.add(id);
    } catch (e) {
      console.warn('Currency render check unavailable', e);
    } finally {
      renderer.setRenderTarget(previous);
      target.dispose();
    }
  }
  const observer = new ResizeObserver(resize);
  // Keep the current draw, rotations and the exact flap pose across
  // context changes. Rebuilding the environment must never reroll a prize.
  function switchDriver(next) {
    const old = renderer,
      previous = envMap,
      surface = canvas;
    surface.removeEventListener('webglcontextlost', onLost);
    ({ renderer, envMap } = next);
    canvas = renderer.domElement;
    scene.environment = envMap?.texture || null;
    if (renderer.isWebGLRenderer) canvas.addEventListener('webglcontextlost', onLost);
    surface.replaceWith(canvas);
    // Wait until Three has finished dispatching the context-loss event.
    queueMicrotask(() => {
      if (old.isWebGLRenderer) {
        // Release Three's listeners on the shared geometries *before*
        // another context can own them. dispose() only releases GPU
        // allocations. It preserves the arrays and the print canvases.
        dispose(scene);
        dispose(interior.scene);
      }
      previous?.dispose();
      old.dispose();
    });
    verified.clear();
    width = height = 0;
    resize();
    paint();
    refresh();
  }
  function restore() {
    if (lost || !recovery) return;
    const target = recovery;
    recovery = null;
    let next;
    try {
      next = hardware(target);
    } catch {
      // Keep CPU rendering if the browser cannot recreate all GL resources.
      return;
    }
    switchDriver(next);
  }
  function onLost(e) {
    e?.preventDefault();
    if (lost) return;
    if (renderer.isWebGLRenderer) {
      try {
        const next = software();
        if (e) {
          recovery = canvas;
          recovery.addEventListener('webglcontextrestored', restore, { once: true });
        }
        switchDriver(next);
        return;
      } catch {
        // Canvas creation can also be disabled by a browser policy.
      }
    }
    lost = true;
    clearTimeout(roomTimer);
    observer.disconnect();
    canvas.hidden = true;
    failed();
  }
  function disposeAll() {
    lost = true;
    observer.disconnect();
    clearTimeout(roomTimer);
    recovery?.removeEventListener('webglcontextrestored', restore);
    recovery = null;
    canvas.removeEventListener('webglcontextlost', onLost);
    dispose(scene);
    dispose(interior.scene);
    envMap?.dispose();
    renderer.dispose();
    canvas.remove();
    roomImage.remove();
  }
  if (renderer.isWebGLRenderer) canvas.addEventListener('webglcontextlost', onLost);
  observer.observe(host);
  observer.observe(backdrop);
  resize();
  if (lost) {
    disposeAll();
    throw Error('Canvas unavailable');
  }
  function angles() {
    return { spin: reward?.rotation.y || 0, tip: reward?.rotation.x || 0 };
  }
  return { prepare, rest, open, show, clearPrize, checkCurrency, angles, dispose: disposeAll };
}
