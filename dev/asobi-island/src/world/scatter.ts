import * as T from 'three';
import { Clay, v, ink, frame, type Point, type Tint } from './mesh';
import type { Workshop } from './workshop';

interface Copy {
  transform: T.Matrix4;
  tint: T.Color;
  center: Point;
  radius: number;
}
interface Options {
  near?: number;
  jungle?: boolean;
  clip?: boolean;
  shadow?: boolean;
  receive?: boolean;
  fade?: number;
  guard?: number;
}

/**
 * Draw the same family of sculpted objects in one or two submissions. Instance
 * lists are compacted as the camera moves, retaining a small guard band so the
 * shadows of nearby trees remain visible when their crowns leave the frame.
 */
export class Scatter {
  private copies: Copy[] = [];
  constructor(
    private name: string,
    private material: T.Material,
    private shape: Clay,
    private silhouette?: Clay,
    private options: Options = {},
  ) {}
  plant(p: Point, yaw: number, scale: number, tint: Tint = 0xffffff, sy = 1, sz = 1) {
    const m = frame(p, yaw, scale).scale(v(1, sy, sz));
    return this.instance(m, tint);
  }
  instance(transform: T.Matrix4, tint: Tint = 0xffffff) {
    const i = this.copies.length;
    this.copies.push({ transform, tint: ink(tint), center: v(), radius: 1 });
    return i;
  }
  finish(ws: Workshop) {
    const { options, copies, name, material } = this;
    if (!copies.length) return;
    const make = (clay: Clay, low = false) => {
      const g = clay.geometry();
      const mat = new T.InstancedMesh(g, material, copies.length);
      mat.name = name + (low ? ' • silhouette' : '');
      mat.castShadow = options.shadow ?? true;
      mat.receiveShadow = options.receive ?? true;
      mat.frustumCulled = false;
      mat.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mat.setColorAt(0, copies[0].tint);
      mat.instanceColor!.setUsage(T.DynamicDrawUsage);
      ws.root.add(mat);
      return mat;
    };
    const full = make(this.shape);
    const low = this.silhouette && make(this.silhouette, true);
    const box = full.geometry.boundingSphere!;
    for (const { transform, center } of copies) center.copy(box.center).applyMatrix4(transform);
    for (const c of copies) c.radius = box.radius * c.transform.getMaxScaleOnAxis();
    const frustum = new T.Frustum(),
      projection = new T.Matrix4();
    const previous = v(400, 0, 0),
      dir = v(),
      look = v();
    let projectionX = 0,
      projectionY = 0;
    const sphere = new T.Sphere();
    let active = -2,
      peerKey = -1,
      quality = -1,
      overview = false;
    const delta = v(),
      ray = v();
    const count = (m: T.InstancedMesh, n: number) => {
      m.visible = n > 0;
      m.count = n;
      if (n === 0) return;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    };
    ws.ticks.push(({ camera, quality: q, active: target, overview: far }) => {
      const eye = camera.position;
      camera.getWorldDirection(look);
      const px = camera.projectionMatrix.elements[0],
        py = camera.projectionMatrix.elements[5];
      if (
        active === target &&
        (!options.clip || peerKey === ws.peerKey) &&
        q === quality &&
        far === overview &&
        previous.distanceToSquared(eye) < 0.027 &&
        look.dot(dir) > 0.9997 &&
        px === projectionX &&
        py === projectionY
      )
        return;
      projectionX = px;
      projectionY = py;
      previous.copy(eye);
      dir.copy(look);
      active = target;
      peerKey = ws.peerKey;
      quality = q;
      overview = far;
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      const length =
        target < 0
          ? 0
          : ray
              .subVectors(ws.focus, eye)
              .setY(ws.focus.y + 2.1 - eye.y)
              .length();
      ray.normalize();
      const budget = options.near ?? 37;
      const near = budget * (q < 1 ? 0.63 : q === 1 ? 0.85 : q === 2 ? 1 : 1.35);
      const clip = (options.clip ?? false) && !far && target >= 0;
      let hi = 0,
        lo = 0;
      const treeline = options.jungle && !far && active >= 56;
      for (const c of copies) {
        if (treeline) continue;
        const { center, radius, transform, tint } = c;
        sphere.center.copy(center);
        sphere.radius = radius + (options.guard ?? 3);
        if (!far && !frustum.intersectsSphere(sphere)) continue;
        const dist = delta.subVectors(center, eye).lengthSq();
        if (options.fade && dist > options.fade * options.fade) continue;
        if (clip) {
          const along = delta.dot(ray);
          if (along < length + 0.138 * radius && along > -radius) {
            const limit = 0.916 * radius + Math.max(0.2, (2.32 * along) / Math.max(0.01, length));
            if (dist - along * along < limit * limit) continue;
          }
          if (ws.peerKey && ws.blocksPeer(delta, dist, radius)) continue;
        }
        if (low && dist > near * near) {
          low.setMatrixAt(lo, transform);
          low.setColorAt(lo++, tint);
        } else {
          full.setMatrixAt(hi, transform);
          full.setColorAt(hi++, tint);
        }
      }
      count(full, hi);
      if (low) count(low, lo);
    });
  }
}
