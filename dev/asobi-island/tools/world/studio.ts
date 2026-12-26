import { audit } from './audit';
import { probe } from './probe';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeCrab, makeDolphin, makeCrocodile, makeMonkey } from '../../src/world/animals';
import { createIsland } from '../../src/world';

const query = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({
  antialias: !query.has('fast'),
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
document.body.append(renderer.domElement);
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !query.has('fast');
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setSize(innerWidth, innerHeight, false);
const camera = new T.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 600);
const scene = new T.Scene();
if (query.has('animals')) {
  const fill = new T.HemisphereLight(0xffffed, 0xffe1c5, 1.55);
  const sun = new T.DirectionalLight(0xfff2ce, 2.45);
  const rim = new T.DirectionalLight(0xe9faff, 0.64);
  rim.position.set(3, 5, -4);
  sun.position.set(-5, 9, 5);
  scene.add(fill, sun, rim);
  scene.background = new T.Color(0xbee6ff);
  const animals = [makeCrab(), makeDolphin(), makeMonkey(), makeCrocodile()];
  animals.forEach((a) => scene.add(a.root));
  const look = (i = 0, _mode = '', round = 1, t = 1) => {
    const a = animals[i];
    animals.forEach((b) => (b.root.visible = a === b));
    a.pose(t, (round - 1) * 0.5);
    const center = new T.Vector3(0, [1.682, 0.06, 1.55, 0.583][i], 0);
    camera.position
      .set(Math.sin((t - 1) * 1.32), 0.25, Math.cos((t - 1) * 1.32))
      .multiplyScalar([7.5, 6, 6, 6][i])
      .add(center);
    camera.lookAt(center);
    renderer.render(scene, camera);
    return renderer.info.render;
  };
  Object.assign(window, { look, animals, T, camera, scene, renderer });
  look();
} else {
  if (!query.has('fast'))
    scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.34;
  const t0 = performance.now();
  const island = createIsland(scene);
  const cost = performance.now() - t0;
  let ground = new T.Group();
  scene.add(ground);
  if (query.has('proxy')) {
    const stand = new T.Mesh(
      new T.CapsuleGeometry(0.94, 2.52, 6, 12),
      new T.MeshStandardMaterial({ color: 0xb20014 }),
    );
    stand.position.y = 2.2;
    stand.castShadow = true;
    ground.add(stand);
    if (query.has('crew'))
      for (const [i, k] of [-1, 1, 2].entries()) {
        const other = stand.clone();
        other.material = new T.MeshStandardMaterial({ color: [0x009ddd, 0x499318, 0xffb326][i] });
        other.scale.setScalar(0.91);
        other.position
          .set(k * 3.72, 2.002, -0.64 - 1.46 * Math.abs(k))
          .applyAxisAngle(new T.Vector3(0, 1, 0), -0.465);
        ground.add(other);
      }
  }
  let mode = query.get('mode') || 'title',
    n = Number(query.get('n') || 7);
  const look = (tile = n, kind = mode, round = 1, time = 1, dur = 3) => {
    n = tile;
    mode = kind;
    const view = island.view(n, mode as any, innerWidth / innerHeight, time);
    if (kind === 'goal' && query.has('treasure')) {
      const u = Math.min(1, Math.max(0, (time - 0.1) / 2.8));
      const raised = u * u * (3 - 2 * u);
      view.eye.lerp(view.target, 0.16 * raised);
      view.target.y += 1.65 * raised;
    }
    camera.position.copy(view.eye);
    camera.lookAt(view.target);
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const overview = kind === 'title' || kind === 'map';
    ground.visible = !overview;
    ground.position.copy(island.spots[n]);
    island.update({
      active: kind === 'title' ? -1 : n,
      overview,
      round,
      bridge: dur,
      victoryTime: mode === 'goal' ? time : undefined,
      camera,
      quality: query.has('fast') ? 0 : 2,
      dt: 1 / 60,
      time,
    });
    renderer.render(scene, camera);
    return { ...renderer.info.render, memory: renderer.info.memory, cost };
  };
  function cpuProfile(quality: number) {
    const timings: number[] = [];
    const start = performance.now();
    for (let i = 0; i < 324; i++) {
      const active = i % 81,
        time = i / 60;
      const view = island.view(active, 'turn', camera.aspect, time);
      camera.position.copy(view.eye);
      camera.lookAt(view.target);
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const t0 = performance.now();
      island.update({ camera, dt: 1 / 60, quality, active, overview: false, bridge: 3, time, round: 2 });
      island.root.updateMatrixWorld();
      timings.push(performance.now() - t0);
    }
    timings.sort((a, b) => a - b);
    return {
      init: cost,
      all: performance.now() - start,
      median: timings[162],
      p95: timings[307],
      p99: timings[320],
    };
  }
  Object.assign(window, { look, camera, scene, island, renderer, T, probe, audit, cpuProfile });
  if (!query.has('probe') && !query.has('lab')) console.log('metrics', look());
  if (query.has('play')) renderer.setAnimationLoop((t) => look(n, mode, 1, t * 0.001));
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      look((81 + n + (e.key === 'ArrowRight' ? 1 : -1)) % 81, 'turn');
    if (e.key === 'm') look(n, 'map');
    if (e.key === 't') look(n, 'title');
  });
}
