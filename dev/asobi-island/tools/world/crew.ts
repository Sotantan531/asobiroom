/** Trace from the board camera to nearby racers. This check needs canvas for
 * atlas construction, but it does not require a WebGL driver or a readback.
 */
import * as T from 'three';
import { composeCrew } from '../../src/view/compose';
import { createIsland } from '../../src/world';
import { createMatch } from '../../src/game/engine';
export function crewProbe() {
  const scene = new T.Scene(),
    island = createIsland(scene);
  const s = createMatch({ humans: 4, game: 9, mode: 'adventure', level: 1, heroes: [0, 1, 2, 3] }, 199);
  const issues: string[] = [];
  let samples = 0;
  for (const aspect of [16 / 9, 844 / 342, 1.5]) {
    const camera = new T.PerspectiveCamera(36, aspect, 0.1, 600);
    for (const party of [
      [7, 8, 5, 3],
      [44, 46, 43, 42],
      [61, 60, 59, 63],
    ]) {
      s.active = 0;
      s.players.forEach((p, i) => (p.pos = party[i]));
      const n = party[0],
        view = island.view(n, 'turn', aspect, 1);
      const peers: number[] = [];
      composeCrew(view, s, island.spots, aspect, peers);
      camera.position.copy(view.eye);
      camera.lookAt(view.target);
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const frame = {
        time: 1,
        dt: 1 / 60,
        round: 1,
        bridge: 3,
        active: n,
        camera,
        quality: 3,
        overview: false,
        peers,
      };
      island.update(frame);
      island.root.updateMatrixWorld(true);
      const candidates: T.Mesh[] = [];
      island.root.traverseVisible((o) => {
        if (
          !(o instanceof T.Mesh) ||
          !o.material.depthWrite ||
          !o.material.depthTest ||
          (o.material.transparent && o.material.opacity < 0.65)
        )
          return;
        if (o instanceof T.InstancedMesh) o.boundingSphere = null;
        candidates.push(o);
      });
      const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      for (const id of party) {
        for (const [x, y] of [
          [0, 0.22],
          [-0.44, 0.32],
          [0.44, 0.32],
          [0, 1.5],
          [0, 2.5],
          [0, 3.1],
          [-0.55, 3.28],
          [0.55, 3.28],
        ]) {
          const target = island.spots[id].clone().addScaledVector(right, x);
          target.y += y;
          const axis = target.sub(view.eye),
            distance = axis.length();
          const ray = new T.Raycaster(view.eye, axis.normalize(), 0, distance - 0.1);
          const hit = ray.intersectObjects(candidates, false)[0];
          samples++;
          if (hit)
            issues.push(
              [aspect.toFixed(2), n, id, x, y, hit.object.name || hit.object.parent?.name, hit.instanceId].join(
                '/',
              ),
            );
        }
      }
    }
  }
  island.dispose();
  return { samples, issues };
}
