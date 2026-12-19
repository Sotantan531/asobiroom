import { rackSegments, hangerSegments } from './rig.js?v=20261220';
import { visible, opacity } from './layout.js?v=20261220';

// Emergency projection when a mobile browser denies or loses WebGL2.
// Same world, camera and finite rack, cached room between throws.
export function drawing(T, canvas, lens) {
  const ctx = canvas.getContext('2d'),
    roomLayer = document.createElement('canvas');
  const c = roomLayer.getContext('2d');
  const { camera, project } = lens;
  const p = new T.Vector3(),
    rot = new T.Euler();
  const faces = [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 3, 7, 5],
  ];
  let ratio = 1,
    cached = false;
  function resize(w, h, dpr) {
    ratio = dpr;
    roomLayer.width = canvas.width = Math.round(w * ratio);
    roomLayer.height = canvas.height = Math.round(h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cached = false;
  }
  function roomView(room) {
    const layers = [];
    const gradient = c.createLinearGradient(0, 0, 0, lens.height);
    gradient.addColorStop(0, '#d6e7ef');
    gradient.addColorStop(1, '#ecd4af');
    c.fillStyle = gradient;
    c.fillRect(0, 0, lens.width, lens.height);
    for (const { kind, material, center, size, rotation, edge, ghost } of room.objects) {
      if (!visible(edge, camera.position) || kind !== 'box') continue;
      rot.fromArray(rotation);
      const vertices = [];
      for (let i = 0; i < 8; i++) {
        p.set(
          (i & 1 ? 0.5 : -0.5) * size[0],
          (i & 2 ? 0.5 : -0.5) * size[1],
          (i & 4 ? 0.5 : -0.5) * size[2],
        ).applyEuler(rot);
        vertices.push(project([center[0] + p.x, center[1] + p.y, center[2] + p.z]));
      }
      for (const [face, indices] of faces.entries()) {
        const points = indices.map((i) => vertices[i]);
        if (points.some((q) => q[2] > 1 || q[2] < -1)) continue;
        const base = center[1];
        const priority = base < 0 ? 5 : edge ? 4 : base < 0.004 ? 3 : base < 0.01 ? 2.5 : base < 0.02 ? 2 : 0;
        const depth = priority + points.reduce((d, v) => d + v[2], 0);
        layers.push({
          points,
          depth,
          shade: [0.07, 0.105, 0.18, 0, 0.13, 0.055][face],
          alpha: opacity(ghost, camera.position, lens.firstPerson),
          color: material.surface === 'window' ? '#9bddea' : material.color,
        });
      }
    }
    layers.sort((a, b) => b.depth - a.depth);
    for (const { points, shade, alpha, color } of layers) {
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.fill();
      c.globalAlpha = alpha * shade;
      c.fillStyle = '#202a25';
      c.fill();
      c.globalAlpha = alpha * 0.13;
      c.strokeStyle = '#18283a';
      c.lineWidth = 0.6;
      c.stroke();
    }
    c.globalAlpha = 1;
    cached = true;
  }
  function segments(object, isRack) {
    const list = isRack ? rackSegments : hangerSegments.slice(0, 4);
    const at = (v) => project(p.fromArray(v).applyQuaternion(object.quaternion).add(object.position).toArray());
    for (const [j, [a, b, r]] of list.entries()) {
      const [x, y, z] = at(a),
        [u, v, d] = at(b);
      if (z > 1 || d > 1 || z < -1 || d < -1) continue;
      const distance = -p.applyMatrix4(camera.matrixWorldInverse).z;
      const radius = Math.max(0.95, (r * camera.projectionMatrix.elements[5] * lens.height * 0.5) / distance);
      const fill = isRack ? (j === 0 ? '#ffc15c' : object.userData.accent) : j < 3 ? '#df7a2e' : '#deedf2';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.strokeStyle = '#153c3c';
      ctx.lineWidth = radius * 2 + 1.7;
      ctx.stroke();
      ctx.strokeStyle = fill;
      ctx.lineWidth = radius * 2;
      ctx.stroke();
    }
    if (!isRack) {
      const arc = hangerSegments.slice(4),
        tip = arc.at(-1);
      const path = [...arc.map((seg) => at(seg[0])), at(tip[1])];
      if (path.every((pt) => pt[2] < 1 && pt[2] > -1)) {
        const distance = -p.applyMatrix4(camera.matrixWorldInverse).z;
        const size = Math.max(1.8, (tip[2] * camera.projectionMatrix.elements[5] * lens.height) / distance);
        ctx.beginPath();
        for (const [x, y] of path) ctx.lineTo(x, y);
        ctx.strokeStyle = '#153c3c';
        ctx.lineWidth = size + 1.7;
        ctx.stroke();
        ctx.strokeStyle = '#deedf2';
        ctx.lineWidth = size;
        ctx.stroke();
      }
    }
  }
  function draw(room, racks, hangers) {
    if (!cached) roomView(room);
    ctx.drawImage(roomLayer, 0, 0, canvas.width / ratio, canvas.height / ratio);
    ctx.lineCap = 'round';
    for (const r of racks) if (r.visible) segments(r, true);
    for (const b of hangers) if (b.visible) segments(b, false);
  }
  return {
    resize,
    draw,
    invalidate() {
      cached = false;
    },
  };
}
