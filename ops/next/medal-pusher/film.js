import {$,put,reveal,clock,reduced} from '../../labs/arcade/hall.js';
import {surface} from '../../labs/medal-pusher/art.js';
import {recover,Strip} from './strip.js';

const next=window.AsobiNext;
const tripods=['正面','斜め','真上'];
const visibility=()=>document.visibilityState==='visible';
function putBoard(c,s){
  const {width:w,height:h}=c.canvas;
  const fit=Math.min(w/s.width,h/s.height);
  const back=c.createRadialGradient(w/2,h*.27,0,w/2,h*.52,Math.max(w,h)*.64);
  back.addColorStop(0,'#713150');back.addColorStop(1,'#101127');
  c.fillStyle=back;c.fillRect(0,0,w,h);
  c.drawImage(s,(w-s.width*fit)*.5,(h-s.height*fit)*.5,s.width*fit,s.height*fit);
}
export function film({enter,resize,render,state,picture,view,park,getRun,saved}){
  const strip=new Strip();
  let still=null,clip=null,slide=null,at=0,end=0,last=0,prev=-1,rate=1,index=0;
  let paused=false,job=0,recorder=null,plate=null,lock=false;
  function clearPhoto(){
    still?.removeAttribute('data-asobi-next-picture');
    if(still){still.remove();still.width=still.height=1;still=null}
  }
  function ready(){
    clip=strip.clip();
    clearPhoto();
    const original=$('canvas');
    if(original.width&&original.height)try{
      // WebGL uses discard-after-present. Redraw and copy synchronously.
      render(true);
      const fit=Math.min(1,1320/Math.max(original.width,original.height));
      const c=surface(Math.ceil(original.width*fit),Math.ceil(original.height*fit));
      c.drawImage(original,0,0,c.canvas.width,c.canvas.height);
      const alpha=c.getImageData(c.canvas.width>>1,c.canvas.height>>1,1,1).data[3];
      if(alpha){
        still=c.canvas;still.hidden=true;still.dataset.asobiNextPicture='';
        $('results').append(still);
      }
    }catch{clearPhoto()}
    if(!getRun())display();
  }
  function display(){
    const run=getRun();
    reveal('lookBack',!!(clip&&(!run||run.completed)));
    reveal('print',!!(still&&(!run||run.completed&&run.played&&run.valid)));
  }
  function stop(){
    if(job)clock.cancelAnimationFrame(job);job=0;last=0;
  }
  function update(force=false){
    if(!clip||state()!=='replay')return;
    const {strip}=clip;
    let i=0;
    while(i<strip.length-1&&strip[i+1].stamp<=strip[0].stamp+at+1e-6)i++;
    if(force||i!==prev){
      prev=i;slide=recover(strip[i]);
      render(true);
      put('elapsed',at.toFixed(1)+' / '+end.toFixed(1)+' 秒');
      $('seek').value=String(Math.round(1000*at/end));
      if(recorder)putBoard(recorder,$('canvas'));
    }
  }
  function tick(t){
    job=0;
    if(!clip||paused||state()!=='replay'||!visibility())return;
    if(last)at=Math.min(end,at+Math.max(0,t-last)*rate/1000);
    last=t;
    update();
    if(at>=end){paused=true;put('playFilm','再生');return}
    job=clock.requestAnimationFrame(tick);
  }
  function play(on){
    stop();paused=!on;
    if(on){
      if(at>=end)at=0;
      update();job=clock.requestAnimationFrame(tick);
    }
    put('playFilm',on?'停止':'再生');
  }
  function close(){
    if(state()!=='replay'||lock)return;
    stop();slide=null;enter('results');resize();
    $('lookBack').focus({preventScroll:true});
  }
  $('lookBack').onclick=()=>{
    if(!clip)return;
    at=last=0;prev=-1;rate=1;index=view();
    end=clip.strip.at(-1).stamp-clip.strip[0].stamp;
    enter('replay');
    put('playerTitle',clip.label);
    put('aspect',tripods[index]);put('rate','等速');put('filmNote','');
    reveal('export',!!(next?.highlight&&window.MediaRecorder&&$('canvas').captureStream));
    update(true);resize();play(!reduced);
  };
  $('playFilm').onclick=()=>play(paused);
  $('seek').oninput=()=>{play(false);at=$('seek').valueAsNumber*end/1000;update(true)};
  $('rate').onclick=()=>{rate=rate===1?.5:1;put('rate',rate===1?'等速':'低速')};
  $('aspect').onclick=()=>{index=(index+1)%3;put('aspect',tripods[index]);update(true)};
  $('closeFilm').onclick=close;
  $('export').onclick=async()=>{
    if(!clip||lock||state()!=='replay')return;
    play(false);lock=true;
    const nodes=$('replay').querySelectorAll('button,input');
    for(const e of nodes)e.disabled=true;
    let started=false;
    function done(){
      lock=false;play(false);recordOff();
      for(const e of nodes)e.disabled=false;
    }
    try{
      const c=surface(720,900);
      await next.highlight({canvas:c.canvas,label:clip.label,
        duration:Math.min(12000,Math.ceil(1000*(end/rate+.14))),
        start(){
          started=true;recorder=c;at=0;update(true);play(true);
        },
        end:done});
    }finally{if(!started)done()}
  };
  function recordOff(){
    if(!recorder)return;
    recorder.canvas.width=recorder.canvas.height=1;recorder=null;
  }
  $('print').onclick=async()=>{
    if(!still||state()!=='results')return;
    const photo=still;
    $('print').disabled=true;
    try{
      if(!plate)plate=(await import('./plate.js')).card({enter,resize});
      if(still!==photo||state()!=='results')return;
      plate.open({picture:photo,park,frame:picture().frame,saved,run:getRun()});
    }catch{
      put('saveInfo','写真を作れませんでした。通信状態をご確認ください。');
      if(state()==='poster'){enter('results');resize()}
    }finally{$('print').disabled=false}
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&state()==='replay')play(false);
  });
  function reset(){
    strip.clear();clip=slide=null;stop();recordOff();clearPhoto();plate?.release();
  }
  return {ready,display,clearPhoto,reset,stop,strip,get slide(){return slide},get angle(){return index}};
}
