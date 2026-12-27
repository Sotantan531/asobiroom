// Maintain the established v3 statistics and v2 question-history shapes.
// Preserve extensions, simultaneous answers and unfamiliar saves. Do not
// create import records or replace original entries on a failed parse.
export function localHistory(key,seenKey,notice) {
  const counters=['plays','finished','wins','answered','correct'];
  const copy=x=>structuredClone(x);
  const empty=()=>({plays:0,finished:0,wins:0,answered:0,correct:0,best:0,perQuestion:{},stageCounts:Array(10).fill(0)});
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const n=v=>Number.isSafeInteger(v)&&v>=0;
  let last,locked=false,raw=null,seen=null,historyRead=false;
  function stats(text){
    if(text===null)return empty();
    const v=JSON.parse(text);
    if(!object(v)||(v.v!==undefined&&v.v!==3))throw Error('Stats version');
    const out={...empty(),...v};
    if(!counters.every(k=>n(out[k]))||!n(out.best)||out.best>10||!object(out.perQuestion)||
      !Object.entries(out.perQuestion).every(([k,r])=>/^\d+$/.test(k)&&object(r)&&n(r.tries)&&n(r.right)&&r.right<=r.tries)||
      !Array.isArray(out.stageCounts)||!out.stageCounts.every(n))throw Error('Stats shape');
    while(out.stageCounts.length<10)out.stageCounts.push(0);
    return out;
  }
  function preserve(){locked=true;notice?.('航海記録を保護しています。この航海の更新は端末に保存されません。');}
  function read(){
    try{
      raw=localStorage.getItem(key);
      last=stats(raw);
      return copy(last);
    }catch{preserve();return empty();}
  }
  function write(v){
    if(locked||!last)return false;
    try{
      const current=localStorage.getItem(key);
      if(current===null&&raw!==null)throw Error('Changed externally');
      const next=stats(current);
      const delta=(a,b)=>{const d=a-b;if(!n(d))throw Error('Regressed');return d;};
      for(const k of counters)next[k]+=delta(v[k],last[k]);
      next.best=Math.max(next.best,v.best);
      for(let i=0;i<10;i++)next.stageCounts[i]+=delta(v.stageCounts[i],last.stageCounts[i]);
      for(const [id,r] of Object.entries(v.perQuestion)){
        const prev=last.perQuestion[id]??{tries:0,right:0};
        const item=next.perQuestion[id]??{tries:0,right:0};
        item.tries+=delta(r.tries,prev.tries);
        item.right+=delta(r.right,prev.right);
        next.perQuestion[id]=item;
      }
      const text=JSON.stringify(next);
      stats(text);
      if(localStorage.getItem(key)!==current)throw Error('Busy');
      localStorage.setItem(key,text);
      raw=text;last=copy(next);
      Object.assign(v,next);
      return true;
    }catch{preserve();return false;}
  }
  function used(){
    try{
      historyRead=false;
      seen=localStorage.getItem(seenKey);
      const ids=seen===null?[]:JSON.parse(seen);
      if(!Array.isArray(ids)||!ids.every(n))throw Error('Question list');
      historyRead=true;
      return ids;
    }catch{notice?.('前の出題履歴を保護しています。');return [];}
  }
  function store(ids){
    if(!historyRead||!Array.isArray(ids)||!ids.every(n))return;
    try{
      if(localStorage.getItem(seenKey)!==seen)return;
      const value=JSON.stringify(ids);
      localStorage.setItem(seenKey,value);
      seen=value;
    }catch{notice?.('この端末に出題履歴を保存できません。');}
  }
  return {read,write,used,store};
}
