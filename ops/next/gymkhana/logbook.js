import {duet,cup,sun,career,custom,home,port,draft,int,tour} from './port.js';
import {replay,hz} from './physics.js';

export const key='asobiroom:gymkhana:harbour:v1';
export const cars=[
  ['ムーンホワイト',0,0xf2e3c2],['カーマイン',3,0xfe3d58],
  ['ラグーン',10,0x00cfc0],['アンバー',20,0xffa40e],
  ['ライラック',36,0xad82fd],['黒曜',55,0x25243d],
  ['日の出',72,0xffde6a]
];
export const presets=['自動','省電力','標準','高画質','最高画質'];
export const marks=d=>d.medals.reduce((a,b)=>a+b,0);
export const createBook=()=>({v:1,color:0,quality:0,hint:1,traces:true,reverse:false,camera:0,
  starts:0,medals:Array(tour.length).fill(0),best:{},recent:[],plans:[]});
const ident=r=>r.mode==='wharf-track'?'stage-'+r.seed:[cup,sun].includes(r.mode)?r.mode+'-'+r.seed:
  [custom,home].includes(r.mode)?'user-'+r.code:duet+'-'+r.seed;
const idOk=id=>typeof id==='string'&&/^[0-9a-f]{20}$/.test(id);
export const identifier=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),v=>v.toString(16).padStart(2,'0')).join('');
export const raceCard=(s,id,at=Date.now())=>({
  id,at,mode:s.spec.mode,seed:s.spec.seed,code:s.spec.code,t:s.controls,score:s.score,stars:s.stars
});
function schema(entry){
  if(!idOk(entry?.id)||!int(entry.at,1,8640000000000000)||!int(entry.stars,0,3)||
    !int(entry.score,1,150000)||!int(entry.seed,1,2147483647)||typeof entry.t!=='string'||
    !/^[A-Za-z0-9-]{2,2300}$/.test(entry.t)||typeof entry.code!=='string'||
    ![career,sun,duet,cup,custom,home].includes(entry.mode)||(![home,custom].includes(entry.mode)&&entry.code!==''))return false;
  try{return port(entry.mode,entry.seed,entry.code).limit*hz>=entry.t.length;}
  catch{return false;}
}
export function unpack(entry,collect){
  if(!schema(entry))return null;
  const spec=port(entry.mode,entry.seed,entry.code);
  const s=replay(spec,entry.t,collect);
  return s?.finish&&s.score===entry.score&&s.stars===entry.stars?s:null;
}
function valid(d){
  if(d?.v!==1||!int(d.color,0,cars.length-1)||!int(d.hint,0,2)||!int(d.camera,0,2)||
     !int(d.quality,0,presets.length-1)||!int(d.starts,0,1e9)||
     typeof d.traces!=='boolean'||typeof d.reverse!=='boolean'||
     !Array.isArray(d.medals)||d.medals.length!==tour.length||!d.medals.every(n=>int(n,0,3))||
     marks(d)<cars[d.color][1]||!Array.isArray(d.plans)||d.plans.length>12||
     new Set(d.plans).size!==d.plans.length||!Array.isArray(d.recent)||d.recent.length>8||
     !d.best||typeof d.best!=='object'||Array.isArray(d.best))return false;
  if(!d.recent.every(schema)||new Set(d.recent.map(r=>r.id)).size!==d.recent.length)return false;
  const all=Object.entries(d.best);
  if(all.length>tour.length+16||!all.every(([k,v])=>schema(v)&&k===ident(v)))return false;
  try{for(const plan of d.plans)draft(plan);}catch{return false;}
  return true;
}
export function read(){
  try{
    const raw=localStorage.getItem(key);
    if(raw===null)return createBook();
    if(raw.length>148000)return null;
    const data=JSON.parse(raw);
    return valid(data)?data:null;
  }catch{return null;}
}
export function save(edit){
  function change(){
    try{
      const d=read();
      if(!d||edit(d)===false||!valid(d))return null;
      const raw=JSON.stringify(d);
      if(raw.length>148000)return null;
      localStorage.setItem(key,raw);
      return d;
    }catch{return null;}
  }
  return navigator.locks?.request?navigator.locks.request(key,change).catch(()=>null):Promise.resolve(change());
}
export function comparison(data,spec){
  const k=ident(spec);
  return data&&Object.hasOwn(data.best,k)?unpack(data.best[k]):null;
}
export async function record(s,id){
  const card=raceCard(s,id);
  let improved=false,repeat=false,previous=null;
  if(!unpack(card))return null;
  const data=await save(d=>{
    const k=ident(card);
    if(d.recent.some(v=>v.id===id)||Object.values(d.best).some(v=>v.id===id)){
      repeat=true;return false;
    }
    previous=comparison(d,s.spec);
    if(d.best[k]&&!previous)return false;
    d.starts++;
    if(!previous||s.score<previous.score){
      d.best[k]=card;
      improved=true;
    }
    const archived=Object.keys(d.best).filter(k=>!k.startsWith('stage-')).sort((a,b)=>d.best[b].at-d.best[a].at);
    for(const key of archived.slice(16))delete d.best[key];
    d.recent=[card,...d.recent].slice(0,8);
    if(s.spec.mode===career){
      const i=s.spec.seed-1;
      d.medals[i]=Math.max(d.medals[i],s.stars);
    }
  });
  return {data,improved:Boolean(data&&improved),previous,repeat};
}
