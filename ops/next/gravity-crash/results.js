import {league,duel,label,month,points,params} from './catalog.js';
import {badges} from './ledger.js';
import {describeCause,cm} from './statics.js';
import {chart} from './director.js';
import {$,put,button} from './workshop.js';

export function sheet(rig,seat){
  const s=rig.spec;
  const vs=s.mode===duel;
  const fallen=seat&&rig.state==='fail'?rig.safe%seat.count:-1;
  const score=points(s,rig.safe,rig.score,seat?.index,fallen);
  let won=rig.state==='pass';
  if(vs){
    const table=Array.from({length:seat.count},(_,i)=>points(s,rig.safe,rig.score,i,fallen));
    won=score===Math.max(...table);
  }
  if(s.target!=null)won=score>s.target;
  const data={mode:s.mode,score,unit:'点',seed:s.seed,label:s.name,won,highlight:!!rig.current.crashAt,params:params(s)};
  if(seat)data.id='gc-'+[seat.seed,seat.turn,seat.index].join('-');
  return data;
}
export function dismissPoster(){
  if($('gcPoster'))window.asobiShare?.remove?.($('gcPoster'));
}
export function results(lab,data){
  const {rig,card,strip}=lab;
  const s=rig.spec,remote=lab.relay;
  dismissPoster();
  const v=card.v,pass=rig.state==='pass',won=data.won;
  const diff=s.target!=null?data.score-s.target:null;
  let next='耐久試験に合格！';
  if(!pass)next=rig.current.timeout?'揺れが継続':'クラッシュ！';
  if(s.mode===duel)next=won?'対戦終了　首位':'対戦終了';
  if(diff!=null)next=diff>0?'挑戦成功！':diff===0?'同点です':'あと'+(1-diff)+'点';
  const b=$('gcGradeSheet');
  b.replaceChildren();b.hidden=false;
  const head=put(b,'div',null,'gcHeading');
  put(head,'small',s.name+'　/　'+rig.safe+' 手成功');
  put(head,'h2',next);
  const line=put(b,'div',null,'gcTotals');
  put(line,'strong',data.score.toLocaleString('ja-JP')+' 点');
  if(s.kind==='course')put(line,'span',pass?'★'.repeat(badges(s,data.score)):'合格で星を獲得');
  else if(s.mode===league)put(line,'span','月例耐久試験');
  else if(s.mode===duel)put(line,'span','あなたは '+(remote.seat.index+1)+'P');
  const main=put(b,'div',null,'gcGrade');
  if(remote)button(main,'通信結果',()=>lab.room(s.mode),'gcRemote');
  else button(main,'もう一度',()=>{
    if(s.mode===league&&s.seed!==month()&&s.target==null)return lab.menu(1);
    lab.start(s);
  },'gcAgain','primary');
  button(main,pass?'最後の手':'崩れ方',()=>lab.director.open(),'gcReplay');
  if(!remote&&s.kind==='course'&&pass&&!lab.work.locked&&s.id<23)
    button(main,'次の試験',()=>{lab.work.id=s.id+1;lab.menu(0)},'gcNext');
  const timeline=put(b,'canvas',null,'gcTrace');timeline.width=616;timeline.height=76;
  timeline.setAttribute('aria-label','傾きの推移');
  chart(timeline.getContext('2d'),strip.sample(155),strip.at('crash')/strip.duration,616,76);
  lab.reason=describeCause(rig.current);
  put(b,'p',lab.reason,'gcHelp');
  const info=put(b,'div',null,'gcMark');
  const pb=s.kind==='course'?v.pb[s.id]:s.mode===league&&v.month===s.seed?v.record:null;
  if(pb!=null&&s.target==null)put(info,'b','自己ベスト　'+pb+'点');
  if(s.kind==='custom')put(info,'small','練習 ・ 記録なし');
  const tools=put(b,'div',null,'gcGrade');
  if(!remote){
    if(s.kind!=='custom'||pass)button(tools,'挑戦状',()=>lab.api.share(data),'gcShare');
    if(s.mode===league&&s.seed===month()&&s.target==null&&data.score>0)
      button(tools,'月間順位',()=>{
        if(month()===s.seed)lab.api.league({...data,limit:3000});
        else lab.menu(1);
      },'gcLeague');
    button(tools,'試験を選ぶ',()=>lab.menu(),'gcOther');
    button(tools,'タイトル',()=>lab.host.back(),'gcHome');
  }
  if(s.kind!=='custom'&&window.asobiShare?.mount){
    const anchor=put(b,'span');anchor.id='gcPoster';anchor.hidden=true;
    window.asobiShare.mount(anchor,'gravity-crash',[
      data.score+'点',s.name,rig.safe+' 手成功',label(rig.current.p)+'　判定時までの最大傾斜 '+Math.round(rig.current.tilt*180/Math.PI)+'°',
    ],{imageOnly:true,best:pb&&s.target==null?s.name+' '+pb+'点':undefined});
    for(const e of b.querySelectorAll('#gcPoster + .asobi-share-result button'))if(e.textContent==='成績・XP')e.remove();
  }
  if(card.locked)put(b,'small','保存を保護するため、新しい記録はこの画面内だけに反映しています。');
  const log=put(b,'details',null,'gcRecord');
  put(log,'summary','支柱ごとの結果');
  for(const [i,r] of rig.rows.entries()){
    const li=put(log,'div',null,'gcMark');
    put(li,'b',(remote?1+i%remote.seat.count+'P　':'')+label(r.p)+'　'+(r.passed?r.value+' 点':r.timeout?'振動':'転倒'));
    put(li,'small','支えの余裕 '+(r.after.support.length>=3?cm(r.after.margin):'—')+'　'+(r.elapsed/120).toFixed(2)+' 秒');
  }
  if(s.mode===duel)put(log,'small','全員が成功した周回の合計に生存100点。倒した人は0点。');
  b.parentElement.scrollTop=0;
}
