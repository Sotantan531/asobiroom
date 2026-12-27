// Offline generator. Every exercise starts from a legal history and has
// one shortest solution under the stated objective. A forced two-turn
// assault is certified against every defender reply, not a CPU heuristic.
// node ops/next/table-labs/tactic-maker.mjs > ops/next/table-labs/tactic-book.js
import {checkers} from './checkers.js';
import {kingdom} from './kingdom.js';
import {diamond} from './diamond.js';
import {marble} from './marble.js';
import {labyrinth} from './labyrinth.js';
import {gravity} from './gravity.js';
const games={checkers,kingdom,diamond,marble,labyrinth,gravity};
let seed=19018343;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=list=>list[Math.floor(random()*list.length)];
const best=(list,f)=>{
  let top=-Infinity,item=null;
  for(const q of list){
    const v=f(q);
    if(v>top){top=v;item=q;}
  }
  return item;
};
const bank={},wins={};
const target=24;

function jumpCaptures(p,list=[],prefix=[]){
  for(const q of checkers.actions(p)){
    if(!checkers.capture(...q))continue;
    const t=checkers.play(p,q),next=[...prefix,q];
    if(t.chain>=0)jumpCaptures(t,list,next);
    else list.push(next);
  }
  return list;
}
function strike(p) {
  return kingdom.actions(p).filter(([,to])=>Math.abs(p.b[to])===4);
}
function assault(p,list) {
  const direct=strike(p);
  if(direct.length)return direct.length===1?[direct[0]]:null;
  let solution;
  for(const q of list){
    const t=kingdom.play(p,q);
    if(t.win||!kingdom.actions(t,p.turn).some(([,j])=>Math.abs(t.b[j])===4))continue;
    let reply;
    for(const m of kingdom.actions(t)){
      const u=kingdom.play(t,m);
      const winning=strike(u);
      if(!winning.length){reply=null;break;}
      if(!reply||u.taken)reply=[q,m,winning[0]];
    }
    if(reply){
      if(solution)return null;
      solution=reply;
    }
  }
  return solution;
}
function differentPaths(p,goal,left){
  if(!left)return p.last[1]===goal?1:0;
  if(p.chain<0)return 0;
  let n=0;
  for(const q of diamond.actions(p)){
    if(q[1]===diamond.end)continue;
    n+=differentPaths(diamond.play(p,q),goal,left-1);
    if(n>1)break;
  }
  return n;
}
function route(p){
  const list=diamond.reachable(p).filter(({sequence,gain})=>gain>=4&&sequence.length>=2&&sequence.length<=5);
  for(const {action,sequence,pos} of list.sort((a,b)=>b.gain-a.gain)){
    const goal=pos.trail.at(-1);
    let n=0;
    for(const q of diamond.actions(p)){
      if(q[0]!==action[0])continue;
      const t=diamond.play(p,q);
      n+=differentPaths(t,goal,sequence.length-1);
      if(n>1)break;
    }
    if(n===1)return sequence;
  }
}
function barriers(p,list) {
  const ranked=[];
  for(const q of list){
    if(q<81)continue;
    const child=labyrinth.play(p,q);
    if(child.length[p.turn]!==p.length[p.turn])continue;
    const gain=child.length[3-p.turn]-p.length[3-p.turn];
    if(gain>=2)ranked.push({q,gain});
  }
  ranked.sort((a,b)=>b.gain-a.gain);
  if(!ranked.length||ranked[1]?.gain===ranked[0].gain)return null;
  return ranked[0];
}
function tactical(name,p,list,put){
  if(name==='checkers'&&p.chain<0&&list.length>1){
    const paths=jumpCaptures(p).sort((a,b)=>b.length-a.length);
    const proof=paths[0];
    if(proof&&proof.length>=2&&paths[1]?.length<proof.length)put({proof},proof.length===2?12:20);
  }else if(name==='kingdom'&&p.ply>4){
    const proof=assault(p,list);
    if(proof)put({proof},proof.length===1?10:14);
  }else if(name==='diamond'&&p.chain<0&&p.ply>=5){
    const proof=route(p);
    if(proof)put({proof},proof.length===2?9:16);
  }else if(name==='marble'){
    const out=list.filter(q=>marble.line(p,q).off);
    const double=list.filter(q=>marble.line(p,q).opp.length===2);
    if(out.length===1)put({proof:out,off:true},16,'off');
    if(double.length===1&&!marble.line(p,double[0]).off)put({proof:double,off:false},8,'double');
  }else if(name==='labyrinth'&&p.walls.length>=3){
    const move=barriers(p,list);
    if(move)put({proof:[move.q],gain:move.gain},24,'route');
  }else if(name==='gravity'&&p.ply>=4&&p.norm>=3){
    for(const norm of [0,15]){
      const answers=list.filter(q=>gravity.load(p,...q)===norm);
      if(answers.length===1)put({proof:answers,norm},norm?8:16,String(norm));
    }
  }
}
function progress(name,p,list){
  if(name==='kingdom')return best(list,([a,b])=>Math.abs(p.b[b])*1.3+(p.turn===1?a-b:b-a)*.11+random()*4);
  if(name==='diamond'){
    const options=diamond.reachable(p);
    const row=best(options,({pos,gain,sequence})=>gain-.18*sequence.length+
      (pos.home[p.turn]-p.home[p.turn])*2+random()*1.3);
    return row.action;
  }
  if(name==='marble')return best(list,q=>{
    const {opp,off}=marble.line(p,q),u=marble.cells[q[0]],v=marble.cells[q[1]];
    return (off?12:0)+opp.length*1.9+(p.turn===1?1:-1)*(v[1]-u[1])*.42+
      Math.sign(Math.abs(u[0])-Math.abs(v[0]))*.22+random()*1.61;
  });
  if(name==='gravity'){
    const safe=list.filter(m=>gravity.load(p,...m)<=15);
    return pick(safe.length&&random()<.966?safe:list);
  }
  if(name==='labyrinth'&&random()<.43){
    return best(list.filter(q=>q<81),q=>-labyrinth.play(p,q).length[p.turn]+random()*1.2);
  }
  return pick(list);
}

for(const [name,game] of Object.entries(games)){
  const rows=[],snaps=new Set(),counts={};
  let last=-1;
  for(let i=0;i<2200&&(rows.length<target||!wins[name]);i++){
    let p=game.initial();
    const history=[];
    while(p.win===null&&history.length<174){
      const list=game.actions(p);
      if(!list.length)break;
      if(rows.length<target&&history.length<93&&i!==last){
        tactical(name,p,list,(item,cap,kind=String(item.proof.length))=>{
          const key=JSON.stringify([p.b,p.turn,p.at]);
          if(rows.length>=target||(counts[kind]||0)>=cap||snaps.has(key)||i===last)return;
          rows.push({...item,moves:history.slice()});snaps.add(key);last=i;
          counts[kind]=(counts[kind]||0)+1;
        });
      }
      const q=progress(name,p,list);
      if(!q&&q!==0)break;
      const t=game.play(p,q);
      if(!t)throw Error('illegal '+name+' '+JSON.stringify(q));
      history.push(q);p=t;
    }
    if(p.win!==null&&(!wins[name]||history.length<wins[name].length))wins[name]=history;
    if(i%100===99)console.error('progress',name,i+1,rows.length,counts);
  }
  console.error(name,rows.length,counts,wins[name]?.length);
  if(rows.length<target||!wins[name])throw Error('Insufficient examples for '+name);
  bank[name]=rows.sort((a,b)=>a.proof.length-b.proof.length||a.moves.length-b.moves.length);
}
if(process.argv.includes('--examples')){
  console.log('// Integration-test lines. Generated by tactic-maker.mjs --examples');
  console.log('export const completed='+JSON.stringify(wins)+';');
  process.exit(0);
}
console.log('// Generated by tactic-maker.mjs. Each starting position is replayed from the initial setup.');
console.log('export const tactics={');
for(const [name,rows] of Object.entries(bank))console.log('  '+name+':['+'\n'+rows.map(row=>'    '+JSON.stringify(row)).join(',\n')+'\n  ],');
console.log('};');
