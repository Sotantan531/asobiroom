import {clamp,label} from './catalog.js';
import {$,put,button,select} from './workshop.js';

const deg=x=>Math.round(x*180/Math.PI)+'°';
const pauseAt='再生';
const speedLabel=[[.25,'¼ 倍'],[.5,'½ 倍'],[1,'1 倍'],[2,'2 倍']];
const views=[['orbit','回転'],['trip','追跡'],['plan','真上'],['floor','床から']];

export function chart(c,samples,clock,width,height){
  const base=height-2,span=height-5;
  const max=Math.max(.045,...samples.map(s=>s.angle));
  c.fillStyle='#091729';c.fillRect(0,0,width,height);
  for(let i=1;i<=3;i++){
    c.fillStyle='#21334c';c.fillRect(0,base-i*span/4,width,1);
  }
  c.beginPath();
  for(const [i,s] of samples.entries()){
    const x=i*width/(samples.length-1);
    c.lineTo(x,base-span*s.angle/max);
  }
  c.lineWidth=2.8;c.strokeStyle='#6ceddd';c.stroke();
  c.lineTo(width,base);c.lineTo(0,base);c.closePath();
  c.fillStyle='#47c9e72f';c.fill();
  c.fillStyle='#ffc569';c.fillRect(clock*(width-3),0,3,height);
}
export class Director{
  constructor(owner){
    this.owner=owner;this.active=false;this.pitch='orbit';
    this.host=owner.host;
    this.controls=$('gcCut');
    this.rate=1;
    const title=put(this.controls,'div',null,'gcRec');
    put(title,'strong','PLAYBACK');
    this.stamp=put(title,'b');
    const plot=this.plot=put(this.controls,'canvas');
    plot.width=624;plot.height=84;plot.className='gcTrace';
    plot.setAttribute('aria-label','経過時間と本体の傾き');
    const bar=this.scrub=put(this.controls,'input');
    bar.type='range';bar.min=0;bar.max=1000;bar.step=1;bar.id='gcSeek';
    bar.setAttribute('aria-label','再生位置');
    bar.oninput=()=>this.jump(+bar.value/1000*this.clip.duration);
    const actions=put(this.controls,'div',null,'gcGrade');
    this.toggle=button(actions,'停止',()=>this.pause(!this.hold),'gcFreeze');
    this.jumpBtn=button(actions,'転倒',()=>this.jump(this.focus),'gcJump');
    this.speed=select(actions,'速度',speedLabel,this.rate,v=>{this.rate=Number(v)},'gcSpeed');
    const menu=put(this.controls,'div',null,'gcGrade');
    this.lens=select(menu,'視点',views,this.pitch,v=>{this.pitch=v;this.dirty=true},'gcCamera');
    const video=this.video=button(menu,'縦動画',()=>this.record(),'gcFilm');
    video.hidden=!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder;
    this.back=button(menu,'戻る',()=>this.close(),'gcEnd','primary');
    this.note=put(this.controls,'p',null,'gcHelp');
  }
  open(){
    if(this.active||!this.owner.strip?.duration)return;
    this.clip=this.owner.strip;
    this.samples=this.clip.sample(165);
    this.time=0;this.active=true;
    this.hold=false;this.dirty=true;
    this.controls.hidden=false;
    const hit=this.clip.events;
    const event=hit.crash!==undefined?'crash':hit.blast!==undefined?'blast':'sink';
    this.focus=this.clip.at(event);
    this.jumpBtn.textContent={crash:'転倒',blast:'爆発',sink:'沈下'}[event];
    this.toggle.textContent='停止';
    this.note.textContent=this.owner.reason;
    this.host.review(true);
    this.controls.parentElement.scrollTop=0;
    this.toggle.focus({preventScroll:true});
  }
  close(force=false){
    if(!this.active||this.filming&&!force)return;
    this.active=false;
    this.clip.restore();
    this.controls.hidden=true;
    this.host.review(false);
    this.clip=null;
    this.samples=null;
  }
  pause(on){
    if(this.time>=this.clip.duration&&!on)this.time=0;
    this.hold=on;
    this.toggle.textContent=on?pauseAt:'停止';
    this.dirty=true;
  }
  jump(t){this.pause(true);this.time=t}
  record(){
    if(this.filming||!this.active)return;
    const canvas=document.createElement('canvas');
    canvas.width=720;canvas.height=1280;
    const length=clamp(this.clip.duration*1180,2900,11100);
    const text=this.owner.rig?.spec.name||'GRAVITY CRASH';
    this.owner.api.highlight({
      label:text+'　'+label(this.owner.lastPost)+' の記録',canvas,duration:length+430,
      start:()=>{
        if(!this.active)return;
        this.filming={canvas,length,start:performance.now(),text};
        this.time=0;this.pause(false);
        for(const el of this.controls.querySelectorAll('button,input,select'))el.disabled=true;
      },
      end:()=>{
        this.filming=null;
        for(const el of this.controls.querySelectorAll('button,input,select'))el.disabled=false;
        if(this.active)this.pause(true);
      },
    });
  }
  frame(camera,dt){
    if(!this.active)return;
    if(this.hold&&!this.dirty)return;
    this.dirty=false;
    const r=this.clip,film=this.filming;
    if(film)this.time=clamp((performance.now()-film.start)/film.length,0,1)*r.duration;
    else if(!this.hold)this.time=Math.min(r.duration,this.time+dt*this.rate);
    if(this.time>=r.duration&&!this.hold)this.pause(true);
    const state=r.read(this.time);
    state.review=true;
    const {x,y,z}=state.com;
    this.host.cameraReset();
    const k=camera.aspect;
    const v=Math.tan(camera.fov*Math.PI/360);
    const distance=Math.max(8.8,3.66/v,3.95/(k*v));
    if(this.pitch==='trip'){
      const angle=.24+.16*this.time;
      const d=Math.max(distance,.92*y/v);
      camera.position.set(x+Math.sin(angle)*d,y+1.96,z+Math.cos(angle)*d);
      camera.lookAt(x,Math.max(1.24,y-.22),z);
    }
    if(this.pitch==='plan'){
      camera.position.set(0,Math.max(distance,5.1/(k*v))+Math.max(y*1.33,4.25),.01);
      camera.lookAt(0,.6,0);
    }
    if(this.pitch==='floor'){
      camera.position.set(-distance*.9,1.8,distance*.87);
      camera.lookAt(x*.56,Math.max(1.56,Math.min(4.68,y*.58)),z*.63);
    }
    camera.updateMatrixWorld();
    this.state=state;
    const a=this.time/r.duration;
    this.scrub.value=String(Math.round(1000*a));
    this.stamp.textContent=this.time.toFixed(2)+' s　'+deg(state.angle);
    chart(this.plot.getContext('2d'),this.samples,a,this.plot.width,this.plot.height);
    return state;
  }
  paint(canvas,overlay){
    if(!this.active||!this.filming)return;
    const {canvas:target,text}=this.filming;
    const c=target.getContext('2d'),w=720,h=Math.min(847,720*canvas.height/canvas.width);
    const y=598-h*.5;
    c.fillStyle='#0a172a';c.fillRect(0,0,720,1280);
    c.fillStyle='#8ee7e7';c.font='900 24px system-ui';c.textAlign='left';
    c.fillText('A S O B I R O O M     /     G R A V I T Y    C R A S H',46,70);
    c.fillStyle='#fbfaf0';c.font='900 51px system-ui';
    c.fillText(text,46,148,644);
    c.drawImage(canvas,0,y,w,h);
    c.drawImage(overlay,0,y,w,h);
    c.fillStyle='#ffbe56';c.font='900 43px system-ui';
    c.fillText(label(this.owner.lastPost)+'   DOWN',46,1100);
    c.fillStyle='#fbfaf0';c.font='700 32px system-ui';c.textAlign='right';
    c.fillText(this.stamp.textContent,674,1099,294);
    c.drawImage(this.plot,46,1135,628,91);
  }
}
