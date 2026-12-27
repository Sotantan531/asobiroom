import {Match,labels,partyMode,periodSeed} from './match.js';
import {stage} from './stage.js';
import {journal} from './memory.js';
import {randomSeed} from '../core/vault.js';
import {menu} from './menu.js';
import {results} from './score.js';
import {round} from './runner.js';
import {buzzer} from './buzzer.js';

const markup='__STUDIO__';
export async function create(game,questions,mute){
  const api=window.AsobiNext;
  if(!api||api.game!==game)throw Error('Game mismatch');
  const rush=game==='choice-ten',book=journal(game),room=window.AsobiRoom;
  const original=document.querySelector(rush?'main':'#viewport');
  const host=document.createElement('div');
  host.hidden=true;
  host.dataset.quiz=game;
  host.dataset.set=rush?'rush':'pit';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=markup;
  const style=document.createElement('link');
  style.rel='stylesheet';
  const loaded=new Promise((resolve,reject)=>{
    style.onload=resolve;
    style.onerror=()=>reject(Error('Studio style'));
  });
  style.href=new URL('studio.css',import.meta.url).href;
  root.append(style);
  document.body.append(host);
  try{await loaded;}catch(error){host.remove();throw error;}
  const $=id=>root.getElementById(id),scroll=root.querySelector('main');
  const screen=()=>$('frame').dataset.screen;
  const art=stage($('stage'),rush);
  const sound=buzzer(mute);
  const picker=menu({$,api,rush,start,party,book,questions});
  const name=rush?'ハイパードライブ':'落とし穴スタジオ';
  $('credit').textContent=rush?'TWO WAY RUSH':'DOBON QUIZ';
  $('brand').textContent=name;
  $('slogan').textContent=rush?'ゲートを抜けて、連続正解を伸ばそう':'11の答え。落とし穴は、ひとつ。';
  let state=null,runner,joined=false,practiceRoute=false,orig;
  function view(page,title){
    for(const id of ['play','select','result'])$(id).hidden=page!==id;
    $('frame').dataset.screen=page;
    $('marquee').hidden=page!=='select';
    $('title').textContent=title;
    $('title').focus({preventScroll:true});
    $('return').textContent=page==='select'?'‹ 通常版':joined?'退室':'‹ 戻る';
    $('guide').hidden=!practiceRoute||page==='play'||joined;
    scroll.scrollTop=0;
  }
  function home(tab){
    runner?.dispose();runner=null;
    state=null;
    view('select',rush?'2択ラッシュ':'ドボンクイズ');
    $('streak').textContent='';
    art.update({mode:'lobby',signal:null,seat:0,fever:false,side:0,filled:[]});
    picker.draw(tab);
  }
  function open(route){
    if(!host.hidden)return;
    orig={hidden:original.style.visibility,inert:original.inert};
    original.inert=true;
    original.style.visibility='hidden';
    host.hidden=false;
    const focus=rush?['2a1778adaa3ab889','7d8e4f4696f5a0ee','02feb34e9fbe7f6a']:
      ({'#study-last-mammals':'カモノハシ','#study-last-primes':'2','#study-last-songs':'ホルスト＝惑星'})[location.hash];
    const ids=rush?focus.map(id=>questions.findIndex(q=>q.uid===id)):
      [questions.findIndex(q=>q.words.includes(focus)&&['ペンギン','1','ショパン＝管弦楽曲《ボレロ》'].includes(q.bad))];
    practiceRoute=route&&(rush?location.hash==='#study-quiz':typeof focus==='string')&&ids.every(i=>i>=0);
    home(practiceRoute||route&&location.hash==='#review'?'study':route&&picker.invite()?'multi':'solo');
    if(practiceRoute)start('practice',{ids,lesson:focus});
  }
  function close(){
    runner?.dispose();
    art.close();sound.close();
    if(joined)api.closeRoom();
    state=null;runner=null;host.hidden=true;
    original.style.visibility=orig.hidden;original.inert=orig.inert;
    document.getElementById('studioDoor')?.focus({preventScroll:true});
    if(/^#(studio|review|study-|ch=|nr=)/.test(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
  }
  function start(type,options={},remote=null){
    const day=api.jst(Date.now());
    const {invitation}=options;
    const kind=invitation?.mode||type;
    if(partyMode(kind)!==!!remote||!labels[kind])return;
    runner?.dispose();
    const seed=remote?.seed||invitation?.seed||(kind==='daily'?periodSeed(game,day):
      kind==='monthly'?periodSeed(game,day.slice(0,7)):randomSeed());
    const m=new Match(game,kind,seed,options);
    if(options.lesson&&!rush&&kind==='practice'){
      const {positions,id,key}=m.current;
      m.used=positions.flatMap((pos,i)=>i===key||questions[id].words[pos]===options.lesson?[]:[i]);
      if(m.used.length!==9)throw Error('Lesson must leave two options');
    }
    state={m,invitation,options,remote,day};
    view('play',invitation?labels.challenge:labels[kind]);
    runner=round(state,{$,api,questions,art,sound,game,finish,scroll});
  }
  function finish(){
    if(!state||screen()!=='play')return;
    runner=null;
    view('result',name);
    art.update({mode:'lobby',filled:[],signal:null,fever:state.m.winner});
    results(state,{api,root:$('result'),questions,start,home,weak:picker.weak,online:()=>joined});
  }
  function party(mode){
    if(joined)return;
    sound.prime();
    api.room({mode,label:(rush?'2択':'ドボン')+' '+labels[mode],mount:$('dock'),maxPlayers:8,
      cooperative:mode==='relay',unit:'点',
      onStart(info){
        joined=true;
        start(mode,{},info);
      },
      onMove:packet=>runner?.consume(packet),
      onState:msg=>runner?.seats(msg),
      onLeave(){
        const wasPlaying=joined;joined=false;
        if(!host.hidden&&wasPlaying)home('multi');
      }
    });
  }
  const quit=$('quit');
  $('return').onclick=()=>{
    if(screen()==='select'){close();return;}
    if(screen()==='result'){if(joined)api.closeRoom();else home();return;}
    quit.querySelector('p').textContent=joined?'退室します。ほかの参加者はプレイを続けられます。':'進行中の得点は残りません。';
    quit.showModal();
    if(!joined)room?.pause();
  };
  quit.onclose=()=>{if(!joined)room?.resume();};
  $('end').onclick=()=>{quit.close();if(joined)api.closeRoom();else home();};
  $('resume').onclick=()=>quit.close();
  $('guide').onclick=()=>location.assign('/dev/platform/features/guides/'+game+'/');
  const active=()=>!host.hidden&&screen()==='play';
  window.addEventListener('keydown',e=>{
    if(host.hidden||quit.open||document.querySelector('dialog[open]')||room?.clock.paused)return;
    if(e.key==='Escape'){e.preventDefault();$('return').click();return;}
    if(active())runner?.key(e);
  },true);
  root.addEventListener('click',ev=>{
    if(ev.target.closest('button')&&!ev.target.closest('#answers'))sound.press();
  },true);
  if(rush){
    let point=null;
    $('art').addEventListener('pointerdown',e=>{if(e.isPrimary)point=[e.clientX,e.clientY];});
    $('art').addEventListener('pointercancel',()=>{point=null;});
    $('art').addEventListener('pointerup',e=>{
      if(!e.isPrimary||!point)return;
      const dx=e.clientX-point[0],dy=e.clientY-point[1];point=null;
      if(Math.abs(dx)>Math.max(42,Math.abs(dy)*2)&&active()&&!quit.open)runner?.input(dx>0?1:0);
    });
    $('art').style.touchAction='pan-y';
  }
  return {open,active,online:()=>joined&&api.roomActive()};
}
