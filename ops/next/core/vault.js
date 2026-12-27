// The incoming object stays in its own versioned key. Refuse to write a
// corrupt or unknown schema. Keep a working copy when storage is unavailable.
// All writers re-read the current state while holding the same Web Lock.
export function vault(id,defaults,validate,version=1) {
  if(!/^[a-z][a-z\d-]{1,50}$/.test(id))throw Error('Invalid record type');
  const key='asobiroom:next:save:'+id+':v'+version;
  const empty=()=>({v:version,...defaults()});
  let snapshot=empty(),problem='',last=null;
  function refresh(){
    let raw;
    try {
      raw=localStorage.getItem(key);
      if(raw===last)return snapshot;
      if(raw===null)throw Error('Saved elsewhere');
      const obj=JSON.parse(raw);
      if(obj?.v!==version||!validate(obj))throw Error('Unexpected structure');
      snapshot=obj;last=raw;
      problem='';
    }catch{
      problem='保存データを保護しています。変更は今回のみ有効です。';
    }
    return snapshot;
  }
  function write(fn){
    const copy=structuredClone(refresh());
    if(fn(copy)===false||!validate(copy))return false;
    const text=JSON.stringify(copy);
    snapshot=copy;
    if(problem)return false;
    try{
      if(localStorage.getItem(key)!==last)throw Error('Concurrent change');
      localStorage.setItem(key,text);
      last=text;
      return true;
    }catch{
      problem='端末に保存できません。変更は今回のみ有効です。';
      return false;
    }
  }
  return {
    key, get problem(){return problem;},
    read(){return structuredClone(refresh());},
    async change(fn){
      if(!navigator.locks?.request)return write(fn);
      let entered=false;
      try {
        return await navigator.locks.request(key,()=>{entered=true;return write(fn);});
      }catch(e){if(entered)throw e;return write(fn);}
    }
  };
}

export function dateSeed(day,salt=1){
  let n=(salt+13)>>>0;
  for(const c of day)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
  return (n%2147483646)+1;
}
export function randomSeed(){
  return crypto.getRandomValues(new Uint32Array(1))[0]%2147483646+1;
}
export function sequence(seed){
  let x=seed>>>0;
  return ()=>{
    x=(x+0x6D2B79F5)>>>0;
    let y=x;
    y=Math.imul(y^(y>>>15),y|1);
    y^=y+Math.imul(y^(y>>>7),y|61);
    return ((y^(y>>>14))>>>0)/4294967296;
  };
}
export const natural=(n,limit=2147483647)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
export const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
