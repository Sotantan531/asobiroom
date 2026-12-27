// Grid entries are full-height rooms. A ray family crossing the solid
// region at or below 2.4 m is hidden behind a wall in every wing,
// including the lower exterior walls (2.45 m). Test the whole extent of
// the item and camera cell. If uncertain, keep drawing the original mesh.
export function occupancy(grid) {
  const w=grid[0].length,h=grid.length;
  const clearance=new Uint8Array(w*h).fill(255),queue=new Int32Array(w*h);
  let head=0,tail=0;
  grid.forEach((row,z)=>row.forEach((v,x)=>{
    if(v){const id=z*w+x;clearance[id]=0;queue[tail++]=id;}
  }));
  while(head<tail){
    const at=queue[head++],x=at%w,z=Math.floor(at/w);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      if(x+i<0||x+i>=w||z+j<0||z+j>=h)continue;
      const next=at+j*w+i;
      if(clearance[next]===255){
        clearance[next]=clearance[at]+1;queue[tail++]=next;
      }
    }
  }
  return function visible(x,z,targetX,targetZ,radius,top){
    const dx=targetX-x,dz=targetZ-z;
    const length=Math.max(Math.abs(dx),Math.abs(dz));
    const margin=1+Math.max(.51,radius+.01);
    if(length<4+radius)return true;
    const steps=Math.ceil(length*.71);
    for(let i=1;i<steps;i++){
      const t=i/steps;
      if(1.76+t*(top-1.76)>2.4)break;
      const id=Math.floor(x+dx*t)+w*Math.floor(z+dz*t);
      if(clearance[id]>margin)return false;
    }
    return true;
  };
}
export function visibility(grid){
  const visible=occupancy(grid);
  const sets=[];
  let x=-1,z=-1,axis=null,aspect=null;
  return {
    hidden(x,z,radius,top){
      return !visible(Math.floor(this.eye.x)+.5,Math.floor(this.eye.z)+.5,x,z,radius,top);
    },
    collect(o,entries) {
      const source=o.arr?o.arr.slice():o.instanceMatrix.array.slice();
      const cover=new Float32Array(entries.length*4);
      for(const [i,[x,y,z,w,h,d,turn]] of entries.entries()){
        const radius=turn?Math.hypot(w,d)*.5:Math.max(w,d)*.5;
        cover.set([x,z,radius,y+h*.5+.004],i*4);
      }
      sets.push({o,cover,source,count:entries.length,keep:new Uint8Array(entries.length)});
    },
    move(p,camera) {
      this.eye=p;
      const a=Math.floor(p.x)+.5,b=Math.floor(p.z)+.5;
      const changed=x!==a||z!==b;
      const canClip=camera&&Math.abs(camera.rotation.x)<.70&&Math.abs(camera.rotation.z)<.03;
      const angle=canClip?Math.round(camera.rotation.y*18)/18:null;
      const width=canClip?Math.tan(camera.fov*Math.PI/360)*camera.aspect+.046:0;
      if(!changed&&axis===angle&&width===aspect)return;
      x=a;z=b;axis=angle;aspect=width;
      const sine=Math.sin(angle),cosine=Math.cos(angle);
      for(const {o,cover,source,count,keep} of sets){
        let used=0;
        for(let i=0;i<count;i++){
          const j=4*i;
          const u=cover[j],v=cover[j+1],radius=cover[j+2],top=cover[j+3];
          if(changed)keep[i]=visible(x,z,u,v,radius,top);
          if(!keep[i])continue;
          if(canClip){
            // Conservatively include camera movement anywhere in the cell,
            // the quantized yaw interval and every allowed pitch angle.
            const dx=x-u,dz=z-v,front=dx*sine+dz*cosine,side=dx*cosine-dz*sine;
            const margin=.82+1.42*radius+.031*(Math.abs(dx)+Math.abs(dz));
            const depth=Math.max(front,front*.75)+margin+.66*Math.max(top-1.47,1.94);
            if(depth<0||Math.abs(side)>margin+depth*width)continue;
          }
          if(o.arr)o.arr[used]=source[i];
          else{
            const to=o.instanceMatrix.array;
            for(let k=0;k<16;k++)to[16*used+k]=source[16*i+k];
          }
          used++;
        }
        o.count=used;
        if(o.arr)o.arr.length=used;
        else o.instanceMatrix.needsUpdate=true;
        o.visible=used>0;
      }
    }
  };
}

const quality={
  auto:[120,1.15,1.5,920000,1880000,.68],
  low:[30,1,1,480000,1100000,.75],
  normal:[60,1.4,1.5,1050000,2048000,.78],
  high:[60,1.7,1.85,1500000,2450000,.87],
  ultra:[120,2.4,2.6,2240000,3800000,.93],
};
export const isQuality=q=>typeof q==='string'&&Object.hasOwn(quality,q);
export function presentation(prefs){
  let last=0,due=0,scale=1,elapsed=0,samples=0,fps=0,mode;
  function reset(){
    if(prefs.quality!==mode){mode=prefs.quality;scale=1;}
    last=due=elapsed=samples=0;
  }
  function ratio(w,h,dpr,phone){
    reset();
    const q=quality[mode]||quality.auto;
    fps=q[0];
    return scale*Math.min(dpr||1,q[phone?1:2],Math.sqrt(q[phone?3:4]/Math.max(1,w*h)));
  }
  function draw(t,resize){
    const delta=t-last;
    if(last&&delta>0&&delta<5000){
      elapsed+=Math.min(360,delta);samples++;
      if(elapsed>=1700&&samples>=6){
        const ms=elapsed/samples;
        const minimum=(quality[mode]||quality.auto)[5];
        const next=Math.max(minimum,Math.min(1,scale+(ms>28?-.09:ms<19?.04:0)));
        elapsed=samples=0;
        if(Math.abs(next-scale)>.018){scale=next;resize();}
      }
    }
    last=t;
    if(due&&t<due-1.2)return false;
    const step=1000/(fps||60);
    due=!due||t>due+step?t+step:due+step;
    return true;
  }
  return {reset,ratio,draw};
}
