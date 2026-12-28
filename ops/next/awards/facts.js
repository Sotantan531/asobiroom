// Adapters for the existing record books. They deliberately read numeric
// results only. Do not copy names, move lists, invites or room credentials.
import {curriculum,samples} from './goals.js';
const natural=(n,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export const slug=id=>id==='sector-01'?'sector-09':id;
export const release=id=>id==='sector-09'?'sector-01':id;
const merge=(out,row)=>{
  for(const [key,value] of Object.entries(row))if(natural(value))
    out[key]=Math.max(value,out[key]??0);
  return out;
};
function table(store,id) {
  const rows=store('asobiroom.dev.table.'+id+'.study.v1');
  const stats={};
  if(rows?.v===1&&Array.isArray(rows.items)&&rows.items.length<=24)
    for(const row of rows.items){
      if(row?.mode!=='cpu'||!natural(row.level,2)||!natural(row.winner,2)||
        !Array.isArray(row.moves)||!row.moves.length||row.moves.length>1500)continue;
      merge(stats,{finished:1,victory:+(row.winner===1),strength:row.winner===1?row.level+1:0});
    }
  return stats;
}
const cases={
  'sector-03':{escaped:'clear.03',card:'03.name',reel:'03.reel',mother:'03.mother'},
  'sector-04':{escaped:'clear.04',dark:'04.dark',records:'04.records',chapel:'04.chapel'},
  'sector-11':{escaped:'clear.11',bell:'11.bell',pipe:'11.pipe',reply:'11.reply'},
};
function episode(store,id,now){
  const stats={};
  for(const [name,key] of Object.entries(cases[id])){
    const e=store('asobiroom.sector.dev.v1.'+key);
    if(e?.v===1&&(e.at===null||(e.at>0&&natural(e.at,now))))stats[name]=1;
  }
  return stats;
}
function postOffice(store){
  const stats={};
  for(let n=1;n<=70;n++){
    const entry=store('asobiroom.island.dev.v1.airmail.v1.game.'+n);
    if(entry?.v!==1||entry.data?.played!==true)continue;
    stats.postmarks=(stats.postmarks||0)+1;
    const key=['stampa','stampb','stampc','stampd','stampe'][Math.floor((n-1)/16)];
    stats[key]=(stats[key]||0)|(1<<((n-1)%16));
    if(entry.data.won===true)stats.clear=1;
  }
  for(const z of [0,1,2])for(const mode of ['shore','gust','pair','today']){
    const entry=store('asobiroom.island.dev.v1.airmail.v1.stars.'+z+'.'+mode);
    if(entry?.v===1&&natural(entry.data,3)&&entry.data>0)merge(stats,{clear:1,mail:entry.data});
  }
  return stats;
}
export function prix(info) {
  if(!info||info.local!==true||info.completed!==true||info.spectator||info.retired!==0||
     !natural(info.players,4)||info.players<2||!Array.isArray(info.course)||![2,3,5].includes(info.course.length)||
     info.recorded!==info.course.length||!info.course.every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]{1,31}$/.test(id)))return {};
  return {players:info.players,team:+(info.team===true&&info.players===4),
    diversity:new Set(info.course).size,clear:1};
}
function tournaments(store) {
  const saved=store('asobiroom.grand-prix.archive.v1');
  const stats={};
  if(saved?.version===1&&Array.isArray(saved.games)&&saved.games.length<=10)
    for(const g of saved.games){
      if(g?.version!==1||!Array.isArray(g.names)||!Array.isArray(g.course)||!Array.isArray(g.turns)||
         g.turns.length<g.names.length*g.course.length||g.turns.length>24||
         !g.turns.every(t=>t&&Object.hasOwn(t,'score')&&!t.retired))continue;
      const count=g.names.length;
      let recorded=0;
      for(let i=0;i<g.course.length;i++)if(g.turns.slice(i*count,(i+1)*count).some(t=>Number.isSafeInteger(t.score)))recorded++;
      merge(stats,prix({local:true,completed:true,retired:0,players:count,team:g.team,course:g.course,recorded}));
    }
  return stats;
}
export function validResult(x,now){
  return plain(x)&&typeof x.mode==='string'&&/^[a-z][a-z0-9-]{0,45}$/.test(x.mode)&&
    natural(x.at,now)&&x.at>0&&Number.isSafeInteger(x.score)&&Math.abs(x.score)<=1e10&&
    typeof x.won==='boolean'&&typeof x.highlight==='boolean';
}
export function outcome(id,item) {
  const {score:n,mode:m}=item,w=+item.won,h=+item.highlight;
  if(curriculum.includes(id)){
    if(m==='cpu')return {finished:1,victory:w,...(w&&natural(item.difficulty,3)&&item.difficulty?{strength:item.difficulty}:{})};
    if(m==='online')return {online:1,duel:w};
    return {};
  }
  switch(id) {
    case 'life-jackpot':
      if(m==='life'&&w)return {life:1};
      if(m==='harbor'&&w)return {harbor:1,harborscore:n};
      break;
    case 'baseball-jackpot':
      if(m==='career')return {career:1,hits:n};
      if(m==='pennant')return {pennant:1,hero:h,champion:w,cup:n};
      break;
    case 'dungeon-jackpot':
      if(m==='dungeon')return {classic:n};
      if(m==='abyss')return {tower:1,escape:w,spirits:w*h,glory:n};
      break;
    case 'sky-stack':
      if(/^sky-site-(?:[0-9]|1[0-7])$/.test(m))return {site:1,built:w,perfect:w*h};
      break;
    case 'five-bomber':
      if(/^rail-(?:today|cup|race|crew|stop|local)$/.test(m))return {rail:1,tickets:w,full:w*h};
      break;
    case 'trick-shot':
      if(/^time-\d+$/.test(m)&&w)return {clock:1,single:h};
      if(/^studio-ring-\d+$/.test(m)&&natural(n,1000))return {ring:w,full:+(n===1000),aim:n};
      break;
    case 'croon':
      if(/^clock-star-(?:[1-9]|1[0-2])$/.test(m))return {chart:1,stars:w,full:w*h};
      break;
    case 'gymkhana':
      if(m==='endless')return {combo:h};
      if(/^wharf-track-\d+$/.test(m))return {coast:1,stars:w,full:w*h};
      break;
    case 'steel-ball':
      if(/^forge-line-\d+$/.test(m))return {line:1,hits:w,finish:w*h};
      break;
    case 'treasure-rail':
      if(m==='classic')return {classic:w};
      if(m==='express'||m==='daily')return {express:1,goal:w,perfect:h};
      break;
    case 'kanji-travelers':
      if(m==='traveler-route'&&w&&natural(n,14000)&&n>=10000)return {route:1,voyage:n,exact:h};
      if(/^traveler-[a-z0-9-]+-\d+$/.test(m))return {crew:w};
      break;
    case 'medal-pusher':
      if(m==='park-tally')return {park:1,chain:h,jackpot:w,count:n};
      if(/^parade-(?:cup|crew)$/.test(m)&&natural(n,5000))return {light:n};
      break;
    case 'sector-03':
    case 'sector-04':
    case 'sector-11':
      if(w&&/^(?:shutter|broadcast|relay|survey|switches)-/.test(m))return {escaped:1};
  }
  return {};
}
export function fromBook(read,id,now=Date.now()){
  const d=read('asobiroom:next:v1:'+id);
  const summary=Object.hasOwn(cases,id)?episode(read,id,now):
    id==='grand-prix'?tournaments(read):id==='asobi-island'?postOffice(read):
    curriculum.includes(id)?table(read,id):{};
  if(d?.v!==1||!natural(d.n)||!natural(d.wins,d.n)||!Array.isArray(d.history)||!plain(d.best)||
     !plain(d.months)||!plain(d.badges)||d.history.length>Math.min(48,d.n))return summary;
  const unique=new Set();
  for(const x of d.history.concat(Object.values(d.best))){
    if(!validResult(x,now))continue;
    const data=outcome(id,x);
    merge(summary,data);
    if(Object.keys(data).length&&x.won)summary.clear=1;
    if(!samples.includes(id)&&curriculum.includes(id)&&x.mode==='puzzle'&&x.won&&x.score===1&&
      typeof x.id==='string'&&/^task-\d{1,2}$/.test(x.id)){
      const index=Number(x.id.slice(5));
      if(index>=32)continue;
      unique.add(index);
      const half=index<16?'lower':'upper';
      summary[half]=(summary[half]||0)|(1<<(index%16));
    }
  }
  if(unique.size)summary.study=unique.size;
  return summary;
}
