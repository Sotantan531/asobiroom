// Serialize the stable geometry of this build only. Verify every point,
// neighbour and collision leaf after a round trip before bundling.
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildMap } from '../../../sector-11/world/map.js';
import { staticWorld } from '../../../sector-11/sim/space.js';
import { shape } from '../../../sector-11/sim/shapes.js';
import { rayIndex } from '../../../sector-11/sim/spatial.js';
import { terrain } from '../../../sector-11/sim/terrain.js';
import { prepareNavigation } from '../../../sector-11/sim/navigation.js';
import { preloadGraph } from '../../../sector-11/sim/atlas.js';

function pack(map,graph) {
  const {slabs}=terrain(map);
  const bodies=map.boxes.concat(map.cylinders).map(shape).concat(slabs);
  const ids=new Map(bodies.map((q,i)=>[q,i]));
  assert.ok(bodies.length<65536);
  const data=Buffer.alloc(2+2*bodies.length+4*graph.count);
  let at=data.writeUInt16LE(bodies.length);
  for(const leaf of rayIndex(bodies))if(leaf.shape) {
    assert.ok(ids.has(leaf.shape));
    at=data.writeUInt16LE(ids.get(leaf.shape),at);
  }
  const {degree,links,points,cols,first}=graph;
  const offsets=[-1,-cols,-cols-1,-cols+1];
  let prev=0;
  for (const p of points) {
    let directions=0;
    for(let k=0;k<degree[p.id];k++){
      const q=points[links[p.id*8+k]];
      if(q.id>p.id)continue;
      const i=offsets.indexOf(q.slot-p.slot);
      assert.ok(i>=0 && !(directions & (3<<(2*i))));
      let layer=1;
      for(let n=first[q.slot];n!==q.id;n=points[n].next)layer++;
      assert.ok(layer<=3);
      directions|=layer<<(i*2);
    }
    at=data.writeUInt16LE(p.slot-prev,at);
    prev=p.slot;
    at=data.writeUInt8(p.floor,at);
    data[at++]=directions;
  }
  assert.equal(at,data.length);
  return gzipSync(data,{level:9}).toString('base64');
}

export async function verifiedGraph(print=false){
  const map=buildMap(), other=buildMap();
  const t=performance.now(), world=staticWorld(map), graph=prepareNavigation(map);
  const raw=performance.now()-t, encoded=pack(map,graph);
  const start=performance.now();
  assert.equal(await preloadGraph(other,new AbortController().signal,encoded),true);
  const loaded=prepareNavigation(other), restored=staticWorld(other);
  const elapsed=performance.now()-start;
  assert.equal(graph.count,loaded.count);
  assert.equal(world.nodes.length,restored.nodes.length);
  for (const k of ['count','first','degree','links','x0','z0','cols','rows'])
    assert.deepEqual(loaded[k],graph[k],'graph field '+k);
  for (let i=0;i<loaded.count;i++)assert.deepEqual(loaded.points[i],graph.points[i],'point '+i);
  for (let i=0;i<restored.nodes.length;i++)assert.deepEqual(restored.nodes[i],world.nodes[i],'occluder '+i);
  if(print)console.log('PASS all graph cells and ray nodes',graph.count,world.nodes.length,
    'source bytes',encoded.length,'bake ms',Math.round(raw),'restore ms',Math.round(elapsed));
  return encoded;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await verifiedGraph(true);
