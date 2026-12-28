import { uniformKit } from './kits.js?v=stadium1228a';
import { meshTools } from '../asobi-mesh.js?v=stadium1228a';
import { POSITIONS, fieldDestination, SWEET_OFFSET } from '../homerun-fielding.js?v=stadium1228a';

import {receiver} from './diamond/receiver.js?v=stadium1228a';
import {train} from './diamond/motion.js?v=stadium1228a';
import {moveFielders} from './diamond/diamond-field.js?v=stadium1228a';
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

export function createClub(T, scene, fx) {
  const { player: makePlayer, rig: makeRig, gloveGeo, gloveMat, defense } = uniformKit(T);
  const Batch = meshTools(T);
  const { players: fielders, pose: animatePlayer, sync, defenders } = defense(scene, POSITIONS.concat([[0,-18.2],[0,1.35]]));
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
  let stationary=false;
  function resetDefense() {
    stationary=true;pitcher.visible=pitcherRig.group.visible=true;
    fielders.forEach((g, i) => {
      g.userData.wind=g.userData.follow=g.userData.extension=g.userData.scoop=0;
      if(i>=7)g.position.set(0,-42,0);
      else g.position.set(POSITIONS[i][0], 0, POSITIONS[i][1]);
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
      stationary=false;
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
  let catcher;
  function receiving(active,call,reach){
    if(!active){if(catcher)catcher.group.visible=false;return}
    catcher??=receiver(T,scene,Batch,{makePlayer,makeRig,poseLeg,poseArm,gloveGeo,gloveMat});
    catcher.group.visible=true;
    catcher.pose(call?.x??0,call?.y??1.025,reach);
  }
  const pitcherGlove = mesh(gloveGeo, gloveMat, 0, 0, 0, pitcherRig.group);
  function poseArm(r, start, end, pole) {
    const elbow = twoLink(start, end, pole, .359, .365);
    segmentBetween(r.upper, elbow, start);
    segmentBetween(r.lower, end, elbow);
    jointAt(r.elbow, elbow);
    jointAt(r.hand, end);
    r.hand.quaternion.copy(r.lower.quaternion);
  }
  function poseLeg(r, hip, ankle, pole, yaw) {
    const knee = twoLink(hip, ankle, pole, .459, .447);
    segmentBetween(r.upper, knee, hip);
    segmentBetween(r.lower, ankle, knee);
    jointAt(r.knee, knee);
    r.shoe.position.copy(ankle);
    r.shoe.position.y -= 0.12;
    r.shoe.rotation.set(0,yaw,0);
  }
  const {updatePitcher,updateBatter}=train({V,bat,ball,pitcher,pitcherRig,pitcherGlove,batter,
    hitterRig,poseArm,poseLeg,axisY,fx,trailGrip,trailHead,SWEET_OFFSET});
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
    22,
  );
  shadow.frustumCulled = false;
  scene.add(shadow);
  const stamp = new T.Object3D();
  let runners;
  function shadows(hitter) {
    let i = 0;
    function put(x, y, z, w, h, yaw = 0) {
      stamp.position.set(x, y, z);
      stamp.scale.set(w, 1, h);
      stamp.rotation.y = yaw;
      stamp.updateMatrix();
      shadow.setMatrixAt(i++, stamp.matrix);
    }
    for (const g of fielders) if(g.position.y> -2)put(g.position.x + 0.11, 0.034, g.position.z + 0.12, 0.88, 1.22, 0.62);
    if(runners?.group?.visible){
      for(const g of runners.team.players)if(g.position.y>-.1)
        put(g.position.x+.1,.048,g.position.z+.12,.83,1.23,.62);
    }
    if(pitcher.visible)put(pitcher.position.x, 0.265, pitcher.position.z, 1, 0.76);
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
      offense.position.y = -.078;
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
    watchBases(group){runners=group},
    resetDefense,
    updateDefense,
    shiftInfield(shift){
      if(!shift)return;
      stationary=false;
      for(const g of fielders.slice(0,4)){
        g.position.z=POSITIONS[g.userData.index][1]+4;
        animatePlayer(g,0);
      }
    },
    liveDefense(play,t){
      stationary=false;
      pitcher.visible=pitcherRig.group.visible=!!play.automatic||t<.28;
      moveFielders(play,t,fielders,animatePlayer);
    },
    get resting(){return stationary?defenders:null},
    playDefense(i,f){
      stationary=false;
      const g=fielders[i],start=POSITIONS[i];
      if(f.age<=0||!Number.isFinite(f.a)){
        g.position.set(start[0],0,start[1]);g.rotation.y=0;
        animatePlayer(g,0);
      }else{
        g.position.set(f.a,f.b,f.c);g.rotation.y=f.yaw;
        animatePlayer(g,f.age*17,f.b>.003?.65:0);
      }
      sync();
    },
    batter,
    hitterRig,
    pitcherRig,receiving,
    updateBatter,
    updatePitcher,
    update,
    offense,
  };
}
