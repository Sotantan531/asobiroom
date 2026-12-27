import {$,clock,reduced} from '../../labs/arcade/hall.js';
import {BR} from '../../labs/croon/motion.js';
import {lathe,copper} from './brass.js';
import {tints} from './stars.js';

const tau=2*Math.PI;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export class Table{
  constructor(app){
    this.app=app;
    this.host=app.host;
    const {canvas,T}=this.host;
    this.vec=new T.Vector3();
    this.metal=$('sparkle');
    this.c=this.metal.getContext('2d');
    this.window=$('crWindow');
    this.balls=[];
    this.glows=[0,0,0];
    const view=$('crCamera');
    view.onchange=()=>this.aim(view.value);
    this.aim('plate');
    canvas.addEventListener('pointerdown',e=>{
      if(!app.page||clock.paused||!e.isPrimary||e.button!==0||this.pointer)return;
      this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      const p=this.pointer;
      if(!p||p.id!==e.pointerId||clock.paused)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      this.yaw-=dx*.009;
      this.elevation=clamp(this.elevation+dy*.007,this.mode==='all'?.12:.82,1.56);
      p.x=e.clientX;p.y=e.clientY;
      this.host.run();
    });
    for(const event of ['pointerup','lostpointercapture','pointercancel'])
      canvas.addEventListener(event,()=>{this.pointer=null});
    document.addEventListener('asobi:pause',()=>{this.pointer=null});
    const sizing=new ResizeObserver(()=>{
      if(!app.page)return;
      this.host.lens.size();this.resize();this.host.run();
    });
    sizing.observe(this.window);
  }
  aim(mode){
    this.mode=mode;
    this.yaw=mode==='top'?0:mode==='all'?.43:.116;
    this.elevation=mode==='top'?1.56:mode==='all'?.438:1.086;
    $('crCamera').value=mode;
    this.host.run();
  }
  open(){
    const {T,lens,model}=this.host;
    this.before=model.degrees;
    if(lens.webgl)this.machine=lathe(T,lens);
    lens.useArea(this.window);
    this.resize();
  }
  close(){
    this.pointer=null;
    this.machine?.dispose();this.machine=null;
    this.host.model.setTilt(this.before);
    this.host.lens.useArea($('viewbox'));
    this.balls.length=0;
    this.host.canvas.style.removeProperty('--crEdge');
  }
  resize(){
    const el=this.window.getBoundingClientRect(),base=this.host.canvas.getBoundingClientRect();
    this.area={x:el.left-base.left,y:el.top-base.top,w:el.width,h:el.height};
    this.w=base.width;this.h=base.height;
    this.unit=Math.min(el.width,el.height);
    const stop=Math.min(base.width,this.area.x+this.area.w+12);
    this.host.canvas.style.setProperty('--crEdge',Math.floor(stop)+'px');
    const bottom=$('crMeters').getBoundingClientRect();
    this.lift=Math.max(0,el.bottom-bottom.top);
  }
  drawFlat(c,project,s){
    if(s===this.data.board.s)copper(this.host.T,c,project,this.data.tray,this.data.board,this.frame.arm,this.frame.pulse,this.data,this.frame.t);
  }
  paint(data,time,options={}){
    if(!this.area||!this.unit)return;
    const {lens}=this.host;
    const frame=data.sample(time),{ball,age,show}=frame;
    this.data=data;this.frame=frame;
    this.tint=ball.tint=tints[this.app.album.state.value.finish];
    this.balls.length=0;
    if(show)this.balls.push(ball);
    this.machine?.draw(data.tray,data.board,frame.arm,frame.pulse,data,frame.t);
    this.glows.fill(0);
    if(age>=0&&data.shot.won)this.glows[ball.s]=Math.max(0,1-age*1.5);
    const whole=this.mode==='all';
    const follow=this.mode==='close'&&show?ball.mesh.position:null;
    const focus=whole?-1:data.board.s;
    const pose={trial:this,yaw:this.yaw,elevation:this.elevation,focus,zoom:follow?1.92:1,follow};
    lens.draw(pose,this.glows);
    this.overlay(data,frame,options);
  }
  trail(data,start,end,width,ink,dash){
    if(start>end)return;
    const {c,host}=this;
    c.save();
    if(dash)c.setLineDash(dash);
    c.lineJoin='round';c.lineCap='round';c.lineWidth=width;c.strokeStyle=ink;
    c.beginPath();
    const stride=Math.max(2,Math.ceil((end-start)/130));
    for(let j=start;j<end;j+=stride)c.lineTo(...host.lens.project(data.point(j,this.vec)));
    c.lineTo(...host.lens.project(data.point(end,this.vec)));
    c.stroke();c.restore();
  }
  overlay(data,frame,options){
    const {c,area,unit}=this,{lens}=this.host;
    const {ball,age,show,index,release}=frame;
    const step=Math.floor(index);
    c.clearRect(0,0,this.w,this.h);
    c.save();c.beginPath();c.rect(area.x,area.y,area.w,area.h);c.clip();
    const width=clamp(unit*.008,1.6,5);
    if(options.ghost)this.trail(options.ghost,0,options.ghost.shot.index,width*.72,'#fff4e4aa',[3,4]);
    if(options.idle){
      this.trail(data,0,options.all?data.shot.index:Math.min(167,Math.floor(data.shot.index*.55)),
        width*.86,'#8afcffeb',[5,4]);
    }else if(!release&&(options.review||!reduced)){
      const from=options.review?0:Math.max(0,step-81);
      this.trail(data,from,step,width*1.5,'#170926b0');
      this.trail(data,from,step,width,options.review?'#ffe775e6':'#89e4ffb0');
    }
    const spot=ball.mesh.position;
    const [x,y]=lens.project(spot);
    const [u,v]=lens.project(this.vec.copy(spot).setX(spot.x+BR));
    const [a,b]=lens.project(this.vec.copy(spot).setZ(spot.z+BR));
    const r=Math.max(Math.hypot(u-x,v-y),Math.hypot(a-x,b-y),4);
    const [tx,ty]=lens.winning(data.board.s);
    if(show&&age<0){
      if(Math.hypot(tx-x,ty-y)>r*2.85){
        const k=clamp(r*.49,4,12);
        c.beginPath();
        for(let i=0;i<10;i++){
          const q=i*Math.PI/5,d=k*(i%2?.41:1);
          c.lineTo(tx+Math.sin(q)*d,ty-Math.cos(q)*d);
        }
        c.closePath();c.fillStyle='#fff2ae';c.fill();
      }
      c.lineWidth=Math.max(1.2,r*.066);
      c.strokeStyle=frame.pulse>.3?'#fff9c0':'#d8fbffcb';
      c.beginPath();c.arc(x,y,r*1.14,0,tau);c.stroke();
      if(frame.pulse>0&&!reduced){
        const p=frame.pulse;
        c.globalAlpha=p;
        c.strokeStyle='#fff7aa';c.lineWidth=2;
        for(let i=0;i<10;i++){
          const q=tau*i/10,dx=Math.sin(q),dy=Math.cos(q);
          c.beginPath();c.moveTo(x+r*dx*(3.8-2.6*p),y+r*dy*(3.8-2.6*p));
          c.lineTo(x+r*dx*(4.5-2.6*p),y+r*dy*(4.5-2.6*p));c.stroke();
        }
        c.globalAlpha=1;
      }
    }
    if(data.shot.won&&age>=0&&!reduced){
      c.globalAlpha=clamp(1-age,0,1);
      c.fillStyle='#ffe99b';
      for(let i=0;i<17;i++){
        const q=tau*i/17,d=(1+age*(2+Math.cos(i*17)))*r*2;
        c.beginPath();c.arc(tx+Math.cos(q)*d,ty+Math.sin(q)*d+age*age*r*2,1.6+i%3,0,tau);c.fill();
      }
      c.globalAlpha=1;
    }
    if(this.mode==='close')this.mini(data,frame);
    c.restore();
  }
  mini(data,frame){
    const {area,c}=this;
    const r=clamp(this.unit*.126,26,67);
    c.save();c.translate(area.x+r+3,area.y+area.h-r-3-this.lift);
    const disc=(x,z,size,ink,edge)=>{
      c.beginPath();c.arc(x,z,size,0,tau);c.fillStyle=ink;c.fill();
      if(edge){c.lineWidth=1;c.strokeStyle=edge;c.stroke()}
    };
    disc(0,0,r,'#1a0d30e6','#ffd392');
    const k=r/2.21;
    for(const hole of data.tray.holes)disc(hole.x*k,hole.z*k,k*.23,hole.win?'#ff204a':'#65456a','#fff3d1');
    if(frame.ball.state==='roll')disc(frame.ball.x*k,frame.ball.z*k,k*.21,this.tint,'#fff');
    c.restore();
  }

  // Call immediately after drawing. A WebGL drawing buffer may be
  // discarded before the next task. Never request preserveDrawingBuffer.
  copy(c,x,y,size){
    const {area,w,h}=this;
    const side=Math.min(area.w,area.h);
    if(side<2||!w||!h)return false;
    const u=area.x+(area.w-side)/2,v=area.y+(area.h-side)/2;
    c.fillStyle='#160f2a';c.fillRect(x,y,size,size);
    for(const source of [this.host.root.querySelector('.sky canvas'),this.host.canvas,this.metal]){
      if(!source)continue;
      const sx=source.width/w,sy=source.height/h;
      c.drawImage(source,u*sx,v*sy,side*sx,side*sy,x,y,size,size);
    }
    return true;
  }
}
