import { T } from './three.js?v=20261220';
import { SPEC, BALL_R, PIN_COM } from './physics.js?v=20261220';
import { pinGeometry } from './resin.js?v=20261220b';

import { Ambient } from './ambient.js?v=20261220';
export class Neighbors extends Ambient {
  constructor(parent, ids, material) {
    super(ids);
    this.temp = new T.Object3D();
    this.pins = new T.InstancedMesh(pinGeometry(13), material, 10 * ids.length);
    this.balls = new T.InstancedMesh(
      new T.SphereGeometry(BALL_R, 16, 10),
      new T.MeshStandardMaterial({ roughness: 0.23 }),
      ids.length,
    );
    for (const mesh of [this.pins, this.balls]) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
  }
  update(data, dt) {
    const until = super.update(data, dt);
    if (!this.changed) return until;
    const lane = data.lane;
    this.pins.count = this.balls.count = 0;
    const obj = this.temp;
    for (const bay of this.bays) {
      if (bay.id === lane) continue;
      const center = bay.id * SPEC.lanePitch;
      if (bay.moving && bay.age < 2.75) {
        obj.position.set(center + bay.x, BALL_R, 0.08 - bay.age * 7.2);
        obj.rotation.set((-bay.age * 7.2) / BALL_R, 0, 0);
        obj.updateMatrix();
        const i = this.balls.count++;
        this.balls.setMatrixAt(i, obj.matrix);
        this.balls.setColorAt(i, new T.Color(bay.id % 2 ? 0xe7435d : 0x28a9da));
      }
      for (const pin of this.spots) {
        const seed = bay.seeds[pin.id - 1];
        const t = bay.moving ? Math.max(0, bay.age - 2.55 - 0.22 * seed) : 0;
        obj.position.set(center + pin.x, PIN_COM + 0.001, pin.z);
        obj.rotation.set(0, 0, 0);
        if (t > 0 && t < 2.48) {
          const angle = Math.min(1.52, 6 * t * (0.78 + 0.6 * seed));
          obj.position.x += (seed - 0.5) * Math.min(0.39, t * 0.6);
          obj.position.z -= Math.min(0.48, t * 0.95);
          obj.position.y = PIN_COM - 0.088 * (1 - Math.cos(angle));
          obj.rotation.set(-angle, 3 * (seed - 0.5), 0, 'YXZ');
          if (t > 1.6) {
            obj.position.z -= (t - 1.6) * 2.5;
            obj.position.y -= Math.max(0, t - 2.18);
          }
        } else if (t >= 2.48) {
          obj.position.y += Math.max(0, 1.07 - (t - 2.48) * 2.1);
        }
        obj.updateMatrix();
        this.pins.setMatrixAt(this.pins.count++, obj.matrix);
      }
    }
    this.balls.instanceMatrix.needsUpdate = this.pins.instanceMatrix.needsUpdate = true;
    if (this.balls.instanceColor) this.balls.instanceColor.needsUpdate = true;
    return until;
  }
}
