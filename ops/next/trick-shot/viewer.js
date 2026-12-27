import {angle,roomName} from './gates.js';
import {measureSpot,position,inspect,orbitCamera,clamp} from './motion.js';

const $=id=>document.getElementById(id);
const fix=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const frameStep=1/120;
const speeds=[.25,.5,1,.125];
function install(){
  $('tsLens').innerHTML=`
    <div id="tsFrameHead">
      <button id="tsExit">‹ 戻る</button>
      <div><small id="tsSubject"></small><strong id="tsCaption"></strong></div>
      <button id="tsSave">保管</button>
    </div>
    <div id="tsSpot" aria-label="指で視点を変更。ピンチかホイールでズーム">
      <span id="tsDragTip">ドラッグで回転</span>
      <div id="tsHUD">
        <b id="tsGap"></b><b id="tsSpin"></b><b id="tsSpeed"></b>
      </div>
      <div id="tsLensNote" role="status" hidden></div>
    </div>
    <div id="tsDeck">
      <div id="tsSeekBar">
        <button id="tsPlay">再生</button>
        <input type="range" min="0" max="10000" step="1" id="tsSweep" aria-label="投球の再生位置">
        <output id="tsWhen" for="tsSweep"></output>
      </div>
      <div class="tsTransport">
        <button id="tsTickBack" aria-label="1コマ戻る">−1</button>
        <button id="tsTickNext" aria-label="1コマ進む">＋1</button>
        <button id="tsSlow" title="再生速度">×0.25</button>
        <select id="tsInstant" aria-label="指定の瞬間へ"></select>
      </div>
      <div class="tsCamera">
        <button id="tsPose" title="カメラを切り替え">フック</button>
        <button id="tsPath" aria-pressed="true">軌道</button>
        <select id="tsGhostSource" aria-label="比較用の投球"></select>
      </div>
      <div class="tsTools">
        <button id="tsImage">画像</button><button id="tsVideo">動画</button><button id="tsDrill">練習へ</button>
      </div>
    </div>`;
}
function option(select,value,name){
  const o=document.createElement('option');
  o.value=value;o.textContent=name;select.append(o);
}
export function viewer(api,vault,optics,next,signal){
  const {ui,time,sound}=api;
  const {focus}=ui;
  const shadow=$('surface').getContext('2d');
  install();
  const camera=orbitCamera(draw,signal);
  let film,gate,tools,pose,stats,clock=0,lapse=0,frame=0,last=0,speed=0;
  let running=false,trace=true,lens=null;
  let capture=null,asleep=false,pending=false;
  const playing=()=>api.page==='tsLens'&&!!film;
  const status=(s='',seconds=3000)=>{
    time.clearTimeout(lapse);
    fix('tsLensNote',s);$('tsLensNote').hidden=!s;
    if(s)lapse=time.setTimeout(()=>status(),seconds);
  };
  function stop(){
    running=false;
    if(!capture)ui.previewing(false);
    if(frame)time.cancelAnimationFrame(frame);
    frame=0;fix('tsPlay','再生');
  }
  function close(){
    stop();camera.reset(0);
    capture=film=tools=lens=pose=stats=gate=null;
    pending=asleep=false;ui.previewing(false);$('tsLens').inert=false;status();
  }
  function draw(){
    if(!playing()||document.hidden)return;
    if(!lens)lens=measureSpot(focus);
    pose=film.sample(clock);
    optics.update(film,clock,false);
    ui.draw(1);
    shadow.clearRect(0,0,focus.width,focus.height);
    optics.overlay(film,trace);
    const [gap,spin,velocity]=stats.metrics(clock,pose);
    fix('tsGap','距離 '+gap.toFixed(1)+' cm');
    fix('tsSpin',spin.toFixed(2)+' 回転');
    fix('tsSpeed',velocity.toFixed(1)+' m/s');
    $('tsSweep').value=String(Math.round(clock/film.duration*10000));
    const label=clock.toFixed(3)+' 秒';
    $('tsSweep').setAttribute('aria-valuetext',label);
    fix('tsWhen',label);
    const instant=stats.marks.find(([,t])=>Math.abs(t-clock)<.00001)?.[1];
    $('tsInstant').value=instant==null?'':String(instant);
    capture?.copy();
  }
  function step(){
    frame=0;
    if(!playing()||!running||document.hidden)return;
    const now=time.performance.now();
    const want=clock+(capture?now-last:Math.min(now-last,100))*.001*(capture?.rate??speeds[speed]);
    if(clock<film.time&&want>=film.time&&!capture)sound.play(film.success?'slow':'hook');
    last=now;clock=Math.min(film.duration,want);
    if(capture||clock>=film.duration||window.AsobiDisplay?.draw(now)!==false)draw();
    if(clock>=film.duration)stop();
    else frame=time.requestAnimationFrame(step);
  }
  function play(resume=false){
    if(running)return stop();
    if(clock>=film.duration-.0001||!resume&&Math.abs(clock-film.time)<.00001)clock=0;
    last=time.performance.now();
    running=true;ui.previewing(true);fix('tsPlay','停止');
    frame=time.requestAnimationFrame(step);
  }
  function seek(t){stop();clock=clamp(t,0,film.duration);draw();}
  function labels(){
    fix('tsSlow','×'+speeds[speed]);
    $('tsSlow').setAttribute('aria-label','速度を変更。現在'+speeds[speed]+'倍');
    $('tsPath').setAttribute('aria-pressed',String(trace));
    fix('tsSave',vault.find(film)>=0?'保管済':'保管');
  }
  function open(shot,target,params){
    vault.load();film=shot;gate=target;tools=params;
    stats=inspect(film,gate);
    clock=film.time;speed=0;trace=true;
    camera.reset(0);labels();
    fix('tsSubject',(gate?.name||roomName(film.level))+'　'+(stats.points!=null?stats.points+' pt':film.success?'成功':'投球記録'));
    fix('tsCaption',angle(film.heading).toFixed(1)+'°　強さ '+film.power.toFixed(1));
    const jumps=$('tsInstant');
    jumps.replaceChildren();
    option(jumps,'','瞬間を選ぶ');
    for(const [name,t] of stats.marks)option(jumps,t,name);
    const compare=$('tsGhostSource');
    compare.replaceChildren();
    const others=[];
    if(params.previous){
      others.push(params.previous);
      option(compare,1,'前の投球');
    }
    for(const other of params.others){
      if(params.previous&&vault.find(params.previous)===vault.find(other))continue;
      others.push(other);
      option(compare,others.length,'保存 '+(vault.find(other)+1)+'・'+other.power.toFixed(1));
    }
    const empty=document.createElement('option');
    empty.textContent=others.length?'比較なし':'比較記録なし';empty.value=0;
    compare.prepend(empty);compare.value=0;compare.disabled=!others.length;
    compare.onchange=()=>{
      optics.compare(others[Number(compare.value)-1]);
      if(compare.value!=='0'){camera.reset(2);status('ピンクの破線が比較する投球です。');}
      draw();
    };
    $('tsDrill').hidden=!params.adjust&&!params.canLoad;
    fix('tsDrill',params.canLoad?'この設定で':'練習へ');
    $('tsVideo').hidden=!next||!window.MediaRecorder||!$('surface').captureStream;
    lens=measureSpot(focus);draw();
  }
  function key(e){
    if(!playing())return false;
    if(capture||pending)return true;
    if(e.key==='Escape'){e.preventDefault();tools.back();return true;}
    if(e.altKey||e.metaKey||e.ctrlKey||e.target.matches('select,button'))return true;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();seek(clock+(e.shiftKey?.1:frameStep)*(e.key==='ArrowLeft'?-1:1));
    }else if(e.code==='Space'){e.preventDefault();play();}
    return true;
  }
  $('tsPlay').onclick=()=>play();
  $('tsTickBack').onclick=()=>seek(clock-frameStep);
  $('tsTickNext').onclick=()=>seek(clock+frameStep);
  $('tsInstant').onchange=()=>{if($('tsInstant').value!=='')seek(Number($('tsInstant').value));};
  $('tsSweep').oninput=()=>seek($('tsSweep').valueAsNumber/10000*film.duration);
  $('tsSlow').onclick=()=>{speed=(speed+1)%speeds.length;labels();};
  $('tsPath').onclick=()=>{trace=!trace;labels();draw();};
  $('tsExit').onclick=()=>tools.back();
  $('tsDrill').onclick=()=>tools.canLoad?tools.load():tools.back(true);
  $('tsSave').onclick=()=>{status(vault.pin(film,gate?.id??null));labels();};
  function still(width,height,copy){
    const prior=lens;
    const ratio=Math.min(focus.width/width,focus.height/height);
    const w=width*ratio,h=height*ratio;
    // Reframe the actual 3D shot for each output aspect. Neither the
    // trajectory nor the positions are cropped from a phone screenshot.
    lens={width:focus.width,height:focus.height,w,h,x:(focus.width-w)*.5,y:(focus.height-h)*.5};
    try{ui.still(1/ratio,()=>{draw();copy();});}
    finally{lens=prior;draw();}
  }
  async function exportMedia(video){
    if(pending||capture||!playing())return;
    stop();pending=true;
    const active=film;
    try{
      const media=await import('./photo.js');
      if(active!==film)return;
      const shot={film,gate,points:stats.points,still,
        source:()=>({lens,view:$(ui.gpu?'view':'fallback'),overlay:$('surface')})};
      if(!video)return media.photo(shot);
      const saved=clock;
      const duration=Math.max(2600,Math.min(8400,film.duration*2000+320));
      const {canvas,copy}=media.roll(shot);
      await next.highlight({canvas,duration,label:'光の輪・映像室',
        start(){
          if(active!==film)return;
          $('tsLens').inert=true;clock=0;stop();
          capture={copy,rate:film.duration*1000/(duration-410)};
          ui.previewing(true);
          draw();play();
        },
        end(){
          if(active!==film)return;
          capture=null;$('tsLens').inert=false;
          seek(saved);labels();
        }
      });
    }catch(e){console.warn('Studio media',e);if(playing())status('書き出せません。通信状態と空き容量を確認してください。');}
    finally{pending=false;}
  }
  $('tsImage').onclick=()=>exportMedia(false);
  $('tsVideo').onclick=()=>exportMedia(true);
  const observer=new ResizeObserver(()=>{if(playing()){lens=measureSpot(focus);draw();}});
  observer.observe($('tsSpot'));
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  document.addEventListener('visibilitychange',()=>{
    if(!playing())return;
    if(document.hidden)stop();
    else draw();
  },{signal});
  document.addEventListener('asobi:pause',()=>{asleep=running;stop();},{signal});
  document.addEventListener('asobi:resume',()=>{if(asleep&&playing()&&!running)play(true);asleep=false;},{signal});
  return {open,draw,key,close,position:state=>position(state,film,pose,lens,focus,camera.orbit)};
}
