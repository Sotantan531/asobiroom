// Aggregate only the local player's completed club score races and CPU
// matches. Coordinates, names, identity and another player's records stay out.
const fileKey='asobiroom.dev.darts.profile.v1';
const validCount=(v,max=1e7)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const newProfile=()=>({v:1,n:0,bull:0,triple:0,finish:0,doubles:0,visits:0,
  areas:Array(26).fill(0),ratings:[],best:{},voice:false,grip:true,hand:'right',vibrate:false});
let currentRaw=null,saveOK=true,profile=newProfile();
try {
  currentRaw=localStorage.getItem(fileKey);
  if(currentRaw!==null) {
    const parsed=JSON.parse(currentRaw);
    if(parsed?.v!==1 || !Array.isArray(parsed.areas) || parsed.areas.length!==26 ||
       !parsed.areas.every(n=>validCount(n)) || !Array.isArray(parsed.ratings) || parsed.ratings.length>12 ||
       !parsed.ratings.every(n=>validCount(n,1440)) ||
       !['n','bull','triple','finish','doubles','visits'].every(k=>validCount(parsed[k])) ||
       parsed.bull+parsed.triple>parsed.n || parsed.finish>parsed.doubles || parsed.doubles>parsed.n ||
       parsed.areas.reduce((a,b)=>a+b,0)!==parsed.n || parsed.areas[25]!==parsed.bull ||
       !parsed.best || typeof parsed.best!=='object' || Array.isArray(parsed.best) ||
       Object.values(parsed.best).some(v=>!validCount(v,1440))) throw Error();
    profile={...newProfile(),...parsed,hand:parsed.hand==='left'?'left':'right',
      grip:parsed.grip!==false,voice:parsed.voice===true,vibrate:parsed.vibrate===true};
  }
} catch {saveOK=false;}
function persist() {
  if(!saveOK) return;
  try {
    if(localStorage.getItem(fileKey)!==currentRaw) throw Error();
    const data=JSON.stringify(profile);
    localStorage.setItem(fileKey,data);
    currentRaw=data;
  } catch {saveOK=false;}
}
function percentages(hits) {
  const areas=Array(26).fill(0);
  let n=0,bull=0,triple=0,doubles=0,finish=0,points=0,missed=0;
  for(const sample of hits) {
    const h=sample.h;
    n++;
    if(!h.n) missed++;
    if(h.n===25) bull++;
    if(h.m===3) triple++;
    if(sample.checkout) {
      doubles++;
      if(sample.won) finish++;
    }
    points+=sample.net??pointsOf(h);
    areas[h.n]++;
  }
  return {areas,n,bull,triple,doubles,finish,points,missed};
}
function formTier() {
  if(!profile.ratings.length) return null;
  const ppr=profile.ratings.reduce((a,b)=>a+b,0)/(8*profile.ratings.length);
  return levels.reduce((index,entry,i)=>Math.abs(entry[2]-ppr)<Math.abs(levels[index][2]-ppr)?i:index,0);
}
function commitProfile(data,score) {
  if(['club-double','club-team','club-out','club-clock'].includes(rules.club)) return;
  for(const k of ['n','bull','triple','doubles','finish']) profile[k]+=data[k];
  data.areas.forEach((v,i)=>profile.areas[i]+=v);
  profile.visits++;
  if(rules.club==='club-count' && data.n===24)
    profile.ratings=[score,...profile.ratings].slice(0,12);
  persist();
}
const ratio=(n,d)=>d?(n*100/d).toFixed(1)+'%':'未測定';
function report(data,career=false) {
  const metrics=[
    ['投数',data.n],
    ['ブル率',ratio(data.bull,data.n)],
    ['トリプル率',ratio(data.triple,data.n)],
    ['フィニッシュ率',ratio(data.finish,data.doubles)],
  ];
  if(!career) metrics.push(['3投平均',data.n?(data.points*3/data.n).toFixed(1):'未測定'],['盤外',data.missed]);
  const top=Math.max(...data.areas,1);
  const bars=[...nums,25].map(n=>'<li title="'+(n===25?'BULL':n)+' · '+data.areas[n]+'投"><small>'+
    data.areas[n]+'</small><i style="--dart-bar:'+Math.round(data.areas[n]*100/top)+'%"></i><b>'+
    (n===25?'B':n)+'</b></li>').join('');
  return '<section class="dart-report"><dl>'+metrics.map(([title,value])=>'<div><dt>'+title+
    '</dt><dd>'+value+'</dd></div>').join('')+'</dl><p>フィニッシュ率は01で1投で上がれる場面の成功率（'+data.finish+' / '+data.doubles+'）。'+
    (career?'':'3投平均は01ではバーストを差し引き、他は盤面の素点で集計。')+
    '</p><h3>ナンバー別の命中数 · Bはブル</h3><ol>'+bars+'</ol></section>';
}
function stats(playerId=0) {
  const group=impacts.filter(p=>p.p===playerId);
  const last=group.at(-1);
  const model=last?.shot;
  const flight=model?'<p class="dart-release">直近　'+model.speed.toFixed(1)+' m/s　着弾角 '+model.angle.toFixed(1)+
    '°　飛行 '+Math.round(model.seconds*1000)+' ms'+
    (model.contacts.length?'　接触 '+model.contacts.map(v=>v.part).join('・'):'')+'</p>':'';
  let teams='';
  if(rules.club==='club-double') {
    teams='<p>'+[0,1].map(id=>{
      const list=group.filter(sample=>sample.member===id);
      const d=percentages(list);
      return teamName(playerId,id)+' · '+d.n+'投 / '+d.points+'点';
    }).join('　')+'</p>';
  }
  return flight+teams+report(percentages(group));
}
// A bounded memoized search through legal finishes, ranked by target size,
// preferred doubles and route length. Re-evaluate after every actual throw.
function route(total,left) {
  if(total<=0 || total>60*left || left<=0) return [];
  const candidates=[];
  for(const m of [1,2,3]) for(let n=20;n>=1;n--) {
    const prefer=[20,16,18,12,10,8,6,4,2].indexOf(n);
    const cost=m===1 ? 3+(20-n)*.011 : m===3 ? 8+(20-n)*.05 : 6+(prefer<0?1.1:prefer*.1);
    candidates.push({n,m,key:['','S','D','T'][m]+n,v:n*m,cost});
  }
  candidates.push({n:25,m:2,key:'DB',v:50,cost:10},{n:25,m:1,key:'SB',v:50,cost:6.9});
  const answers=new Map();
  function best(remain,k) {
    const id=remain*4+k;
    if(answers.has(id)) return answers.get(id);
    let result=null;
    for(const hit of candidates) {
      const rest=remain-pointsOf(hit);
      if(rest<0 || rest>60*(k-1) || (rest===0 && !finishes(hit))) continue;
      const next=rest===0?{cost:0,list:[]}:k>1?best(rest,k-1):null;
      if(!next) continue;
      const cost=hit.cost+next.cost;
      if(!result || cost<result.cost) result={cost,list:[hit,...next.list]};
    }
    answers.set(id,result);
    return result;
  }
  return best(total,left)?.list||[];
}
