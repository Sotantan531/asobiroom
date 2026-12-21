import { uniformKit } from './kits.js?v=20261220';
import { meshTools } from '../asobi-mesh.js?v=20261220';
import { POSITIONS, fieldDestination, SWEET_OFFSET } from '../homerun-fielding.js?v=stands20261211';

const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

export function createClub(T, scene, fx) {
  const { player: makePlayer, rig: makeRig, gloveGeo, gloveMat, defense } = uniformKit(T);
  const Batch = meshTools(T);
  const { players: fielders, pose: animatePlayer, sync } = defense(scene, POSITIONS);
  const white = new T.MeshStandardMaterial({ color: 0xfff7df, roughness: 0.74 });
  const red = new T.MeshStandardMaterial({ color: 0xbf2024, roughness: 0.8 });
  const offense = new T.Group();
  scene.add(offense);
  function mesh(g, m, x = 0, y = 0, z = 0, parent = scene) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  const pitcher = new T.Group();
  pitcher.position.set(0, 0.25, -18.44);
  scene.add(pitcher);
  makePlayer(pitcher, { arms: false, glove: false });
  const ball = mesh(new T.SphereGeometry(0.075, 32, 24), white, 0, 1, -18);
  ball.visible = false;
  const seamPts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2,
      lat = 0.48 * Math.cos(2 * a),
      r = 0.0754;
    seamPts.push(
      new T.Vector3(r * Math.cos(lat) * Math.cos(a), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(a)),
    );
  }
  const seamCurve = new T.CatmullRomCurve3(seamPts.slice(0, -1), true);
  mesh(new T.TubeGeometry(seamCurve, 128, 0.0015, 5, true), red, 0, 0, 0, ball);
  const stitchGeo = new T.BufferGeometry(),
    stitches = [];
  for (let i = 0; i < 84; i++) {
    const t = i / 84,
      p = seamCurve.getPointAt(t),
      tan = seamCurve.getTangentAt(t),
      side = new T.Vector3().crossVectors(p, tan).normalize();
    const a = p
        .clone()
        .addScaledVector(side, -0.0035)
        .addScaledVector(tan, -0.0018)
        .normalize()
        .multiplyScalar(0.076),
      b = p.clone().addScaledVector(side, 0.0035).addScaledVector(tan, 0.0018).normalize().multiplyScalar(0.076);
    stitches.push(...a.toArray(), ...b.toArray());
  }
  stitchGeo.setAttribute('position', new T.Float32BufferAttribute(stitches, 3));
  ball.add(new T.LineSegments(stitchGeo, new T.LineBasicMaterial({ color: 0xb53d37 })));
  const bat = new T.Group();
  offense.add(bat);
  const profile = [
    [0, -0.14],
    [0.035, -0.14],
    [0.038, -0.125],
    [0.034, -0.1],
    [0.019, -0.085],
    [0.018, 0.08],
    [0.022, 0.21],
    [0.033, 0.37],
    [0.048, 0.5],
    [0.054, 0.64],
    [0.053, 0.76],
    [0.046, 0.81],
    [0.027, 0.84],
    [0, 0.85],
  ].map(([r, y]) => new T.Vector2(r, y));

  const ash = new Batch();
  ash.add(new T.LatheGeometry(profile, 36), 0xe7af65);
  ash.add(new T.CylinderGeometry(0.021, 0.021, 0.21, 16), 0x162541, [0, 0.011, 0]);
  for (let i = 0; i < 9; i++) {
    ash.add(new T.CylinderGeometry(0.0215, 0.0215, 0.0036, 16), 0x35435b, [0, -0.08 + i * 0.022, 0], [0.15, 0, 0]);
  }
  ash.add(new T.CylinderGeometry(0.049, 0.046, 0.055, 28), 0x15264a, [0, 0.463, 0]);
  for (const y of [0.494, 0.514]) ash.add(new T.CylinderGeometry(0.0495, 0.049, 0.012, 28), 0xce3b23, [0, y, 0]);
  ash.add(new T.CylinderGeometry(0.0545, 0.0545, 0.012, 28), 0x182947, [0, 0.749, 0]);
  ash.mesh(bat, new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.04 }));
  const batSweet = new T.Object3D();
  batSweet.position.y = SWEET_OFFSET;
  bat.add(batSweet);
  const ballMaterial = white.clone();
  ball.material = ballMaterial;
  const landingMarker = mesh(
    new T.RingGeometry(0.9, 1.05, 32),
    new T.MeshBasicMaterial({ color: 0xffdb73, transparent: true, opacity: 0.65, side: T.DoubleSide }),
    0,
    0.04,
    0,
  );
  landingMarker.rotation.x = -Math.PI / 2;
  landingMarker.visible = false;
  function resetDefense() {
    fielders.forEach((g, i) => {
      g.position.set(POSITIONS[i][0], 0, POSITIONS[i][1]);
      g.rotation.set(0, 0, 0);
      animatePlayer(g, 0);
    });
    landingMarker.visible = false;
  }
  function updateDefense(f, dt) {
    const plan = f.defense;
    if (!plan || f.hr || f.foul) {
      landingMarker.visible = false;
      return;
    }
    const g = fielders[plan.index],
      dest = plan.catchable ? plan.catchPoint : plan.destination;
    landingMarker.visible = !f.landed && plan.apex > 7 && !plan.homeRun;
    landingMarker.position.set(dest.x, 0.04, dest.z);
    const moving = Math.max(0, f.age - plan.reaction);
    if (moving > 0) {
      const dx = dest.x - g.position.x,
        dz = dest.z - g.position.z,
        d = Math.hypot(dx, dz),
        speed = Math.min(plan.speed, moving * plan.acceleration),
        step = Math.min(d, speed * dt);
      if (d > 0.05) {
        g.position.x += (dx / d) * step;
        g.position.z += (dz / d) * step;
        const bounded = fieldDestination(g.position);
        g.position.x = bounded.x;
        g.position.z = bounded.z;
        g.rotation.y = Math.atan2(dx, dz);
        g.position.y = Math.abs(Math.sin(f.age * 17)) * 0.045;
        animatePlayer(g, f.age * 17, Math.min(1, speed / 6));
      } else {
        g.position.y = 0;
        g.rotation.y = Math.atan2(f.pos.x - g.position.x, f.pos.z - g.position.z);
        animatePlayer(g, 0, 0, plan.catchable && !f.landed && f.pos.y < 5);
      }
    }
    if (f.landed) landingMarker.visible = false;
  }
  const batter = new T.Group();
  offense.add(batter);
  makePlayer(batter, { arms: false, glove: false, helmet: true });
  // Two-link limb geometry; joint angles are solved from a fixed bend plane and end target.
  const axisY = new T.Vector3(0, 1, 0),
    trailGrip = new T.Vector3(),
    trailHead = new T.Vector3();
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function segmentBetween(o, a, b) {
    const dir = b.clone().sub(a);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.scale.y = Math.max(0.001, dir.length());
    o.quaternion.setFromUnitVectors(axisY, dir.normalize());
  }
  function jointAt(o, p) {
    o.position.copy(p);
  }
  function twoLink(start, end, pole, l1, l2) {
    const delta = end.clone().sub(start),
      d = Math.max(0.0001, delta.length()),
      axis = delta.clone().multiplyScalar(1 / d),
      reach = clamp(d, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4),
      along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach),
      bend = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    let side = pole.clone().sub(start);
    side.addScaledVector(axis, -side.dot(axis));
    if (side.lengthSq() < 1e-6) side = V(0, 0, 1).addScaledVector(axis, -axis.z);
    side.normalize();
    return start.clone().addScaledVector(axis, along).addScaledVector(side, bend);
  }
  const hitterRig = makeRig(batter),
    pitcherRig = makeRig(pitcher);
  const pitcherGlove = mesh(gloveGeo, gloveMat, 0, 0, 0, pitcherRig.group);
  function poseArm(r, start, end, pole) {
    const elbow = twoLink(start, end, pole, 0.342, 0.328);
    segmentBetween(r.upper, elbow, start);
    segmentBetween(r.lower, end, elbow);
    jointAt(r.elbow, elbow);
    jointAt(r.hand, end);
    r.hand.quaternion.copy(r.lower.quaternion);
  }
  function poseLeg(r, hip, ankle, pole, yaw) {
    const knee = twoLink(hip, ankle, pole, 0.41, 0.4);
    segmentBetween(r.upper, knee, hip);
    segmentBetween(r.lower, ankle, knee);
    jointAt(r.knee, knee);
    r.shoe.position.copy(ankle);
    r.shoe.position.y -= 0.12;
    r.shoe.rotation.y = yaw;
  }
  function worldAt(g, x, y, z) {
    return g.localToWorld(V(x, y, z));
  }
  function smooth(a, b, x) {
    let t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function sampleKeys(keys, t) {
    let i = 1;
    while (i < keys.length - 1 && t > keys[i][0]) i++;
    const a = keys[i - 1],
      b = keys[i],
      k = smooth(a[0], b[0], t);
    return a.slice(1).map((v, j) => T.MathUtils.lerp(v, b[j + 1], k));
  }
  // The batting stance is side-on, with head looking at the mound (-Z), not the camera.
  // The barrel's sweet spot passes the unchanged aiming plane at elapsed=.07.
  function updateBatter(spot, elapsed, hand, charge = 0, portrait = false) {
    // Prepare and rotate over the plant foot. Shift towards the outer edge
    // of the zone on a reach; adjust the barrel angle for high and low pitches.
    const t = clamp(elapsed, 0, 0.34);
    const load = (1 - smooth(0, 0.07, t)) * (0.32 + 0.68 * charge);
    const turn = smooth(0.012, 0.18, t),
      step = smooth(0, 0.065, t);
    const strike = step * (1 - smooth(0.1, 0.29, t));
    const lean = clamp(spot.x * hand * 0.55, -0.208, 0.426) * strike;
    const x = -hand * (0.98 + 0.08 * load - 0.135 * turn - lean),
      z = 0.18 - 0.145 * step;
    const yaw = hand * (Math.PI / 2 - 0.28 + turn * 1.36);
    const low = clamp(1 - spot.y / 1.12, 0, 1);
    const high = clamp((spot.y - 1.12) / 0.83, 0, 1);
    const drop = 0.076 + (0.06 + 0.217 * strike) * low + 0.034 * load - 0.076 * high * strike;
    batter.position.set(x, -drop, z);
    batter.rotation.y = yaw;
    const { trunk, head } = batter.userData;
    const reach = clamp((spot.x * hand - 0.34) / 0.51, 0, 1);
    const pull = clamp((-spot.x * hand - 0.57) / 0.28, 0, 1);
    const bendForward = lean * 0.77 + strike * (0.47 * reach - 0.416 * pull + 0.17 * low - 0.18 * reach * high);
    trunk.rotation.set(
      0.074 + 0.055 * turn + bendForward,
      -hand * 0.21 * load + hand * 0.22 * turn,
      -hand * 0.06 * load,
    );
    head.position.z = 0.037 + 0.619 * Math.sin(bendForward);
    head.position.y = 1.427 - 0.608 * (1 - Math.cos(bendForward));
    head.rotation.set(0.027, Math.PI - yaw + hand * 0.11 * turn, 0);
    batter.updateMatrix();
    batter.matrixWorld.copy(batter.matrix);
    // Local points in the batting group's frame (before the portrait turn).
    trunk.updateMatrix();
    const upper = new T.Matrix4().multiplyMatrices(batter.matrix, trunk.matrix);
    const grip0 = V(-hand * (0.84 + 0.023 * load), 1.291 + 0.048 * load, 0.396 + 0.02 * load);
    const tilt = clamp((spot.y - 1.18) * 0.76, -0.735, 0.602);
    const axisHit = V(hand * Math.cos(tilt), Math.sin(tilt), 0);
    const gripHit = V(spot.x, spot.y, 0).addScaledVector(axisHit, -SWEET_OFFSET);
    const end = V(-hand * 0.8, 1.344, -0.361);
    let grip, axis;
    if (t <= 0.07) {
      const k = smooth(0, 0.07, t);
      const yaw = 1.43 * (1 - k),
        angle = (1.1 - 0.16 * load) * (1 - k) + tilt * k;
      grip = grip0.lerp(gripHit, k);
      grip.z += Math.sin(k * Math.PI) * 0.067;
      axis = V(hand * Math.cos(yaw) * Math.cos(angle), Math.sin(angle), Math.sin(yaw) * Math.cos(angle));
      if (k < 1) axis.x -= hand * (1 - k) * (0.33 + 0.06 * load);
      axis.normalize();
    } else {
      const k = smooth(0.07, 0.315, t),
        angle = k * Math.PI * 0.85,
        attitude = tilt * (1 - k) + k * 0.47;
      grip = gripHit.lerp(end, k);
      grip.z -= Math.sin(k * Math.PI) * 0.12;
      axis = V(
        hand * Math.cos(angle) * Math.cos(attitude),
        Math.sin(attitude),
        -Math.sin(angle) * Math.cos(attitude),
      );
    }
    bat.position.copy(grip);
    bat.quaternion.setFromUnitVectors(axisY, axis);
    if (!portrait && t > 0 && t < 0.25)
      fx.batTrail(
        trailGrip.copy(grip).addScaledVector(axis, -0.065),
        trailHead.copy(grip).addScaledVector(axis, 0.845),
        true,
      );
    const feet = [
      V(
        -hand * (1.102 - 0.158 * reach * step),
        0.14 + strike * (0.084 * reach + 0.068 * high + 0.1 * Math.max(0, lean)),
        0.487 - 0.155 * reach * step,
      ),
      V(-hand * (0.946 - 0.263 * reach * step), 0.14 + 0.108 * load, -0.301 - 0.162 * step),
    ];
    for (let i = 0; i < 2; i++) {
      const side = (i === 0 ? -1 : 1) * hand;
      const shoulder = V(side * 0.224, 0.542, 0).applyMatrix4(upper);
      const wrist = grip.clone().addScaledVector(axis, i === 0 ? 0.044 : -0.061);
      const pole = shoulder
        .clone()
        .add(V(-hand * (i === 0 ? 0.25 : 0.1), -0.194 - 0.118 * i, i === 0 ? 0.4 : -0.049));
      const arm = hitterRig.limbs[i];
      poseArm(arm, shoulder, wrist, pole);
      arm.hand.quaternion.copy(bat.quaternion);
      if (hand < 0) arm.hand.rotateY(Math.PI);
      const hip = V(side * 0.114, 0.76, 0).applyMatrix4(batter.matrix);
      const bend = hip.clone().add(V(hand * 0.483, -0.31, i === 0 ? 0.02 : -0.19));
      poseLeg(
        hitterRig.legs[i],
        hip,
        feet[i],
        bend,
        hand * (Math.PI / 2 + (0.13 + 0.33 * i) * step + turn * (i === 0 ? 0.71 : 0.1)),
      );
      if (i === 0) hitterRig.legs[i].shoe.rotateX(0.16 * turn + strike * (0.52 * reach + 0.16 * high));
    }
  }
  function updatePitcher(pitch, clock, state, swingAt) {
    // Coordinates in metres, +Z toward home. Hold, leg lift, stride, cock, release, follow through.
    const t =
      pitch && ['windup', 'pitch', 'flight', 'replay'].includes(state)
        ? clamp(clock - pitch.start, -0.9, 0.52)
        : -0.9;
    const p = sampleKeys(
      [
        [-0.9, 0, -0.42, 0, 0],
        [-0.65, 0.015, -0.49, 0.52, 0],
        [-0.43, 0.035, -0.43, 1.02, 0],
        [-0.2, -0.04, -0.24, 0.72, 0.02],
        [0, -0.08, -0.05, -0.18, -0.04],
        [0.15, -0.06, 0.12, -0.42, -0.13],
        [0.52, 0, -0.18, 0, 0],
      ],
      t,
    );
    const [x, z, yaw, drop] = p;
    pitcher.position.set(x, 0.25 + drop, -18.44 + z);
    pitcher.rotation.y = yaw;

    const follow = 0.344 * smooth(-0.04, 0.126, t) * (1 - smooth(0.14, 0.52, t));
    pitcher.userData.trunk.rotation.set(follow, 0, 0.04);
    pitcher.userData.head.position.z = 0.646 * Math.sin(follow);
    pitcher.userData.head.position.y = 1.427 - 0.635 * (1 - Math.cos(follow));
    pitcher.userData.head.rotation.y = -yaw;
    pitcher.updateMatrixWorld(true);
    const throwing = sampleKeys(
      [
        [-0.9, -0.12, 1.32, -0.2],
        [-0.65, -0.18, 1.42, -0.26],
        [-0.43, -0.57, 1.22, -0.7],
        [-0.2, -0.49, 1.92, -0.78],
        [-0.08, -0.31, 2.02, -0.42],
        [0, 0, 1.75, 0],
        [0.13, 0.3, 1.03, 0.45],
        [0.35, 0.2, 0.96, 0.18],
        [0.52, -0.15, 1.23, -0.08],
      ],
      t,
    );
    const glove = sampleKeys(
      [
        [-0.9, 0.1, 1.34, -0.18],
        [-0.43, 0.13, 1.36, -0.16],
        [-0.2, 0.28, 1.55, 0.3],
        [0, 0.26, 1.22, 0.1],
        [0.22, 0.28, 1.0, -0.12],
        [0.52, 0.18, 1.26, -0.06],
      ],
      t,
    );
    const wrist = V(throwing[0], throwing[1], throwing[2] - 18.44),
      gw = V(glove[0], glove[1], glove[2] - 18.44);

    const throwingShoulder = worldAt(pitcher.userData.trunk, -0.23, 0.55, 0);
    const gloveShoulder = worldAt(pitcher.userData.trunk, 0.23, 0.55, 0);
    wrist.sub(throwingShoulder).clampLength(0, 0.67).add(throwingShoulder);
    gw.sub(gloveShoulder).clampLength(0, 0.67).add(gloveShoulder);
    poseArm(pitcherRig.limbs[0], throwingShoulder, wrist, V(-0.76, 1.7, -18.85));
    poseArm(pitcherRig.limbs[1], gloveShoulder, gw, V(0.62, 1.22, -18.45));
    pitcherGlove.position.copy(gw);
    pitcherGlove.rotation.set(-0.25, yaw, -0.3);
    const front = sampleKeys(
      [
        [-0.9, 0.15, 0.37, -0.36],
        [-0.65, 0.16, 0.62, -0.34],
        [-0.43, 0.18, 0.91, -0.26],
        [-0.2, 0.17, 0.422, 0.164],
        [0, 0.15, 0.12, 0.5],
        [0.2, 0.15, 0.12, 0.5],
        [0.52, 0.15, 0.26, -0.06],
      ],
      t,
    );
    const back = sampleKeys(
      [
        [-0.9, -0.15, 0.37, -0.48],
        [-0.2, -0.15, 0.37, -0.48],
        [0, -0.15, 0.31, -0.41],
        [0.13, -0.15, 0.45, -0.27],
        [0.3, -0.12, 0.46, 0.19],
        [0.52, -0.15, 0.36, -0.3],
      ],
      t,
    );
    for (let i = 0; i < 2; i++) {
      const foot = i ? front : back,
        hip = worldAt(pitcher, i ? 0.12 : -0.12, 0.75, 0),
        ankle = V(foot[0], Math.max(0.375, foot[1]), foot[2] - 18.44);
      poseLeg(pitcherRig.legs[i], hip, ankle, hip.clone().add(V(0, -0.2, 0.65)), yaw);
    }
    if (state === 'windup' && swingAt === null) {
      ball.visible = true;
      ball.position.copy(wrist);
    }
  }
  // Contact patches and directional soft shadows, in one dynamic batch.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, '#101927cf');
  fade.addColorStop(0.5, '#10192782');
  fade.addColorStop(1, '#10192700');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0.72, depthWrite: false }),
    16,
  );
  shadow.frustumCulled = false;
  scene.add(shadow);
  const stamp = new T.Object3D();
  function shadows(hitter) {
    let i = 0;
    function put(x, y, z, w, h, yaw = 0) {
      stamp.position.set(x, y, z);
      stamp.scale.set(w, 1, h);
      stamp.rotation.y = yaw;
      stamp.updateMatrix();
      shadow.setMatrixAt(i++, stamp.matrix);
    }
    for (const g of fielders) put(g.position.x + 0.11, 0.034, g.position.z + 0.12, 0.88, 1.22, 0.62);
    put(pitcher.position.x, 0.265, pitcher.position.z, 1, 0.76);
    if (hitter) {
      for (const leg of hitterRig.legs) {
        const p = leg.shoe.position;
        put(p.x, 0.052, p.z, 0.37, 0.53, leg.shoe.rotation.y);
      }
      put(batter.position.x + 0.36, 0.05, batter.position.z + 0.22, 0.81, 1.83, 1.03);
    }
    if (ball.visible && ball.position.z < 2 && ball.position.z > -100) {
      const p = ball.position,
        r = clamp(0.16 + p.y * 0.061, 0.18, 0.74);
      put(p.x, Math.abs(p.z + 18.44) < 1.8 && Math.abs(p.x) < 1 ? 0.29 : 0.052, p.z, r, r * 0.84);
    }
    shadow.count = i;
    shadow.instanceMatrix.needsUpdate = true;
  }

  function update(show, showcase = false) {
    offense.visible = show;
    // The entire batting rig turns together for the pre-game portrait.
    // In play its parent is always identity so the grip and flight share coordinates.
    offense.rotation.y = showcase ? Math.PI + 0.55 : 0;
    offense.position.set(0, 0, 0);
    if (showcase) {
      offense.position.copy(batter.position).applyQuaternion(offense.quaternion).negate();
      offense.position.y = 0;
    }
    offense.updateMatrixWorld(true);
    sync();
    shadows(show && !showcase);
  }
  return {
    pitcher,
    ball,
    bat,
    batSweet,
    ballMaterial,
    fielders,
    landingMarker,
    resetDefense,
    updateDefense,
    batter,
    hitterRig,
    pitcherRig,
    updateBatter,
    updatePitcher,
    update,
    offense,
  };
}
