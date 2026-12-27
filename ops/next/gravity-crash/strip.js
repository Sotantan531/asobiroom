// Record a single 10 s window at 60 Hz. A released diagonal rod changes
// its physics origin; record the shaft midpoint across both conventions.
import {clamp,dt} from './catalog.js';
import {centroid} from './statics.js';
const frames=601;
const slots=71; // 64 post heights, 2 floor offsets, COM, tilt, phase
export class Strip{
  constructor(stage){
    this.stage=stage;
    this.parts=stage.robot.concat(stage.rack||[]);
    this.stride=slots+7*this.parts.length;
    this.pixels=new Float32Array(frames*this.stride);
    this.v=this.parts[0].g.position.clone();
    this.a=this.parts[0].g.quaternion.clone();
    this.b=this.a.clone();
    this.clear();
  }
  clear(){
    this.tick=0;
    this.count=0;
    this.events={};
  }
  mark(key){this.events[key]??=this.tick}
  push(angle,phase,offset){
    if(this.tick++%2)return;
    const array=this.pixels,i=this.count++%frames*this.stride;
    const com=centroid(this.parts);
    for(const p of this.stage.posts)array[i+p.i]=p.g.visible?p.b.position.y:-2.4;
    let k=i+64;
    for(const n of [offset?.x||0,offset?.z||0,com.x,com.y,com.z,angle,phase==='crash'?1:0])array[k++]=n;
    for(const r of this.parts){
      const b=r.b,q=b.quaternion;
      if(r.deckPost!==undefined&&!r.released){
        this.v.copy(r.baseOffset).addScaledVector(r.axis,.5).applyQuaternion(q).add(b.position);
      }else this.v.copy(b.position);
      array[k++]=this.v.x;array[k++]=this.v.y;array[k++]=this.v.z;
      array[k++]=q.x;array[k++]=q.y;array[k++]=q.z;array[k++]=q.w;
    }
  }
  get duration(){return Math.max(0,Math.min(this.count,frames)-1)*2*dt}
  at(key){return clamp((this.events[key]??0)*dt-Math.max(0,this.count-frames)*2*dt,0,this.duration)}
  index(frame){return (Math.max(0,this.count-frames)+frame)%frames*this.stride}
  read(time,pose=true){
    if(!this.count)return;
    const f=clamp(time,0,this.duration)/(2*dt);
    const lo=Math.min(Math.floor(f),Math.min(frames,this.count)-1);
    const a=this.index(lo),b=this.index(Math.min(Math.min(frames,this.count)-1,lo+1));
    const t=f-lo,array=this.pixels;
    const mix=k=>array[a+k]+(array[b+k]-array[a+k])*t;
    const x=mix(64),z=mix(65);
    const snap={x,z,com:{x:mix(66),y:mix(67),z:mix(68)},angle:mix(69),crash:array[a+70]>0};
    if(!pose)return snap;
    for(const p of this.stage.posts){
      const y=array[a+p.i],end=array[b+p.i];
      p.g.visible=y>-.5;
      p.g.position.set(p.x+x,end>-.5?mix(p.i):y,p.z+z);
    }
    let k=slots;
    for(const r of this.parts){
      const g=r.g;
      g.position.set(mix(k),mix(k+1),mix(k+2));
      this.a.fromArray(array,a+k+3).normalize();this.b.fromArray(array,b+k+3).normalize();
      g.quaternion.slerpQuaternions(this.a,this.b,t);
      if(r.deckPost!==undefined&&!r.released){
        this.v.copy(r.baseOffset).addScaledVector(r.axis,.5).applyQuaternion(g.quaternion);
        g.position.sub(this.v);
      }
      k+=7;
    }
    return snap;
  }
  sample(n){
    const hi=this.duration;
    return Array.from({length:n},(_,i)=>this.read(i*hi/(n-1),false));
  }
  restore(){
    for(const p of this.stage.posts){
      p.g.visible=!p.gone;
      p.g.position.copy(p.b.position);
    }
    for(const {g,b} of this.parts){
      g.position.copy(b.position);g.quaternion.copy(b.quaternion);
    }
  }
}
