import {$,now,clock,put,reveal,reduced} from '../../labs/arcade/hall.js';
import {proof,month} from './gauge.js';
import {pace,receipt,alloys,assemble,guide,setup,lineName} from './order.js';
import {Register} from './register.js';
import {Linkage} from './linkage.js';
import {Press} from './press.js';
import {Shop} from './shop.js';
import {View,ghostOf} from './gauges.js';
import {Panel} from './panel.js';
import {Record} from './record.js';
import {inspectButtons,result,invalid} from './inspection.js';

// A constant template from our build, never from a route or player record.
const exhibit='@steel-panel';
export class Foundry{
  constructor(host){
    this.host=host;
    this.api=window.AsobiNext;
    this.register=new Register();
    host.root.insertAdjacentHTML('beforeend',exhibit);
    this.press=new Press(host.T,host.C);
    this.view=new View(this);
    this.shop=new Shop(this);
    this.link=new Linkage(this);
    this.panel=new Panel(this);
    this.media=new Record(this);
    inspectButtons(this);
    document.addEventListener('asobi:resume',()=>{
      if(!this.page)return;
      this.last=now();host.wake();
    });
    document.addEventListener('asobi:menuclose',()=>queueMicrotask(()=>{
      const el=document.activeElement;
      if(this.page&&el?.matches('asobi-controls')){
        el.shadowRoot?.activeElement?.blur();el.blur();
      }
    }));
  }
  get tint(){return alloys[this.register.state.value.alloy][1]}
  get active(){return !!this.page&&this.page!=='Home'&&(this.page!=='Result'||!this.run.done)}
  get online(){return !!this.save?.seat&&!!this.api?.roomActive()}
  get rate(){return Number($('smRate').value)}
  set(name){
    this.page=name;
    $('smMill').dataset.phase=name;
    this.link.visibility(name);
    for(const k of ['Home','Ready','Flying','Result','Replay'])reveal('sm'+k,name===k);
    reveal('smHow',!this.save?.seat&&name!=='Replay');
    reveal('smLeave',!this.save?.seat||name==='Replay');
    reveal('smRate',name==='Replay'||name==='Ready'||name==='Flying');
    put('smLeave',name==='Home'||name==='Replay'?'戻る':'中止');
    $('smDeck').scrollTop=0;
    this.view.p=null;
    this.last=now();
    this.host.canvas.focus({preventScroll:true});
    this.host.resize();
  }
  open(){
    this.host.show();
    reveal('smMill');
    this.view.open();
    this.home();
  }
  home(){
    this.save=null;this.run=null;this.review=null;this.link.clear();
    this.api?.closeRoom();
    this.media.reset();
    this.panel.source=null;
    this.host.audio.scene('intro');
    this.set('Home');
    this.shop.open();
  }
  demo(k){
    this.press.load(k,setup(k));
    this.view.prepare(k);
    put('smType',guide(k));put('smMark',lineName(k));
    this.host.wake();
  }
  close(){
    this.page=null;
    this.view.close();this.media.reset();
    reveal('smMill',false);
    this.host.title();
  }
  back(){
    if(this.media.recording)return;
    if(this.page==='Home'){this.close();return}
    if(this.page==='Replay'){this.media.exit();return}
    if(this.page==='Result'&&this.run.done){
      if(this.online){
        this.shop.ask('他の人はまだプレイ中です。順位を確認せず退出しますか？','退出',()=>this.home());
      }else this.home();
      return;
    }
    if(this.save?.seat)return;
    if(this.save){
      this.shop.ask(this.save.unsaved?'保存できないため途中経過は消えます。交代戦を終了しますか？':
        '交代戦を中断しますか？　完了した球までこのタブで続けられます。','交代戦を中断',()=>this.home());
      return;
    }
    this.shop.ask('今回の投球を中止しますか？　以前の保存記録は残ります。','作業を中止',()=>this.home());
  }
  begin(spec,save=null){
    if(clock.paused&&!save?.seat)return;
    if($('smPopup').open)$('smPopup').close();
    this.save=save;
    this.run=save?.run||assemble(spec);
    this.api?.activity?.(this.run.done?'cancel':'start');
    this.media.reset();
    this.host.audio.unlock();this.host.audio.effect('in');
    if(this.run.done){
      const item=this.run.items.at(-1);
      this.view.prepare(item.k);
      this.press.load(item.k,item.row).run();
      this.showResult();
      return;
    }
    this.prepare();
  }
  prepare(cmd,previous,manual=false){
    const {run}=this;
    this.invalid=false;
    this.media.reset();
    this.link.prepare(previous);
    this.set('Ready');
    this.view.prepare(run.line);
    this.panel.prepare(run.line,cmd,previous,manual);
  }
  adjust(at){
    const run=this.review?.source||this.run;
    const linked=run.spec.type==='pair';
    const shot=linked?run.items[0]:run.items.at(-1);
    const previous=linked?this.link.collect(run):ghostOf(this.press);
    const cmd=shot.row.slice(0,4);
    if(at!=null)cmd[1]=at;
    this.run=assemble(run.spec);
    this.review=null;
    this.prepare(cmd,previous);
  }
  launch(){
    if(this.page!=='Ready'||clock.paused||$('smPopup').open)return;
    this.set('Flying');
    this.start=now();this.last=this.start;this.acc=0;this.settled=null;
    this.panel.pressId=null;this.panel.settleAfter=0;
    this.skip=false;this.joint=0;this.rumble=0;this.ping=false;
    const {audio}=this.host;
    audio.unlock();audio.scene('table');audio.effect('catch',true);
    this.panel.running();
  }
  tap(t){
    if(this.page!=='Flying'||clock.paused||$('smPopup').open)return;
    this.advance(t);
    if(this.link.done)return;
    const q=this.press;
    const [c,b]=q.cmd;
    const lever=this.panel.manual&&(!c&&q.tick<=254||c&&!b&&q.tick<=475);
    if(lever){
      if(q.lever()){this.panel.running();this.vibrate(9)}
    }else if(t-this.start>260)this.skip=true;
    this.host.wake();
  }
  vibrate(pattern){
    if(this.register.state.value.vibrate&&navigator.vibrate)try{navigator.vibrate(pattern)}catch{}
  }
  sounds(q,t){
    if(this.skip)return;
    const {audio}=this.host;
    const n=q.tick,z=q.course.ball.position.z;
    if(n===201||n===339)audio.effect('cue');
    if(n===q.cmd[0]+1&&q.cmd[0])audio.effect('catch',false);
    if(n===q.cmd[1]+1&&q.cmd[1])audio.effect('catch',true);
    if(n===q.ascent)audio.effect('pass');
    if(q.course.contact&1){
      if(t>this.rumble&&Math.abs(q.course.ball.velocity.z)>.16){
        this.rumble=t+110;audio.effect('hum',Math.min(1,Math.abs(q.course.ball.velocity.z)*.53));
      }
      if(z>.38+this.joint*.43&&this.joint<6)audio.effect('joint',this.joint++);
    }
    if(n===q.firstTouch){
      if(z>1.86){audio.effect('rim');this.vibrate(14)}
      else audio.tone(196,.087,.037,0,'noise',83);
    }
  }
  advance(t){
    if(t<=this.last||this.link.done)return;
    const dt=t-this.last;
    this.last=t;
    if(dt>10000){
      if(!this.online)window.AsobiRoom?.open('pause');
      return;
    }
    const q=this.press;
    const mate=this.link.active&&this.link.second;
    if(this.skip){q.run();if(mate)mate.run();return}
    this.acc+=Math.min(.48,dt/1000)*this.rate;
    const assist=this.panel.manual&&this.register.state.value.assisted;
    while(!this.link.done){
      const frame=1/(180*pace(q.tick,q.cmd,assist));
      if(this.acc+1e-10<frame)break;
      this.acc-=frame;
      const shown=this.link.focusShot;
      const audible=!shown.complete;
      q.step();
      if(mate)mate.step();
      if(audible)this.sounds(shown,t);
    }
  }
  settle(){
    const {press:q,host:{audio}}=this;
    audio.scene('intro');
    const shots=this.link.active?this.link.shot:[q];
    if(shots.some(a=>!a.result)){invalid(this);return}
    const success=shots.every(a=>a.result.win);
    audio.effect(success?'yes':'drop');
    if(success)this.vibrate([18,24,39]);
    const next=assemble(this.run.spec,[...this.run.rows,...shots.map(a=>a.row)]);
    this.run=next;
    this.save?.update(next);
    this.showResult();
  }
  showResult(){
    const {register,save,run}=this,{spec}=run;
    const official=spec.target==null&&!save&&run.done;
    register.refresh();
    const prior=official&&register.best(spec);
    const {tier,sealed}=register.state;
    const saved=official&&register.save(run);
    const unlocked=!sealed&&register.state.sealed?5:register.state.tier>tier?register.state.tier:null;
    this.set('Result');
    this.view.prepare(this.press.line);
    this.finalAt=this.press.drop||this.press.tick;
    if(run.done)this.media.snapshot();
    const ended=spec.type==='month'&&spec.seed!==month()&&official;
    result(this,prior,unlocked,saved,ended?'月が変わりました。今月の検定をお試しください。':'');
    if(run.done&&(official||save?.seat))this.api?.finish(receipt(run,save));
    if(run.done&&save?.seat)this.api.post(run.score,proof(spec.mode,spec.seed,run.rows));
    if(run.done&&spec.type==='club')save.clearTable();
  }
  study(source,i,archive){
    if(this.page==='Result')this.panel.source=null;
    this.review={source,index:i,archive};
    this.set('Replay');
    this.media.watch();
  }
  frame(t){
    if(!this.page)return false;
    const q=this.press;
    if(this.page==='Replay')return this.media.frame(t);
    if(this.page==='Home'||this.page==='Ready'){
      this.view.paint(this.link.focusShot,0,{idle:true,ghost:this.page==='Ready'?this.panel.ghost:null});
      return false;
    }
    if(this.page==='Result'){
      this.view.paint(q,this.finalAt??q.tick,{review:true});
      return false;
    }
    this.advance(t);
    this.panel.running();
    const shown=this.link.focusShot;
    this.view.paint(shown,shown.tick,{chart:this.link.active?null:'smPlot'});
    if(this.link.done){
      if(this.panel.pressId!=null)return false;
      if(t<this.panel.settleAfter)return true;
      this.settled??=t;
      if(this.skip||reduced||t-this.settled>(q.result?.win?335:174)){
        this.settle();return false;
      }
    }
    return true;
  }
}
