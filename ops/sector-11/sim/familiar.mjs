// QA-only intermediate route policy. It knows the building and the empty
// reliquaries, not which five currently carry a seal. Its sight and hearing
// are deliberately delayed. The pilot still steers precisely using the nav
// graph, so these measurements must not be called human completion rates.
import { distance, facing } from '../../../sector-11/sim/tuning.js';

export function familiar(map, level, seed) {
  const stand = (...ids) => ids.map(room => {
    const item = map.sites.find(q => q.type === 'shard' && q.id === room);
    if (!item) throw Error('No such reliquary ' + room);
    return { ...item, type:'stand' };
  });
  const west = stand('confession-0-2','procession-0-1','court-0-0');
  const loft = stand('belfry-1-0','choir-1-1','eastLoft-1-2');
  const stacks = stand('reading-2-2','reading-2-1');
  const archive = stand('archive-3-2','scriptorium-3-0');
  const east = stand('library-2-0','refectory-3-1');
  const crypt = stand('ossuary-4-0','chapel-4-2','ossuary-4-1');
  // Sweep from the other direction on alternate runs. A regular route
  // can never assume a stand is empty before actually walking up to it.
  const first = seed % 2 ? [...west,'rope',...loft,...stacks,'abbotKey','cog',...archive,...east] :
    [...east.toReversed(),...stacks,'abbotKey','cog',...archive.toReversed(),...loft.toReversed(),
      'rope',...west.toReversed()];
  return [...first,'winch',...crypt,'altar','wheel','beyond'];
}

export function recollection(sim, aspect, latency = 0.22, hearing = true) {
  const s=sim.state, p=s.player;
  const seen=new Map(),queue=[];
  const quanta=Math.PI/4;
  let cue,turn;
  function note(kind,h) {
    if(kind!=='stoneFoot' || !hearing)return;
    const gap=distance(p,h);
    if(gap>9 || (gap>4 && sim.blocked(sim.camera(aspect),{x:h.x,y:h.y+.2,z:h.z})))return;
    if(cue && (cue.near || gap>=4.8))return;
    cue={at:s.time+latency,heading:Math.round(facing(p,h)/quanta)*quanta,near:gap<4.8};
  }
  function observe(){
    if(s.tick%6===0) {
      // The only exact positions entering the policy are previously seen
      // bodies. A sighting has a limited lifetime even if we stand still.
      for(const h of s.hunters)if(h.visible){
        const {x,y,z,id}=h;
        queue.push({x,y,z,id,at:s.time+latency});
      }
    }
    while(queue.length && queue[0].at<=s.time){
      const next=queue.shift();
      seen.set(next.id,next);
    }
    for(const h of seen.values())if(s.time-h.at>.72)seen.delete(h.id);
    if(cue && cue.at<=s.time) {
      turn=cue;
      cue=null;
    }
    if(turn && s.time-turn.at>.61)turn=null;
    const targets=[...seen.values()].map(q=>({...q,frozen:s.time-q.at<.145}));
    // Hearing gives a rough direction to check, never an obstacle in nav.
    let bearing;
    if(turn){
      const r=turn.near?3:6;
      bearing={x:p.x+r*Math.sin(turn.heading),y:p.y,z:p.z-r*Math.cos(turn.heading),id:'sound'};
    }
    return {targets,bearing};
  }
  return {note,observe};
}
