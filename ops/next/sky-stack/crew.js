import {event,crew} from './cities.js';
import {create,replay,accept,proof,legal} from './lift.js';

export class Session{
  constructor(mode,seat){
    Object.assign(this,{mode,seat});
    this.coop=mode===crew;
    this.id='sky-'+[seat.seed,seat.turn,seat.index].join('-');
    this.key='asobiroom:next:sky:last-seat:v1';
    this.run=create(event(mode,seat.seed));
    this.buffer=this.coop?seat.backlog||0:0;
    // Individual rooms do not send any moves before the score. A live
    // return can therefore still have sequence 0 and resumed=false.
    if(!this.coop){
      try{
        const record=JSON.parse(sessionStorage.getItem(this.key));
        if(record?.id===this.id){
          const data=record.proof;
          if(data?.v!==1||data.mode!==mode||data.seed!==seat.seed)throw Error('Stale run');
          this.run=replay(this.run.spec,data.inputs);
        }
      }catch{this.invalid=true}
    }
    this.remember();
  }
  remember(){
    if(this.coop||this.invalid)return;
    try{
      sessionStorage.setItem(this.key,JSON.stringify({id:this.id,proof:proof(this.run)}));
    }catch{this.noStore=true}
  }
  get actor(){return this.run.rows.length%this.seat.count}
  get own(){return !this.invalid&&!this.buffer&&!this.run.done&&!this.waiting&&(!this.coop||this.actor===this.seat.index)}
  take(api,token){
    if(!this.own||!legal(this.run,token))return;
    if(this.coop){
      this.waiting={n:this.run.rows.length,t:token};
      api.move(this.waiting);
      return;
    }
    this.run=accept(this.run,token);
    this.remember();
    return this.run;
  }
  receive({index,move}){
    if(this.invalid||!this.coop||index!==this.actor||move?.n!==this.run.rows.length||!legal(this.run,move.t))return;
    if(this.buffer)this.buffer--;
    this.waiting=null;
    this.run=accept(this.run,move.t);
    return this.run;
  }
  done(api){
    if(this.run.done)api.post(this.run.score,this.coop?undefined:proof(this.run));
  }
  note(){
    if(this.invalid)return '途中記録を確認できません。通信室から退出してください。';
    if(this.buffer)return '建物を復元中';
    if(this.waiting)return '通信中…';
    if(this.noStore)return '端末に保存できないため再読み込みに注意';
    return this.coop?(this.actor+1)+'Pの番　あなた '+(this.seat.index+1)+'P':'';
  }
}

export function connect(game,mode){
  const coop=mode===crew;
  game.api.room({mode,label:coop?'みんなの電波塔':'高層ビル対戦',unit:'点',maxPlayers:4,
    cooperative:coop,mount:()=>document.getElementById('skSeat'),
    onStart(seat){const session=new Session(mode,seat);game.start(session.run.spec,session)},
    onMove(msg){
      const next=game.session?.receive(msg);
      if(!next)return;
      if(game.session.buffer){game.run=next;return}
      game.drop(next);
    },
    onState(state){
      if(game.session?.coop&&state.status==='play'&&state.players.some(p=>p.out)){
        game.api.closeRoom();
        game.dock.alert('参加者が退出したため工事を終了しました。');
      }
    },
    onResults({ranks}){
      if(!game.session||!game.run?.done)return;
      const result=ranks?.find(r=>r.index===game.session.seat.index);
      if(result&&!coop)document.getElementById('skBest').textContent='対戦結果　'+result.rank+'位 ／ '+ranks.length+'人';
    },
    onLeave(){
      if(!game.session)return;
      game.session=null;
      game.back();
    }
  });
}
