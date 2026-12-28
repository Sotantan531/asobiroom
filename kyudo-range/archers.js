import { T, clamp, vec, pigment } from './engine.js?v=kyudo20261229';
import { hairstyles } from './heads.js?v=kyudo20261229';
import { tailor } from './garb.js?v=kyudo20261229';
import { FEATHERS, THREADS } from './flight.js?v=kyudo20261229';
import { supportingGear } from './gear.js?v=kyudo20261229';

import { dyedGlove } from './hands.js?v=kyudo20261229';
import { formFor } from './shooting-profile.js?v=kyudo20261229';
import { poseArrows } from './yatsugae.js?v=kyudo20261229';
import { poseFromMotion } from './motion.js?v=kyudo20261229';
import { bodyPose } from './stance.js?v=kyudo20261229';
import { visualBow, STRINGS } from './bows.js?v=kyudo20261229';
import { STATURE } from './anchor.js?v=kyudo20261229';
export { elbow } from './stance.js?v=kyudo20261229';

function bone(parent) {
  const b = new T.Group();
  parent.add(b);
  return b;
}

// An over-under cotton pattern gives the shirt and ties a fine woven
// highlight without a download. Mipmaps suppress shimmer at distance.
function cotton() {
  const data = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    const x = i % 16, y = i >> 4, warp = ((x >> 2) + (y >> 2)) % 2;
    data.set([128 + (warp ? 19 : 7) * Math.cos(x * Math.PI / 2),
      128 + (warp ? 7 : 19) * Math.cos(y * Math.PI / 2), 252, 255], 4 * i);
  }
  const map = new T.DataTexture(data, 16, 16);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(28, 23);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, normalMap: map });
}
const cloth = cotton();
const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
const leather = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
const fibre = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
const dyed = new Set(['top', 'topF', 'inner', 'innerF', 'pants', 'pantsF', 'sleeve', 'cuff', 'foot', 'rightFoot']);
const exposed = new Set(['arm','face','hand','neck','upper','exposure']);
function finish(id, detail) {
  if (id === 'patch') return ink;
  if (exposed.has(id)) return skin;
  if (id === 'guard' || id.startsWith('drawHand')) return leather;
  return detail && dyed.has(id) ? cloth : fibre;
}
const ink = new T.MeshBasicMaterial({ vertexColors: true });
function company(scene, geometry, capacity) {
  const groups = new Map();
  function groupFor(id) {
    if (!groups.has(id)) {
      if (!geometry[id] && id.startsWith('drawHand')) {
        const [style, color]=id.split('-');
        geometry[id]=dyedGlove(geometry[style],color);
      }
      const m = new T.InstancedMesh(geometry[id], finish(id, capacity === 1), capacity * (id==='wrapping'?4:2));
      m.name = 'uniform-' + id;
      // Allocate the morph array at capacity, before compaction of the cast.
      const count = geometry[id].morphAttributes.position?.length;
      if (count) m.setMorphAt(0, { morphTargetInfluences: Array(count).fill(0) });
      m.count = 0;
      m.frustumCulled = false;
      m.userData.lineupBatch = true;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.setColorAt(0, new T.Color());
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      groups.set(id, m);
      scene.add(m);
    }
    return groups.get(id);
  }
  function bind(id, part, name = id) {
    const b = bone(part);
    b.name = name;
    b.userData.batch = groupFor(id);
    const morphs = geometry[id].morphAttributes.position?.length;
    if (morphs) b.morphTargetInfluences = Array(morphs).fill(0);
    b.userData.change = (key) => { b.userData.batch = groupFor(key); };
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
    guard = bind('guard', body),
    pants = bind('pants', clothing),
    patch = bind('patch', clothing, 'university-patch-right-side-thigh');
  // The cloth patterns were sewn facing -X. Turn the lapels and the
  // hakama knot toward +X. The left lapel (-Z) is now on top. The
  // school patch and bare left shoulder each keep their anatomical side.
  top.rotation.y = inner.rotation.y = pants.rotation.y = Math.PI;
  guard.rotation.y = Math.PI;
  guard.visible = false;
  const patchRim = bind('patchRim', clothing);
  bind('neck', body);
  const exposure = bind('exposure', body);
  const head = bone(g);
  const hair = bind('hair-short', head, 'hair'),
    band = bind('band', head),
    embroidery = bind('embroidery', head),
    tie = bind('tie', head);
  const face = bind('face', head);
  hair.userData.tint.set('#29232a');
  tie.visible = false;
  tie.position.set(0, 0.069, 0.141);
  const feet = [],
    segments = [],
    sleeves = [],
    cuffs = [],
    upper = [];
  for (let i = 0; i < 2; i++) {
    // The long, narrow tabi toe faces the inside of each stance.
    feet.push(bind(i ? 'foot' : 'rightFoot', g));
    const a = bone(g);
    segments.push(a, bind('arm', g));
    sleeves.push(bind('sleeve', a));
    cuffs.push(bind('cuff', a));
    upper.push(bind('upper', a));
  }
  const left = bind('hand', g),
    right = bind('drawHand', g);
  const yumi = human ? bone(g) : bind('yumi-shiranagi', g, 'yumi');
  // Two instances of each feather hand fit in the existing batch capacity.
  const quiver=Array.from({length:4},(_,i)=>{
    const node=human?new T.Object3D():bind(i%2?'otoya':'shaft',g);
    node.userData.kind=i%2?'otoya':'haya';
    if(!human){
      node.vanes=bind('vane-'+node.userData.kind,node);
      node.wrap=bind('wrapping',node);
    }
    node.visible=false;
    return node;
  });
  return {
    g,
    body,
    clothing,
    top,
    inner,
    guard,
    pants,
    patch,
    patchRim,
    exposure,
    head,
    face,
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
    quiver,shaft:quiver[0],spare:quiver[1],
    scale: 1,
    build: 1,
    female: false,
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
  const f=formFor(person);
  const u = uniform(person.college),
    key = [person.college, u.top, u.hakama, u.inner, u.patch, u.band, u.skin, person.gender, person.height, person.build, person.model,person.bowSize,person.bowString,person.arrow,person.feather,person.thread,person.hair, person.hairColor, person.face,f.glove,f.color,f.stature,f.build].join('/');
  if (actor.uniformKey === key) return;
  actor.uniformKey = key;
  actor.right.userData.change((f.glove===4?'drawHand4':'drawHand')+(f.color==='brown'?'':'-'+f.color));
  actor.scale = actor.human ? 1+.14*f.stature/STATURE : clamp(Number(person.height) || STATURE, 1.52, 1.93) / STATURE;
  actor.build = clamp(Number(person.build) || 1+.1*f.build, 0.88, 1.14);
  actor.female = person.gender === 'female';
  actor.top.userData.change(actor.female ? 'topF' : 'top');
  actor.inner.userData.change(actor.female ? 'innerF' : 'inner');
  actor.pants.userData.change(actor.female ? 'pantsF' : 'pants');
  actor.guard.visible = actor.female;
  const hair = hairstyles.includes(person.hair) ? person.hair : actor.female ? 'bun' : 'short';
  actor.hair.userData.change('hair-' + hair);
  actor.hair.userData.tint.set(person.hairColor || '#29232a');
  actor.tie.visible = hair === 'pony';
  actor.tie.userData.tint.copy(actor.hair.userData.tint);
  const shape = clamp(Number(person.face) || 0, 0, 3);
  actor.face.morphTargetInfluences[0] = (actor.female ? 0 : 0.43) + 0.19 * shape;
  if (!actor.human) {
    const bow=visualBow(person),string=Object.hasOwn(STRINGS,person.bowString)?person.bowString:'kise';
    actor.yumi.userData.change('yumi-'+(bow.beamId||bow.id)+(string==='kise'?'':'-'+string));
    const material=['bamboo','carbon'].includes(person.arrow)?'-'+person.arrow:'';
    for(const node of actor.quiver){
      node.userData.change((node.userData.kind==='haya'?'shaft':'otoya')+material);
      node.vanes.userData.tint.set(FEATHERS[person.feather]?.color||FEATHERS.white.color);
      node.wrap.userData.tint.set(THREADS[person.thread]?.color||THREADS.red.color);
    }
  }
  for (const part of [actor.top, ...actor.sleeves]) part.userData.tint.set(u.top);
  for (const part of [actor.inner, ...actor.cuffs]) part.userData.tint.set(u.inner);
  actor.pants.userData.tint.set(u.hakama);
  actor.patch.userData.tint.set(u.patch);
  actor.patch.userData.college = person.college;
  actor.patch.userData.color = u.patch;
  actor.band.visible = actor.embroidery.visible = !!u.band;
  actor.embroidery.userData.tint.set(person.college === 'M' ? '#77529c' : u.patch);
  actor.exposure.visible = actor.upper[0].visible = !!u.skin && !actor.female;
  actor.cuffs[0].visible = actor.sleeves[0].visible = !u.skin || actor.female;
  // The bent mete forearm pushes the sleeve towards the shoulder, leaving
  // a short exposed upper arm between the cloth and the point of the elbow.
  actor.upper[1].position.y = 0.727;
  actor.upper[1].scale.set(0.71, 0.28, 0.71);
}

export function poseHuman(a, bow, alignment, palm, clock, stretch, lower, turn, step, hidden, motion) {
  a.handL.copy(bow.position).sub(a.g.position);
  a.yumi.quaternion.copy(bow.quaternion||alignment);
  a.yumi.position.copy(a.handL);
  a.handR.copy(palm).sub(a.g.position);
  a.left.quaternion.copy(alignment);
  bodyPose(a, clock, turn, step, stretch, lower, hidden, motion);
}

export function poseOther(a, t, state) {
  const p = poseFromMotion(a, t, state);
  a.yumi.position.copy(p.grip);
  a.yumi.quaternion.copy(p.rotation);
  if(p.slide) a.yumi.translateY(-p.slide);
  a.handL.copy(p.grip);
  a.left.quaternion.copy(p.alignment);
  a.handR.copy(p.palm);
  const weights = a.yumi.morphTargetInfluences;
  const d = clamp(p.stretch, 0, 1) * (weights.length-1);
  const i = Math.floor(d);
  weights.fill(0);
  if (i > 0) weights[i - 1] = 1 - (d - i);
  if (i < weights.length-1) weights[i] = d - i;
  weights[weights.length-1]=clamp(Math.min(1-d,1-(p.nocked??1)),0,1);
  bodyPose(a, t + a.lane * 0.45, p.turn, p.step, p.bodyStretch, p.lower, false, p.motion);
  poseArrows(a,p,p.motion,p.lower);
}

export function buildArchers(scene, soft, lanes = 6, fields = 4) {
  const geometry = lanes*fields || soft ? tailor(false) : {};
  const actorGroup = company(scene, soft ? geometry : tailor(true), 1);
  if(lanes*fields) Object.defineProperties(geometry, Object.getOwnPropertyDescriptors(supportingGear(soft,true)));
  const ensemble = company(scene, geometry, lanes * fields);
  const human = actor(actorGroup.bind, true);
  const lineup = Array.from({ length: lanes * fields }, (_, n) =>
    Object.assign(actor(ensemble.bind), { field: Math.floor(n / lanes), lane: n % lanes }),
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
      // Soles and their contact shadows pivot together at shai.
      const c = Math.cos(a.g.rotation.y), s = Math.sin(a.g.rotation.y);
      floor.setMatrixAt(n++, matrix.makeScale(0.97, 1, 1.26).setPosition(x - c * 0.16, y + 0.001, z + s * 0.16));
      for (const f of a.feet) {
        const footX = f.position.x + 0.057, footZ = f.position.z;
        floor.setMatrixAt(
          n++,
          matrix.makeScale(0.44, 1, 0.3).setPosition(x + c * footX + s * footZ, y + 0.0014, z + c * footZ - s * footX),
        );
      }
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
