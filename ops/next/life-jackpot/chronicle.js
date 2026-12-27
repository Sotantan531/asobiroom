// The town's choices use the real LIFE chapter outcome and savings.
// They never read, advance or replace the slot machine's draw streams.
export const ages=[5,11,16,19,21,24,26,28,30,31,32,34];
export const marks=['絆','仕事','街'];
export const districts=['家族の坂','波止場の工房','灯台広場'];
export const names={flat:'丘の社宅',shop:'桟橋の店付き住宅',house:'旧灯台守の家',sold:'手放した家'};
export const current=s=>s.history.at(-1)?.age??0;
export const pending=s=>!!s?.coast&&!s.complete&&current(s)===ages[s.coast.log.length];
export const fresh=()=>({v:1,light:[0,0,0],log:[],estate:'',income:0,returns:0,buddy:'',studio:'',sky:false,rotor:false});
export const has=(c,id)=>c.log.some(x=>x.id===id);
export const family=s=>s.married?'パートナー'+(s.children?'・子ども'+s.children+'人':''):'ひとり暮らし';
export const withPet=s=>s.coast?.cat?(s.family==='ひとり暮らし'?'港の猫と同居':s.family+'・港の猫'):s.family;
export const label=k=>k==='資産'||k==='年収'?'万円':'';
export const amount=n=>(n>0?'＋':'')+n.toLocaleString('ja-JP');
export const changes=diff=>Object.entries(diff).filter(([,d])=>d).map(([k,d])=>k+amount(d)+label(k));

function fork(s){
  const last=s.history.at(-1);
  const h={...last,changes:{...last.changes}};
  const c=s.coast;
  return {...s,stats:{...s.stats},history:[...s.history.slice(0,-1),h],
    coast:{...c,light:[...c.light],log:[...c.log]}};
}
function adjust(s,diff){
  const edits=s.history.at(-1).changes,applied={};
  for(const [key,n] of Object.entries(diff)){
    if(!Object.hasOwn(s.stats,key)||!Number.isSafeInteger(n))throw Error('Unknown stat');
    const cap=['健康','幸福度'].includes(key)?100:1e8;
    const value=s.stats[key];
    const delta=Math.min(cap,Math.max(0,value+n))-value;
    if(!delta)continue;
    applied[key]=delta;
    s.stats[key]+=delta;
    edits[key]=(edits[key]||0)+delta;
    if(!edits[key])delete edits[key];
  }
  return applied;
}

// Called exactly once, between the existing draw and its checkpoint.
// A resumed animation reads the saved receipt instead of charging it again.
export function advance(previous,result){
  if(!previous?.coast)return result;
  if(pending(previous)||result.history.length!==previous.history.length+1)throw Error('Resolve the harbor chapter first');
  const s=fork(result),c=s.coast,h=s.history.at(-1);
  const age=h.age;
  const income=c.income>0?c.income*(age-current(previous)):0;
  if(income){
    const earned=adjust(s,{資産:income}).資産||0;
    c.returns+=earned;
    h.coastIncome=earned;
  }
  if(c.training&&s.job===c.training&&!s.training&&age>=22&&!c.paid){
    c.paid=true;
    h.coastTraining=adjust(s,{年収:36,経験:3}).年収||0;
  }
  if(age>=22)s.family=withPet(s);
  if(h.level>=5||h.freeze>=7)c.sky=true;
  return s;
}

export function select(s,offers,id){
  if(!pending(s))return null;
  const offer=offers(s).rows.find(row=>row.id===id);
  if(!offer||offer.disabled)return null;
  const next=fork(s),c=next.coast;
  const edit=adjust(next,offer.diff);
  for(const [i,gain] of offer.light.entries())c.light[i]+=gain;
  if(offer.apply)offer.apply(next,c);
  const h=next.history.at(-1);
  const entry={age:h.age,id,title:offer.label,note:offer.note,light:offer.light,
    edit,day:offer.day,home:next.home,job:next.job,family:next.family,estate:c.estate,
    income:c.income,returns:c.returns,sky:c.sky,cat:!!c.cat,rotor:c.rotor,studio:c.studio,capsule:c.capsule};
  c.log.push(entry);
  return next;
}

// Only the small town state is needed to illustrate an old decision.
export function snapshot(c,count){
  const log=c.log.slice(0,count),p=log.at(-1)??{};
  return {...fresh(),...p,log,light:marks.map((_,k)=>log.reduce((n,m)=>n+m.light[k],0))};
}
export function credit(s){
  const h=s.history.at(-1);
  const hints=[];
  if(h?.coastIncome)hints.push('物件から＋'+h.coastIncome+'万円');
  if(h?.coastTraining)hints.push('研修を生かして年収＋'+h.coastTraining+'万円');
  return hints.join(' ・ ');
}
