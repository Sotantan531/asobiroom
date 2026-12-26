// Summer practice ground. Nothing from the short range crosses the flight
// corridor. Only the shooting hall is shared with the school venue.
import { T, Batch, sequence, pigment, surface, smooth, TAU } from './engine.js?v=kyudo20261227';
import { noise, raisedTexture } from './relief.js?v=kyudo20261227';
import { survey } from './targets.js?v=kyudo20261227';
import { pavilion } from './dojo.js?v=kyudo20261227';
import { horizon, orchard } from './garden.js?v=kyudo20261227';
import { entekiStand } from './enteki-stand.js?v=kyudo20261227';

const field = survey('enteki');
const rear = -field.range - 3;
const side = 11.8;
const front = field.edge - 0.056;
const distance = front - rear + 1;
// The final pair flanks the single target within the vertical phone
// sight picture. The nearer pairs stay clear of the chase camera.
const streamerStations = [[7.3, -10], [5.8, -30], [3.45, -50]];
const horizontal = [-Math.PI / 2, 0, 0];

function turf(soft) {
  const w = soft ? 512 : 768, h = 2 * w;
  const rand = sequence(7703);
  const lawn = noise(w, h, 2984, [[6, 14, 7], [22, 49, 8], [117, 219, 8], [305, 618, 6]]);
  const maps = raisedTexture(w, h, 1, (pixels, bump) => {
    for (let y = 0, i = 0; y < h; y++) {
      const z = y / h;
      const shade = 1 - 0.28 * smooth((z - 0.965) / 0.033) - 0.32 * (1 - smooth(z / 0.076));
      for (let x = 0; x < w; x++, i++) {
        const u = x / w;
        const rows = Math.cos(u * TAU * 6);
        const blade = (rand() - 0.5) * 39;
        const mottling = lawn[i] + blade + 5.2 * rows;
        const sun = shade * (1 - 0.21 * smooth((Math.abs(u - 0.5) - 0.28) / 0.21));
        pixels[i * 4] = (128 + 1.28 * mottling) * sun;
        pixels[i * 4 + 1] = (165 + mottling) * sun;
        pixels[i * 4 + 2] = (76 + 0.7 * mottling) * sun;
        pixels[i * 4 + 3] = 255;
        bump[i] = 128 + lawn[i] + blade * 4;
      }
    }
  }, !soft);
  const c = maps.map.image.getContext('2d');
  // Dappled light under the trees. Keep the 60 m axis clear and bright.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const x = w * (0.5 + s * (0.46 + rand() * 0.045)), y = h * (j + rand()) / 10;
      const r = w * (0.12 + rand() * 0.164);
      const shade = c.createRadialGradient(x, y, 0, x, y, r);
      shade.addColorStop(0, '#082535a1');
      shade.addColorStop(0.68, '#15313360');
      shade.addColorStop(1, '#11344200');
      c.fillStyle = shade;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      for (let i = 0; i < 230; i++) {
        c.fillStyle = i % 3 ? '#19353024' : '#fff8be27';
        const dx = rand() * r;
        const dy = (rand() - 0.5) * 1.53 * r;
        c.beginPath();
        c.ellipse(x - s * dx, y + dy, 1 + rand() * 6, 1 + rand() * 3, 0.32, 0, TAU);
        c.fill();
      }
    }
  }
  return new T.MeshStandardMaterial({ ...maps, roughness: 0.96, bumpScale: 0.004 });
}

function grounds(scene, soft) {
  // Open field without a near-distance bank or roof above the mat.
  surface(scene, new T.PlaneGeometry(2 * side, distance, 6, 16), turf(soft),
    [0, field.ground, front - distance / 2], horizontal).name = 'enteki-grass';
  const sky = surface(scene, new T.CylinderGeometry(78, 78, 86, 76, 1, true),
    new T.MeshBasicMaterial({ map: horizon(false, true), side: T.BackSide, fog: false, toneMapped: false }),
    [0, 32, -30]);
  sky.name = 'ridge';
  sky.userData.backdrop = true;
  orchard(scene, false, soft, true);
  const rand = sequence(320);
  const soil = pigment(256, 256, (c, w, h) => {
    c.fillStyle = '#6e7351';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      c.fillStyle = i % 3 ? '#12473355' : '#9eb34755';
      c.fillRect(w * rand(), h * rand(), rand() * 12, rand() * 5);
    }
  });
  soil.wrapS = soil.wrapT = T.RepeatWrapping;
  soil.repeat.set(28, 32);
  surface(scene, new T.PlaneGeometry(138, 134), new T.MeshStandardMaterial({ map: soil }),
    [0, -0.034, -30], horizontal).name = 'undergrowth';
}

function perimeter(scene, soft) {
  const b = new Batch();
  const rand = sequence(201);
  const stones = pigment(192, 256, (c, w, h) => {
    c.fillStyle = '#a9967d';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 6200; ++i) {
      c.fillStyle = ['#70665c', '#d0c5b6', '#b6a387', '#938576'][i % 4];
      c.fillRect(rand() * w, rand() * h, rand() * 3, 1 + rand() * 2);
    }
  });
  stones.wrapT = T.RepeatWrapping;
  stones.repeat.y = 21;
  const gravel = new T.MeshStandardMaterial({ map: stones, roughness: 0.92 });
  const fence = pigment(256, 256, (c, w, h) => {
    c.strokeStyle = '#18524fce';
    c.lineWidth = 1.15;
    c.beginPath();
    for (let i = -w; i <= 2 * w; i += 12.8) {
      c.moveTo(i, 0); c.lineTo(i + w, h);
      c.moveTo(i, 0); c.lineTo(i - w, h);
    }
    c.stroke();
  });
  fence.wrapS = fence.wrapT = T.RepeatWrapping;
  const net = new T.MeshBasicMaterial({
    map: fence, opacity: soft ? 0.36 : 0.66, transparent: true, depthWrite: false, side: T.DoubleSide
  });
  // Each panel hangs in a shallow arc. UVs follow the sagged surface.
  function panel(w, h, bays) {
    const geo = new T.PlaneGeometry(w, h, bays * 8, 4);
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; ++i) {
      const u = uv.getX(i), v = uv.getY(i);
      const drop = 1 - (2 * (u * bays % 1) - 1) ** 2;
      p.setY(i, p.getY(i) - 0.14 * v * drop);
      p.setZ(i, -0.13 * Math.sin(Math.PI * v) * drop);
      uv.setXY(i, u * w * 0.55, v * h * 0.55);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function post(x, z, h) {
    b.lathe(0x455d59, [x, 0, z], [[0.071, 0], [0.052, h], [0.066, h], [0.066, h + 0.06], [0, h + 0.06]], soft ? 6 : 9);
    b.box(0x797a72, [x, 0.095, z], [0.251, 0.19, 0.251]);
    b.box(0x52605a, [x, 0.22, z], [0.154, 0.062, 0.154]);
  }
  // A darker timber wall behind the safety net keeps the paper legible
  // at the shooting line. Posts avoid the centre of the target.
  const w = 2 * side;
  const boards = pigment(512, 256, (c, width, height) => {
    for (let x = 0; x < width; x += 32) {
      c.fillStyle = ['#4d4337', '#433c37', '#54483a', '#474038'][(x / 32) % 4];
      c.fillRect(x, 0, 32, height);
      c.fillStyle = '#241f1a';
      c.fillRect(x, 0, 1.5, height);
      for (let j = 0; j < 125; j++) {
        c.fillStyle = j % 2 ? '#190d0712' : '#ccc6b614';
        c.fillRect(x + rand() * 32, rand() * height, 0.6 + rand(), 5 + rand() * 88);
      }
    }
  });
  boards.wrapS = T.RepeatWrapping;
  boards.repeat.x = 7;
  surface(scene, new T.PlaneGeometry(w, 2.19), new T.MeshStandardMaterial({ map: boards }),
    [0, 1.08, rear - 0.52]).name = 'enteki-windbreak';
  b.box(0x374037, [0, 2.23, rear - 0.52], [w + 0.31, 0.143, 0.48]);
  b.box(0x6c7972, [0, 2.31, rear - 0.52], [w + 0.34, 0.036, 0.51]);
  for (let i = 0; i <= 5; i++) {
    const x = -side + i * w / 5;
    post(x, rear - 0.081, 7.5);
    if (i < 5) b.tube(0x334d45, [[x, 7.5, rear], [x + w / 10, 7.36, rear], [x + w / 5, 7.5, rear]], 0.016, 4, 6);
    b.box(0x32291f, [x, 1.1, rear - 0.468], [0.157, 2.2, 0.164]);
  }
  surface(scene, panel(w, 7.5, 5), net, [0, 3.75, rear]).name = 'enteki-backstop';
  const guard = panel(60, 4.8, 8);
  for (const s of [-1, 1]) {
    const x = s * side;
    // A gravel path for retrieving arrows runs outside the side net.
    surface(scene, new T.PlaneGeometry(2.05, 61), gravel, [x + s * 1.1, 0, -33.5], horizontal).name = 'gravel';
    surface(scene, guard, net, [x, 2.4, rear + 30], [0, -s * Math.PI / 2, 0]).name = 'enteki-guard';
    b.box(0x87867b, [x, 0.018, rear + 30], [0.13, 0.068, 60]);
    for (let i = 1; i <= 8; i++) {
      const z = rear + i * 7.5;
      post(x + s * 0.081, z, 4.8);
      b.tube(0x354d41, [[x, 4.8, z - 7.5], [x, 4.66, z - 3.75], [x, 4.8, z]], 0.017, 4, 6);
    }
    for (const y of [0.25, 0.75, 1.21]) b.box(0x53422e, [x + s * 2.15, y, rear + 30], [0.092, 0.097, 60]);
    for (let i = 0; i <= 20; i++) b.box(0x665039, [x + s * 2.15, 0.65, rear + i * 3], [0.12, 1.37, 0.12]);
  }
  b.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.85 })).name = 'net-standards';
}

// A tapered cloth ribbon streams in the signed crosswind. Its free end
// hangs down at rest and lifts as the wind strengthens.
// The streamers flank the active lanes. Keep their shadows portable
// as multiple stands would otherwise create poles inside an arrow path.
function winds(scene) {
  const pole = new Batch();
  const height = 1.48;
  pole.lathe(0x755638, [0, 0, 0], [[0.025, 0], [0.014, height], [0.026, height], [0.026, height + 0.046], [0, height + 0.055]], 8);
  pole.box(0x97988c, [0, 0.038, 0], [0.23, 0.076, 0.23]);
  const count = 2 * streamerStations.length;
  const poles = new T.InstancedMesh(pole.geometry(), new T.MeshStandardMaterial({vertexColors: true, roughness: 0.74}), count);
  poles.name = 'flagpoles';
  const shade = pigment(96, 96, (c) => {
    c.translate(48, 48);
    c.scale(64, 64);
    c.fillStyle = '#17302747';
    c.shadowColor = '#15342166';
    c.shadowBlur = 2;
    c.fillRect(-0.12, -0.12, 0.25, 0.25);
    c.beginPath();
    c.moveTo(-0.026, 0);
    c.lineTo(0.025, 0);
    c.lineTo(0.617, 0.597);
    c.lineTo(0.574, 0.597);
    c.fill();
  });
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1.5,1.5).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}), count);
  shadows.name = 'flag-shadows';
  scene.add(poles, shadows);
  const strip = pigment(128, 32, (c) => {
    c.fillStyle = '#df4a2b';
    c.fillRect(0, 0, 128, 32);
    c.fillStyle = '#fff5d7';
    c.fillRect(5, 0, 17, 32);
    c.fillRect(37, 0, 17, 32);
    c.fillStyle = '#fada7b';
    c.fillRect(0, 0, 5, 32);
  });
  const cloth = new T.MeshBasicMaterial({ map: strip, side: T.DoubleSide });
  const ribbons = [];
  const steps = 10;
  for (const [offset, z] of streamerStations) {
    for (const x of [-offset, offset]) {
      const g = new T.PlaneGeometry(1, 0.2, steps, 1);
      g.attributes.position.setUsage(T.DynamicDrawUsage);
      g.boundingSphere = new T.Sphere(new T.Vector3(), 0.84);
      const flag = surface(scene, g, cloth, [x, height - 0.084, z]);
      flag.name = 'enteki-streamer';
      flag.userData.pennant = true;
      ribbons.push({p: g.attributes.position, flag, x, z});
    }
  }
  const location = new T.Matrix4();
  scene.userData.placeFlags = (team) => {
    for (const [i, {flag, x, z}] of ribbons.entries()) {
      // Outermost lane centre ±6.70 m, ribbon travel no more than .75 m.
      const u = team ? Math.sign(x) * 8.1 : x;
      flag.position.x = u;
      poles.setMatrixAt(i, location.makeTranslation(u, 0, z));
      shadows.setMatrixAt(i, location.makeTranslation(u, 0.002, z));
    }
    for (const mesh of [poles, shadows]) refreshBounds(mesh);
  };
  scene.userData.placeFlags(false);
  return (time, wind, quiet) => {
    const strength = Math.abs(wind);
    const angle = Math.atan(3.1 * wind);
    const sway = quiet ? 0 : Math.min(1, strength * 1.3);
    for (let i = 0; i < ribbons.length; i++) {
      const {p} = ribbons[i];
      let x = 0, y = 0;
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const phase = time * (4 + 1.1 * sway) + i * 1.63 - 8 * u;
        const a = angle + Math.sin(phase) * sway * 0.17 * u;
        if (j > 0) {
          x += (0.75 / steps) * Math.sin(a);
          y -= (0.75 / steps) * Math.cos(a);
        }
        const half = 0.079 * (1 - 0.67 * u);
        const z = 0.07 * u * sway * Math.cos(phase);
        p.setXYZ(j, x + half * Math.cos(a), y + half * Math.sin(a), z);
        p.setXYZ(j + steps + 1, x - half * Math.cos(a), y - half * Math.sin(a), z);
      }
      p.needsUpdate = true;
    }
  };
}

function refreshBounds(mesh) {
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
}

function stands(scene, soft) {
  const source = new T.Group();
  entekiStand(source, soft);
  const parts = source.children.map((obj) => {
    obj.updateMatrix();
    const mesh = new T.InstancedMesh(obj.geometry, obj.material, 2);
    mesh.name = obj.name;
    scene.add(mesh);
    return {mesh, base: obj.matrix};
  });
  const offset = new T.Matrix4();
  scene.userData.placeStands = (matrices, count) => {
    for (const {mesh, base} of parts) {
      mesh.count = count;
      for (let i = 0; i < count; ++i) {
        offset.makeTranslation(matrices[16 * i + 12], 0, 0);
        mesh.setMatrixAt(i, offset.multiply(base));
      }
      refreshBounds(mesh);
    }
    scene.userData.placeFlags(count > 1 || !!matrices[12]);
    // The broad-phase visibility cache stores static boxes. Update only
    // those meshes whose instance transforms changed with the roster.
    for (const {o, bounds} of scene.userData.surfaces ?? []) {
      if (o.isInstancedMesh && o.boundingBox) bounds.copy(o.boundingBox);
    }
  };
  scene.userData.placeStands(new Float32Array(16), 1);
}

export function buildEnteki(scene, soft) {
  grounds(scene, soft);
  pavilion(scene, false, soft);
  perimeter(scene, soft);
  scene.userData.air = winds(scene);
  stands(scene, soft);
}
