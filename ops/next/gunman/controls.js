import {marks,position,hit,route} from './line.js';
import {deadline} from './duel.js';
import {fit} from './mesa.js';

const cap=(n,a,b)=>Math.min(b,Math.max(a,n));
const EMPTY=[-1,-1,-1];
const words=['星','ひし形','丸'];
const sides=['左','中央','右'];

export function director({$,clock,projection,sound,initAudio,api,motion}){
  const area=$('pads'),pad=[...area.children],bar=$('timer').firstElementChild;
  const width=()=>{
    const {clientWidth:w,clientHeight:h}=$('panorama');
    area.style.width=Math.min(100,fit(w,h,false,-1).shift*300)+'%';
  };
  new ResizeObserver(width).observe($('panorama'));
  let scene='sleep',cue=0,zero=0,raf=0,showing='',current,bell=null,marking='';
  let tape,previous=0,frame,tracer,pausePoint=0;
  let recording=false,view=-1,playing=false;
  const now=()=>clock.performance.now();
  function reset(){
    if(raf)clock.cancelAnimationFrame(raf);
    raf=0;scene='sleep';playing=false;
    current=bell=tape=tracer=null;
    showing=marking='';
    $('advance').onclick=null;
    $('advance').hidden=true;
    $('seek').disabled=false;
    $('screening').hidden=true;
    $('action').hidden=false;
    $('hintpad').hidden=$('timer').hidden=false;
    area.hidden=false;
    view=-1;
  }
  function sign(phase,text,detail){
    const key=phase+text+detail;
    if(showing===key)return;
    showing=key;
    $('cue').textContent=text;
    $('hint').textContent=detail;
    $('sign').dataset.step=phase;
  }
  function labels(indices,impact){
    const key=indices.join()+String(impact?.lane)+String(impact?.points);
    if(key===marking)return;
    marking=key;
    pad.forEach((p,i)=>{
      const n=indices[i];
      p.dataset.mark=n;
      p.lastElementChild.lastElementChild.textContent=marks[n]||'—';
      p.ariaLabel=sides[i]+'の窓・'+(words[n]||'印なし');
      p.className=impact?.lane===i?impact.miss?'wrong':'landed':'';
    });
  }
  function paint(t,elapsed,step,shot,force){
    const {plan}=current;
    const shape=marks[plan.mark];
    const impulse=shot&&elapsed>=shot.ms;
    const visible=elapsed>=0&&(!shot||shot.ms>=0);
    const look=impulse?shot.ms:elapsed;
    const idx=visible?position(plan,look).marks:EMPTY;
    const fake=plan.feints.find(x=>look+plan.delay>=x.at&&look+plan.delay<x.at+x.duration);
    const fraction=fake?(look+plan.delay-fake.at)/fake.duration:-1;
    let phase;
    if(impulse){
      phase='shot';
      sign(phase,shot.miss||shot.ms+' ms',shot.miss?
        shot.ms<100?'FIRE! を待とう':'正解は'+sides[shot.right]+'の窓':
        current.duel?'命中！':'+'+shot.points+' pt');
    }else if(visible){
      phase='go';sign(phase,'FIRE!　'+shape,words[plan.mark]+' の窓を撃つ');
    }else if(fake){
      phase='fake';sign(phase,fake.bird?'カラス':'WAIT!','まだ撃たない');
    }else{
      phase='hold';sign(phase,'構えろ。','狙う印　'+shape+'　'+words[plan.mark]);
    }
    labels(idx,impulse?shot:null);
    const left=cap(1-Math.max(0,elapsed)/deadline,0,1);
    bar.style.transform='scaleX('+left+')';
    frame={phase,clock:t,menu:false,marks:idx,bird:fake?.bird?fraction:-1,
      selected:impulse?shot.lane:-1,hit:impulse&&!shot.miss,after:impulse?elapsed-shot.ms:-1,
      focus:view};
    projection.draw(frame,force||step);
    if(tracer)tracer();
  }
  function tick(){
    raf=0;
    const t=now();
    if(scene==='menu'){
      projection.draw({clock:t/1000,menu:current.hero,phase:current.hero?'idle':'wait',bird:-1,
        selected:-1,after:-1,marks:[0,1,2]});
      if(!motion.matches&&!document.hidden)raf=clock.requestAnimationFrame(tick);
    }else if(scene==='live'){
      const elapsed=cue?t-cue:t-zero-current.plan.delay;
      if(cue&&elapsed>=deadline){capture(3);return;}
      const trigger=!cue&&elapsed>=0;
      paint((t-zero)*.001,trigger?0:elapsed,trigger,null);
      if(trigger){
        cue=now();
        sound('bell');
      }
      raf=clock.requestAnimationFrame(tick);
    }else if(scene==='land'){
      const past=t-bell.at;
      paint((bell.result.ms+current.plan.delay+past)*.001,bell.result.ms+past,false,bell.result);
      if(!motion.matches&&past<610)raf=clock.requestAnimationFrame(tick);
    }else if(scene==='replay'){
      const at=playing?Math.min(tape.length,pausePoint+(t-previous)*.67):pausePoint;
      $('seek').value=Math.round(at);
      const elapsed=at-tape.before;
      paint((current.plan.delay+elapsed)*.001,elapsed,true,tape.result);
      if(at<tape.length&&playing)raf=clock.requestAnimationFrame(tick);
      else stopAt(at);
    }
  }
  function drawNow(){
    if(raf)clock.cancelAnimationFrame(raf);
    tick();
  }
  function capture(lane){
    if(scene!=='live'||clock.paused)return;
    const t=now();
    const ms=lane===3?deadline:cue?Math.min(deadline,Math.floor(t-cue)):
      cap(Math.floor(t-zero-current.plan.delay),-current.plan.delay,-1);
    const shot={ms,lane:ms>=deadline?3:current.duel?1:lane};
    const result=hit(current.plan,shot);
    if(!result)return;
    scene='land';bell={at:t,result};cue=0;
    initAudio();
    sound(result.miss?'empty':'gun');
    $('hintpad').hidden=$('timer').hidden=true;
    drawNow();
    current.onShot(shot,result);
  }
  function activate(){
    if(raf)clock.cancelAnimationFrame(raf);
    scene='live';cue=0;zero=now();
    labels(EMPTY);
    area.focus({preventScroll:true});
    tick();
  }
  function aim({plan,onShot,duel,network=false}){
    reset();
    initAudio();width();current={plan,onShot,duel,network};
    $('hintpad').textContent=plan.station===0?'中央をタップ / G・スペース':'同じ印の窓をタップ / F・G・H';
    activate();
  }
  function advance(label,fn){
    const b=$('advance');
    b.hidden=false;
    b.textContent=label;
    b.onclick=()=>{b.hidden=true;b.onclick=null;fn();};
    $('timer').hidden=$('hintpad').hidden=true;
    b.focus({preventScroll:true});
  }
  function info(a,b,star=false){
    reset();width();
    sign('hold',a,b);labels(EMPTY);
    scene='menu';current={hero:false};
    $('hintpad').hidden=$('timer').hidden=true;
    area.hidden=true;
    tick();projection.idle();
  }
  for(const [i,b] of pad.entries()){
    b.addEventListener('pointerdown',e=>{
      if(e.button||scene!=='live')return;
      e.preventDefault();capture(i);
    });
    b.addEventListener('click',e=>{if(e.detail===0)capture(i);});
  }
  document.addEventListener('keydown',e=>{
    if(scene!=='live'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||clock.paused||
      e.composedPath().some(x=>x?.nodeName==='DIALOG'||x?.nodeName==='INPUT'||x?.id==='leave'))return;
    const k=['KeyF','KeyG','KeyH'].indexOf(e.code);
    if(k!==-1||e.code==='Space'&&current.plan.station===0){
      e.preventDefault();capture(k<0?1:k);
    }
  });
  document.addEventListener('asobi:resume',()=>{
    if(scene==='live'&&!current.network)activate();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(scene==='live'&&current.network)capture(3);
    }else if(scene==='menu')drawNow();
    else if(scene==='live'&&!current.network&&!clock.paused)activate();
  });
  motion.addEventListener('change',()=>{if(scene==='menu')drawNow();});
  // Replay is a reconstruction from the input journal, with an optional
  // camera close-up. Scrubbing never calls a game or a scoring handler.
  function stopAt(at){
    pausePoint=at;playing=false;
    $('freeze').textContent=at>=tape.length?'もう一度':'再生';
  }
  function roll(at=0){
    previous=now();pausePoint=at;
    playing=true;
    $('freeze').textContent='一時停止';drawNow();
  }
  $('freeze').onclick=()=>{
    if(playing)stopAt(+$('seek').value);
    else roll(pausePoint>=tape.length?0:pausePoint);
  };
  $('seek').oninput=()=>{stopAt(+$('seek').value);drawNow();};
  $('angle').onclick=()=>{
    view=view<0?tape.focus:-1;
    $('angle').textContent=view<0?'寄って見る':'全体を見る';
    drawNow();
  };
  function replay(run,i){
    reset();scene='replay';
    const plan=route(run.seed,run.station,i),shot=run.shots[i];
    current={plan};
    $('action').hidden=true;
    $('screening').hidden=false;area.hidden=true;
    $('angle').textContent='寄って見る';
    const before=Math.min(plan.delay,Math.max(1350,-shot.ms+850));
    tape={before,result:hit(plan,shot),length:before+shot.ms+1000,focus:shot.lane===3?plan.base:shot.lane};
    $('seek').max=tape.length;
    $('movie').hidden=!HTMLCanvasElement.prototype.captureStream||!globalThis.MediaRecorder;
    $('progress').textContent='再生　'+(i+1)+' / 5';
    $('score').textContent=tape.result.points+' pt';
    roll();
  }
  $('movie').onclick=()=>{
    if(recording||!tape)return;
    const film=document.createElement('canvas'),c=film.getContext('2d',{alpha:false});
    const ratio=projection.canvas.width/projection.canvas.height;
    film.width=2*Math.round(Math.min(1280,1280*ratio)/2);
    film.height=2*Math.round(film.width/(2*ratio));
    const w=film.width,h=film.height;
    api.highlight({canvas:film,label:'夕映え急行　'+$('score').textContent,duration:tape.length/.67+400,
      start(){
        recording=true;
        for(const b of $('line').querySelectorAll('button,input'))b.disabled=true;
        tracer=()=>{
          c.drawImage(projection.canvas,0,0,w,h);
          const font=Math.round(Math.min(55,w/11,h*.092));
          c.textAlign='center';c.textBaseline='middle';c.lineWidth=7;
          c.strokeStyle='#20141c';c.fillStyle='#ffe29a';
          c.font='900 '+font+'px system-ui';
          for(const paint of ['strokeText','fillText'])c[paint]($('cue').textContent,w*.5,h*.125,w*.84);
          c.font='750 '+Math.floor(font*.56)+'px system-ui';
          c.fillStyle='#fff8dc';
          for(const paint of ['strokeText','fillText'])c[paint]('夕映え急行　／　Asobiroom',w*.5,h*.925,w*.84);
        };
        roll();
      },
      end(){
        tracer=null;recording=false;
        for(const b of $('line').querySelectorAll('button,input'))b.disabled=false;
      }
    });
  };
  return {aim,info,advance,replay,reset,idle:()=>scene==='menu'||scene==='sleep',
    menu(){reset();scene='menu';current={hero:true};tick();projection.idle();},
    live:()=>scene==='live',
    get recording(){return recording;}};
}
