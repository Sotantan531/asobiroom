import {$,clock,reduced} from '../../labs/arcade/hall.js';
import {profile,goalTop,R} from '../../labs/steel-ball/trial.js';
import {target,tools} from './gauge.js';
import {squeeze,release} from './order.js';
import {Plant} from './plant.js';

const tau=2*Math.PI;
const cyan='#92faff',amber='#ffc567',milk='#fff7e3';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function rule(c,color,w=2){
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function disc(c,x,y,r,fill,edge,w=1.7){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge)rule(c,edge,w);
}
function line(c,p,q,color,w){
  c.beginPath();c.moveTo(...p);c.lineTo(...q);rule(c,color,w);
}
const scaleX=z=>29+225*z,scaleY=h=>169-121*h;
export function graph(canvas,record,t){
  const c=canvas.getContext('2d'),pose=record.read(t);
  const tmp=target(record.line,record.cmd[3],t);
  c.clearRect(0,0,800,188);
  c.beginPath();c.roundRect(0,0,800,188,23);c.fillStyle='#051521';c.fill();
  c.lineJoin='round';c.lineCap='round';
  for(let j=0;j<=16;j++){
    const x=scaleX(j*.2);
    line(c,[x,24],[x,168],j%5?'#102635':'#18394b',2);
  }
  c.beginPath();
  for(const [z,h] of profile)c.lineTo(scaleX(z),scaleY(h));
  rule(c,'#446773',10);rule(c,'#e1f9ff',3.2);
  const rail=x=>line(c,[scaleX(x),23],[scaleX(x),145],x<1?amber:cyan,3.3);
  rail(squeeze.z);rail(release.z);
  const a=scaleX(tmp.z);
  c.beginPath();c.moveTo(a-63,scaleY(.37));c.lineTo(a-63,161);
  c.lineTo(a+63,161);c.lineTo(a+63,scaleY(.37));rule(c,'#36c0e4',12);
  const step=Math.max(1,Math.ceil(record.tick/164));
  c.beginPath();
  for(let j=0;j<=record.tick;j+=step){
    const p=record.read(j);
    c.lineTo(scaleX(p[2]),scaleY(p[1]));
  }
  rule(c,'#ffc57b9f',3.5);
  for(const j of record.cmd.slice(0,2))if(j>0&&j<=record.tick){
    const p=record.read(j);disc(c,scaleX(p[2]),scaleY(p[1]),6,amber);
  }
  const x=scaleX(pose[2]),y=scaleY(pose[1]);
  const shade=c.createRadialGradient(x-7,y-8,1,x,y,22);
  shade.addColorStop(0,milk);shade.addColorStop(.32,'#e3f2ff');shade.addColorStop(.75,'#325474');shade.addColorStop(1,'#d5ecfc');
  disc(c,x,y,18.6,shade,'#c7edff',3);
}

// A trail contains only observed ball positions, never an image of the table.
export function ghostOf(record){
  const knots=[];
  for(let j=0;j<=record.tick;j+=4)knots.push(record.read(j).slice(0,3));
  return {knots,row:record.row.slice(),line:record.line};
}
export function forecast(ghost,cmd){
  if(!ghost||!cmd)return;
  const [c,b,d,phase]=cmd;
  const [a,h,shift,,,t,x,z]=ghost.row;
  if(!t||a!==c||h!==b||shift!==d)return;
  const at=target(ghost.line,phase,t);
  return {x:x/1000,z:z/1000,at,mm:Math.round(Math.hypot(x-at.x*1000,z-at.z*1000))};
}
function outline(c,project,x,y,z,r,color,width){
  c.beginPath();
  for(let i=0;i<33;i++){
    const d=i*tau/32;
    c.lineTo(...project(x+r*Math.cos(d),y,z+r*Math.sin(d)));
  }
  rule(c,color,width);
}

const lenses={front:[0,1.02],side:[.78,.66],top:[0,1.56],ball:[.25,.78],socket:[-.29,1.2]};
export class View{
  constructor(app){
    this.app=app;
    this.host=app.host;
    this.glass=$('glass');this.c=this.glass.getContext('2d');
    this.window=$('smWindow');
    this.select('side');
    const {canvas,wake}=this.host;
    $('smLens').onchange=e=>this.select(e.target.value);
    canvas.addEventListener('pointerdown',e=>{
      if(!app.page||!e.isPrimary||clock.paused||this.p||e.button!==0)return;
      this.p={x:e.clientX,y:e.clientY,id:e.pointerId};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      const p=this.p;
      if(!p||p.id!==e.pointerId||!app.page||clock.paused)return;
      this.yaw=clamp(this.yaw-(e.clientX-p.x)*.009,-1.5,1.5);
      this.angle=clamp(this.angle+(e.clientY-p.y)*.008,.36,1.56);
      p.x=e.clientX;p.y=e.clientY;
      wake();
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      canvas.addEventListener(event,e=>{if(this.p?.id===e.pointerId)this.p=null});
    new ResizeObserver(()=>{if(app.page)this.host.resize()}).observe(this.window);
  }
  select(name){
    this.lens=name;this.p=null;
    [this.yaw,this.angle]=lenses[name];
    $('smLens').value=name;
    this.host.wake();
  }
  open(){
    this.plant=new Plant(this.host);
    this.resize();
  }
  resize(){
    const {room,canvas}=this.host;
    room.size(this.window);
    const r=this.window.getBoundingClientRect(),d=canvas.getBoundingClientRect();
    this.region={x:r.x-d.x,y:r.y-d.y,w:r.width,h:r.height};
    this.w=d.width;this.h=d.height;this.size=Math.min(r.width,r.height);
    const p=Math.min(2,devicePixelRatio||1);
    this.glass.width=Math.round(p*d.width);this.glass.height=Math.round(p*d.height);
    this.c.setTransform(p,0,0,p,0,0);
  }
  close(){this.plant?.dispose();this.plant=null;this.p=null}
  prepare(k){
    const {reports}=this.app.register.state;
    this.plant.prepare(k,reports.map(r=>r?.stars||0));
  }
  paint(record,t,opts={}){
    if(!this.size||!this.plant)return;
    const {room}=this.host;
    const actor=this.plant,pose=record.read(t);
    const pulse=t-record.firstTouch;
    const flash=!reduced&&record.firstTouch&&pulse>=0?Math.max(0,1-pulse/84):0;
    actor.update(record.cmd[3],t,pose,flash,this.app.tint,this.lens);
    room.draw(pose,this.yaw,this.angle,actor.follow?1:0,flash);
    this.drawUI(record,t,pose,opts,flash);
    if(opts.chart)graph($(opts.chart),record,t);
  }
  drawUI(record,t,pose,opts,flash){
    const {c,region:r,size:unit,plant}=this;
    const {project}=this.host.room;
    const [x,y,z]=pose;
    const {at}=plant;
    const u=clamp(unit/235,1.1,2.7);
    const settings=this.app.register.state.value;
    const ghost=settings.show&&opts.ghost;
    const next=forecast(ghost,record.cmd);
    const tip=project(x,y,z);
    c.clearRect(0,0,this.w,this.h);
    c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();c.lineJoin='round';c.lineCap='round';
    if(ghost){
      c.setLineDash([3*u,2.6*u]);c.beginPath();
      for(const p of ghost.knots)c.lineTo(...project(...p));
      rule(c,'#fce5a4bd',u);
      if(next){
        outline(c,project,next.at.x,.373,next.at.z,.263,'#94ffffdf',u*1.34);
        disc(c,...project(next.x,goalTop,next.z),u*2.7,amber,'#301a0b',1);
      }
      c.setLineDash([]);
    }
    if(opts.idle){
      const q={};c.beginPath();
      for(let j=0;j<48;j++){
        target(record.line,record.cmd[3],tools[record.line][4]*j/160,q);
        c.lineTo(...project(q.x,.378,q.z));
      }
      c.setLineDash([2*u,2.5*u]);rule(c,'#9dfdffb0',u);c.setLineDash([]);
    }
    if((opts.review||(!reduced&&!opts.idle))&&settings.show){
      const from=opts.review?0:Math.max(0,t-52);
      c.beginPath();
      for(let j=from;j<=t;j+=Math.max(1,Math.ceil((t-from)/144))){
        const point=record.read(j);c.lineTo(...project(point[0],point[1],point[2]));
      }
      c.lineTo(...tip);
      rule(c,'#09233194',u*2.7);rule(c,opts.review?'#ffcd7cd4':'#b7fff4a0',u*1.4);
    }
    const a=project(x+R,y,z),b=project(x,y,z+R);
    const rad=Math.max(Math.hypot(tip[0]-a[0],tip[1]-a[1]),Math.hypot(tip[0]-b[0],tip[1]-b[1]),3);
    if(y>.34||!record.result?.win)disc(c,...tip,rad*1.18,null,'#e6fbffb5',u*.71);
    if(at.wind&&!reduced&&t>265&&t<470){
      const dx=Math.sign(at.wind);
      for(let i=0;i<6;i++){
        const p=-.64+((t*.018+i*.307)%1.15),h=.564+i*.063,w=1.88+(i%3-1)*.15;
        line(c,project(p*dx,h,w),project((p+.12)*dx,h,w),'#b5faffb0',u);
      }
    }
    if(flash){
      const [u0,v0]=project(at.x,goalTop,at.z);
      c.globalAlpha=flash;
      for(let j=0;j<16;j++){
        const a=tau*j/16,d=u*(22+(1-flash)*(24+j*1.1));
        disc(c,u0+Math.cos(a)*d,v0+Math.sin(a)*d,u*(1+j%3*.38),j%3?amber:milk);
      }
      c.globalAlpha=1;
    }
    if(plant.follow||next)this.map(record,t,pose,at,next);
    c.restore();
  }
  map(record,t,pose,at,next){
    const {c,region:r}=this;
    const w=clamp(this.size*.34,62,130),h=w*.74;
    c.save();c.translate(r.x+w*.53,r.y+h*.54);
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,10);
    c.fillStyle='#031824ee';c.fill();rule(c,'#91dce6a8',1);c.clip();
    const k=w/1.62,mid=tools[record.line][1];
    const atPlot=(x,z)=>[x*k,(z-mid)*k];
    const q={};
    c.beginPath();
    for(let j=0;j<=120;j++){
      target(record.line,0,j*tools[record.line][4]/120,q);
      c.lineTo(...atPlot(q.x,q.z));
    }
    rule(c,'#7d9fa7',1.1);
    const p=next?.at||at;
    disc(c,...atPlot(p.x,p.z),.257*k,'#56dec738',cyan,1.6);
    const x=next?next.x:pose[0],z=next?next.z:pose[2];
    if(next||z>mid-.6)disc(c,...atPlot(x,z),.106*k,amber,'#ffc763');
    c.restore();
  }
  copy(c,x,y,width,height){
    const {region:r,w,h}=this;
    if(!w||!h||Math.min(r.w,r.h)<2)return false;
    const scale=Math.min(width/r.w,height/r.h);
    const iw=r.w*scale,ih=r.h*scale;
    for(const source of [this.host.canvas,this.glass]){
      c.drawImage(source,r.x*source.width/w,r.y*source.height/h,r.w*source.width/w,r.h*source.height/h,
        x+(width-iw)/2,y+(height-ih)/2,iw,ih);
    }
    return true;
  }
}
