import {stage,expedition,restore,describe,seedFor} from './expedition.js';
import {guardian} from './guardian.js';
import atlas from './atlas.js';
import {map,chapter} from './map.js';
import {logbook,saveStage,validStage} from './records.js';
import {dateSeed,randomSeed} from '../core/vault.js';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('ja-JP');
const points=pairs=>pairs.reduce((l,v,i)=>{if(!(i%2))l.push([v,pairs[i+1]]);return l;},[]);
const today=()=>window.AsobiNext.jst(Date.now()).slice(0,7);
const names={story:'星の航路',practice:'練習',replay:'再生中',endless:'遠征',monthly:'月間15手戦',
  duel:'15手戦',relay:'通信協力',pair:'交代協力',challenge:'挑戦状'};

export function attach(port){
  const api=window.AsobiNext,Engine=expedition(port.Base);
  const boss=$('orbitBoss'),picker=$('orbitChoices'),help=$('orbitHint');
  const hero=$('target').previousElementSibling,mark=$('time').previousElementSibling;
  const left=$('obstacles').parentElement;
  const list=$('result'),ordinaryChildren=new Set([...list.children]);
  const record=api.challenge('stars');
  const invited=validStage(record?.params?.level)&&record.seed===atlas[record.params.level-1][0]&&record.score>=0?record:null;
  const storage=logbook,read=()=>storage.read();
  let active,remote=[],queue=[],pumping=false,currentTurn=0,expected=false;
  const chart=map({read,launch,resume,party,storage,
    challengeText:invited?invited.params.level+'面　'+fmt(invited.score)+'点に挑戦':'',
    challenge:()=>launch(invited.params.level,'challenge'),
    practice:(n=1)=>launch(n,'practice'),
    showReplay:n=>launch(n,'replay')});
  function route(){
    if(location.hash==='#study-chain')return launch(1,'practice');
    chart.open(invited?'play':['relay','duel'].some(x=>api.roomInvite(x))?'party':'story');
  }
  function prepare(g){
    boss.hidden=!g.config||g.config.type!=='guard';
    picker.hidden=true;
    help.hidden=true;
    hero.textContent=g.config?'GOAL':'TARGET';
    mark.textContent=g.config?'CHAIN':'TIME';
    $('choose').textContent=g.config?'星図へ戻る':'難易度を選ぶ';
    $('retry').hidden=false;
    for(const node of list.children)if(!ordinaryChildren.has(node))node.hidden=!!g.config;
    if(!g.config){active=null;return;}
    port.combo=g.peak;
    if(!boss.hidden){
      boss.innerHTML=guardian(g.config.world,g.config.tone)+'<div><strong></strong><span></span><i></i></div>';
      boss.querySelector('strong').textContent=g.config.boss;
      boss.style.setProperty('--hue',String(g.config.tone));
    }
    help.hidden=!(active.kind==='practice'||active.kind==='replay'||active.kind==='story');
    help.textContent=active.kind==='practice'?'手本の一手':active.kind==='replay'?'再生を終了':'ヒント';
    $('timeBox').classList.remove('urgent');
    $('orbitHint').onclick=()=>{
      if(g!==port.game||!port.playing)return;
      if(active.kind==='replay'){
        port.toMenu();chart.open('journal');return;
      }
      if(g.busy)return;
      const solution=points(atlas[g.config.id-1][1]);
      const follows=g.actions.every((p,i)=>solution[i]&&p[0]===solution[i][0]&&p[1]===solution[i][1]);
      const pair=follows&&solution[g.actions.length];
      if(!pair){
        port.hint(g.possible());
        port.toast('今の盤面で消せる場所を表示');return;
      }
      port.hint(pair);
      if(active.kind==='practice')port.exchange(...pair);
    };
  }
  function menu(){
    if(active?.online&&api.roomActive())api.closeRoom();
    active=null;remote=[];queue=[];expected=false;
    prepare({});
  }
  function hud(g){
    if(!active)return;
    const c=g.config,n=g.actions.length,role=active.kind==='pair'?n%2:currentTurn;
    $('modeTag').textContent=active.kind==='story'?'STAGE '+c.id:
      active.kind==='endless'?'遠征 '+active.run.round:names[active.kind];
    $('score').textContent=fmt(g.score);$('target').textContent=fmt(g.target);
    $('moves').textContent=g.moves;
    $('time').textContent=g.peak+'×';
    $('obstacles').textContent=fmt(g.left);
    left.setAttribute('aria-label','残り'+g.left);
    $('objectiveStatus').textContent=c.type==='guard'?'弱点　'+g.weak+'の宝石':describe(c);
    $('progress').style.width=Math.min(100,100*g.progress/Math.max(1,g.target))+'%';
    if(c.type==='guard'){
      boss.querySelector('span').textContent=' HP '+g.left+' / '+g.target;
      boss.querySelector('i').style.transform='scaleX('+g.left/g.target+')';
    }
    const turn=(active.kind==='pair'||active.kind==='relay')?
      (role+1)+'Pの番'+(active.kind==='relay'&&role===active.index?'（あなた）':'')+'　':'';
    $('status').textContent=turn+(active.kind==='practice'?'記録なし。手本の一手で解き方を確認。':
      active.kind==='replay'?'手順を再生中　'+n+' / '+active.path.length:
      active.kind==='challenge'?fmt(invited.score)+'点に挑戦。'+g.tip:g.tip);
    if(active.kind==='story'&&n===0&&g.config.id===1)port.hint(points(atlas[0][1])[0]);
  }
  function enter(details,g){
    chart.close();
    active={...details,token:details.token||String(randomSeed())};
    queue=[];remote=[];pumping=false;expected=false;currentTurn=0;
    port.start('orbit',g);
    hud(g);
    if(active.kind==='practice')port.hint(points(atlas[g.config.id-1][1])[0]);
    if(active.kind==='replay'){
      const owner=active;
      (async()=>{
        for(const p of owner.path){
          await new Promise(resolve=>setTimeout(resolve,340));
          while(active===owner&&port.paused)await new Promise(resolve=>setTimeout(resolve,200));
          if(owner!==active||!port.playing)break;
          await port.exchange(...p,true);
        }
      })();
    }
  }
  function runStage(run){
    const id=run.round%5===0?25*(1+Math.floor((run.round-1)/5)%12):
      1+25*Math.min(11,Math.floor((run.round-1)/4))+seedFor(run.seed,run.round)%24;
    enter({kind:'endless',run},new Engine(chapter(id)));
  }
  async function launch(id,kind='story',partyInfo={}){
    const data=read();
    if(kind==='endless'){
      if(data.run&&!confirm('途中の遠征を終了し、新しい遠征を始めますか？'))return;
      const run={seed:randomSeed(),round:1,score:0};
      await storage.change(d=>{d.run=run;});
      return runStage(run);
    }
    if(kind==='story'&&data.pause&&!(port.game?.dead&&data.pause.token===active?.token)){
      if(data.pause.id===id)return resume();
      if(!confirm('別の面を始めると途中の盤面は切り替わります。続けますか？'))return;
    }
    if(kind==='monthly')return enter({kind,month:today()},new Engine(stage(20,dateSeed(today(),135),'duel')));
    if(kind==='pair'||kind==='relay'||kind==='duel'){
      const seed=partyInfo.seed||randomSeed();
      const level=kind==='duel'?20:kind==='relay'?25*(1+seed%12):25*(1+Math.floor((id-1)/25));
      return enter({kind,online:kind!=='pair',...partyInfo},new Engine(stage(level,seed,kind)));
    }
    if(!validStage(id))return;
    const spec=chapter(id);
    if(kind==='replay'){
      const path=data.stages[id]?.path;
      const end=await restore(Engine,spec,path);
      if(!end?.won){$('orbitMessage').textContent='保存した手順を確認できません。元の記録を残しました。';return;}
      return enter({kind,path},new Engine(spec));
    }
    chart.set(id);
    return enter({kind},new Engine(spec));
  }
  async function resume(kind){
    const {pause,run}=read();
    if(kind==='endless'&&run)return runStage(run);
    if(!pause)return;
    const g=await restore(Engine,chapter(pause.id),pause.path);
    if(!g||g.dead){$('orbitMessage').textContent='途中の盤面を復元できません。保存データを維持しました。';return;}
    enter({kind:'story',token:pause.token},g);
  }
  function allow(g,a,b){
    if(active.kind==='replay')return false;
    if(active.kind!=='relay')return true;
    if(expected||currentTurn!==active.index||queue.length){
      port.toast('ほかの人の手が終わるのを待とう');return false;
    }
    expected=true;
    if(!api.move({a,b,ply:g.actions.length}))port.toast('再接続後にこの一手を送信します');
    return false;
  }
  function step(g){
    if(!active)return;
    if(g.config.type==='guard'&&g.damage>0){
      port.toast(g.damage+' ダメージ');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        boss.querySelector('svg')?.animate([{transform:'translateX(-5px)',filter:'brightness(2)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:280});
    }
    if(active.kind==='story'&&!g.dead){
      const pause={token:active.token,id:g.config.id,path:structuredClone(g.actions)};
      storage.change(d=>{d.pause=pause;}).then(ok=>{if(!ok&&storage.problem)port.toast(storage.problem);});
    }
    hud(g);
  }
  function party(kind){
    chart.close();
    const relay=kind==='relay';
    api.room({mode:kind,mount:document.querySelector('.game-head'),label:relay?'星空リレー':'15手の決闘',cooperative:relay,maxPlayers:4,unit:'点',
      onStart:info=>launch(0,kind,info),
      onState:msg=>{
        if(active?.online&&msg.status==='play'){
          remote=msg.players.filter(e=>!e.out).map(e=>e.index);
          if(!remote.includes(currentTurn)&&remote.length)currentTurn=remote.find(i=>i>currentTurn)??remote[0];
          hud(port.game);
        }
      },
      onMove:msg=>{
        if(active?.kind!=='relay')return;
        queue.push(msg);
        void pump();
      },
      onLeave(){if(active?.online&&port.playing){active=null;port.toMenu();}}
    });
  }
  async function pump(){
    if(pumping)return;
    const g=port.game;
    pumping=true;
    while(queue.length&&port.game===g&&active?.kind==='relay'&&port.playing){
      if(port.paused){await new Promise(resolve=>setTimeout(resolve,150));continue;}
      const {index,move}=queue.shift();
      if(move.ply<g.actions.length)continue;
      if(move.ply!==g.actions.length||!g.legal(move.a,move.b)){
        port.toast('盤面が一致しません。再接続してください。');break;
      }
      currentTurn=remote.length?remote.find(i=>i>index)??remote[0]:(index+1)%active.count;
      if(index===active.index)expected=false;
      await port.exchange(move.a,move.b,true);
    }
    if(g===port.game)pumping=false;
  }
  function retry(){
    if(!active)return;
    const g=port.game;
    if(active.online)return;
    if(active.kind==='endless')return launch(0,'endless');
    if(active.kind==='replay')return launch(g.config.id,'replay');
    enter({kind:active.kind,month:active.month},new Engine(g.config));
  }
  function finished(g){
    const state=active,{kind,online,run}=state,{id}=g.config;
    const btn=(text,fn,primary=false)=>{
      const b=document.createElement('button');b.textContent=text;b.onclick=fn;
      if(primary)b.className='primary';
      picker.append(b);
    };
    picker.replaceChildren();picker.hidden=false;help.hidden=true;
    $('resultKicker').textContent=names[kind]+(kind==='story'?'　'+id+' 面':'');
    $('resultTitle').textContent=kind==='replay'?'再生終了':g.config.type==='race'?'15手終了！':
      g.won?g.config.type==='guard'?'守護獣を撃破！':'ステージクリア！':g.reason||'もう一度！';
    $('finalScore').textContent=fmt(g.score);
    $('best').textContent=kind==='story'&&g.won?'★'.repeat(g.stars)+'☆'.repeat(3-g.stars):'';
    $('resultText').textContent='最大 '+g.peak+' 連鎖　'+g.actions.length+' 手　'+
      (g.won?'達成':describe(g.config)+'まで残り '+g.left);
    $('retry').hidden=!!online;
    $('choose').textContent='星図へ戻る';
    if(kind==='practice'||kind==='replay'){
      $('best').textContent='練習・再生　記録なし';
      if(location.hash==='#study-chain')btn('ガイドへ戻る',()=>{location.href='/dev/platform/features/guides/crystal-pop/index.html';});
      return;
    }
    const data={mode:kind==='story'||kind==='challenge'?'star-'+id:kind,label:names[kind]+(kind==='story'?' '+id+'面':''),
      score:g.score,unit:'点',won:g.won,highlight:g.peak>=5||g.config.type==='guard'&&g.won};
    if(kind==='story'||kind==='challenge'){
      const old=read().stages[id]?.score;
      if(kind==='story'){
        if(g.won){
          saveStage(g,state.token);
          if(id<300)btn('次の面へ',()=>launch(id+1),true);
          $('best').textContent+='　'+(!old?'初クリア':g.score>old?'自己ベスト更新':'最高 '+fmt(old)+'点');
        }else storage.change(d=>{if(d.pause?.token===state.token)d.pause=null;});
      }else $('best').textContent=fmt(invited.score)+'点との差　'+(g.score-invited.score>0?'＋':'')+fmt(g.score-invited.score);
      btn('挑戦状',()=>api.share({...data,mode:'stars',seed:g.config.seed,params:{level:id}}));
    }
    if(kind==='endless'){
      const next={...run,score:run.score+(g.won?g.score:0),round:run.round+1};
      data.score=next.score;
      storage.change(d=>{if(d.run?.seed===run.seed)d.run=g.won?next:null;});
      $('best').textContent='遠征合計 '+fmt(next.score)+'点　'+(g.won?run.round:run.round-1)+'面突破';
      if(g.won)btn('遠征を続ける',()=>runStage(next),true);
      if(!g.won&&next.score>0)btn('月間リーグ',()=>api.league(data));
    }
    if(kind==='monthly'&&today()===state.month)btn('月間リーグ',()=>api.league(data));
    if(online)api.post(g.score,kind==='duel'?g.actions:undefined);
    api.finish(data);
    if(storage.problem)$('resultText').textContent+='　'+storage.problem;
  }
  return {open:()=>chart.open(),route,prepare,menu,hud,allow,step,finished,retry};
}
