import {start,step,score,sign,deadline} from './position.js';

const home=(p,side)=>!p.bar[side]&&p.a.every((v,i)=>v*sign(side)<=0||(side===1?i<6:i>=18));
const validDie=n=>Number.isInteger(n)&&n>=1&&n<=6;
const action=m=>[1,m.from,m.to,m.d];

function initial({restricted=false}={}){
  const a=Array(24).fill(0);
  for(const [i,k] of [[23,2],[12,5],[7,3],[5,5]]){
    a[i]=k;a[23-i]=-k;
  }
  return start({a,bar:[0,0,0],off:[0,0,0],dice:[],lastDice:[],hit:false,restricted:restricted===true});
}
function available(p) {
  if(p.win!=null||!p.dice.length)return [];
  const list=[],side=p.turn,s=sign(side),ready=home(p,side);
  for(let from=-1;from<24;from++){
    if(from===-1?!p.bar[side]:p.bar[side]||p.a[from]*s<=0)continue;
    for(const d of new Set(p.dice)){
      let to=from===-1?(side===1?24-d:d-1):from-s*d;
      if(to<0||to>=24){
        if(!ready||from===-1)continue;
        const exact=side===1?from+1:24-from;
        if(d!==exact&&p.a.some((x,i)=>x*s>0&&(side===1?i>from:i<from)))continue;
        to=24;
      }else if(p.a[to]*s<-1)continue;
      list.push({from,to,d});
    }
  }
  return list;
}
function take(p,m) {
  const a=p.a.slice(),bar=p.bar.slice(),off=p.off.slice(),dice=p.dice.slice();
  const side=p.turn,s=sign(side);
  dice.splice(dice.indexOf(m.d),1);
  if(m.from===-1)bar[side]--;else a[m.from]-=s;
  const hit=m.to!==24&&a[m.to]===-s;
  if(hit){a[m.to]=0;bar[3-side]++;}
  if(m.to===24)off[side]++;else a[m.to]+=s;
  return {...p,a,bar,off,dice,hit};
}

function length(p) {
  let best=0;
  for(const m of available(p)){
    const n=1+length(take(p,m));
    if(n===p.dice.length)return n;
    best=Math.max(best,n);
  }
  return best;
}
export function legal(p) {
  const options=available(p);
  if(!p.restricted||options.length<2||p.dice.length<2)return options;
  const ranked=options.map(m=>[m,1+length(take(p,m))]);
  const best=Math.max(...ranked.map(([,n])=>n));
  const allow=ranked.filter(([,n])=>n===best).map(([m])=>m);
  if(best!==1)return allow;
  const higher=Math.max(...allow.map(m=>m.d));
  return allow.filter(m=>m.d===higher);
}
function play(p,q){
  if(!Array.isArray(q)||p.win!==null)return null;
  if(q[0]===0){
    if(q.length!==3||p.dice.length||!validDie(q[1])||!validDie(q[2]))return null;
    const [,a,b]=q;
    const dice=a===b?[a,a,a,a]:[a,b];
    const keep=available({...p,dice}).length>0;
    return step(p,{dice:keep?dice:[],hit:false,lastDice:[a,b]},q,null,keep);
  }
  if(q.length!==4||q[0]!==1)return null;
  const m=legal(p).find(m=>m.from===q[1]&&m.to===q[2]&&m.d===q[3]);
  if(!m)return null;
  const next=take(p,m);
  const win=next.off[p.turn]===15?p.turn:null;
  const keep=!win&&available(next).length>0;
  if(!keep)next.dice=[];
  return step(p,next,q,win,keep);
}
function actions(p) {
  if(p.win!==null)return [];
  if(p.dice.length)return legal(p).map(action);
  return Array.from({length:36},(_,i)=>[0,1+Math.floor(i/6),1+i%6]);
}
function pips(p,side) {
  return 25*p.bar[side]+p.a.reduce((n,x,i)=>n+Math.max(0,x*sign(side))*(side===1?i+1:24-i),0);
}
function merit(p,side){
  const s=sign(side),opp=3-side;
  let value=-pips(p,side)+p.off[side]*1.45-p.bar[side]*5.8,run=0;
  for(let i=0;i<24;i++){
    const signed=p.a[i]*s;
    if(signed>1){
      run++;value+=Math.min(4,run)*.83;
      if(side===1?i<6:i>=18)value+=.7+1.8*p.bar[opp];
    }else {
      run=0;
      if(signed===1){
        let hit=0;
        for(let j=1;j<=6;j++){
          const rival=i-s*j;
          if(rival<0||rival>=24){if(p.bar[opp])hit++;break;}
          if(p.a[rival]*s<0)hit++;
        }
        value-=Math.min(5.8,hit*(side===1?24-i:i+1)*.16);
      }
    }
  }
  return value;
}
const measure=p=>score(p,93*Math.tanh((merit(p,1)-merit(p,2))/48));

function think(p,{ms=215}={}) {
  if(!p.dice.length)return {depth:0,rows:[]};
  const side=p.turn,stop=deadline(ms),memo=new Map();
  let nodes=0,complete=true;
  const evalSide=t=>t.win===side?100000:merit(t,side)-merit(t,3-side);
  function best(t){
    if(!t.dice.length)return evalSide(t);
    if(++nodes%32===0&&stop())complete=false;
    if(!complete)return evalSide(t);
    const id=t.a.join(',')+'|'+t.bar.join(',')+'|'+t.dice.join('');
    if(memo.has(id))return memo.get(id);
    let v=-Infinity;
    for(const m of legal(t))v=Math.max(v,best(take(t,m)));
    if(!Number.isFinite(v))v=evalSide(t);
    memo.set(id,v);
    return v;
  }
  const rows=actions(p).map(action=>({action,value:best(play(p,action))}));
  return {rows:rows.sort((a,b)=>b.value-a.value),depth:complete?p.dice.length:1,nodes};
}

// Exact enumeration of all 36 equally likely ordered rolls. Branch flags
// are ORed over legal continuations, so each event means "can" rather than
// "will", and a single roll contributes at most once to each count.
export function chances(p) {
  const side=p.turn,other=3-side;
  const out={hit:0,off:0,bar:0,blocked:0,finish:0,double:6,rolls:[]};
  const mask=(p.bar[side]?4:0)|(p.off[side]>=11?8:0)|1|2;
  const memo=new Map();
  function flags(t){
    const base=(t.bar[other]>p.bar[other]?1:0)|(t.off[side]>p.off[side]?2:0)|
      (t.bar[side]<p.bar[side]?4:0)|(t.off[side]===15?8:0);
    if(!t.dice.length||base===mask)return base;
    const key=t.a.join(',')+'|'+t.bar.join(',')+'|'+t.off[side]+'|'+t.dice.join('');
    if(memo.has(key))return memo.get(key);
    let bits=base;
    for(const m of legal(t)){
      bits|=flags(take(t,m));
      if(bits===mask)break;
    }
    memo.set(key,bits);
    return bits;
  }
  for(let a=1;a<=6;a++)for(let b=a;b<=6;b++){
    const t=play({...p,dice:[],win:null},[0,a,b]);
    const w=a===b?1:2;
    const bits=!t.dice.length?16:flags(t);
    if(bits&1)out.hit+=w;
    if(bits&2)out.off+=w;
    if(bits&4)out.bar+=w;
    if(bits&8)out.finish+=w;
    if(bits&16)out.blocked+=w;
    out.rolls.push([a,b,bits]);
  }
  return out;
}
const place=i=>i===-1?'バー':i===24?'盤外':String(i+1);
const label=p=>!p.last?'開始局面':p.last[0]===0?'出目 '+p.last.slice(1).join('・'):
  place(p.last[1])+' → '+place(p.last[2])+'（'+p.last[3]+'）'+(p.hit?' ヒット':'');
const explain=(p,q)=>{
  if(q[0]===0)return 'サイコロの出目は予測できません。確率で可能な展開を比較しましょう。';
  const next=play(p,q);
  if(next.hit)return '相手のブロットをヒット。バーから戻るまで相手は他の駒を動かせません。';
  if(q[1]===-1)return 'バーの駒を先に戻し、残りの出目を使いましょう。';
  if(q[2]===24)return '盤外に出し、残りを'+(15-next.off[p.turn])+'個にします。';
  return Math.abs(next.a[q[2]])===2?'同じポイントに2個そろえ、相手の着地を防ぎます。':
    '残りの移動距離は'+pips(next,p.turn)+'ピップ。単独で残す駒に注意しましょう。';
};
export const backgammon={initial,play,actions,think,label,measure,explain,legal,pips,chances,
  method:'残りのピップ数、連続したブロック、バーや単独の駒をもとに比較。'
};
