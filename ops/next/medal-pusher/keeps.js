import {cup,int,month,verify,validate} from './signals.js';

export const key='asobiroom:next:medal-pusher:park:v1';
export const oldKey='asobiroom.medal-pusher.stats.v1';
export const groups=['駅前の広場','観覧車の丘','木馬通り','夜の港'];
// A per-game award must follow a real rail release. Menu time, a passive
// cascade, retries, recordings and the preview exhibit never grant awards.
export const badges=[
  ['ticket','入場券','回収した枚数','value',1,'枚'],
  ['bloom','四つ葉','連続で落とす','chain',4,'枚'],
  ['crown','金の冠','金を回収','gold',1,'枚'],
  ['signal','発車ベル','左右から各3枚以上発射','both',3,'枚'],
  ['train','一番列車','合計30枚を発射','fired',30,'枚'],
  ['comet','彗星','連続で落とす','chain',15,'枚'],
  ['drop','水晶のしずく','ボールを回収','balls',1,'個'],
  ['orbit','三つの惑星','ボールを全色回収','colours',3,'色'],
  ['cabin','空のゴンドラ','サテライト抽選を開始','wheels',3,'回'],
  ['hole','赤いトンネル','赤い穴に入れる','checks',1,'枚'],
  ['rain','銀の雨','盤面へ払い出し','paid',30,'枚'],
  ['sky','星の階段','1台で90枚分を回収','single',90,'枚'],
  ['horse','木馬','銀を回収','silver',60,'枚'],
  ['moon','月の軌道','ジャックポット抽選を開始','jpc',1,'回'],
  ['arch','大門','3か所の赤い穴に入れる','holes',3,'か所'],
  ['lucky','幸運の花火','スロットが当たる','wins',1,'回'],
  ['lamp','ガス灯','リーチを出す','reach',1,'回'],
  ['sun','太陽のメダル','ジャックポット300枚を当てる','major',1,'回'],
  ['light','灯台','目標角の±3度に合わせる','lit',1,'回'],
  ['balloon','気球','同じ区間で左右とも160点','pairs',1,'組'],
  ['sail','星の帆船','指定穴で加点','gates',3,'回'],
  ['flag','手旗','1回の遊びで左右とも160点','duet',6,'組'],
  ['anchor','錨','投入して最後まで遊ぶ','runs',3,'回'],
  ['castle','光の城','3,200点以上を取る','high',3200,'点']
];
export const levels=[
  [1,'広場の電飾'],[3,'パーク鉄道'],[6,'観覧車'],[10,'メリーゴーランド'],
  [14,'三日月の船'],[18,'夜のイルミネーション'],[24,'黄金の遊園地']
];
export const built=n=>levels.filter(row=>n>=row[0]).length;
const known=id=>badges.some(r=>r[0]===id);
const empty=()=>({
  v:1,coat:'original',rides:true,pulse:false,earned:{},best:null,
  stats:{left:0,right:0,silver:0,gold:0,chain:0,balls:0,colours:0,wheels:0,checks:0,holes:0,
    paid:0,single:0,jpc:0,wins:0,reach:0,major:0,lit:0,pairs:0,gates:0,duet:0,runs:0,high:0}
});
const bits=n=>(n&1)+(n>>1&1)+(n>>2&1);
export function measure(s,k){
  if(k==='value')return s.silver+5*s.gold;
  if(k==='both')return Math.min(s.left,s.right);
  if(k==='fired')return s.left+s.right;
  if(k==='colours'||k==='holes')return bits(s[k]);
  return s[k];
}
const plain=v=>!!v&&v.constructor===Object;
export function decode(raw){
  if(raw===null)return empty();
  const v=JSON.parse(raw);
  if(!plain(v)||v.v!==1||!plain(v.stats)||!plain(v.earned)||
    typeof v.pulse!=='boolean'||typeof v.rides!=='boolean'||
    Object.keys(empty().stats).some(k=>!int(v.stats[k],0,k==='colours'||k==='holes'?7:1e10))||
    Object.entries(v.earned).some(([id,t])=>!known(id)||!int(t,1,8640000000000000))||
    v.coat!=='original'&&!(known(v.coat)&&Object.hasOwn(v.earned,v.coat))||
    v.best!==null&&(!plain(v.best)||!verify(cup,v.best.proof?.seed,v.best.proof,v.best.score)))
    throw Error('Unreadable park');
  return v;
}
function grant(book,t){
  const awarded=[];
  for(const [id,title,,metric,n] of badges){
    if(!book.earned[id]&&measure(book.stats,metric)>=n){
      book.earned[id]=t;awarded.push(title);
    }
  }
  return awarded;
}

export class Park {
  constructor(){
    this.value=empty();this.note='';
    this.changes={};
    this.reset();
    this.refresh();
  }
  reset(){
    this.active=false;
    this.single=0;this.chain=0;this.at=-10;
    this.round=[];this.lastWrite=-10;
  }
  get size(){return Object.keys(this.value.earned).length}
  get stage(){return built(this.size)}
  get coat(){return this.value.coat}
  get season(){return this.value.best?.proof.seed===month()?this.value.best:null}
  refresh(){
    try{
      const raw=localStorage.getItem(key);
      if(raw!==this.raw){
        const next=decode(raw);
        // Merge deltas from this tab with the newest valid record.
        for(const [k,[type,n]] of Object.entries(this.changes))this.apply(next,k,type,n);
        grant(next,Date.now());
        this.value=next;this.raw=raw;
      }
      return true;
    }catch{this.note='保存データを保護中。この画面だけで進めます。';return false}
  }
  apply(v,k,type,n){
    if(type==='set')v[k]=n;
    if(type==='best'&&(!v.best||v.best.proof.seed<n.proof.seed||
      v.best.proof.seed===n.proof.seed&&v.best.score<n.score))v.best=n;
    if(type==='sum')v.stats[k]=Math.min(1e10,v.stats[k]+n);
    if(type==='max')v.stats[k]=Math.max(v.stats[k],n);
    if(type==='bits')v.stats[k]|=n;
  }
  change(k,type,n){
    if(type==='set'&&!(k==='coat'?(n==='original'||known(n)&&this.value.earned[n]):
        ['rides','pulse'].includes(k)&&typeof n==='boolean'))throw Error('Unknown option');
    const previous=this.changes[k]?.[1]??0;
    this.changes[k]=[type,type==='sum'?previous+n:type==='max'?Math.max(previous,n):type==='bits'?previous|n:n];
    this.apply(this.value,k,type,n);
  }
  flush(){
    if(!this.refresh()||!Object.keys(this.changes).length)return false;
    try{
      const raw=JSON.stringify(this.value);
      decode(raw);
      if(localStorage.getItem(key)!==this.raw)throw Error('Concurrent update');
      localStorage.setItem(key,raw);
      this.raw=raw;this.changes={};this.note='';
      return true;
    }catch{this.note='保存できませんでした。以前の記録は保護しています。';return false}
  }
  set(k,n){this.refresh();this.change(k,'set',n);return this.flush()}
  rolls(e,frame){
    if(frame.parade)return [];
    const {type,n,at}=e;
    if(type==='launch')this.active=true;
    if(!this.active)return [];
    const add=k=>this.change(k,'sum',1);
    if(type==='launch')add(n?'right':'left');
    else if(type==='collect'){
      add(n===5?'gold':'silver');
      const t=frame.info.time;
      this.chain=t-this.at>.78?1:this.chain+1;
      this.at=t;this.single+=n;
      this.change('single','max',this.single);
      this.change('chain','max',this.chain);
    }else if(type==='ball'){add('balls');this.change('colours','bits',1<<n)}
    else if(type==='checker'){add('checks');this.change('holes','bits',1<<n)}
    else if(type==='payout')add('paid');
    else if(type==='wheel')add(n==='satellite'?'wheels':'jpc');
    else if(type==='reach')add('reach');
    else if(type==='award'&&at==='reels')add('wins');
    else if(type==='award'&&n===300)add('major');
    else return [];
    const awards=grant(this.value,Date.now());
    this.round.push(...awards);
    if(awards.length||frame.info.time-(this.lastWrite??-10)>=1.2){
      this.flush();this.lastWrite=frame.info.time;
    }
    return awards;
  }
  parade(frame){
    const {score,proof}=frame;
    if(proof.mode!==cup||proof.seed!==month()||!proof.rails.length||
      !verify(cup,proof.seed,proof,score))throw Error('Invalid season');
    this.refresh();
    const {beams:lit}=validate(cup,proof.seed,proof);
    const pairs=lit.filter(([a,b])=>a===160&&b===160).length;
    this.change('runs','sum',1);
    this.change('lit','sum',lit.flat().filter(n=>n===160).length);
    this.change('pairs','sum',pairs);
    this.change('gates','sum',proof.gates.length);
    this.change('duet','max',pairs);
    this.change('high','max',score);
    this.change('best','best',{score,proof});
    this.round=grant(this.value,Date.now());
    this.flush();
    return this.round;
  }
}
