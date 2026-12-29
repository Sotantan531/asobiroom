import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../../../sector-11/engine/three.js';
import { unpack } from '../../../sector-11/art/load.js';
import { Yard } from '../../../sector-11/engine/yard.js';
import { relics } from '../../../sector-11/scene/relics.js';
import { furnishing,packs } from '../../../sector-11/scene/workshop.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { ritual } from '../../../sector-11/sim/ritual.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { PLAYER, REACH, distance, facing, horizontal } from '../../../sector-11/sim/tuning.js';
import { doorShape,gateShape } from '../../../sector-11/sim/shapes.js';
import { overlap } from './interference.mjs';

const map = buildMap();
const chosen = map.sites.filter(q=>['shard','gear','key','record'].includes(q.type));
assert.equal(chosen.length,27);
const failures=[];
const solids = [...map.boxes,...map.cylinders].filter(q=>q.solid!==false);
for (const q of chosen) {
  if (q.type!=='shard' && q.type!=='gear') continue;
  const stand = solids.find(o=>o.kind==='reliquary' && o.x===q.x && o.z===q.z && o.room===q.room);
  assert(stand,q.id + ' missing its physical pedestal');
  for (const o of solids) {
    if (o===stand) continue;
    const depth = overlap(stand,o);
    if (depth>.001) failures.push(q.id+' pedestal overlaps ' + [o.kind,o.x,o.y,o.z,depth]);
  }
}

// Rebuild the real scene's placed engraving, paper, key and gear meshes
// on the CPU. No canvas, WebGL context, animation, texture or image needed.
const yard = new Yard();
const wanted = new Set(['key','gear']);
for (const p of map.props) if (chosen.some(q=>distance(p,q)<4.4)) wanted.add(p.id);
for (const pack of packs) {
  if (pack.startsWith('mourner')) continue;
  const raw = readFileSync(new URL('../../../sector-11/art/'+pack+'.glb', import.meta.url));
  const models = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  for(const id of wanted) if (models[id]) yard.model(id,models[id]);
}
furnishing(yard,map);
relics(yard,map,{});
const blockers = [], items = new Map();
const material = new T.MeshBasicMaterial({side:T.DoubleSide});
for (const [id,entries] of yard.pending) {
  const geo = yard.templates.get(id)?.g;
  if (!geo) continue;
  for (const handle of entries) {
    const p=handle.p;
    const mesh=new T.Mesh(geo,material);
    mesh.matrixAutoUpdate=false;
    mesh.matrixWorld.copy(handle.matrix);
    const bounds = geo.boundingBox.clone().applyMatrix4(handle.matrix);
    const row = {mesh,id,p,bounds};
    if (id==='monastic letter' || id==='key' || id==='gear' || id.startsWith('fragment')) {
      if (p.id) items.set(p.id,row);  // skip later inlays on the altar
    } else blockers.push(row);
  }
}
assert.equal(items.size,chosen.length);
const caster = new T.Raycaster(), direction = new T.Vector3();
function clearCount(eye,samples,nearby,space) {
  let count=0;
  for (const target of samples) {
    if (space.hit(eye,target)) continue;
    direction.subVectors(target,eye);
    caster.far=direction.length()-.0001;
    caster.set(eye,direction.normalize());
    if (nearby.every(o=>!caster.ray.intersectsBox(o.bounds) || caster.intersectObject(o.mesh,false).length===0))
      count++;
  }
  return count;
}

const field = {}, nav = createNavigation(map);
const start = nav.cell(createSpace(map).ground({...map.spawn},PLAYER));
const r = REACH.use;
let visible=0, rays=0, minAim=Infinity, minClear=Infinity, totals=0, tested=0;
for (const q of chosen) {
  const {mesh,bounds} = items.get(q.id);
  const attr = mesh.geometry.attributes.position;
  const samples = Array.from({length:32},(_,i)=>
    new T.Vector3().fromBufferAttribute(attr,Math.floor((i+.5)*attr.count/32)).applyMatrix4(mesh.matrixWorld));
  const nearby = blockers.filter(o=>o.bounds.distanceToPoint(q)<2.6);
  const rooms = new Set(['archive','ossuary','chapel']);
  const needsKey = rooms.has(q.room), needsLever = needsKey && q.room!=='archive';
  const doors = map.doors.map(d=>({...d,locked:!!d.lock && !needsKey,angle:d.lock&&!needsKey?0:Math.PI*.5}));
  const gates = map.gates.map(g=>({...g,progress:Number(g.lock==='lever' && needsLever)}));
  const leaves = doors.map(d=>doorShape(d));
  const world = createSpace(map,[...leaves,...gates.map(g=>gateShape(g))]);
  nav.refresh(doors,gates);
  nav.flood(start,field);
  // Aim and press the real context action. Include all other targets and
  // all open leaves in focus arbitration. A proof of reach alone is weaker.
  const sites = map.sites.map(o=>({...o}));
  const player = {...map.spawn};
  const state = {
    sites,doors,player,found:0,time:10,key:needsKey,gear:needsLever,lever:needsLever,
    visited:new Set(),fragments:new Set(),records:new Set(),bellWait:0,
  };
  const devices = {body:d=>leaves[doors.indexOf(d)]};
  const game = ritual(map,state,world,devices,()=>{},()=>{});
  const aims = [];
  nav.region(q.x,q.z,r,r,p=>{
    if (field.dist[p.id]<0) return;
    const gap = horizontal(q,p);
    if (gap<.35 || gap>r) return;
    const eye = Object.assign(new T.Vector3(p.x,p.y+PLAYER.eye,p.z),{
      yaw:facing(p,q),pitch:Math.max(-1.34,Math.atan2(q.y-p.y-PLAYER.eye,gap))});
    game.focus(eye);
    if (state.focus?.id===q.id && state.focus.available) aims.push({eye,p,cost:Math.abs(gap-1.3)});
  });
  aims.sort((a,b)=>a.cost-b.cost);
  minAim=Math.min(minAim,aims.length);
  totals+=aims.length;
  let best=0, from;
  // The tested anchors are spread around each item. A blocked edge of a
  // desk or neighbouring lectern should not make a pickup wholly invisible.
  const stride=Math.max(1,Math.floor(aims.length/7));
  for(let i=0;i<aims.length;i+=stride) {
    const {eye}=aims[i];
    const count = clearCount(eye,samples,nearby,world);
    tested++;
    rays+=samples.length;
    visible+=count;
    if (count>best) {best=count;from=aims[i];}
  }
  minClear=Math.min(best,minClear);
  if (!from || best<samples.length/2 || aims.length<3) failures.push('insufficient exposed access to '+q.id+' '+[aims.length,best]);
  if (from) {
    Object.assign(player,from.p);
    game.act('use',from.eye);
    assert(sites.find(o=>o.id===q.id).taken,'target not consumed '+q.id);
  }
  if (process.env.VERBOSE)
    console.log(q.id,{aims:aims.length,best,bottom:bounds.min.y,top:bounds.max.y});
}
console.log('Pickup audit',{items:chosen.length,totals,minAim,tested,minClear,visible,rays});
assert.deepEqual(failures,[]);
console.log('PASS no pedestal overlap, reachable physical meshes, exposed vertices, context focus and pickup');
