import {cars} from './carriage.js';
import {landscape} from './landscape.js';
import {paints} from './book.js';

// Keep DOM inputs available if a drawing context is lost. Only two
// backing surfaces; idle scenes settle, and hidden scenes cancel rAF.
export function viewport(host,clock){
  const base=host.querySelector('#railSky'),top=host.querySelector('#railCars');
  const c=base.getContext('2d',{alpha:false}),d=top.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,ratio=1,raf=0,last=-100,start=0,finish=0,flash=-2000,car=0,line=-1,paint=0,lit=[];
  const stop=()=>{
    if(raf)clock.cancelAnimationFrame(raf);
    raf=0;
  };
  const draw=now=>{
    if(!c||!d||!width||!height||line<0)return;
    d.setTransform(ratio,0,0,ratio,0,0);
    d.clearRect(0,0,width,height);
    const elapsed=Math.max(0,Math.min(6000,now-start));
    d.save();
    if(!motion.matches&&elapsed<1150)d.translate(-width*.22*(1-elapsed/1150)**3,0);
    cars(d,width,height,paints[paint],lit,motion.matches?0:elapsed*.001,
      motion.matches?0:Math.max(0,1-(now-flash)/740),car);
    d.restore();
  };
  function tick(now){
    raf=0;
    if(document.hidden||line<0||!width||!height)return;
    if(now-last>=1000/27||now>=finish){draw(now);last=now;}
    if(!motion.matches&&now<finish)raf=clock.requestAnimationFrame(tick);
  }
  function measure(force=false){
    const target=top.parentElement;
    if(!c||!d||line===-1||!target.clientWidth){stop();return;}
    const a=target.clientWidth,b=target.clientHeight;
    if(b<=0){stop();return;}
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(1350000/(a*b)));
    if(!force&&a===width&&b===height&&ratio===scale)return;
    width=a;height=b;ratio=scale;
    for(const el of [top,base]){
      el.width=Math.round(width*ratio);
      el.height=Math.round(height*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);
    landscape(c,width,height,line);
    stop();last=-100;tick(clock.performance.now());
  }
  new ResizeObserver(()=>measure()).observe(top.parentElement);
  const wake=()=>{if(document.hidden||host.hidden)stop();else measure(true);};
  document.addEventListener('visibilitychange',wake);
  addEventListener('pagehide',stop);
  addEventListener('pageshow',wake);
  motion.addEventListener?.('change',wake);
  base.addEventListener('contextrestored',wake);
  top.addEventListener('contextrestored',wake);
  return {
    stop,
    scene(i,color,status=[],travel=false){
      const changed=i!==line;
      if(changed||travel){start=clock.performance.now();finish=start+5600;}
      line=i;paint=color;lit=status;
      measure(changed||!width||travel);
      draw(clock.performance.now());
    },
    flash(status,n){
      lit=status;car=n;
      flash=clock.performance.now();
      finish=Math.max(finish,flash+850);
      stop();last=-100;tick(flash);
    }
  };
}
