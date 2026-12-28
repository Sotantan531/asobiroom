// Keep personal escape times on this device, one per difficulty.
const key=level=>'asobiroom.sector03.bestSeconds.'+level;
export function fastest(level){
  try{
    const value=Number(localStorage.getItem(key(level)));
    if(Number.isFinite(value)&&value>0)return value;
  }catch{}
  return null;
}
export function setTime(level,seconds){
  if(!Number.isFinite(seconds)||seconds<=0||(fastest(level)??Infinity)<=seconds)return false;
  try{
    localStorage.setItem(key(level),String(seconds));
    return true;
  }catch{return false;}
}
export function timeText(seconds){
  if(seconds==null)return '未記録';
  const tenths=Math.floor(seconds*10+1e-6);
  const two=n=>String(n).padStart(2,'0');
  return two(Math.floor(tenths/600))+':'+two(Math.floor(tenths/10)%60)+'.'+(tenths%10);
}
