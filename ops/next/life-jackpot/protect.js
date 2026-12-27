// Protect incompatible or damaged legacy data. Never replace a value that
// this version cannot interpret, even when a new run itself is valid.
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function known(id,raw,validRun){
  if(raw===null)return true;
  if(typeof raw!=='string')return false;
  try{
    const item=JSON.parse(raw);
    if(!object(item)||('v' in item&&item.v!==1)||('version' in item&&item.version!==1))return false;
    if(id==='run')return !item.coast&&validRun(item)&&Number.isInteger(item.seed)&&(!item.goalAge||item.goalAge===35);
    if(id==='book')return object(item.best)&&object(item.badges)&&object(item.shows)&&
      Number.isInteger(item.count)&&item.count>=0&&Array.isArray(item.runs)&&item.runs.every(validRun)&&
      Object.values(item.badges).every(a=>Array.isArray(a))&&
      Object.values(item.shows).every(row=>Array.isArray(row?.history)&&Number.isInteger(row.seed));
    if(id==='settings')return Object.keys(item).length===0||['quality','bgm','se','mute','fast','skip','assist','still','dim','calm']
      .some(name=>Object.hasOwn(item,name));
  }catch{}
  return false;
}
