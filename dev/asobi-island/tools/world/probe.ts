import * as T from 'three';
import type { CameraMode, Island } from '../../src/contracts';
import { boardCurve } from '../../src/world';

export function probe(
  island: Island,
  camera: T.PerspectiveCamera,
  quality = 2,
  mode: CameraMode | 'travel' = 'turn',
) {
  const blocked: Record<string, Record<string, number>> = {};
  const ray = new T.Raycaster();
  const axis = new T.Vector3();
  const side = new T.Vector3();
  const aim = new T.Vector3();
  const right = new T.Vector3(1, 0, 0);
  const hero = [
    [0, 0.2],
    [0, 1.5],
    [0, 2.8],
    [0, 4.35],
    [-1, 2],
    [1, 2],
    [-0.88, 3.72],
    [0.88, 3.72],
  ];
  const candidates: T.Mesh[] = [];
  const hits: T.Intersection[] = [];
  const travel = mode === 'travel';
  const samples = travel ? [0.23, 0.5, 0.77] : [0];
  for (let n = 0; n < island.spots.length - (travel ? 1 : 0); n++)
    for (const f of samples) {
      const shot = island.view(n, travel ? 'turn' : mode, camera.aspect, 1);
      const pos = travel ? boardCurve(island.spots, n, f) : island.spots[n];
      if (travel) {
        const end = island.view(n + 1, 'turn', camera.aspect, 1);
        const delta = pos.clone().sub(island.spots[n].clone().lerp(island.spots[n + 1], f));
        shot.eye.lerp(end.eye, f).add(delta);
        shot.target.lerp(end.target, f).add(delta);
        shot.fov += f * (end.fov - shot.fov) + 4 * Math.sin(f * Math.PI);
      }
      camera.position.copy(shot.eye);
      camera.lookAt(shot.target);
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const frame = {
        time: 1,
        dt: 1 / 60,
        round: 1,
        bridge: 3,
        active: Math.round(n + f),
        camera,
        quality,
        overview: false,
        focus: pos,
      };
      island.update(frame);
      island.root.updateMatrixWorld(true);
      candidates.length = 0;
      island.root.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        if (o.material.transparent && o.material.opacity < 0.65) return;
        if (o.material.depthTest === false || o.material.depthWrite === false) return;
        // Instance composition depends on camera. Clear stale ray cull bounds.
        if (o instanceof T.InstancedMesh) o.boundingSphere = null;
        candidates.push(o);
      });
      side.copy(right).applyQuaternion(camera.quaternion);
      for (const [x, y] of hero) {
        aim.copy(pos).addScaledVector(side, x);
        aim.y += y;
        ray.far = axis.subVectors(aim, shot.eye).length() - 0.12;
        ray.set(shot.eye, axis.normalize());
        hits.length = 0;
        ray.intersectObjects(candidates, false, hits);
        if (hits.length) {
          const o = hits[0].object;
          const name = o.name || o.parent?.name || o.type;
          const list = (blocked[n + f] ??= {});
          list[name] = (list[name] ?? 0) + 1;
        }
      }
    }
  return blocked;
}
