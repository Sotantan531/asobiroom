import * as T from 'three';

/** Pose one articulated model repeatedly, copying each bone's world matrix into
 * its own draw batch. The owner Workshop disposes shared meshes and textures. */
export class Repeater {
  private readonly parts: { bone: T.Mesh; batch: T.InstancedMesh }[] = [];
  private cursor = 0;
  constructor(
    parent: T.Object3D,
    readonly model: T.Object3D,
    readonly max: number,
  ) {
    model.removeFromParent();
    model.traverse((bone) => {
      if (!(bone instanceof T.Mesh)) return;
      const batch = new T.InstancedMesh(bone.geometry, bone.material, max);
      batch.name = bone.name + ' × ' + max;
      batch.count = 0;
      batch.frustumCulled = false;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.castShadow = bone.castShadow;
      batch.receiveShadow = bone.receiveShadow;
      parent.add(batch);
      this.parts.push({ bone, batch });
    });
  }
  add(tint?: T.Color) {
    if (this.cursor >= this.max) throw Error('Unexpected ' + this.model.name + ' count');
    this.model.updateMatrixWorld(true);
    for (const { bone, batch } of this.parts) {
      batch.setMatrixAt(this.cursor, bone.matrixWorld);
      if (tint) batch.setColorAt(this.cursor, tint);
    }
    this.cursor++;
  }
  finish() {
    for (const { batch } of this.parts) {
      batch.count = this.cursor;
      batch.visible = this.cursor > 0;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
    this.cursor = 0;
  }
}
