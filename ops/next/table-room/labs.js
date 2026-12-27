import {mount} from './mount.js';
import {describeOptions,history} from '../table-labs/record.js';
import {equal} from '../table-labs/position.js';
import {actionUnit} from '../table-core/records.js';

const $=id=>document.getElementById(id);
const reasons={resign:'投了',left:'退室',offline:'切断',draw:'合意',limit:'手数上限',abandoned:'無効局'};
export function install({spec,state,journal,reset,hud,update,status,end,audio}){
  const tower=spec.slug==='balance-tower';
  let remote=null,recap=null,unblock=null,starting=null,teardown=false;
  let choices=null;
  const canUse=()=>!state.started||state.over;
  const wire=mount(spec.slug,{
    available:()=>!state.initializing&&canUse()&&!journal.studying(),
    notice:text=>{ $('clubMessage').hidden=false;$('clubMessage').textContent=text; },
    async sync(c,trace,fresh){
      teardown=false;
      if(!choices)choices={size:$('size').value};
      remote=null;recap=null;unblock?.();
      const prefs=describeOptions(c.match.options);
      const doc=history(journal.game,prefs,undefined,trace.moves,trace.frames);
      doc.seek(doc.max);
      if($('confirm').open)$('confirm').close();
      if(fresh&&c.seat)audio.unlock();
      starting=reset(true,{mode:'online',doc,prefs});
      try{await starting;}finally{starting=null;}
    },
    async play(c,move){
      if(state.mode!=='online')throw Error('No game loaded');
      const before=journal.current();
      const predicted=journal.game.play(before,move.q);
      if(!predicted)throw Error('Unexpected move');
      remote=move;
      try{
        const complete=tower?new Promise(resolve=>{unblock=resolve;}):null;
        state.game.execute(move.q);
        update();
        if(complete)await complete;
        if(teardown)return;
        const p=journal.current();
        if(p===before||!equal(p.last,move.q)||p.turn!==predicted.turn||p.win!==predicted.win)
          throw Error('Rejected move');
      }finally{
        remote=null;unblock=null;
      }
    },
    finish(c,save){
      const {match:m,name}=c;
      const extra=reasons[m.reason];
      const summary=extra?(m.win?name(m.win)+'の勝利':'引き分け')+'（'+extra+'）':
        recap?.message||(m.win?name(m.win)+'の勝利':'引き分け');
      state.over=false;
      end(summary,{...recap?.options,table:true,archive:save,winner:m.win});
      $('resultTag').textContent=!c.seat?'観戦終了':!m.win?'引き分け':m.win===c.seat?'勝利':'敗北';
      $('recap').textContent=[spec.name,m.rated?'レート対戦':'対局室',m.index+actionUnit(spec.slug),recap?.options?.note].filter(Boolean).join('　·　');
      if(save&&m.reason==='finish'&&m.index){
        const won=m.win===c.seat;
        window.AsobiNext?.finish({mode:'online',label:'対局室',won,score:won?1:0,unit:'勝',highlight:won});
      }
    },
    update(c){
      if(state.mode!=='online'||state.initializing)return;
      hud();
      if(!state.over&&!state.busy){
        if(c.message&&!/^P[0-9]+の番/.test(c.message))status(c.message);
        else if(state.selection==null)status((c.seat?'':'観戦中　')+'第'+c.match.round+'局　'+(c.match.rated?'レート対戦':'フリー対戦'));
      }
    },
    async exit(){
      teardown=true;
      unblock?.();
      if(starting)await starting;
      if(state.mode!=='online'&&!choices)return;
      journal.halt();audio.stop();
      if(choices)$('size').value=choices.size;
      choices=remote=recap=null;
      await reset(false);
      teardown=false;
    }
  });
  $('clubRoom').disabled=false;
  $('clubRoom').onclick=()=>wire.open();
  function labels(){
    const online=state.mode==='online';
    $('clubRoom').disabled=state.initializing||!canUse();
    $('clubCoach').textContent=online?'対局室':'棋譜';
    $('again').textContent=online?'対局室へ':'もう一局';
    $('backTitle').textContent=online?'退室する':'設定に戻る';
    if(!online)return;
    const c=wire.context();
    $('moves').inert=state.over||state.busy||!wire.canAct();
    if(!c?.seat){
      $('moves').hidden=true;
      $('tip').textContent='観戦中・ドラッグで盤面を回転';
    }
    $('resign').hidden=state.over||!c?.seat;
    $('clubCoach').disabled=false;
    $('settingsBtn').disabled=state.initializing;
    $('clubCoach').textContent=c?.online?'対局室':'復帰';
    $('turn').textContent=state.over?'対局終了':wire.name(state.turn)+'の番';
  }
  return {
    ...wire,labels,
    get remote(){return remote;},
    settled(){unblock?.();},
    observed(message,options){recap={message,options};}
  };
}
