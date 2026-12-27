import { start,step,index,score,sign,variations } from './position.js';

const family={
  'connect-four':[1,6,7,4,true],
  'cube-four':[4,4,4,4,false],
  'gomoku':[1,15,15,5,false]
};
const cached=new Map();
const denied={three:'三三',four:'四四',six:'長連'};
function geometry(slug) {
  const [d,h,w,n,gravity]=family[slug];
  const flat=([z,r,c])=>c+w*(r+h*z);
  const point=q=>[Math.floor(q/(h*w)),Math.floor(q/w)%h,q%w];
  const directions=[];
  for(let z=0;z<Math.min(d,2);z++)
    for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++)
      if(z||r>0||!r&&c>0)directions.push([z,r,c]);
  const length=d*h*w, slots=Array.from({length},()=>[]), windows=[], centre=[];
  for(let q=0;q<length;q++){
    const [z,r,c]=point(q);
    centre.push(1/(1+Math.abs((w-1)/2-c)+Math.abs((d-1)/2-z)+(gravity?0:Math.abs((h-1)/2-r))));
    for(const [a,b,e] of directions){
      const at=k=>{
        const Z=z+a*k,R=r+b*k,C=c+e*k;
        return index(Z,d)&&index(R,h)&&index(C,w)?flat([Z,R,C]):-1;
      };
      if(at(n-1)<0)continue;
      const list=Array.from({length:n},(_,k)=>at(k));
      const segment={list,lo:at(-1),hi:at(n)};
      for(const cell of list)slots[cell].push(segment);
      windows.push(segment);
    }
  }
  return {slug,flat,point,d,h,w,n,gravity,length,slots,windows,centre};
}

// RIF-style black restrictions with free opening. A simultaneous exact five
// wins. Count sets of stones, not holes. A straight four has two winning
// endpoints but is only one four. Fours ending in overlines do not qualify.
function blackShapes(g,b,q) {
  let five=false,six=false;
  const fours=new Map(), threes=new Map();
  for(const {list,lo,hi} of g.slots[q]){
    if(list.some(i=>b[i]===2))continue;
    const extra=b[lo]===1||b[hi]===1;
    const empty=list.filter(i=>!b[i]);
    if(!empty.length){
      if(extra)six=true;else five=true;
      continue;
    }
    if(extra)continue;
    if(empty.length===1){
      const key=list.filter(i=>b[i]===1).join(':');
      fours.set(key,empty[0]);
      continue;
    }
    if(empty.length!==2)continue;
    // An open three must be extendible to a contiguous four with *two*
    // winning endpoints. Consider the window containing its left endpoint.
    if(b[list[0]]!==0 || b[hi]!==0)continue;
    const next=empty[1];
    const stride=list[1]-list[0];
    // The far endpoint must make exactly five too. Geometry, not numeric
    // wrap-around, decides whether a cell beyond the right end exists.
    if(b[hi+stride]===1 && g.slots[hi].some(t=>t.list[0]===list[1]&&t.list[4]===hi&&t.hi===hi+stride))continue;
    const key=list.filter(i=>b[i]===1).join(':');
    if(!threes.has(key))threes.set(key,[]);
    threes.get(key).push(next);
  }
  return {five,six,fours,threes};
}
function classify(g,b,q,cache) {
  const {five,six,fours,threes}=blackShapes(g,b,q);
  if(five)return 'five';
  if(six)return 'six';
  if(fours.size>1)return 'four';
  if(threes.size<2)return '';
  // A false three whose every fourth stone is itself forbidden (or already
  // a five) must be excluded. Each recursion occupies an additional cell.
  let real=0;
  for(const next of threes.values()){
    for(const t of next){
      b[t]=1;
      const key=t+'|'+b.join('');
      let result=cache.get(key);
      if(result===undefined){
        result=classify(g,b,t,cache);
        cache.set(key,result);
      }
      b[t]=0;
      if(result===''){
        if(++real>=2)return 'three';
        break;
      }
    }
  }
  return '';
}

function regular(g,b,q,side) {
  for(const {list} of g.slots[q])if(list.every(i=>b[i]===side))return true;
  return false;
}
function verdict(g,p,q) {
  if(p.win!==null||!index(q,g.length)||p.b[q]||g.gravity&&p.b[q+g.w]===0)return 'illegal';
  p.b[q]=p.turn;
  const result=p.restricted&&p.turn===1
    ?classify(g,p.b,q,new Map())
    :regular(g,p.b,q,p.turn)?'five':'';
  p.b[q]=0;
  return result;
}

export function lineGame(slug) {
  if(cached.has(slug))return cached.get(slug);
  const g=geometry(slug);
  const {n,w,h,slots,windows,centre,gravity,point}=g;
  function initial(options={}) {
    return start({b:Array(g.length).fill(0),restricted:slug==='gomoku'&&options.restricted===true});
  }
  const judge=(p,q)=>verdict(g,p,q);
  function end(p,q,v) {
    if(v==='five')return p.turn;
    if(p.ply+1===g.length)return 0;
    return null;
  }
  function play(p,q) {
    const v=judge(p,q);
    if(v!==''&&v!=='five')return null;
    const b=p.b.slice();
    b[q]=p.turn;
    let win=end(p,q,v);
    // A position in which Black has no legal move is a draw in this
    // no-pass board. The free-opening rule is disclosed in the menu.
    if(p.restricted && p.turn===2 && win===null && !b.some((x,i)=>!x && !denied[judge({...p,b,turn:1},i)]))win=0;
    return step(p,{b},q,win);
  }
  function notation(q){
    const [z,r,c]=point(q);
    return gravity?(c+1)+'列・下から'+(h-r)+'段':(g.d>1?(z+1)+'階 ':'')+(r+1)+'行'+(c+1)+'列';
  }
  function label(p){return p.last===null?'開始局面':notation(p.last);}
  function actions(p){
    if(p.win!==null)return [];
    const choices=[];
    for(let i=0;i<g.length;i++)if(!p.b[i]&&(!gravity||p.b[i+w]!==0)){
      if(p.restricted&&p.turn===1&&denied[judge(p,i)])continue;
      choices.push(i);
    }
    return choices;
  }
  function path(p) {
    if(!p.win)return [];
    const row=slots[p.last].find(t=>t.list.every(i=>p.b[i]===p.win)&&
      (!p.restricted||p.win!==1||p.b[t.lo]!==1&&p.b[t.hi]!==1));
    return row?.list.map(point)||[];
  }
  const attack=[0,1,6,44,460,5100], defense=[0,.83,5.2,29,330,4550];
  function ranked(p,limit=Infinity) {
    const rows=[],wins=[],defend=[];
    const b=p.b;
    for(const i of actions(p)){
      let value=centre[i], check=false, threat=false;
      for(const {list} of slots[i]){
        let mine=0,theirs=0;
        for(const t of list)if(b[t]===p.turn)mine++;else if(b[t])theirs++;
        if(theirs&&mine)continue;
        if(mine===n-1)check=true;
        if(theirs===n-1)threat=true;
        value+=attack[mine]+defense[theirs];
      }
      if(check){wins.push(i);continue;}
      if(threat&&(!p.restricted || p.turn===1 || judge({...p,turn:1},i)==='five'))defend.push(i);
      if(gravity&&i>=w){
        b[i]=p.turn;
        b[i-w]=3-p.turn;
        if(regular(g,b,i-w,3-p.turn))value-=30000;
        b[i]=b[i-w]=0;
      }
      rows.push([i,value]);
    }
    if(wins.length)return wins;
    if(defend.length)return defend;
    rows.sort((a,b)=>b[1]-a[1]);
    return rows.slice(0,limit).map(a=>a[0]);
  }
  function estimate(p) {
    let value=0;
    for(const {list} of windows){
      let black=0,white=0,empty=-1;
      for(const q of list){
        if(p.b[q]===1)black++;
        else if(p.b[q]===2)white++;
        else empty=q;
        if(black&&white)break;
      }
      if(black&&white||!black&&!white)continue;
      const count=black||white;
      let v=attack[count];
      if(count===n-1&&(!gravity||p.b[empty+w]!==0))v*=2.6;
      value+=black?v:-v;
    }
    return value;
  }
  const measure=p=>score(p,86*Math.tanh(estimate(p)/(g.length>100?460:90)));
  function think(p,{ms=270}={}) {
    const result=variations({
      root:p,ms,depth:gravity?9:g.d===4?5:4,
      options:(r,d)=>ranked(r,d?gravity?7:9:18),
      play,terminal:(r,d)=>r.win===null?null:r.win===0?0:(r.turn===r.win?1:-1)*(100000-d),
      evaluate:r=>sign(r.turn)*estimate(r),key:r=>r.b.join('')+r.turn
    });
    if(!result.rows.length)result.rows=ranked(p,1).map(action=>({action,value:0}));
    return result;
  }
  function explain(p,q) {
    if(judge(p,q)==='five')return n+'つを一直線にそろえる決め手です。';
    if(judge({...p,turn:3-p.turn},q)==='five')return '相手が次にそろえる場所を先にふさぎます。';
    const next=play(p,q);
    if(!next)return '';
    const threats=actions({...next,turn:p.turn}).filter(i=>judge({...next,turn:p.turn},i)==='five');
    if(threats.length>1)return notation(threats[0])+' と '+notation(threats[1])+' の二つを同時に狙います。';
    if(threats.length)return notation(threats[0])+' に次の決め手を作ります。';
    return gravity?'次に上の段へ置いた時、相手の斜めの列を助けないか確認しましょう。':
      g.d>1?'同じ階だけでなく、上下と階をまたぐ斜めの線も数えましょう。':
      '相手の石を含まない五つの並びを縦・横・斜めにいくつ作れるかが目安です。';
  }
  const model={initial,play,actions,think,label,measure,explain,notation,judge,path,geometry:g,
    rejected:(p,q)=>{const s=denied[judge(p,q)];return s?'黒の禁じ手「'+s+'」です。別の場所に置きましょう。':'';},
    method:'相手に遮られていない列と、次の一手でそろう場所を重視。'
  };
  cached.set(slug,model);
  return model;
}
