import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildMap } from '../../../sector-11/world/map.js';
import { vaults } from '../../../sector-11/scene/vault.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { PLAYER, REACH, STATUE } from '../../../sector-11/sim/tuning.js';
import { verifySites, reachable } from '../../../sector-11/sim/placement.js';
import { gateShape, doorShape } from '../../../sector-11/sim/shapes.js';
import { catalogue, stairs, extra, levelOf, types, lockNames } from './atlas-data.mjs';

export const canonical = (a,b) => [a,b].sort().join('/');
const near = (a,b) => Math.abs(a-b) < .001;
export function along(s,t) {
  if (s.arc === undefined) return [s.x1 + (s.x2-s.x1)*t, s.z1 + (s.z2-s.z1)*t];
  const a = s.start + s.arc*t, r=(s.inner+s.outer)/2;
  return [s.x+r*Math.cos(a),s.z+r*Math.sin(a)];
}
export function corners(q) {
  const c=Math.cos(q.rot||0), s=Math.sin(q.rot||0);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[
    q.x + (c*q.w*i+s*q.d*j)/2, q.z + (c*q.d*j-s*q.w*i)/2
  ]);
}
export function midpoint(door) {
  return [door.x+Math.cos(door.rot)*door.w/2,door.z-Math.sin(door.rot)*door.w/2];
}
// Use the actual curved rib paths from the mesh builder. A drafting target
// captures the tube centre lines without WebGL or a second vault model.
function naveVaults(map) {
  const result=[];
  vaults({
    static(){},
    design(id,draw){return {id,draw};},
    put({id,draw},q){
      if(q.room!=='nave'||q.y<10)return;
      const paths=[];
      const target={
        far:true, paint(){return this;}, grid(){}, lathe(){return this;},
        tube(points,r){paths.push({points,r});return this;},
      };
      draw(target);
      assert(paths.length>=6,'Missing vault ribs');
      result.push({...q,id,paths});
    },
  },map);
  assert.equal(result.length,8);
  return result;
}
function stepName(stair) {
  if (stair.room === 'entry') return stair.x2 < 0 ? 'A' : 'B';
  return {tower:'C',east:'D',library:'E',cloister:'F',kitchen:'G',seal:'H',altar:'I',ossuary:'J',chapel:'K'}[stair.room];
}

// A room id is a game progress label. It need not be a single connected
// shape. Keep the west and north crypt walks, upper landing, raised chapel
// landing and the two branches of the escape route separate in the graph.
export function partition(s) {
  if (s.kind !== 'floor') return stepName(s);
  if (s.room==='entry' && s.y>0) return 'entryUp';
  if (s.room==='undercroft' && s.z<-8) return 'north';
  if (s.room==='chapel' && s.y>-5) return 'chapelHigh';
  if (s.room==='escape') {
    if (s.z>-9) return 'out';
    if (s.z>-14) return 'junction';
    if (s.z>-26) return s.x<20?'westRun':s.x>28?'eastRun':'crossing';
  }
  return s.room;
}

function route(nav,nodeFor,points,rooms) {
  const allowed=new Set(rooms), parent=new Int32Array(nav.count), queue=new Int32Array(nav.count);
  const closest=([x,z,y])=>{
    let d=Infinity,id=-1;
    nav.region(x,z,2.25,2.25,p=>{
      if (!allowed.has(nodeFor[p.floor])||nav.blocked[p.id])return;
      const gap=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2;
      if (gap<d) { id=p.id;d=gap; }
    });
    assert(id>=0,'Missing route anchor '+[x,z,y]);
    return id;
  };
  const way=points.map(closest), path=[];
  for (let i=0;i<way.length;i++) {
    const start=way[i],end=way[(i+1)%way.length];
    parent.fill(-1);
    queue[0]=start;parent[start]=start;
    for(let first=0,count=1;first<count&&parent[end]<0;first++){
      const id=queue[first];
      for(let j=0;j<nav.degree[id];j++){
        const next=nav.links[id*8+j];
        if(parent[next]!==-1||nav.blocked[next]||!allowed.has(nodeFor[nav.points[next].floor]))continue;
        parent[next]=id;queue[count++]=next;
      }
    }
    assert(parent[end]>=0,'Disconnected route '+rooms[0]+' '+i);
    const part=[];
    for(let id=end; id!==start;id=parent[id])part.push(id);
    path.push(...part.reverse());
  }
  const visited=new Set();
  let distance=0;
  for(let i=0;i<path.length;i++){
    const a=nav.points[path[i]],b=nav.points[path[(i+1)%path.length]];
    visited.add(nodeFor[a.floor]);
    assert(!nav.blocked[a.id]&&nav.links.subarray(a.id*8,a.id*8+nav.degree[a.id]).includes(b.id));
    distance+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  }
  return {length:Number(distance.toFixed(1)),rooms:[...visited],points:path.map(id=>nav.points[id])};
}

export function survey() {
  const m=buildMap(), ribs=naveVaults(m);
  const hash=createHash('sha256').update(JSON.stringify([m,ribs])).digest('hex').slice(0,12);
  const rooms=new Map(catalogue.map(c=>{
    const actual=m.rooms.find(r=>r.id===c.id);
    assert(actual,'Missing room '+c.id);
    assert.equal(actual.name,c.expected,'Room name has changed. Check label fit.');
    assert(m.floors.some(f=>f.room===c.id&&levelOf(f.y)===c.level),'No matching slab '+c.id);
    return [c.id,{...actual,...c}];
  }));
  assert.equal(rooms.size,30);
  for(const c of rooms.values())
    assert(m.floors.some(f=>f.room===c.id&&Math.abs(f.x-c.x)<f.w/2&&Math.abs(f.z-c.z)<f.d/2&&levelOf(f.y)===c.level),
      'Label anchor outside room '+c.id);
  assert.equal(m.rooms.length,rooms.size);
  const nodes=new Map(rooms);
  for(const [id,[room,name,level,x,z,vertical]] of Object.entries(extra)) {
    nodes.set(id,{...rooms.get(room),id,room,name,level,x,z,vertical});
  }
  const space=createSpace(m), nav=createNavigation(m,space), spawn=space.ground({...m.spawn},PLAYER);
  assert.equal(m.hunters.length,3);
  for(const a of m.hunters)space.ground({...a},STATUE);
  const proof=verifySites(m);
  assert.deepEqual(proof.missing,[]);
  assert.deepEqual(proof.invalid,[]);
  const graphStairs=space.surfaces.filter(s=>s.kind!=='floor');
  const flights=stairs.map(d=>{
    const s=graphStairs.find(a=>stepName(a)===d.code);
    assert(s&&s.y1<s.y2&&s.steps>0,'Bad staircase '+d.code);
    assert.equal(nodes.get(d.lower).level,levelOf(s.y1));
    assert.equal(nodes.get(d.higher).level,levelOf(s.y2));
    const geometry = s.kind==='spiral' ? m.spirals.find(a=>a.room===s.room) : m.ramps.find(a=>stepName(a)===d.code);
    return {...d,...geometry,index:s.id,low:along(geometry,0),high:along(geometry,1),
      start:geometry.start,levels:[...new Set([levelOf(s.y1),levelOf(s.y2)])]};
  });
  assert.equal(flights.length,m.ramps.length+m.spirals.length);
  assert.equal(new Set(flights.map(f=>f.index)).size,flights.length);
  const nodeFor=space.surfaces.map(partition);
  assert.deepEqual(new Set(nodeFor),new Set([...nodes.keys(),...stairs.map(d=>d.code)]));
  const poi=m.sites.map(site=>{
    assert(types[site.type],site.type);
    const floor=m.floors.filter(a=>a.room===site.room&&Math.abs(a.x-site.x)<=a.w/2+.01&&Math.abs(a.z-site.z)<=a.d/2+.01&&site.y>=a.y-.01&&site.y-a.y<1.9);
    assert(floor.length,'Point has no floor '+site.id);
    return {...site,level:levelOf(floor[0].y)};
  });
  assert.equal(new Set(poi.map(p=>p.id)).size,poi.length);
  assert.equal(proof.groups.length,5);
  for(const group of proof.groups)assert.equal(group.length,3);
  const doors=m.doors.map(d=>{
    const [x,z]=midpoint(d);
    const portal=m.walls.flatMap(w=>w.cuts).find(a=>a.id===d.id);
    assert(portal&&near(x,portal.x)&&near(z,portal.z)&&near(d.y,portal.y),'Bad hinge '+d.id);
    if(d.lock)assert(lockNames[d.lock]);
    return {...d,mx:x,mz:z,level:levelOf(d.y)};
  });
  const gates=m.gates.map(g=>{
    assert(lockNames[g.lock],g.id);
    return {...g,level:levelOf(g.y)};
  });
  const root=nav.cell(spawn);
  const stages=[[],['key'],['key','lever'],['key','lever','altar'],['key','lever','altar','dial'],['key','lever','altar','dial','bookSwitch']];
  const surveyed=[], edges=new Set(), endpointEdges=new Set();
  const approach=new Map(proof.approaches);
  for(const [index,open] of stages.entries()) {
    const leaves=doors.map(d=>({...d,locked:!!d.lock&&!open.includes(d.lock),angle:0}));
    const barriers=gates.map(g=>({...g,progress:Number(open.includes(g.lock))}));
    nav.refresh(leaves,barriers);
    const field=nav.flood(root);
    const moving=[...leaves.filter(d=>d.locked).map(d=>doorShape(d)),...barriers.map(g=>gateShape(g))];
    // verifySites covers the ritual objects. Also validate an interactable
    // approach to every optional site (records, bell and hidden bookshelf).
    for(const site of poi.filter(p=>!approach.has(p.id))){
      let best=Infinity,point=null;
      nav.region(site.x,site.z,REACH.use,REACH.use,p=>{
        if(field.dist[p.id]<0)return;
        const d=Math.hypot(p.x-site.x,p.z-site.z),cost=Math.abs(1.1-d);
        if(cost<best&&d>.1&&reachable(space,{x:p.x,y:p.y+PLAYER.eye,z:p.z},site,moving)){
          best=cost;point=p;
        }
      });
      if(point)approach.set(site.id,point);
    }
    const visible=new Set(), reached=new Set();
    for(let i=0;i<field.count;i++) {
      const p=nav.points[field.queue[i]], u=nodeFor[p.floor];
      visible.add(space.surfaces[p.floor].room);
      reached.add(u);
      if(index!==stages.length-1)continue;
      for(let k=0;k<nav.degree[p.id];k++) {
        const other=nav.links[p.id*8+k];
        if (other<p.id||field.dist[other]<0) continue;
        const q=nav.points[other],v=nodeFor[q.floor];
        if (u===v)continue;
        if(nodes.has(u)&&nodes.has(v))edges.add(canonical(u,v));
        else endpointEdges.add(canonical(u,v));
      }
    }
    surveyed.push({open,rooms:[...visible].sort(),reachable:[...reached].sort(),cells:field.count});
  }
  const endpoints=flights.flatMap(f=>[canonical(f.code,f.lower),canonical(f.code,f.higher)]);
  assert.deepEqual([...endpointEdges].sort(),endpoints.sort(),'Stair landing mismatch');
  assert.equal(surveyed.at(-1).rooms.length,30);
  assert.equal(surveyed.at(-1).reachable.length,nodes.size+stairs.length);
  assert.deepEqual(poi.filter(p=>!approach.has(p.id)).map(p=>p.id),[],'No valid approach');
  // Use the actor's real clearance graph. A drawing portal can represent a
  // sight line across a void, so portal declarations alone are insufficient.
  const loops={
    '0':[route(nav,nodeFor,[[0,21.7,0],[-14,9,0],[-22,7.9,0],[-33,-8,0],[-28,-25,0],[0,-26.7,0],[14.8,.2,0],[20,3.8,0],[23.4,17.25,0]],
      ['entry','procession','court','cloister','tower','apse','east','library','refectory'])],
    '1':[route(nav,nodeFor,[[0,20,6],[8.5,10,6],[17,-3,6],[27,4.8,6],[25,24.5,6],[15.8,26.6,6]],
      ['entryUp','choir','eastLoft','reading','cells'])],
    '-1':[route(nav,nodeFor,[[15,-29,-4],[14.8,-21,-4],[22,-11.45,-4],[32,-20.3,-4],[24,-30,-4]],
      ['escape','westRun','eastRun','junction']),
      route(nav,nodeFor,[[-4.39,-27.1,-4],[-4.21,-12.94,-4],[11.7,-12.9,-4],[14.27,-24.1,-4],[6.61,-29.6,-4]],
      ['north','junction','westRun','escape','seal']),
      route(nav,nodeFor,[[3,12.9,-4],[9,1.8,-6],[5.74,-3.44,-4],[.2,-2,-4]],['ossuary','chapel','chapelHigh','J','K'])],
  };
  // The eastern example passes beneath D. Keep the annotation in sync if
  // furniture or stair geometry ever diverts the path to the upper floor.
  const d=flights.find(f=>f.code==='D');
  const below=loops[0][0].points.filter(p=>Math.abs(p.x-d.x1)<d.w/2&&p.z>d.z1&&p.z<d.z2);
  assert(below.length>0&&below.every(p=>p.y===0),'Eastern stair underpass changed');
  return {m,ribs,hash,rooms,nodes,doors,gates,flights,poi,edges,surveyed,loops,approach};
}
