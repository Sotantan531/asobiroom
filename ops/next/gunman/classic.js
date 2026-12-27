// Keep the two original numeric keys for backward compatibility. A record
// can improve, never decrease, and an unreadable key stays untouched.
export function readBest(category,value){
  const name='gunman-best-'+category;
  const reaction=category==='reaction';
  let old;
  const valid=v=>reaction?Number.isFinite(v)&&v>=100&&v<=5100:Number.isSafeInteger(v)&&v>=0;
  try {
    const raw=localStorage.getItem(name);
    old=raw===null?null:JSON.parse(raw);
    if(raw!==null&&!valid(old))return {problem:true};
    const better=valid(value)&&(old===null||(reaction?value<old:value>old));
    if(better){
      if(raw!==localStorage.getItem(name))return {problem:true};
      localStorage.setItem(name,JSON.stringify(value));
    }
    return {better,best:better?value:old,old};
  }catch{return {problem:true};}
}
export function drawTimes(box,attempts){
  const valid=attempts.filter(t=>t>=100);
  const max=Math.max(...valid,320);
  const colors=['#ffbd67','#80e9d2'];
  for(const t of attempts){
    const col=document.createElement('div');
    const bar=document.createElement('i');
    bar.style.height=(t>=100?Math.min(100,100*t/max):5)+'%';
    bar.style.background=t>=100?colors[+(t===Math.min(...valid))]:'#ff7373';
    bar.title=col.ariaLabel=t==null?'ミス':t+' ms';
    col.append(bar);box.append(col);
  }
  const result=[...valid].sort((a,b)=>a-b);
  if(valid.length<2)return;
  const i=Math.floor(result.length/2);
  const median=result.length%2?result[i]:(result[i-1]+result[i])/2;
  const info=document.createElement('p');
  info.textContent='中央値 '+median.toFixed(1)+' ms　ばらつき幅 '+(result.at(-1)-result[0]).toFixed(1)+' ms';
  box.append(info);
}
