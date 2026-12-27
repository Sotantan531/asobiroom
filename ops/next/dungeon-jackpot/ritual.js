import {labels,letters} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {el,group,picture,note,description,recap} from './widgets.js';

export function reels(box,s,draw,animate=false){
  const lettersBox=group(box,'spBurst');
  const bulbs=letters.map(l=>el(lettersBox,'b',l));
  const frame=group(box,'spReels');
  const slots=labels.map((l,i)=>{
    const item=group(frame,s.choice.ids.includes(i)?'up':'');el(item,'small',l);
    const num=el(item,'b','—');
    return {num,item};
  });
  function show(p,launch=.243,audio=null){
    if(!draw)return;
    draw.feverHits.forEach((v,i)=>bulbs[i].classList.toggle('on',!!v&&p>.047*i));
    slots.forEach(({num,item},i)=>{
      if(num.dataset.stop)return;
      const stop=p>=launch+.089*i;
      const v=draw.pending[i];
      num.textContent=stop?'+'+v:String(1+(Math.floor(p*53)+7*i)%20);
      if(stop){
        num.dataset.stop='1';
        if(v>=10)item.classList.add(v>=15?'rare':'big');
        audio?.tone(366+v*24,.117,.058,0,'triangle',620+v*33);
      }
    });
  }
  if(draw&&!animate)show(1);
  return show;
}
function descending(audio){
  audio.tone(162,.26,.11,0,'sine',59);
  audio.tone(690,.21,.056,.07,'noise',109);
}
export function animateAction(ui,s,change,done){
  const {audio}=ui;
  const move=change.move;
  let ended=false,cue=0;
  const finish=()=>{
    if(ended)return;
    ended=true;ui.stop();
    if(s.phase==='ending')audio.effect(s.won?'win':'down',s.won);
    else if(move&&!move.enemy)audio.effect('loot',s.duel.e.boss);
    else if(move?.charge)audio.effect('enter');
    else if(!move&&(s.draw.feverActive||s.draw.globalFreeze))audio.effect('loot',true);
    done();
  };
  if(ui.settings.calm||ui.settings.pace===2){finish();return;}
  if(!move){
    const draw=s.draw;
    const box=ui.screen('rolling',(s.index+1)+'階 ・ '+s.choice.name,'能力を抽選中','',null);
    const paint=reels(box,s,draw,true);
    note(box,'出目は抽選開始時に記録しました。一括停止しても変わりません。');
    ui.foot('一括停止','spireSkip',finish,true);
    const hot=draw.feverActive||draw.globalFreeze;
    const banner=draw.globalFreeze?'時の凍結':draw.feverActive?'BURST':'';
    const base=picture(s,'hero');
    ui.animate(hot?3230:2020,p=>{
      const launch=hot?.372:.244;
      if(hot&&p>.229&&!cue){
        cue=1;descending(audio);audio.tone(1137,.716,.06,0,'sine',1840);
      }
      paint(p,launch,audio);
      ui.show({...base,p,freeze:draw.globalFreeze&&p>.23,burst:draw.feverActive&&p>.23},
        '6つの能力を強化',p>.23?banner:'',true);
    },finish);
    return;
  }
  const data=picture(s,'duel');
  const box=ui.screen('clash',description(s),move.name,'',null);
  const announce=el(box,'p','出目 ＋'+move.n,'spBonus');
  ui.foot('スキップ','spireSkip',finish,true);
  audio.effect(['strike','magic','guard','potion','magic'][move.a],move.a===4);
  if(move.a===4)audio.tone(190,.403,.095,0,'triangle',1420);
  ui.animate(move.a===4?1580:1070,p=>{
    if(p>=.332&&cue===0){
      cue=1;
      if(move.dealt)audio.effect('contact',move.crit||move.broke||move.a===4);
      if(move.broke)descending(audio);
    }
    if(p>=.704&&cue===1){
      cue=2;
      if(move.enemy&&!move.broke)audio.effect(move.dodge?'dodge':move.a===2?'block':'enemy');
    }
    const label=p<.342?move.name:p<.711?(move.crit?'会心！ ':'')+(move.dealt?move.dealt+' ダメージ':'回復 ＋'+move.heal):recap(move);
    if(announce.textContent!==label)announce.textContent=label;
    ui.show({...data,move,p},label,move.broke&&p>.401?'構え崩し':move.charge&&p>.651?'覚醒':'',true);
  },finish);
}
