// The best belongs to its own origin. Treat an unknown or invalid value
// as read-only, including the case where the user returns with an old tab.
const bestKey='asobiroom_five_bomber_best';
function currentBest(){
  try{
    const raw=localStorage.getItem(bestKey);
    if(raw===null)return 0;
    if(/^(?:0|[1-9]\d{0,2})$/.test(raw)&&+raw<=300&&+raw%10===0)return +raw;
  }catch{}
  return null;
}
function updateBest(){
  const n=currentBest();
  $('best-label').textContent=n==null?'記録保護中':'BEST '+n+' pts';
}
function saveBest(){
  const points=state.total;
  const save=()=>{
    const n=currentBest();
    try{
      if(n!==null&&points>n)localStorage.setItem(bestKey,String(points));
    }catch{}
    updateBest();
  };
  if(navigator.locks?.request)navigator.locks.request(bestKey,save).catch(updateBest);
  else save();
}
