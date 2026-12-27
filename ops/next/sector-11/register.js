import {isQuality} from './optics.js';
import {levels,validRecovery,whole} from './mission.js';

const prefsKey='sector11prefs';
const prefix='asobiroom.sector.dev.v1.11.resume.';
const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
const get=()=>{
  const raw=localStorage.getItem(prefsKey);
  const data=raw===null?{}:JSON.parse(raw);
  if(!object(data))throw TypeError('Unknown preferences');
  return data;
};
function clean(data) {
  const allowed={};
  if(levels.includes(data.level))allowed.level=data.level;
  if(isQuality(data.quality))allowed.quality=data.quality;
  for(const k of ['left','invert','sound','spatial','captions','soft']){
    if(typeof data[k]==='boolean')allowed[k]=data[k];
  }
  if([0,.5,1].includes(data.bob))allowed.bob=data.bob;
  if(whole(data.sensitivity,25,300))allowed.sensitivity=data.sensitivity;
  if(whole(data.music,0,100))allowed.music=data.music;
  return allowed;
}
export function load(defaults,soft){
  const initial={...defaults,soft,spatial:true,captions:true};
  try{return Object.assign(initial,clean(get()));}catch{return initial;}
}
export function save(prefs){
  try{
    const latest=get();
    localStorage.setItem(prefsKey,JSON.stringify({...latest,...clean(prefs)}));
    return true;
  }catch{return false;}
}
const slot=(level,remote)=>prefix+(remote?'link':level);
export function last(level,remote=false) {
  try{
    const data=JSON.parse(sessionStorage.getItem(slot(level,remote)));
    if(validRecovery(data,remote?data?.level:level,data?.seed)&&data.index>0&&
      Date.now()-data.at<(remote?1800000:86400000))return data;
  }catch{}
  return null;
}
export function store(data,remote=false) {
  if(!validRecovery(data,data?.level,data?.seed))return false;
  try{
    const key=slot(data.level,remote),prev=sessionStorage.getItem(key);
    if(prev!==null){
      const entry=JSON.parse(prev);
      if(!validRecovery(entry,entry?.level,entry?.seed))return false;
    }
    sessionStorage.setItem(key,JSON.stringify(data));
    return true;
  }catch{return false;}
}
