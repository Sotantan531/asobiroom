import {stack} from './tower-kernel.js';

export function simulator(C,contact) {
  let worker=null,ticket=0,timer=0,unsupported=false;
  function release(){
    ticket++;
    clearTimeout(timer);
    worker?.terminate();worker=null;
  }
  function start(p,index){
    const id=++ticket,bodies=stack(C,p).bodies;
    let direct=null,frames=[],tick=0,collapse=null,final=null;
    clearTimeout(timer);
    function fallback(){
      if(ticket!==id)return;
      release();unsupported=true;
      direct=stack(C,p,index,(body,ev)=>contact(body.position.toArray(),Math.abs(ev.contact.getImpactVelocityAlongNormal())));
      frames=[];
    }
    if(unsupported)fallback();
    else try{
      worker??=new Worker(new URL('./tower-worker.js',import.meta.url),{type:'module'});
      worker.onerror=ev=>{ev.preventDefault();fallback();};
      worker.onmessage=({data})=>{
        if(data.ticket!==id||ticket!==id)return;
        if(data.error){fallback();return;}
        clearTimeout(timer);
        frames.push({...data,i:0});
        timer=data.final?setTimeout(release,60000):setTimeout(fallback,15000);
      };
      worker.postMessage({p,index,ticket:id});
      timer=setTimeout(fallback,15000);
    }catch{fallback();}
    function next(){
      if(final)return;
      if(direct){
        direct.next();
        if(direct.tick<=tick&&!direct.final)return;
        tick=direct.tick;collapse=direct.collapse;final=direct.final;
        for(let i=0;i<54;i++){
          bodies[i].position.copy(direct.bodies[i].position);
          bodies[i].quaternion.copy(direct.bodies[i].quaternion);
        }
        return;
      }
      if(!frames.length)return;
      const a=frames[0],t=a.tape;
      tick++;
      let j=a.i*54*7;
      for(const b of bodies){
        b.position.set(t[j],t[j+1],t[j+2]);
        b.quaternion.set(t[j+3],t[j+4],t[j+5],t[j+6]);
        j+=7;
      }
      for(const sound of a.sounds)if(sound.frame===a.i)contact(sound.point,sound.speed);
      if(a.collapse&&tick>=a.collapse.tick)collapse=a.collapse;
      if(++a.i===a.frames){frames.shift();final=a.final;}
    }
    return {bodies,next,get tick(){return tick;},get final(){return final;},get collapse(){return collapse;}};
  }
  return {start,release};
}
