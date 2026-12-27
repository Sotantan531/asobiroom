import {G} from '../../hanger-toss/flight.js?v=20261220';
import {hanger, hangerSegments, HOOK} from '../../hanger-toss/rig.js?v=20261220';

// The hook and frame use the very same capsules as in the time attack.
// Cannon's default inertia is the axis-aligned bounding box in world space.
// Integrate principal moments along the maple and steel instead, so changing
// the release azimuth doesn't change resistance to a twist. Distances in m.
function inertiaRod(){
  const moments=[0,0,0];
  let total=0;
  for(const [i,[a,b,r]] of hangerSegments.entries()){
    const delta=b.map((x,j)=>x-a[j]);
    const len=Math.hypot(...delta);
    // Steel is a hollow tube. The two materials share the measured 85g mass.
    const dm=len*Math.PI*r*r*(i<3?660:970);
    total+=dm;
    for(let j=0;j<3;j++){
      const c=(a[j]+b[j])/2;
      const second=dm*(c*c+delta[j]*delta[j]/12+r*r*(1-(delta[j]/len)**2)/4);
      for(let k=0;k<3;k++) if(k!==j)moments[k]+=second;
    }
  }
  return moments.map(v=>v*.085/total);
}
const maple=inertiaRod();
export function tune(body,garment=false){
  body.collisionFilterMask=garment?2:7; // fixtures + other flying frames + garments
  body.collisionFilterGroup=garment?4:2;
  let [x,y,z]=maple;
  if(garment){
    // Clothing hangs around the original shoulder. Its inertia includes
    // the parallel-axis contribution; it is attached to the armature.
    const dm=body.mass-.085;
    x+=dm*.091;y+=dm*.017;z+=dm*.106;
  }
  body.inertia.set(x,y,z);
  body.invInertia.set(1/x,1/y,1/z);
  body.updateInertiaWorld(true);
}
export function washline(C,world,rod,bar,r,material){
  const stations=[[],[[-.36,1]],[[.36,2]],[[-.38,1],[.38,0]],[[-.38,2],[.38,1]],[[0,2]]][r.clothes];
  const jobs=[];
  for(const [x,style] of stations){
    const {body}=hanger(C,material);
    if(style){
      body.mass+=style===1?.128:.201;
      const box=(a,b,c,y)=>body.addShape(new C.Box(new C.Vec3(a,b,c)),new C.Vec3(0,y,0));
      box(.164,.221,.037,-.238);
      box(.228,.084,.044,-.09);
    }
    body.angularDamping=style?.73:.32;
    body.updateMassProperties();
    const pivot=new C.Vec3(bar.x+x,bar.y,bar.z);
    body.position.set(pivot.x,pivot.y-HOOK.y-.04,pivot.z);
    body.quaternion.setFromAxisAngle(new C.Vec3(0,1,0),-Math.PI/2);
    tune(body,true);
    world.addBody(body);
    const joint=new C.HingeConstraint(rod,body,{
      pivotA:rod.pointToLocalFrame(pivot),
      axisA:rod.vectorToLocalFrame(new C.Vec3(1,0,0)),
      pivotB:new C.Vec3(0,HOOK.y+.04,0),axisB:new C.Vec3(0,0,-1),
      collideConnected:false,
    });
    world.addConstraint(joint);
    jobs.push({body,style,x,joint});
  }
  return jobs;
}
export function unpin(world,items){
  for(const {body,joint} of items){
    world.removeConstraint(joint);
    world.removeBody(body);
  }
  items.length=0;
}
export function courseSpec(r){
  const start=[0,r.venue===6?3.85:1.12,-1.4],targets=[[-r.side/100,r.rise/100,start[2]+r.distance/100]];
  const spin=r.spin,pivot=.5*(start[1]+1.52+r.rise/100);
  return {
    level:r.span?8:r.venue===6?3:r.distance>380?4:r.distance>240?2:1,
    r:Math.min(8.9,2.45+r.distance*.009+(r.venue===6?1.33:0)),
    start,targets,spin,pivot,yaw:r.venue===6?-.96:-.63,pitch:r.venue===6?38:27,
    extent:.625+r.span/100,
  };
}
export function rail(r,t){
  const a=t*20*Math.PI/r.cycle;
  // Belt motion is nearly constant along the straight and rounds off on
  // the return pulleys; no teleport or instantaneous velocity reversal.
  const sin=Math.sin(a),fraction=r.venue===7?Math.asin(.995*sin)/Math.asin(.995):sin;
  return -(r.side+r.span*fraction)/100;
}
export function breeze(r,t){
  const a=t*20*Math.PI/r.cycle;
  return (r.wind+r.gust*(.75*Math.sin(a)+.25*Math.sin(3*a)))/10;
}
export function pressure(w,vx){
  const flow=-w-vx;
  return .031*flow*Math.abs(flow);
}
export function air(r,t,body,cloth=false){
  const w=breeze(r,t);
  const acceleration=pressure(w,body.velocity.x);
  body.force.x+=body.mass*acceleration;
  if(cloth){
    const s=body.position.x;
    // The support allows a swing around its axle. Turbulent air over the
    // shoulders makes the broad fabric flutter; impacts still use Cannon.
    body.torque.x+=body.mass*.014*w*Math.sin(s+5*t);
  }else{
    body.torque.y+=.000018*acceleration;
  }
}
export function releaseModel(r,start,bar){
  const g=G*r.gravity/100;
  const linear=-Math.log(.955);
  const time=(.672+.095*r.distance/100+(r.venue===6?.115:0))/Math.sqrt(r.gravity/100);
  const integral=-Math.expm1(-linear*time)/linear;
  // Calibrate the release band only by range and gravity. No sideways
  // auto-aim, magnetic attraction, or contacts forecast by the controls.
  const ref=115+(.153*(r.distance-170))+r.rise*.11;
  const forward=r.distance/100/integral;
  const vertical=(bar.y-.2-start.y+g*(time-integral)/linear)/integral;
  function hangerLaunchVelocity(heading,p){
    const scale=(p-ref)/ref;
    const speed=forward*(1+.40*scale);
    return {speed,x:heading[0]*speed,z:heading[1]*speed,y:vertical+scale*g*time*.265};
  }
  function oneTurnSpin(forwardSpeed,turns){
    const fraction=linear*(bar.z-start.z)/Math.max(.20,forwardSpeed);
    const travel=Math.max(.33,Math.min(4.7,-Math.log(Math.max(.05,1-fraction))/linear));
    const angular=-Math.log(.82);
    return 2*Math.PI*turns*angular/-Math.expm1(-angular*travel);
  }
  function flightAimRange(p){
    const {z,y}=hangerLaunchVelocity([0,1],p);
    const at=t=>(1-Math.exp(-linear*t))/linear;
    const landingY=bar.y-HOOK.y-.043;
    let lo=0,hi=8;
    for(let k=0;k<18;k++){
      const t=(lo+hi)*.5,integral=at(t);
      if(start.y+y*integral-g*(t-integral)/linear>landingY)lo=t;
      else hi=t;
    }
    return {range:Math.max(.05,z*at(hi)),y:landingY};
  }
  return {hangerLaunchVelocity,oneTurnSpin,flightAimRange};
}
export function freeFlight(sim,aim,dt,i,v){
  const r=sim.tour;
  if(r){
    v.x+=pressure(breeze(r,sim.motionTime+(i-1)*dt),v.x)*dt;
    return sim.world.gravity.y;
  }
  return -G;
}

// Unobstructed flight to the plane through the bar. The preview and hint
// show offsets, never a predicted "catch". Only actual contacts count.
export function forecast(sim,aim){
  const r=sim.tour;
  const {heading,power}=aim;
  const v=sim.flight.hangerLaunchVelocity(heading,power);
  if(v.z<=.01)return {hint:'ラックの方へ角度を戻そう'};
  const rotation=sim.flight.oneTurnSpin(v.z,r.spin);
  let {x,y,z}=sim.START;
  let angle=0,omega=rotation;
  const dt=1/480;
  const drag=Math.pow(.955,dt),damp=Math.pow(.82,dt);
  const bar=sim.ROD;
  const paths=[];
  for(let k=0;k<2400;k++){
    const t=sim.motionTime+k*dt;
    const ax=pressure(breeze(r,t),v.x);
    v.x=v.x*drag+ax*dt;
    v.y=v.y*drag+sim.world.gravity.y*dt;
    v.z*=drag;
    omega*=damp;
    angle+=omega*dt;
    const frac=Math.min(1,(bar.z-z)/Math.max(.00001,v.z*dt));
    x+=v.x*dt*frac;y+=v.y*dt*frac;z+=v.z*dt*frac;
    if(k>155&&k%24===0)paths.push([x,y,z]);
    if(z>=bar.z-1e-7){
      const dx=x-rail(r,t+frac*dt);
      const dy=y+HOOK.y*Math.cos(angle)-bar.y;
      const off=Math.max(0,Math.abs(dx)-bar.half);
      const d=Math.round(Math.abs(dy)*100);
      const hint=off>.04?(dx<0?'右':'左')+'へ約'+Math.round(off*100)+'cm外れそう':
        d>6?(dy<0?'低め ＋':'高め −')+'強さを調整  約'+d+'cm差':
        '高さは近い  ·  服と回転に注意';
      return {paths,tip:[x,y+HOOK.y*Math.cos(angle),z],close:d<=6&&off<.04,hint};
    }
    if(y<.1)break;
  }
  return {paths,hint:'バーの手前  ·  強さを上げよう'};
}
