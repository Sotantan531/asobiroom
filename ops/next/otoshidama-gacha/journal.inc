let lastRaw,protect=false;
function safeLedger(raw){
  if(raw===null)return {pulls:0,money:0,found:{}};
  const value=JSON.parse(raw);
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||
    ![undefined,1].includes(value.v)||![undefined,1].includes(value.version)||
    !Number.isSafeInteger(value.pulls)||value.pulls<0||!Number.isSafeInteger(value.money)||
    !value.found||Object.getPrototypeOf(value.found)!==Object.prototype||
    !Object.entries(value.found).every(([id,x])=>String(Number(id))===id&&Number.isInteger(Number(id))&&Number(id)>0&&Number(id)<=100&&
      Number.isSafeInteger(x?.count)&&x.count>=0&&(!x.first||Number.isFinite(x.first))))throw Error('未対応の図鑑です');
  return value;
}
function latest(){
  try{
    const raw=localStorage.getItem(key);
    if(raw===lastRaw)return;
    const v=safeLedger(raw);
    if(lastRaw!=null&&(!raw||v.pulls<state.pulls||Object.keys(state.found).some(i=>
      (v.found[i]?.count||0)<state.found[i].count)))throw Error('図鑑が別の状態に変わりました');
    state=v;lastRaw=raw;
  }catch{protect=true;}
}
latest();
function save(){
  try{
    if(protect||lastRaw!==localStorage.getItem(key)||!Number.isSafeInteger(state.money)||
      !Number.isSafeInteger(state.pulls))throw Error('図鑑を保護しました');
    const next=JSON.stringify(state);
    safeLedger(next);
    if(lastRaw!==localStorage.getItem(key))throw Error('別の画面で更新されました');
    localStorage.setItem(key,next);
    lastRaw=next;
    return true;
  }catch{
    protect=true;
    $('notice').textContent='端末の図鑑を保護しています。今回の開封はこの画面だけで有効です。';
    $('notice').setAttribute('role','alert');return false;
  }
}
