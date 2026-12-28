// Display-only renderer for Canvas 2D. The physical board, worker, payout
// queue, timebase, camera fit and shot inputs are shared with WebGL.
import {rails,railSeconds,launch,nozzle,direction,pushPosition,surface,
  rampEnd,rampStart,checkerCenters,checkerZ,fences,TIME_STEP} from '../../labs/medal-pusher/layout.js';
import {surface as art} from '../../labs/medal-pusher/art.js';
import {screenReels,screenWheel,screenChase} from '../../labs/medal-pusher/display.js';
import {camera,counter,tools} from './painter.js';
import {smallWorld} from './skypark.js';
import {litLane} from './feeder.js';

const navy='#251b3a',royal='#493673',brass='#ffbf51',coral='#ff475b',icy='#68f7ff',
  ivory='#fff3ce',ruby='#c21d40',black='#141128',chrome='#cde2fa';
export function canvasStudio(canvas,mirror,reduced){
  const c=canvas.getContext('2d',{alpha:true});
  const lens=camera(),p=lens.project;
  const g=tools(c,p),park=smallWorld(g),mint=counter(g),feeder=litLane();
  const {path,bar,box,disc,dot,star,stamp}=g;
  const lcd=art(768,320),m=mirror.getContext('2d'),handles=[{},{}];
  let width=0,height=0,dpr=1,level=0,focus=null;
  let last=0,samples=0,miss=0,fast=0,scale=1;
  mint.strike('original');
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return false;
    const ratio=Math.min(Math.max(.83,Math.min(2,devicePixelRatio||1)*scale),Math.sqrt(2170000/(w*h)));
    if(w===width&&h===height&&ratio===dpr)return false;
    width=w;height=h;dpr=ratio;mint.resize(dpr);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    return true;
  }
  function budget(t){
    const dt=t-last;last=t;
    if(!dt||dt>750)return;
    if(dt>35)miss++;
    if(++samples<45)return;
    fast=miss<4?fast+1:0;
    if(miss>=25)scale=Math.max(.58,scale-.14);
    if(fast>5){scale=Math.min(1,scale+.14);fast=0}
    samples=miss=0;resize();
  }
  let lastLCD=-1,keyLCD;
  function screen(frame,time,force){
    const s=frame.slot;
    const integrated=!!(s.wheel&&mirror.parentElement.hidden);
    const showWheel=!!(s.wheel&&!integrated&&!focus);
    const key=s.wheel?'wheel-'+s.wheel.type+'-'+!!s.wheel.result:
      s.active?'spin-'+s.reach+s.style+s.digits.map(d=>+d.done).join(''):
      'idle-'+s.stop+'-'+frame.info.waiting+'-'+(s.hold>0);
    if(!focus&&(force||key!==keyLCD||time<lastLCD||
       (s.active||s.wheel&&!s.wheel.result)&&time-lastLCD>=1/45)){
      keyLCD=key;lastLCD=time;
      if(integrated)screenWheel(lcd,frame);
      else if(showWheel){screenWheel(m,frame);screenChase(lcd,frame,time)}
      else screenReels(lcd,frame,time);
    }
    if(mirror.hidden===!!showWheel)mirror.hidden=!showWheel;
    if(showWheel){
      const y=Math.max(0,Math.round(p(0,2.385,-3.5).y-mirror.offsetHeight/2-4));
      mirror.style.setProperty('--mirror-dy',y+'px');
    }
    const pt=(x,y,z=0)=>[x,2.2+.921*y+.389*z,-3.86-.389*y+.921*z];
    const band=(w,h,z,col)=>path(col,[pt(-w,-h,z),pt(w,-h,z),pt(w,h,z),pt(-w,h,z)]);
    band(3.086,1.339,.112,navy);band(3.011,1.278,.149,brass);
    band(2.901,1.188,.198,ruby);band(2.481,1.036,.278,brass);band(2.419,.984,.324,black);

    dot(brass,...pt(0,1.49,.227),.509);
    dot(ruby,...pt(0,1.49,.259),.448);star(...pt(0,1.49,.267),.35);
    for(const s of [-1,1]){
      bar(navy,pt(s*2.696,-.837,.292),pt(s*2.696,1.464,.292),.347);
      for(let i=0;i<7;i++){
        const loc=pt(s*2.696,i>=6?1.43:i*.319-.753,.347);
        dot(brass,...loc,.141);dot([icy,ivory,coral][(i+Math.floor((reduced?0:time)*3))%3],...loc,.1,true);
      }
    }
    if(!focus||focus.index===0){
      const u=p(...pt(-2.369,.946,.39)),v=p(...pt(2.369,.946,.39)),w=p(...pt(-2.369,-.913,.39));
      stamp(lcd.canvas,u,v,w);
    }
  }
  function table(shift,{count,lane,hit},shine,time){
    const y=surface(checkerZ);
    box(0,-.97,-.411,6.766,.561,8.031,navy,black);
    box(0,-.515,3.21,5.062,.124,.92,black,'#4e1d30');
    box(0,-.116,.745,4.921,.237,3.843,navy,'#777892','#524564');
    box(0,.666,-3.36,5.2,.032,1.1,navy,'#8c92ad');
    box(0,.526,-2.13+shift,5.222,.249,3.448,navy,'#8899b2');
    const z0=shift+rampStart,z1=shift+rampEnd;
    const rear=surface(rampStart),front=surface(rampEnd);
    path('#76819b',[[-2.61,rear,z0],[2.61,rear,z0],[2.61,front,z1],[-2.61,front,z1]]);
    box(0,.119,z1-.032,4.88,.219,.121,chrome,'#d2e4fa');
    bar(brass,[-2.439,.199,z1+.033],[2.439,.199,z1+.033],.036);
    bar(icy,[-2.41,.092,z1+.035],[2.41,.092,z1+.035],.024);
    for(const s of [-1,1]){
      bar(brass,[s*2.54,.704,shift-3.83],[s*2.54,.704,z0],.066);
      bar(brass,[s*2.54,.704,z0],[s*2.54,front+.039,z1],.044);
      box(s*3.123,-.053,-.488,.467,1.333,7.859,ruby,brass);
    }
    for(const [i,x]of checkerCenters.entries()){
      const points=[];
      for(let j=0;j<4;j++){
        const sx=j===0||j===3?-1:1,sz=j<=1?-1:1;
        const dx=x+.413*sx,dz=checkerZ+sz*.313;
        points.push([dx,surface(dz),shift+dz]);
        dot(chrome,x+.5*sx,surface(checkerZ+.448*sz),shift+checkerZ+.448*sz,.029);
      }
      path(black,points,brass,.112);
      path(black,points,shine[i]>time?ivory:i===lane?hit?brass:icy:coral,.077);
    }
  }
  function indicators(time,{count,lane,hit}){
    if(lane<0)return;
    const z=pushPosition(time)+checkerZ;
    for(const s of [-1,1])bar(brass,[s*2.54,.446,z],[s*2.54,1.321,z],.041);
    for(const [a,b]of [[-2.54,-1.651],[-1.148,-.25],[.25,1.148],[1.651,2.54]])
      bar(brass,[a,1.321,z],[b,1.321,z],.036);
    for(const [i,x]of checkerCenters.entries()){
      disc('#5823463b',x,1.324,z,.246,royal,.041);
      for(let n=0;n<count[i];n++)mint.coin(x,1.39+n*.078,z);
      for(const s of [-1,1])bar(brass,[x+.251*s,1.324,z],[x+.251*s,1.655,z],.029);
      disc('#68ffff12',x,1.656,z,.257,lane===i?hit?ivory:icy:brass,lane===i?.047:.021);
    }
  }
  function slots(){
    for(const [a,b]of fences){
      for(const y of [.29,.46])bar(brass,[a[0],y,a[2]],[b[0],y,b[2]],.041);
      for(const [x,,z]of [a,b]){
        bar(brass,[x,0,z],[x,.464,z],.069);dot(brass,x,.465,z,.052);
      }
    }
  }
  function arm(i,angle,flight){
    const a=rails[i].slice(),s=i?1:-1,col=i?icy:brass;
    const q=nozzle(i,angle);a.push([q.x,q.y,q.z]);
    bar(chrome,[s*3.275,1.375,-3.77],[s*3.275,1.375,3.369],.075);
    for(const z of [-3.77,.03,3.337])bar(brass,[s*3.275,.661,z],[s*3.275,1.375,z],.067);
    const lengths=[];let total=0;
    for(let j=1;j<=4;j++){
      const [x,y,z]=a[j-1],dx=a[j][0]-x,dy=a[j][1]-y,dz=a[j][2]-z;
      const length=Math.hypot(dx,dy,dz);
      lengths.push(length);total+=length;
      const ax=dz*.22/length,az=-dx*.22/length;
      bar(navy,a[j-1],a[j],.426);
      for(const s of [-1,1]){
        const corner=[x+s*ax,y+.043,z+s*az],end=[x+dx+s*ax,y+dy+.043,z+dz+s*az];
        bar(col,corner,end,.049);
      }
    }
    if(flight>=0){
      let d=Math.min(1,flight/railSeconds)*total,index=0;
      while(index<3&&d>lengths[index])d-=lengths[index++];
      const v=a[index].map((coord,j)=>coord+(a[index+1][j]-coord)*d/lengths[index]);
      mint.coin(v[0],v[1]+.061,v[2]);
    }
    const h=a[3],dir=direction(i,angle);
    const x=h[0]+dir.x*.367,z=h[2]+dir.z*.367;
    handles[i]=p(x,h[1]+.117,z);
    disc(navy,...h,.329,brass,.054);
    bar(i?royal:ruby,[x+.278*dir.z,1.436,z-.278*dir.x],[x-.278*dir.z,1.436,z+.278*dir.x],.177);
    dot(col,x,1.487,z,.059,true);
    box(s*3.05,1.985,2.491,.622,.217,.157,brass,ivory);
    box(s*3.05,1.99,2.557,.535,.132,.047,navy,navy);
    bar(col,[s*3.05-.209,2.003,2.587],[s*3.05+.209,2.003,2.587],.036);
  }
  function threshold(t){
    box(0,-.52,3.6,5.63,.444,.194,brass,brass);
    box(0,-.52,3.681,5.393,.324,.068,ruby,ruby);
    for(const s of [-1,1]){
      box(s*3.08,-.19,3.51,.68,1.622,.231,navy,brass);
      box(s*3.08,-.188,3.64,.546,1.475,.099,brass,ivory);
      box(s*3.08,-.19,3.702,.454,1.398,.053,ruby,brass);
      star(s*3.08,.225,3.746,.165);
    }
    box(0,-1.011,3.621,5.06,.532,.059,ruby,brass);
    const a=p(0,-1.027,3.661);
    if(a.depth>0){
      c.save();c.fillStyle=ivory;c.font='900 italic '+(.259*a.k)+'px sans-serif';c.textAlign='center';
      c.fillText('M E D A L   P U S H E R',a.x,a.y,a.k*4.51);c.restore();
    }
    if(level>=2)park.railway(t);
  }
  function render({frame,alpha,time},view,angles,shine,bonus,kick,force=false){
    if(!frame)return;
    if(!width)resize();
    if(!width)return;
    const step=reduced?0:focus?.time??time,rail=focus&&(focus.index===1||focus.index===5);
    const lane=feeder(frame.parade);
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width+1,height+1);
    c.lineJoin='round';c.lineCap='round';
    lens.set(view,width,height,reduced?0:kick,level,focus,step);
    if(!rail){
      screen(frame,time,force);
      park.skyline(step,level);
    }
    if(!focus){
      table(pushPosition(time),lane,shine,time);mint.bodies(frame,alpha);slots();
      indicators(time,lane);
      for(const i of [0,1]){
        const q=frame.rails[i];arm(i,angles[i],q.flight<0?-1:Math.max(0,q.flight+(alpha-1)*TIME_STEP));
      }
      if(level)park.lamps(step,level);
    }
    if(!focus||rail)threshold(step);
  }
  function aim(i,a){
    const b=launch(i,a),dt=(-.22+Math.sqrt(.22*.22+19.62*(b.y-.6875)))/9.81;
    const dots=[];
    for(let j=0;j<=13;j++){
      const t=dt*j/13;
      dots.push(p(b.x+b.vx*t,b.y+b.vy*t-4.905*t*t,b.z+b.vz*t));
    }
    return dots;
  }
  return {render,resize,aim,budget,project:p,handle:i=>handles[i],
    checker:(i,t)=>p(checkerCenters[i],surface(checkerZ),checkerZ+pushPosition(t)),
    dress(n,id,detail){level=n;focus=detail;mint.strike(id)},
    dispose(){canvas.width=canvas.height=lcd.canvas.width=lcd.canvas.height=1},
    get size(){return {width,height}}};
}
