// Bone space is in metres. +X faces out of the chest and -Z toward the mato.
// Both the featured archer and each member of a tachi use this solver.
import { T, vec, clamp, smooth, lerp } from './engine.js?v=kyudo20261229';
import { RIGHT_SLOT,HAYA_SLOT,GROOVE,FEED_AXIS } from './hands.js?v=kyudo20261229';
import { hipX, CLOSED } from './footwork.js?v=kyudo20261229';
import { yumiPath } from './yumi.js?v=kyudo20261229';
import { DRAW,bowFor } from './bows.js?v=kyudo20261229';
import { formFor } from './shooting-profile.js?v=kyudo20261229';
import { releaseProgress } from './form.js?v=kyudo20261229';
import { TEMPO } from './flight.js?v=kyudo20261229';
import { MOUTH } from './anchor.js?v=kyudo20261229';

const up = vec(0, 1, 0), to = vec(), normal = vec(), tmp = vec();
const lPole = vec(), rPole = vec(), wrist = vec(), axis = vec();
const wristLocal = vec(0.018, -0.044, 0.102);
const cuffOrientation = new T.Quaternion().setFromUnitVectors(wristLocal.clone().normalize(), vec(0, 0, 1));
const turnWrist = new T.Quaternion();
const correction=new T.Quaternion(), thumbAxis=vec(), leveled=vec(), stringUp=vec();
const lowerLine=vec(), groove=vec(...GROOVE), servingDirections=new WeakMap();
// Interpolate the real limb path (independent of rendering frequency).
// A full nonlinear bow solve in each glove of each tachi is unnecessary.
function stringDirection(person,stretch) {
  const model=bowFor(person||{});
  let table=servingDirections.get(model);
  if(!table) {
    table=Array.from({length:17},(_,i)=>{
      const path=yumiPath(model,i/16);
      return vec().subVectors(path.lower.tip,path.mid).normalize();
    });
    servingDirections.set(model,table);
  }
  const d=clamp(stretch,0,1)*16,i=Math.min(15,Math.floor(d));
  return lowerLine.copy(table[i]).lerp(table[i+1],d-i).normalize();
}
const hingeFrame = new T.Matrix4(), along = vec(), inside = vec(), outside = vec();

function settleSleeve(a) {
  if (!a.sleeves[1].morphTargetInfluences) return;
  along.subVectors(a.elbowR, a.shoulderR).normalize();
  inside.subVectors(a.handR, a.elbowR).normalize();
  const fold = smooth((-along.dot(inside) - 0.03) / 0.82);
  a.sleeves[1].morphTargetInfluences[0] = fold;
  a.cuffs[1].morphTargetInfluences[0] = fold;
  outside.crossVectors(inside, along).normalize();
  inside.crossVectors(along, outside);
  a.segments[2].quaternion.setFromRotationMatrix(hingeFrame.makeBasis(inside, along, outside));
}

function hinge(bone, a, b, width) {
  to.subVectors(b, a);
  bone.position.copy(a);
  bone.scale.set(width, to.length(), width);
  bone.quaternion.setFromUnitVectors(up, to.normalize());
}

// Two-link IK. Allow the shoulder blade to protract before the arm locks.
// The socket remains below the collar even when the hands are overhead.
export function elbow(base, joint, end, pole, upper, lower) {
  const span = to.subVectors(end, base).length();
  to.normalize();
  if (span > upper + lower - 0.001) base.addScaledVector(to, span - upper - lower + 0.001);
  const d = base.distanceTo(end);
  const projection = (d * d + upper * upper - lower * lower) / (2 * Math.max(d, 0.0001));
  const h = Math.sqrt(Math.max(0, upper * upper - projection * projection));
  normal.copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
  joint.copy(base).addScaledVector(to, projection).addScaledVector(normal, h);
}

// The motohazu rests on the outer cloth above the left kneecap. Measure
// the real pleated surface once per build rather than reusing a fixed world
// point for all players. Local X in the sewing pattern faces backwards.
const kneeSites=new WeakMap();
export function leftKnee(a,crouch=0) {
  const f=formFor(a.person);
  const cloth=a.pants?.userData?.batch?.geometry;
  const width=a.build*(a.female?.918:1)+(a.female?.066:0);
  const height=.468;
  const z=-.24-.02*f.stance-.006*f.reach-.005*f.toes;
  const centre=.018+.0091*f.balance;
  const dz=(centre-z)/width;
  let cached=kneeSites.get(a);
  if(!cached || cached.cloth!==cloth || cached.dz!==dz) {
    let front=.091;
    if(cloth) {
      const ray=new T.Ray(vec(-.65,height,dz),vec(1,0,0));
      const u=vec(),v=vec(),w=vec(),point=vec();
      const id=cloth.index.array,p=cloth.attributes.position;
      let hit=0;
      for(let i=0;i<id.length;i+=3) {
        u.fromBufferAttribute(p,id[i]); v.fromBufferAttribute(p,id[i+1]); w.fromBufferAttribute(p,id[i+2]);
        if(ray.intersectTriangle(u,v,w,false,point))hit=Math.max(hit,-point.x);
      }
      if(hit)front=hit;
    }
    cached={cloth,dz,front};
    kneeSites.set(a,cached);
  }
  return vec(hipX(a)+(cached.front+.21*crouch)*a.build,(height-.092*crouch)*a.scale,z-.04*crouch);
}

function footwork(a, hip, step, motion) {
  const f=formFor(a.person);
  const angle = Math.PI / 6+.057*f.toes;
  // Tabi tips in garb.js lie 190 mm ahead of the ankle, 34 mm inwards.
  // Plant both big toes, not the ankle centres, on the shooting axis.
  const toeX = a.scale*(.19*Math.cos(angle)+.034*Math.sin(angle));
  const toeZ = a.scale*(.19*Math.sin(angle)-.034*Math.cos(angle));
  const opened = DRAW * 0.5+.041*f.stance+.012*f.reach - toeZ;
  for (let i = 0; i < 2; i++) {
    const foot = a.feet[i], side = i ? 1 : -1;
    const t = smooth(2 * step - i);
    const spread = Math.sin(Math.PI * t);
    const pace = (i ? motion?.rightLift : motion?.leftLift) || 0;
    const pivot = Math.max(0, side * (motion?.pivot || 0));
    foot.scale.setScalar(a.scale);
    foot.position.set(
      lerp(hip+.004,-toeX,t) - side * (motion?.stride || 0),
      0.001 + (spread * 0.004 + 0.003 * pace + 0.003 * pivot) * a.scale,
      side * lerp(CLOSED, opened, t),
    );
    foot.rotation.y = Math.PI - side * (angle * t + (motion?.corner || 0));
    foot.rotation.z = 0;
  }
}

export function bodyPose(a, time, turn, step, stretch, lower, hidden, motion) {
  const scale = a.scale;
  const f = formFor(a.person);
  const carry = motion?.carry || 0;
  const crouch=clamp(motion?.crouch||0,0,1);
  const floorGrip=clamp(motion?.floorGrip||0,0,1);
  const incline = -(motion?.salute || 0) * 0.155-1.274*crouch;
  const broad = a.build * (a.female ? 0.918 : 1);
  const lift = clamp((a.handL.y / scale - 1.39) / 0.36, 0, 1);
  const draw = smooth((stretch - 0.33) / 0.67);
  const released = motion?.since != null;
  const follow = released ? releaseProgress(f,motion.since) * (1 - lower) : 0;
  const open = released ? smooth(motion.since / 0.044) * (1 - lower) : 0;
  const uchi=motion?.phase==='uchi', hiki=motion?.phase==='hiki';
  const age=motion?.progress!=null ? motion.progress*(TEMPO[motion.phase]||1) : motion?.age||0;
  const riseAt=uchi ? smooth(age/TEMPO.uchi) : 0;
  const enter=hiki ? smooth(age/TEMPO.daisan) : 0;
  const exit=hiki ? smooth((age-TEMPO.daisan)/(TEMPO.hiki-TEMPO.daisan)) : 0;
  const daisan=enter*(1-exit);
  const mid=4*exit*(1-exit);
  const ready=motion?.phase==='prep' ? motion.groove||0 : motion?.phase==='breathe' ? 1 : uchi ? 1-riseAt : 0;
  const extension=hiki ? exit : motion?.phase==='kai'||released ? (1-lower) : 0;
  const hold=extension*(1-follow);
  const twist=pronation(f,motion,riseAt,enter,exit,follow,lower);
  const tension = clamp(motion?.tension || 0, 0, 1);
  const stretchOut = motion?.phase === 'kai' ? smooth((motion.age || 0) / 4.2) : released ? draw : 0;
  const breath = (0.0037 - 0.0026 * draw) * Math.sin(time * (2.38 + tension * 0.45+.27*f.breathing))*(1+.45*f.breathing);
  const shift = 0.029 * Math.sin(2 * Math.PI * step) - 0.018 * (motion?.pivot || 0);
  const hip = hipX(a);
  const back = hip+.008*f.posture+.006*f.chest+.005*f.chestOpen*draw - (1 - draw) * 0.003 + breath * 0.22;
  const brace=.005*hold+.0025*stretchOut;
  const rise = 0.019 * lift + breath - brace;
  const weight = shift+.013*f.balance+.003*f.sway*hold*Math.sin(3.32*time) + 0.0018 * tension * Math.sin(time * 2.11);
  a.clothing.position.set(hip, 0, 0.018 + 0.009 * draw + weight * 0.7);
  a.clothing.scale.set(a.build, scale, broad + (a.female ? 0.066 : 0));
  a.clothing.rotation.y=.008*Math.sin(time*2.11)*tension-.027*shift-.004*follow;
  a.body.position.set(back, (0.078 + rise) * scale, 0.018 + 0.015 * draw + weight);
  a.body.scale.set(a.build+.018*f.chest+.022*f.chestOpen*draw, 0.92 * scale, broad+.024*f.scapula*draw);
  a.body.rotation.x = 0;
  a.body.rotation.y = 0.025 * (1 - draw) * (1 - carry);
  // Yu hinges at the waist. The neck and back stay aligned while both
  // hands remain at hip height and the horn keeps its floor clearance.
  a.body.rotation.z = incline;
  const waist = 0.94 * scale;
  if (incline) inclineAt(a.body.position, hip, waist, incline);
  if(crouch) {
    crouchAt(a.body.position,crouch,scale);
    // Incline over the right knee while keeping the feet rooted.
    const pivot=tmp.set(hip-.074*crouch,waist-.474*scale*crouch,.033*crouch);
    bend.setFromAxisAngle(chestAxis,.158*crouch);
    a.body.position.sub(pivot).applyQuaternion(bend).add(pivot);
    a.body.quaternion.premultiply(bend);
  }
  footwork(a, hip, step, motion);
  a.pants.morphTargetInfluences[0] = a.patch.morphTargetInfluences[0] = a.patchRim.morphTargetInfluences[0] = 1 - step;
  a.pants.morphTargetInfluences[1]=a.patch.morphTargetInfluences[1]=a.patchRim.morphTargetInfluences[1]=crouch;
  const grip=1-Math.max(motion?.slots||0,motion?.softGrip||0,carry);
  const fingers=a.left.morphTargetInfluences;
  fingers[0] = motion?.guidePoint?0:motion?.slots||0;
  fingers[1]=(motion?.softGrip||0)*(1-(motion?.slots||0));
  // Hand variations are additive deltas about the seated hand. They
  // vanish while the two shafts are held between separated fingers.
  const close=clamp(.7*f.wrap+.25*f.setPalm*daisan+.14*f.heel*draw-.16*f.size,-1,1);
  fingers[2]=Math.max(0,f.index)*grip;
  fingers[3]=Math.max(0,-f.index)*grip;
  fingers[4]=clamp(.8*f.thumb-.15*f.size+.1*f.heel,-1,1)*grip;
  fingers[5]=clamp(.62*close+.38*f.middleGrip,-1,1)*grip;
  fingers[6]=clamp(.67*close+.33*f.ringGrip,-1,1)*grip;
  fingers[7]=clamp(.44*close+.56*f.pinky,-1,1)*grip;
  a.right.morphTargetInfluences[0] = open * (1 - 0.27 * follow);
  a.right.morphTargetInfluences[1] = motion?.spread || 0;
  a.right.morphTargetInfluences[2] = motion?.index || 0;
  a.right.morphTargetInfluences[3] = motion?.pinch ?? (motion?.kind!=='empty'&&['enter','waiting'].includes(motion?.phase)?1:motion?.kind==='haya'?smooth((lower-.58)/.42):0);
  const fingersR=a.right.morphTargetInfluences;
  const single=(motion?.goal||4)-4*Math.floor((motion?.row||0)/4)===3;
  fingersR[3]*=1-floorGrip;
  fingersR[4]=Math.max(motion?.transfer||0,(motion?.floorOpen||0)*floorGrip);
  fingersR[5]=motion?.ring||0;
  fingersR[6]=single?0:floorGrip;
  fingersR[7]=single?floorGrip:0;
  const feedStart=(motion?.pinch||0)*smooth(((motion?.approach||0)-.45)/.55);
  const first=Math.max(feedStart,motion?.firstFeed||0),cup=motion?.cup||0;
  const guide=Math.max(first,cup);
  fingersR[3]*=1-guide;
  fingersR[8]=first*(1-cup);
  fingersR[9]=cup;
  fingersR[10]=0;

  // Two-step ashibumi. Sight the target as the left foot opens, then
  // lower the gaze to place the right foot. Monomi comes later.
  const opening = motion?.phase === 'enter' || (motion?.phase === 'prep' && step < 1);
  const place = opening ? smooth((step - 0.37) / 0.31) : 0;
  const look = opening ? (motion.sight ?? smooth(step / 0.28)) * (1 - place)
    : turn * (1 - smooth((lower - 0.78+.09*f.gazeBack) / (0.22+.09*f.gazeBack)));
  const down = place * (1 - smooth((step - 0.75) / 0.25));
  a.head.position.set(
    -0.102 - 0.028 * (1 - look)+.005*f.cheek*draw,
    (MOUTH + 0.063 + .011*f.neck*(1-draw)-.006*f.mouth*draw + (1 - draw) * (0.01 * lift + breath)) * scale + 0.063 * (1 - scale),
    0.01 + weight,
  );
  a.head.rotation.order = 'YXZ';
  a.head.rotation.z = 0;
  a.head.rotation.y = -lerp(lerp(1.52, Math.PI / 2, carry), 0.14-.072*f.gaze, look);
  // A small nod represents part of the downward gaze through the nose.
  const restPitch = Math.atan2(a.head.position.y, 4) * 0.36;
  a.head.rotation.x = -lerp(lerp(0.133, restPitch, carry), 0.01, look) - 0.42 * down - 0.27 * (motion?.glance || 0) + incline;
  if (incline) inclineAt(a.head.position, hip, waist, incline);
  if(crouch) {
    crouchAt(a.head.position,crouch,scale);
    const pivot=tmp.set(hip-.074*crouch,waist-.474*scale*crouch,.033*crouch);
    a.head.position.sub(pivot).applyQuaternion(bend).add(pivot);
    a.head.quaternion.premultiply(bend);
    a.head.rotation.x+=.21*crouch;
    a.head.rotation.y-=.10*crouch;
  }
  a.head.visible = !hidden;
  a.tie.rotation.x = -0.08 + Math.sin(time * 3.5) * 0.029;
  a.tie.rotation.z = -0.09 + Math.sin(time * 2) * 0.033;

  // A socket follows the clavicle. The subtle lateral settling at kai
  // expresses nobiai without extending the arrow through the bow.
  for (const sign of [-1, 1]) {
    const shoulder = sign < 0 ? a.shoulderL : a.shoulderR;
    shoulder.set(.014+.023*lift-.008*f.fit*hold+.004*sign*f.scapula*draw,
      1.378+.009*f.shoulder-.004*f.fit*hold-.004*draw*(1-lower),
      sign*(.179+(.003+.003*f.extension)*stretchOut+.003*f.expand*follow))
      .multiply(a.body.scale).applyQuaternion(a.body.quaternion).add(a.body.position);
  }
  const width = Math.sqrt(broad * scale);
  const reach = 0.981+.035*f.reach + 0.019 * scale + Math.max(0, scale - 1) * (0.35 + 0.2 * lift) * (1 - draw);
  // The thumb still points up the long limb, but the fingers close
  // around the side of the grip when the string faces outwards.
  // The six sampled pad contacts are periodic at half a revolution.
  fingers.fill(0,8);
  if(motion?.guidePoint)fingers[13]=motion.slots||0;
  if(released&&a.yumi) {
    const roll=correction.copy(a.left.quaternion).invert().multiply(a.yumi.quaternion);
    const t=((2*Math.atan2(roll.y,roll.w)/Math.PI)%1+1)%1*6;
    const slot=Math.floor(t),w=t-slot;
    if(slot)fingers[7+slot]=grip*(1-w);
    if(slot<5)fingers[8+slot]=grip*w;
  }
  if (carry) a.left.rotateY(1.48 * carry);
  if (motion?.fit) a.left.rotateY(-0.18 * motion.fit);
  a.left.rotateY(grip*(.075*f.heel*draw-.028*f.size));
  a.left.rotateX(grip*(.042*f.pressure+.009*hold*(f.sway-f.steady)*Math.sin(time*4.41)));
  a.left.position.copy(a.handL);
  if(motion?.slots && motion.guidePoint) {
    // Roll the bow in the web as the shaft stays level. Move the pair of
    // pads on the shaft axis, never slide it through the index finger.
    const w=motion.slots,dir=motion.feedDir||shaftAxis;
    thumbAxis.copy(shaftAxis).applyQuaternion(a.left.quaternion);
    correction.setFromUnitVectors(thumbAxis,dir);
    a.left.quaternion.slerp(correction.multiply(a.left.quaternion),w);
    tmp.fromArray(HAYA_SLOT).applyQuaternion(a.left.quaternion).add(a.handL);
    tmp.subVectors(motion.guidePoint,tmp);
    tmp.addScaledVector(dir,-tmp.dot(dir));
    a.left.position.addScaledVector(tmp,w);
  }
  wrist.set(-0.027, -0.014, 0.046).applyQuaternion(a.left.quaternion).add(a.left.position);
  // Use the freedom at the shoulder to push into the grip with a nearly
  // extended arm, rather than letting IK collapse the elbow inward.
  const span = axis.subVectors(wrist, a.shoulderL).length();
  a.shoulderL.addScaledVector(axis.normalize(),
    clamp(span - 0.498 * reach, -0.033, 0.024) * smooth((stretch - 0.67) / 0.33));
  lPole.set(-0.23 - 0.76 * draw, -0.64 + 0.42 * draw, -1.2 * (1 - draw));
  lPole.z-=ready*(.22*f.elbows+.09*f.circle);
  lPole.lerp(leftRest, carry);
  if(crouch)lPole.applyAxisAngle(zAxis,incline);
  elbow(a.shoulderL, a.elbowL, wrist, lPole, 0.265 * reach, 0.237 * reach);
  hinge(a.segments[0], a.shoulderL, a.elbowL, width);
  hinge(a.segments[1], a.elbowL, wrist, width);

  // The drawing forearm and glove form a continuous lever. Orient the cuff
  // toward the elbow, rotating about the string groove under the nock.
  // Maintain the right elbow behind the arrow line while the forearm
  // unfolds. The pole must support the elbow as it turns past the shoulder.
  const sweep = Math.sin(Math.PI * follow) * draw;
  rPole.set(0.163 - 0.36 * draw - 0.72 * follow, -0.69 + 0.78 * draw + 0.22 * sweep, 1 - 0.19 * follow);
  // Lead the descent from the elbow. The collar stays down as the
  // shoulder opens, leaving room under the glove through daisan.
  rPole.y+=1.60*lift*(1-draw)+.69*daisan+.18*hold+.48*follow*follow+.025*stretchOut*(1-follow)+.16*f.elbowHeight*daisan+.11*f.elbowPath*mid+.085*f.elbow*hold+.105*f.finishElbow*follow;
  rPole.x-=.19*hold+.195*lift*(1-draw);
  rPole.x-=.15*f.elbowSpread*daisan+.076*f.spread*follow+.055*twist;
  rPole.z+=ready*(.12*f.elbows+.06*f.circle);
  rPole.lerp(rightRest, motion?.rightCarry ?? carry);
  // Let the wrist flex under the plate, keeping the cuff behind both shafts.
  const taking = motion?.supinate || 0;
  rPole.x -= 0.52 * Math.abs(taking);
  // Give the lower shaft room below the cuff during the shoulder-high pass.
  rPole.x -= .67*(motion?.slots||0)*(1-Math.abs(taking));
  elbow(a.shoulderR, a.elbowR, a.handR, rPole, 0.271 * reach, 0.344 * reach);
  axis.subVectors(a.elbowR, a.handR).normalize();
  const yaw = Math.atan2(axis.x, axis.z) - 0.54 * Math.abs(taking)+.041*f.fist*hold+.045*f.hookDepth*ready;
  const pitchArm = -Math.asin(clamp(axis.y, -1, 1)) + 0.33 * Math.abs(taking);
  // Level the thumb across the vertical string. Allow the wrist to
  // unwind only after separation, or while carrying the bow.
  const onString = motion?.groove ?? (['breathe','uchi','hiki','kai'].includes(motion?.phase)
    ? 1 : released ? 1 - smooth(motion.since / 0.18) : 0);
  // Positive rotation around +Z is counter-clockwise when looking at
  // the target. Pronation builds progressively, from the elbow down.
  const load=.91*onString+.08*daisan+.12*hold+.55*follow
    -(motion?.phase==='prep'?.35*onString*(1-(motion.adjust||0)):0);
  const roll = load - Math.PI*.5*taking + .305*twist;
  tmp.set(0,0,1).applyQuaternion(cuffOrientation);
  const horizontal = Math.atan2(tmp.y * Math.cos(roll) + tmp.x * Math.sin(roll), tmp.z);
  const pitch = lerp(pitchArm, horizontal, onString);
  turnWrist.setFromEuler(tmpEuler.set(pitch, yaw, roll, 'YXZ')).multiply(cuffOrientation);
  if(onString) {
    // During torikake the bow is inclined over the kneecap. Orthogonality
    // is to its string, not to a world vertical. Correct the entire hand.
    stringUp.copy(up).applyQuaternion(a.yumi.quaternion);
    thumbAxis.set(0,0,-1).applyQuaternion(turnWrist);
    leveled.copy(thumbAxis).addScaledVector(stringUp,-thumbAxis.dot(stringUp)).normalize();
    if(leveled.lengthSq()>.99) {
      correction.setFromUnitVectors(thumbAxis,leveled);
      turnWrist.slerp(correction.multiply(turnWrist),onString);
    }
  }
  if(guide) {
    thumbAxis.copy(FEED_AXIS).applyQuaternion(turnWrist);
    correction.setFromUnitVectors(thumbAxis,motion.feedDir||shaftAxis);
    turnWrist.slerp(correction.multiply(turnWrist),guide);
    // Rotate about the shaft when the hand returns for the nock. The
    // shaft, the grip under it and the other arm's support stay still.
    if(cup)turnWrist.premultiply(correction.setFromAxisAngle(motion.feedDir||shaftAxis,.32*cup));
  }
  if(floorGrip)turnWrist.slerp(floorWrist,floorGrip);
  a.right.quaternion.copy(turnWrist);
  a.right.position.copy(a.handR);
  // The grip reference moves from the string groove to the gap between
  // the ring and little fingers as the glove turns palm upwards.
  if (motion?.pin) a.right.position.addScaledVector(tmp.fromArray(RIGHT_SLOT).applyQuaternion(turnWrist), -motion.pin);
  const caught=released ? 1-smooth(motion.since/.035) : onString;
  if(caught) {
    const serving=stringDirection(a.person,stretch).applyQuaternion(a.yumi.quaternion);
    a.right.position.addScaledVector(serving,.0115*caught)
      .addScaledVector(tmp.copy(groove).applyQuaternion(turnWrist),-caught);
  }
  tmp.copy(wristLocal).applyQuaternion(a.right.quaternion).add(a.right.position);
  hinge(a.segments[2], a.shoulderR, a.elbowR, width);
  hinge(a.segments[3], a.elbowR, tmp, width);
  settleSleeve(a);
  // Distribute axial rotation from humerus through forearm to the cap.
  // The elbow and cuff are fixed points of their respective twist axes.
  a.segments[2].rotateY(-.18*load-.065*twist);
  a.segments[3].rotateY(-.64*load-.205*twist);
  a.right.visible = !hidden;
  a.segments[2].visible = a.segments[3].visible = !hidden;
}
const tmpEuler = new T.Euler(),shaftAxis=vec(0,0,-1);
const floorWrist=new T.Quaternion().setFromEuler(new T.Euler(-.49,0,Math.PI/2));
const chestAxis=vec(1,0,0),bend=new T.Quaternion();
function crouchAt(p,t,scale) {
  p.x-=.074*t;
  p.y-=(.474*scale+.26*Math.max(0,scale-1))*t;
  p.z+=.033*t;
}
const leftRest = vec(-0.99, -0.22, -0.91), rightRest = vec(-0.58, -0.2, 1.1);
const zAxis = vec(0, 0, 1);
function inclineAt(point, x, y, angle) {
  tmp.set(x, y, 0);
  point.sub(tmp).applyAxisAngle(zAxis, angle).add(tmp);
}


// Blend local adjustments in phase order, avoiding a wrist reset at
// uchi/hiki or kai/hanare. A bare waiting hand has no active pronation.
function pronation(f,motion,rise,enter,exit,follow,lower) {
  const phase=motion?.phase;
  let amount;
  if (phase==='prep') {
    const hook=motion.hook||0;
    amount=lerp(f.hookTwist,f.readyTwist,motion.adjust||0)*hook;
    return clamp(.72*f.twist*hook+.44*amount,-1,1);
  }
  if (phase==='breathe') amount=f.readyTwist;
  else if (phase==='uchi') amount=lerp(f.readyTwist,f.raiseTwist,rise);
  else if (phase==='hiki') {
    const part=exit*3;
    const path=[f.highTwist,f.earlyTwist,f.lateTwist,f.holdTwist];
    const k=Math.min(2,Math.floor(part));
    amount=lerp(f.raiseTwist,lerp(path[k],path[k+1],smooth(part-k)),enter);
  } else if (motion?.since!=null) {
    amount=lerp(lerp(f.holdTwist,f.snapTwist,smooth(motion.since/.056)),f.endTwist,follow);
  } else if (phase==='kai'||phase==='menu'||phase==='result') amount=f.holdTwist;
  else return 0;
  return clamp(.72*f.twist+.44*amount,-1,1)*(1-lower);
}
