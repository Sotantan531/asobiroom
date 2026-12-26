import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHero } from '../../src/art';
import { gameInfo } from '../../src/mini/catalog';
import { used } from './actions';
import { createJungle } from '../../src/mini/jungle/sim';
import { createJungleView } from '../../src/mini/jungle/view';
import { type Jungle, seats } from '../../src/mini/jungle/rules/base';
import type { MiniContext, MiniView } from '../../src/contracts';
import { artDefs } from '../../src/ui/art';
import { controls, InputHub } from '../../src/input';
import { miniScreen, miniLive } from '../../src/ui/mini';
import { createMatch } from '../../src/game/engine';
import '../../src/ui/base.css';
import '../../src/ui/board.css';
import '../../src/ui/mini.css';

const query = new URLSearchParams(location.search);
const quality = Number(query.get('q') ?? 2),
  seed = Number(query.get('seed') ?? 962),
  level = Number(query.get('level') ?? 2);
const active = (query.get('active') ?? '0123').split('').map(Number);
const focus = Number(query.get('focus') ?? active[0]),
  local = (query.get('local') ?? String(focus)).split('').map(Number);
const get = (id: string) => document.getElementById(id)!;
document.body.insertAdjacentHTML('afterbegin', artDefs());
const renderer = new T.WebGLRenderer({
  canvas: get('sea') as HTMLCanvasElement,
  antialias: quality > 0,
  preserveDrawingBuffer: true,
});
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = quality > 0;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
if (quality > 0) {
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.34;
  room.dispose();
  pmrem.dispose();
}
const camera = new T.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 600);
const heroes = await Promise.all(seats.map((i) => createHero(i, quality > 0)));
const audio: string[] = [];
const ctx: MiniContext = {
  local,
  scene,
  camera,
  heroes,
  overlay: get('overlay'),
  sound: (name) => audio.push(name),
  focus,
  quality,
};
const hub = new InputHub(get('controls'));
let view: MiniView | undefined, sim: Jungle;
let stepTime = 0,
  frameRemainder = 0,
  paused = false,
  runId = 0;
const match = createMatch({ mode: 'free', humans: local.length, level, heroes: [0, 1, 2, 3], game: 19 }, seed);
match.challenge.players = active;
const clock = () => performance.now();
function start(id: number, course = seed) {
  view?.dispose();
  view = undefined;
  if (ctx.overlay.childElementCount || scene.children.length) throw Error('Stage left scene content');
  for (const a of heroes) if (a.root.parent) throw Error('Hero still attached');
  audio.length = 0;
  const t = clock();
  match.challenge.id = id;
  sim = createJungle(id, course, active) as Jungle;
  view = createJungleView(id, ctx);
  if (!query.has('bare')) {
    get('ui').innerHTML = miniScreen(match, focus, false);
    hub.configure(local, controls(gameInfo(id), local));
  }
  return clock() - t;
}
function paint(dt = 1 / 60) {
  view!.update(sim, dt);
  miniLive(get('ui'), get('controls'), sim, match, focus);
  renderer.render(scene, camera);
  Object.assign(window, { view, sim });
}
function play(id: number, realtime = true, course = seed) {
  const run = ++runId;
  start(id, course);
  hub.blocked = false;
  if (realtime) paint();
  paused = false;
  stepTime = clock();
  frameRemainder = 0;
  const animate = (now: number) => {
    if (run !== runId) return;
    const dt = Math.min(0.24, (now - stepTime) / 1000);
    if (!paused && !sim.done) {
      frameRemainder += dt;
      while (frameRemainder >= 1 / 60 && !sim.done) {
        sim.tick(hub.poll(), level);
        frameRemainder -= 1 / 60;
      }
      paint(dt);
    }
    stepTime = now;
    if (!sim.done) requestAnimationFrame(animate);
  };
  if (realtime) requestAnimationFrame(animate);
}
function tick(n = 1, render = true) {
  for (let i = 0; i < n && !sim.done; i++) sim.tick(hub.poll(), level);
  if (render) paint();
  else miniLive(get('ui'), get('controls'), sim, match, focus);
  const { label, primary } = sim.hud(focus);
  return { frame: sim.frame, done: sim.done, scores: sim.scores.slice(), label, primary };
}
addEventListener('keydown', (ev) => {
  if (!view || ev.repeat) return;
  if (ev.code === 'KeyR') play(match.challenge.id);
  if (ev.code === 'KeyP') {
    paused = !paused;
    hub.blocked = paused;
  }
});
function shot(id: number, time: number) {
  const build = start(id);
  const command = seats.map(() => null);
  for (let k = 0; k < Math.round(time * 60) && !sim.done; k++) sim.tick(command, level);
  paint();
  const { calls, triangles } = renderer.info.render;
  return { build, calls, triangles, ...renderer.info.memory, time: sim.time };
}
function audit(id: number) {
  const build = start(id);
  const command = seats.map(() => null);
  let updates = 0,
    total = 0;
  const wrong = new Set<string>();
  const visible = new Set<number>();
  let count = 0,
    left = 1,
    right = -1,
    top = -1,
    bottom = 1,
    clipped = 0;
  const clip = new T.Vector3();
  do {
    const t = clock();
    view!.update(sim, 1 / 60);
    total += clock() - t;
    updates++;
    scene.updateMatrixWorld(true);
    scene.traverse((obj) => {
      if (obj.matrixWorld.elements.some((n) => !Number.isFinite(n))) wrong.add(obj.name + ' transform');
    });
    for (const i of seats) {
      const p = heroes[i].root;
      const group = p.parent;
      if (group?.visible) {
        visible.add(i);
        if (!active.includes(i)) wrong.add('inactive ' + i + ' appeared');
        if (local.includes(i)) {
          const actor = (sim as any).people[i];
          if (!actor.out && !actor.finished && !actor.fall) {
            clip.set(0, 1, 0).applyMatrix4(group.matrixWorld).project(camera);
            top = Math.max(top, clip.y);
            bottom = Math.min(bottom, clip.y);
            left = Math.min(left, clip.x);
            right = Math.max(right, clip.x);
            if (Math.abs(clip.x) > 0.96 || Math.abs(clip.y) > 0.94 || Math.abs(clip.z) >= 1) clipped++;
          }
        }
      }
    }
    if (!sim.done) for (let k = 0; k < 16 && !sim.done; k++) sim.tick(command, level);
    else if (count === 0) count++;
    else break;
  } while (true);
  if (!audio.length) wrong.add('missing cue');
  for (const i of active) if (!visible.has(i)) wrong.add('missing ' + i);
  const allocations = new Set<unknown>();
  const record = (o: T.EventDispatcher<any>) => {
    if (allocations.has(o)) return;
    allocations.add(o);
    o.addEventListener('dispose', () => allocations.delete(o));
  };
  scene.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh) return;
    if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
      if (!(obj instanceof T.Sprite)) {
        record(obj.geometry);
        const pos = obj.geometry.getAttribute('position');
        for (const x of pos.array) if (!Number.isFinite(x)) wrong.add(obj.name + ' vertices');
        if (obj.geometry.index)
          for (const x of obj.geometry.index.array) if (x >= pos.count) wrong.add(obj.name + ' index');
      }
      record(obj.material);
      if (obj.material.map) record(obj.material.map);
      if (obj instanceof T.InstancedMesh) record(obj);
    }
  });
  const allocated = allocations.size;
  view!.dispose();
  view = undefined;
  if (allocations.size) wrong.add(allocations.size + ' unreleased resources');
  if (scene.children.length || ctx.overlay.childElementCount) wrong.add('scene or overlay leak');
  const extent = [left, right, bottom, top].map((x) => Math.round(100 * x));
  if (clipped) wrong.add(clipped + ' clipped local players');
  return {
    build,
    updates,
    average: total / updates,
    allocated,
    audio: audio.length,
    extent,
    issues: [...wrong],
  };
}
Object.assign(window, {
  shot,
  audit,
  ctx,
  scene,
  camera,
  renderer,
  T,
  play,
  tick,
  hub,
  actionUsed: () => used(sim, focus),
});
if (query.has('play')) play(Number(query.get('play')));
else if (query.has('id')) shot(Number(query.get('id')), Number(query.get('at') ?? 1));
