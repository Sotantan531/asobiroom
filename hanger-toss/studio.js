import { meshTools, disposeModel } from '../asobi-mesh.js?v=20261220';
import { textures } from './textiles.js?v=20261220';
import { furnish } from './rooms.js?v=20261220';
import { coatHanger, coatRack } from './props.js?v=20261220';
import { RoomView } from './drawing.js?v=20261220b';
import { lens } from './lens.js?v=20261220b';
import { LIMIT } from './simulation.js?v=20261222quick';

export function studio(T, sim, { glCanvas, flatCanvas, onChange }) {
  const focus = lens(T, sim),
    { camera } = focus;
  const touch = matchMedia('(pointer:coarse)').matches;
  const scene = new T.Scene(),
    stage = new T.Group();
  let flat = null;
  const keep = new Set();
  const Batch = meshTools(T);
  let gl = null,
    gpu = false,
    room,
    cutaway;
  let mode = 'play',
    port,
    heading = null,
    dpr = 1;
  try {
    const context = glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (context) {
      gl = new T.WebGLRenderer({ canvas: glCanvas, context, antialias: true, alpha: false });
      gl.outputColorSpace = T.SRGBColorSpace;
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = T.PCFSoftShadowMap;
      gpu = true;
    }
  } catch {
    gl?.dispose();
    gl = null;
  }
  scene.background = new T.Color('#f1dfc6');
  const tex = textures(T);
  for (const map of Object.values(tex)) keep.add(map);
  scene.environment = tex.reflection;
  scene.environmentIntensity = 0.61;
  const sun = new T.DirectionalLight('#fff0d4', 2.23);
  sun.castShadow = true;
  const size = touch ? 768 : 1280;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.normalBias = 0.006;
  sun.shadow.bias = -0.00014;
  const fill = new T.DirectionalLight('#c5eaff', 0.59);
  fill.position.set(1, 2, -3);
  scene.add(new T.HemisphereLight('#fffdf8', '#b38a68', 1.54), sun, sun.target, fill, stage);
  const prototype = coatHanger(T, Batch, tex.wood);
  const hangers = Array.from({ length: LIMIT + 3 }, () => prototype.clone());
  const ready = hangers.at(-1);
  const rack = coatRack(T, Batch);
  const racks = sim.racks.map((_, i) => {
    const r = i ? rack.clone() : rack;
    if (i) {
      const paint = r.getObjectByName('lacquer');
      paint.material = paint.material.clone();
    }
    return r;
  });
  scene.add(...racks, ...hangers);
  const q = new T.Quaternion(),
    v = new T.Vector3();
  function activate(enabled) {
    gpu = enabled;
    glCanvas.hidden = !gpu;
    flatCanvas.hidden = gpu;
    if (!gpu) {
      flat ??= new RoomView(T, flatCanvas);
      flat.resize(focus.width, focus.height, dpr);
    } else if (flat) {
      flat.dispose();
      flat = null;
    }
  }
  activate(gpu);
  function lost(e) {
    e.preventDefault();
    // Detach r170's disposal hooks while the old context is lost. Reuse
    // CPU-side meshes and maps on restore. Disposing them later would ask
    // the restored context to delete the old VAOs and buffers.
    const resources = new Set(keep);
    scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
      if (o.shadow) resources.add(o.shadow);
    });
    for (const resource of resources) resource.dispose();
    activate(false);
    onChange();
  }
  function restored() {
    for (const map of keep) map.needsUpdate = true;
    activate(!!gl);
    onChange();
  }
  glCanvas.addEventListener('webglcontextlost', lost);
  glCanvas.addEventListener('webglcontextrestored', restored);
  function load(data) {
    room = data;
    flat?.invalidate();
    disposeModel(stage, keep);
    cutaway = furnish(T, Batch, stage, data, tex, touch);
    const k = Math.max(4, (room.end + 3) * 0.57);
    const middle = (room.end - 3) * 0.5;
    sun.target.position.set(0, 0.23, middle);
    sun.position.set(-4.9, Math.max(6.8, room.roomHeight * 1.69), middle + 2.7);
    Object.assign(sun.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 0.1, far: 21 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  function resize(w, h) {
    focus.resize(w, h);
    dpr = Math.min(
      window.devicePixelRatio || 1,
      touch ? 1.85 : 2,
      Math.sqrt((touch ? 1500000 : 2650000) / (w * h)),
    );
    if (gpu) {
      gl.setPixelRatio(dpr);
      gl.setSize(w, h, false);
    }
    if (!gpu) flat.resize(w, h, dpr);
  }
  function view(kind, box, margins) {
    mode = kind;
    port = box;
    if (mode === 'menu') focus.menu();
    else focus.play(margins);
  }
  function hero() {
    const distance =
      (0.36 * camera.projectionMatrix.elements[5] * 0.5 * focus.height) /
      Math.max(1, Math.min(port.height, port.width * 0.79));
    ready.quaternion.copy(camera.quaternion);
    ready.rotateZ(-0.235);
    ready.rotateY(0.38);
    ready.rotateX(0.13);
    const x = ((port.left + port.width * 0.5) / focus.width) * 2 - 1,
      y = 1 - ((port.top + port.height * 0.5) / focus.height) * 2;
    const center = ready.position.set(x, y, 0).unproject(camera).sub(camera.position).normalize();
    center.multiplyScalar(distance / center.dot(camera.getWorldDirection(v))).add(camera.position);
    center.sub(v.set(0, 0.08, 0).applyQuaternion(ready.quaternion));
  }
  function draw(alpha = 1, replay = null) {
    const menu = mode === 'menu';
    const frame = replay?.pose;
    if (frame) {
      focus.highlight(frame, replay.point, replay.phase);
    }
    for (const [i, obj] of racks.entries()) {
      const r = sim.racks[i];
      obj.visible = r.on;
      if (!r.on) continue;
      const old = r.rod.previousPosition.x;
      const x = frame && i === sim.target ? frame.rodX : old + (r.x - old) * alpha;
      obj.position.set(x, r.y, r.z);
      const accent = i === sim.target ? '#ec6337' : i < sim.target ? '#359b7e' : '#60898f';
      if (accent !== obj.userData.accent) {
        obj.userData.accent = accent;
        obj.getObjectByName('lacquer').material.color.set(accent);
      }
    }
    for (let i = 0; i < LIMIT; i++) {
      const b = sim.active[i],
        obj = hangers[i];
      obj.visible = !!b && (!frame || b === sim.winner);
      if (!obj.visible) continue;
      if (frame) {
        obj.position.copy(frame.position);
        obj.quaternion.copy(frame.quaternion);
      } else {
        obj.position.copy(b.body.previousPosition).lerp(b.body.position, alpha);
        obj.quaternion.copy(b.body.previousQuaternion).slerp(q.copy(b.body.quaternion), alpha);
      }
    }
    for (let i = 0; i < 2; i++) {
      const pose = sim.placed[i],
        model = hangers[LIMIT + i];
      model.visible = !!pose;
      if (pose) {
        model.position.copy(pose.position);
        model.quaternion.copy(pose.quaternion);
      }
    }
    ready.visible =
      menu || (!frame && !sim.winner && (sim.active.length < LIMIT || sim.active.some((b) => b.failed)));
    if (menu) hero();
    else {
      ready.position.copy(sim.START);
      ready.rotation.set(0, heading ? Math.atan2(-heading[1], heading[0]) : -Math.PI / 2, 0);
    }
    const first = focus.firstPerson && !frame;
    cutaway(camera.position, first);
    if (gpu) {
      // A render can overlap the loss of the context before its event fires.
      const context = gl.getContext();
      if (!context.isContextLost()) {
        try {
          gl.render(scene, camera);
          return;
        } catch (error) {
          if (!context.isContextLost()) throw error;
        }
      }
      activate(false);
    }
    flat.draw(scene, camera, stage, hangers, racks, sun, first, menu);
  }
  function dispose() {
    glCanvas.removeEventListener('webglcontextlost', lost);
    glCanvas.removeEventListener('webglcontextrestored', restored);
    disposeModel(scene, keep);
    for (const t of keep) t.dispose();
    keep.clear();
    flat?.dispose();
    gl?.dispose();
  }
  return {
    focus,
    view,
    draw,
    resize,
    load,
    dispose,
    setHeading(h) {
      heading = h;
    },
    get gpu() {
      return gpu;
    },
    get info() {
      return gl?.info;
    },
    get ratio() {
      return dpr;
    },
  };
}
