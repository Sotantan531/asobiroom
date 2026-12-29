import * as T from '../engine/three.js';

// Floor-space distance atlas. Water cannot appear on a dry storey with
// identical x,z coordinates. Vary the shoreline in the material, but keep
// the footprint tied to the same pools as the footfall sounds.
export function puddles(map) {
  const n=512, step=80/n;
  const bytes=new Uint8Array(n*n*2);
  for(const p of map.water){
    const a=.5*p.w,b=.5*p.d,j=(p.y<0?0:1);
    const first=(z,r)=>Math.max(0,Math.floor((z-r+40)/step)-2);
    const last=(z,r)=>Math.min(n,Math.ceil((z+r+40)/step)+2);
    const right=last(p.x,a),bottom=last(p.z,b);
    for(let v=first(p.z,b);v<bottom;v++)for(let u=first(p.x,a);u<right;u++){
      const i=(v*n+u)*2+j;
      const x=(u+.5)*step-(40+p.x), z=(v+.5)*step-(40+p.z);
      const d=Math.hypot(x/a,z/b);
      bytes[i]=Math.max(bytes[i],Math.min(255,Math.round(255*(1.25-d))));
    }
  }
  const t=new T.DataTexture(bytes,n,n,T.RGFormat);
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}

export function impacts(u) {
  const slots=u.uImpacts.value;
  let at=0;
  const times=slots.map(()=>-100);
  const prev=[];
  function reset(s){
    times.fill(-100);prev.length=0;
    for(const h of s.hunters)prev.push({x:h.x,z:h.z});
  }
  function splash(p,t){
    if(!p||Math.abs(p.y)>.18&&Math.abs(p.y+4)>.18)return;
    slots[at].set(p.x,p.z,p.y,0);
    times[at]=t;
    at=(at+1)%slots.length;
  }
  function draw(s){
    for(let i=0;i<prev.length;i++){
      const p=prev[i],q=s.hunters[i];
      if((p.x-q.x)**2+(p.z-q.z)**2>.46){
        p.x=q.x;p.z=q.z;
        if(q.y<.15)splash(q,s.time);
      }
    }
    for(let j=0;j<slots.length;j++)slots[j].w=s.time-times[j];
  }
  return {draw,splash,reset};
}
