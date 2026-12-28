import {$,put,reveal,clock,now,stamp,reduced} from '../../labs/arcade/hall.js';
import {climate,month,params,route,needed,crowns,floorsToMetres} from './cities.js';
import {create,accept,tokenAt,slow} from './lift.js';
import {Album} from './district.js';
import {Dock,digits,scoreInfo,summary} from './dock.js';
import {Studio} from './studio.js';
import {harbour} from './harbour.js';
import {island} from './island.js';
import {buildView,gauge,suspend,cameras} from './worksite.js';
import {connect} from './crew.js';
import {Training} from './training.js';

function update(id,v){
  if($(id).textContent!==v)put(id,v);
}
function viewport(which,w,h){
  let top=0,left=0,bottom=h;
  const base=$('scene').getBoundingClientRect();
  const relative=id=>{
    const rect=$(id).getBoundingClientRect();
    return {x:rect.left-base.left,y:rect.top-base.top,right:rect.right-base.left,bottom:rect.bottom-base.top};
  };
  if(which==='Live'||which==='Clip'){
    top=relative(which==='Live'?'skHeader':'skClipTop').bottom+4;
    // Reserve the full caption row without changing scale on release.
    if(which==='Live'&&h>=525)top+=Math.min(46,h*.062);
    bottom=relative(which==='Live'?'skBottom':'skTransport').y-4;
  }else{
    const port=which==='Port';
    const card=port?$('skDesk').hidden?'skPan':'skDesk':'skEnd';
    const bounds=relative(card);
    if(port)top=relative('skMap').bottom+3;
    if(bounds.right<w*.76&&card!=='skPan'){
      left=bounds.right+5;
      if($('skBanner').offsetHeight)bottom=relative('skBanner').y-4;
    }
    else bottom=bounds.y-3;
  }
  return {x:left,y:top,w:w-left,h:Math.max(5,bottom-top)};
}

export class Town{
  constructor(host){
    this.host=host;this.api=globalThis.AsobiNext;
    this.angle=0;
    this.queue=()=>{this.area=null;this.last=-Infinity;host.queue()};
    this.album=new Album();
    this.background=harbour();
    this.dock=new Dock(this);
    this.studio=new Studio(this);
    this.training=new Training(this);
    document.addEventListener('asobi:resume',()=>{if(this.which==='Live')this.controls()});
    // The shared pause menu restores its keyboard opener just after
    // dispatching menuclose. In the game, hand the shortcuts back to play.
    document.addEventListener('asobi:menuclose',()=>queueMicrotask(()=>{
      const focus=document.activeElement;
      if(this.active&&!clock.paused&&focus?.matches('asobi-controls')){
        focus.shadowRoot?.activeElement?.blur();
        focus.blur();
      }
    }));
    const observer=new ResizeObserver(this.queue);
    for(const id of ['skDesk','skMap','skBanner','skPan','skEnd','skHeader','skBottom','skTransport','skClipTop'])observer.observe($(id));
    $('skCam').onclick=()=>this.rotate();
    $('skFocus').onclick=()=>this.focus();
    // Use pointer-down on the release control as on the playfield.
    // Ignore its corresponding synthetic click. Keyboard and assistive
    // clicks have detail=0 and need an explicit activation path.
    $('skDrop').addEventListener('pointerdown',e=>{
      if(e.button===0&&e.isPrimary)this.tap(e);
    });
    $('skDrop').onclick=e=>{if(e.detail===0)this.tap(e)};
    window.addEventListener('keydown',event=>{
      if(this.which!=='Live'||clock.paused||event.defaultPrevented||event.repeat||
        event.altKey||event.metaKey||event.ctrlKey||event.shiftKey||event.target.closest?.('dialog,input,select,textarea'))return;
      if(event.code==='KeyC'){event.preventDefault();this.rotate()}
      if(event.code==='KeyF'){event.preventDefault();this.focus()}
    });
    this.rotate(0);
  }
  rotate(n){
    this.angle=n??(this.angle+1)%cameras.length;
    put('skAngle',cameras[this.angle]);put('skCam',cameras[this.angle]);
    this.queue();
  }
  vibrate(pattern){
    if(this.album.view.data.pulse&&navigator.vibrate)try{navigator.vibrate(pattern)}catch{}
  }
  set(which){
    this.which=which;
    for(const key of ['Port','Live','End','Clip'])reveal('sk'+key,key===which);
    $('sk').dataset.view=which;
    document.activeElement?.blur?.();
    this.queue();
  }
  get active(){return this.which==='Live'||this.which==='Clip'}
  get online(){return !!(this.session&&this.api.roomActive())}
  get notice(){
    if(!this.which)return '';
    if(this.which==='Live')return '緑の中でタップ。中央の黄色で PERFECT。';
    if(this.which==='Clip')return 'クレーンの軌道を再生中';
    return 'スカイ工務店　完成 '+this.album.view.count+'/18棟';
  }
  open(){
    this.host.change('port');
    reveal('sk');
    this.dock.open();
    this.set('Port');
    if(!this.fromCard&&/^#town=[0-5]$/.test(location.hash)){
      this.fromCard=true;
      this.dock.select(0);this.dock.changeZone(Number(location.hash.at(-1)));
    }
  }
  close(){
    this.session=null;
    this.api?.closeRoom();
    this.which=null;this.run=null;this.marks=null;
    this.studio.removeSnapshot();this.studio.release();
    this.background.clear();
    reveal('sk',false);
  }
  back(){
    this.session=null;
    this.api?.closeRoom();
    this.studio.removeSnapshot();
    this.host.music.scene('intro');
    this.dock.open();
    this.set('Port');
  }
  map(t){
    const {zone,plot,tab,incoming,rotate,full,time}=this.dock;
    const {runs,data}=this.album.view;
    return {zone,plot,rotate,time,runs,crown:data.roof,t,labels:!full&&tab===0&&!incoming};
  }
  connect(mode){
    this.host.music.unlock();
    connect(this,mode);
  }
  start(spec,session=null){
    if(clock.paused&&!session)return;
    this.session=session;
    if(!session)this.api?.closeRoom();
    this.run=session?.run||create(spec);
    this.api?.activity?.(this.run.done?'cancel':'start');
    this.studio.removeSnapshot();
    this.ended=false;
    const {music}=this.host;
    music.unlock();music.scene('play');music.effect('start');
    this.set('Live');
    reveal('skStop',!session);
    $('sk').toggleAttribute('data-room',!!session);
    if(this.run.done)this.finish();
    else this.begin();
  }
  begin(){
    this.flight=null;this.focused=false;this.warning=false;
    this.base=now();this.phase=0;
    const {rows,stack,score}=this.run;
    const n=stack.length-1;
    put('skFloor',n+' / '+this.run.spec.goal+' 階');
    put('skScore',digits(score)+' 点');
    put('skPlace',floorsToMetres(n)+' m ・ '+(this.session?(this.session.seat.index+1)+'P':this.run.spec.name));
    put('skJudge',!n?'緑に入ったらタップ':this.feedback(rows.at(-1)));
    this.controls();this.queue();
  }
  feedback(row){
    if(row.result.bonus)return 'PERFECT ×'+row.result.combo+'　回復！';
    if(row.result.perfect)return 'PERFECT ×'+row.result.combo+'　+200';
    return Math.round(row.accuracy*100)+'％　+'+row.points;
  }
  get enabled(){
    return this.which==='Live'&&!this.flight&&!this.ended&&!clock.paused&&(!this.session||this.session.own);
  }
  controls(){
    const playable=this.enabled;
    $('skDrop').disabled=!playable;
    $('skFocus').disabled=!playable||this.focused||!this.run.focus;
    $('skFocus').setAttribute('aria-pressed',String(this.focused));
    put('skDrop',this.flight?'落下中':playable?'はなす':this.session?.waiting?'送信中':'観戦中');
    put('skFocus',this.focused?'集中中':'集中 ×'+this.run.focus);
    const target=this.run.spec.target;
    const hint=this.training?.record?'元の着地　'+summary(this.training.reference):this.session?.note()||
      (target!=null?'挑戦状 '+digits(target)+'点':
      !this.run.rows.length?'下の白い針は着地点。黄色の中心を狙おう':'');
    put('skHint',hint);
    reveal('skHint',!!hint&&!this.flight);
  }
  at(t){
    return this.phase+Math.max(0,t-this.base)*(this.focused?slow:1);
  }
  focus(){
    if(!this.enabled||this.focused||!this.run.focus)return;
    const t=now();
    this.phase=this.at(t);this.base=t;this.focused=true;
    this.host.music.tone(725,.21,.054,0,'triangle',213);
    this.controls();document.activeElement?.blur?.();
  }
  tap(e){
    if(clock.paused)return;
    if(this.which==='Port'&&this.marks&&e.clientX!=null&&!this.dock.full&&this.dock.tab===0&&!this.dock.incoming){
      const r=this.host.scene.getBoundingClientRect();
      const mark=this.marks.find(p=>Math.hypot(e.clientX-r.left-p.x,e.clientY-r.top-p.y)<25);
      if(mark){this.dock.plot=mark.i;this.dock.render()}
      return;
    }
    if(this.which==='Clip'&&e.code==='Space'){
      e.preventDefault();this.studio.play(!this.studio.running);return;
    }
    if(!this.enabled)return;
    e.preventDefault();
    const tick=this.at(stamp(e)),stage=this.run.stage;
    const token=tokenAt(stage,tick,this.focused);
    const next=this.session?this.session.take(this.api,token):accept(this.run,token);
    if(next)this.drop(next);
    else if(this.session?.waiting){this.controls();this.queue()}
  }
  drop(next){
    if(this.which!=='Live'||this.ended)return;
    this.run=next;
    const row=next.rows.at(-1);
    this.flight={start:now(),row,struck:false};
    const {music}=this.host;
    music.tone(1230,.071,.055,0,'noise',221);
    music.tone(1440,.11,.027,.012,'triangle',472);
    music.tone(320,.47,.022,.02,'noise',153);
    this.controls();this.queue();
  }
  strike(row){
    const {music}=this.host;
    const r=row.result;
    put('skJudge',r.miss?'落下':this.feedback(row));
    if(!this.training.record)put('skScore',digits(this.run.score)+' 点');
    put('skDrop',r.miss?'落下':r.perfect?'PERFECT':'着地');
    this.vibrate(r.miss?[50,25,35]:r.perfect?[16,18,26]:18);
    if(r.miss){music.effect('miss');return}
    music.effect(r.perfect?'perfect':'drop',r.combo);
    if(r.bonus)music.effect('restore');
    else if(this.run.won)music.effect('height');
    else if(r.cut)music.tone(1710,.22,.042,.09,'noise',187);
    if(this.run.stack.length===11)music.scene('play',true);
  }
  finish(){
    if(this.ended)return;
    this.ended=true;
    this.host.music.scene('intro');
    const {run,album,session}=this,{spec}=run;
    const before=album.view.count;
    const previous=spec.kind==='site'?album.view.runs[spec.id]:
      album.view.best?.spec.seed===spec.seed?album.view.best:null;
    const official=!session&&spec.target==null&&spec.kind!=='studio';
    const updated=official&&album.record(run);
    const ranking=official&&spec.mode===route&&spec.seed===month();
    const unlocked=album.view.count>before?crowns[needed.indexOf(album.view.count)]:null;
    this.set('End');
    this.studio.snapshot(run);
    this.dock.result(run,previous,updated,unlocked,ranking);
    const detail=scoreInfo(run,session);
    $('skSend').onclick=()=>this.api.share({...detail,mode:spec.mode,seed:spec.seed,params:params(spec)});
    if(official||session)this.api?.finish(detail);
    if(session)session.done(this.api);
  }
  advance(t){
    if(this.flight){
      const {start,row}=this.flight;
      const seconds=Math.max(0,t-start)/1000,age=seconds-row.release.time;
      if(age>=0&&!this.flight.struck){this.flight.struck=true;this.strike(row)}
      if(age>(this.training.record?.85:this.run.done?(row.result.miss?.94:.87):.38)){
        if(this.training.record){this.training.next(row);return suspend(this.run,0)}
        if(this.run.done){this.finish();return}
        this.begin();return suspend(this.run,0);
      }
      return {stage:row.stage,row,release:row.release,moving:false,flight:seconds,age};
    }
    return suspend(this.run,this.session?.waiting?this.session.waiting.t>>1:this.at(t));
  }
  frame(view,t){
    const own=this.which;
    if(!own)return false;
    const passive=own==='Port'||own==='End';
    if(passive&&t-this.last<45&&!reduced)return true;
    this.last=t;
    const moment=own==='Live'?this.advance(t):own==='Clip'?this.studio.update(t):null;
    if(this.which!==own)return true;
    if(!this.area||this.w!==view.w||this.h!==view.h){
      this.area=viewport(own,view.w,view.h);
      this.w=view.w;this.h=view.h;
    }
    const clockTime=reduced?8021:t;
    if(own==='Port'){
      const data=this.map(clockTime);
      this.background.draw(view,data.zone,data.time,clockTime);
      this.marks=island(view,this.area,data);
      return !reduced;
    }
    const run=own==='Clip'?this.studio.run:this.run;
    const zone=run.spec.zone,time=climate[zone].time;
    this.background.draw(view,zone,time,clockTime);
    buildView(view,this.area,{run,moment,t:clockTime,mode:own==='End'?0:this.angle,time,
      crown:this.album.view.data.roof,whole:own==='End',complete:own==='End'&&run.won,reduced,replay:own==='Clip'});
    if(own==='Live'){
      const {release,stage}=moment;
      const sign=this.angle!==1&&stage.axis==='z'?-1:1;
      gauge($('skGauge'),stage,release,sign);
      if(this.enabled&&this.album.view.data.chime){
        const distance=Math.abs(release.delta);
        if(distance>.63)this.warning=false;
        if(distance<.36&&!this.warning){
          this.warning=true;
          this.host.music.tone(690,.08,.048,0,'sine',804);
        }
      }
      update('skWindArrow',release.air?(release.air*sign<0?'風 ← ':'風 → ')+Math.abs(release.air).toFixed(1)+' m/s':'無風');
      return true;
    }
    return own==='Clip'?this.studio.running:!reduced;
  }
}
