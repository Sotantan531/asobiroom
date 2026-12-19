// Software view for devices without a usable WebGL context. Keep the same
// perspective, selection rays, stage bodies, locks, support map and FP screens.
import { colors } from './arena.js?v=20261220';
import { POST_H } from './assembly.js?v=20261220';
const loops = [
  [0, 4, 6, 2],
  [1, 3, 7, 5],
  [0, 1, 5, 4],
  [2, 6, 7, 3],
  [0, 2, 3, 1],
  [4, 5, 7, 6],
];
export function software(T) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d');
  const v = new T.Vector3(),
    normal = new T.Vector3(),
    eye = new T.Vector3();
  const xyz = (p, q) => {
    v.set(...p).applyMatrix4(q);
    return v.clone();
  };
  let w,
    h,
    dpr = 1;
  function render(scene, camera, { robot, posts, selected, fpPanels, fpScreenCanvas }) {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const jobs = [];
    const project = (point) => {
      const { x, y, z } = v.copy(point).project(camera);
      return [((1 + x) * w) / 2, ((1 - y) * h) / 2, z];
    };
    const depth = (p) => camera.position.distanceToSquared(p);
    function drawShape(pos, faces, m, color, text, selected) {
      const vs = pos.map((p) => xyz(p, m)),
        xy = vs.map(project);
      faces.forEach((face) => {
        const a = vs[face[0]],
          b = vs[face[1]],
          d = vs[face[2]];
        normal.subVectors(b, a).cross(eye.subVectors(d, a)).normalize();
        if (normal.dot(eye.subVectors(camera.position, a)) < 0) return;
        const pts = face.map((i) => xy[i]);
        if (pts.some((p) => Math.abs(p[2]) > 1)) return;
        const center = face.reduce((s, i) => s.add(vs[i]), new T.Vector3()).divideScalar(face.length);
        const bright = Math.min(0.55, Math.max(0.02, 0.29 - normal.y * 0.22 + normal.x * 0.17));
        jobs.push({
          z: depth(center),
          draw() {
            c.beginPath();
            for (const p of pts) c.lineTo(p[0], p[1]);
            c.closePath();
            c.fillStyle = color;
            c.fill();
            c.fillStyle = 'rgba(3,14,41,' + bright + ')';
            c.fill();
            c.lineWidth = selected ? 2.8 : 0.55;
            c.strokeStyle = selected ? '#ffed6e' : '#18294388';
            c.stroke();
            if (text) {
              const x = project(center),
                span = Math.min(
                  Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])),
                  Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1])),
                );
              if (span > 7) {
                c.fillStyle = '#fff';
                c.font = '900 ' + Math.round(span * 0.49) + 'px Arial';
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.fillText(text, x[0], x[1]);
              }
            }
          },
        });
      });
    }
    function box(m, w, h, d, color, text, selected) {
      drawShape(
        Array.from({ length: 8 }, (_, i) => [i & 1 ? w : -w, i & 2 ? h : -h, i & 4 ? d : -d]),
        loops,
        m,
        color,
        text,
        selected,
      );
    }
    function ball(m, p, r, color, ellipse = 1) {
      const center = xyz(p, m),
        a = project(center),
        dist = depth(center);
      if (Math.abs(a[2]) > 1) return;
      const rad = Math.max(1, (h * camera.projectionMatrix.elements[5] * r) / (2 * Math.sqrt(dist)));
      jobs.push({
        z: dist,
        draw() {
          c.beginPath();
          c.ellipse(a[0], a[1], rad, rad * ellipse, 0, 0, Math.PI * 2);
          const g = c.createRadialGradient(a[0] - 0.4 * rad, a[1] - 0.39 * rad, 0, a[0], a[1], rad);
          g.addColorStop(0, '#f7ffff');
          g.addColorStop(0.32, color);
          g.addColorStop(1, '#182b51');
          c.fillStyle = g;
          c.fill();
        },
      });
    }
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c172e');
    bg.addColorStop(1, '#315a74');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    for (const radius of [4.85, 6.92, 7.21, 9, 11.3, 11.7, 14]) {
      c.strokeStyle = '#5579a1';
      c.lineWidth = 1;
      c.beginPath();
      let prev = false;
      for (let j = 0; j <= 72; j++) {
        const a = (j * Math.PI) / 36,
          [x, y, z] = project(v.set(radius * Math.sin(a), -0.175, radius * Math.cos(a)));
        if (Math.abs(z) > 1) {
          prev = false;
          continue;
        }
        if (prev) c.lineTo(x, y);
        else c.moveTo(x, y);
        prev = true;
      }
      c.stroke();
    }
    const base = new T.Matrix4().makeTranslation(0, 0.16, 0);
    const at = jobs.length;
    box(base, 3.15, 0.36, 3.15, '#455f7c');
    for (let j = at; j < jobs.length; j++) jobs[j].z += 1e4;
    for (const p of posts)
      if (p.g.visible)
        box(p.g.matrixWorld, 0.305, POST_H / 2, 0.305, colors[p.color], String(p.num), p.i === selected);
    for (const r of robot) {
      if (!r.g.visible) continue;
      const mat = new T.Matrix4().compose(r.g.position, r.g.quaternion, new T.Vector3(1, 1, 1));
      const color = r.red ? '#f05746' : '#239cc4',
        scale = r.g.scale.x;
      for (const j of r.joints || []) ball(r.g.matrixWorld, j.p, j.r * scale, '#cddfeb');
      if (r.style === 'head') {
        ball(mat, [0, 0, 0], 0.59 * scale, color, 0.87);
        ball(mat, [0, -0.027 * scale, 0.32 * scale], 0.494 * scale, '#fff5de', 0.8);
        for (const s of [-1, 1]) ball(mat, [s * 0.157 * scale, 0, 0.76 * scale], 0.073 * scale, '#0a1c36', 1.57);
        ball(mat, [0.27 * scale, 0.56 * scale, -0.18 * scale], 0.125 * scale, '#ffb22c');
        continue;
      }
      for (let i = 0; i < r.b.shapes.length; i++) {
        const s = r.b.shapes[i],
          q = r.b.shapeOrientations[i],
          p = r.b.shapeOffsets[i];
        const m = mat
          .clone()
          .multiply(new T.Matrix4().compose(v.copy(p), new T.Quaternion().copy(q), new T.Vector3(1, 1, 1)));
        const finish =
          r.style === 'board'
            ? '#91bddf'
            : r.deckPost !== undefined
              ? '#bbcfde'
              : r.style === 'prop'
                ? '#ffbd45'
                : i
                  ? '#19273a'
                  : color;
        if (s.halfExtents) box(m, ...s.halfExtents.toArray(), finish);
        else if (s.vertices)
          drawShape(
            s.vertices.map((v) => v.toArray()),
            s.faces,
            m,
            finish,
          );
        else if (s.radius) ball(m, [0, 0, 0], s.radius, finish);
      }
    }
    for (const { screen } of fpPanels) {
      const a = xyz([-0.625, 0.415, 0], screen.matrixWorld),
        b = xyz([0.625, 0.415, 0], screen.matrixWorld),
        d = xyz([-0.625, -0.415, 0], screen.matrixWorld);
      if (normal.subVectors(d, a).cross(eye.subVectors(b, a)).dot(eye.subVectors(camera.position, a)) <= 0)
        continue;
      const [u, t, f] = [a, b, d].map(project);
      if ([u, t, f].some((q) => Math.abs(q[2]) > 1)) continue;
      jobs.push({
        z: depth(a),
        draw() {
          c.save();
          c.transform(
            (t[0] - u[0]) / 512,
            (t[1] - u[1]) / 512,
            (f[0] - u[0]) / 384,
            (f[1] - u[1]) / 384,
            u[0],
            u[1],
          );
          c.drawImage(fpScreenCanvas, 0, 0);
          c.restore();
        },
      });
    }
    jobs.sort((a, b) => b.z - a.z);
    jobs.forEach((job) => job.draw());
    info.render.calls = jobs.length;
  }
  const info = { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } };
  return {
    domElement: canvas,
    info,
    render,
    setPixelRatio(r) {
      dpr = r;
    },
    setSize(width, height) {
      w = width;
      h = height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    dispose() {
      canvas.width = canvas.height = 1;
    },
  };
}
