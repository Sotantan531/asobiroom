import {arsenal,int,parks,venue,atMonth,windFor} from './mound.js?v=stadium1228a';
import {settingsFor} from '../../homerun/atbat.js?v=stadium1228a';

export const games={
  yard:['飛距離ダービー','7球','m','球場別の月間リーグ。7球種を1度ずつ打ち、本塁打の最長飛距離を競います。'],
  rush:['200 km/h 挑戦','5球','塁打','超速ストレートだけの5球。単打は1、二塁打は2、本塁打は4。合計塁打を伸ばそう。'],
  clutch:['9回裏、満塁','最大10球','点','2アウト、3点差。塁打分だけ全走者が進みます。ボールは見送り、3ストライクかアウトになる前に4点以上で逆転。'],
  rookie:['選手育成','5球','塁打','新人から始める全11試合。初達成で成長ポイントを獲得。ミートとパワーに振り分けよう。'],
  lab:['打撃研究室','3球','回','球種、コース、速さ、風を指定。同じ球を3回試せます。成績やランキングには残りません。'],
  battle:['投手 vs 打者','2人','塁打','1球ずつ攻守交代。投手は球種、球速、コースを指定。各3打席の合計塁打で勝負。投手には相手の打球を追って再現します。'],
};
const solid=r=>!!r.bases;
export const tour=[
  ['プロ初安打','安打を1本',0,solid,1],
  ['遅球に強く','チェンジアップで安打',0,r=>r.kind===5&&solid(r),1],
  ['積極打法','打球初速120 km/h以上の安打',1,r=>solid(r)&&r.speed>=120,1],
  ['右へ、左へ','逆方向へ安打',0,r=>solid(r)&&r.hand*r.x>2,1],
  ['チャンスメーカー','安打を3本',2,solid,3],
  ['勝負強さ','1打席で二塁打以上',1,r=>r.bases>=2,1],
  ['角度をつくる','打ち出し角20〜35°の安打',0,r=>solid(r)&&r.angle>=20&&r.angle<=35,1],
  ['ギャップを抜け','飛距離95m以上の安打',2,r=>solid(r)&&r.distance>=95,1],
  ['初アーチ','本塁打を1本',1,r=>r.bases===4,1],
  ['クリーンアップ','本塁打を2本',0,r=>r.bases===4,2],
  ['最終決戦','5打席で合計8塁打',2,r=>r.bases,8],
];
export const grade=level=>'EDCBAS'[level];
export function careerName(count){
  return ['ルーキー','一軍登録','レギュラー','主砲','本塁打王'][count===11?4:count>=8?3:count>=5?2:count>=2?1:0];
}
export const bookKey='asobiroom:next:nightLeague:v1';
const empty=()=>({v:1,clears:0,meet:0,power:0,month:0,marks:[0,0,0],distances:[0,0,0],rush:0,clutch:0,taps:false});
export function decode(raw){
  if(raw===null)return empty();
  const m=JSON.parse(raw);
  const valid=a=>Array.isArray(a)&&a.length===3&&a.every(x=>int(x,0,300));
  if(m?.v!==1||!int(m.clears,0,tour.length)||!int(m.meet,0,5)||!int(m.power,0,5)||m.meet+m.power>m.clears||
    !int(m.month,0,999912)||!valid(m.marks)||!valid(m.distances)||!int(m.rush,0,20)||!int(m.clutch,0,7)||
    typeof m.taps!=='boolean')throw Error('Unsupported player data');
  return m;
}
export function points(m){return Math.min(m.clears,10)-m.meet-m.power}
export class Card{
  constructor(){
    try{this.v=decode(localStorage.getItem(bookKey))}
    catch{this.v=empty();this.locked=true}
  }
  edit(fn){
    if(!this.locked){
      try{
        const raw=localStorage.getItem(bookKey),next=decode(raw);
        if(fn(next)!==false){
          const encoded=JSON.stringify(next);
          decode(encoded);
          if(localStorage.getItem(bookKey)!==raw)throw Error('Concurrent update');
          localStorage.setItem(bookKey,encoded);
        }
        this.v=next;return;
      }catch{this.locked=true}
    }
    fn(this.v);
  }
  train(key){
    if(key==='meet'||key==='power')this.edit(m=>{
      if(points(m)>0&&m[key]<5)m[key]++;
    });
  }
  save(round){
    const {name,node,score,park,won,monthly,seed}=round;
    if(!['yard','clutch','rush','rookie'].includes(name))return;
    this.edit(m=>{
      if(name==='rookie'){
        if(won&&m.clears===node)m.clears++;
      }else if(name==='yard'){
        if(!monthly)return false;
        m.distances[park]=Math.max(m.distances[park],score);
        if(seed>m.month){m.month=seed;m.marks=[0,0,0]}
        if(seed===m.month)m.marks[park]=Math.max(m.marks[park],score);
      }else m[name]=Math.max(m[name],score);
    });
  }
}
export function incoming(next){
  const d=next?.challenge?.();
  if(!d||d.better!=='high'||!int(d.seed,1,2147483647)||d.params?.v!==1)return;
  const park=d.params.park;
  if(!int(park,0,2))return;
  const name=d.mode==='yard-'+parks[park]?'yard':d.mode==='rush'?'rush':d.mode==='clutch'?'clutch':null;
  if(!name||!int(d.score,0,{yard:300,rush:20,clutch:7}[name]))return;
  return {name,park,seed:d.seed,target:d.score};
}
export function config(v,state){
  const {name,park,node,seed,target}=state;
  if(!Object.hasOwn(games,name)||!int(park,0,2)||!int(seed,1,2147483647))throw RangeError('game');
  const cfg={name,park,seed,target,meet:5,power:5};
  if(name==='rookie'){
    if(!int(node,0,Math.min(tour.length-1,v.clears)))throw RangeError('tour');
    Object.assign(cfg,{node,park:tour[node][2],meet:v.meet,power:v.power,seed:270000+node});
  }
  if(name==='battle')cfg.park=2;
  if(name==='lab'){
    const {kind,speed,dx,dy,cross,carry,rate}=state.test;
    if(!int(kind,0,6)||!int(speed,arsenal[kind][1],arsenal[kind][2])||
      !int(dx,-54,54)||!int(dy,42,161)||!int(cross,-9,9)||!int(carry,-9,9)||![.4,.7,1].includes(rate))throw RangeError('clinic');
    Object.assign(cfg,{kind,speed,dx,dy,cross,carry,rate});
  }
  return cfg;
}
export function singleRound(){
  return 1+Math.floor(Math.random()*2147483646);
}
export function fresh(name,park,v){
  return {name,park,node:Math.min(tour.length-1,v.clears),seed:name==='yard'?atMonth():singleRound(),
    test:{kind:0,speed:150,dx:0,dy:100,cross:0,carry:0,rate:.7}};
}
export function windLine(w){
  return [(w.x<0?'左':'右')+Math.abs(w.x)+'m/s',(w.z<0?'追':'向')+'風'+Math.abs(w.z)+'m/s']
    .filter((_,i)=>i?w.z:w.x).join('・')||'無風';
}
function moveRunners(base,hit){
  let runs=0,next=0;
  // Bit zero records a runner on first. Run one ordinary base advancement
  // for every base of a hit, including the batter circling all four bases.
  for(let b=0;b<4;b++)if(!b||(base&(1<<(b-1)))){
    const dest=b+hit;
    if(dest>=4)runs++;else next|=1<<(dest-1);
  }
  return {next,runs};
}
export class Inning{
  constructor(){this.runners=7;this.runs=this.strikes=this.balls=0;this.out=false}
  take(pitch,row){
    let label=row.label,advance=row.bases;
    if(row.timing===null&&!pitch.inZone){
      label='ボール';
      if(++this.balls===4){
        label='四球';
        let i=0;
        while(this.runners&(1<<i))i++;
        if(i===3)this.runs++;else this.runners|=1<<i;
        this.strikes=this.balls=0;
      }
    }else if(row.foul){
      this.strikes=Math.min(2,this.strikes+1);label='ファウル';
    }else if(row.miss){
      label=row.timing===null?'見逃し':'空振り';
      if(++this.strikes===3){this.out=true;label='三振'}
    }else if(!advance)this.out=true;
    else{
      const {next,runs}=moveRunners(this.runners,advance);
      this.runners=next;this.runs+=runs;
      this.strikes=this.balls=0;
    }
    return label;
  }
  get over(){return this.out||this.runs>=4}
}
export function summarize(pitch,f,hand){
  const bases=(f.foul||f.miss||f.out||f.verdict?.out)?0:f.hr?4:f.verdict?.bases||0;
  const label=f.foul?'ファウル':f.miss?(f.timing===null?'見送り':'空振り'):f.verdict?.label||(f.hr?'ホームラン':'アウト');
  return {kind:pitch.kind,speed:Math.round(f.speed||0),timing:f.timing??null,hand,bases,label,
    offset:Number.isFinite(f.offset)?Math.round(f.offset*1000):null,
    angle:Number.isFinite(f.angle)?Math.round(f.angle):null,miss:!!f.miss,foul:!!f.foul,spin:f.spin||null,
    x:f.livePlay?.point?.x??f.pos?.x??0,z:f.livePlay?.point?.z??f.pos?.z??0,distance:Math.round(f.distance||0),deck:f.stadiumHit||null,domeHit:!!f.domeHit};
}
export class Series{
  constructor(cfg,duel=null){
    Object.assign(this,cfg);
    this.monthly=this.name==='yard'&&this.seed===atMonth()&&this.target==null;
    this.wind=windFor(this);
    this.duel=duel;
    this.limit={yard:7,clutch:10,rush:5,lab:3,rookie:5,battle:6}[this.name];
    this.inning=this.name==='clutch'?new Inning():null;
    this.rows=[];
    this.goal=this.name==='rookie'?tour[this.node]:null;
    this.detail=games[this.name];
    this.label=this.name==='yard'?venue(this.park)+' 飛距離':this.name==='rookie'?this.goal[0]:this.detail[0];
    this.unit=this.detail[2];
  }
  ability(strong){return settingsFor(grade(this.meet),grade(this.power),strong)}
  get score(){
    if(this.duel)return this.total(this.duel.index);
    if(this.name==='yard')return Math.max(0,...this.rows.map(r=>r.bases===4?r.distance:0));
    if(this.inning)return this.inning.runs;
    if(this.name==='lab')return this.rows.filter(r=>!r.miss).length;
    return this.total();
  }
  total(player=-1){
    return this.rows.reduce((n,r,i)=>player<0||i%2===player?n+r.bases:n,0);
  }
  get done(){
    if(this.duel)return this.duel.count===6&&this.rows.length===6;
    return this.rows.length>=this.limit||this.inning?.over;
  }
  get progress(){return this.goal?this.rows.reduce((s,r)=>s+Number(this.goal[3](r)),0):0}
  get won(){
    if(this.target!=null)return this.score>this.target;
    if(this.duel)return this.score>this.total(1-this.duel.index);
    return this.goal?this.progress>=this.goal[4]:this.score>=({clutch:4,lab:2,rush:4,yard:1}[this.name]);
  }
  take(row,pitch){
    const i=this.rows.length;
    if(i!==pitch.index||this.done)return;
    if(this.inning)row.label=this.inning.take(pitch,row);
    this.rows.push(row);
    return row;
  }
  get data(){
    return {
      mode:this.name==='yard'?'yard-'+parks[this.park]:this.name==='rookie'?'rookie-'+this.node:this.name==='battle'?'plate-battle':this.name,
      label:this.label,score:this.score,unit:this.unit,won:this.won,seed:this.seed,
      highlight:this.rows.some((r,i)=>r.bases===4&&(!this.duel||this.duel.index===i%2)),
      params:{v:1,park:this.park},
    };
  }
}
