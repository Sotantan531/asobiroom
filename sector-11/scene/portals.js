// Perspective-conservative visibility through the real apertures. A whole
// bounding box must lie behind one slab and project entirely onto masonry.
// The proxy portal is the rectangular *outer* bound of a pointed arch.
// Uncertain cases cost a draw. They cannot make an actor mobile.
import {directions} from './intervals.js';
import {sheets} from './coverage.js';
const min=Math.min,max=Math.max,abs=Math.abs;
function portalPlane(axis,h,u1,u2,v1,v2,openings=[]){
  return {axis,h,u1:u1+.008,u2:u2-.008,v1:v1+.008,v2:v2-.008,openings,
    ports:openings.map(()=>({x:0,y:0,z:0,t:0})),depth:0,left:0,right:0,low:0,high:0,
    score:0,offset:0,eye:0,u:0,v:0,size:Math.sqrt((u2-u1)*(v2-v1))};
}
function behind(w,lo,hi,a,b,c,d) {
  const q=w.offset;
  if(q>0){
    if(lo<=w.h+.011)return false;
  }else if(hi>=w.h-.011)return false;
  const x=q/(lo-w.eye),y=q/(hi-w.eye);
  const n=min(x,y),f=max(x,y);
  const l=(a-w.u)*(a<w.u?f:n)+w.u;
  if(l<w.u1)return false;
  const r=(b-w.u)*(b<w.u?n:f)+w.u;
  if(r>w.u2)return false;
  const bottom=(c-w.v)*(c<w.v?f:n)+w.v;
  if(bottom<w.v1)return false;
  const top=(d-w.v)*(d<w.v?n:f)+w.v;
  if(top>w.v2)return false;
  for(const p of w.openings)if(r>=p.a&&l<=p.b&&top>=p.start&&bottom<=p.end)return false;
  return true;
}
function occult(w,a,b){
  if(!w || abs(w.offset)<.04)return false;
  if(w.axis===0)return behind(w,a.x,b.x,a.z,b.z,a.y,b.y);
  if(w.axis===1)return behind(w,a.y,b.y,a.x,b.x,a.z,b.z);
  return behind(w,a.z,b.z,a.x,b.x,a.y,b.y);
}
export function portals(map){
  const panels=[], doors=[];
  function add(axis,h,u1,u2,v1,v2,openings=[]){
    panels.push({axis,h,u1,u2,v1,v2,openings});
  }
  const indices=new Map(map.doors.map((p,i)=>[p.id,i]));
  for(const w of map.walls){
    const openings=w.cuts.map(p=>{
      const hole={a:p.at-.5*p.w-.012,b:p.at+.5*p.w+.012,start:p.y-.01,end:p.y+p.h+p.rise+.01};
      if(p.type==='door')doors.push({index:indices.get(p.id),hole,bottom:p.y-.01,top:p.y+p.h-.024});
      return hole;
    });
    add(w.axis==='z'?0:2,w.fix,w.lo,w.hi,w.y,w.top,openings);
  }
  for(const p of map.floors)add(1,p.y-.069,p.x-.5*p.w,p.x+.5*p.w,p.z-.5*p.d,p.z+.5*p.d);
  const walls=sheets(panels).map(p=>portalPlane(p.axis,p.h,p.u1,p.u2,p.v1,p.v2,p.openings));
  // The book spines have gaps. Only the actual continuous wooden backs
  // can hide a remote aisle. Their centres follow lectern() in library.js.
  for(const shelf of map.stacks){
    const {rot,x,y,z,w,h,d,double}=shelf;
    if(abs(Math.sin(2*rot))>1e-7)continue;
    const back=double?0:-d/2+.042;
    const along=abs(Math.cos(rot))>.99;
    const u=along?x:z,fix=along?z+back*Math.cos(rot):x+back*Math.sin(rot);
    walls.push(portalPlane(along?2:0,fix,u-w/2,u+w/2,y+.073,y+h-.065));
  }
  for(const p of map.boxes)if(p.kind==='spine'){
    for(const k of [-.43,.43])walls.push(portalPlane(0,p.x+k*p.w,p.z-p.d/2,p.z+p.d/2,p.y,p.y+p.h));
  }
  // The sealing slab is opaque at any point of its travel. Keep its
  // projected depth synchronized with the actual progression of the lock.
  const moving=[];
  for(const [i,p] of map.gates.entries()){
    if(p.style!=='stone'||abs(p.rot)>.001||p.dy!==0||p.dz!==0)continue;
    const w=portalPlane(2,p.z,p.x-p.w/2,p.x+p.w/2,p.y,p.y+p.h);
    walls.push(w);
    moving.push({w,i,x1:w.u1,x2:w.u2,dx:p.dx});
  }
  // The yard can outlive a selector when changing renderers. Its last
  // occluder is usable only if this selector updates that panel's pose.
  const active=[],field=directions(map.piers),owner={};
  for(const w of walls)w.owner=owner;
  let X,Y,Z,epoch,layout={};
  function prepare(camera,state) {
    const pos=camera.position;
    // Only the origin, the door openings and the stone gates change a
    // solid's projected shadow. A stationary turn may change the frustum
    // but cannot change which wall stands between a mesh and this eye.
    let changed=false;
    for(const {index,hole,bottom,top} of doors){
      const q=state.doors[index];
      const start=q&&abs(q.angle)<1e-4?top:bottom;
      if(hole.start!==start){hole.start=start;changed=true;}
    }
    for(const m of moving){
      const dx=m.dx*state.gates[m.i].progress;
      if(m.w.u1!==m.x1+dx)changed=true;
      m.w.u1=m.x1+dx;m.w.u2=m.x2+dx;
    }
    if(changed)layout={};
    else if(X===pos.x&&Y===pos.y&&Z===pos.z)return;
    X=pos.x;Y=pos.y;Z=pos.z;
    epoch={layout,x:X,y:Y,z:Z};
    active.length=0;
    for(const w of walls){
      w.eye=w.axis===0?pos.x:w.axis===1?pos.y:pos.z;
      w.u=w.axis===0?pos.z:pos.x;
      w.v=w.axis===1?pos.z:pos.y;
      w.offset=w.h-w.eye;
      const l=abs(w.offset);
      if(l<.04)continue;
      const du=max(0,w.u1-w.u,w.u-w.u2),dv=max(0,w.v1-w.v,w.v-w.v2);
      // Order by apparent solid angle. Back rooms with little projected
      // area can be safely dropped from the occluder list, never the scene.
      w.score=l*w.size/(l*l+du*du+dv*dv);
      if(w.score>.083)active.push(w);
    }
    active.sort((a,b)=>b.score-a.score);
    field.prepare(pos,active);
    // The slope intervals already test every opening of a projected
    // panel. The fallback pass is for surplus panels only.
    let n=0;
    for(let i=0;i<32&&i<active.length;i++)if(!active[i].projected)active[n++]=active[i];
    active.length=n;
  }
  function covered(item) {
    const {min:a,max:b}=item.box;
    const last=item.obstruction;
    if(last?.owner===owner&&occult(last,a,b))return true;
    for(let i=0;i<active.length;i++){
      const w=active[i];
      if(w!==last&&occult(w,a,b)){
        item.obstruction=w;
        return true;
      }
    }
    item.obstruction=null;
    return field.hidden(item);
  }
  function hidden(item){
    if(item.dynamic)return covered(item);
    if(item.clipEpoch!==epoch){
      // A false negative just submits a little extra geometry. Reuse
      // only the decision to DRAW a static part during a short step.
      // Hidden parts must be tested again on every change of viewpoint.
      const seen=item.clipEpoch;
      if(seen&&!item.clipped&&seen.layout===layout&&
          abs(X-seen.x)<.168&&abs(Y-seen.y)<.09&&abs(Z-seen.z)<.168)return false;
      item.clipped=covered(item);
      item.clipEpoch=epoch;
    }
    return item.clipped;
  }
  return {prepare,hidden};
}
