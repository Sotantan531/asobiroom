import {dice,cap,teams} from './clubs.js';
import {trajectory,field,hands} from './flight.js';
export const bats=['ミート','強振','流し打ち'];
export const pitches=['直球','スライダー','フォーク'];
export const titles={miss:'三振',fly:'フライアウト',ground:'ゴロアウト',double:'併殺',
  sacrifice:'犠牲フライ',one:'ヒット',two:'二塁打',three:'三塁打',hr:'ホームラン'};
const classify={
  // Positive when the hitter selected a tactic effective against the pitch.
  0:[1,-4,5],1:[6,0,-6],2:[-4,5,0]
};
export const description=['フォークを捉えやすい','直球に強く、打球が上がる','曲がる球に合わせる'];
export const arsenal=['流し打ちを差し込む','ミートを外す','強振を空振りさせる'];
const runners=m=>m.bases.map(x=>x===null?null:x.name);
export const attacks=m=>m.half%2;
export const score=m=>m.innings.map(row=>row.reduce((a,b)=>a+b,0));
export const over=m=>m.winner!==null;
export const frame=m=>m.half>=8?'飛距離決戦':(1+(m.half>>1))+'回'+(m.half%2?'裏':'表');
export const expected=call=>{const a=call.slice(-6);return [0,1,2].map(n=>a.reduce((k,v)=>k+Number(v===n),0));};
const pace=a=>a.value[2]+(a.talent==='wind'?12:0);
export function ballpark(seed,round,away,home){
  const rand=dice(seed,55,round,away.id,home.id);
  return {seed,round,teams:[away,home],half:0,bases:[null,null,null],outs:0,limit:0,
    innings:[[0],[0]],hits:[0,0],hr:[0,0],record:[],next:[0,0],winner:null,
    relay:[],wind:[Math.round(rand()*8-4),Math.round(rand()*8-4)],calls:[[[],[]],[[],[]]],
    used:[[],[]],matchId:away.id*9+home.id};
}
function strategy(rand,member,other,batter){
  const attempts=expected(other);
  const weight=[1,1,1];
  if(batter){
    weight[0]+=member.value[0]/80;
    weight[1]+=member.value[1]/78;
    weight[2]+=member.value[2]/82;
  }else weight[{fire:0,craft:1,sink:2}[member.talent]??0]+=1.34;
  for(let i=0;i<3;i++)weight[(i+1)%3]+=attempts[i]*.33;
  let n=rand()*weight.reduce((a,b)=>a+b);
  for(let i=0;i<3;i++)if((n-=weight[i])<0)return i;
  return 2;
}
export function context(m){
  const a=attacks(m),club=m.teams[a],d=1-a,defense=m.teams[d];
  const slot=m.next[a]%9;
  const hitter=club.members[club.starters[club.order[slot]]];
  const mound=defense.members[defense.starters[0]];
  const rand=dice(m.seed,70,m.matchId,m.round,m.record.length);
  const attack=strategy(rand,hitter,m.calls[d][1],true);
  const pitch=strategy(rand,mound,m.calls[a][0],false);
  const arm=Math.max(10,mound.value[3]-Math.max(0,mound.fatigue-42)*.31);
  const kmh=Math.round(cap(120+arm*.326+(rand()-.5)*5+(mound.talent==='fire'?5:0),118,164));
  return {a,d,club,defense,slot,hitter,mound,rand,attack,pitch,kmh,arm};
}
export function delivery(c,pitch){
  const speed=c.kmh-[0,13,18][pitch];
  return {speed,interval:Math.round(151000/speed),pitch};
}

function simulate(m,c,action,timing){
  const {hitter,mound,rand,arm,a,d,defense}=c;
  const atBat=a===0;
  const strike=atBat?action:c.attack,pitch=atBat?c.pitch:action;
  const {speed}=delivery(c,pitch);
  const [bat,power,,,,luck]=hitter.value;
  const tally=score(m);
  const late=hitter.talent==='late'&&tally[a]<tally[d];
  const driving=hitter.talent==='clutch'&&m.bases.slice(1).some(Boolean);
  const lead=hitter.talent==='dawn'&&!m.outs;
  const touch=bat+(late?8:0)+(lead?9:0);
  const force=power+(driving?13:0)+(late?8:0);
  const special=pitch===1&&mound.talent==='craft'?11:pitch===2&&mound.talent==='sink'?10:0;
  const tricky=arm*.67+mound.value[4]*.33+special;
  const repeat=m.calls[d][1].at(-1)===pitch?(m.calls[d][1].at(-2)===pitch?12:5):0;
  const seen=m.calls[a][0].at(-1)===strike?(m.calls[a][0].at(-2)===strike?10:4):0;
  const read=classify[strike][pitch]+repeat-seen;
  const control=(touch-tricky)*.5+read;
  const error=timing===null?Math.round((rand()+rand()-1)*118):timing;
  const centered=cap((92-Math.abs(error)+[9,-9,3][strike]+control*.57)/92,0,1);
  const precision=centered>.908&&Math.abs(error)<=17;
  const details={strike,pitch,speed,error,precision,read,late,lead,driving,manual:timing!==null};
  if(centered<.145||Math.abs(error)>110)return {...details,ruling:{kind:'miss',bases:0,stop:.19}};
  const raw=rand()*2-1;
  const angle=cap(13+[0,12,-7][strike]+raw*(27-precision*4)+(1-centered)*9, -13,60);
  const direction=cap(error*.35+rand()*44-22+(strike===2?14:0),-39,39);
  const exit=cap(13.2+force*.187+touch*.052+centered*14.9+[0,4.6,-1.3][strike]
    +(rand()-.5)*7-(tricky-57)*.096+read*.28+(luck-50)*.038+(precision?1.7:0),14,51.8);
  const shot=trajectory(exit,angle,direction,m.wind);
  const fielders=defense.starters.map(idx=>defense.members[idx]);
  const ruling=field(shot,fielders,pace(hitter),m.outs<2&&!!m.bases[0]);
  if(ruling.kind==='fly'&&m.outs<2&&m.bases[2]&&ruling.toPlate>hands(pace(m.bases[2]),false)-.18)
    ruling.kind='sacrifice';
  return {...details,ruling,shot};
}

function advanceBases(m,play,c){
  const {a,hitter,mound}=c;
  const b=m.bases;
  const {kind,bases:n}=play.ruling;
  const crossed=[];
  if(kind!=='sacrifice')hitter.ab++;
  if(!n){
    if(kind==='miss')mound.k++;
    if(kind==='double'){b[0]=null;m.outs++;}
    if(kind==='sacrifice'){crossed.push(b[2]);b[2]=null;}
    m.outs++;
  }else{
    hitter.hits++;m.hits[a]++;
    if(n===4){hitter.hr++;m.hr[a]++;}
    for(let i=2;i>=-1;i--){
      const r=i>=0?b[i]:hitter;
      if(!r)continue;
      if(i>=0)b[i]=null;
      const ahead=i>=0&&i+n===2&&pace(r)>=79&&play.ruling.pickup>2.9;
      if(i+n>=3||ahead)crossed.push(r);
      else b[i+n]=r;
    }
  }
  for(const runner of crossed)runner.r++;
  hitter.rbi+=crossed.length;
  m.innings[a][m.half>>1]+=crossed.length;
  m.limit++;
  return crossed.map(x=>x.name);
}
function finished(m){
  const [top,bottom]=score(m);
  if(m.half>=5&&m.half%2&&bottom>top){m.winner=1;return;}
  if(m.outs<3&&m.limit<6)return;
  if(m.half>=4&&((m.half%2&&top!==bottom)||(!attacks(m)&&bottom>top))){
    m.winner=top>bottom?0:1;
    return;
  }
  m.half++;
  if(m.half<8)m.innings[attacks(m)][m.half>>1]=0;
  m.outs=m.half>=6?1:0;
  m.limit=0;
  m.bases=[null,null,null];
  if(m.half===6||m.half===7){
    const a=attacks(m),t=m.teams[a];
    m.bases[1]=t.members[t.starters[t.order[(m.next[a]+8)%9]]];
  }
}
function derby(m,play){
  // One measured flight per team, then closest timing and earlier hits.
  // A final all-equal tie goes to the visitor, who cannot walk off.
  m.relay.push({length:play.shot?Math.round(play.shot.distance*10):0,error:Math.abs(play.error)});
  if(m.half===8){m.half++;return;}
  const [a,b]=m.relay;
  const margin=a.length-b.length||b.error-a.error||m.hits[0]-m.hits[1];
  m.winner=margin>=0?0:1;
}
export function turn(m,action,timing=null){
  if(over(m)||!Number.isInteger(action)||action<0||action>2)return false;
  const c=context(m);
  if(timing!==null&&(c.a!==0||!Number.isInteger(timing)||Math.abs(timing)>180))return false;
  const play=simulate(m,c,action,timing);
  const {a,d,hitter,mound}=c;
  const previous={half:m.half,slot:c.slot,bases:runners(m),outs:m.outs,limit:m.limit,score:score(m),frame:frame(m),
    hitter:hitter.name,pitcher:mound.name,colors:m.teams.map(x=>teams[x.id][2]),numbers:[hitter.no,mound.no]};
  m.calls[a][0].push(play.strike);
  m.calls[d][1].push(play.pitch);
  if(!m.used[d].includes(mound.no))m.used[d].push(mound.no);
  if(m.half<8){
    mound.throws++;
    mound.fatigue=cap(mound.fatigue+4,0,100);
    plays(m,c,play);
  }else{play.crossed=[];derby(m,play);}
  m.next[a]++;
  const completed={...play,previous,score:score(m),end:m.winner,after:runners(m)};
  m.record.push(completed);
  return completed;
}
function plays(m,c,p){
  p.crossed=advanceBases(m,p,c);
  finished(m);
}
