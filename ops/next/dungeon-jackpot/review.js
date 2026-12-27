import {el,button,icon,row,note,facts,group,description,picture,recap,stats,option} from './widgets.js';
import {restore,pack,glory,epilogue,endings,trials,result} from './journey.js';
import {orders,items,sets,slotOf,bonus,slots} from './relics.js';
import {titles} from './journal.js';
import {animateAction,reels} from './ritual.js';
import {souvenir} from './souvenir.js';

export function finish(ui,s,back,archive=false){
  const practice=ui.practice();
  const [title,story]=endings[epilogue(s)];
  const box=ui.screen('ending',practice?'練習の結果':archive?'旅の記録':s.won?'登頂成功':'旅の終わり',title,story,null);
  ui.show(picture(s,s.won?'victory':'fallen'),description(s),glory(s).toLocaleString('ja-JP')+' pt');
  facts(box,[['撃破',s.defeated+'体'],['救出',s.spirits.length+'/3'],['構え崩し',s.breaks+'回']]);
  stats(box,s);
  const current=ui.store.data;
  if(!practice){
    const target=ui.challenge;
    if(target&&target.seed===s.seed&&target.trial===s.trial&&target.order===s.order){
      const diff=glory(s)-target.score;
      note(box,'挑戦状の目標 '+target.score+' pt　'+(diff>=0?'達成 ＋'+diff+' pt':'あと'+(-diff)+' pt'));
    }
    note(box,'最高記録　'+trials[s.trial]+' '+current.best[s.trial]+' pt　・　塔の番号 '+s.seed);
    const controls=row(box);
    button(controls,'旅を再生','spireReplay',()=>review(ui,s,()=>finish(ui,s,back,archive)));
    button(controls,'結果画像','spireImage',()=>souvenir(ui,s,()=>finish(ui,s,back,archive)));
    if(window.AsobiNext?.share)button(controls,'挑戦状','spireShare',()=>window.AsobiNext.share(result(s)));
    const earned=titles.filter(t=>t[3](s));
    if(earned.length)note(box,'この旅で達成　'+earned.map(t=>t[1]).join('・'));
  }else note(box,'練習は旅の記録、図鑑、称号、共有の対象外です。');
  const detail=el(box,'details');
  el(detail,'summary','階ごとの出来事');
  for(const log of s.log){
    const block=group(detail,'spBlock');el(block,'b',log.floor+'階　'+log.route);note(block,log.event);
  }
  ui.foot(practice?'練習を終える':archive?'記録へ':'塔の入口へ','spireBack',back,true);
  if(!practice&&!current.active)ui.foot('同じ塔に再挑戦','spireRetry',()=>ui.beginRun(s.seed,s.order,s.trial));
}
const asDate=n=>new Date(n).toLocaleDateString('ja-JP');
export function collection(ui,key){
  const data=ui.store.data;
  const box=ui.screen('archive','塔の書庫','旅の記録と図鑑','',null);
  ui.show({kind:'hero',area:1,order:1},'逆さの塔');
  const tabs=row(box);
  for(const [id,label] of [['runs','記録'],['relics','装備'],['medals','称号'],['stories','結末']]){
    const b=button(tabs,label,'spireShelf'+id,()=>collection(ui,id));
    b.setAttribute('aria-pressed',String(id===key));
  }
  if(key==='runs'){
    facts(box,[['登頂',data.ascended+'回'],['薄明 最高',data.best[0]+' pt'],['奈落 最高',data.best[1]+' pt']]);
    note(box,data.runs.length?'直近8回の終了記録です。記録を再生し、途中の行動から練習できます。':'旅を終えると、ここから振り返ることができます。');
    for(const [i,r] of data.runs.entries()){
      const btn=button(box,'','spireRun'+i,()=>finish(ui,restore(r.game),()=>collection(ui,key),true),'spChoice');
      icon(btn,r.ending?'cup':'history');
      const block=group(btn),top=group(block,'spTitleRow');
      el(top,'b',endings[r.ending][0]);el(top,'em',r.points+' pt');
      el(block,'small',asDate(r.date)+'　'+trials[r.game.trial]+'　'+orders[r.game.order][0]);
    }
  }else if(key==='relics'){
    note(box,'発見 '+Object.keys(data.discovered).length+' / '+items.length+'。同じ紋を2つ以上揃えると共鳴します。');
    for(const [i,[name,color,power]] of sets.entries()){
      const block=group(box,'spBlock');block.style.setProperty('--sp-color',color);
      el(block,'h3',name+'の紋');note(block,power);
      for(const id of [i,i+6,i+12]){
        const date=data.discovered[id],item=el(block,'details');
        el(item,'summary',slots[slotOf(id)]+'　'+(date?items[id][0]:'未発見'));
        if(date){
          note(item,'初発見 '+asDate(date)+'　'+items[id][3]);
          note(item,[1,2,3].map(n=>bonus(id,n)).join(' ／ '));
        }else note(item,i>=3?'強敵や守護者、祭壇を狙ってみよう。':'宝物庫、旅商人、出発時の装備を確認しよう。');
      }
    }
  }else{
    const achievements=key==='medals';
    const dates=achievements?data.trophies:data.stories;
    const list=achievements?titles:endings.map(([name,story],i)=>[i,name,story]);
    note(box,'発見 '+Object.keys(dates).length+' / '+list.length);
    for(const [id,name,detail] of list){
      const block=group(box,'spBlock');
      el(block,'h3',dates[id]||achievements?name:'未発見');
      if(dates[id])note(block,asDate(dates[id])+' 獲得');
      note(block,dates[id]||achievements?detail:'救出する灯の数で結末が変わります。');
    }
  }
  ui.foot('塔の入口へ','spireBack',ui.home,true);
}

function keyframes(s){
  const out=[],start=pack(s);let step=0;
  for(const log of s.log){
    out.push([step,log.floor+'階　'+log.route]);
    step+=3;
    if(log.turns.length)out.push([step,log.floor+'階　戦闘開始']);
    step+=log.turns.length;
    const phase=restore(start,step);
    if(phase.phase==='loot')step++;
    if(log.hp&&phase.choice?.spirit)step++;
    if(step<start.actions.length)step++;
  }
  return out;
}
function kind(s){
  if(s.phase==='duel')return 'duel';
  if(s.phase==='route'||s.phase==='ready')return 'gates';
  if(s.phase==='loot')return 'loot';
  if(s.phase==='rescue')return 'wisps';
  if(s.phase==='ending')return s.won?'victory':'fallen';
  return 'hero';
}
function title(s){
  return {route:'分岐',ready:'能力の抽選前',supply:'探索の準備',duel:'戦闘 '+(s.duel?.turn+1)+'手目',
    loot:'戦利品と探索',rescue:'灯の精',verdict:'探索後',ending:'結末'}[s.phase];
}
export function review(ui,s,back){
  const record=pack(s),total=record.actions.length,all=keyframes(s);
  function open(at){
    const frame=restore(record,at);
    const box=ui.screen('replay','旅の再生　・　'+at+' / '+total,(frame.index+1)+'階　'+title(frame),'',frame);
    const update=frame.duel?.last?recap(frame.duel.last):frame.choice?.name||'扉を選ぶ前';
    ui.show(picture(frame,kind(frame)),update);
    const jump=option(box,'spireJump','場面を選ぶ',all.map(x=>x[1]),all.reduce((i,a,k)=>a[0]<=at?k:i,0),i=>open(all[i][0]));
    jump.setAttribute('aria-label','記録の場面');
    const slider=el(box,'input');slider.type='range';slider.id='spireSeek';slider.min=0;slider.max=total;slider.value=at;
    slider.setAttribute('aria-label','手順を選択');
    slider.onchange=()=>open(Number(slider.value));
    const controls=row(box);
    button(controls,'前の手','spirePrior',()=>open(at-1)).disabled=!at;
    button(controls,'次の手','spireLater',()=>open(at+1)).disabled=at===total;
    if(frame.phase==='supply')reels(box,frame,frame.draw);
    stats(box,frame);
    if(at!==total)button(box,'この手から練習','spirePractice',()=>ui.train(frame,()=>open(at)));
    note(box,'再生・練習では中断記録、称号、点数は更新されません。');
    ui.foot('戻る','spireBack',back);
    ui.foot(at===total?'最初から':'連続再生','spirePlay',()=>play(at===total?0:at),true);
  }
  function play(at){
    if(at>=total)return open(total);
    const prev=restore(record,at),next=restore(record,at+1);
    const move=prev.phase==='duel'?next.duel.last:null;
    function pause(){open(at+1);}
    function hold(){
      const box=ui.screen('replayLive','再生中　・　'+(at+1)+' / '+total,(next.index+1)+'階　'+title(next),'',next);
      const noteText=next.phase==='duel'?next.duel.e.name:next.log.at(-1)?.event;
      ui.show(picture(next,kind(next)),move?recap(move):next.choice?.name||'次の扉へ');
      if(next.phase==='supply')reels(box,next,next.draw);
      if(noteText)note(box,noteText);
      stats(box,next);
      ui.foot('停止','spireHalt',pause,true);
      ui.later(ui.settings.pace===1?512:1113,()=>play(at+1));
    }
    if((move||prev.phase==='ready')&&!ui.settings.calm&&ui.settings.pace!==2){
      animateAction(ui,next,{name:prev.phase,move},hold);
      ui.foot('停止','spireHalt',pause);
    }else hold();
  }
  open(0);
}
