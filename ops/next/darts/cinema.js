import {open} from './lounge.js';

export async function intro(canvas,options,reduced) {
  const stage=await open(canvas,options);
  if(!canvas.isConnected) {stage.dispose();return ()=>{};}
  const origin=performance.now();
  let frame=0;
  const paint=now=>{
    if(!canvas.isConnected) return;
    const t=reduced?1:Math.min(1,(now-origin)/2200);
    stage.draw(t);
    if(t<1) frame=requestAnimationFrame(paint);
  };
  paint(origin);
  return ()=>{cancelAnimationFrame(frame);stage.dispose();};
}

export async function replay(canvas,options,clip,control) {
  const stage=await open(canvas,options,clip);
  const dialog=canvas.closest('dialog');
  const preventClose=event=>{if(recording){event.preventDefault();event.stopImmediatePropagation();}};
  dialog?.addEventListener('cancel',preventClose,{capture:true});
  if(!canvas.isConnected) {dialog?.removeEventListener('cancel',preventClose,true);stage.dispose();return ()=>{};}
  let progress=0,raf=0,paused=true,stamp=0,angle='follow',recording=false;
  const duration=clip.path.seconds*1000;
  const film=document.createElement('canvas');
  const slider=control.slider;
  const toggle=control.toggle;
  const paint=()=>{
    stage.draw(progress,angle);
    slider.value=Math.round(1000*progress/1.20);
    if(recording) {
      const c=film.getContext('2d');
      c.fillStyle='#071720';c.fillRect(0,0,720,1280);
      c.textAlign='center';c.fillStyle='#72efdc';c.font='italic 900 42px Arial';
      c.fillText('FLIGHTLINE   /   DARTS',360,146);
      c.fillStyle='#ffb871';c.font='900 italic 78px Arial';
      c.fillText(clip.label,360,260,670);
      c.drawImage(canvas,0,343,720,540);
      c.fillStyle='#82ffee'; c.fillRect(0,337,720,6);
      c.fillStyle='#ff8850'; c.fillRect(0,883,720,6);
      c.fillStyle='#fff7e6';c.font='700 37px system-ui';
      c.fillText(clip.path.speed.toFixed(1)+' m/s   ／   '+Math.round(duration)+' ms   ／   '+
        clip.path.angle.toFixed(1)+'°',360,1004,658);
      c.fillStyle='#8ab0bf';c.font='600 30px Arial';c.fillText('asobiroom.net',360,1150);
    }
  };
  const tick=now=>{
    const dt=stamp?Math.max(0,now-stamp):0;
    stamp=now;
    if(!paused && !document.hidden) {
      progress=Math.min(1.20,progress+dt/duration*(recording ? .074:Number(control.speed.value)));
      paint();
      if(progress<1.20) raf=requestAnimationFrame(tick);
      else pause();
    }
  };
  function pause() {
    paused=true;
    cancelAnimationFrame(raf);
    toggle.textContent='再生';
  }
  function play() {
    cancelAnimationFrame(raf);
    if(progress>=1.20) progress=0;
    stamp=0;paused=false;
    toggle.textContent='止める';
    raf=requestAnimationFrame(tick);
  }
  function visibility() {
    if(document.hidden) pause();
  }
  document.addEventListener('visibilitychange',visibility);
  toggle.onclick=()=>paused?play():pause();
  slider.oninput=()=>{pause();progress=Number(slider.value)*1.20/1000;paint();};
  control.camera.onclick=()=>{
    angle=angle==='follow'?'wire':'follow';
    control.camera.textContent=angle==='follow'?'的の横から':'矢を追う';paint();
  };
  for(const element of Object.values(control)) element.disabled=false;
  if(window.AsobiNext?.highlight && film.captureStream && window.MediaRecorder) {
    control.save.hidden=false;
    control.save.onclick=()=>{
      if(recording) return;
      film.width=720; film.height=1280;
      const recordDuration=duration*1.2/.074;
      window.AsobiNext.highlight({canvas:film,label:clip.label,duration:Math.ceil(recordDuration)+360,
        start:()=>{
          recording=true;control.save.textContent='作成中…';
          progress=0;paint();
          for(const e of Object.values(control)) e.disabled=true;
          play();
        },
        end:()=>{
          pause();
          recording=false;control.save.textContent='縦動画を保存';
          for(const e of Object.values(control)) e.disabled=false;
        },
      });
    };
  }
  paint();
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches) play();
  return ()=>{
    pause();stage.dispose();
    dialog?.removeEventListener('cancel',preventClose,true);
    document.removeEventListener('visibilitychange',visibility);
  };
}
