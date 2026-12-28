import {fenceDistance} from '../../homerun-fielding.js?v=stadium1228a';
import {pitchedFrame,releasePhase} from './mound.js?v=stadium1228a';
import {clamp,DELAY} from '../../homerun/atbat.js?v=stadium1228a';
import {BALL_TYPES} from '../../homerun-records.js?v=stadium1228a';
import {$,press} from './dugout.js?v=stadium1228a';

export function snapshot(t,pos,defender){
  return {t,x:pos.x,y:pos.y,z:pos.z,a:defender.position.x,b:defender.position.y,c:defender.position.z,yaw:defender.rotation.y};
}
export class Take{
  constructor(pitch,f,swing,hand,row,mask){
    this.mask=mask;this.field=f.livePlay;
    this.run={out:!!f.out,foul:!!f.foul,verdict:f.verdict};
    this.pitch={...pitch};this.s=swing?{...swing,hand}:{x:0,y:1,hand};
    this.trackAngle=f.defense?
      clamp(Math.atan2(f.defense.landing.x,-f.defense.landing.z)+hand*.135,-.70,.70):hand*.205;
    this.frames=f.replayPath||[]; // reference the existing bounded buffer
    this.contact=Math.max(.47,.47+pitch.duration+(f.timing||0));
    this.label=row.label;this.speed=row.speed;this.distance=row.distance;
    this.angle=row.angle;this.fielder=f.defense?.index;
    this.rarity=pitch.rarity;
    this.timing=f.timing??null;this.swing=!!swing;
    this.hr=!!f.hr;this.miss=!!f.miss;
    this.cross=f.defense?.wallPoint?.t??Infinity;
  }
  get count(){return this.frames.length}
  get duration(){return this.contact+Math.max(.45,this.frames.at(-1)?.t||0)}
  entry(i){const p=this.frames[i];return [p.x,p.y,p.z]}
  pose(time){
    const age=time-this.contact;
    const t=age+this.pitch.duration+(this.timing||0);
    if(age<0||this.count===0){
      const p=pitchedFrame(this.pitch,t,this.timing);
      return {age,t,...p};
    }
    const a=this.frames;
    if(this.count===1)return {...a[0],t,age};
    let l=0,r=a.length-1;
    while(r-l>1){const k=(l+r)>>1;if(a[k].t<age)l=k;else r=k}
    const p=a[l],q=a[r],u=clamp((age-p.t)/(q.t-p.t),0,1);
    const v=k=>p[k]+(q[k]-p[k])*u;
    return {age,t,x:v('x'),y:v('y'),z:v('z'),a:v('a'),b:v('b'),c:v('c'),yaw:q.yaw};
  }
}

const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function direct(camera,p,clip,mode){
  const {x,y,z,age}=p,hand=clip.s.hand;
  const d=Math.hypot(x,z),a=Math.atan2(x,-z);
  camera.clearViewOffset();camera.up.set(0,1,0);
  const w=camera.aspect;
  let fov=clamp(30/w,49,68),at=[0,1.06,-5.5],eye=[0,1.94,4.95];
  const k=smooth((age+.005)/.51);
  if(mode==='broadcast'){
    // An elevated line camera holds the swing and pans towards the fence.
    eye=[hand*8.6,3.95,5.36];
    fov=clamp(20/w,28,55);
    at=[x*.68,y*.56+.53,z*.83];
    if(age>0)at=[x,y,z];
  }else if(mode==='barrel'&&age<.21){
    const spot=clip.s;
    eye=[hand*1.69,1.16,-1.84];
    fov=clamp(30/w,47,82);
    at=[spot.x*.45-hand*.332,.38+spot.y*.62,.05];
  }else if(mode==='infield'){
    // View from above centre field back towards the home-plate bowl.
    const chase=smooth((age-.05)/.69);
    const depth=clamp(58/Math.sqrt(w),58,84);
    eye=[-3.6+chase*x,depth*.496+chase*Math.max(0,y-6),-depth+chase*z];
    at=[chase*x,chase*y,-5.6+chase*z];
    fov=clamp(76/w,51,88);
  }else if(mode==='bench'){
    const s=hand*Math.SQRT1_2,pan=smooth(age/.32);
    eye=[s*(14.3+18.74),1.69,(18.74-14.3)*Math.SQRT1_2];
    at=[x*pan,1+(y-1)*pan,z*pan];
    fov=clamp(5.66/w,8,16)+10*pan;
  }else if(mode==='upper'){
    eye=[13,46,18];at=[0,0,-23];
    if(age>0){
      eye=[x*k+13,46+y*k,z*k+18];at=[x*k,y*k,-23+(z+23)*k];
    }
  }else if(mode==='wall'){
    const angle=clip.trackAngle,r=fenceDistance(angle)+11.5;
    eye=[Math.sin(angle)*r,11.8,-Math.cos(angle)*r];
    const span=Math.hypot(eye[0]-x,eye[1]-y,eye[2]-z);
    fov=clamp(Math.atan2(7.45,span)*360/Math.PI,8.8,55);
    at=[x,y,z];
  }else if(age>0){
    const length=Math.min(23,6+d*.112);
    const side=mode==='barrel'?6.8:3.9;
    const cam=[x-Math.sin(a)*length+Math.cos(a)*side,y+3+Math.min(9,d*.068),z+Math.cos(a)*length+Math.sin(a)*side];
    for(let j=0;j<3;j++){
      eye[j]+=(cam[j]-eye[j])*k;
      at[j]+=([x,y,z][j]-at[j])*k;
    }
    fov-=5*k;
  }
  camera.position.set(...eye);camera.lookAt(...at);
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
export class Review{
  constructor(port,api){
    this.port=port;this.api=api;
    this.legacy=[];
    $('nightPause').onclick=()=>{
      this.hold=!this.hold;
      if(!this.hold&&this.time>=this.clip.duration)this.time=0;
      this.wake();
    };
    $('nightLens').onchange=()=>this.wake();
    $('nightRateReplay').onchange=()=>{this.hold=false;this.wake()};
    $('nightSeek').oninput=()=>{
      this.hold=true;this.time=Number($('nightSeek').value)*this.clip.duration/1e3;
      this.wake();
    };
    $('nightHit').onclick=()=>{this.time=this.clip.contact;this.hold=true;this.wake()};
    $('nightEnd').onclick=()=>{if(!this.film)this.port.back()};
    $('nightFilm').hidden=!api?.highlight||!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder;
    $('nightFilm').onclick=()=>this.record();
  }
  reset(){
    this.clip=null;this.legacy.length=0;
    $('nightCut').hidden=true;$('nightStamp').hidden=true;
  }
  buttons(){
    const rows=$('shotResults').children;
    for(const [n,c] of this.legacy.entries()){
      if(c?.field?.split&&rows[n]){
        const {defense,batter}=c.field.split;
        const info=document.createElement('small');
        info.textContent='二塁到達の予測　打者 '+batter.toFixed(2)+'秒 / タッチ '+defense.toFixed(2)+'秒';
        rows[n].append(info);
      }
      if(c&&rows[n])press(rows[n],'リプレイ',()=>this.port.review(c),'legacyReplay-'+n,'nightLegacy');
    }
  }
  open(c){
    this.clip=c;
    this.time=0;this.hold=false;this.film=null;this.dirty=true;
    this.port.club.resetDefense();
    const mat=this.port.club.ballMaterial;
    mat.color.setHex(BALL_TYPES[c.rarity].color);
    mat.metalness=c.rarity==='normal'?0:.45;
    mat.emissive.setHex(c.rarity==='diamond'?0x16788c:c.rarity==='gold'?0x664000:0);
    $('nightStamp').hidden=false;$('nightCut').hidden=false;
    $('nightStamp').textContent=c.pitch.name+'　'+Math.round(c.pitch.speed)+' km/h　·　'+
      c.label+(c.distance?' '+c.distance+' m':'');
    $('nightPause').focus({preventScroll:true});this.wake();
  }
  close(){
    this.clip=null;
    $('nightCut').hidden=$('nightStamp').hidden=true;
  }
  wake(){
    $('nightPause').textContent=this.hold?'再生':'停止';
    this.dirty=true;
    this.port.schedule();
  }
  record(){
    if(this.film||!this.clip)return;
    const c=document.createElement('canvas');
    c.width=720;c.height=1280;
    const shot=this.clip,progress=this.time;
    const duration=clamp((shot.duration+.5)*1e3,2500,11200);
    this.api.highlight({
      canvas:c,label:shot.label+' · '+shot.pitch.name,duration,
      start:()=>{
        if(this.clip!==shot)return;
        this.film={c,t:performance.now(),ctx:c.getContext('2d'),duration};
        this.hold=false;this.time=0;
        $('nightCut').hidden=true;this.wake();
      },
      end:()=>{
        this.film=null;
        if(this.clip!==shot)return;
        this.time=progress;this.hold=true;
        $('nightCut').hidden=false;this.wake();
      },
    });
  }
  tick(dt){
    if(this.hold&&!this.dirty)return false;
    this.dirty=false;
    const c=this.clip;
    if(this.film){
      this.time=c.duration*clamp((performance.now()-this.film.t)/(this.film.duration-325),0,1);
    }else if(!this.hold){
      this.time=Math.min(c.duration,this.time+dt*Number($('nightRateReplay').value));
      if(this.time>=c.duration){this.hold=true;this.wake()}
    }
    const p=c.pose(this.time);
    $('nightSeek').value=String(this.time*1000/c.duration);
    $('nightClock').textContent=(p.age<0?'−':'+')+Math.abs(p.age).toFixed(2)+' s';
    const {camera,club}=this.port;
    const moment=c.pitch.start+p.t;
    const windup=p.t<c.pitch.duration*releasePhase;
    club.updatePitcher(c.pitch,moment,windup?'windup':'pitch',null);
    club.ball.visible=p.age<=0||!c.miss||p.age<.085;
    if(!windup)club.ball.position.set(p.x,p.y,p.z);
    club.ball.rotation.set(p.t*25,p.t*(c.pitch.bx||0)*14,0);
    club.updateBatter(c.s,c.swing?clamp(p.age+DELAY,0,.34):0,c.s.hand,false,c.pitch.duration-p.t);
    club.update(!c.count||p.age<.45||['broadcast','wall','bench','infield'].includes($('nightLens').value),false);
    if(c.field){
      if(p.age>=0)club.liveDefense(c.field,p.age);
      else club.resetDefense();
    }else if(c.fielder!=null)club.playDefense(c.fielder,p);
    const view=windup?{...p,...club.ball.position}:p;
    direct(camera,view,c,$('nightLens').value);
    return true;
  }
  copy(){
    if(!this.film)return;
    const {ctx}=this.film;
    const src=$('projection').hidden?$('field'):$('projection');
    ctx.fillStyle='#081731';ctx.fillRect(0,0,720,1280);
    for(const sheet of [src,$('nightAir')]){
      const ratio=Math.max(720/sheet.width,1032/sheet.height);
      const w=720/ratio,h=1032/ratio;
      ctx.drawImage(sheet,(sheet.width-w)/2,(sheet.height-h)/2,w,h,0,108,720,1032);
    }
    const shot=this.clip;
    ctx.font='italic 950 45px sans-serif';ctx.fillStyle='#ffe295';
    ctx.fillText('HOMERUN IMPACT',27,69,478);
    ctx.font='bold 26px sans-serif';ctx.fillStyle='#fff6e7';ctx.fillText('Asobiroom',537,66,157);
    ctx.fillStyle='#f15a38';ctx.fillRect(0,102,720,6);ctx.fillRect(0,1140,720,6);
    ctx.fillStyle='#ffd053';ctx.font='bold 41px sans-serif';ctx.fillText(shot.label,30,1201,373);
    ctx.fillStyle='#fff5d8';ctx.textAlign='right';
    ctx.fillText(shot.distance?shot.distance+' m':'',690,1201);
    ctx.textAlign='left';ctx.font='bold 27px sans-serif';
    ctx.fillText(shot.pitch.name+'  '+Math.round(shot.pitch.speed)+' km/h'+(shot.speed?'   ·   打球 '+shot.speed+' km/h    '+shot.angle+'°':''),30,1250,655);
  }
}
