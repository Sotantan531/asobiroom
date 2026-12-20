import { T, clamp, smooth, vec, pigment } from './engine.js?v=20261220';
import { tailor } from './garb.js?v=20261220b';
import { supportingGear } from './gear.js?v=20261220b';

const up = vec(0, 1, 0),
  to = vec(),
  normal = vec(),
  tmp = vec();
function hinge(anchor, a, b) {
  to.subVectors(b, a);
  anchor.position.copy(a);
  anchor.scale.y = to.length();
  anchor.quaternion.setFromUnitVectors(up, to.normalize());
}

// Two-link IK in the plane of the upper arm and the desired elbow pole.
// Reaching above the head rotates the shoulder girdle before extending
// the arm. The glove and the arrow's nock are authoritative constraints.
export function elbow(base, joint, end, pole, upper, lower) {
  const span = to.subVectors(end, base).length();
  to.normalize();
  if (span > upper + lower - 0.001) base.addScaledVector(to, span - upper - lower + 0.001);
  const d = base.distanceTo(end);
  const projection = (d * d + upper * upper - lower * lower) / (2 * Math.max(d, 0.0001));
  const height = Math.sqrt(Math.max(0, upper * upper - projection * projection));
  normal.copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
  joint.copy(base).addScaledVector(to, projection).addScaledVector(normal, height);
}

function bone(parent) {
  const b = new T.Group();
  parent.add(b);
  return b;
}

const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const ink = new T.MeshBasicMaterial({ vertexColors: true });
function company(scene, geometry, capacity) {
  const groups = new Map();
  function bind(id, part, name = id) {
    if (!groups.has(id)) {
      const m = new T.InstancedMesh(geometry[id], id === 'patch' ? ink : cloth, capacity * 2);
      m.name = 'uniform-' + id;
      // Allocate the morph array at capacity, before compaction of the cast.
      if (id === 'yumi') m.setMorphAt(0, { morphTargetInfluences: [0] });
      m.count = 0;
      m.frustumCulled = false;
      m.userData.lineupBatch = true;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.setColorAt(0, new T.Color());
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      groups.set(id, m);
      scene.add(m);
    }
    const b = bone(part);
    b.name = name;
    b.userData.batch = groups.get(id);
    b.userData.tint = new T.Color();
    return b;
  }
  function sync(actors) {
    for (const b of groups.values()) b.count = 0;
    for (const actor of actors) {
      if (!actor.g.visible || !actor.inFrame) continue;
      actor.g.updateMatrixWorld(true);
      actor.g.traverseVisible((part) => {
        const b = part.userData.batch;
        if (!b) return;
        if (b.morphTexture) b.setMorphAt(b.count, part);
        b.setMatrixAt(b.count, part.matrixWorld);
        b.setColorAt(b.count++, part.userData.tint);
      });
    }
    for (const b of groups.values()) {
      b.visible = b.count > 0;
      if (!b.visible) continue;
      if (b.morphTexture) b.morphTexture.needsUpdate = true;
      b.instanceColor.needsUpdate = true;
      b.instanceMatrix.needsUpdate = true;
    }
  }
  return { bind, sync };
}

function actor(bind, human = false) {
  const g = new T.Group();
  const body = bone(g),
    clothing = bone(g);
  const top = bind('top', body),
    inner = bind('inner', body),
    pants = bind('pants', clothing),
    patch = bind('patch', clothing, 'university-patch-right-side-thigh');
  // The cloth patterns were sewn facing -X. Turn the lapels and the
  // hakama knot toward +X. The left lapel (-Z) is now on top. The
  // school patch and bare left shoulder each keep their anatomical side.
  top.rotation.y = inner.rotation.y = pants.rotation.y = Math.PI;
  bind('patchRim', clothing);
  bind('neck', body);
  const exposure = bind('exposure', body);
  const head = bone(body);
  const hair = bind('hair', head, 'hair'),
    band = bind('band', head),
    embroidery = bind('embroidery', head),
    tie = bind('tie', head);
  bind('face', head);
  tie.position.set(0, 0.069, 0.141);
  const feet = [],
    segments = [],
    sleeves = [],
    cuffs = [],
    upper = [];
  for (let i = 0; i < 2; i++) {
    feet.push(bind('foot', g));
    const a = bone(g);
    segments.push(a, bind('arm', g));
    sleeves.push(bind('sleeve', a));
    cuffs.push(bind('cuff', a));
    upper.push(bind('upper', a));
  }
  const left = bind('hand', g),
    right = bind('drawHand', g);
  const yumi = human ? bone(g) : bind('yumi', g);
  if (!human) yumi.morphTargetInfluences = [0];
  const shaft = human ? null : bind('shaft', yumi);
  return {
    g,
    body,
    clothing,
    top,
    inner,
    pants,
    patch,
    exposure,
    head,
    hair,
    band,
    embroidery,
    tie,
    feet,
    segments,
    sleeves,
    cuffs,
    upper,
    left,
    right,
    yumi,
    shaft,
    shoulderL: vec(),
    shoulderR: vec(),
    elbowL: vec(),
    elbowR: vec(),
    handL: vec(),
    handR: vec(),
    uniformKey: null,
    person: null,
    releasedAt: -10,
    inFrame: true,
    human,
  };
}

export function dress(actor, person, uniform) {
  if (!actor || !person) return;
  actor.person = person;
  const u = uniform(person.college),
    key = [person.college, u.top, u.hakama, u.inner, u.patch, u.band, u.skin].join('/');
  if (actor.uniformKey === key) return;
  actor.uniformKey = key;
  for (const part of [actor.top, ...actor.sleeves]) part.userData.tint.set(u.top);
  for (const part of [actor.inner, ...actor.cuffs]) part.userData.tint.set(u.inner);
  actor.pants.userData.tint.set(u.hakama);
  actor.patch.userData.tint.set(u.patch);
  actor.patch.userData.college = person.college;
  actor.patch.userData.color = u.patch;
  actor.band.visible = actor.embroidery.visible = !!u.band;
  actor.embroidery.userData.tint.set(person.college === 'M' ? '#77529c' : u.patch);
  actor.exposure.visible = actor.upper[0].visible = !!u.skin;
  actor.cuffs[0].visible = actor.sleeves[0].visible = !u.skin;
  actor.upper[1].visible = false;
}

const lPole = vec(),
  rPole = vec();
function bodyPose(a, time, turn, step, stretch, lower, hidden) {
  const lift = clamp((a.handL.y - 1.32) * 1.65, 0, 1);
  const breath = 0.004 * (1 - stretch) * Math.sin(2.5 * time);
  const pitch = tmp.set(0, 0, -1).applyQuaternion(a.left.quaternion).y;
  const adjustment = clamp((pitch - 0.01) * 0.245, -0.027, 0.027) * smooth((stretch - 0.63) / 0.37);
  const rise = 0.061 * lift + breath;
  // Y is up. The left side points at the mato (-Z), the chest faces
  // +X, and the arrow runs along the right cheek. The nock and grip
  // are fixed by the shot. Set the posture around them, never vice versa.
  const hip = -0.162;
  const open = 1 - stretch;
  const lean = clamp((a.handL.x + 0.04) * 0.27, -0.03, 0.03) * stretch;
  const back = hip - 0.026 * open + lean;
  a.clothing.position.set(hip, 0, 0.018 * stretch);
  a.body.position.set(back, 0.076 + rise * 0.43 + adjustment * 0.6, 0.057 * stretch);
  a.body.scale.y = 0.92;
  a.body.rotation.y = 0.075 * open + 0.035 * (1 - step);
  // The upper lip meets the arrow at full draw (kuchiwari). The eyes
  // turn toward the target first, followed by the drawing motion.
  a.head.position.set(0.052, (1.457 + breath * 0.6 + adjustment * 0.4) / 0.92, -0.018);
  a.head.scale.y = 1 / 0.92;
  a.head.rotation.y = -0.148 - (1 - turn) * 1.31 - a.body.rotation.y;
  a.head.rotation.x = -0.032 - 0.12 * (1 - turn) - lower * 0.08;
  a.head.visible = !hidden;
  a.tie.rotation.x = -0.08 + Math.sin(time * 3.5) * 0.043;
  a.tie.rotation.z = -0.09 + Math.sin(time * 2) * 0.046;
  a.feet.forEach((o, i) => {
    const s = i ? 1 : -1,
      u = smooth(step * 2 - i);
    o.position.set(hip, 0.002 + Math.sin(u * Math.PI) * 0.019, s * (0.106 + 0.148 * u));
    o.rotation.y = Math.PI - s * (0.28 + 0.41 * u);
  });
  a.shoulderL.set(
    back + 0.009 + 0.036 * lift,
    1.344 + rise - 0.022 * stretch,
    -0.185 - 0.024 * lift + 0.075 * stretch,
  );
  a.shoulderR.set(back + 0.015 + 0.033 * lift, 1.344 + rise, 0.182 - 0.037 * lift + 0.067 * stretch);
  const anchor = a.handL;
  // Derive the wrist centres from the hand meshes. The bow rotates within
  // the palm on yugaeri. The left forearm stays clear of the string.
  tmp.set(-0.027, -0.014, 0.052).applyQuaternion(a.left.quaternion).add(anchor);
  lPole.set(0.16 - 0.8 * stretch, -0.81 + 0.93 * stretch, -1.2 * (1 - stretch));
  elbow(a.shoulderL, a.elbowL, tmp, lPole, 0.268, 0.238);
  hinge(a.segments[0], a.shoulderL, a.elbowL);
  hinge(a.segments[1], a.elbowL, tmp);
  tmp.set(0.022, -0.045, 0.108).applyQuaternion(a.right.quaternion).add(a.handR);
  rPole.set(0.28 + 0.29 * stretch, -0.73 + 1.42 * stretch, 0.97);
  elbow(a.shoulderR, a.elbowR, tmp, rPole, 0.295, 0.264);
  hinge(a.segments[2], a.shoulderR, a.elbowR);
  hinge(a.segments[3], a.elbowR, tmp);
  a.left.position.copy(anchor);
  a.right.position.copy(a.handR);
  a.right.visible = !hidden;
  // A first-person camera is beside the drawing hand.
  a.segments[2].visible = a.segments[3].visible = !hidden;
}

export function poseHuman(a, bow, alignment, nock, clock, stretch, lower, turn, step, hidden) {
  a.handL.copy(bow.position).sub(a.g.position);
  a.handR.copy(nock).sub(a.g.position);
  a.left.quaternion.copy(alignment);
  a.right.quaternion.copy(alignment);
  bodyPose(a, clock, turn, step, stretch, lower, hidden);
}

export function poseOther(a, t, anticipate) {
  const since = t - a.releasedAt;
  const after = since >= 0 && since < 1.7;
  const lower = after ? smooth((since - 0.85) / 0.75) : 0;
  const elapsed = clamp(t - (a.lastPose ?? t), 0, 0.5);
  a.lastPose = t;
  const target = after ? 1 - lower : anticipate;
  const last = a.draw ?? 0;
  const draw = (a.draw = after ? target : last + clamp(target - last, -elapsed * 1.5, elapsed * 2.9));
  const lift = after ? 0 : 0.46 * Math.sin(draw * Math.PI);
  const pitch = 0.095 * (1 - draw);
  a.yumi.position.set(0.108 - 0.148 * draw, 0.948 + 0.472 * draw + lift, -0.295 - 0.355 * draw);
  a.yumi.rotation.set(pitch, after ? smooth((since - 0.02) / 0.13) * Math.PI * draw : 0, 0);
  a.handL.copy(a.yumi.position);
  a.left.rotation.set(pitch, 0, 0);
  a.right.quaternion.copy(a.left.quaternion);
  const pull = (a.yumi.morphTargetInfluences[0] = after ? 1 - smooth(since / 0.03) : draw);
  a.shaft.position.set(0.025 * pull, 0.06, 0.18 + 0.65 * pull);
  a.shaft.visible = !after && anticipate > 0;
  if (after)
    a.handR.set(-0.015, 1.48, 0.18 + 0.26 * smooth(since / 0.125)).lerp(tmp.set(0.108, 0.991, -0.109), lower);
  else a.handR.copy(a.shaft.position).applyQuaternion(a.left.quaternion).add(a.handL);
  bodyPose(a, t + a.lane * 0.45, 0.4 + 0.6 * draw, 1, draw, lower, false);
}
export function buildArchers(scene, soft) {
  const actorGroup = company(scene, tailor(!soft), 1),
    geometry = tailor(false);
  Object.assign(geometry, supportingGear());
  const ensemble = company(scene, geometry, 24);
  const human = actor(actorGroup.bind, true);
  const lineup = Array.from({ length: 24 }, (_, n) =>
    Object.assign(actor(ensemble.bind), { field: Math.floor(n / 6), lane: n % 6 }),
  );
  const all = [human, ...lineup];
  const floor = soft
    ? null
    : new T.InstancedMesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0x301e29,
          transparent: true,
          opacity: 0.53,
          depthWrite: false,
          map: pigment(64, 64, (c) => {
            const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
            g.addColorStop(0, 'white');
            g.addColorStop(0.57, '#ffffff8f');
            g.addColorStop(1, '#fff0');
            c.fillStyle = g;
            c.fillRect(0, 0, 64, 64);
          }),
        }),
        all.length * 3,
      );
  if (floor) {
    floor.frustumCulled = false;
    scene.add(floor);
  }
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    sphere = new T.Sphere(vec(), 1.85);
  function sync(camera) {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    for (const a of all) {
      const { x, y, z } = a.g.position;
      sphere.center.set(x, y + 1.5, z);
      a.inFrame = a.g.visible && (a === human || frustum.intersectsSphere(sphere));
      if (!floor || !a.inFrame) continue;
      floor.setMatrixAt(n++, matrix.makeScale(0.97, 1, 1.26).setPosition(x - 0.16, y + 0.001, z));
      for (const f of a.feet)
        floor.setMatrixAt(
          n++,
          matrix.makeScale(0.44, 1, 0.3).setPosition(x - 0.116, y + 0.0014, z + f.position.z),
        );
    }
    if (floor) {
      floor.count = n;
      floor.visible = !!n;
      floor.instanceMatrix.needsUpdate = !!n;
    }
    actorGroup.sync([human]);
    ensemble.sync(lineup);
  }
  return { human, lineup, sync };
}
