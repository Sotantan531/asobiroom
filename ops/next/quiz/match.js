// Pure quiz rules shared with the room. An answer is an integer slot, never
// display text. The room prefix, ordering and result are deterministic.
import {choice,trap} from './answers.js';
import {sequence,dateSeed} from '../core/vault.js';
export const partyMode=kind=>kind==='duel'||kind==='relay';
export const labels={duel:'通信対戦',relay:'通信協力',last:'勝ち残り',challenge:'挑戦状',
  survival:'サバイバル',sprint:'60秒スプリント',practice:'テーマ練習',again:'復習ノート',versus:'交代対戦',
  studio:'三番勝負',monthly:'月間カップ',sudden:'一発逆転',daily:'今日の一戦'};
export function shuffled(list,rng){
  const ids=list.slice();
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  return ids;
}
export function plan(game,kind,seed,{count=1,ids,lesson}={}){
  const rush=game==='choice-ten',rng=sequence(seed);
  const all=ids?ids.slice():Array.from((rush?choice:trap).keys());
  let size=rush?20:3;
  if(kind==='practice')size=rush?10:1;
  if(kind==='again')size=rush?10:3;
  if(kind==='daily')size=rush?10:1;
  if(kind==='versus')size=5*count;
  if(kind==='last')size=12;
  if(kind==='survival'||kind==='sprint')size=100;
  if(kind==='sudden')size=5;
  size=Math.min(size,all.length);
  let order=shuffled(all,rng).slice(0,size);
  if(rush){
    const rank=n=>choice[n]>>2;
    if(kind==='versus'){
      // Group by difficulty, but shuffle roles within each round.
      order.sort((a,b)=>rank(a)-rank(b));
      for(let i=0;i<size;i+=count)order.splice(i,count,...shuffled(order.slice(i,i+count),rng));
    }else if(!['again','sprint'].includes(kind))order.sort((a,b)=>rank(a)-rank(b));
  }
  if(kind==='practice'&&lesson)order=all.slice(0,size);
  return order.map(id=>{
    const positions=rush?(choice[id]&2&&rng()<.5?[1,0]:[0,1]):shuffled(Array.from({length:11},(_,i)=>i),rng);
    return {id,positions,key:positions.indexOf(rush?choice[id]&1:trap[id])};
  });
}
export class Match {
  constructor(game,kind,seed,opts={}){
    this.rush=game==='choice-ten';
    this.deck=plan(game,kind,seed,opts);
    if(!this.deck.length)throw Error('Empty question pool');
    this.kind=kind;
    this.seed=seed;
    const local=['last','versus'].includes(kind);
    const count=local?opts.count:1;
    if(!Number.isInteger(count)||count<1||count>8)throw Error('Players');
    this.players=Array.from({length:count},(_,i)=>({index:i,score:0,correct:0,out:false,streak:0}));
    this.active=0;
    this.index=0;
    this.steps=[];
    this.used=[];
    this.energy=3;
    this.peak=0;
    this.cleared=0;
    this.correct=0;
    this.guards=0;
    this.ended=false;
  }
  get current(){return this.deck[this.index];}
  get single(){return this.players.length===1;}
  get player(){return this.players[this.active];}
  get score(){return Math.max(...this.players.map(p=>p.score));}
  get ranks(){
    const result=this.players.map(p=>({...p})).sort((p,q)=>Number(p.out)-Number(q.out)||q.score-p.score||p.index-q.index);
    result.forEach((p,i)=>{const prev=result[i-1];p.rank=prev&&prev.out===p.out&&prev.score===p.score?prev.rank:i+1;});
    return result;
  }
  get done(){return this.ended||this.index===this.deck.length;}
  get winner(){return this.kind==='survival'?this.peak>=10:this.kind==='sprint'?this.correct>=10:
    this.rush?this.correct===this.deck.length:this.cleared===this.deck.length;}
  valid(slot){
    if(this.done||!Number.isInteger(slot)||slot< -1||slot>=this.current.positions.length||this.used.includes(slot))return false;
    if(slot===-1&&['relay','last','practice','again'].includes(this.kind))return false;
    return true;
  }
  answer(slot){
    if(!this.valid(slot))return null;
    const {kind,current,player,rush}=this;
    const correct=slot!==-1&&(rush||kind==='sudden'?slot===current.key:slot!==current.key);
    const entry={slot,correct,id:current.id,seat:this.active,round:this.index,points:0,cleared:false,guarded:false};
    this.steps.push(entry);
    if(correct){
      this.used.push(slot);
      this.correct++;player.correct++;player.streak++;
      this.peak=Math.max(this.peak,player.streak);
      // Fever rewards consecutive answers. It never changes a question.
      entry.fever=player.streak>=5;
      entry.points=100+10*Math.min(10,player.streak-1)+(entry.fever?50:0);
      if(!rush && (kind==='sudden'||this.used.length===10)){
        entry.points+=300;entry.cleared=true;this.cleared++;
      }
      if(kind==='survival'&&player.streak%10===0&&this.guards===0)this.guards++;
    }else{
      player.streak=0;
      if(kind==='survival'){
        if(this.guards){entry.guarded=true;this.guards--;}
        else if(--this.energy===0)this.ended=true;
      }
      if(kind==='last'){
        player.out=true;
        if(this.players.filter(p=>!p.out).length<=1)this.ended=true;
      }
    }
    player.score+=entry.points;
    if(rush||!correct||entry.cleared){
      this.index++;
      this.used=[];
    }
    if(!this.single&&!this.done){
      do {this.active=(this.active+1)%this.players.length;}while(this.players[this.active].out);
    }
    return entry;
  }
}
export const periodSeed=(game,period)=>dateSeed(period,game==='choice-ten'?857:611);
export function verifyMonthly(game,period,proof,score){
  if(!Array.isArray(proof)||proof.length>30)return false;
  const m=new Match(game,'monthly',periodSeed(game,period));
  for(const slot of proof)if(!m.answer(slot))return false;
  return m.done&&m.score===score;
}
export function checkQuiz(state,sender,msg) {
  const relay=state.mode==='relay';
  if(!relay&&state.mode!=='duel')return false;
  const path=relay?state.log.map(p=>p.move.slot):msg.proof;
  if(!Array.isArray(path)||path.length>30)return false;
  const m=new Match(state.game,state.mode,state.seed);
  for(const slot of path)if(!m.answer(slot))return false;
  if(msg.type==='post')return m.done&&m.score===msg.score;
  if(!relay||msg.type!=='move'||!msg.move||path.length!==msg.move.ply||Object.keys(msg.move).length!==2)return false;
  const prev=state.log.at(-1)?.index??-1;
  const seats=state.players.filter(p=>!p.out).map(p=>p.index);
  return (seats.find(i=>i>prev)??seats[0])===sender&&m.valid(msg.move.slot);
}
