import {desk,message} from './desk.js';
import {Course} from './course.js';
import {ledger,kinds,newRun} from './ledger.js';
import {mission,score,recipe} from './gates.js';
import {rings} from './rings.js';
import {vault} from './vault.js';
import {room} from './room.js';

const $=id=>document.getElementById(id);
const same=(a,b)=>a.level===b.level&&a.target===b.target&&a!==b;
const modes={ring:'studio-ring',tour:'studio-tour'};
export function studio(api,study,next,signal){
  const {sim,ui,controls}=api;
  const optics=rings(api),book=ledger(),archive=vault();
  let match,gate=null,flying=false,film,useGhost=false,viewer,viewing,loading=false;
  const live=next&&room(next,{
    wait(results=false){
      clear();match=null;
      board.wait(results);api.show('tsDesk');
    },
    begin(course){
      clear();match=course;card();
    },
    change(note){
      if(!match?.seat)return;
      if(match.ended)finish();
      if(api.page==='tsDesk'||gate&&!match.own){clear();card(note);}
    },
    leave(){
      clear();home();
    }
  });
  const play=()=>live?.play();
  function challenge(){
    const id=location.hash.match(/^#gate=(\d{1,2})$/);
    if(id&&Number(id[1])<30)return {kind:'ring',seed:Number(id[1])+1};
    const item=next?.challenge();
    if(!item)return null;
    for(const [kind,mode] of Object.entries(modes))
      if(item.mode===mode&&item.score>=0&&item.score<=(kind==='ring'?1000:3000)&&
        (kind!=='ring'||item.seed<=30))return {kind,seed:item.seed,score:item.score};
    return null;
  }
  function share(run,value){
    const one=run.kind==='ring';
    next?.share({mode:one?modes.ring:modes.tour,seed:run.seed,score:value,unit:'pt',
      label:one?mission(run.seed-1).name:kinds.tour});
  }
  const board=desk({
    next,book,vault:archive,room:play,begin,launch,movie,challenge,share,
    leave(){
      if(live?.joined)return play();
      clear();match=null;api.menu();
    }
  });
  function home(){
    if(live?.joined)return play();
    clear();match=null;board.home();api.show('tsDesk');
  }
  function clear(){
    if(viewing)viewer?.close();
    viewing=film=null;flying=false;
    gate=null;
    optics.init(null);
    $('app').classList.remove('tsPrecision');
    $('tsShot').hidden=true;
    $('cast').disabled=false;
    if($('tsDialog').open)$('tsDialog').close();
    if($('options').open)$('options').close();
  }
  function begin(data){
    if(live?.joined)return;
    clear();
    const old=!!data.log;
    const run=old?data:newRun(data.kind,data.seed,data.count);
    match=new Course(run);
    globalThis.AsobiNext?.activity?.(match.ended?'cancel':'start');
    if(!old)book.save(run);
    card();
  }
  function finish(){
    if(match.complete||!match.ended)return;
    const {seat,run,summary}=match;
    const value=summary.score;
    if(seat)live.finish(value);
    match.complete=true;
    api.sound.play(value>=740*match.list.length?'slow':'swing',2);
    const id=seat?'relay-'+[seat.seed,seat.turn,seat.index].join('-'):'rings-'+run.at;
    // A reconnected spectator on a team that has already finished must
    // not receive a duplicate device achievement.
    if(!seat||run.log.some(row=>row.index===seat.index))next?.finish({
      id,mode:run.kind==='ring'?modes.ring+'-'+run.seed:'studio-'+run.kind,
      label:run.kind==='ring'?mission(run.seed-1).name:kinds[run.kind],
      score:value,unit:'pt',won:value>=400*match.list.length,highlight:value===1000*match.list.length
    });
  }
  function ghost(){
    if(!match?.gate)return null;
    const recent=match.mine;
    if(recent?.id===match.gate.id)return recent.film;
    return archive.list.find(f=>f.gate===match.gate.id);
  }
  function card(note){
    clear();
    if(!match)return home();
    const choices=[];
    if(match.own){
      const id=match.gate.id;
      const local=book.data.best[id]?.move;
      if(match.recent)choices.push(['直前',match.recent.move]);
      if(local&&(!match.recent||local.x!==match.recent.move.x||local.z!==match.recent.move.z||local.p!==match.recent.move.p))
        choices.push(['自己最高 '+score(id,local)+'pt',local]);
    }
    const compare=ghost();
    board.card(match,{choices,useGhost,ghost:compare,guide(v){useGhost=v;},note});
    if(compare&&compare.at&&$('tsGuide'))$('tsGuide').nextElementSibling.textContent='保管庫の軌道を重ねる';
    api.show('tsDesk');
  }
  function launch(move){
    if(!match?.own||gate||api.page!=='tsDesk')return;
    gate=match.gate;
    const overlay=useGhost?ghost():null;
    optics.init(gate,overlay);
    api.prepare(gate.level);
    const count=match.run.count;
    $('app').classList.add('tsPrecision');
    $('tsShot').hidden=false;
    $('tsTurn').textContent=(count>1?(match.player+1)+'P　':'')+'第'+(match.n%match.slots+1)+'投 / '+match.slots;
    $('tsRoute').textContent=gate.name;
    api.start(false,true);
    if(move)controls.recall(recipe(move));
  }
  function observe(kind,b,take){
    if(!gate)return;
    if(kind==='launch')flying=true;
    if(take)film=take;
  }
  function afterStep(){
    if(!gate)return false;
    if(!film){
      if(flying)optics.update(study.live);
      return false;
    }
    if(!match.accept(film,m=>live.push(m))){
      card('計測できませんでした。投数は変わりません。もう一度お試しください。');
      return true;
    }
    if(!match.seat)book.save(match.run);
    if(match.ended)finish();
    card();
    return true;
  }
  function picture(shot,id,source,index){
    const challenge=id!=null?mission(id):null;
    const shots=source==='card'?Array.from(match.footage.values()).reverse():[];
    const previous=source==='study'?study.history.slice(index+1).find(f=>same(shot,f)):
      source==='card'?shots.slice(shots.indexOf(shot)+1).find(f=>same(shot,f)):null;
    const others=archive.list.filter(f=>same(shot,f)&&archive.find(shot)!==archive.find(f));
    viewing={source,shot};
    optics.init(challenge);
    if(source!=='study')api.prepare(shot.level);
    api.show('tsLens');
    function back(adjust=false){
      if(!viewing)return;
      clear();
      if(source==='study'){
        study.restore(index);
        if(adjust)study.adjust();
      }else if(source==='card'){
        card();
      }else if(adjust){
        api.start(false,true);
        controls.recall(shot);
      }else{
        board.returnTo(source);
        api.show('tsDesk');
      }
    }
    viewer.open(shot,challenge,{back,previous,others,
      adjust:source==='study'||source==='archive'&&!shot.target,
      canLoad:!!match?.own&&source==='card'&&match?.gate?.id===id,
      load(){back();launch({x:shot.heading[0],z:shot.heading[1],p:shot.power});}
    });
  }
  async function styles(){
    if($('tsStyles'))return;
    const link=document.createElement('link');
    link.id='tsStyles';link.rel='stylesheet';link.href='/dev/refresh/next/trick-shot/replay.css';
    await new Promise((resolve,reject)=>{
      link.onload=resolve;
      link.onerror=()=>{link.remove();reject(Error('Viewer style not available'));};
      document.head.append(link);
    });
  }
  async function movie(shot,id,source){
    if(loading)return;
    const entry=api.page;
    loading=true;
    try{
      const [module]=await Promise.all([import('./viewer.js'),styles()]);
      if(signal.aborted||entry!==api.page||source==='study'&&study.current!==shot)return;
      if(source==='card'&&(!match||!Array.from(match.footage.values()).includes(shot)))return;
      viewer??=module.viewer(api,archive,optics,next,signal);
      picture(shot,id,source,study.history.indexOf(shot));
    }catch(e){
      if(source==='study')throw e;
      console.warn('Shot studio',e);
      message('映像室を開けません。通信状態を確認してページを再読み込みしてください。');
    }finally{loading=false;}
  }
  ui.observe(state=>{
    if(viewing)viewer?.position(state);
    optics.display(state,!!viewing);
    return !!viewing;
  });
  return {
    home,
    revisit:film=>movie(film,null,'study'),
    observe,afterStep,
    overlay(){if(gate)optics.overlay();},
    get locked(){return !!gate;},
    get busy(){return !!gate&&(flying||!match?.own);},
    screen(page){
      if(page==='menu')clear();
    },
    launchPage(){
      if(!gate)return;
      $('inspect').hidden=true;
      api.paint(true);
    },
    hud(now){
      if(!gate)return false;
      $('cast').disabled=flying||!match.own||!sim.canThrow(now);
      const hint=flying?('計測中　'+optics.hits.filter(c=>c?.hit).length+' / 2 環'):
        controls.camera?'ドラッグで回転。カメラで投球に戻る':controls.fine?'±は長押し可能。白い点を輪の中へ':'スワイプで白い点を2つの輪へ';
      if($('hint').textContent!==hint)$('hint').textContent=hint;
      return true;
    },
    stopRound(){
      if(!gate)return false;
      card('投球を中断しました。投数は変わりません。');return true;
    },
    redraw(){if(viewing)viewer?.draw();},
    key(e){
      if(api.time.paused)return true;
      if(viewing)return viewer.key(e);
      if(api.page==='tsDesk'&&e.key==='Escape'){e.preventDefault();board.back();return true;}
      return false;
    },
    dispose(){
      // Navigation closes the socket. Only an explicit room exit should
      // clear the seat token or tell the server to skip a player.
      clear();ui.observe(null);optics.dispose();viewer?.close();
    }
  };
}
