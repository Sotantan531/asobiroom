import { T, Batch, TAU, pigment, sequence, smooth } from './engine.js?v=20261220';
import { TARGETS, TARGET } from './flight.js?v=20261220';
import { printSigns } from './signs.js?v=20261220';
import { buildDojo, windPetals } from './dojo.js?v=20261220';
import { buildArena } from './arena.js?v=20261220';

// Aligned with targetContains. The pivot of a fan is 15 cm below centre
// and its paper begins 35 mm from that pivot. Use the same outline on
// the record card, on the paper itself, and in the non-WebGL renderer.
export function printTarget(c, type, r) {
  c.save();
  const arc = (radius, fill = false) => {
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    fill ? c.fill() : c.stroke();
  };
  c.fillStyle = '#fff9e7';
  c.strokeStyle = '#18202a';
  if (type === 'fan') {
    const angle = Math.PI / 9;
    c.translate(0, (r * 0.15) / 0.32);
    c.beginPath();
    c.arc(0, 0, r, -8 * angle, -angle);
    c.arc(0, 0, (r * 0.035) / 0.32, -angle, -8 * angle, true);
    c.closePath();
    c.clip();
    c.fillStyle = '#fce9c1';
    c.fill();
    for (let i = 0; i <= 16; i++) {
      c.save();
      c.rotate(-angle - (i * 7 * angle) / 16);
      c.fillStyle = i % 2 ? '#b783482a' : '#fffdfb63';
      c.fillRect(0, 0, r, r * 0.061);
      c.fillStyle = '#a96435';
      c.fillRect(0, 0, r, r * 0.01);
      c.restore();
    }
    c.fillStyle = '#be3c2a';
    c.beginPath();
    c.arc(0, -r * 0.657, r * 0.154, 0, TAU);
    c.fill();
    c.strokeStyle = '#d0a24f';
    c.lineWidth = r * 0.054;
    arc(r * 0.963);
    c.strokeStyle = '#a83829';
    c.lineWidth = r * 0.031;
    arc(r * 0.915);
  } else if (type === 'gold') {
    const g = c.createRadialGradient(-r * 0.39, -r * 0.48, 0, 0, 0, r);
    g.addColorStop(0, '#fffbd0');
    g.addColorStop(0.52, '#ffce42');
    g.addColorStop(0.82, '#e79c1e');
    g.addColorStop(1, '#a66a18');
    c.fillStyle = g;
    arc(r, true);
    c.strokeStyle = '#fff3bb';
    c.lineWidth = r * 0.029;
    arc(0.872 * r);
  } else {
    arc(r, true);
    if (type === 'standard') {
      c.lineWidth = r * 0.112;
      for (const k of [0.066, 0.114, 0.162]) arc((k * r) / 0.18);
    }
    if (type === 'small') {
      c.fillStyle = '#161e2b';
      arc(r * 0.33, true);
    }
    if (type === 'line') {
      c.lineWidth = Math.max(0.63, r * 0.006);
      for (let j = 1; j <= 18; j++) arc((j * r) / 18);
      c.fillStyle = '#10202c';
      arc(0.02 * r, true);
    }
  }
  c.restore();
}

function paper(type) {
  const fan = type === 'fan',
    r = TARGETS[type].radius;
  const map = pigment(512, 512, (c, w, h) => {
    c.fillStyle = fan ? '#d1ad65' : '#fff8de';
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(256, 256);
    printTarget(c, type, 256);
    c.restore();
    const random = sequence(6809);
    for (let i = 0; i < 2800; i++) {
      c.fillStyle = i % 2 ? '#dcbe9626' : '#9672541f';
      c.fillRect(random() * w, random() * h, random() * 3.2, 0.9);
    }
  });
  const face = fan
    ? new T.RingGeometry(0.035, r, 64, 1, Math.PI / 9, (7 * Math.PI) / 9)
    : new T.CircleGeometry(r, 64);
  if (fan) {
    const a = face.attributes.position,
      uv = face.attributes.uv;
    for (let i = 0; i < a.count; i++) {
      uv.setXY(i, 0.5 + a.getX(i) / 0.64, 0.5 + (a.getY(i) - 0.15) / 0.64);
      a.setZ(i, -0.002 * ((i % 65) % 4 > 1 ? 1 : 0));
    }
    face.computeVertexNormals();
    face.translate(0, -0.15, 0);
  }
  const sheet = new T.MeshBasicMaterial({ map, toneMapped: false, side: T.DoubleSide });
  const frame = new Batch();
  if (!fan) {
    frame.lathe(
      0xaf7843,
      [0, 0, 0],
      [
        [r * 0.96, -0.091],
        [r + 0.004, -0.091],
        [r + 0.004, -0.003],
        [r - 0.003, -0.002],
        [r * 0.96, -0.006],
      ],
      32,
      [Math.PI / 2, 0, 0],
    );
    frame.lathe(
      0x523425,
      [0, 0, 0],
      [
        [r + 0.0041, -0.069],
        [r + 0.0041, -0.062],
      ],
      32,
      [Math.PI / 2, 0, 0],
    );
  } else {
    for (let j = 0; j <= 16; j++) {
      const a = (Math.PI / 9) * (1 + (7 * j) / 16);
      frame.box(
        0xb97a3f,
        [0.156 * Math.cos(a), 0.156 * Math.sin(a) - 0.15, -0.006],
        [0.313, 0.006, 0.005],
        [0, 0, a],
      );
    }
    frame.add(new T.CylinderGeometry(0.013, 0.013, 0.026, 12), 0x755634, [0, -0.15, -0.007], [Math.PI / 2, 0, 0]);
  }
  const skin = new T.InstancedMesh(face, sheet, 24);
  skin.name = 'actual-target';
  skin.userData.paper = type;
  const rim = new T.InstancedMesh(
    frame.geometry(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
    24,
  );
  for (const b of [rim, skin]) {
    b.frustumCulled = false;
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  return { skin, rim };
}

export function createRange(scene, soft, laneX) {
  const stages = {},
    faces = {};
  let venue, selected, form, mode;
  function build(key) {
    const arena = key === 'arena',
      g = new T.Group();
    stages[key] = g;
    scene.add(g);
    if (arena) buildArena(g, soft);
    else buildDojo(g, key === 'shrine', soft);
    const matches = (g.userData.targets = []);
    const supports = new Batch(),
      signs = [];
    for (let field = 0; field < (arena ? 4 : 2); field++)
      for (let lane = 0; lane < 6; lane++) {
        const x = laneX(lane, field, key),
          target = new T.Object3D();
        target.position.set(x, 0.27, -28);
        target.name = 'target-mount';
        target.userData = { field, lane, effect: -1 };
        matches.push(target);
        const label = arena ? field + 1 + '射場 ' + (lane + 1) + ' / ' + (field * 6 + lane + 1) : String(lane + 1);
        signs.push([label, arena ? 0.735 : 0.24, 0.156, x, 0.71, -28.319, '#192730', '#f3ead7']);
        supports.box(0x422f26, [x, 0.687, -28.35], [arena ? 0.767 : 0.277, 0.265, 0.059]);
        supports.box(0x583828, [x, 0.447, -28.427], [0.032, 0.567, 0.08]);
        for (const u of [-1, 1])
          supports.box(0x88603d, [x + 0.072 * u, 0.092, -28.059], [0.019, 0.354, 0.024], [0.11, 0, u * 0.173]);
        supports.box(0x6c492c, [x, 0.238, -28.209], [0.219, 0.035, 0.323]);
      }
    supports.mesh(g, new T.MeshStandardMaterial({ roughness: 1 })).name = 'target-stands';
    printSigns(g, signs);
    g.traverse((o) => (o.userData.stageStatic = key));
    const stops = ['straw-weave', 'azuchi-bank', 'moss', 'sage-floor-sheet', 'target-stands', 'white-mon-curtain'];
    g.userData.stops = g.children.filter((o) => stops.includes(o.name));
    g.userData.overhead = g.getObjectByName('dojo');
    if (!arena && !soft) g.userData.air = windPetals(g, key === 'shrine');
    return g;
  }
  function switchTo(key) {
    mode = key;
    venue = stages[key] || build(key);
    for (const g of Object.values(stages)) g.visible = g === venue;
    const color = key === 'arena' ? '#b9cadb' : key === 'shrine' ? '#ffd29c' : '#d2e4dc';
    scene.background.set(color);
    scene.fog.color.set(color);
  }
  // Misses are adjudicated in the plane of the paper. Seat the visible
  // arrow in the actual bank, floor or wood beyond it. Only ray test on
  // landing, never when aiming. Do not include the paper in this query.
  const ray = new T.Raycaster(undefined, undefined, 0, 4.5);
  function backstop(point, dir) {
    const { stops, overhead } = venue.userData;
    ray.set(point, dir);
    ray.ray.origin.addScaledVector(dir, -0.57);
    for (const surface of stops) surface.updateWorldMatrix(true, false);
    const hit = ray.intersectObjects(stops, false)[0];
    if (hit) return hit.point;
    if (overhead) {
      overhead.updateWorldMatrix(true, false);
      return ray.intersectObject(overhead, false)[0]?.point;
    }
  }
  function reset(type) {
    if (!venue) return;
    TARGET.radius = TARGETS[type].radius;
    if (form !== type) {
      if (selected) scene.remove(selected.rim, selected.skin);
      form = type;
      selected = faces[type] ??= paper(type);
      scene.add(selected.rim, selected.skin);
    }
    for (const m of venue.userData.targets) {
      m.rotation.z = 0;
      m.position.y = 0.27;
      m.userData.effect = -1;
    }
  }
  let mask = '';
  function update(fields, single, dt) {
    if (!selected) return;
    let changed = false;
    for (const m of venue.userData.targets) {
      const d = m.userData;
      if (d.effect < 0) continue;
      const t = (d.effect += dt);
      m.rotation.z = Math.sin(t * 7) * Math.exp(-t * 1.5) * 0.65;
      // Retain the fall and oscillation, then replace the fan before
      // the next shooter. A resting fan must match targetContains.
      m.position.y =
        0.27 + (-Math.min(0.19, t * 0.17) + Math.abs(Math.sin(t * 8)) * 0.04) * (1 - smooth((t - 1.45) / 0.7));
      if (t >= 2.15) {
        d.effect = -1;
        m.position.y = 0.27;
        m.rotation.z = 0;
      }
      changed = true;
    }
    const key = mode + form + fields + ':' + single;
    if (!changed && key === mask) return;
    mask = key;
    let n = 0;
    for (const m of venue.userData.targets) {
      const { field, lane } = m.userData;
      if (!(fields & (1 << field)) || (single >= 0 && (lane !== 0 || field !== single))) continue;
      m.updateMatrix();
      selected.rim.setMatrixAt(n, m.matrix);
      selected.skin.setMatrixAt(n++, m.matrix);
    }
    for (const b of [selected.rim, selected.skin]) {
      b.count = n;
      b.visible = n > 0;
      b.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    stages,
    switchTo,
    backstop,
    reset(type) {
      mask = '';
      reset(type);
    },
    update,
    air(t, w, quiet) {
      venue.userData.air?.(t, w, quiet);
    },
  };
}
