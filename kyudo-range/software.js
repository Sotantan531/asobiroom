import { T, vec } from './engine.js?v=20261220';
import { MeshRaster } from '../asobi-raster.js?v=1';

export class CompatibilityRenderer extends MeshRaster {
  constructor(canvas) {
    super(T, canvas);
    this.last = -1;
    this.transparent = [];
  }
  setSize(w, h) {
    this.resizeSurface(w, h, Math.min(1.5, 1000 / w, 880 / h, Math.sqrt(520000 / (w * h))));
  }
  render(scene, camera, t) {
    if (t - this.last < 1 / 32) return false;
    this.last = t;
    this.project(scene, camera);
    if (this.background(scene)) {
      scene.traverseVisible((o) => {
        if (o.isMesh && o.userData.stageStatic) this.object(o);
      });
      this.saveBackground();
    }
    let string;
    this.transparent.length = 0;
    scene.traverseVisible((o) => {
      if (o.isLine) {
        string = o;
        return;
      }
      if (!o.isMesh || o.userData.stageStatic) return;
      if (o.material.transparent) this.transparent.push(o);
      else this.object(o);
    });
    for (const o of this.transparent) this.object(o);
    this.ctx.putImageData(this.image, 0, 0);
    if (string) {
      const points = string.geometry.attributes.position,
        c = this.ctx,
        p = vec();
      c.save();
      c.lineWidth = 1;
      c.strokeStyle = string.material.color.getStyle();
      c.globalAlpha = string.material.opacity;
      c.beginPath();
      for (let i = 0; i < points.count; i++) {
        p.fromBufferAttribute(points, i).applyMatrix4(string.matrixWorld).project(camera);
        if (p.z >= 1 || p.z < -1) continue;
        c.lineTo((1 + p.x) * 0.5 * this.width, (1 - p.y) * 0.5 * this.height);
      }
      c.stroke();
      c.restore();
    }
  }
}
