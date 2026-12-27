import {actor,validThrow} from './referee.js';
import {append,slots,who,route,turn,total} from './ledger.js';
import {measure,mission} from './gates.js';

// Each seat controls a complete physical shot. Only measurements cross
// the wire. A pending shot never advances the turn until the room echoes it.
export class Course {
  constructor(run,seat=null){
    this.run=run;
    this.seat=seat;
    this.backlog=seat?.backlog||0;
    this.absent=[];
    this.roster=[];
    this.pending=null;
    this.hold=false;
    this.invalid=false;
    this.complete=false;
    this.footage=new Map();
  }
  get slots(){return slots(this.run);}
  get list(){return route(this.run);}
  get n(){return turn(this.run,this.absent);}
  get round(){return Math.floor(this.n/this.slots);}
  get gate(){return this.ended?null:mission(this.list[this.round]);}
  get player(){return who(this.run,this.n);}
  get summary(){return total(this.run);}
  get ended(){return this.round>=this.list.length&&!this.backlog&&!this.invalid;}
  get own(){return !this.invalid&&!this.pending&&!this.hold&&!this.backlog&&!this.ended&&(!this.seat||this.player===this.seat.index);}
  get last(){return this.run.log.at(-1);}
  get recent(){return this.last&&Math.floor(this.last.move.n/this.slots)===this.round?this.last:null;}
  get mine(){
    const key=Array.from(this.footage.keys()).at(-1);
    return key===undefined?null:{film:this.footage.get(key),id:this.list[Math.floor(key/this.slots)]};
  }
  accept(film,send){
    if(!this.own)return false;
    const shot=measure(film,this.gate,this.n);
    if(!shot)return false;
    const {move}=shot;
    if(this.seat){
      this.pending={film,move};
      send(move);
    }else{
      this.run=append(this.run,this.player,move);
      this.footage.set(move.n,film);
    }
    return true;
  }
  state({players}){
    this.roster=players;
    this.absent=players.filter(p=>p.out).map(p=>p.index);
  }
  echo({index,move}){
    if(!this.seat||this.invalid||!validThrow(move))return false;
    const start=(this.last?.move.n??-1)+1;
    const n=move.n;
    if(n<start)return false;
    // The history can contain turns from a player who left later. Only
    // gaps need to refer to an absent seat.
    if(n>=this.slots*3||actor(n,this.slots)!==index||
        Array.from({length:n-start},(_,i)=>actor(start+i,this.slots)).some(i=>!this.absent.includes(i))){
      this.invalid=true;
      return false;
    }
    if(this.backlog)this.backlog--;
    if(this.seat.index===index&&this.pending){
      const pending=this.pending;
      if(Object.entries(move).every(([k,v])=>pending.move[k]===v))this.footage.set(n,pending.film);
      this.pending=null;
    }
    this.run={...this.run,log:[...this.run.log,{index,move}]};
    return true;
  }
  get note(){
    if(this.invalid)return '通信記録を確認できません。協力室で接続を確認してください。';
    if(this.hold)return '集計結果を待っています。';
    if(this.backlog)return '確定した投球を復元中…';
    if(this.pending)return '計測値を送信中。協力室で接続を確認できます。';
    if(this.ended)return '';
    const num=this.player+1+'P';
    if(!this.own)return num+(this.roster[this.player]?.online===false?' の再接続を待っています。':' が投球中です。');
    if(this.seat)return num+' の番です。あなたの一投をどうぞ。';
    if(this.run.count>1)return num+' の番です。端末を渡してください。';
    return '';
  }
}
