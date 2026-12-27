import {$,put,reveal,reduced,now} from '../../labs/arcade/hall.js';
import {clamp} from '../../labs/sky-stack/floors.js';
import {box} from '../../labs/life-jackpot/paint.js';
import {paintQR} from '../core/qr.js';
import {climate,moods,floorsToMetres} from './cities.js';
import {filmstrip,rewind,cameras,buildView} from './worksite.js';
import {harbour} from './harbour.js';
import {island} from './island.js';
import {digits,summary} from './dock.js';

const dimensions={square:[1080,1080],tall:[1080,1920],wide:[1200,630]};
function surface(canvas,w,h){
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  return {w,h,c,d:1};
}
function lettering(c,text,x,y,px,max,align='left',fill='#fff'){
  c.fillStyle=fill;c.textBaseline='middle';c.textAlign=align;
  c.font='900 '+px+'px "Hiragino Sans", "Noto Sans JP", system-ui';
  c.fillText(text,x,y,max);
}
function banner(view){
  const {c,w}=view;
  const font=Math.round(w*.029);
  box(c,font,font,font*8.47,font*1.81,font*.91,'#082952df');
  lettering(c,'ASOBIROOM',font*5.22,font*1.87,font,font*7.2,'center');
}
function photo(view,game,run,url){
  const {c,w,h}=view,wide=w>h;
  const zone=run?.spec.zone??game.dock.zone;
  const time=run?climate[zone].time:game.dock.time;
  const source=harbour();
  const t=7920;
  source.draw(view,zone,time,t);source.clear();
  const area=wide?{x:0,y:38,w:706,h:h-50}:{x:0,y:81,w,h:h-408};
  const city=climate[zone];
  const builds=game.album.view.runs.filter(r=>r?.won&&r.spec.zone===zone);
  let name,main,detail;
  if(run){
    const n=run.stack.length-1;
    buildView(view,area,{run,t,time,whole:true,complete:run.won,crown:game.album.view.data.roof});
    name=run.spec.name+'　'+city.name;
    main=digits(run.score)+' 点　'+n+' 階';
    detail=floorsToMetres(n)+' m　PERFECT '+run.perfect+'回';
  }else{
    island(view,area,{...game.map(t),labels:false});
    const count=builds.reduce((v,r)=>v+r.spec.goal,0);
    name=city.type+'の街　'+moods[time];
    main=city.name;
    detail='完成 '+builds.length+'/3 棟　合計 '+floorsToMetres(count)+' m';
  }
  banner(view);
  const x=wide?692:42,y=wide?30:h-332;
  box(c,x,y,w-x-36,h-y-32,36,'#082956f4','#f2ffe6',4);
  lettering(c,'SKY STACK',x+36,y+61,47,420,'left','#ffe682');
  lettering(c,name,x+36,y+(wide?144:123),36,wide?398:675);
  lettering(c,main,x+36,y+(wide?214:196),wide?57:67,wide?402:681);
  lettering(c,detail,x+36,y+(wide?284:258),wide?31:34,wide?398:682,'left','#aaf0e7');
  const scale=4;
  const qx=wide?826:w-263,qy=wide?h-272:h-280;
  paintQR(c,url,qx,qy,scale);
  lettering(c,'ゲームを開く',qx+98,qy+222,24,218,'center','#defdff');
}

export class Studio{
  constructor(game){
    this.game=game;
    $('skArchive').title='完成した全都市の建物を再生';
    $('skHold').onclick=()=>this.play(!this.running);
    $('skRate').onchange=e=>{
      this.update(now());
      this.speed=Number(e.target.value);this.last=now();
    };
    $('skAngle').onclick=()=>{game.rotate();game.queue()};
    $('skCloseClip').onclick=()=>{
      this.running=false;
      if(this.archive){game.dock.render();game.set('Port')}
      else game.set('End');
    };
    $('skPosition').oninput=()=>this.skip($('skPosition').valueAsNumber);
    $('skEarlier').onclick=()=>this.jump(-1);
    $('skLater').onclick=()=>this.jump(1);
    $('skHit').onclick=()=>this.skip(this.strip.frames[this.index].impact);
    $('skFilm').onclick=()=>this.record();
    $('skRatio').onchange=()=>this.render();
    $('skCopy').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(this.address);
        put('skFeedback','ゲームのURLをコピーしました');
      }catch{put('skFeedback',this.address)}
    };
    $('skNative').onclick=async()=>{
      const data=this.send;
      if(!data)return;
      try{await navigator.share(data)}
      catch(error){if(error.name!=='AbortError')put('skFeedback','共有を開けません。画像を保存してください。')}
    };
    reveal('skFilm',!!(game.host.scene.captureStream&&window.MediaRecorder&&game.api?.highlight));
  }
  rewatch(run,archive=false){
    this.run=run;this.archive=archive;
    this.running=false;this.position=0;this.speed=Number($('skRate').value);
    this.strip=filmstrip(run);
    this.index=0;
    this.game.set('Clip');
    $('skPosition').max=Math.ceil(this.strip.length);
    this.skip(reduced?this.strip.frames[0].drop:0);
    this.play(!reduced);
  }
  play(value){
    if(value&&this.position>=this.strip.length)this.position=0;
    this.running=value;this.last=now();
    put('skHold',value?'停止':'再生');this.game.queue();
  }
  jump(direction){
    const n=clamp(this.index+direction,0,this.strip.frames.length-1);
    this.skip(this.strip.frames[n].drop);
  }
  skip(value){
    this.play(false);
    this.position=clamp(value,0,this.strip.length);
    this.update(now());this.game.queue();
  }
  update(t){
    if(this.running){
      this.position=clamp(this.position+Math.max(0,t-this.last)*this.speed,0,this.strip.length);
      this.last=t;
      if(this.position>=this.strip.length)this.play(false);
    }
    const moment=rewind(this.strip,this.position),n=moment.row.n;
    this.index=n;
    const pos=$('skPosition');
    pos.value=Math.round(this.position);
    const label=(n+1)+'階　'+(moment.moving?'放す前':moment.age<0?'落下中':'着地');
    pos.setAttribute('aria-valuetext',label);
    put('skStep',label);
    $('skEarlier').disabled=n===0;
    $('skLater').disabled=n===this.strip.frames.length-1;
    const r=moment.row;
    put('skNote',summary(r)+' ・ '+(Math.abs(r.release.air).toFixed(1))+' m/s');
    return moment;
  }
  record(){
    const game=this.game,{run,strip}=this;
    const canvas=document.createElement('canvas');
    const view=surface(canvas,720,1280),source=harbour();
    const frame=strip.frames[this.index],mode=game.angle;
    const first=strip.frames[Math.max(0,this.index-2)].start;
    const last=frame.end;
    const duration=Math.min(11000,Math.max(3290,(last-first)*1.19));
    const {zone}=run.spec,time=climate[zone].time;
    let handle;
    game.api.highlight({canvas,duration,label:'スカイ工務店　'+(frame.row.n+1)+'階まで',
      start(){
        const start=performance.now();
        const draw=()=>{
          const age=performance.now()-start;
          const t=first+(last-first)*Math.min(age/duration,.999999);
          const moment=rewind(strip,t);
          source.draw(view,zone,time,t);
          buildView(view,{x:0,y:95,w:720,h:1010},{run,moment,t,mode,time,reduced,replay:true,crown:game.album.view.data.roof});
          banner(view);
          box(view.c,50,1056,620,157,33,'#0a2d5eef');
          lettering(view.c,run.spec.name+'　'+(moment.row.n+1)+'階',360,1105,37,553,'center');
          lettering(view.c,moment.age>=0?summary(moment.row):moment.moving?'SKY STACK':'放した！',360,1171,32,552,'center','#fff696');
          if(age<duration)handle=requestAnimationFrame(draw);
        };
        draw();
      },
      end(){cancelAnimationFrame(handle);source.clear();canvas.width=1}
    });
  }
  snapshot(run){
    this.removeSnapshot();
    const canvas=document.createElement('canvas');
    try{
      const view=surface(canvas,768,864);
      const {zone}=run.spec;
      const source=harbour(),time=climate[zone].time,t=2191;
      source.draw(view,zone,time,t);source.clear();
      const strip=filmstrip(run);
      const moment=rewind(strip,strip.frames.at(-1).impact+(run.won?427:81));
      buildView(view,{x:0,y:0,w:view.w,h:view.h},{run,moment,t,time,reduced,crown:this.game.album.view.data.roof});
      canvas.hidden=true;
      canvas.setAttribute('data-asobi-next-picture','');
      $('sk').append(canvas);
      this.shot=canvas;
    }catch{canvas.width=1}
  }
  removeSnapshot(){
    if(this.shot){this.shot.remove();this.shot.width=1;this.shot=null}
  }
  photo(run){
    this.subject=run;
    const url=new URL('/dev/refresh/labs/sky-stack/',location.origin);
    url.hash='town='+(run?.spec.zone??this.game.dock.zone);
    this.address=url.href;
    this.game.dock.dialog('skPreview',run?'完成写真・記録':'街の絵はがき');
    this.render();
  }
  render(){
    this.release(false);
    const canvas=$('skCanvas'),format=$('skRatio').value,slug='sky-stack-'+format+'.png';
    const id=this.serial;
    reveal('skNative',false);reveal('skSave',false);
    put('skFeedback','画像を作っています…');
    const error=()=>put('skFeedback','画像を作れません。サイズを変更してお試しください。');
    try{
      const view=surface(canvas,...dimensions[format]);
      photo(view,this.game,this.subject,this.address);
      canvas.toBlob(blob=>{
        if(id!==this.serial)return;
        if(!blob)return error();
        this.blob=URL.createObjectURL(blob);
        const link=$('skSave');
        link.href=this.blob;link.download=slug;
        reveal('skSave',true);
        put('skFeedback',view.w+' × '+view.h+'　名前や個人情報は含まれません。');
        if(navigator.share&&navigator.canShare&&window.File)try{
          const files=[new File([blob],slug,{type:'image/png'})];
          if(navigator.canShare({files})){
            this.send={files,title:'SKY STACK',url:this.address};
            reveal('skNative',true);
          }
        }catch{}
      },'image/png');
    }catch{error()}
  }
  release(shrink=true){
    this.serial=(this.serial||0)+1;
    if(this.blob)URL.revokeObjectURL(this.blob);
    this.blob=null;this.send=null;
    $('skSave').removeAttribute('href');
    if(shrink)$('skCanvas').width=1;
  }
}
