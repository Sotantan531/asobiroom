import {valid} from './trial.js';

const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const levels=['easy','normal','hard'];
const n=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const record=v=>Number.isFinite(v)&&v>0?v:Infinity;

// Keep the existing hall memory interface. Only merge the difficulty that
// this round changed. A stale tab must not erase another run's faster time.
export function preserve(memory,key) {
  const store=memory(key);
  const previous=()=>{
    const raw=localStorage.getItem(key);
    if(raw===null)return {};
    const data=JSON.parse(raw);
    if(!object(data))throw TypeError('Unknown save');
    return data;
  };
  return {
    load:()=>store.load(),
    save(prefs){
      try{return store.save({...previous(),...prefs});}catch{return false;}
    },
    finish(ledger,level,won) {
      if(!levels.includes(level))return false;
      try{
        const db=previous(),last=db[level]??{},data=ledger[level];
        if(!object(last)||!object(data))return false;
        for(const name of ['attempts','cleared','furthest','fastest']){
          if(name in last&&(!Number.isFinite(last[name])||last[name]<0))return false;
        }
        const base={...data,...last};
        base.attempts=Math.max(n(last.attempts)+1,n(data.attempts));
        base.cleared=Math.max(n(last.cleared)+Number(won),n(data.cleared));
        base.furthest=Math.max(n(last.furthest),n(data.furthest));
        const ms=Math.min(record(last.fastest),record(data.fastest));
        if(Number.isFinite(ms))base.fastest=ms;
        db[level]=base;
        if(!store.save(db))return false;
        ledger[level]=base;
        return true;
      }catch{return false;}
    },
  };
}

const root='asobiroom.sector.dev.v1.04.pause.';
const cache=new Map();
export function checkpoint(level){
  if(!levels.includes(level))return null;
  if(cache.has(level))return cache.get(level);
  try{
    const data=JSON.parse(sessionStorage.getItem(root+level));
    if(valid(data)&&data.level===level)return data;
  }catch{}
  return null;
}
export function shelter(point) {
  if(!valid(point))return false;
  const level=point.level,key=root+level;
  cache.set(level,point);
  try{
    const stored=sessionStorage.getItem(key);
    if(stored!==null){
      const old=JSON.parse(stored);
      if(!valid(old)||old.level!==level)return false;
      // A short retry in a different layout cannot roll an older complete
      // maintenance shift back to the first station.
      if(old.index>point.index)return false;
    }
    sessionStorage.setItem(key,JSON.stringify(point));
    return true;
  }catch{return false;}
}
