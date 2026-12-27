// Pure board transitions are shared by live games, local replays and the DEV arbiter.
// No clocks, rendering or stat/XP side effects are allowed here.
export const start = fields => ({turn:1, ply:0, win:null, last:null, ...fields});
export const step = (p, patch, last, win=null, keep=false) => ({
  ...p, ...patch, win, last, ply:p.ply + (keep ? 0 : 1),
  turn: keep || win!==null ? p.turn : 3-p.turn
});
export const sign = side => side===1 ? 1 : -1;
export const clamp = (n, cap=96) => Math.min(cap,Math.max(-cap,n));
export const score = (p, v) => p.win===null ? clamp(v) : p.win===0 ? 0 : 100*sign(p.win);
export const index = (n,size) => Number.isInteger(n) && n>=0 && n<size;
export const tuple = (a,...sizes) => Array.isArray(a) && a.length===sizes.length && a.every((x,i)=>index(x,sizes[i]));
export const equal = (a,b) => a===b || Array.isArray(a) && Array.isArray(b) && a.length===b.length && a.every((x,i)=>x===b[i]);
export const matrix = (h,w) => Array.from({length:h},()=>Array(w).fill(0));
export const cell = (r,c) => String.fromCharCode(c+65)+(r+1);
export const square = (q,width) => cell(Math.floor(q/width),q%width);
export const chooseFirst = (rows,random=Math.random) => rows[Math.floor(random()*rows.length)];

// The clock is optional. Exact transitions never use it, and Workers Free can
// run the arbiter without a performance timer or an inference service.
export function deadline(ms) {
  const end=performance.now()+ms;
  return () => performance.now()>=end;
}

// Reversible principal-variation search. The caller owns any temporary state
// and must restore it in a finally block after exploring each child.
export function variations({root,ms=220,depth=5,options,play,undo,terminal,evaluate,key}) {
  let nodes=0, done=0, rows=[], rootOrder=null;
  const abort=Symbol(), stop=deadline(ms), memo=new Map();
  function search(p,ply,left,alpha,beta) {
    if(++nodes%32===0&&stop())throw abort;
    const goal=terminal(p,ply);
    if(goal!==null)return goal;
    if(!left)return evaluate(p);
    const id=key?.(p);
    let prior;
    if(id!==undefined && (prior=memo.get(id))?.depth>=left){
      if(prior.lower>=beta || prior.upper<=alpha || prior.lower===prior.upper)
        return prior.lower>=beta ? prior.lower : prior.upper;
    }
    let best=-Infinity;
    const initial=alpha;
    for(const action of options(p,ply)){
      const child=play(p,action);
      if(!child)continue;
      let v;
      try {
        v=child.turn===p.turn
          ?search(child,ply+1,left-1,alpha,beta)
          :-search(child,ply+1,left-1,-beta,-alpha);
      } finally { undo?.(p,action,child); }
      if(v>best)best=v;
      alpha=Math.max(alpha,v);
      if(alpha>=beta)break;
    }
    if(!Number.isFinite(best))return evaluate(p);
    if(id!==undefined&&memo.size<30000)
      memo.set(id,{depth:left,lower:best>initial?best:-Infinity,upper:best<beta?best:Infinity});
    return best;
  }
  rootOrder=options(root,0);
  for(let d=1;d<=depth;d++){
    const batch=[];
    try {
      for(const action of rootOrder) {
        if(done&&stop())throw abort;
        const child=play(root,action);
        if(!child)continue;
        let value;
        try {
          value=search(child,1,d-1,-Infinity,Infinity)*(child.turn===root.turn?1:-1);
        } finally { undo?.(root,action,child); }
        batch.push({action,value});
      }
    } catch(e) {
      if(e!==abort)throw e;
      if(!done)rows=batch.sort((a,b)=>b.value-a.value);
      break;
    }
    done=d;
    rows=batch.sort((a,b)=>b.value-a.value);
    if(!rows.length || rows[0].value>99000)break;
    rootOrder=rows.map(v=>v.action);
  }
  return {depth:done,rows,nodes};
}
