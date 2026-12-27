// Local clocks use the same monotonic, pause-aware source as game animation.
// Keep turn slices distinct from the main reserve. A pause never restores
// consumed seconds. Byoyomi restarts only on the player's next turn.
const sideIndex=s=>s===1?0:1;
export function format(ms) {
  const n=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}

export function matchClock(clock, paint, finish) {
  let enabled=false, turn=0, handle, last=null, budget=0, reserve=[0,0], extra=[0,0];
  const now=()=>clock.performance.now();
  const snapshot=()=>({ reserve:reserve.slice(), extra:extra.slice() });
  function stop(){
    clock.clearTimeout(handle);
    handle=null;
    last=null;
  }
  function debit(){
    if(last===null)return true;
    const current=now(), i=sideIndex(turn);
    const elapsed=Math.max(0,current-last);
    last=current;
    const overflow=Math.max(0,elapsed-reserve[i]);
    reserve[i]=Math.max(0,reserve[i]-elapsed);
    extra[i]=Math.max(0,extra[i]-overflow);
    paint(reserve,extra,turn);
    if(reserve[i]+extra[i]>0)return true;
    stop();
    enabled=false;
    finish(-turn);
    return false;
  }
  function tick(){
    if(last===null||!debit())return;
    const i=sideIndex(turn);
    const left=reserve[i]||extra[i];
    const untilChange=left%1000 || 1000;
    handle=clock.setTimeout(tick,Math.max(8,untilChange+1));
  }
  function pause(){
    const ok=debit();
    stop();
    return ok;
  }
  function resume(side){
    if(!enabled||last!==null)return;
    turn=side;
    last=now();
    tick();
  }
  function start(seconds,byoyomi) {
    stop();
    budget=byoyomi*1000;
    reserve=[seconds*1000,seconds*1000];
    extra=[budget,budget];
    enabled=!!(seconds+byoyomi);
    paint(reserve,extra,0);
    return snapshot();
  }
  function commit() {
    const owner=turn;
    if(!pause())return null;
    if(owner)extra[sideIndex(owner)]=budget;
    return snapshot();
  }
  function restore(state) {
    stop();
    reserve=state.reserve.slice();
    extra=state.extra.slice();
    paint(reserve,extra,0);
  }
  return { start, snapshot, commit, pause, resume, restore, stop };
}
