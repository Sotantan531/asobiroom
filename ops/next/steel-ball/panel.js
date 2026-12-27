import {$,put,reveal,clock,stamp,now} from '../../labs/arcade/hall.js';
import {setup,guide,lineName,digits,squeeze,release as opening} from './order.js';
import {forecast} from './gauges.js';
import {text,mark} from './shop.js';

export function time(t){return (t/180).toFixed(3)+'秒'}
export const skew=d=>d<0?'左先行':d>0?'右先行':'同時';
const number=key=>Number($(key).value);
const set=(k,v)=>$(k).value=String(v);

export class Panel{
  constructor(app){
    this.app=app;
    $('smLive').onclick=()=>this.change(true);
    $('smScheduled').onclick=()=>this.change(false);
    $('smRevert').onclick=()=>{
      this.set(setup(app.run.line));
      this.update();
    };
    $('smShadow').onclick=()=>{this.show=!this.show;this.hint()};
    for(const key of ['smSpread','smPhase','smPush','smBias'])$(key).oninput=()=>this.update();
    $('smPrior').onclick=()=>this.increment(true,-1);
    $('smPost').onclick=()=>this.increment(true,1);
    $('smSoon').onclick=()=>this.increment(false,-1);
    $('smLater').onclick=()=>this.increment(false,1);
    $('smRun').onclick=()=>app.launch();
    // A quick skip may resolve Cannon before a lifted finger produces
    // its click. Keep the control under the pointer until that click has
    // been consumed. Result controls include opt-in sharing.
    $('smAct').addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||e.currentTarget.disabled)return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      this.pressId=e.pointerId;
      app.tap(stamp(e));
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      $('smAct').addEventListener(event,e=>{
        if(this.pressId!==e.pointerId)return;
        this.pressId=null;
        this.settleAfter=now()+95;
        app.host.wake();
      });
    $('smAct').onclick=e=>{if(e.detail===0)app.tap(now())};
    $('smRate').onchange=()=>{app.last=now();app.host.wake()};
    window.addEventListener('keydown',e=>{
      if(!app.page||clock.paused||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
        e.target.closest?.('input,select,textarea,dialog,asobi-controls')||$('smPopup').open)return;
      if(e.code==='KeyC'){
        if(!e.repeat){
          const el=$('smLens');
          el.selectedIndex=(el.selectedIndex+1)%el.options.length;app.view.select(el.value);
        }
        e.preventDefault();return;
      }
      if(e.code==='Space'&&!e.target.closest?.('button')){
        if(!e.repeat){
          if(app.page==='Ready')app.launch();
          else if(app.page==='Flying')app.tap(stamp(e));
          else if(app.page==='Replay'&&!app.media.recording)$('smPause').click();
          else return;
        }
        e.preventDefault();return;
      }
      if(app.page!=='Ready'||!e.code.startsWith('Arrow'))return;
      if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.increment(true,e.code==='ArrowRight'?1:-1);
      else if(!this.manual)this.increment(false,e.code==='ArrowUp'?1:-1);
      e.preventDefault();
    });
  }
  get command(){
    return [this.manual?0:number('smPush'),this.manual?0:number('smSpread'),number('smBias'),number('smPhase')];
  }
  get ghost(){
    if(!this.show||!this.app.register.state.value.show)return null;
    return this.app.link.active?this.app.link.currentGhost:this.source;
  }
  set([close,b,d,p]){
    set('smPush',close===205?205:206);set('smSpread',b||350);
    set('smBias',d);set('smPhase',p);
  }
  change(manual){
    if(this.app.page!=='Ready'||clock.paused)return;
    this.manual=!this.app.link.active&&manual;
    manual=this.manual;
    $('smReady').dataset.manual=String(manual);
    mark($('smLive'),manual);mark($('smScheduled'),!manual);
    reveal('smSpreadLine',!manual);reveal('smPush',!manual);
    this.update();
  }
  prepare(k,cmd,previous,manual){
    this.source=previous||null;this.show=!!previous;
    this.set(cmd||setup(k));
    this.change(manual);
  }
  increment(phase,by){
    if(this.app.page!=='Ready'||clock.paused)return;
    if(phase)set('smPhase',(number('smPhase')+24+by)%24);
    else set('smSpread',number('smSpread')+by);
    this.update();
  }
  update(){
    const {app}=this;
    if(app.page!=='Ready'||clock.paused)return;
    const cmd=this.command;
    app.press.load(app.run.line,cmd);
    if(app.link.active)app.link.load(cmd);
    put('smOpening',time(number('smSpread')));
    put('smNotch',cmd[3]+1+' / 24');
    $('smSoon').disabled=cmd[1]===305;
    $('smLater').disabled=cmd[1]===405;
    this.hint();
  }
  hint(){
    const {app,manual}=this,{run}=app,{spec,line:k}=run;
    const local=spec.type==='club';
    const i=Math.floor(run.rows.length/spec.players)+1;
    put('smHeading',local?(run.player+1)+'P ・ '+lineName(k):lineName(k));
    put('smBadge',spec.ids.length>1?i+' / '+spec.ids.length+'球':'');
    put('smType',guide(k));
    const visible=!!this.source&&app.register.state.value.show;
    reveal('smShadow',visible);mark($('smShadow'),this.show);
    if(app.link.active){
      app.link.hint();
      app.host.wake();
      return;
    }
    const last=this.ghost;
    const data=forecast(last,this.command);
    const note=app.save?.unsaved?'このタブでは途中保存なし。':
      manual?'投入後、計器の金で閉じ、水色で開く。ボタンかスペースで2回操作。':
      data?'前の球と同じ投球です。始点をずらし、着地点に金型を合わせよう。':
      spec.target!=null?'挑戦状の目標 '+digits(spec.target)+'点。記録は残りません。':
      spec.type==='line'&&k===0&&!this.source?'「投入」でお手本の予約を実行。青い金型に落ちる位置を見よう。':
      this.source?'新しい予約で着地を測れます。前の球は点線で表示します。':
      '開く時刻で飛距離、始点で金型の出発位置を調整。';
    put('smTip',note);
    put('smRun',manual?'手動で投入':'予約して投入');
    put('smClock',data?'予想の差 '+data.mm+' mm':manual?
      app.register.state.value.assisted?'合図で減速':'減速なし':'始点 '+(this.command[3]+1));
    put('smMark',manual?'手動':'閉 '+this.command[0]+'刻 ・ 開 '+this.command[1]+'刻');
    app.host.wake();
  }
  running(){
    const {app,manual}=this;
    if(app.link.active){app.link.running();return}
    const q=app.press,t=q.tick,[close,release]=q.cmd;
    const pose=q.read(t),lever=$('smAct');
    const first=!close&&t<=254;
    const second=close&&!release&&t<=475;
    const acted=manual&&(first||second);
    lever.disabled=!!(acted&&(first?t<48:t<close+5));
    const ideal=first&&t>=squeeze.lo&&t<=squeeze.hi||second&&t>=opening.lo&&t<=opening.hi;
    lever.dataset.hit=ideal?'yes':'no';
    text('smAct',acted?(first?'閉じる':'開く'):'最後まで送る');
    const early=close&&t>=close;
    const released=release&&t>=release;
    const label=q.rim?'金型で静止待ち':q.drop?'着地':released?'開く':early?'閉じる':'投入';
    text('smStep',label);
    text('smExtent',t+'刻 ・ '+pose[9].toFixed(2)+' m/s');
    text('smMark','開度 '+Math.round(Math.max(0,pose[7]+pose[8])/.31*100)+'%');
    text('smClock',time(t));
    const msg=acted?(first?
      ideal?'いま閉じて！':t<squeeze.lo?'計器の金で閉じよう':t<216?'遅れる前に閉じよう':'金の印を通過':
      ideal?(q.line?'開く目安！':'いま開いて！'):t<opening.lo?'水色に来たら開こう':'水色の印を通過'):
      manual?label+' ・ 鉄球を追跡中':
      '予約　閉 '+time(close)+'　開 '+time(release)+'　'+skew(q.cmd[2]);
    text('smCall',msg);
  }
}
