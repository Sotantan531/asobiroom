// Original compositions for DEV. Enumerate all legal replies at each check.
// node ops/next/table-labs/chess-maker.mjs > ops/next/table-labs/chess-book.js
import { Chess } from './chess-v1.js';
let seed=874271;
const rand=n=>Math.floor(n*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
const pick=a=>a[rand(a.length)];
const square=q=>'abcdefgh'[q&7]+(8-(q>>4));
const id=m=>square(m.from)+square(m.to)+(m.promotion||'');
function position(white){
  const defender=white?'b':'w',attacker=white?'w':'b';
  let file=rand(8),rank=pick([0,0,0,1,5,6,7]);
  const ch=new Chess();
  ch.clear();
  let occupied=new Set();
  const put=(f,r,color,type)=>{
    const key='abcdefgh'[f]+(8-r);
    if(f<0||f>7||r<0||r>7||type==='p'&&(r===0||r===7)||occupied.has(key))return false;
    occupied.add(key);
    return ch.put({type,color},key);
  };
  put(file,rank,defender,'k');
  for(let t=0;t<200;t++){
    const f=file+rand(7)-3,r=rank+rand(7)-3;
    if(Math.abs(file-f)<2&&Math.abs(rank-r)<2)continue;
    if(put(f,r,attacker,'k'))break;
  }
  for(const u of pick(['q','qr','bnr','rr','qn','qrb','rnb','rbpp','bnpq','qpp','rnbpp','rbb']))
    put(rand(8),rand(8),attacker,u);
  for(const u of pick(['pp','pnq','p','rpp','ppbb','bp','npp','rqp']))
    put(file+rand(5)-2,rank+rand(5)-2,defender,u);
  if(occupied.size<4||ch._isKingAttacked(defender)||ch._isKingAttacked(attacker))return null;
  return new Chess(ch.fen().replace(' w ',' '+attacker+' '));
}

function solve(ch,depth){
  const hits=[];
  for(const m of ch._moves()){
    ch._makeMove(m);
    if(ch.isCheck()){
      const answers=ch._moves();
      if(!answers.length)hits.push([id(m)]);
      else if(depth>1){
        let longest=[],win=true;
        for(const r of answers){
          ch._makeMove(r);
          const tail=solve(ch,depth-2);
          ch._undoMove();
          if(!tail){win=false;break;}
          if(tail.length>=longest.length)longest=[id(r),...tail];
        }
        if(win)hits.push([id(m),...longest]);
      }
    }
    ch._undoMove();
  }
  if(!hits.length)return null;
  hits.sort((a,b)=>a.length-b.length);
  return hits[0];
}
function unique(ch,depth){
  const first=solve(ch,depth);
  if(!first||first.length!==depth)return;
  for(const m of ch._moves()){
    if(id(m)===first[0])continue;
    ch._makeMove(m);
    if(ch.isCheck()){
      const replies=ch._moves();
      let possible=!replies.length||depth>1;
      for(const r of replies){
        if(!possible)break;
        ch._makeMove(r);
        possible=!!solve(ch,depth-2);
        ch._undoMove();
      }
      if(possible){ch._undoMove();return;}
    }
    ch._undoMove();
  }
  return first;
}
let used=new Map();
console.log('// Built locally with chess-maker.mjs. Consecutive checks only.');
console.log('export const patterns=[');
for(const [depth,count] of [[1,12],[3,12],[5,8]]){
  let found=0;
  for(let k=0;k<50000&&found<count;k++){
    const ch=position(found%2===0);
    if(!ch)continue;
    const proof=unique(ch,depth);
    if(!proof)continue;
    const type=ch.get(proof[0].slice(0,2)).type;
    const key=type+depth;
    if((used.get(key)||0)>=Math.ceil(count*.39))continue;
    console.log('  '+JSON.stringify({fen:ch.fen(),proof})+',');
    used.set(key,(used.get(key)||0)+1);
    found++;
  }
  console.error(depth,found);
}
console.log('];');
