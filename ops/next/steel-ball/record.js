import {$,put,item,reveal,now,reduced} from '../../labs/arcade/hall.js';
import {time,skew} from './panel.js';
import {lineName} from './order.js';
import {mark,text} from './shop.js';
import {ratios,gameURL,surface,tag,plate} from './print.js';

const eventName=(record,n)=>{
  if(n>=record.tick)return record.result?.win?'完成':'回収';
  if(record.rim&&n>=record.rim)return '金型の中';
  if(record.drop&&n>=record.drop)return '着地';
  if(record.cmd[1]&&n>=record.cmd[1])return '開いた後';
  if(record.cmd[0]&&n>=record.cmd[0])return '閉じた後';
  return '投入';
};
const equal=(a,b)=>a?.length===b.length&&a.every((n,i)=>b[i]===n);

export class Record{
  constructor(app){
    this.app=app;
    $('smTime').oninput=e=>this.jump(e.target.valueAsNumber);
    $('smShut').onclick=()=>this.jump(app.press.cmd[0]);
    $('smLift').onclick=()=>this.jump(app.press.cmd[1]);
    $('smDrop').onclick=()=>this.jump(app.press.drop);
    $('smPause').onclick=()=>{
      if(this.t>=app.press.tick)this.t=0;
      this.running=!this.running;
      app.last=now();app.host.wake();
    };
    $('smEdit').onclick=()=>app.adjust(Math.round(this.t));
    $('smMovie').onclick=()=>this.film();
    $('smSize').onchange=()=>this.render();
    $('smShare').onclick=async()=>{
      if(!this.transfer)return;
      try{await navigator.share(this.transfer)}
      catch(e){if(e.name!=='AbortError')put('smFeedback','共有できません。画像を保存してください。')}
    };
    $('smCopy').onclick=async()=>{
      try{await navigator.clipboard.writeText(this.url);put('smFeedback','ゲームのURLをコピーしました。')}
      catch{put('smFeedback',this.url)}
    };
  }
  reproduce(item){
    const {press:q,view}=this.app;
    view.prepare(item.k);
    if(q.line!==item.k||!equal(q.row,item.row))q.load(item.k,item.row).run();
    return equal(q.row,item.row);
  }
  watch(){
    const {app}=this,{source:run,index:i,archive}=app.review;
    const {spec,items}=run,local=spec.type==='club';
    const itemAt=items[i];
    this.compatible=this.reproduce(itemAt);
    const q=app.press;
    this.running=!reduced;
    this.t=this.running?0:q.drop||q.tick;
    put('smHeading',lineName(q.line));put('smBadge',archive?'保存の球':'再生');
    put('smType',local?(itemAt.player+1)+'P':itemAt.outcome.score+'点');
    $('smCards').replaceChildren(...(items.length>1?items.map((n,j)=>{
      const b=item('button',spec.type==='pair'?(j?'B':'A')+' ・ '+n.outcome.score+'点':local?(j+1)+'球・'+(n.player+1)+'P':(j+1)+'球目');
      mark(b,j===i);b.dataset.won=String(n.outcome.win);
      b.onclick=()=>app.study(run,j,archive);
      return b;
    }):[]));
    const active=$('smCards').querySelector('[aria-pressed=true]');
    if(active)$('smCards').scrollLeft=active.offsetLeft-$('smCards').offsetLeft-14;
    $('smTime').max=q.tick;
    $('smShut').disabled=!q.cmd[0]||q.cmd[0]>q.tick;
    $('smLift').disabled=!q.cmd[1]||q.cmd[1]>q.tick;
    $('smDrop').disabled=!q.drop;
    reveal('smEdit',['pair','line'].includes(spec.type)&&!app.save?.seat);
    reveal('smMovie',this.compatible&&!!(app.host.canvas.captureStream&&window.MediaRecorder&&app.api?.highlight)&&!app.save?.seat);
    put('smReading',this.compatible?'始点 '+(q.cmd[3]+1)+'　'+skew(q.cmd[2])+'　着地 '+(q.drop?time(q.drop):'なし'):
      'この環境では元の結果と異なる再計算になりました。保存は変更しません。');
    app.last=now();app.host.wake();
  }
  jump(t){
    this.running=false;
    this.t=Math.min(this.app.press.tick,Math.max(0,t));
    this.app.host.wake();
  }
  frame(t){
    if(this.recording)return false;
    const {app}=this,q=app.press;
    if(this.running){
      this.t=Math.min(q.tick,this.t+Math.max(0,Math.min(350,t-app.last))*.18*app.rate);
      if(this.t>=q.tick)this.running=false;
    }
    app.last=t;
    const n=Math.round(this.t);
    app.view.paint(q,n,{review:true,chart:'smCurve'});
    const pose=q.read(n);
    const available=n>=305&&n<=405;
    text('smPause',this.running?'停止':'再生');
    text('smClock',time(n));text('smMark',eventName(q,n));
    text('smMoment',n+'刻 ／ '+q.tick+'刻');text('smSpeed',pose[9].toFixed(2)+' m/s');
    text('smEdit',available?'この時刻で開く':'305〜405刻で調整');
    $('smEdit').disabled=!available;
    $('smTime').value=n;
    $('smTime').setAttribute('aria-valuetext',time(n));
    return this.running;
  }
  exit(){
    const {app}=this;
    const {archive}=app.review;
    app.review=null;this.running=false;
    if(archive){app.home();return}
    const linked=app.run.spec.type==='pair';
    const last=linked?app.run.items[0]:app.run.items.at(-1);
    this.reproduce(last);
    app.set('Result');
    const {spec,done}=app.run;
    put('smLeave',app.save?.seat?'退出':'工場');
    reveal('smLeave',!app.save?.seat||done);
    put('smHeading',done?spec.name:lineName(last.k));
    put('smBadge',linked?'★'.repeat(app.run.seal)+'☆'.repeat(3-app.run.seal):spec.type==='line'?'★'.repeat(app.run.stars)+'☆'.repeat(3-app.run.stars):app.run.rows.length+' / '+app.run.total);
    put('smType',linked?'連動 ・ A':app.save?.seat?'自己申告戦':spec.target!=null?'挑戦状':'検査票');
    put('smMark',linked?app.run.hits+' / 2台完成':last.outcome.win?'完成':'回収');put('smClock','最終 '+(linked?Math.max(...app.run.items.map(i=>i.row[8])):last.row[8])+'刻');
  }
  async film(){
    if(this.recording||!this.compatible)return;
    const {app}=this,q=app.press;
    const output=document.createElement('canvas');
    output.width=720;output.height=960;
    const c=output.getContext('2d');
    const duration=Math.min(10500,Math.max(3400,q.tick*8.7));
    let raf,started=false,released=false;
    this.running=false;this.recording=true;
    $('smReplay').inert=true;$('smLeave').disabled=true;
    const release=()=>{
      if(released)return;
      released=true;
      cancelAnimationFrame(raf);output.width=1;this.recording=false;
      $('smReplay').inert=false;$('smLeave').disabled=false;app.host.wake();
    };
    // Block transitions during the lazy import as well as recording.
    // A second request can arrive while the shared recorder is busy.
    try{await app.api.highlight({
      canvas:output,duration,label:'鉄球の試練　'+lineName(q.line),
      start:()=>{
        const first=performance.now();
        started=true;
        put('smMark','撮影中 ・ 視点変更可');
        const paint=()=>{
          const age=performance.now()-first;
          this.t=Math.round(q.tick*Math.min(1,age/(duration-245)));
          app.view.paint(q,this.t,{review:true});
          surface(c,0,0,720,960);
          app.view.copy(c,0,103,720,754);
          tag(c,'鉄球の試練　'+lineName(q.line),360,53,38,658,'#ffcf82','center');
          tag(c,eventName(q,this.t)+'　'+time(this.t)+'　'+q.result.score+'点',360,904,36,655,'#e6faff','center');
          $('smTime').value=this.t;
          if(age<duration)raf=requestAnimationFrame(paint);
        };
        paint();
      },
      end:release
    })}catch{
      release();
      put('smReading','録画の準備に失敗しました。接続を確認してお試しください。');
    }finally{if(!started)release()}
  }
  snapshot(){
    this.clear();
    const {app}=this;
    const photo=document.createElement('canvas');
    try{
      app.view.resize();
      app.view.paint(app.press,app.finalAt,{review:true});
      photo.width=photo.height=920;
      const c=photo.getContext('2d');
      surface(c,0,0,920,920);
      if(!app.view.copy(c,0,0,920,920))return;
      photo.hidden=true;
      photo.setAttribute('data-asobi-next-picture','');
      $('smMill').append(photo);this.photo=photo;
    }catch{photo.width=1}
  }
  clear(){
    if(this.photo){this.photo.remove();this.photo.width=1;this.photo=null}
  }
  preview(){
    if(!this.photo)return;
    this.url=gameURL(this.app.run.spec);
    this.app.shop.dialog('smImage','検査票の保存');
    this.render();
  }
  render(){
    this.release(false);
    const revision=this.rev,c=$('smPicture'),size=$('smSize').value;
    const [w,h]=ratios[size];
    const error=()=>put('smFeedback','画像を作れません。別のサイズでお試しください。');
    reveal('smShare',false);reveal('smSave',false);
    put('smFeedback','作成しています…');
    try{
      c.width=w;c.height=h;
      plate(c.getContext('2d'),this.app,this.photo,this.url);
      c.toBlob(blob=>{
        if(this.rev!==revision)return;
        if(!blob)return error();
        const name='steel-ball-'+size+'.png';
        this.blob=URL.createObjectURL(blob);
        $('smSave').href=this.blob;$('smSave').download=name;
        reveal('smSave');
        put('smFeedback',w+' × '+h+'　個人名や対戦ルームの番号は含みません。');
        if(window.File&&navigator.share&&navigator.canShare)try{
          const files=[new File([blob],name,{type:'image/png'})];
          if(navigator.canShare({files})){
            this.transfer={files,title:'鉄球の試練',url:this.url};reveal('smShare');
          }
        }catch{}
      },'image/png');
    }catch{error()}
  }
  release(shrink=true){
    this.rev=(this.rev||0)+1;
    if(this.blob)URL.revokeObjectURL(this.blob);
    this.blob=this.transfer=null;$('smSave').removeAttribute('href');
    if(shrink)$('smPicture').width=1;
  }
  reset(){
    this.running=false;
    this.clear();this.release();
  }
}
