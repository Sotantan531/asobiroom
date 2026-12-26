import * as T from 'three';
import { createFeature } from '../../src/mini/feature/sim';
import { createFeatureView } from '../../src/mini/feature/view';
import type { MiniContext } from '../../src/contracts';
import type { Stage } from '../../src/mini/feature/stage/common';
import type { Raft } from '../../src/mini/feature/sim/raft';
import type { Boulder } from '../../src/mini/feature/sim/boulder';
import type { Cart } from '../../src/mini/feature/sim/cart';

const overlay = document.querySelector('main')!;
export function inspect(id: number, seed: number, ratio: number, focus: number, colliders = false) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, ratio, 0.05, 250);
  const heroes = [0, 1, 2, 3].map(() => ({ root: new T.Group(), pose() {}, dispose() {} }));
  const ctx: MiniContext = { scene, camera, focus, heroes, overlay, sound() {}, quality: 1 };
  const app = createFeatureView(id, ctx) as Stage & { update(s: Raft | Cart | Boulder, dt: number): void };
  const state = createFeature(id, seed) as Raft | Cart | Boulder;
  let left = 0,
    top = 0,
    bottom = 0,
    out = 0,
    tot = 0,
    nearPortal = 0;
  let minY = 1,
    maxY = -1,
    minX = 1,
    maxX = -1,
    maxHead = 0,
    maxFeet = 1,
    blocked = 0;
  const hits: number[] = [],
    lost: number[] = [],
    actor = app.actors[focus];
  const p = state.people[focus];
  const visible = new T.Vector3(),
    feet = new T.Vector3(),
    head = new T.Vector3(),
    eye = new T.Vector3();
  const ray = new T.Raycaster();
  let last = -1;
  const begin = performance.now();
  let updates = 0;
  while (!state.done) {
    for (let m = 0; m < 4 && !state.done; m++) state.tick([], seed % 4);
    app.update(state, 4 / 60);
    updates++;
    if (('lost' in p && p.lost) || ('finished' in p && (p.finished || p.out))) continue;
    tot++;
    const model = actor.model;
    const scale = model.scale.y;
    eye.copy(model.position).y +=
      ('slide' in p && (p.slide || p.stun) ? 0.79 : id === 36 && 'stun' in p && p.stun ? 0.77 : 1.37) * scale;
    feet.copy(model.position).project(camera);
    head.copy(model.position).y += 1.79 * scale;
    head.project(camera);
    visible.copy(eye).project(camera);
    if (!Number.isFinite(visible.x) || !Number.isFinite(visible.y)) throw new Error('Invalid camera');
    if (Math.abs(visible.x) > 0.93) left++;
    if (visible.y > 0.68) top++;
    if (visible.y < -0.66) bottom++;
    minX = Math.min(minX, visible.x);
    maxX = Math.max(maxX, visible.x);
    minY = Math.min(minY, visible.y);
    maxY = Math.max(maxY, visible.y);
    maxFeet = Math.min(maxFeet, feet.y);
    maxHead = Math.max(maxHead, head.y);
    if (Math.abs(visible.x) > 1 || Math.abs(visible.y) > 1 || !model.visible) {
      out++;
      if (lost.length < 10) lost.push(+state.time.toFixed(2));
    }
    if (id === 36 && colliders) {
      const mine = (app as any).mine;
      const walls = [mine.wide, ...mine.narrow, mine.banner, mine.finale].filter(
        (q) => q.visible && Math.abs(q.position.z - eye.z) < 16,
      );
      if (!walls.length) continue;
      nearPortal++;
      for (const m of walls) m.updateMatrixWorld(true);
      const distance = camera.position.distanceTo(eye);
      ray.set(camera.position, eye.clone().sub(camera.position).normalize());
      ray.far = distance - 0.18;
      const collision = ray.intersectObjects(walls, false)[0];
      if (collision) {
        blocked++;
        if (last < state.time - 0.25) {
          hits.push(+state.time.toFixed(2));
          last = state.time;
          if (new URLSearchParams(location.search).has('detail')) {
            console.log(
              'collision ' +
                JSON.stringify({
                  seed,
                  at: state.time,
                  pos: camera.position.toArray(),
                  hero: eye.toArray(),
                  p,
                  object:
                    collision.object === mine.wide
                      ? 'wide'
                      : mine.narrow.includes(collision.object)
                        ? 'twin'
                        : collision.object === mine.banner
                          ? 'banner'
                          : 'finish',
                  point: collision.object.worldToLocal(collision.point).toArray(),
                }),
            );
          }
        }
      }
    }
  }
  const ms = +(performance.now() - begin).toFixed(2);
  app.dispose();
  if (scene.children.length || overlay.childElementCount) throw Error('Stage did not detach');
  return {
    id,
    seed,
    focus,
    ratio,
    tot,
    ms,
    per: +(ms / updates).toFixed(3),
    left,
    top,
    bottom,
    out,
    range: [minX, maxX, minY, maxY, maxHead, maxFeet].map((q) => +q.toFixed(2)),
    blocked,
    nearPortal,
    hits,
    lost,
  };
}
Object.assign(window, { inspect });
