// Explicitly opting in creates an anonymous random tag scoped to this title.
// Seat keys stay in this tab. A room PIN or guest profile is never saved.
const prefix='asobiroom.dev.table.seats.v1';
const byCode=new Map(),memory=new Map();
const valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const ttl=60*60*1000;
export const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const shape=r=>r&&/^\d{6}$/.test(r.code)&&valid(r.token)&&typeof r.watch==='boolean'&&Number.isFinite(r.time);
function known(){
  try{
    const text=sessionStorage.getItem(prefix);
    const rows=text===null?[]:JSON.parse(text);
    if(Array.isArray(rows)&&rows.every(shape))return rows.filter(r=>Date.now()-r.time<ttl);
  }catch{}
  return null;
}
export function recall(code){
  const own=byCode.get(code);
  return own&&Date.now()-own.time<ttl?own:known()?.find(r=>r.code===code);
}
export function persist(code,token,watch){
  const row={code,token,watch,time:Date.now()};
  byCode.set(code,row);
  try{
    const rows=known();
    if(!rows)return false;
    sessionStorage.setItem(prefix,JSON.stringify([row,...rows.filter(r=>r.code!==code)].slice(0,8)));
    return true;
  }catch{return false;}
}
export function forget(code){
  byCode.delete(code);
  try{
    const rows=known();
    if(rows)sessionStorage.setItem(prefix,JSON.stringify(rows.filter(r=>r.code!==code)));
  }catch{}
}
export function rankKey(game){
  const key='asobiroom.dev.table.rank.v1.'+game;
  try{
    const prior=localStorage.getItem(key);
    if(valid(prior))return prior;
    if(prior!==null)return null;
    localStorage.setItem(key,random());
    const saved=localStorage.getItem(key);
    return valid(saved)?saved:null;
  }catch{return null;}
}
export function firstResult(id){
  const key='asobiroom.dev.table.results.v1';
  if(memory.has(id))return false;
  memory.set(id,true);
  try{
    const raw=sessionStorage.getItem(key),rows=raw===null?[]:JSON.parse(raw);
    if(!Array.isArray(rows)||!rows.every(v=>typeof v==='string'))return false;
    if(rows.includes(id))return false;
    sessionStorage.setItem(key,JSON.stringify([id,...rows].slice(0,50)));
  }catch{}
  return true;
}
