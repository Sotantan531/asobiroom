import {$,put,reveal,now,clock} from '../../labs/arcade/hall.js';
import {solve,decode} from './mechanics.js';
import {build,apply} from './drive.js';
import {describe,titles,result,bench} from './stars.js';
import {timeline} from './path.js';
import {Album} from './album.js';
import {Table} from './table.js';
import {Menus} from './menus.js';
import {Calibrate} from './calibrate.js';
import {Memories} from './memories.js';

const speed=()=>Number($('crSpeed').value);
const same=(el,text)=>{if($(el).textContent!==text)put(el,text)};
const shortTime=seconds=>seconds.toFixed(2)+'秒';

// apply.mjs bundles the static exhibit at build time. The original
// table does not parse or mount it until the first workshop visit.
const exhibit='@croon-exhibit';
export class Workshop{
  constructor(host){
    host.root.insertAdjacentHTML('beforeend',exhibit);
    this.host=host;
    this.api=window.AsobiNext;
    this.album=new Album();
    this.table=new Table(this);
    this.menu=new Menus(this);
    this.dial=new Calibrate(this);
    this.media=new Memories(this);
    $('crSpeed').onchange=()=>{this.last=now();host.run()};
    document.addEventListener('asobi:resume',()=>{
      if(!this.page)return;
      this.last=now();this.controls();host.run();
    });
    document.addEventListener('asobi:menuclose',()=>queueMicrotask(()=>{
      const el=document.activeElement;
      if(this.active&&el?.matches('asobi-controls')){
        el.shadowRoot?.activeElement?.blur();
        el.blur();
      }
    }));
  }
  get enabled(){
    return this.page==='Live'&&!this.flight&&!clock.paused&&!$('crPopup').open&&
      !this.run.done&&(!this.session||this.session.enabled);
  }
  get active(){return this.page==='Live'||this.page==='Replay'}
  get online(){return !!(this.session&&this.api?.roomActive())}
  get notice(){
    if(this.page==='Live')return '赤い穴を狙って、ばねと傾斜、歯車の位置を決めて発射。';
    if(this.page==='Replay')return '銀玉の軌道を再生中です。';
    return '星時計工房　'+this.album.state.count+' / 12 星座を完成';
  }
  resize(){this.table.resize()}
  controls(){if(this.page==='Live')this.dial.controls()}
  set(page){
    this.page=page;
    $('cr').dataset.screen=page;
    for(const name of ['Intro','Live','Replay','Result'])reveal('cr'+name,page===name);
    reveal('crHelp',!this.session&&page!=='Replay');
    reveal('crBack',!(this.session&&page==='Live'));
    reveal('crSpeed',page==='Live'||page==='Replay');
    $('crDeck').scrollTop=0;
    this.table.pointer=null;
    this.last=now();
    this.host.canvas.focus({preventScroll:true});
    this.host.run();
  }
  open(){
    reveal('cr');
    this.host.show('clock');
    this.table.open();
    this.home();
  }
  home(){
    this.session=null;
    this.run=null;this.flight=null;this.drill=null;
    this.api?.closeRoom();
    this.media.reset();
    this.host.music.scene('intro');
    this.set('Intro');
    this.menu.open();
  }
  close(){
    this.session=null;
    this.api?.closeRoom();
    this.page=null;this.run=null;this.flight=null;this.drill=null;
    this.media.reset();this.data=null;this.dial.ghost=null;
    reveal('cr',false);
    this.table.close();
    this.host.show('intro');
  }
  back(){
    if(this.page==='Intro')this.close();
    else if(this.page==='Result')this.home();
    else if(this.page==='Replay')this.media.returnTo();
    else if(this.drill){
      const {run,n,from}=this.drill;
      this.flight=null;this.drill=null;
      this.run=run;
      this.host.music.scene('intro');
      this.inspect(run,n,from);
    }else if(!this.session)this.menu.dialog('crLeave','挑戦の中止');
  }
  demo(spec){
    const t=spec.id===0?109:26;
    this.setShot(spec.boards[0],solve(spec.boards[0],t,true),false);
  }
  setShot(board,shot,transfer){
    this.host.model.setTilt(decode(shot.command).tilt);
    this.data=timeline(this.host,board,shot,transfer);
    put('crTag',describe(board));
    this.host.run();
  }
  enter(spec,session=null){
    if(clock.paused&&!session)return;
    this.session=session;
    if(!session)this.api?.closeRoom();
    this.run=session?.run||build(spec);
    this.api?.activity?.(this.run.done?'cancel':'start');
    this.media.reset();this.flight=null;this.drill=null;
    const {music}=this.host;
    music.unlock();music.scene('intro');music.effect('begin');
    this.set('Live');
    put('crHeading',spec.name);put('crBack','中止');put('crTally','');
    if(this.run.done){this.finish();return}
    const message=spec.target!=null?'挑戦状の目標　'+spec.target+'点':
      spec.id===0?'赤い穴が目標。まずはこの設定で発射！':'';
    this.dial.prepare(this.run.board,null,message);
  }
  fire(){
    if(this.page!=='Live'||clock.paused||$('crPopup').open)return;
    if(this.flight){
      if(now()-this.flight.began>280)this.flight.skip=true;
      return;
    }
    if(!this.enabled)return;
    this.host.music.unlock();
    const command=this.dial.token;
    const motion=this.session?this.session.shoot(this.api,command):apply(this.run,command,true);
    if(motion)this.launch(motion);
    else this.controls();
  }
  launch({run,shot}){
    // A faster remote player may send the next committed shot while a
    // previous animation is finishing. Only the accepted log is binding.
    this.run=run;
    const row=run.rows.at(-1);
    this.setShot(row.board,shot,!run.done&&row.hit&&!this.drill);
    this.flight={began:now(),position:0,mark:0,hum:0,row};
    this.last=now();
    this.dial.during(this.data,row);this.controls();
    this.host.music.scene('roll');this.host.music.effect('entry');
    this.vibrate(10);
  }
  vibrate(pattern){
    if(this.album.state.value.pulse&&navigator.vibrate)try{navigator.vibrate(pattern)}catch{}
  }
  sounds(f,t){
    const {shot,impact}=this.data;
    const {music}=this.host;
    if(!f.entered&&t>=shot.shot.arrival){
      f.entered=true;music.effect('landing',f.row.board.s);
    }
    const age=t-shot.shot.arrival;
    const current=this.table.frame;
    if(age>f.hum&&t<impact&&current.speed>.38){
      f.hum=age+.175;
      music.effect('hum',Math.min(1,current.speed*.28));
    }
    let force=0;
    for(;f.mark<shot.marks.length&&shot.marks[f.mark].tick<=current.index;f.mark++)
      force=Math.max(force,shot.marks[f.mark].effect);
    if(force&&t<impact){
      const kind=f.row.board.kind;
      if(kind===3)music.tone(1440,.19,.03,0,'noise',370);
      else if(kind===4)music.tone(292,.21,.029,0,'sine',572);
      else music.effect('clink',Math.min(3,force));
      this.vibrate(9);
    }
    if(!f.landed&&t>=impact){
      f.landed=true;
      this.dial.totals(this.run.stock,this.run.score,this.run.passes);
      if(f.row.hit){
        music.effect('win',f.row.board.s);
        put('crMessage','赤い穴へ！　+'+f.row.points+'点');
        this.vibrate([16,19,34]);
      }else{
        music.effect('exit');
        put('crMessage',f.row.pocket<0?'12秒で回収':'白い穴へ');
        this.vibrate(32);
      }
    }
  }
  settle(){
    const {run,flight,drill}=this;
    const {row}=flight;
    this.flight=null;
    this.host.music.scene('intro');
    if(run.done&&!drill){this.finish();return}
    const result=row.hit?'赤い穴へ！　'+shortTime(row.elapsed):
      row.pocket<0?'12秒で回収':(row.pocket+1)+'番の白い穴へ';
    const data=this.data;
    if(drill){
      drill.count++;
      if(row.hit)drill.hits++;
      this.run=build(run.spec);
      this.dial.prepare(this.run.board,data,result+'。もう一度試せます。');
      return;
    }
    const hint=row.hit?(run.board.s===2?'次は奥の赤い穴へ。':'次は手前の赤い穴へ。'):
      row.nearest<.095&&row.nearSpeed>=1.8?'赤穴の上を高速で通過。ばねを少し弱く。':
      '歯をひとつずらして前の跡と比べよう。';
    this.dial.prepare(run.board,row.hit?null:data,result+'。'+hint);
  }
  finish(){
    if(this.page!=='Live')return;
    const {album,run,session}=this,{spec}=run;
    const official=spec.type!=='bench'&&spec.target==null&&!session;
    album.refresh();
    const previous=official?album.best(spec):null;
    const tier=album.state.tier;
    const saved=official&&album.record(run);
    const change=album.note&&official?album.note:album.state.tier>tier?'新しい銀玉「'+titles[album.state.tier]+'」を獲得！':
      saved&&previous?'保存した記録を更新しました。':'';
    this.set('Result');
    this.menu.results(run,previous,change);
    this.finishPosition();
    this.media.snapshot();
    if(official||session)this.api?.finish(result(run,session));
    session?.done(this.api);
  }
  finishPosition(){
    const row=this.run.rows.at(-1);
    this.setShot(row.board,solve(row.board,row.t,true),false);
    this.ending=Math.max(this.data.shot.shot.arrival,this.data.impact-.074);
  }
  inspect(run,n,from){
    this.set('Replay');
    this.media.inspect(run,n,from);
  }
  practice({run,n,from}){
    if(this.session)return;
    const ref=run.rows[n],{kind,s,speed,dir}=ref.board;
    this.drill={run,n,from,count:0,hits:0};
    this.run=build(bench(kind,s,speed,dir));this.flight=null;
    const original=this.data;
    this.set('Live');
    put('crHeading','1球の練習');put('crBack','練習終了');put('crTally','');
    this.dial.prepare(this.run.board,original,'元の1球を再現。設定を変えて比べましょう。',ref.t);
  }
  frame(t){
    if(!this.page||!this.data)return false;
    const dt=Math.max(0,t-this.last)/1000;
    this.last=t;
    if(this.page==='Replay')return this.media.frame(dt);
    if(this.page==='Result'){
      this.table.paint(this.data,this.ending,{review:true});
      return false;
    }
    if(this.page==='Intro'){
      this.table.paint(this.data,0,{idle:true});
      return false;
    }
    const f=this.flight;
    if(!f){
      this.table.paint(this.data,0,{
        idle:this.album.state.value.trail!==false,all:this.run.spec.type==='bench',
        ghost:this.dial.show?this.dial.ghost:null
      });
      return false;
    }
    f.position=f.skip?this.data.duration:Math.min(this.data.duration,f.position+Math.min(.33,dt)*speed());
    this.table.paint(this.data,f.position);
    this.sounds(f,f.position);
    const data=this.table.frame;
    same('crDiagnostic',data.release?'斜面を加速':shortTime(data.time)+' ・ '+data.speed.toFixed(1)+' m/s');
    if(f.position>=this.data.duration){this.settle();return false}
    return true;
  }
}
