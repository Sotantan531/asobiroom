import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHero } from '../../src/art';
import type { MiniContext, MiniSim, MiniView } from '../../src/contracts';
import { createVolcano } from '../../src/mini/volcano/sim';
import { createVolcanoView } from '../../src/mini/volcano/view';

const params = new URLSearchParams(location.search);
let id = Number(params.get('id') || 35);
const quality = Number(params.get('quality') || 2);
const focus = Number(params.get('focus') || 0),
  seed = Number(params.get('seed') || 4),
  level = Number(params.get('level') || 2);
const active = (params.get('active') || '0123').split('').map(Number);
const play = params.has('play'),
  idle = params.has('idle');
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.125, 250);
const renderer = new T.WebGLRenderer({ antialias: quality > 0, alpha: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = quality > 0;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const room = new RoomEnvironment();
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(room).texture;
scene.environmentIntensity = 0.34;
room.dispose();
pmrem.dispose();
const heroes = await Promise.all([0, 1, 2, 3].map((i) => createHero(i, quality > 0)));
const overlay = document.querySelector('main')!;
const status = document.querySelector('aside')!;
status.hidden = !play && !params.has('hud');
let app: MiniView, sim: MiniSim;
const local = (params.get('local') || String(focus)).split('').map(Number);
const ctx: MiniContext = { quality, scene, camera, focus, heroes, overlay, sound() {}, local };
let refresh: () => void = () => {};
let setup: () => void = () => {};
if (params.has('chrome')) {
  const [{ artDefs }, { createMatch }, { controls }, { miniLive, miniScreen }, { gameInfo }] =
    await Promise.all([
      import('../../src/ui/art'),
      import('../../src/game/engine'),
      import('../../src/input'),
      import('../../src/ui/mini'),
      import('../../src/mini/catalog'),
    ]);
  await import('../../src/ui/base.css');
  await import('../../src/ui/board.css');
  await import('../../src/ui/mini.css');
  overlay.id = 'overlay';
  overlay.style.setProperty('--round', 'inherit');
  document.body.insertAdjacentHTML('beforeend', artDefs() + '<div id="ui"></div><div id="controls"></div>');
  const ui = document.getElementById('ui')!,
    pads = document.getElementById('controls')!;
  setup = () => {
    const match = createMatch(
      { mode: 'adventure', humans: local.length, heroes: [0, 1, 2, 3], game: id, level },
      seed,
    );
    match.challenge.id = id;
    match.challenge.players = active;
    ui.innerHTML = miniScreen(match, focus, false);
    pads.innerHTML = controls(gameInfo(id), local);
    refresh = () => miniLive(ui, pads, sim, match, focus);
  };
  setup();
  await document.fonts.ready;
}
const keys = new Set<string>();
window.onkeydown = (e) => {
  if (e.code === 'KeyR') reset();
  else keys.add(e.code);
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => keys.clear();
window.onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  render();
};
function tick() {
  const inputs = [0, 1, 2, 3].map((i) =>
    i !== focus || !(play || idle)
      ? null
      : {
          x: Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
          y: Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')),
          a: keys.has('Space') || keys.has('KeyX'),
          b: keys.has('ShiftLeft') || keys.has('KeyZ'),
        },
  );
  sim.tick(inputs, level);
}
function reset() {
  sim = createVolcano(id, seed, active);
}
function render(dt = 0) {
  const start = performance.now();
  app.update(sim, dt);
  refresh();
  const update = performance.now() - start;
  renderer.render(scene, camera);
  if (!status.hidden) {
    const hud = sim.hud!(focus);
    status.innerText = [
      sim.time.toFixed(1) + 's',
      hud.rank + '位',
      hud.speed && hud.speed + 'km/h',
      hud.distance && hud.distance + 'm',
      sim.done ? 'FINISH' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }
  return {
    update,
    render: performance.now() - start - update,
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    memory: renderer.info.memory,
  };
}
function show(t: number) {
  if (sim.time > t) reset();
  const prev = sim.time;
  while (sim.time < t - 1 / 120 && !sim.done) tick();
  return { ...render(sim.time - prev), time: sim.time, order: sim.order, people: (sim as any).people };
}
async function mount(initial = false) {
  const allReady = new Promise<void>((resolve) => (T.DefaultLoadingManager.onLoad = () => resolve()));
  const start = performance.now();
  app?.dispose();
  app = createVolcanoView(id, ctx);
  const build = performance.now() - start;
  reset();
  await allReady;
  console.log('build', build.toFixed(1), 'ms');
  if (initial && params.has('defer')) return;
  return show(Number(params.get('t') || 0));
}
// A capture run can reuse one renderer and set of heroes across all stages.
// This also exercises stage disposal, orientation changes and HUD replacement.
async function select(next: number, players: number[] = local) {
  id = next;
  if (players !== local) local.splice(0, local.length, ...players);
  setup();
  await mount(true);
}
await mount(true);
Object.assign(window, { lab: { show, get: () => ({ sim, scene, camera, renderer }), render, mount, select } });
if (play) {
  let prev = performance.now(),
    left = 0;
  function animate(now: number) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    left += dt;
    while (left >= 1 / 60) {
      tick();
      left -= 1 / 60;
    }
    render(dt);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
