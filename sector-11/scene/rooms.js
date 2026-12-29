import * as T from '../engine/three.js';
import {portals} from './portals.js';

const {min,max,abs}=Math;
function bounds(p){
  return {x1:p.x1-.12,x2:p.x2+.12,y1:p.y1-.12,y2:p.y2+.12,z1:p.z1-.12,z2:p.z2+.12};
}
function point(p,x,y,z){
  return x>=p.x1&&x<=p.x2&&y>=p.y1&&y<=p.y2&&z>=p.z1&&z<=p.z2;
}
function meets(p,a,b){
  return b.x>=p.x1&&a.x<=p.x2&&b.y>=p.y1&&a.y<=p.y2&&b.z>=p.z1&&a.z<=p.z2;
}

// These are sight volumes, independent of navigation, sound regions, and
// enemy visibility. A floor, a window or a two-storey wall may belong to
// several volumes. Open atria share the same screen-space coverage.
const volumes=[
  ['nave','entry','altar','westLoft','eastLoft','choir'],
  ['procession','court','cloister'],['tower','belfry'],
  ['library','reading'],['ossuary','chapel']
];

// Conservative screen bounds of an aperture. Clamp only the projected
// depth of the prism. Windows beside the eye that cross the near plane
// can occupy an edge of the screen, rather than the full opposite wall.
function project(link,e){
  const {x,y,z,u,v,w}=link;
  const cz=e[3]*x+e[7]*y+e[11]*z+e[15];
  const dz=abs(e[3])*u+abs(e[7])*v+abs(e[11])*w;
  if(cz+dz<.01){link.active=false;return;}
  link.active=true;
  const n=max(.01,cz-dz);
  const cx=e[0]*x+e[4]*y+e[8]*z+e[12];
  const cy=e[1]*x+e[5]*y+e[9]*z+e[13];
  const dx=abs(e[0])*u+abs(e[4])*v+abs(e[8])*w;
  const dy=abs(e[1])*u+abs(e[5])*v+abs(e[9])*w;
  const f=cz+dz;
  link.x0=(cx-dx)/(cx<dx?n:f)-.004;link.x1=(cx+dx)/(cx< -dx?f:n)+.004;
  link.y0=(cy-dy)/(cy<dy?n:f)-.004;link.y1=(cy+dy)/(cy< -dy?f:n)+.004;
  link.active=link.x0<=1&&link.y0<=1&&link.x1>=-1&&link.y1>=-1;
}
export function roomSelection(map){
  const byId=new Map(),groups=[],links=[],queue=[];
  const regions=map.rooms.map(p=>({...bounds(p),id:p.id}));
  for(const r of regions){
    const root=volumes.find(g=>g.includes(r.id))?.[0]||r.id;
    let g=byId.get(root);
    if(!g){
      g={bit:1<<groups.length,links:[],count:0,regions:[]};
      groups.push(g);
      byId.set(root,g);
    }
    byId.set(r.id,g);
    r.group=g;
  }
  if(groups.length>31)throw Error('Sight volume bitset overflow');
  const source=new Set();
  const doorIndex=new Map(map.doors.map((p,i)=>[p.id,i]));
  function link(a,b,p){
    const left=byId.get(a),right=byId.get(b);
    if(!left||!right||left===right)return;
    const id=[left.bit|right.bit,p.x,p.y,p.z,p.w,p.h,p.depth].join('/');
    if(source.has(id))return;
    source.add(id);
    const along=abs(p.rot)>.01;
    const opening={x:p.x,y:p.y+p.h*.5,z:p.z,u:along?.32:p.w*.5+.16,
      v:p.h*.5+.16,w:along?p.w*.5+.16:(p.depth??.64)*.5};
    const index=p.type==='door'?doorIndex.get(p.id):undefined;
    opening.door=index??-1;
    opening.base=opening.y;
    opening.height=opening.v;
    opening.lift=index==null?0:(map.doors[index].h-.027)*.5;
    links.push(opening);
    left.links.push([opening,right]);
    right.links.push([opening,left]);
  }
  for(const p of map.portals)link(p.a,p.b,p);
  // A long wall can pass through multiple rooms, so the authoring
  // room is only a hint. Include the actual spaces on both sides of
  // each opening, including grates, windows and internal light wells.
  for(const wall of map.walls)for(const p of wall.cuts){
    const ux=wall.axis==='z'?.34:0,uz=ux?0:.34;
    for(const r of regions)for(const d of [-1,1]){
      // The .12 padding used for boundary cameras isn't a hole in a
      // solid floor or ceiling. Only link vertically overlapping openings.
      if(r.id===(p.from||p.room)||p.y>=r.y2-.12||p.y+p.h+p.rise<=r.y1+.12)continue;
      if(point(r,p.x+ux*d,max(p.y,r.y1),p.z+uz*d))link(p.from||p.room,r.id,{...p,h:p.h+p.rise});
    }
  }
  // Navigation ends at the stair's top step. Sight also passes over
  // the adjoining rail and through its spindles across the full bay.
  link('east','reading',{x:13.5,y:5.68,z:-5.1,w:5,h:5.32,rot:0});
  // The open sides of this flight overlook the cellar between each
  // spindle. Its horizontal portal spans the entire cut through the slab,
  // including views at a grazing angle from the top kitchen landing.
  const stairs=map.ramps.find(r=>r.room==='kitchen');
  if(stairs)link('kitchen','cellar',{x:stairs.x2,y:stairs.y2-.34,z:(stairs.z1+stairs.z2)*.5,
    w:stairs.w,h:.34,depth:abs(stairs.z2-stairs.z1)+.34,rot:0});
  // The sanctuary stair begins inside the sliding altar, before the
  // horizontal boundary that distinguishes the lower seal room.
  link('altar','seal',{x:0,y:-4,z:-20.5,w:3.8,h:7,rot:0});
  const clip=portals(map),vp=new T.Matrix4();
  let mask=0,whole=0;
  // A room seen through two windows has two disjoint projections.
  // Taking their bounding rectangle admitted entire rooms behind the
  // pillar in between. Carry each surviving rectangle through the graph.
  function include(g,x0,y0,x1,y1){
    if(g.bit&whole)return;
    for(let i=0;i<g.count;i++){
      const old=g.regions[i];
      if(x0>=old.x0&&y0>=old.y0&&x1<=old.x1&&y1<=old.y1)return;
    }
    // Arbitrarily complex cycles can cost draws but cannot drop geometry.
    if(g.count===26){x0=y0=-1;x1=y1=1;}
    if(x0<=-1&&x1>=1&&y0<=-1&&y1>=1)whole|=g.bit;
    const i=g.count++;
    const t=g.regions[i]??(g.regions[i]={owner:g});
    t.x0=x0;t.x1=x1;t.y0=y0;t.y1=y1;
    mask|=g.bit;
    queue.push(t);
  }
  const active=new Set();
  active.occluded=clip.hidden;
  function ids(t){
    const {min:a,max:b}=t.box;
    let bits=byId.get(t.room)?.bit||0;
    for(const r of regions)if(meets(r,a,b))bits|=r.group.bit;
    // Above the cloister roofs the view is continuous. High windows
    // and steeples form the visible exterior across this open court.
    if(b.y>5.63&&a.x< -10.73&&b.z>=-29.17&&a.z<19.34){
      bits|=byId.get('court').bit|byId.get('belfry').bit;
    }
    return bits||-1;
  }
  const projection={};
  active.admits=t=>{
    if(!t.volumes||t.dynamic)t.volumes=ids(t);
    if(!(t.volumes&mask))return false;
    if(t.volumes&whole)return true;
    const {min:a,max:b}=t.box;
    projection.x=.5*(a.x+b.x);projection.u=.5*(b.x-a.x);
    projection.y=.5*(a.y+b.y);projection.v=.5*(b.y-a.y);
    projection.z=.5*(a.z+b.z);projection.w=.5*(b.z-a.z);
    project(projection,vp.elements);
    if(!projection.active)return false;
    for(const g of groups){
      if(!(g.bit&t.volumes))continue;
      for(let i=0;i<g.count;i++){
        const r=g.regions[i];
        if(projection.x0<=r.x1&&projection.x1>=r.x0&&projection.y0<=r.y1&&projection.y1>=r.y0)return true;
      }
    }
    return false;
  };
  function visible(room,camera,s){
    if(!camera||!byId.has(room))return null;
    active.clear();mask=whole=0;
    const {x,y,z}=camera.position;
    for(const g of groups)g.count=0;
    include(byId.get(room),-1,-1,1,1);
    for(const r of regions)if(point(r,x,y,z))include(r.group,-1,-1,1,1);
    const e=vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
    for(const a of links){
      if(a.door>=0){
        const q=s.doors[a.door];
        const y=q&&abs(q.angle)<1e-4?a.lift:0;
        a.y=a.base+y;a.v=a.height-y;
      }
      project(a,e);
    }
    while(queue.length){
      const g=queue.pop(),edges=g.owner.links;
      for(let i=0;i<edges.length;i++){
        const edge=edges[i],p=edge[0],other=edge[1];
        if(!p.active||other.bit&whole)continue;
        const l=max(g.x0,p.x0),d=max(g.y0,p.y0),r=min(g.x1,p.x1),t=min(g.y1,p.y1);
        if(l<=r&&d<=t)include(other,l,d,r,t);
      }
    }
    for(const r of regions)if(r.group.count)active.add(r.id);
    clip.prepare(camera,s);
    return active;
  }
  return visible;
}
