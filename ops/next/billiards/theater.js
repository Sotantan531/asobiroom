const api=window.AsobiNext;
const byId=id=>document.getElementById(id);
const short=n=>Number(n.toFixed(2));
const shotNames=['追尾','俯瞰','ポケット'];
const speed=[.25,.4,.7,1,1.5,2];
const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));

export function openPlaque(port,get,register) {
  const play=byId('studioOpen');
  try{
    if(localStorage.getItem('asobiroom.dev.pool.studio.v1')!==null)
      import('./book.js').then(({StudioBook})=>{
        const {cleared,stars}=new StudioBook().totals;
        if(cleared&&!get())byId('studioProgress').textContent=cleared+' / 100 クリア　・　★ '+stars;
      }).catch(()=>{});
  }catch{}
  let loading;
  const open=async auto=>{
    if(!port.idle()||loading)return;
    play.disabled=true;
    play.setAttribute('aria-busy','true');
    byId('studioError').hidden=true;
    try {
      if(!get()){
        loading=import('./studio.js');
        const {Studio}=await loading;
        register(new Studio(port));
      }
      if(port.idle())get().home(auto);
    }catch(error){
      byId('studioError').hidden=false;
      byId('studioError').textContent='課題を読み込めません。通信を確認して、もう一度お試しください。';
      console.error(error);
    }finally{
      play.removeAttribute('aria-busy');
      play.disabled=false;
      loading=null;
    }
  };
  play.onclick=()=>open(false);
  const invited=()=>!!api?.roomInvite('cue-cup')||api?.challenge()?.mode?.startsWith('cue-');
  if(invited())open(true);
  window.addEventListener('hashchange',()=>{if(invited())open(true);});
}

// A little chalk noise at the tip, a short woody resonance in the rail
// and the lower-pitched cloth strike at a jump landing. Reuse the existing
// master/SFX chain. The original background loop and mute states are kept.
const sounds={
  tip:[3840,.049,.085,490],
  rail:[594,.12,.046,123],
  resin:[4200,.053,.052,1730],
  cloth:[334,.136,.18,91],
};
let last=-1;
export function textureSound(audio,x,speed,type) {
  if(!audio.ready || !Number.isFinite(x)||speed<.16)return;
  const {ctx,fx}=audio;
  const now=ctx.currentTime;
  if(now-last<.022 && type!=='tip')return;
  last=now;
  const panner=ctx.createStereoPanner?.();
  if(panner){panner.pan.value=clamp(x*.65,-.8,.8);panner.connect(fx);}
  const dest=panner||fx;
  const [cut,duration,gain,hz]=sounds[type];
  const volume=gain*Math.min(1,.12+speed*.32);
  audio.brush(now,duration,volume,cut,dest);
  audio.note(hz,now+.006,duration,.3*volume,'sine',dest,hz*.74);
}

export class Theater {
  constructor(port) {
    this.port=port;
    this.intro=port.reduce.matches?0:1;
    this.rec=null;
    this.dust=null;
    byId('studioSkip').hidden=!this.intro;
    byId('studioSkip').onclick=()=>this.skip();
    byId('gameCanvas').addEventListener('pointerdown',()=>this.skip());
    this.hasRecorder=!!(api?.highlight&&port.view.canvas.captureStream&&window.MediaRecorder);
    const control=(id,fn,event='onclick')=>{
      byId(id)[event]=()=>{
        const replay=port.replay;
        if(!replay||this.rec)return;
        fn(replay);
        this.update(replay);
        port.wake();
      };
    };
    control('filmCamera',r=>{r.angle=(r.angle+1)%3;});
    control('filmPause',r=>{
      r.paused=!r.paused;
      if(!r.paused&&r.time>=r.to){r.time=r.from;r.played=false;}
    });
    control('filmRate',r=>{r.rate=speed[(speed.indexOf(r.rate)+1)%speed.length];});
    control('filmScrub',r=>{
      r.paused=true;
      r.time=r.from+(r.to-r.from)*Number(byId('filmScrub').value)/1000;
      r.played=r.time>=r.hit.time;
    },'oninput');
    byId('filmSave').onclick=()=>this.save();
    byId('filmSave').hidden=!this.hasRecorder;
  }
  get recording(){return !!this.rec;}
  skip(){
    if(!this.intro)return;
    this.intro=0;
    byId('studioSkip').hidden=true;
    this.port.wake();
  }
  opening(dt,reduced) {
    if(!this.intro)return 0;
    if(reduced||this.intro<=dt/2.15)this.skip();
    else this.intro-=dt/2.15;
    return this.intro**2;
  }
  chalk(cue,angle,spin,power,lift) {
    const s=Math.sin(angle),c=Math.cos(angle);
    this.dust={x:cue.x+.03*spin.x*c+.042*s,y:.068+.027*spin.y+.00042*lift,
      z:cue.z-.03*spin.x*s+.042*c,s,c,power};
  }
  clip(trick) {
    const f=this.port.film;
    if(f.length<=1)return null;
    const clip=f.highlight();
    if(!trick)return clip;
    const hit=clip?.hit||{x:this.dust?.x||0,z:this.dust?.z||0,id:0,time:0,silent:true};
    return {from:0,to:f.time,hit};
  }
  begin(clip,trick) {
    const manual=this.port.reduce.matches;
    return {...clip,angle:manual?1:trick?0:2,rate:trick?(clip.to<1.4 ? .25:clip.to<2.7 ? .4:.7):.4,time:clip.from,paused:false,played:false};
  }
  sync(r) {
    byId('controls').classList.toggle('poolFilm',!!r);
    byId('studioCinema').hidden=!r;
    if(!r)return;
    byId('stopReplay').hidden=!!this.rec;
    for(const id of ['filmPause','filmScrub','filmRate','filmCamera','filmSave'])byId(id).disabled=!!this.rec;
    this.update(r);
  }
  update(r) {
    byId('filmScrub').value=Math.round((r.time-r.from)*1000/Math.max(.001,r.to-r.from));
    byId('filmCamera').textContent=shotNames[r.angle];
    byId('filmHead').textContent=short(Math.min(r.to-r.from,r.time-r.from))+' / '+short(r.to-r.from)+' 秒';
    byId('filmPause').textContent=r.paused?'再生':'停止';
    byId('filmRate').textContent=byId('filmFactor').textContent='×'+short(r.rate);
  }
  watch(r,dt){
    if(this.rec){
      const {at,rate,duration}=this.rec;
      r.time=clamp(r.from+(Math.min(duration,performance.now()-at)*.001-.15)*rate,r.from,r.to);
    } else if(!r.paused)r.time+=dt*r.rate;
    this.update(r);
  }
  save(title='BILLIARDS CLUB',sub='REPLAY'){
    const p=this.port;
    const current=p.replay, clip=current||this.clip(true);
    if(this.rec||!clip||!this.hasRecorder)return;
    const canvas=document.createElement('canvas');
    canvas.width=720;canvas.height=1280;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)return;
    const rate=clamp((clip.to-clip.from)/5.2,.09,2);
    const duration=Math.round(((clip.to-clip.from)/rate+.55)*1000);
    const record={canvas,ctx,rate,duration,title,sub};
    const source=p.world;
    api.highlight({canvas,label:title+' ・ '+sub,duration,
      start:()=>{
        if(p.world!==source || p.replay!==current)throw Error('Shot changed');
        if(!current)p.playHighlight();
        if(!p.replay)throw Error('Unavailable shot');
        if(p.view.lens.w>p.view.lens.h)record.trace=mapFilm(p.film);
        this.rec=record;
        // When WebGL has stalled for multiple frames, a second GPU read
        // per video frame can reduce a recording to a still. Reuse the
        // same overhead cache and real ShotFilm motion instead.
        p.view.captureTop=p.view.stalls>=2&&!window.AsobiDisplay?.custom;
        if(p.view.captureTop)p.replay.angle=1;
        record.at=performance.now();
        Object.assign(p.replay,{paused:false,rate,played:false,time:clip.from});
        this.sync(p.replay);
        p.wake();
      },
      end:()=>{
        if(this.rec!==record)return;
        this.rec=null;
        p.view.captureTop=false;
        p.stopHighlight();
      }});
  }
  // Called within the render turn. WebGL's default back buffer does not
  // need preserveDrawingBuffer or readPixels on any ordinary frame.
  draw(data,view) {
    if(!this.rec||!data.replay)return;
    const {ctx,title,sub,trace}=this.rec;
    const {canvas,ink,lens}=view;
    const {time,from,to}=data.replay;
    const width=720,height=1080;
    const scale=Math.min(height/lens.h,width/lens.w);
    const w=lens.w*scale,h=lens.h*scale;
    const x=(width-w)/2,y=(1280-h)/2;
    ctx.fillStyle='#041a19';ctx.fillRect(0,0,720,1280);
    if(trace){
      const {hit}=data.replay;
      const target=data.pose[hit.id],cue=data.pose[0];
      const subject=(data.studio?.active && time<(data.physics.log.firstAt??0))?cue:target;
      const point=lens.screen(subject?.visible?subject.x:hit.x,
        subject?.visible?subject.y:.055,subject?.visible?subject.z:hit.z);
      const zoom=Math.max(720/lens.w,652/lens.h);
      const vw=720/zoom,vh=652/zoom;
      const px=clamp(point.x-vw/2,0,lens.w-vw),py=clamp(point.y-vh/2,0,lens.h-vh);
      const panel=layer=>ctx.drawImage(layer,px/lens.w*layer.width,py/lens.h*layer.height,
        vw/lens.w*layer.width,vh/lens.h*layer.height,0,124,720,652);
      if(view.club.renderer&&!view.lost&&!view.cachedShot)panel(canvas);
      panel(ink);
      ctx.textAlign='center';ctx.textBaseline='middle';
      lowerMap(ctx,trace,time,data.pose);
    }else{
      if(view.club.renderer&&!view.lost&&!view.cachedShot)ctx.drawImage(canvas,x,y,w,h);
      ctx.drawImage(ink,x,y,w,h);
    }
    const text=(s,y,font,color)=>{
      ctx.fillStyle=color;
      ctx.font=font;
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(s,360,y,656);
    };
    const top=trace?38:y-70,bottom=trace?1168:y+h;
    text('ASOBIROOM     /     BILLIARDS CLUB',top,'700 21px Arial','#edcf95');
    text(title,top+41,'700 32px sans-serif','#fff7d9');
    text(sub,bottom+42,'700 28px sans-serif','#fff7d9');
    ctx.fillStyle='#1f514d';ctx.fillRect(60,bottom+79,600,5);
    ctx.fillStyle='#e4b660';ctx.fillRect(60,bottom+79,600*(time-from)/(to-from),5);
  }
}

export function chalk(ctx,lens,data) {
  const source=data.chalk;
  const t=data.replay?.time??data.filmTime;
  if(!source||!t||t>.47||data.reduced)return;
  const {x,y,z,power,s,c}=source;
  const alpha=(1-t/.47)**1.8;
  ctx.save();
  ctx.fillStyle='#9fdafa';
  for(let i=0;i<29;i++){
    const angle=i*2.4;
    const k=(.42+.6*power)*(.34+(i%5)*.078);
    const across=Math.sin(angle)*k,back=Math.cos(angle)*k*.72;
    const yy=y+t*(.2+(i%7)*.081)-1.48*t*t;
    if(yy<.005)continue;
    const p=lens.screen(x+t*(across*c+back*s),yy,z+t*(back*c-across*s));
    if(p.distance<.1)continue;
    ctx.globalAlpha=alpha*(.36+(i%5)*.14);
    ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.56,p.radius*(.025+.10*t)),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function mapFilm(film) {
  const points=[];
  // At most 660 compact poses. This is allocated only while the user
  // records a wide-screen shot as a vertical movie.
  for(let i=0;i<film.length;i+=2){
    const pose=film.sample(i/60);
    points.push(pose.filter(b=>b.visible).map(b=>[b.id,b.x,b.z]));
  }
  return points;
}
function lowerMap(ctx,samples,time,pose) {
  ctx.save();
  ctx.translate(360,1000);
  const x=z=>-z*116,y=x=>x*116;
  ctx.beginPath();ctx.roundRect(-316,-167,632,334,18);ctx.fillStyle='#205b53';ctx.fill();
  ctx.strokeStyle='#bd9354';ctx.lineWidth=5;ctx.stroke();
  for(const side of [-1,1])for(const edge of [-1,0,1]){
    ctx.beginPath();ctx.arc(edge*297,side*149,14,0,Math.PI*2);ctx.fillStyle='#0c201e';ctx.fill();
  }
  const last=[];
  ctx.lineWidth=2;
  for(let i=0;i<Math.min(samples.length,time*30);i++){
    for(const [id,a,b] of samples[i]) {
      const here=[x(b),y(a)];
      if(last[id]&&Math.hypot(here[0]-last[id][0],here[1]-last[id][1])>2){
        ctx.strokeStyle=id?'#ffcb74bd':'#ecfff7';
        ctx.beginPath();ctx.moveTo(...last[id]);ctx.lineTo(...here);ctx.stroke();
      }
      last[id]=here;
    }
  }
  for(const b of pose){
    if(!b.visible)continue;
    ctx.fillStyle=b.id?'#ffd979':'#fffef3';
    ctx.beginPath();ctx.arc(x(b.z),y(b.x),10,0,Math.PI*2);ctx.fill();
    if(!b.id)continue;
    ctx.fillStyle='#071d18';ctx.font='700 13px system-ui';ctx.fillText(b.id,x(b.z),y(b.x),19);
  }
  ctx.restore();
}
