// Offline composition of original tsume positions. Pass the local DEV
// shogi/rules.js path; generated data contains positions and moves only.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const rules = await import(pathToFileURL(resolve(process.argv[2])));
const { initial, legal, inCheck, base, apply, types, forced } = rules;
const depth=Number(process.argv[3]||1);
const limit=Number(process.argv[4]||12);
const code=m=>(m.from==null ? m.drop+'*' : String(m.from).padStart(2,'0'))+
  String(m.to).padStart(2,'0')+(m.promote?'+':'');
let seed=depth*777+2048;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>7)/33554432;
const pick=items=>items[Math.floor(rand()*items.length)];

function solve(st,plies,nodes) {
  if (++nodes.n>3500) throw stop;
  const checks=[];
  for(const m of legal(st)){
    const next=apply(st,m);
    if (!inCheck(next.b,-1))continue;
    const replies=legal(next);
    if(!replies.length){
      checks.push({path:[code(m)],extra:types.some(t=>next.h[0][t])});
    } else if(plies>1) {
      let best=null;
      for(const r of replies) {
        const answer=solve(apply(next,r),plies-2,nodes);
        if (!answer) { best=null; break; }
        if (!best || answer.path.length+2>best.path.length)
          best={path:[code(m),code(r),...answer.path],extra:answer.extra,ambiguous:answer.ambiguous};
      }
      if(best)checks.push(best);
    }
    if(checks.length>1 && checks.some(x=>x.path.length===1))break;
  }
  if(!checks.length)return null;
  checks.sort((a,b)=>a.path.length-b.path.length);
  return {...checks[0],ambiguous:checks[0].ambiguous||checks.length>1};
}
const stop=Symbol('stop');
function compose() {
  const s=initial();
  s.b.fill(null);
  Object.assign(s.h[1],{P:18,L:4,N:4,S:4,G:4,B:2,R:2});
  const k=pick([0,0,1,1,2,3,4,5,6,7,7,8,8]);
  s.b[k]={t:'K',s:-1};
  s.b[76]={t:'K',s:1};
  function place(t,side,away) {
    const row=away?pick([1,2,2,3,3,4]):pick([0,0,1,1,2,3]);
    const col=k+pick([-3,-2,-1,-1,0,0,1,1,2,3]);
    if(col<0 ||col>8 ||forced(t,row,side)||s.b[9*row+col]||!s.h[1][base(t)])return;
    if(t==='P'&&s.b.some((p,i)=>p?.t==='P'&&p.s===side&&i%9===col))return;
    s.b[9*row+col]={t,s:side};
    s.h[1][base(t)]--;
  }
  const hand=pick(['G','G','S','S','B','R','N','L','P']);
  s.h[0][hand]++;
  s.h[1][hand]--;
  const own=pick([2,2,3,3,4]);
  const enemy=pick([1,2,3,4,5]);
  for(let i=0;i<own;i++)place(pick(['R','B','G','S','N','N','L','P','P','+P','+B','+R']),1,true);
  for(let i=0;i<enemy;i++)place(pick(['P','P','P','S','N','L','L','G']),-1,false);
  if(inCheck(s.b,-1)||inCheck(s.b,1))return;
  return s;
}

const found=new Set();
for(let trial=0;found.size<limit && trial<100000;trial++){
  const s=compose();
  if(!s)continue;
  let answer;
  try { answer=solve(s,depth,{n:0}); } catch(e) { if(e===stop) continue;throw e; }
  if(!answer||answer.path.length!==depth||answer.extra||answer.ambiguous)continue;
  const key=answer.path.join(' ');
  if(found.has(key))continue;
  found.add(key);
  // Reconstruct the defender's full stock by subtracting the shown pieces.
  const board=s.b.flatMap((p,i)=>p?[[i,p.s,p.t]]:[]);
  const hand=types.find(t=>s.h[0][t]);
  console.log(JSON.stringify({board,hand,path:answer.path}));
}
if(found.size!==limit)throw Error('Not enough positions');
