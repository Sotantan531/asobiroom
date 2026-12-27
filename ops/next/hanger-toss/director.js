const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Direct a second camera from the actual recorded world transform. The
// launch orbit, zoom and first-person selection remain the player's own.
export function direct(focus,snap){
  if(snap.cut==='bar')return focus.highlight(snap.pose,snap.point,snap.phase);
  if(snap.cut==='room')return focus.play({top:82,bottom:85});
  const {camera,width,height}=focus;
  const {x,y,z}=snap.pose.position;
  const aspect=width/height,wide=aspect>1.42;
  const lead=snap.cut==='lead';
  const d=(lead?1.3:1.08)/clamp(aspect,.43,1.1);
  const a=lead?1.88:.69;
  camera.position.set(x-d*Math.cos(a),y+(lead?.65:.29)*d,z-d*Math.sin(a));
  camera.zoom=1;
  camera.fov=wide?52:44;
  camera.clearViewOffset();
  camera.lookAt(x,y+.087,z+.057);
  camera.updateMatrixWorld(true);
}
export class Director{
  constructor({ui,api,show,sound,sim,reduce,paint}){
    Object.assign(this,{ui,api,show,sound,sim,reduce,paint});
    this.available=!!(api?.highlight&&window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream);
    this.running=false;
    this.exporting=false;
    const bar=$('washCuts');
    $('washFilm').hidden=!this.available;
    $('washSeek').oninput=()=>{
      this.s=this.clip.seconds*Number($('washSeek').value)/1000;
      this.toggle(true);
      this.rang=true;
    };
    $('washSpeed').onchange=()=>{this.speed=Number($('washSpeed').value);this.paint()};
    $('washLens').onchange=()=>{this.cut=$('washLens').value;this.paint()};
    $('washPause').onclick=()=>this.toggle(!this.paused);
    $('washFilm').onclick=()=>this.export();
    bar.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation()};
  }
  toggle(stop){
    if(!stop&&this.s>=this.clip.seconds){this.s=0;this.rang=false}
    this.paused=stop;
    this.last=null;
    this.paint();
    $('washPause').textContent=stop?'再生':'停止';
  }
  start(clip,label){
    if(!clip?.seconds)return;
    this.clip=clip;
    this.label=label;
    this.running=true;
    this.last=null;
    this.rang=false;
    this.s=0;
    this.cut=this.reduce.matches?'room':'follow';
    this.speed=clip.seconds>4?.75:.5;
    $('washLens').value=this.cut;
    $('washSpeed').value=this.speed;
    $('washCuts').hidden=false;
    $('washSeek').value=0;
    $('washStamp').textContent='';
    $('cinema').classList.add('washScreen');
    this.toggle(false);
    this.show('cinema');
  }
  stop(){
    this.running=false;
    $('washCuts').hidden=true;
    $('cinema').classList.remove('washScreen');
  }
  tick(now){
    const {clip,sim}=this;
    if(!this.running)return null;
    const elapsed=this.last==null?0:Math.max(0,(now-this.last)*.001);
    this.last=now;
    if(this.exporting){
      this.s=clip.seconds*clamp((performance.now()-this.begin)/this.duration,0,1);
    }else if(!this.paused){
      this.s+=this.speed*elapsed;
      if(this.s>=clip.seconds){this.s=clip.seconds;this.toggle(true)}
    }
    const s=clamp(this.s,0,clip.seconds);
    const snap=clip.sample(s);
    $('washSeek').value=Math.round(1000*s/clip.seconds);
    $('washStamp').textContent=s.toFixed(2)+' / '+clip.seconds.toFixed(2)+' 秒';
    if(!this.rang&&s>=clip.contact){
      if(clip.main.won)this.sound.play('slow');
      this.rang=true;
    }
    const point={x:snap.pose.rodX+clip.offset,y:sim.ROD.y,z:sim.ROD.z};
    return {...snap,phase:s/clip.seconds,point,cut:this.exporting?'follow':this.cut};
  }
  export(){
    if(this.exporting||!this.available)return;
    this.video??=document.createElement('canvas');
    const canvas=this.video;
    canvas.width=720;canvas.height=1280;
    this.duration=Math.round(clamp(this.clip.seconds*2000,2900,11200));
    this.api.highlight({
      canvas,label:this.label,duration:this.duration,
      start:()=>{
        if(!this.running)return;
        this.exporting=true;this.begin=performance.now();this.paint();
        $('washCuts').hidden=$('skip').hidden=true;
      },
      end:()=>{
        this.exporting=false;
        $('skip').hidden=false;
        if(this.running)this.show('end');
        canvas.width=canvas.height=1;
      },
    });
  }
  draw(frame){
    if(!this.running||!this.exporting||!frame)return;
    const src=$(this.ui.gpu?'view':'fallback');
    if(!src.width||!src.height)return;
    const ctx=this.video.getContext('2d',{alpha:false});
    ctx.fillStyle='#092c31';ctx.fillRect(0,0,720,1280);
    const scale=Math.max(720/src.width,1016/src.height);
    const w=src.width*scale,h=src.height*scale;
    ctx.save();
    ctx.beginPath();ctx.rect(0,133,720,1016);ctx.clip();
    ctx.drawImage(src,(720-w)/2,133+(1016-h)/2,w,h);
    ctx.restore();
    ctx.fillStyle='#ffcb57';ctx.font='italic 900 56px Arial';
    ctx.fillText('HANGER TOSS',35,83);
    ctx.fillStyle='#f9f7e2';ctx.font='bold 26px system-ui';
    ctx.fillText('Asobiroom',530,80);
    ctx.fillText(this.label,32,1219,490);
    ctx.fillStyle='#ffcb57';ctx.font='900 37px Arial';
    ctx.fillText(this.s.toFixed(2)+' s',561,1224);
    ctx.fillRect(0,1148,720*frame.phase,9);
  }
}
