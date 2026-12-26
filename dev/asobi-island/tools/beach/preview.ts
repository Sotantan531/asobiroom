import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { MiniContext, MiniSim, MiniView, Input } from '../../src/contracts';
import { createHero } from '../../src/art';
import { artDefs } from '../../src/ui/art';
import { miniScreen, miniLive } from '../../src/ui/mini';
import { createMatch } from '../../src/game/engine';
import { controls, InputHub } from '../../src/input';
import { gameInfo } from '../../src/mini/catalog';
import { createBeach } from '../../src/mini/beach/sim';
import { createBeachView } from '../../src/mini/beach/view';
import '../../src/ui/base.css';
import '../../src/ui/board.css';
import '../../src/ui/mini.css';

const params = new URLSearchParams(location.search);
const quality = Number(params.get('quality') || 1);
const heroes = await Promise.all([0, 1, 2, 3].map((i) => createHero(i, quality > 0)));
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.125, 250);
// Automated touch checks still build the entire scene, advance the rigs
// and project every marker. They do not need a canvas or PMREM shaders.
const renderer = params.has('ui-only')
  ? undefined
  : new T.WebGLRenderer({ antialias: quality > 0, preserveDrawingBuffer: true });
if (renderer) {
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = quality > 0;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);
  const env = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env).texture;
  scene.environmentIntensity = 0.34;
  env.dispose();
  pmrem.dispose();
}
const overlay = document.getElementById('overlay')!;
const ui = document.getElementById('ui')!;
const pads = document.getElementById('controls')!;
const hub = new InputHub(pads);
document.body.insertAdjacentHTML('beforeend', artDefs());
const sounds: string[] = [];
const play = params.has('play');
const scripted = params.has('manual');
const active = (params.get('active') || '0123').split('').map(Number);
const focus = active.includes(Number(params.get('focus'))) ? Number(params.get('focus')) : active[0];
const local = (params.get('local') || String(focus)).split('').map(Number);
const level = Number(params.get('level') || 2);
const seed = Number(params.get('seed') || 4);
const ctx: MiniContext = {
  quality,
  scene,
  camera,
  focus,
  heroes,
  overlay,
  sound(name) {
    sounds.push(name);
  },
  local,
};
let current = 0,
  app: MiniView | undefined,
  sim: MiniSim,
  refresh = () => {};
let paused = false;
function reset() {
  sim = createBeach(current, seed, active);
  sounds.length = 0;
  hub.clear();
  paused = false;
}
function tick(manual?: (Input | null)[]) {
  sim.tick(manual ?? (play || scripted ? hub.poll() : [null, null, null, null]), level);
}
function draw(dt = 0, paint = !!renderer) {
  if (!app) throw Error('No stage mounted');
  const start = performance.now();
  app.update(sim, dt);
  refresh();
  const update = performance.now() - start;
  if (paint) {
    if (!renderer) throw Error('Rendering was disabled for this input-only run');
    renderer.render(scene, camera);
  }
  return {
    id: current,
    time: +sim.time.toFixed(3),
    scores: sim.scores,
    order: sim.order,
    sounds: sounds.length,
    update: +update.toFixed(1),
    calls: renderer?.info.render.calls ?? 0,
    triangles: renderer?.info.render.triangles ?? 0,
    memory: { ...renderer?.info.memory },
    label: sim.hud?.(focus).label,
  };
}
function show(t: number, manual?: (Input | null)[]) {
  if (t < sim.time - 1 / 120) reset();
  const previous = sim.time;
  // Feed the performers a few preceding frames. No intermediate WebGL draws.
  while (sim.time < t - 1 / 120 && !sim.done) {
    tick(manual);
    if (t - sim.time > 0.008 && t - sim.time < 0.24) app?.update(sim, 1 / 60);
  }
  return draw(Math.min(0.1, sim.time - previous));
}
function detach() {
  app?.dispose();
  app = undefined;
  if (scene.children.length || overlay.childElementCount || heroes.some((h) => h.root.parent))
    throw Error('Stage leaked actors or DOM nodes');
  return { ...renderer?.info.memory };
}
async function mount(id: number) {
  detach();
  current = id;
  const match = createMatch(
    { mode: 'adventure', humans: local.length, heroes: [0, 1, 2, 3], game: id, level },
    seed,
  );
  match.challenge.id = id;
  match.challenge.players = active;
  ui.innerHTML = miniScreen(match, focus, false);
  hub.configure(local, controls(gameInfo(id), local));
  refresh = () => miniLive(ui, pads, sim, match, focus);
  reset();
  const ready = new Promise<void>((resolve) => {
    const manager = T.DefaultLoadingManager;
    let busy = false;
    manager.onStart = () => {
      busy = true;
    };
    manager.onLoad = () => resolve();
    app = createBeachView(id, ctx);
    if (!busy) resolve();
  });
  await ready;
  refresh();
  await document.fonts.ready;
}
window.onkeydown = (e) => {
  if (e.code === 'KeyR') reset();
  if (e.code === 'Escape') paused = !paused;
};
ui.onclick = (e) => {
  if ((e.target as Element).closest('button')) paused = !paused;
};
window.onresize = () => {
  renderer?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (app) draw();
};
if (!params.has('defer')) {
  await mount(Number(params.get('id') || 1));
  show(Number(params.get('t') || 0));
}
Object.assign(window, {
  lab: {
    show,
    draw,
    mount,
    detach,
    reset,
    tick,
    get: () => ({ sim, scene, camera, renderer, app, sounds, hub }),
  },
});
if (play) {
  let previous = performance.now(),
    left = 0;
  function animate(now: number) {
    const dt = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    if (app && !paused && !sim.done) {
      left += dt;
      while (left >= 1 / 60) {
        tick();
        left -= 1 / 60;
      }
      draw(dt);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
