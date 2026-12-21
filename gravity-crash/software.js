// Reuse the physical scene and the articulated pilot on browsers with no GL.
// Only the arena is fixed. Keep both its colour and depth for the next frame.
import { MeshRaster } from '../asobi-raster.js?v=2';
import { TOP } from './assembly.js?v=20261220';

// Project each articulated part along the arena key light. A soft elliptical
// footprint is sufficient at the scale of a numbered support. The 4 corners
// of each face keep their own shade as a block is lowered.
function supportLight(light) {
  const shadows = [];
  const sx = light.x / light.y,
    sz = light.z / light.y;
  return (geometry, robot) => {
    const { position: p, color } = geometry.attributes;
    let n = 0;
    for (const { g, size } of robot) {
      const e = g.matrixWorld.elements;
      if (e[13] < TOP - 0.07) continue;
      const f = (shadows[n++] ??= {});
      const h = e[13] - TOP;
      f.x = e[12] - sx * h;
      f.z = e[14] - sz * h;
      const width = Math.hypot(e[0] * size[0], e[4] * size[1], e[8] * size[2]);
      const depth = Math.hypot(e[2] * size[0], e[6] * size[1], e[10] * size[2]);
      f.ix = 1 / (0.23 + width * 0.72 + h * 0.05) ** 2;
      f.iz = 1 / (0.23 + depth * 0.72 + h * 0.05) ** 2;
      f.weight = 0.79 / (1 + 0.23 * h);
    }
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i);
      if (h < 0.48) continue;
      const x = p.getX(i) + sx * (TOP - h),
        z = p.getZ(i) + sz * (TOP - h);
      let occ = 0;
      for (let k = 0; k < n; k++) {
        const s = shadows[k],
          dx = x - s.x,
          dz = z - s.z;
        occ = Math.max(occ, s.weight * (1 - dx * dx * s.ix - dz * dz * s.iz));
      }
      color.setXYZ(i, 1 - occ, 1 - 0.93 * occ, 1 - 0.78 * occ);
    }
  };
}

export function software(T) {
  const canvas = document.createElement('canvas'),
    raster = new MeshRaster(T, canvas),
    c = raster.ctx,
    point = new T.Vector3();
  raster.light = { x: -0.347, y: 0.825, z: 0.447, ambient: 0.43, strength: 0.89 };
  const shade = supportLight(raster.light);
  let dpr = 1;
  const info = { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } };

  // The numbered support is always outlined on top of the robot, just like
  // the depth-independent highlight in the WebGL view.
  function highlight(halo, outline) {
    function project(o, index) {
      point
        .fromBufferAttribute(o.geometry.attributes.position, index)
        .applyMatrix4(o.matrixWorld)
        .applyMatrix4(raster.view);
      point.x = (point.x + 1) * 0.5 * canvas.width;
      point.y = (1 - point.y) * 0.5 * canvas.height;
      return Math.abs(point.z) <= 1;
    }
    c.save();
    c.beginPath();
    let visible = true;
    for (const i of [0, 1, 3, 2]) {
      if (!project(halo, i)) visible = false;
      c.lineTo(point.x, point.y);
    }
    if (visible) {
      c.globalAlpha = halo.material.opacity;
      c.fillStyle = '#ffea83';
      c.fill();
    }
    c.globalAlpha = 1;
    c.beginPath();
    for (let i = 0; i < outline.geometry.attributes.position.count; i += 2) {
      if (!project(outline, i)) continue;
      c.moveTo(point.x, point.y);
      if (project(outline, i + 1)) c.lineTo(point.x, point.y);
    }
    c.lineJoin = 'round';
    c.strokeStyle = '#563909aa';
    c.lineWidth = 3.4 * dpr;
    c.stroke();
    c.strokeStyle = '#fff6a8';
    c.lineWidth = 1.6 * dpr;
    c.stroke();
    c.restore();
  }
  function paint(o) {
    info.render.calls++;
    info.render.triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    raster.object(o);
  }
  return {
    domElement: canvas,
    info,
    shadowMap: {},
    setPixelRatio(r) {
      dpr = r;
    },
    setSize(width, height) {
      const k = Math.min(dpr, 1340 / width, 1060 / height, Math.sqrt(820000 / (width * height)));
      if (Math.round(width * k) !== canvas.width || Math.round(height * k) !== canvas.height || !raster.image)
        raster.resizeSurface(width, height, k);
    },
    render(scene, camera, robot) {
      info.render.calls = info.render.triangles = 0;
      raster.project(scene, camera);
      if (raster.background(scene)) {
        scene.traverseVisible((o) => {
          if (o.isMesh && o.userData.stageStatic) paint(o);
        });
        raster.saveBackground();
      }
      let halo, outline;
      scene.traverseVisible((o) => {
        if (o.isLineSegments) outline = o;
        if (!o.isMesh || o.userData.stageStatic) return;
        if (o.userData.supports) shade(o.geometry, robot);
        if (!o.material.depthTest) halo = o;
        else paint(o);
      });
      c.putImageData(raster.image, 0, 0);
      if (outline && halo) highlight(halo, outline);
    },
    dispose() {
      raster.resizeSurface(1, 1, 1);
    },
  };
}
