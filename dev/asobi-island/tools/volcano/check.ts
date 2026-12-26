import * as T from 'three';
import { createVolcano } from '../../src/mini/volcano/sim';
import { createVolcanoView } from '../../src/mini/volcano/view';
import type { Volcanic } from '../../src/mini/volcano/stage/base';
import type { Volcano } from '../../src/mini/volcano/sim/base';
import type { MiniContext } from '../../src/contracts';
const overlay = document.querySelector('main')!;
async function audit(id: number, seed: number, aspect: number, active: number[]) {
  const heroes = [0, 1, 2, 3].map(() => ({ root: new T.Group(), pose() {}, dispose() {} }));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, aspect, 0.08, 340);
  const ctx: MiniContext = {
    scene,
    camera,
    heroes,
    overlay,
    sound() {},
    focus: active[0],
    quality: 1,
    local: active,
  };
  const sim = createVolcano(id, seed, active) as Volcano;
  const view = createVolcanoView(id, ctx) as Volcanic<Volcano>;
  let samples = 0,
    border = 0,
    out = 0,
    updates = 0,
    maxX = 0,
    minY = 1,
    maxY = -1;
  let firstOut = '';
  const begin = performance.now(),
    point = new T.Vector3();
  while (!sim.done) {
    view.update(sim, 4 / 60);
    updates++;
    // A forgotten label-pool flush duplicates the previous frame's world tags.
    if (overlay.querySelectorAll('.ve-tag').length > 16)
      throw Error('World tag pool grew beyond its capacity in ' + id);
    for (const [i, a] of view.actors.entries()) {
      if (!active.includes(i) && a.model.visible) throw Error('Non-player appeared at seat ' + i);
      if (!a.model.visible) continue;
      if ((sim as any).people?.[i]?.lost || (sim as any).people?.[i]?.finished) continue;
      const m = a.model;
      point.copy(m.position);
      point.y += m.scale.y * 1.25;
      point.project(camera);
      samples++;
      if (!Number.isFinite(point.x + point.y + point.z)) throw Error('Invalid screen coordinates');
      maxX = Math.max(maxX, Math.abs(point.x));
      minY = Math.min(point.y, minY);
      maxY = Math.max(point.y, maxY);
      if (Math.abs(point.x) > 0.92 || point.y < -0.54 || point.y > 0.69) border++;
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) {
        out++;
        if (!firstOut) firstOut = sim.time.toFixed(2) + 's, ' + (i + 1) + 'P';
      }
    }
    for (let n = 0; n < 4 && !sim.done; n++) sim.tick([], seed % 4);
  }
  view.update(sim, 1 / 60);
  const ms = performance.now() - begin;
  let calls = 0,
    triangles = 0;
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.visible) {
      calls++;
      triangles +=
        ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) *
        (o instanceof T.InstancedMesh ? o.count : 1);
    }
  });
  view.dispose();
  if (scene.children.length || overlay.children.length || heroes.some((h) => h.root.parent))
    throw Error('Scene retained');
  if (camera.fov !== 45 || camera.near !== 0.08 || camera.far !== 340) throw Error('Camera not restored');
  return {
    id,
    seed,
    aspect,
    active,
    samples,
    border,
    out,
    firstOut,
    calls,
    triangles,
    range: [maxX, minY, maxY].map((n) => +n.toFixed(2)),
    ms: +(ms / updates).toFixed(3),
  };
}
Object.assign(window, { audit });
