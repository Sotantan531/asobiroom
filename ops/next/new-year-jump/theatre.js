import {venue} from './venues.js';
import {poseAt,dates} from './solstice.js';
import {sequence} from '../core/vault.js';

export function hall({root,stage,effects,reduce,render}) {
  const particles=document.createElement('canvas');
  particles.setAttribute('aria-hidden','true');
  root.prepend(particles);
  const ctx=particles.getContext('2d');
  let sceneKey='',count=1,scene=0,side=false,mode='entry',cached,angle=0;
  let latest,oldTime=0,oldFx=0;
  function build(month,n=1){
    const key=month+'-'+n;
    if(sceneKey===key)return;
    effects.clear();
    scene=month;count=n;
    stage.build(10,venue(month,n));
    sceneKey=key;cached='';
  }
  const palette=[['#a3e8ff','#eeffff','#c3d9ff'],['#fff6ef','#ffacbc','#ef98d8'],
    ['#ffc362','#fff6b5','#9bffbf'],['#ff983f','#eb5a24','#ffff89']];
  const rand=sequence(152);
  const specks=Array.from({length:84},()=>[rand(),rand(),rand(),rand()]);
  function weather(t,spark=false){
    const w=root.clientWidth,h=root.clientHeight;
    if(particles.width!==w||particles.height!==h){particles.width=w;particles.height=h;}
    const c=ctx;
    c.clearRect(0,0,w,h);
    const season=dates[scene],summer=season===2,winter=season===0;
    if(reduce.matches)t=2;
    let k=0;
    for(const [a,b,d,e] of specks){
      if(k++>Math.min(82,24+w*h/16000)&&!spark)break;
      const y=summer?(.9-.7*b+.057*Math.sin(a*90+t))*h:((b+t*(.036+.062*d))%1)*(h+12)-6;
      const x=(a+.037*Math.cos(b*25+t*(e+.98)))*w;
      const r=(winter?1.97:3.8)*(.45+e);
      const focus=Math.abs(x/w-.5)<.24&&Math.abs(y/h-.5)<.25;
      c.globalAlpha=(focus?.36:.78)*(.72+Math.sin(t*2.7+d*12)*.27);
      c.fillStyle=palette[season][Math.floor(e*3)];
      c.beginPath();
      if(summer||winter)c.arc(x,y,r*(summer?.49:.85),0,Math.PI*2);
      else c.ellipse(x,y,r,.46*r,t*e*3+d*6,0,Math.PI*2);
      c.fill();
      if(summer){c.globalAlpha*=.22;c.beginPath();c.arc(x,y,r*1.28,0,Math.PI*2);c.fill();}
    }
    c.globalAlpha=1;
  }
  function draw(t,shapes=[],frozen=true,shine=0,force=false){
    latest=[t,shapes,frozen,shine];
    const w=root.clientWidth||1,h=root.clientHeight||1;
    const topbar=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--asobi-bar'))||52;
    const compact=h<=496&&w>h, tall=h>w;
    const panel=root.querySelector('.ft-panel');
    const block=panel?.getBoundingClientRect();
    const key=[w,h,mode,block?.width,block?.height,sceneKey,angle,
      ...shapes.map(p=>[p.h,p.u<0||p.u>1.49?-1:p.u]),shine&&Math.floor(shine*30)].join('/');
    if(!force&&!reduce.matches&&t-oldFx>45){weather(t/1000,shine>0);oldFx=t;}
    if(!force&&cached===key&&frozen)return;
    if(!force&&!frozen&&t-oldTime<14)return;
    if(!force&&!frozen&&window.AsobiDisplay?.draw(t)===false)return;
    if(force||!cached)weather(t/1000,shine>0);
    const menu=!!block, film=mode==='replay';
    side=menu&&!tall&&(w>620||compact);
    const f={x:.5,y:compact?.535:.52,distance:5.9,azimuth:angle+.124,focus:1.13};
    let factor=1;
    if(menu){
      if(side){
        const end=(block.right-root.getBoundingClientRect().left)/w;
        f.x=(end+1)/2;f.y=.54;factor=1-end;f.distance=compact?5.55:4.68;
      }else{
        const top=(block.top-root.getBoundingClientRect().top);
        const available=Math.max(top-topbar-8,.15*h);
        f.y=(topbar+.54*available)/h;
        f.focus=1.29;
        f.distance=Math.min(22,4.03*h/available);
      }
    }else if(film){
      f.y=.43;f.distance=compact?8.2:6.6;
    }else if(compact){
      f.x=.665;factor=.61;f.y=.505;f.distance=6.19;
    }else if(tall){
      f.distance=6.95;
    }
    const minWidth=(count-1)*1.09+1.51;
    f.distance=Math.max(f.distance,minWidth/(.755*w/h*factor));
    if(shine&& !reduce.matches)effects.burst(shine,0,scene%9,true);else effects.clear();
    render(f,shapes,0,frozen);
    cached=key;oldTime=t;
  }
  return {
    build,draw,particles,resize(){if(latest)draw(...latest,true);},
    set angle(x){angle=x;cached='';},
    set layout(x){mode=x;cached='';},
    preview(month,taps=[-300],elapsed=0,kind='entry'){
      build(month,taps.length);mode=kind;angle=0;
      draw(performance.now(),taps.map(x=>poseAt(elapsed,x)),true,0,true);
    },
    dispose(){
      sceneKey='';cached='';latest=null;
      effects.clear();ctx.clearRect(0,0,particles.width,particles.height);
    }
  };
}
