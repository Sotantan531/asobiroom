import { T, Batch, pigment, smooth } from './engine.js?v=kyudo20261227';
import { TARGETS, TARGET, survey, bankDepth, HONZA, FAN, ENTEKI_HONZA, ENTEKI_LANES, entekiLaneX, entekiTargetX } from './targets.js?v=kyudo20261227';
import { MAX_LANES } from './competition.js?v=kyudo20261227';
import { makeTarget, instances } from './mato.js?v=kyudo20261227';
import { buildDojo, windPetals } from './dojo.js?v=kyudo20261227';
import { buildEnteki } from './enteki-field.js?v=kyudo20261227';
import { buildArena } from './arena.js?v=kyudo20261227';

export { printTarget } from './mato.js?v=kyudo20261227';

function stationMarks(honza) {
  const tape = new Batch();
  for (const z of [0, honza]) {
    tape.box(0xf2e4bf, [0, 0, z], [z ? 0.18 : 0.27, 0.001, 0.018]);
    tape.box(0x926b45, [0, 0.0007, z], [0.012, 0.0007, 0.019]);
    for (const side of [-1, 1])
      tape.box(0x633928, [side * (z ? 0.085 : 0.13), 0.0007, z], [0.006, 0.0007, 0.019]);
  }
  return tape.geometry();
}
function targetShadows() {
  const map = pigment(96, 96, (c) => {
    const shade = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    shade.addColorStop(0, '#130b07b0');
    shade.addColorStop(0.57, '#130b0792');
    shade.addColorStop(0.78, '#130b0730');
    shade.addColorStop(1, '#130b0700');
    c.fillStyle = shade;
    c.fillRect(0, 0, 96, 96);
  });
  return instances(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    'target-contact-shadows',
  );
}

export function createRange(scene, soft, laneX) {
  const stages = {};
  const faces = {};
  const nearMarks = stationMarks(HONZA);
  const farMarks = stationMarks(ENTEKI_HONZA);
  const tape = instances(
    nearMarks,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }),
    'shai-honza',
  );
  const shadows = targetShadows();
  const anchor = new T.Object3D();
  const frustum = new T.Frustum();
  const projection = new T.Matrix4();
  tape.userData.stageStatic = shadows.userData.stageStatic = 'range';
  scene.add(tape, shadows);
  const sphere = new T.Sphere();
  const corner = new T.Vector3();
  let nearRims = -1,
    farRims = -1;
  let venue, selected, form, mode;
  let mask = '';
  function build(key) {
    const arena = key === 'arena';
    const g = new T.Group();
    stages[key] = g;
    scene.add(g);
    if (arena) buildArena(g, soft);
    else if (key === 'enteki') buildEnteki(g, soft);
    else buildDojo(g, key === 'shrine', soft);
    // Stable pool addresses for a fan hit. Only occupied lanes are positioned
    // and sent to the GPU, including single-target enkin and online duels.
    const fields = arena ? 4 : 2;
    g.userData.targets = Array.from({ length: fields * MAX_LANES }, (_, i) => {
      const target = new T.Object3D();
      target.position.set(0, TARGET.y, TARGET.z);
      target.name = 'target-mount';
      target.userData = { field: Math.floor(i / MAX_LANES), lane: i % MAX_LANES, effect: -1 };
      return target;
    });
    g.traverse((o) => (o.userData.stageStatic = o.userData.pennant ? false : key));
    // Long walls and narrow strips of trees have huge bounding spheres.
    // Their exact static bounds let both renderers discard whole sections
    // when the camera closes in on the paper. The overview owns the roof.
    g.updateWorldMatrix(true, true);
    g.userData.surfaces = g.children
      .filter((o) => o.isMesh && o !== g.userData.roof && !o.userData.pennant && o.visible)
      .map((o) => ({ o, bounds: new T.Box3().setFromObject(o) }));
    const stops = new Set([
      'enteki-butt',
      'enteki-stand',
      'enteki-backstop',
      'enteki-grass',
      'straw-weave',
      'azuchi-bank',
      'moss',
      'sanded-boards',
      'sage-floor-sheet',
      'raised-shooting-platform',
      'white-mon-curtain',
      'gravel',
      'tatami',
    ]);
    g.userData.stops = g.children.filter((o) => stops.has(o.name));
    g.userData.overhead = g.getObjectByName('dojo');
    if (!arena && key !== 'enteki' && !soft) g.userData.air = windPetals(g, key === 'shrine');
    return g;
  }
  function switchTo(key) {
    mode = key;
    tape.geometry = mode === 'enteki' ? farMarks : nearMarks;
    const field = survey(mode);
    TARGET.y = field.height;
    TARGET.z = -field.range;
    // The ordinary haze would wash out a 60 m face. Keep contrast on
    // the scoring rings while retaining atmospheric depth in the cedars.
    scene.fog.near = key === 'enteki' ? 54 : 32;
    scene.fog.far = key === 'enteki' ? 112 : 82;
    mask = '';
    venue = stages[key] || build(key);
    for (const g of Object.values(stages)) g.visible = g === venue;
    const color = key === 'arena' ? '#b9cadb' : key === 'shrine' ? '#ffd29c' : '#d2e4dc';
    scene.background.set(color);
    scene.fog.color.set(color);
    if (selected) reset(form);
  }
  // Misses are measured on the extension of the paper. Seat the visible
  // arrow in the actual bank, floor or timber beyond it. Raycast on landing
  // only; never select a target by raycasting the aiming camera.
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
  function stick(point, dir, type = form) {
    // The contact used for scoring stays on the paper. Only the rendered
    // tip travels behind it into the bank. The fan rotates about its own pin.
    if (type === 'fan') return point;
    const bank = backstop(point, dir);
    if (!bank || bank.distanceToSquared(point) > 0.47 ** 2) return point;
    return bank.addScaledVector(dir, mode === 'enteki' ? 0.122 : mode === 'arena' ? 0.056 : 0.074);
  }
  function reset(type) {
    if (!venue) return;
    const longFace = TARGETS[type]?.range === TARGETS.enteki.range;
    if (mode === 'enteki' && !longFace) type = 'enteki';
    if (mode !== 'enteki' && longFace) type = 'standard';
    TARGET.radius = TARGETS[type].radius;
    mask = '';
    if (form !== type) {
      if (selected) {
        scene.remove(selected.rim, selected.skin);
        if (selected.distant) scene.remove(selected.distant);
      }
      form = type;
      selected = faces[type] ??= makeTarget(type);
      for (const mesh of [selected.rim, selected.skin, selected.distant])
        if (mesh) mesh.userData.stageStatic = type !== 'fan';
      scene.add(selected.rim, selected.skin);
      if (selected.distant) scene.add(selected.distant);
    }
    for (const m of venue.userData.targets) {
      m.rotation.set(-TARGETS[type].tilt, 0, 0);
      m.position.y = TARGET.y;
      m.position.z = TARGET.z;
      m.userData.effect = -1;
    }
  }
  function update(fields, single, dt, lanes = MAX_LANES) {
    if (!selected) return;
    const far = mode === 'enteki';
    if (far && single >= 0) {
      fields = fields ? 1 : 0;
      single = 0;
      lanes = 1;
    } else if (far) lanes = Math.min(lanes, ENTEKI_LANES);
    const dual = far && single < 0 && (lanes > 1 || fields > 1);
    let moving = false;
    if (form === 'fan')
      for (const m of venue.userData.targets) {
        const d = m.userData;
        if (d.effect < 0) continue;
        const t = (d.effect += dt);
        m.rotation.z = Math.sin(t * 7) * Math.exp(-t * 1.5) * 0.65;
        // Rotate around the pin below the centre, then let the paper fall.
        // The lodged arrow follows this same transform.
        const drop = -Math.min(0.19, t * 0.17) + Math.abs(Math.sin(t * 8)) * 0.04;
        m.position.y =
          TARGET.y + FAN.pivot * (Math.cos(m.rotation.z) - 1) + drop * (1 - smooth((t - 1.45) / 0.7));
        if (t >= 2.15) {
          d.effect = -1;
          m.position.y = TARGET.y;
          m.rotation.z = 0;
        }
        moving = true;
      }
    const key = fields + ':' + single + ':' + lanes;
    if (!moving && key === mask) return;
    const layout = key !== mask;
    mask = key;
    if (layout) scene.userData.rangeLayout = mode + ':' + form + ':' + key;
    const floor = survey(mode);
    const radius = TARGETS[form].radius;
    let n = 0, marks = 0;
    for (const m of venue.userData.targets) {
      const { field, lane } = m.userData;
      if (lane >= lanes || !(fields & (1 << field)) || (single >= 0 && (lane !== 0 || field !== single)))
        continue;
      if (layout) {
        const station = far ? entekiLaneX(lane, field, lanes, dual) : laneX(lane, field, mode, lanes);
        const x = far ? entekiTargetX(field, lanes, dual) : station;
        m.position.x = x;
        anchor.position.set(station, floor.deck + 0.001, 0);
        anchor.rotation.set(0, 0, 0);
        anchor.scale.setScalar(1);
        anchor.updateMatrix();
        tape.setMatrixAt(marks++, anchor.matrix);
        // Each shooter gets a floor mark. The three far-range positions
        // point to one surface; do not draw coincident skins or mats.
        if (far && lane > 0) continue;
        const y = TARGET.y - 0.022;
        anchor.position.set(x + 0.025, y, bankDepth(y, mode) + 0.009);
        anchor.rotation.x = -floor.tilt;
        anchor.scale.set(radius * 2.92, (radius * 2.86) / Math.cos(floor.tilt), 1);
        anchor.updateMatrix();
        shadows.setMatrixAt(n, anchor.matrix);
      }
      if (form === 'fan' && moving)
        m.position.x = laneX(lane, field, mode, lanes) - FAN.pivot * Math.sin(m.rotation.z);
      m.updateMatrix();
      selected.rim.setMatrixAt(n, m.matrix);
      selected.skin.setMatrixAt(n++, m.matrix);
    }
    // Move the backstops to the centres of the active paper instances.
    if (far && layout) venue.userData.placeStands(selected.skin.instanceMatrix.array, n);
    nearRims = farRims = -1;
    if (selected.distant) selected.distant.visible = false;
    for (const b of [selected.rim, selected.skin, shadows, tape]) {
      if (!layout && (b === shadows || b === tape)) continue;
      b.count = b === tape ? marks : n;
      b.visible = b.count > 0 && !(b === shadows && far);
      b.instanceMatrix.needsUpdate = true;
    }
  }
  function visibleRims(camera) {
    const { skin, rim, distant } = selected;
    if (!distant) return;
    let near = 0,
      far = 0;
    sphere.radius = TARGETS[form].radius + 0.34;
    const matrices = skin.instanceMatrix.array;
    for (let i = 0; i < skin.count; i++) {
      sphere.center.fromArray(matrices, 16 * i + 12);
      if (!frustum.intersectsSphere(sphere)) continue;
      if (camera.position.distanceToSquared(sphere.center) < 7 ** 2) near |= 1 << i;
      else far |= 1 << i;
    }
    if (near === nearRims && far === farRims) return;
    nearRims = near;
    farRims = far;
    rim.count = distant.count = 0;
    for (let i = 0; i < skin.count; i++) {
      const bit = 1 << i;
      if (!((near | far) & bit)) continue;
      const piece = near & bit ? rim : distant;
      skin.getMatrixAt(i, anchor.matrix);
      piece.setMatrixAt(piece.count++, anchor.matrix);
    }
    for (const o of [rim, distant]) {
      o.instanceMatrix.needsUpdate = true;
      o.visible = !!o.count;
    }
  }
  // If all four corner rays are blocked by the earth/straw face or floor,
  // the seats, canopy and gallery behind it need no rasterisation. Test
  // against a slightly smaller rectangle to allow for the uneven surface.
  function bankOccludesBackground(camera) {
    const c = camera.position;
    if (mode === 'enteki' || c.z > -15) return false;
    const stage = survey(mode);
    const slope = Math.tan(stage.tilt);
    const depth = bankDepth(c.y, mode) - c.z;
    const arena = mode === 'arena';
    for (let i = 0; i < 4; i++) {
      corner
        .set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0)
        .unproject(camera)
        .sub(c);
      const normal = corner.z + corner.y * slope;
      if (normal >= 0 || depth >= 0) return false;
      corner.multiplyScalar(depth / normal).add(c);
      if (Math.abs(corner.x) > (arena ? 28.25 : 12.96) || corner.y > (arena ? 1.45 : 1.33)) return false;
    }
    return true;
  }
  return {
    stages,
    switchTo,
    backstop,
    stick,
    reset,
    update,
    air(t, w, quiet, camera) {
      if (camera) {
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(projection);
        const covered = bankOccludesBackground(camera);
        const { stops, surfaces, overhead } = venue.userData;
        for (const { o, bounds } of surfaces)
          o.visible = (!covered || o === overhead || stops.includes(o)) && frustum.intersectsBox(bounds);
        if (selected) visibleRims(camera);
      }
      venue.userData.air?.(t, w, quiet);
    },
  };
}
