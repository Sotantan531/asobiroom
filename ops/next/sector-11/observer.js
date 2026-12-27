import {create,dist,cases} from './mission.js';
import {element,action,canvas,heading,text} from './controls.js';
import {drawPlan} from './floor.js';
import {remoteDetector} from './desk.js';
import {timeText,grant} from '../sector-common/records.js';

export function observer(ui,api,options,link,hear){
  let run,frame,assisted=false,last='',update,online=false;
  let mistakes=0;
  const measured=new Set();
  const back=()=>link.open().catch(()=>{});
  function draw(sample,seed){
    frame=sample;
    if(!run||run.seed!==seed||run.level!==sample.level)
      run=create(options,{level:sample.level,seed,role:'operator'});
    run.index=sample.index;
    const signature=[seed,frame.index,frame.desk,frame.id,frame.ack].join('/');
    if(signature!==last){
      last=signature;assisted=false;mistakes=0;
      if(frame.desk)meter();else floor();
    }
    update?.();
  }
  function floor(){
    const view=ui.show('operator',back);
    const goal=run.sites[run.index];
    heading(view,'XI　／　測定係','遠隔監視');
    const board=element(view,'div','','xi-map-row');
    const plan=canvas(board,864,752,'施設全体と探索係の位置','xi-plan');
    const detail=element(board,'div');
    const status=element(detail,'p','','xi-status');
    const current=element(detail,'b');
    element(detail,'p','次の地点　'+(goal?.zone||'正面玄関'),'xi-clue');
    const serial=element(detail,'p','','xi-help');
    const note=element(detail,'p','','xi-notice');
    const flash=action(detail,'監視照射',()=>{
      if(!link.flash())text(note,'接続を確認してください。');
    },'primary');
    flash.id='xi-light';
    element(detail,'p','赤は近い石像3体。20m以内の最も近い石像を5秒間止められます。金の測点に到着したら、信号を測定します。','xi-help');
    action(detail,'協力室を開く',back,'xi-wide');
    update=()=>{
      drawPlan(plan,api.mapCanvas,frame,run.sites);
      const r=api.map.roomAt(frame.x,frame.z);
      text(current,(r?.name||'回廊・屋外')+'　'+timeText(frame.time));
      text(serial,'試料 '+frame.done+' / '+run.sites.length+'　送信済み '+frame.notes);
      const distance=Math.min(...frame.enemies.map(e=>dist(e,frame)));
      text(note,frame.hold?'監視照射　あと'+frame.hold+'秒':Number.isFinite(distance)?'最接近　'+distance.toFixed(1)+'m':'');
      flash.disabled=frame.paused||!online||!!frame.cool||distance>20;
      text(flash,frame.cool?'再照射まで '+frame.cool+'秒':'監視照射');
      text(status,!online?'探索係の再接続を待っています':frame.paused?'探索係が一時停止中':'探索係と接続中');
    };
  }
  function meter(){
    const view=ui.show('operator-meter',back);
    heading(view,'XI　／　測定係　　'+run.sites[run.index].zone,frame.ack?'信号を送信しました':'信号を測定');
    if(frame.ack){
      element(view,'p','探索係が刻印と照合しています。','xi-story');
      hear('relay');
    }else{
      remoteDetector(view,run,{send:d=>{
        const sent=link.send(frame,d,assisted,mistakes);
        if(sent)measured.add(frame.index);
        return sent;
      },hear,assist:()=>{assisted=true;},mistake:()=>{mistakes++;}});
    }
    const status=element(view,'p','','xi-status');
    action(view,'協力室を開く',back,'xi-link');
    update=()=>text(status,online?'探索係と接続中':'探索係の再接続を待っています');
  }
  function waiting(){
    last='';update=null;frame=null;run=null;
    const view=ui.show('operator-wait',back);
    heading(view,'XI　／　測定係','通信待機');
    element(view,'p','探索係からの位置信号を待っています。','xi-story');
    action(view,'協力室を開く',back,'xi-wide');
  }
  function result(outcome){
    last='';update=null;
    const view=ui.show('operator-result',back);
    heading(view,'XI　／　測定係',outcome.score?'共同調査を完了':'探索係の信号が途絶えた');
    if(outcome.score)element(view,'b','探索時間　'+timeText(outcome.score));
    if(outcome.k||outcome.r)element(view,'p','採取した試料 '+outcome.k+'　／　測定係の送信 '+outcome.r,'xi-story');
    action(view,'協力室で再挑戦',back,'primary');
    action(view,'協力室を出る',()=>link.leave(),'xi-wide');
    if(!run||outcome.score<=0||!outcome.r||outcome.k!==run.sites.length)return false;
    // A partial collaboration only imports readings from measurements
    // the operator actually sent. No user or account history is shared.
    for(const s of run.sites)if(measured.has(s.index)||outcome.r===run.sites.length){
      grant('11.'+cases[s.phenomenon].id);
      if(s.index===run.sites.length-1)grant('11.pipe');
    }
    grant('11.'+['','ashes','echo','reply'][outcome.end]);
    return true;
  }
  return {draw,waiting,result,status(v){online=v;update?.();}};
}
