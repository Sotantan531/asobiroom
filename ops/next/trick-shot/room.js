import {crewMode} from './referee.js';
import {newRun} from './ledger.js';
import {Course} from './course.js';

export function room(api,{begin,leave,wait,change}){
  let match=null,joined=false,ready=false,posted=false;
  function play(){
    return api.room({mode:crewMode,label:'光の輪・通信リレー',unit:'pt',maxPlayers:4,cooperative:true,
      mount:()=>document.getElementById('tsBeacon'),
      onStart(seat){
        posted=ready=false;
        match=new Course(newRun('crew',seat.seed,seat.count),seat);
        begin(match);
      },
      onMove(message){
        if(!match)return;
        const accepted=match.echo(message);
        if((!accepted||match.backlog)&&!match.invalid)return;
        change();
      },
      onState(state){
        joined=true;
        if(state.status==='wait'){
          if(!ready){
            ready=true;match=null;
            wait();
          }
          return;
        }
        if(!match||match.seat.turn!==state.turn)return;
        const before=match.n;
        const previous=match.note;
        match.state(state);
        if(state.status==='play'&&(before!==match.n||previous!==match.note))change();
      },
      onResults(state){
        if(match&&state.turn===match.seat.turn){
          match.state(state);
          if(!match.ended)match.hold=true;
          change();
        }else wait(true);
      },
      onRetry(){
        if(match?.pending){
          match.pending=null;
          change('順番を確認しました。確定前の投球をやり直してください。');
        }
      },
      onLeave(){
        if(joined){
          joined=ready=posted=false;match=null;
          leave();
        }
      }
    });
  }
  return {
    play,
    push(move){api.move(move);},
    finish(score){
      if(!posted&&match?.ended)posted=api.post(score);
    },
    get joined(){return joined;}
  };
}
