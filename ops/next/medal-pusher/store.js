import {oldKey} from './keeps.js';
import {finish,validate,int,launch,supply,delay} from './signals.js';
export const seatKey='asobiroom:next:medal-pusher:seat:v1';

// The old cabinet only owns the session best and mute preference. Preserve
// unknown fields and other tabs' higher bests, even on pagehide.
export function retain(saved){
  let sound=saved.sound;
  return ()=>{
    try{
      const raw=localStorage.getItem(oldKey);
      const obj=raw===null?{}:JSON.parse(raw);
      if(!obj||obj.constructor!==Object||obj.v!=null||obj.version!=null||
        'best'in obj&&!int(obj.best,0,Number.MAX_SAFE_INTEGER)||
        'sound'in obj&&typeof obj.sound!=='boolean')return false;
      if(obj.best>saved.best)saved.best=obj.best;
      const next=saved.sound!==sound?saved.sound:obj.sound??sound;
      if((obj.best??0)!==saved.best||(obj.sound??true)!==next){
        if(localStorage.getItem(oldKey)!==raw)return false;
        localStorage.setItem(oldKey,JSON.stringify({...obj,best:saved.best,sound:next}));
      }
      sound=saved.sound;return true;
    }catch{return false}
  };
}

function inspect(raw){
  const v=JSON.parse(raw);
  if(v?.v!==1||typeof v.id!=='string'||v.id.length>48||!Array.isArray(v.angles)||v.angles.length!==2||
     !v.angles.every(a=>int(a,-35,35))||!Array.isArray(v.rail)||v.rail.length>2)throw Error('Unknown seat');
  const {mode,seed,t,rails}=v.proof;
  validate(mode,seed,v.proof,true);
  if(rails.length+v.rail.length>supply)throw Error('Too many medals');
  const occupied=new Set();
  for(const packed of v.rail){
    const shot=launch(packed);
    if(shot.tick<=t||shot.tick-t>=delay||occupied.has(shot.i))throw Error('Inconsistent rail');
    occupied.add(shot.i);
  }
  return v;
}

export class Seat {
  constructor(mode,seat){
    const {seed,index,turn}=seat;
    this.mode=mode;this.seat=seat;
    this.id=['pusher',mode,seed,turn,index].join('-');
    this.t=-1;
    try{
      const raw=sessionStorage.getItem(seatKey);
      if(!raw)return;
      const v=inspect(raw);
      if(this.id!==v.id)return;
      if(v.proof.seed!==seed||v.proof.mode!==mode)throw Error('Wrong stage');
      this.rebuild=v;
    }catch(e){
      this.unsaved=true;
      if(e?.name!=='SecurityError')this.invalid=true;
    }
  }
  save(frame,angles){
    const {proof,rail,restoring,uncertain}=frame;
    if(this.invalid||restoring||uncertain||this.t>=proof.t)return;
    if(proof.t-this.t<90&&this.count===proof.rails.length&&this.flight===rail.length&&
       this.a===angles[0]&&this.b===angles[1]&&proof.t<finish)return;
    try{
      const payload=JSON.stringify({v:1,id:this.id,proof,rail,angles});
      inspect(payload);
      const current=sessionStorage.getItem(seatKey);
      if(current)inspect(current);
      sessionStorage.setItem(seatKey,payload);
      this.unsaved=false;
    }catch{this.unsaved=true}
    this.t=proof.t;this.count=proof.rails.length;this.flight=rail.length;
    this.a=angles[0];this.b=angles[1];
  }
}
