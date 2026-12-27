// No network access beyond these immutable DEV modules. The worker runs
// exactly one fixed-step turn, streaming local Float32 transforms to the
// renderer in bounded chunks. The authoritative checkpoint stays quantized.
import * as C from '/dev/refresh/bowling/cannon-es.js';
import {stack} from './tower-kernel.js';

const batch=10;
self.onmessage=({data:{p,index,ticket}})=>{
  try{
    let event=null;
    const run=stack(C,p,index,(body,ev)=>{
      const speed=Math.abs(ev.contact.getImpactVelocityAlongNormal());
      if(speed>.72&&(!event||speed>event.speed))event={speed,point:body.position.toArray()};
    });
    while(!run.final){
      const tape=new Float32Array(batch*54*7);
      const sounds=[];
      let frames=0,n=0;
      for(;frames<batch&&!run.final;frames++){
        event=null;run.next();
        for(const {position:v,quaternion:q} of run.bodies){
          tape[n++]=v.x;tape[n++]=v.y;tape[n++]=v.z;
          tape[n++]=q.x;tape[n++]=q.y;tape[n++]=q.z;tape[n++]=q.w;
        }
        if(event)sounds.push({frame:frames,...event});
      }
      self.postMessage({ticket,tape,frames,sounds,collapse:run.collapse,final:run.final},[tape.buffer]);
    }
  }catch{
    self.postMessage({ticket,error:true});
  }
};
