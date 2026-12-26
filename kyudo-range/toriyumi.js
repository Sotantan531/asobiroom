// Body frame in metres: +X out of the chest, -Z toward the target.
import { T, smooth, vec, lerp } from './engine.js?v=kyudo20261227';
import { visualBow } from './bows.js?v=kyudo20261227';
import { UPPER, LOWER, HORN, hornRows, crossSection, yumiPath } from './yumi.js?v=kyudo20261227';
import { hipX } from './footwork.js?v=kyudo20261227';
import { formFor } from './shooting-profile.js?v=kyudo20261227';

const up=vec(0,1,0), outside=vec(0,0,-1), down=vec(0,-1,0);
const horns=new Map();
const quaternion=()=>new T.Quaternion();
const nominal=key=>key>0?UPPER+HORN:-(LOWER+HORN);
const contour=t=>Math.sign(t)*Math.abs(t)**.51;
function horn(path,sign){
  const {y,z}=crossSection(path,nominal(sign));
  const end=vec(0,y,z), surface=[];
  for(const n of [5,14]) for(const [s,w,h] of hornRows(sign,n===14).slice(-4)){
    const a=crossSection(path,s);
    for(let j=0;j<n;j++){
      const angle=j*2*Math.PI/n;
      const u=h*contour(Math.sin(angle));
      surface.push(vec(w*contour(Math.cos(angle)),a.y-a.s*u,a.z+a.c*u).sub(end));
    }
  }
  return {end,surface};
}
function fittings(model){
  if(!horns.has(model)) horns.set(model,{
    upper:horn(yumiPath(model,0,0,0),1),unloaded:horn(yumiPath(model,0,0,0),-1),
    lower:horn(yumiPath(model,0),-1),
  });
  return horns.get(model);
}

// Orientation of a bent bow given the chord from the grip to the actual
// horn, and the desired side of the string. Roll is about this chord so
// length, reflex, and ground contact are preserved together.
function frame(chord,end,side) {
  const x=vec().crossVectors(chord,side).normalize();
  const z=vec().crossVectors(x,chord);
  return quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,chord,z))
    .multiply(quaternion().setFromAxisAngle(vec(1,0,0),-Math.atan2(end.z,end.y)));
}
export function toriyumi(actor){
  const model=visualBow(actor.person||{});
  const {scale,build,female}=actor, held=actor.carryPose;
  if(held && held.model===model && held.scale===scale && held.build===build && held.female===female) return held;
  const {upper,lower,unloaded}=fittings(model);
  const grip=vec(hipX(actor)+.125,.941*scale,-(.184*build+.04));
  const palm=grip.clone(); palm.z*=-1;
  const drop=grip.y-.1;
  const forward=Math.sqrt(upper.end.lengthSq()-drop*drop-grip.z*grip.z);
  const tip=vec(grip.x+forward,.1,0);
  const chord=tip.clone().sub(grip).normalize();
  const rotation=frame(chord,upper.end,outside);
  // Sight the shaft down the line from the right hand to the upper
  // horn. Slide the grasp along it until both sides of the triangle
  // match. The nock and lower horn form the base, the upper horn its apex.
  const dir=tip.clone().sub(palm).normalize();
  const tail=upper.end.distanceTo(unloaded.end)-tip.distanceTo(palm);
  const nock=palm.clone().addScaledVector(dir,-tail);
  const lift=quaternion().setFromUnitVectors(up.clone().applyQuaternion(rotation),up);
  const upright=lift.clone().multiply(rotation);
  return actor.carryPose={
    model,scale,build,female,grip,palm,rotation,alignment:rotation,tip,chord,upper,unloaded,lowerHorn:lower,
    dir,nock,tail,lift,upright,turn:0,stretch:0,lower:0,bodyStretch:0,carry:1,nocked:0,
  };
}

// The grip catches the turning bow against the arm. During lowering only
// residual torque survives. At the next contact this changes how far the
// glove needs to turn the bow. No frame history required on seek.
export function residual(person,turn=Math.PI){
  const f=formFor(person);
  return Math.min(.23,Math.max(-.23,.13*(turn/Math.PI-1)+.117*f.rotation+.061*f.heel-.035*f.pinky));
}
export function carryRoll(rest,roll){
  return rest.rotation.clone().premultiply(quaternion().setFromAxisAngle(rest.chord,roll));
}

// Depth of the rounded end under a supporting plane (normal towards bow).
const axis=vec(),inv=quaternion();
export function hornDepth(horn,rotation,normal=up) {
  axis.copy(normal).applyQuaternion(inv.copy(rotation).invert());
  let low=0;
  for(const p of horn.surface) low=Math.min(low,p.dot(axis));
  return -low;
}
export function groundBow(rest,contact,bend,flip,raise,level,roll=0) {
  const {tip,upper}=rest;
  // Keep the point planted while the left arm follows the waist down.
  const y=rest.grip.y-.062*contact-.15*bend*rest.scale;
  const z=rest.grip.z-.12*bend;
  const dy=lerp(.1,0,contact)-y;
  const chord=vec(Math.sqrt(upper.end.lengthSq()-dy*dy-z*z),dy,-z).normalize();
  const start=frame(chord,upper.end,outside).premultiply(quaternion().setFromAxisAngle(chord,roll));
  const flipped=frame(chord,upper.end,down);
  const rotation=start.clone().slerp(flipped,flip);
  const alignment=frame(chord,upper.end,outside);
  const end=tip.clone();
  end.y=lerp(.1,hornDepth(upper,rotation),contact);
  const grip=end.sub(upper.end.clone().applyQuaternion(rotation));
  // One continuous swing in front of the body. The wrist has already
  // turned the string downward at the floor; there is no upright flip.
  if(raise>0){
    const arch=4*raise*(1-raise);
    grip.lerp(level,raise);
    grip.x+=.104*arch;
    grip.y+=.074*arch;
    rotation.slerp(new T.Quaternion(),raise);
    alignment.copy(carryRotation(rest,new T.Quaternion(),raise));
    const clearance=hornDepth(upper,rotation)-upper.end.clone().applyQuaternion(rotation).y;
    grip.y=Math.max(grip.y,clearance);
  }
  return {grip,rotation,alignment};
}

export function carryRotation(rest,goal,raised) {
  const lift=quaternion().slerp(rest.lift,raised).multiply(rest.rotation);
  const roll=rest.upright.clone().invert().multiply(goal);
  return lift.multiply(quaternion().slerp(roll,smooth((raised-.3)/.7)));
}
