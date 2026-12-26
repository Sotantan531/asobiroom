import { T, vec } from './engine.js?v=kyudo20261227';
import { MeshRaster } from '../asobi-raster.js?v=kyudo20261227';

export class CompatibilityRenderer extends MeshRaster {
  constructor(canvas) {
    super(T, canvas);
    this.last = -1;
    this.transparent = [];
    this.strings = [];
    this.lineStart = vec();
    this.lineEnd = vec();
  }
  setSize(w, h) {
    this.resizeSurface(w, h, Math.min(1.5, 1000 / w, 880 / h, Math.sqrt(520000 / (w * h))));
  }
  render(scene, camera, t) {
    if (t - this.last < 1 / 32) return false;
    this.last = t;
    this.project(scene, camera);
    // Cache the fixed paper, pins, shadows and standing marks together
    // with the hall. A competition changing targets can keep a fixed camera.
    if (this.background(scene, scene.userData.rangeLayout)) {
      this.transparent.length = 0;
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.userData.stageStatic) return;
        if (o.material.transparent) this.transparent.push(o);
        else this.object(o);
      });
      for (const o of this.transparent) this.object(o);
      this.saveBackground();
    }
    this.strings.length = this.transparent.length = 0;
    scene.traverseVisible((o) => {
      if (o.isLine) {
        this.strings.push(o);
        return;
      }
      if (!o.isMesh || o.userData.stageStatic) return;
      if (o.material.transparent) this.transparent.push(o);
      else this.object(o);
    });
    for (const o of this.transparent) this.object(o);
    this.ctx.putImageData(this.image, 0, 0);
    for (const string of this.strings) this.drawString(string, camera);
  }
  drawString(string, camera) {
    const points = string.geometry.attributes.position;
    const c = this.ctx,
      a = this.lineStart,
      b = this.lineEnd;
    const front = -camera.near,
      back = -camera.far;
    this.model.multiplyMatrices(camera.matrixWorldInverse, string.matrixWorld);
    c.save();
    c.lineWidth = 1;
    c.strokeStyle = string.material.color.getStyle();
    c.globalAlpha = string.material.opacity;
    c.beginPath();
    // In kai the nock is behind the eye. Clip each half of the string
    // separately or the two visible tips get joined across the target.
    for (let i = 1; i < points.count; i++) {
      a.fromBufferAttribute(points, i - 1).applyMatrix4(this.model);
      b.fromBufferAttribute(points, i).applyMatrix4(this.model);
      if ((a.z > front && b.z > front) || (a.z < back && b.z < back)) continue;
      if (a.z > front || a.z < back) a.lerp(b, ((a.z > front ? front : back) - a.z) / (b.z - a.z));
      if (b.z > front || b.z < back) b.lerp(a, ((b.z > front ? front : back) - b.z) / (a.z - b.z));
      a.applyMatrix4(camera.projectionMatrix);
      b.applyMatrix4(camera.projectionMatrix);
      c.moveTo((1 + a.x) * 0.5 * this.width, (1 - a.y) * 0.5 * this.height);
      c.lineTo((1 + b.x) * 0.5 * this.width, (1 - b.y) * 0.5 * this.height);
    }
    c.stroke();
    c.restore();
  }
}
