import {evidence} from '../hub/evidence.js';
import {parks,season} from './atlas.js';

const whole=n=>Number.isSafeInteger(n)&&n>=0;
const plain=d=>!!d&&typeof d==='object'&&!Array.isArray(d);
const key='asobiroom:world:v1';
function local(k,store) {
  try {
    const raw=(store||localStorage).getItem(k);
    return raw===null?null:JSON.parse(raw);
  }catch{return undefined;}
}

// A local stamp indicates evidence from any one source, never a sum. Avoid
// inventing dates, winning players or plays from an anonymous shared result.
export function passport(at=Date.now(),store){
  const when=season(at),read=k=>local(k,store);
  const check=evidence(read,at);
  const rows={};
  for(const p of parks)for(const id of p.ids)rows[id]=check(id,when.key);
  const counts=ids=>Object.fromEntries(['played','clear','distinction','month'].map(field=>[field,ids.filter(id=>rows[id][field]).length]));
  const regions=parks.map(p=>counts(p.ids));
  const grand=counts(Object.keys(rows));
  const lights=regions.filter(p=>p.month>0).length;
  return {rows,grand,regions,lights,when};
}

function acceptable(d){
  return d?.v===1 && plain(d.settings) && whole(d.settings.time)&&d.settings.time<=4 &&
    ['auto','low','normal','high','ultra'].includes(d.settings.quality)&&
    (d.settings.view===undefined||['flat','full'].includes(d.settings.view))&&typeof d.settings.effects==='boolean'&&whole(d.settings.volume)&&d.settings.volume<=100&&
    Array.isArray(d.visits)&&new Set(d.visits).size===d.visits.length&&d.visits.every(i=>whole(i)&&i<8)&&
    Array.isArray(d.tickets)&&d.tickets.length<=365&&d.tickets.every(s=>/^\d{4}-\d\d-\d\d$/.test(s))&&
    (d.trip===null||(/^\d{4}-\d\d-\d\d$/.test(d.trip?.date)&&whole(d.trip?.count)&&d.trip.count<=4));
}
export function notebook(store){
  let source=local(key,store);
  const initial={v:1,visits:[],tickets:[],trip:null,settings:{time:0,quality:'auto',effects:true,volume:36}};
  let ok=source===null||acceptable(source);
  const state=source&&ok?structuredClone(source):initial;
  return {
    state,get safe(){return ok;},
    save(){
      if(!ok||!acceptable(state))return false;
      try{
        const latest=local(key,store);
        if(JSON.stringify(latest)!==JSON.stringify(source)){
          if(!acceptable(latest))throw Error('Review changed data');
          const join=(a,b)=>Array.from(new Set([...a,...b])).sort();
          state.visits=join(state.visits,latest.visits);
          state.tickets=join(state.tickets,latest.tickets).slice(-365);
          if(latest.trip&&(!state.trip||latest.trip.date>state.trip.date||
            (latest.trip.date===state.trip.date&&latest.trip.count>state.trip.count)))state.trip=latest.trip;
          for(const k in state.settings)if(state.settings[k]===source?.settings?.[k])
            state.settings[k]=latest.settings[k];
        }
        const text=JSON.stringify(state);
        (store||localStorage).setItem(key,text);
        source=JSON.parse(text);
        return true;
      }catch{ok=false;return false;}
    }
  };
}
