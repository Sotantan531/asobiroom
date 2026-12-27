// Additional controls for the original cabinet. Only camera selection
// and rendering are touched. No input is injected into device.step().
import {$,put,clock} from '../../labs/arcade/hall.js';

export function tracker(canvas,game,lens,choose,enabled,visibleTray){
  const queue=$('queue');
  let id=0,press;
  function current(){
    if(!id)return;
    const b=game.balls.find(b=>b.id===id);
    if(!b)id=0;
    return b;
  }
  function caption(){
    const picked=current();
    const count=game.balls.length;
    const waiting=game.queue?'・待ち'+game.queue:'';
    put('queue','台上 '+count+'球'+waiting+(count?(picked?' ／ '+id+'番':' ／ 追う'):''));
    queue.disabled=!count;
    queue.setAttribute('aria-label',queue.textContent+'。次の玉を追う');
  }
  function watch(b){
    id=b.id;
    choose(id);
    caption();
    canvas.focus({preventScroll:true});
  }
  queue.onclick=()=>{
    if(!enabled()||!game.balls.length)return;
    const index=game.balls.findIndex(b=>b.id===id);
    watch(game.balls[(index+1)%game.balls.length]);
  };
  canvas.addEventListener('pointerdown',e=>{
    if(enabled()&&e.button===0&&e.isPrimary)press={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  canvas.addEventListener('pointercancel',()=>{press=null});
  canvas.addEventListener('pointerup',e=>{
    const p=press;
    press=null;
    if(!enabled()||!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>8)return;
    const rect=canvas.getBoundingClientRect();
    let candidate,gap=Math.max(18,Math.min(42,rect.width*.056));
    for(const b of game.balls){
      if(b.s<visibleTray())continue;
      const [x,y]=lens.project(b.mesh.position);
      const d=Math.hypot(x-(e.clientX-rect.x),y-(e.clientY-rect.y));
      if(d<gap){gap=d;candidate=b}
    }
    if(candidate)watch(candidate);
  });
  return {current,caption,get id(){return current()?.id||0},clear(){id=0;press=null}};
}

export function legacyFilm(record,paint){
  if(!record||clock.paused)return;
  const canvas=document.createElement('canvas'),dial=document.createElement('canvas');
  canvas.width=canvas.height=720;
  const c=canvas.getContext('2d');
  const duration=Math.min(7400,Math.max(3150,record.seconds*560));
  let raf;
  window.AsobiNext.highlight({canvas,duration,label:'三段クルーン　'+record.id+'球目',
    start(){
      const start=performance.now();
      const frame=()=>{
        const age=performance.now()-start;
        const f=Math.max(0,Math.min(1,age/(duration-400)));
        paint(record,f,dial);
        c.fillStyle='#170e2e';c.fillRect(0,0,720,720);
        c.drawImage(dial,62,61,596,596);
        c.fillStyle='#ffda93';c.textAlign='center';c.font='900 30px sans-serif';
        c.fillText('三段クルーン　'+record.id+'球目 ・ 第'+(record.stage+1)+'段',360,49);
        const p=record.points[Math.floor((record.points.length-1)*f)];
        c.fillStyle='#fff6db';c.font='800 26px sans-serif';
        c.fillText(f<1?'傾斜 '+p.tilt+'°':record.timeout?'回収':record.win?'赤い穴を突破！':'白い穴に落下',360,690);
        if(age<duration)raf=requestAnimationFrame(frame);
      };
      frame();
    },
    end(){cancelAnimationFrame(raf);canvas.width=dial.width=1}
  });
}

// The original counter contains no trajectories. Merge only the increments
// made since our last save. Leave unreadable data and future fields alone.
export function retain(key,bank){
  let previous={...bank};
  const counter=n=>Number.isSafeInteger(n)&&n>=0;
  const save=()=>{
    try{
      const raw=localStorage.getItem(key);
      const old=raw===null?{}:JSON.parse(raw);
      if(!old||typeof old!=='object'||Array.isArray(old)||
        old.v!=null&&old.v!==1||old.version!=null&&old.version!==1)throw Error();
      const next={...old};
      for(const field of ['balls','win']){
        const before=Object.hasOwn(old,field)?old[field]:0;
        const add=bank[field]-previous[field];
        if(!counter(before)||!counter(add)||!counter(before+add))throw Error();
        next[field]=before+add;
      }
      if(typeof bank.sound==='boolean')next.sound=bank.sound;
      localStorage.setItem(key,JSON.stringify(next));
      previous={balls:next.balls,win:next.win};
      Object.assign(bank,previous);
      save.protected=false;
      return true;
    }catch{
      save.protected=true;
      return false;
    }
  };
  return save;
}
