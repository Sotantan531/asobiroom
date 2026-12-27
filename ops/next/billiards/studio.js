import {TrickPhysics,radians} from './solver.js';
import {challenge,cupStages,exampleLayout,monthAt,serialize} from './atlas.js';
import {judge,goal,headline} from './adjudicate.js';
import {StudioBook,checkpoint,restore} from './book.js';
import {library,invitation,lesson,cupInfo,resultPage,standing} from './pages.js';
import {dial,guide,preview} from './aim.js';
import {$,on} from './diagram.js';

function history(film,world) {
  // Read the captured shot itself (60 Hz), not a second simulation from
  // rounded UI values. Keep only movements larger than about 4 mm.
  const traces=world.balls.map(b=>({id:b.id,points:[]}));
  for(let i=0;i<film.length;i++){
    const poses=film.sample(i/60);
    for(const {id,points} of traces){
      const b=poses[id];
      if(!b.visible)continue;
      const last=points.at(-1);
      if(!last || Math.hypot(b.x-last[0],b.z-last[2])>.008)points.push([b.x,b.y,b.z]);
    }
  }
  return {traces,final:world.balls};
}
const title='トリックショット';
const event='cue-cup';

export class Studio {
  constructor(port) {
    this.port=port;
    this.api=window.AsobiNext;
    this.book=new StudioBook();
    this.window=$('studioDialog');
    this.active=false;
    this.openRoom=false;
    this.chapter=Math.floor((this.book.data.recent-1)/10);
    this.window.oncancel=e=>{e.preventDefault();this.back?.();};
    on('studioInfo',()=>{if(port.human())lesson(this);});
    on('studioDial',()=>{if(port.human())dial(this);});
    on('studioBegin',()=>this.fire());
    on('studioGuide',()=>this.askGuide());
    on('studioExit',()=>this.cup?.room?standing(this):this.exit());
    $('studioLift').oninput=e=>{if(port.human())this.elevate(Number(e.target.value));};
    this.progress();
  }
  get total(){return this.cup?.results.reduce((s,v)=>s+v,0)??0;}
  progress() {
    const {cleared,stars}=this.book.totals;
    if(cleared)$('studioProgress').textContent=cleared+' / 100 クリア　・　★ '+stars;
  }
  dialog(name,key,content,back,backName='戻る') {
    const el=this.window;
    this.port.sleep();this.back=back;
    el.innerHTML='<div class="studioHeader"><div><small>'+key+'</small><h2 id="studioHeading" tabindex="-1">'+name+'</h2></div>'+
      '<button id="studioClose">'+backName+'</button></div>'+content+
      (this.book.ok?'':'<p role="alert">保存領域の読み込みや更新ができません。元のデータを維持し、ここからは一時的に遊べます。</p>');
    on('studioClose',back);
    if(!el.open)el.showModal();
    $('studioHeading').focus({preventScroll:true});
    el.scrollTop=0;
  }
  home(auto=false){
    this.link=challenge(this.api);
    if(this.openRoom)return this.room();
    if(auto&&this.link)return this.invitation();
    if(auto&&this.api?.roomInvite(event))return cupInfo(this,null);
    this.list();
  }
  invitation(){invitation(this);}
  list(index=this.chapter){
    if(this.openRoom)return this.room();
    this.chapter=index;
    library(this,index);
  }
  leaveHome(){
    this.window.close();
    this.port.wake();
    $('studioOpen').focus({preventScroll:true});
  }
  beginCup(seed,room=null,target=null){
    this.cup={
      seed,room,monthly:!room&&target===null&&seed===monthAt(),
      ids:cupStages(seed),stage:0,attempt:0,results:[],complete:false,
    };
    if(room)restore(this.cup);
    this.target=target;
    if(this.cup.complete){
      this.api.post(this.total);
      this.dialog('記録を復元しました','CIRCUIT',
        '<p>5台合計 '+this.total+' 点。対戦室で結果を確認してください。</p>',
        ()=>this.room(),'対戦室');
      return;
    }
    this.beginStage();
  }
  beginStage() {
    this.layout=exampleLayout(this.cup.ids[this.cup.stage]);
    this.attempt=this.cup.attempt;
    this.assisted=false;this.keep=null;
    this.play();
  }
  room() {
    if(!this.api?.room)return;
    this.api.room({
      mode:event,label:'トリックショット・通信カップ',unit:'点',maxPlayers:4,
      mount:()=>$('studioRoom'),
      onStart:room=>{
        this.openRoom=true;
        this.awaitRematch=false;
        this.beginCup(room.seed,room);
      },
      onState:state=>{
        if(!this.openRoom){
          this.openRoom=true;
          this.dialog('通信カップ','CIRCUIT',
            '<p>準備・開始・退出は対戦室から操作します。</p>',()=>this.room(),'対戦室');
        }
        if(state.status==='wait'&&this.active&&this.window.open&&!this.awaitRematch){
          // Keep the result underneath the room's native dialog. Closing
          // and re-opening ours here would obscure the ready buttons.
          this.awaitRematch=true;
          this.dialog('再戦の準備','CIRCUIT','<p>対戦室で準備をしてください。</p>',()=>this.room(),'対戦室');
        }
      },
      onLeave:()=>{
        if(!this.openRoom)return;
        this.openRoom=false;
        this.backToTitle();this.list();
      }
    });
  }
  start(layout,target=null) {
    this.cup=null;this.layout=layout;this.target=target;
    this.attempt=0;this.keep=null;this.assisted=false;
    if(layout.id)this.chapter=Math.floor((layout.id-1)/10);
    this.play();
  }
  play() {
    if(!this.active){
      this.camera=this.port.selection.camera;
      this.port.selection.camera='overhead';
    }
    this.active=true;
    this.last=null;this.lastResult=null;
    document.body.classList.add('studioPlaying');
    document.body.classList.toggle('studioLeft',this.book.data.left);
    $('studioTools').hidden=false;
    $('restartButton').hidden=!!this.cup;
    $('menuButton').textContent=this.cup?.room?'対戦室':this.cup?'5台戦を終了':'課題一覧';
    $('resume').textContent='プレイに戻る';
    this.window.close();
    this.port.mount();
  }
  setup(){
    const s=this.keep;
    if(s)this.apply(s);
    else {
      this.elevate(0);
      this.port.setPower(.55);
    }
  }
  controls(human,replay) {
    $('studioTools').hidden=!!replay;
    $('studioGuide').hidden=!!this.cup;
    $('studioGuide').textContent=this.layout.sample?'お手本':'予測線';
    $('studioExit').textContent=this.cup?.room?'途中経過':this.cup?'5台戦を終了':'課題一覧';
    for(const id of ['studioLift','studioGuide','studioDial','studioInfo','studioBegin'])$(id).disabled=!human;
    $('studioExit').disabled=!!this.port.world.inShot;
    $('replay').hidden=true;
  }
  status(replay) {
    const c=this.cup;
    const displayAttempt=this.attempt+Number(!this.lastResult);
    const detail=c?(c.stage+1)+' / 5 台　・　'+this.total+'点　・　'+Math.min(3,displayAttempt)+'打目':
      (this.layout.id?'No. '+String(this.layout.id).padStart(3,'0'):'マイテーブル')+
      '　・　'+(displayAttempt)+'打目'+(this.assisted?'　・　お手本':'');
    $('turnTag').textContent=replay?'リプレイ':goal(this.layout);
    $('statusMessage').textContent=replay?headline(this.layout):detail;
  }
  world(events){return new TrickPhysics(this.layout.balls,events);}
  paint(ctx,lens,data){preview(this,ctx,lens,data);}
  resume() {
    this.window.close();
    this.port.refresh();
    $('gameCanvas').focus({preventScroll:true});
  }
  elevate(deg){
    this.lift=deg;
    $('studioLift').value=deg;
    $('studioDegrees').textContent=deg+'°';
    this.port.wake();
  }
  apply(s) {
    this.port.setAim(radians(s.aim));
    this.port.setSpin(s.x/100,s.y/100);
    this.port.setPower(s.power/100);
    this.elevate(s.lift);
  }
  askGuide(){
    if(!this.port.human()||this.cup)return;
    const show=()=>{
      this.assisted=true;
      guide(this);
    };
    if(this.assisted){show();return;}
    this.dialog('予測線を表示しますか？','GUIDE',
      '<p>この挑戦では獲得できる星が最大1つになります。過去に獲得した星は変わりません。</p>'+
      '<button class="primary" id="guideYes">表示する</button>',()=>this.resume());
    on('guideYes',show);
  }
  fire(){
    if(this.port.human())this.port.shoot(this.port.shot.power/100||.55);
  }
  onStroke(aim,power,spin){
    this.port.world.lift=this.lift;
    this.keep={aim:aim*180/Math.PI,power:100*power,x:spin.x*100,y:spin.y*100,lift:this.lift};
    if(this.book.data.vibrate)navigator.vibrate?.(Math.round(8+14*power));
  }
  results() {
    if(this.lastResult)return;
    const {cup,port,layout}=this;
    const {world,film}=port;
    const {log}=world;
    const {cleared,why}=judge(layout,this.keep,log,world.cue);
    this.attempt++;
    let award=0,record=null;
    if(cup){
      cup.attempt=this.attempt;
      if(cleared||this.attempt===3) {
        award=cleared?[1000,700,400][this.attempt-1]:0;
        cup.results.push(award);
      }
      cup.complete=cup.results.length===5;
      if(cup.room)checkpoint(cup);
      if(cup.complete) {
        record={mode:event,seed:cup.seed,label:title+'・5台戦',score:this.total,unit:'点',
          won:cup.results.every(v=>v>0),highlight:this.total>=4000,better:'high'};
        if(cup.monthly)this.book.result(cup.seed,this.total);
        if(cup.room)this.api.post(this.total);
      }
    } else if(cleared){
      award=this.assisted?1:Math.max(1,4-this.attempt);
      record={mode:layout.id?'cue-lesson':'cue-design',label:headline(layout),seed:layout.id||1,score:award,unit:'つ星',
        won:true,better:'high',highlight:award===3,params:layout.id?{}:serialize(layout)};
      if(layout.id)this.book.unlock(layout.id,award);
    }
    this.lastResult={award,record,why,cleared,shot:this.keep,log,summary:history(film,world)};
    if(record)this.api?.finish(record);
    if(cleared)port.audio.win();else port.audio.foul();
    this.progress();this.report();
  }
  report(){if(this.lastResult)resultPage(this);}
  next(){
    const c=this.cup;
    if(c&&!c.complete&&c.results.length>c.stage){
      c.stage++;c.attempt=0;
      if(c.room)checkpoint(c);
      this.beginStage();
    } else if(!c&&this.layout.id<100)this.start(exampleLayout(this.layout.id+1));
  }
  retry(){
    if(this.cup?.complete){
      if(!this.cup.room)this.beginCup(this.cup.seed,null,this.target);
    } else if(this.cup||!this.lastResult?.cleared)this.play();
    else this.start(this.layout,this.target);
  }
  restart(){
    $('pauseOverlay').close();
    if(!this.cup)this.play();
  }
  exit(){
    $('pauseOverlay').close();
    if(this.cup?.room){this.room();return;}
    if(this.cup&&!this.cup.complete){
      const cancel=()=>this.lastResult?this.report():this.resume();
      this.dialog('5台戦を終了しますか？','CIRCUIT',
        '<p>5台を終える前に退出すると、今回の記録は残りません。</p>'+
        '<button id="cupExit">5台戦を終了</button>',cancel);
      on('cupExit',()=>{this.backToTitle();this.list();});
    }else{this.backToTitle();this.list();}
  }
  deactivate(){
    if(!this.active)return;
    this.active=false;
    this.port.selection.camera=this.camera;
    this.cup=null;
    document.body.classList.remove('studioPlaying','studioLeft');
    $('studioTools').hidden=true;
    $('restartButton').hidden=false;
    $('menuButton').textContent='ゲーム設定に戻る';
    $('resume').textContent='対戦を続ける';
    this.window.close();
    this.progress();
  }
  backToTitle(){
    this.window.close();
    if(this.active)this.port.title();
  }
}
