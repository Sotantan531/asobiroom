import {link} from './radio.js';
import {observer} from './observer.js';
import {grant,clearCase} from '../sector-common/records.js';
import {last} from './register.js';

export function dispatch(game,ui,options,duty) {
  let guest=null,busy=false;
  const wire=link({
    game,run:duty.run,ack:()=>duty.bench()?.accepted||false,flash:duty.flash,
    start({index,seed,resumed}){
      guest=null;ui.hide();
      if(index===0){
        const level=game.prefs.level;
        const save=resumed?last(level,true):null;
        const valid=save?.level===level&&save.seed===seed;
        game.begin({seed,level,role:'explorer',save:valid?save:null,resumed:!!resumed});
        return;
      }
      duty.release();
      game.observe();
      guest=observer(ui,game,options,wire,duty.hear);
      guest.waiting();
    },
    status(online){
      guest?.status(online);
      const run=duty.run();
      if(run?.role!=='explorer')return;
      if(run.disconnected===online)
        game.notice(online?'測定係と再接続しました':'測定係が切断中。計器は代行できます',3.7);
      run.disconnected=!online;
    },
    read(frame,seed){guest?.draw(frame,seed);},
    answer(data){
      const desk=duty.bench();
      if(!desk||!desk.receive(data))return;
      const run=duty.run();
      if(data.assist)run.assist=true;
      if(data.misses>0){
        run.misses+=data.misses;
        run.alarm=game.time+9;
      }
    },
    result(outcome){
      if(guest?.result(outcome)){
        grant('11.twin');
        clearCase('11');
      }
    },
    detached(){
      if(busy)return;
      if(guest){
        guest=null;ui.hide();game.title();return;
      }
      const run=duty.run();
      if(run?.role==='explorer'&&game.state!=='end'){
        run.role='solo';run.assist=true;
        if(run.desk)duty.back();
        game.notice('単独で調査を続けます',3);
      }
    },
    settled(){},
  });
  function hangup(){
    busy=true;guest=null;wire.leave();busy=false;
  }
  return {...Object.fromEntries(['open','active','sync','finish'].map(key=>[key,wire[key]])),
    get linked(){return wire.linked;},get online(){return wire.online;},hangup};
}
