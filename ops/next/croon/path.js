import {BR,h} from '../../labs/croon/motion.js';
import {step,ramp,mechanism} from './mechanics.js';

const clamp=(q,lo,hi)=>Math.min(hi,Math.max(lo,q));
const mix=(a,b,f)=>a+(b-a)*f;

// One shot only. Quaternion history permits arbitrary scrubbing without
// accumulating extra spin after a reverse seek. No meshes are serialized.
export function timeline({T,model},board,shot,transfer){
  const tray=model.trays[board.s],path=shot.path;
  const rolls=shot.index*step,impact=shot.shot.arrival+rolls;
  const rotations=new Float32Array((shot.index+1)*4);
  const q=new T.Quaternion(),nextQ=new T.Quaternion(),axis=new T.Vector3();
  const rampTurn=new T.Vector3(tray.ramp.tz,0,-tray.ramp.tx);
  q.setFromAxisAngle(rampTurn,tray.ramp.length*(1-shot.shot.u)/BR);
  q.toArray(rotations,0);
  for(let j=1;j<=shot.index;j++){
    const k=4*j,dx=path[k]-path[k-4],dz=path[k+1]-path[k-3];
    const dist=Math.hypot(dx,dz);
    if(dist>1e-9){
      axis.set(dz/dist,0,-dx/dist);
      q.premultiply(nextQ.setFromAxisAngle(axis,dist/BR));
      if(!(j%120))q.normalize();
    }
    q.toArray(rotations,k);
  }
  const position=new T.Vector3(),quaternion=new T.Quaternion();
  const ball={mesh:{position,quaternion},state:'ramp',s:board.s,x:0,z:0,t:0,win:shot.won};
  const arm={},from=new T.Vector3(),center=new T.Vector3(),dest=new T.Vector3();
  function local(out,x,z){return out.set(x,h(x,z,tray.holes)+BR,z)}
  function point(j,out){
    const k=Math.max(0,Math.min(shot.index,j))*4;
    return local(out,path[k],path[k+1]).applyMatrix4(tray.group.matrixWorld);
  }
  const hole=tray.holes[shot.pocket];
  point(shot.index,from);
  if(hole)local(center,hole.x,hole.z).applyMatrix4(tray.group.matrixWorld);
  const handoff=transfer&&shot.won&&board.s<2;
  if(handoff){
    const target=model.trays[board.s+1];
    model.rampPoint(target,0,0,dest);
    dest.y+=BR;dest.applyMatrix4(target.group.matrixWorld);
  }
  const duration=impact+(handoff?1.02:.82);
  const sample=t=>{
    const time=clamp(t-shot.shot.arrival,0,rolls);
    const age=t-impact;
    const index=clamp(time/step,0,shot.index);
    const j=Math.floor(index),a=index-j;
    const i=4*j,k=4*Math.min(shot.index,j+1);
    const x=mix(path[i],path[k],a),z=mix(path[i+1],path[k+1],a);
    const speed=Math.hypot(mix(path[i+2],path[k+2],a),mix(path[i+3],path[k+3],a));
    mechanism(shot.plan,time,arm);
    let pulse=0;
    for(let n=shot.marks.length-1;n>=0;n--){
      const delay=index-shot.marks[n].tick;
      if(delay>=0){pulse=clamp(1-delay/40,0,1);break}
    }
    const release=t<shot.shot.arrival;
    const transit=age>=0&&!!hole;
    ball.state=release?'ramp':transit?'fall':'roll';
    ball.t=Math.max(0,age);
    ball.x=x;ball.z=z;
    if(release){
      const u=ramp(shot.shot,t);
      model.rampPoint(tray,u,0,position);
      position.y+=BR;position.applyMatrix4(tray.group.matrixWorld);
      q.setFromAxisAngle(rampTurn,(u-shot.shot.u)*tray.ramp.length/BR);
    }else{
      q.fromArray(rotations,i).slerp(nextQ.fromArray(rotations,k),a);
      if(transit){
        const f=Math.min(.24,age);
        position.lerpVectors(from,center,clamp(f/.12,0,1));
        position.y-=.5*9.81*f*f;
        if(age>.24){
          if(handoff){
            const u=clamp((age-.24)/.48,0,1);
            position.lerp(dest,u*u*(3-2*u));
          }else position.y=center.y-.5*9.81*age*age;
        }
      }else local(position,x,z).applyMatrix4(tray.group.matrixWorld);
    }
    quaternion.copy(tray.group.quaternion).multiply(q);
    const show=!transit||age<(handoff?.92:.405);
    return {time,t,age,index,arm,ball,pulse,show,release,speed};
  };
  return {board,tray,shot,point,impact,duration,sample,handoff,closest:shot.shot.arrival+shot.nearAt*step};
}
