// The measured aisles serve collision, line of sight, the map and the set.
// The recording booths face the central tape library. Units are metres.
export const width=13,height=14.8;
export const sites=[
  {id:20,label:'A',verb:'再生',x:-6.03,z:-3.97,angle:Math.PI/2},
  {id:21,label:'B',verb:'再生',x:0,z:-6.93,angle:0},
  {id:22,label:'C',verb:'再生',x:6.03,z:-3.97,angle:-Math.PI/2},
  {id:23,label:'消去',verb:'消去',x:-3.63,z:3.87,angle:Math.PI},
  {id:24,label:'放送',verb:'放送',x:3.63,z:3.87,angle:Math.PI},
  {id:25,label:'社員証',verb:'拾う',x:5.91,z:1.46,angle:-Math.PI/2},
  {id:26,label:'昇降機',verb:'退勤',x:0,z:7.18,angle:Math.PI},
];
export const escape=sites[6];
export const shelves=[];
const solid=(kind,x,z,w,d,h=2.45)=>{
  shelves.push({kind,x,z,w,d,h,left:x-w/2,right:x+w/2,near:z-d/2,far:z+d/2});
};
for(const sign of [-1,1]){
  solid('tapes',sign*2.59,-3.52,.82,3.21);
  solid('tapes',sign*2.59,.62,3.19,.8);
  solid('pillar',sign*4.83,3.84,.64,.67,3.45);
  solid('mixer',sign*3.63,3.87,1.87,.84,1.12);
  solid('locker',sign*5.94,5.72,.88,2.68,2.11);
}
for(const o of sites.slice(0,3))solid('reel',o.x,o.z,o.x?.86:2.14,o.x?2.14:.86,2.2);
solid('cabinet',5.91,1.46,.95,2.47,1.3);
solid('booth',0,-1.21,1.27,.77,1.26);
solid('window',-6.18,.23,.48,4.57,2.8);
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function blocked(x,z,r=.29) {
  if(Math.abs(x)>width/2-r||Math.abs(z)>height/2-r)return true;
  for(const b of shelves){
    if(x>b.left-r && x<b.right+r && z>b.near-r && z<b.far+r)return true;
  }
  return false;
}
export function slide(p,dx,dz) {
  if(!blocked(p.x+dx,p.z))p.x+=dx;
  if(!blocked(p.x,p.z+dz))p.z+=dz;
}
export function sight(a,b) {
  for(const box of shelves) {
    if(box.h<1.4)continue;
    let low=0,high=1;
    const dx=b.x-a.x,dz=b.z-a.z;
    if(Math.abs(dx)<1e-8){
      if(a.x<box.left || a.x>box.right)continue;
    } else {
      const l=(box.left-a.x)/dx,r=(box.right-a.x)/dx;
      low=Math.max(low,Math.min(l,r));
      high=Math.min(high,Math.max(l,r));
      if(low>high)continue;
    }
    if(Math.abs(dz)<1e-8) {
      if(a.z<box.near || a.z>box.far)continue;
    } else {
      const n=(box.near-a.z)/dz,f=(box.far-a.z)/dz;
      low=Math.max(low,Math.min(n,f));
      high=Math.min(high,Math.max(n,f));
    }
    if(low<=high)return false;
  }
  return true;
}

const W=53,H=61,steps=[-W,-1,1,W],grid=new Float32Array(W*H*2);
const pass=new Uint8Array(W*H);
const cx=i=>grid[i*2],cz=i=>grid[i*2+1];
const cell=p=>Math.round(p.x*4)+26+(Math.round(p.z*4)+30)*W;
for(let i=0;i<W*H;i++){
  const x=(i%W-26)*.25,z=(Math.floor(i/W)-30)*.25;
  grid[2*i]=x;grid[2*i+1]=z;
  pass[i]=+!blocked(x,z,.34);
}
function free(p) {
  const o=cell(p);
  if(pass[o])return o;
  let best=Infinity,index=-1;
  for(let i=0;i<pass.length;i++)if(pass[i]){
    const d=(cx(i)-p.x)**2+(cz(i)-p.z)**2;
    if(d<best){best=d;index=i;}
  }
  return index;
}
export function route() {
  const cost=new Int16Array(pass.length);
  const queue=new Int16Array(pass.length);
  let last=-1;
  // Recompute only when the target crosses a 25 cm cell boundary.
  function fill(goal) {
    const slot=cell(goal);
    if(slot===last)return;
    last=slot;
    cost.fill(32767);
    const to=free(goal);
    queue[0]=to;cost[to]=0;
    let end=1;
    for(let k=0;k<end;k++){
      const cur=queue[k];
      for(const step of steps){
        const n=cur+step;
        if(!pass[n]||cost[n]!==32767)continue;
        cost[n]=cost[cur]+1;
        queue[end++]=n;
      }
    }
  }
  function steer(from,to,aim) {
    fill(to);
    const here=cell(from);
    let best=1e5,index=-1;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const i=here+u+v*W;
      if(!pass[i]||cost[i]===32767)continue;
      if(u&&v&&(!pass[here+u]||!pass[here+v*W]))continue;
      const score=cost[i]+Math.hypot(cx(i)-from.x,cz(i)-from.z);
      if(score<best){best=score;index=i;}
    }
    if(index<0)return false;
    aim.x=cx(index);aim.z=cz(index);
    return true;
  }
  return {steer};
}
