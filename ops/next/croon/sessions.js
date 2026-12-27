import {cup} from './stars.js';
import {drive,relay,build,apply,replay,proof} from './drive.js';
import {valid} from './mechanics.js';

const key='asobiroom:next:croon:last-seat:v1';
export class Turn{
  constructor(mode,seat){
    this.mode=mode;this.seat=seat;
    this.coop=mode===relay;
    this.id='clock-'+[mode,seat.seed,seat.index,seat.turn].join('-');
    const spec=cup(mode,seat.seed,true);
    this.run=build(spec);
    this.buffer=this.coop?seat.backlog||0:0;
    if(!this.coop){
      try{
        const raw=sessionStorage.getItem(key);
        if(raw!==null){
          const d=JSON.parse(raw);
          if(d?.id===this.id){
            if(d.v!==1||d.mode!==mode||d.seed!==seat.seed)throw Error('Clock seat');
            this.run=replay(spec,d.inputs);
          }
        }
      }catch(e){if(e.name==='SecurityError')this.ephemeral=true;else this.invalid=true}
    }
    this.save();
  }
  save(){
    if(this.coop||this.invalid)return;
    try{sessionStorage.setItem(key,JSON.stringify({...proof(this.run),id:this.id}))}catch{this.ephemeral=true}
  }
  get index(){return this.run.rows.length%this.seat.count}
  get enabled(){
    return !this.run.done&&!this.invalid&&!this.pending&&!this.buffer&&(!this.coop||this.index===this.seat.index);
  }
  get notice(){
    if(this.invalid)return '途中記録を確認できません。通信室から退出してください。';
    if(this.buffer)return '台を復元中…';
    if(this.pending)return '通信中…';
    if(this.coop)return (this.index+1)+'Pの番　あなた '+(this.seat.index+1)+'P';
    return this.ephemeral?'再読込時の復帰記録なし':'';
  }
  shoot(api,t){
    if(!this.enabled||!valid(t))return;
    if(this.coop){
      this.pending=true;
      api.move({n:this.run.rows.length,t});
      return;
    }
    const motion=apply(this.run,t,true);
    this.run=motion.run;
    this.save();
    return motion;
  }
  receive({index,move}){
    if(!this.coop||this.run.done||index!==this.index||move?.n!==this.run.rows.length||!valid(move.t))return;
    if(this.buffer)this.buffer--;
    const motion=apply(this.run,move.t,!this.buffer);
    this.run=motion.run;
    this.pending=false;
    return motion;
  }
  done(api){
    if(this.run.done)api.post(this.run.score,this.coop?undefined:proof(this.run));
  }
}
export function join(game,mode){
  const coop=mode===relay;
  game.api.room({
    mode,label:coop?'協力リレー':'星時計対戦',maxPlayers:4,unit:'点',cooperative:coop,
    mount:()=>document.getElementById('crSeat'),
    onStart(seat){
      const session=new Turn(mode,seat);
      game.enter(session.run.spec,session);
    },
    onMove(msg){
      const motion=game.session?.receive(msg);
      if(!motion)return;
      if(motion.shot)game.launch(motion);
      else game.run=motion.run;
    },
    onRetry(){
      const session=game.session;
      if(!session?.coop||!session.pending)return;
      session.pending=false;
      game.controls();
      document.getElementById('crMessage').textContent='発射を確認できませんでした。順番と通信をご確認ください。';
    },
    onState(data){
      if(game.session?.coop&&data.status==='play'&&data.players.some(p=>p.out))game.api.closeRoom();
    },
    onResults(data){
      if(!game.session||mode!==drive)return;
      const row=data.ranks?.find(r=>r.index===game.session.seat.index);
      if(row){
        game.session.rank=row.rank+'位 ／ '+data.ranks.length+'人';
        document.getElementById('crRecord').textContent='対戦結果　'+game.session.rank;
      }
    },
    onLeave(){if(game.session)game.home()}
  });
}
