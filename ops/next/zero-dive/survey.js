import {vessels,catalog} from './creatures.js';
import {log,amount,missed,resumable,depth} from './records.js';
import {explorer} from './explore.js';
import {helm} from './voyage.js';
import {water} from './water.js';

const markup='__SURVEY__';

export async function create(info){
  const api=window.AsobiNext;
  if(api?.game!=='zero-dive')throw Error('Game mismatch');
  const host=document.createElement('div');
  host.hidden=true;host.id='researchVessel';
  const root=host.attachShadow({mode:'open'});root.innerHTML=markup;
  const $=id=>root.getElementById(id);
  const style=document.createElement('link');
  style.rel='stylesheet';style.href=new URL('survey.css',import.meta.url).href;
  const loaded=new Promise((resolve,reject)=>{
    style.onload=resolve;style.onerror=()=>reject(Error('Survey style'));
  });
  root.append(style);document.body.append(host);
  try{await loaded;}catch(err){host.remove();throw err;}
  const {scenes,questions}=info,lookup=new Map(questions.map(q=>[q.id,q]));
  const panel=$('panel');
  const day=()=>api.jst(Date.now()),page=()=>$('console').dataset.page;
  const unlocked=()=>Math.max(info.stats().best,log.read().zone);
  const h=(tag,cls,...children)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    el.append(...children);
    return el;
  };
  const intro=(kicker,title,...more)=>h('div','intro',h('div','kicker',kicker),h('h2','',title),...more);
  const text=(s,cls='')=>h('p',cls,s);
  const button=(id,title,action,cls='',desc='')=>{
    const label=h('span','',title);
    if(desc)label.append(h('small','',desc));
    const b=h('button',cls,label);
    b.type='button';if(id)b.id=id;
    b.onclick=action;
    return b;
  };
  const number=n=>n.toLocaleString('ja-JP');
  let back,settings='auto',prior,guide=false,alertTimer,challenge,routeError='';
  const output=kind=>{
    $('quality').textContent=kind;
    $('quality').title='画質を変更';
    $('quality').setAttribute('aria-label',kind+'・画質を変更');
  };
  const ocean=water($('water'),output);
  const warn=(message=log.problem)=>{
    $('warn').textContent=message;
    $('warn').hidden=!message;
  };
  function flash(value){
    clearTimeout(alertTimer);
    $('flash').textContent=value;
    if(value)alertTimer=setTimeout(()=>{$('flash').textContent='';},2700);
  }
  function display(key,title,{zone=0,kind='menu',ship=log.read().ship,focus=0,
      tag='',go=home,returnText='‹ 戻る',camera,drills=false}={}){
    explore?.dispose();
    $('console').dataset.page=key;
    $('caption').textContent=title;
    $('caption').focus({preventScroll:true});flash('');
    $('back').textContent=returnText;
    $('back').disabled=false;back=go;
    $('guide').hidden=!drills&&!guide;
    $('camera').hidden=!camera;$('camera').onclick=camera??null;
    $('camera').disabled=false;
    $('cross').hidden=key!=='photo';
    $('gauge').hidden=['photo','caught','dock','inspect'].includes(key);
    $('screenLabel').textContent=tag;
    $('meters').textContent=number(scenes[zone].depth)+' m';
    $('place').textContent=scenes[zone].place;
    $('gauge').replaceChildren(...scenes.map((_,i)=>h('span',i<zone?'passed':i===zone?'here':'')));
    $('gauge').setAttribute('aria-label','現在地 '+scenes[zone].place+'・'+number(scenes[zone].depth)+' m');
    panel.replaceChildren();$('side').scrollTop=0;
    warn();
    if(key!=='caught')ocean.update({kind,zone,ship,focus,pan:0});
  }
  const context={info,api,day,questions,lookup,scenes,unlocked,ocean,panel,page,$,h,text,intro,button,number,flash,warn,display,home};
  const explore=explorer(context);
  const trip=helm({...context,explore});
  function home(){
    trip.clear();
    const state=log.read(),ready=resumable(state,lookup);
    const count=amount(state),review=missed(questions,info.stats()).length;
    display('menu','調査艇',{go:close,returnText:'‹ 通常版',tag:'調査艇 '+vessels[state.ship].name});
    const itinerary=ready?'航海の続きから':'調査航海に出る';
    const subtitle=ready? (ready.mode==='daily'?'今日の航路　':'')+'第'+(ready.attempts.length+1)+'問 ／ '+number(scenes[depth(ready,lookup)].depth)+' m':
      '10問に挑戦　正解すると次の海域へ';
    panel.append(intro('深海ゼロダイブ　/　調査記録 '+state.dives+' 回','竜宮城への調査航海',
      text('0を足して答えを作ろう。海で出会った生き物はカメラで撮って図鑑に残せます。','muted')));
    if(challenge){
      const box=h('div','',text('届いた挑戦状　目標 '+number(challenge.score)+'点','gold'),
        button('join','同じ10問で挑戦',()=>trip.start('challenge',challenge),'big sun'));
      box.id='challenge';panel.append(box);
    }
    if(routeError){panel.append(text(routeError,'gold'));routeError='';}
    panel.append(button('depart',itinerary,()=>ready?trip.continue(ready):trip.start('survey'),'big primary',subtitle));
    if(ready)panel.append(button('fresh','新しい航海を始める',()=>trip.start('survey')));
    panel.append(
      h('div','twins',button('daily','今日の航路',()=>trip.start('daily'),'',
          day().slice(5).replace('-','月')+'日　共通10問'),
        button('practice','練習・復習',training,'','単位3問 ／ 復習'+review+'問')),
      h('hr',''),
      h('div','row',button('expedition','自由探査',()=>explore.map(unlocked()),'',(unlocked()+1)+' / 11 海域'),
        button('album','撮影図鑑',()=>explore.index(),'',count+' / '+catalog.length+' 種'),
        button('vessels','調査艇',()=>explore.dock(state.ship),'',vessels.filter(x=>x.goal<=count).length+' / 3 隻')),
      text('到達した海域には自由探査で戻れます。撮影した写真はこの端末だけに保存します。','muted optional'));
  }
  function training(){
    const n=missed(questions,info.stats()).length;
    display('training','練習・復習',{drills:true,zone:0,tag:'練習航海'});
    panel.append(intro('トレーニング','0の付け方を練習',text('練習は本番のスコアや実績、ランキングには入りません。','muted')),
      button('units','単位の練習',()=>trip.start('units'),'big primary','時間と光の速さの3問'),
      button('review','間違えた問題を復習',()=>n?trip.start('review'):empty(),'big',n+'問から最大10問'),
      text('この端末に残る通常版と調査航海の誤答を集めます。正解した問題は復習リストから外れます。','muted'));
  }
  function empty(){
    display('empty','復習航海',{drills:true});
    panel.append(intro('復習リスト','今は復習する問題がありません',
      text('通常版や調査航海で間違えた問題がここに集まります。')),
      button('units','単位の3問を練習',()=>trip.start('units'),'big primary'),
      button('menu','調査艇に戻る',home));
  }
  function audio(){
    $('audio').textContent=info.muted()?'音 OFF':'音 ON';
    $('audio').setAttribute('aria-pressed',String(!info.muted()));
  }
  function open(route){
    if(!host.hidden)return;
    const modal=document.querySelector('.modalWrap:not(.hidden)');
    prior={focus:document.activeElement,modal,inert:modal?.inert,visibility:modal?.style.visibility};
    if(modal){modal.inert=true;modal.style.visibility='hidden';}
    host.hidden=false;
    guide=route.startsWith('#study-');routeError='';challenge=null;
    if(route.startsWith('#ch=')){
      const link=api.challenge('survey');
      if(link?.params.edition===1&&link.score>=0&&link.score<=1000&&link.score%100===0)challenge=link;
      else routeError='この挑戦状は読み込めません。新しい航海を選べます。';
    }
    audio();
    if(route==='#study-units')trip.start('units');
    else if(route==='#study-revisit'){
      if(missed(questions,info.stats()).length)trip.start('review');
      else empty();
    }else home();
  }
  function close(){
    host.hidden=true;explore.dispose();ocean.close();clearTimeout(alertTimer);
    if(prior?.modal){
      prior.modal.inert=prior.inert;prior.modal.style.visibility=prior.visibility;
    }
    const trigger=prior?.focus?.matches('[data-survey]')?prior.focus:prior.modal?.querySelector('[data-survey]');
    trigger?.focus({preventScroll:true});prior=null;
    if(/^#(?:survey|study-(?:units|revisit)|ch=.+)$/.test(location.hash))
      history.replaceState(history.state,'',location.pathname+location.search);
  }
  $('audio').onclick=()=>{info.toggleAudio();audio();};
  $('quality').onclick=()=>{
    if(page()==='caught'){flash('撮影結果を閉じると画質を変えられます。');return;}
    settings=({auto:'eco',eco:'flat',flat:'auto'})[settings];
    ocean.quality(settings);
    flash(({eco:'省電力・軽量モデル',flat:'軽量・2D表示',auto:'自動・3D優先'})[settings]);
  };
  $('back').onclick=()=>back?.();
  const keyboard=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||host.hidden)return;
    if(e.key==='Escape'){$('back').click();e.preventDefault();return;}
    if(trip.key(e)||explore.key(e))e.preventDefault();
  };
  root.addEventListener('keydown',keyboard);
  // A pointer click on the canvas or a newly disabled +/- button releases
  // focus to the body. Leave all other controls (e.g. pause, share) alone.
  document.addEventListener('keydown',e=>{
    if(e.target===document.body&&!e.defaultPrevented)keyboard(e);
  });
  return {open,visible:()=>!host.hidden,active:()=>!host.hidden&&trip.active()};
}
