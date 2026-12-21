import * as T from './vendor/three.module.min.js';
import { MeshRaster } from '../asobi-raster.js?v=6';
import { BallFinish } from './finish.js?v=20261220';

// Prefilter the fine cloth and veneer to avoid shimmering wood grain at
// grazing angles. Reuse the painted textures and the same indexed cutouts.
function finish(mesh, cloth) {
  const source = mesh.material.map.image;
  const map = document.createElement('canvas');
  map.width = cloth ? 384 : source.width;
  map.height = cloth ? 768 : 76;
  const ctx = map.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, map.width, map.height);
  // Bake in the warmer overhead lights. The cloth receives a diffuse
  // wash and the rails retain their shadowed sides from the normal pass.
  if (cloth) {
    const image = ctx.getImageData(0, 0, map.width, map.height);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] += 12;
      pixels[i + 1] *= 0.936;
      pixels[i + 2] *= 0.871;
    }
    ctx.putImageData(image, 0, 0);
  }
  const item = new T.Mesh(mesh.geometry, mesh.material.clone());
  item.material.map = new T.CanvasTexture(map);
  return item;
}

// The table, cushions, lamps and cue share the GPU meshes and poses.
// Keep the contact shadows on the cloth. The near rails and pocket
// liners remain in the depth buffer while a ball rolls into the throat.
export class PoolSurface extends MeshRaster {
  constructor(sheet) {
    super(T, document.createElement('canvas'));
    this.finish = BallFinish.fromSheet(sheet.image);
    this.veneers = new Map();
    this.light = { x: -0.37, y: 0.868, z: 0.327, ambient: 0.56, strength: 0.64 };
    this.drawMesh = (obj) => {
      if (!obj.isMesh) return;
      const replacement = this.veneers.get(obj);
      if (replacement) replacement.matrixWorld.copy(obj.matrixWorld);
      this.object(replacement || obj);
    };
  }
  draw(ctx, club, lens, pose, dpr) {
    const { w, h, camera } = lens;
    const k = Math.min(dpr, Math.sqrt(960000 / (w * h)));
    if (Math.round(w * k) !== this.width || Math.round(h * k) !== this.height) this.resizeSurface(w, h, k);
    if (!this.veneers.size) {
      this.veneers.set(club.table.baize, finish(club.table.baize, true));
      this.veneers.set(club.table.rails, finish(club.table.rails, false));
    }
    this.project(club.scene, camera);
    if (this.background(club.scene, club.fixtures.visible)) {
      club.room.traverseVisible(this.drawMesh);
      this.saveBackground();
    }
    this.object(club.set.shadow);
    if (club.cue.visible) this.object(club.cue);
    for (const b of pose) if (b.visible) this.finish.draw(this, camera, b);
    this.ctx.putImageData(this.image, 0, 0);
    ctx.drawImage(this.canvas, 0, 0, w, h);
  }
  release() {
    this.canvas.width = this.canvas.height = 1;
  }
}
