// A prepared arrow is independent of the ticket to shoot. All times here
// are clip seconds. Sampling a held frame, skipping or rewinding has no
// effects on the score, projectile integrator or the next shooter's clock.
import { T, vec, smooth, lerp } from './engine.js?v=kyudo20261227';
import { LENGTH, NOCK_X, NOCK_Y, BRACE, POWER_STROKE } from './anchor.js?v=kyudo20261227';
import { toriyumi, groundBow, hornDepth, residual } from './toriyumi.js?v=kyudo20261227';
import { HAYA_SLOT, RIGHT_SLOT, alignFingers } from './hands.js?v=kyudo20261227';
import { leftKnee } from './stance.js?v=kyudo20261227';
import { formFor } from './shooting-profile.js?v=kyudo20261227';
import { readyCue, yugamae } from './yugamae.js?v=kyudo20261227';
import { readyAt } from './interval.js?v=kyudo20261227';
export { arrowKind, prepTime, readyAt } from './interval.js?v=kyudo20261227';

const forward=vec(0,0,-1), front=vec(1,0,0);
const carryTail=LENGTH-.095, fingerTail=LENGTH-.148;
const over=(t,a,b)=>smooth((t-a)/(b-a));
const arc=u=>4*u*(1-u);
const turn=(a,b,u)=>a.clone().applyQuaternion(new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(a,b),u));
const plate=f=>LENGTH-(f.glove===4?.115:.028);
const point=(p,d,l)=>p.clone().addScaledVector(d,-l);

// Both fletchings and the metal plate support the shaft. Toe tips lie on
// local X=0. Place the second pair on the chest side of that line, the
// points at the centre of the stance. The lane yaw rotates everything.
const slope=.00808;
const floorAxis=vec(0,-slope,-1).normalize();
const floorHand=vec(.15,.006+slope*.091,.105);
const floorTail=LENGTH-.105;
export function handOf(kind,row=kind==='otoya'?1:0,goal=kind==='haya'||kind==='otoya'?2:1){
  const slot=row%4;
  const count=Math.min(4,goal-row+slot);
  return {slot,count,put:slot===0&&count>2,take:slot===2,change:slot%2===1};
}

// These two personalized curves change when the arrow is held, even
// though the total preparation interval is fixed. Use the same clock for
// the fingers, captions and seek positions. Only a seek needs its inverse.
function adjustedTime(u,f){
  return u+.115*(f.hookSpeed+.4*f.lower)*arc(over(u,4.45,5.55))
    +.11*(f.setGrip+.3*f.wait)*arc(over(u,7.1,10.6));
}
export function nockingAge(kind,mark,shooting){
  const f=formFor({shooting});
  let lo=mark-.17,hi=mark+.17;
  if(adjustedTime(mark,f)!==mark){
    for(let i=0;i<26;i++){
      const mid=(lo+hi)/2;
      if(adjustedTime(mid,f)<mark)lo=mid;
      else hi=mid;
    }
    mark=(lo+hi)/2;
  }
  return mark-(kind==='haya'?0:2.6);
}

// The phase boundaries are shared by the instructions and pose resolver.
// A single arrow never acquires a partner, including distance shoot-offs.
export function nockingCue(kind,t,style,shooting,row,goal){
  const {put,take,change}=handOf(kind,row,goal);
  const short=kind!=='haya';
  const u=adjustedTime(t+(short?2.6:0),formFor({shooting}));
  if(t>=readyAt(kind))return readyCue(t-readyAt(kind),style==='shamen',shooting);
  if(t<.75)return ['執り弓','TORIYUMI','末弭を床へ静かに下ろす。'];
  if(put&&t<4.42)return ['持矢を置く','YONTSUYA','次の一手を射位の床に並べる。'];
  if(take&&t<(short?1.78:4.42))return ['持矢を取る','YONTSUYA','薬指と小指で板付の近くを取り、腰へ戻す。'];
  if(change&&t<1.8)return ['乙矢の持ち替え','OTOYA','末弭を床につけたまま、小指に残した乙矢を持ち替える。'];
  if(u<4.45)return ['胴造り','DOZUKURI','弓を安定させ、腰を据える。'];
  if(u<5.6)return ['弦返し','TSURUGAESHI','末弭を床に着け、弓を起こす前に弦を下へ返す。'];
  if(u<7.1)return ['弓を起こす','YUMI','弦と弓を一緒に起こし、体の前に立てる。'];
  if(kind==='haya'&&u>=8.55&&u<9)return ['取矢','TORIYA','甲矢を弓手で支え、乙矢を馬手の小指に残す。'];
  if(u<9)return ['矢番え','YATSUGAE',kind==='haya'?'甲矢は弓手の人差し指と中指の間へ。乙矢は馬手の小指に残す。':'弓手の人差し指と中指で篦を支える。'];
  if(u<9.59)return ['矢送り','YATSUGAE','弓手の二指で支え、馬手の親指・人差し指・中指で篦を挟んで送る。'];
  if(u<10.08)return ['筈への持ち替え','YATSUGAE','篦を弓手で支えたまま、馬手を筈の横へ移す。'];
  if(u<10.6)return ['筈を送る','YATSUGAE','筈を横から包んで中仕掛けに合わせる。'];
  if(u<11.4)return ['矢番え','YATSUGAE','筈を押さえ、本弭を左膝頭に置く。'];
  return ['待機','DOZUKURI','本弭を左膝に置き、矢を水平に保って待つ。'];
}

// Ground contacts are events on a continuous reach. The hand stays still
// as fingers close/open, the shafts on the deck stay still until grasped.
function floorMove(rest,put,t){
  const reach=over(t,.72,2.24), rise=over(t,2.8,4.42);
  const bend=reach-rise;
  const open=put?over(t,2.27,2.61)*(1-over(t,3,3.73)):over(t,1.28,2.06)*(1-over(t,2.32,2.74));
  const palm=rest.palm.clone().lerp(floorHand,bend);
  palm.x+=.122*arc(bend);
  palm.z+=.048*arc(bend);
  const floorGrip=over(bend,.45,.99);
  return {palm,crouch:bend,pin:floorGrip,floorGrip,floorOpen:open,
    floorHeld:put?t<2.56:t>=2.74,down:bend,glance:over(bend,0,.7)};
}

// Solve the grip backwards from the actual lower horn against the pleated
// cloth over the kneecap. A slight forward cant keeps the string off the
// face and leaves the shaft horizontal. No scaling of either limb.
function waitBow(a,rest,hook){
  const knee=leftKnee(a);
  const end=rest.lowerHorn.end;
  // Positive local Z points towards the glove. First the nock, then the
  // middle of the space between grip and string, is over the sagittal
  // plane. Solve the two coordinates about the contact, not about the eye.
  const y=NOCK_Y*(1-hook*.5)-end.y;
  const z=BRACE*(1-hook*.5)-end.z;
  const pitch=Math.asin(-knee.z/Math.hypot(y,z))-Math.atan2(z,y);
  const inclination=Math.asin((.125-knee.x)/(-end.y*Math.cos(pitch)+end.z*Math.sin(pitch)));
  const rotation=new T.Quaternion().setFromAxisAngle(forward,inclination)
    .multiply(new T.Quaternion().setFromAxisAngle(front,pitch));
  const grip=knee.addScaledVector(front,hornDepth(rest.lowerHorn,rotation,front))
    .sub(end.clone().applyQuaternion(rotation));
  return {grip,rotation};
}

export function prepareBow(actor,ready,kind='single',age,x=0,floor=0,context={}){
  const {row,goal,priorTurn}=context;
  const {put,take,change,slot}=handOf(kind,row,goal);
  const f=formFor(actor.person),rest=toriyumi(actor);
  const base=vec(x,floor,0),finish=age-readyAt(kind);
  // Grip speed and familiarity adjust the interior of the clip only.
  const short=kind!=='haya';
  const u=age+(short?2.6:0);
  const t=adjustedTime(u,f);
  const lift=over(t,5.6,7.1),flip=over(t,4.45,5.55);
  const contact=over(age,.05,.75);
  const place=over(t,7.1,8.6), approach=over(t,6.38,8.55);
  const reach=over(t,8.6,9.12),feed=over(t,9.12,9.59),regrip=over(t,9.59,10.08);
  const slide=over(t,10.08,10.47);
  const firstFeed=over(t,8.96,9.12)*(1-over(t,9.59,9.74));
  const cup=over(t,9.91,10.08)*(1-over(t,11.4,11.68));
  const locked=over(t,10.47,10.6),knee=over(t,10.62,11.4),hip=over(t,11.4,12.37);
  const changeGrip=change?over(age,.77,1.77-.09*f.hookSpeed):1;
  const floorAction=(put||take)&&u<4.45;
  const move=floorAction?floorMove(rest,put,short?age*4.42/1.81:age):null;
  const level=vec(.147,1.30*actor.scale,-BRACE);
  const {grip,rotation,alignment}=groundBow(rest,contact,move?.crouch||0,flip,lift,level,
    slot?residual(actor.person,priorTurn):0);
  const {hook,set,turn:look,hands:setting}=yugamae(finish,actor.person?.style==='shamen',actor.person?.shooting);
  if(knee){
    const wait=waitBow(actor,rest,hook);
    grip.lerp(wait.grip,knee).lerp(ready.grip.clone().sub(base),set);
    rotation.slerp(wait.rotation,knee).slerp(ready.rotation,set);
    alignment.copy(rotation);
  }
  const stretch=ready.stretch*set;
  const serving=vec(NOCK_X,NOCK_Y,BRACE+POWER_STROKE*stretch).applyQuaternion(rotation).add(grip);
  const upper=vec(...HAYA_SLOT).add(level);
  const palm=move?.palm||rest.palm.clone();
  palm.x+=.048*arc(changeGrip);
  palm.y+=.046*arc(changeGrip);
  palm.lerp(upper.clone().addScaledVector(forward,carryTail-fingerTail),place);
  palm.x+=.137*arc(place);
  palm.y-=.078*arc(place);
  const dir=approachAxis(rest,approach);
  const tail=lerp(rest.tail,carryTail,lift);
  let nock=point(palm,dir,tail);
  if(t>=8.6){
    // Pinch and slide, release only the glove, wrap the nock from
    // the side, then push a second time. Each push travels along -Z.
    // The index/middle support stays closed throughout both passes.
    nock=point(upper,forward,lerp(fingerTail,.528,feed)).lerp(serving,slide);
    // Approach the *unloaded* string. It starts moving sideways only
    // once inside the throat. Pivot on the two pads until it is seated.
    if(slide && locked<1){
      const pass=upper.clone().lerp(level.clone().add(vec(NOCK_X,NOCK_Y,0)),slide);
      nock.x-=NOCK_X*slide*(1-locked);
      dir.subVectors(pass,nock).normalize();
    }
    palm.copy(nock).addScaledVector(forward,lerp(carryTail,.408,reach)*(1-regrip));
    palm.x+=.035*arc(reach)+.058*arc(regrip);
    palm.y-=.019*arc(regrip);
    palm.lerp(rest.palm,hip).lerp(serving,hook);
    palm.x+=.063*arc(hip)+.107*arc(hook);
    if(locked===1){
      // Keep the arrow level as the lower limb comes across to the knee.
      // Only the bow tilts. Resume the normal aiming plane as it lifts.
      dir.copy(forward).applyQuaternion(ready.rotation).lerp(forward,1-set).normalize();
    }
  }
  const slots=over(t,7.55,8.52)*(1-hook);
  const guidePoint=t<8.6?upper:nock.clone().addScaledVector(dir,
    upper.clone().lerp(grip,knee).sub(nock).dot(dir));
  const hands={
    ...move,age,hook,action:nockingCue(kind,age,actor.person?.style,actor.person?.shooting,row,goal)[0],
    hold:slide===1?'serving':t<8.6?'right':firstFeed===1||cup===1?'feed':'left',
    carry:1-lift,rightCarry:1-over(t,6.88,7.68),
    pinch:1-over(t,8.6,8.76),firstFeed,cup,slots,guidePoint,
    lift,tail,feedDir:dir,steep:over(t,8.55,9.09)*(1-over(t,10.6,11.52)),
    glance:move?.glance||over(t,6.88,7.95)*(1-over(t,10.6,11.7)),
    transfer:arc(changeGrip),grasp:changeGrip,approach,locked,
    pin:move?.pin||0,
  };
  if(finish>=0)Object.assign(hands,setting);
  return {grip:grip.add(base),palm:palm.add(base),nock:nock.add(base),dir,rotation,alignment,
    stretch,bodyStretch:stretch,snap:0,nocked:locked,hands,turn:look};
}

// Resolve attachments after arm IK. The local arrow origins are nocks,
// never arrow centres. This also makes a seek into the pickup independent
// of whether the preceding frame was seen or skipped.
function rightSlot(a){
  return vec(...RIGHT_SLOT).applyQuaternion(a.right.quaternion).add(a.right.position);
}
function floorPair(a,motion,i,count) {
  const rest=toriyumi(a);
  const center=motion.floorHeld?rightSlot(a):floorHand;
  const bend=motion.floorHeld?motion.down||0:1;
  const s=count===3?0:i===2?-1:1;
  const pivot=center.clone().add(vec(.008*s,0,.001*s*(1-bend)));
  const dir=turn(rest.dir,floorAxis,bend);
  // Separate the feathers while keeping the two plates together.
  dir.x-=s*.015;
  dir.normalize();
  return {dir,nock:point(pivot,dir,lerp(rest.tail,floorTail,bend)),hold:motion.floorHeld?'right':'floor'};
}

function retained(a,motion,lower){
  const rest=toriyumi(a),f=formFor(a.person);
  const carry=motion.phase==='prep'?1-(motion.approach||0):0;
  const hook=motion.phase==='prep'?motion.hook||0:1;
  const lean=motion.phase==='prep'?1-over(motion.age??0,readyAt('haya')-1.4,readyAt('haya')-.43):0;
  // Positive shaft Y points the long, feathered end downwards.
  const steep=motion.steep||0;
  const dir=vec(-.37*hook-.38*lean-.1*steep,.24*hook+.19*lean+.54*steep,-1).normalize();
  const back=over(lower,.24,1);
  const pin=rightSlot(a);
  const end=pin.clone().sub(rest.nock);
  const direction=turn(dir,end.clone().normalize(),back||carry);
  return {dir:direction,nock:point(pin,direction,lerp(plate(f),end.length(),back)),hold:'right'};
}
function approachAxis(rest,place){
  const dir=turn(rest.dir,forward,place);
  dir.y+=.49*arc(place);
  return dir.normalize();
}
function companion(a,motion){
  const rest=toriyumi(a),f=formFor(a.person);
  const entering=motion.phase==='enter'||motion.phase==='waiting';
  const place=motion.approach||0;
  const blend=over(place,.43,1);
  const dir=entering?rest.dir.clone():approachAxis(rest,place);
  dir.y+=.036*(1-blend);
  dir.normalize();
  dir.lerp(vec(-.38,.19,-1).normalize(),blend).normalize();
  const pivot=a.right.position.clone().add(vec(.003,-.018,.012)).lerp(rightSlot(a),blend);
  return {dir,nock:point(pivot,dir,lerp(motion.tail??rest.tail,plate(f),blend)),hold:'right'};
}
function write(node,p,hold,finger=''){
  node.visible=!!p;
  node.userData.hold=hold;
  node.userData.finger=finger;
  if(p){
    node.position.copy(p.nock);
    node.quaternion.setFromUnitVectors(forward,p.dir);
  }
}

// One array of four persistent, independently posed objects for each
// archer. Released arrows pass to the existing world-space projectile pool.
// The same objects are reused only at the next tachi, not on each shot.
export function poseArrows(a,p,motion,lower=0){
  const {kind,phase,row,goal}=motion;
  const {slot,count,put,take,change}=handOf(kind,row,goal);
  const q=a.quiver;
  a.motion=motion;
  const closed=['exit','done'].includes(phase)||kind==='empty'||motion.hasArrow===false;
  const prep=phase==='prep',entry=phase==='enter'||phase==='waiting';
  const pending=motion.floorHeld??(entry&&put);
  const active=p.arrow&&!closed;
  const current=active?{dir:p.dir,nock:p.nock,hold:motion.hold||(entry?'right':'serving')}:null;
  if(active && change && (entry||prep)){
    const blend=motion.grasp||0;
    const pin=rightSlot(a).lerp(a.handR,blend);
    const home=toriyumi(a).nock;
    const axis=pin.clone().sub(home);
    current.dir=turn(axis.clone().normalize(),p.dir,blend);
    current.nock=point(pin,current.dir,lerp(axis.length(),motion.tail??axis.length(),blend));
    if(blend===1){current.dir=p.dir;current.nock=p.nock;}
  }
  // Active and reserve are aliases for inspection and existing cameras.
  a.shaft=q[slot]; a.spare=q[(slot+1)%4];
  for(let i=0;i<4;i++){
    const node=q[i];
    if(i>=count||closed||i<slot||(!active&&i===slot)){
      write(node,null,i>=count?'unused':'shot');
      continue;
    }
    let pose;
    if(i>=2 && (slot<2||take&&(entry||prep&&motion.down!=null))){
      const u=slot===0?(pending?1:0):slot===1?0:motion.floorHeld?1:0;
      const pair=floorPair(a,{floorHeld:u,down:motion.down},i,count);
      const handover=take&&u?1-over(motion.down,0,.86):0;
      if(handover){
        const lifted=i===slot?current:companion(a,motion);

        // Change finger contact at the plate; never lerp the rear
        // end of a long rigid shaft between two different directions.
        const distance=lerp(toriyumi(a).tail,floorTail,motion.down);
        const pivot=pair.nock.addScaledVector(pair.dir,distance);
        // The peg changes while rising, but the shaft pivots just once.
        pair.dir.lerp(turn(lifted.dir,floorAxis,motion.down),handover);
        pair.dir.y+=.074*arc(handover)*motion.down+.18*arc(motion.down)*(1-motion.down)*handover;
        pair.dir.normalize();
        pivot.lerp(lifted.nock.clone().addScaledVector(lifted.dir,motion.tail),handover);
        pair.nock=point(pivot,pair.dir,lerp(distance,motion.tail,handover));
      }
      pose=pair;
    }else if(i===slot){
      pose=current;
      if(put && motion.down){
        const dir=turn(toriyumi(a).dir,vec(-.14,-.035,-1).normalize(),motion.down);
        dir.y+=.35*motion.down*(1-motion.down)*4*(1-motion.down);
        dir.normalize();
        pose={dir,nock:point(a.right.position,dir,motion.tail),hold:'right'};
      }
    }else if(entry||prep&&motion.approach<1){
      pose=companion(a,motion);
      if(put&&motion.down){
        const dir=turn(pose.dir,vec(-.23,-.033,-1).normalize(),motion.down);
        dir.y+=.35*motion.down*(1-motion.down)*4*(1-motion.down);
        dir.normalize();
        pose.nock=point(a.right.position.clone().add(vec(.003,-.018,.012).lerp(vec(.012,-.011,.01),motion.down)),dir,motion.tail);
        pose.dir=dir;
      }
    }else pose=retained(a,motion,lower);
    const finger=pose.hold==='floor'?'':pose.hold==='serving'?(motion.slots?'弦・弓手二指':'弦'):
      pose.hold==='feed'?(motion.cup?'弓手二指・馬手で筈を包む':'弓手二指・馬手三指'):pose.hold==='left'?'弓手二指':
      i>=2&&motion.down!=null&&motion.floorHeld?'薬指・小指':i!==slot&&motion.steep?'薬指・小指':i!==slot||change&&!motion.grasp?'小指':'親指・人差し指';
    write(node,pose,pose.hold,finger);
  }
  alignFingers(a,motion);
}
