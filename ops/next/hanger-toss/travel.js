import {$,put,button,Desk,sum,nameOf,windText,describe} from './desk.js';
import {course,venues,rally,examples,invitation,month} from './catalog.js';
import {roomFor} from './diorama.js';
import {breeze,courseSpec,forecast} from './wire.js';
import {Journal,checkpoint,restore} from './journal.js';
import {Chronicle,oldClip} from './chronicle.js';
import {Director} from './director.js';
import {diagram} from './postcards.js';

const cap=(n,a,b)=>Math.max(a,Math.min(n,b));
const points=[0,400,700,1000];
const note=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
export class Travel{
  constructor(host){
    this.host=host;
    this.api=window.AsobiNext;
    this.sim=host.sim;
    this.book=new Journal();
    this.invite=invitation(this.api);
    this.desk=new Desk(this);
    this.director=new Director({...host,api:this.api});
    this.offset=0;this.active=false;
    this.desk.refresh();
    $('washInfo').onclick=()=>this.help();
    $('washMoving').onclick=()=>{
      if(!this.active||this.sim.active.length)return;
      this.runClock=!this.runClock;
      this.motion();
    };
    $('washLegacy').onclick=()=>{
      const clip=host.highlight();
      if(clip)this.director.start(oldClip(this.sim,clip),'タイムアタック　LEVEL '+this.sim.level);
    };
    $('washQuit').onclick=()=>this.leave(!this.seat);
  }
  init(){
    if(this.api?.roomInvite?.('rack-rally'))this.desk.show('rally');
    else if(this.invite)this.desk.show('invite');
  }
  screen(page){
    if(page!=='cinema'&&this.director.running)this.director.stop();
    if(page==='menu')this.desk.refresh();
    $('restart').hidden=this.active;
    $('quit').hidden=this.active;
    $('washQuit').hidden=!this.active;
    $('washQuit').textContent=this.seat?'対戦を終了':'旅へ戻る';
    $('washResult').hidden=!this.active;
    $('washClassic').hidden=this.active;
    $('app').classList.toggle('washTrip',this.active);
  }
  begin(options){
    this.desk.dialog.close();
    this.active=true;
    this.run=options;
    this.ids=options.kind==='rally'?rally(options.seed):[options.id];
    this.seat=options.seat;
    const prior=this.seat?restore(this.seat):null;
    this.offset=3-(prior?.left||3);
    this.results=prior?.scores||[];
    this.payload=null;
    this.assisted=false;
    this.last=null;
    this.play();
  }
  play(continueAt=false){
    const done=this.results.length===this.ids.length;
    const index=Math.min(this.results.length,this.ids.length-1);
    this.id=this.ids[index];
    this.r=this.run.map||course(this.id);
    this.film??=new Chronicle();
    this.film.clear();this.clip=null;this.runClock=false;this.spent=false;
    const name=venues[this.r.venue][0];
    this.title=this.run.map?'オリジナル・'+name:nameOf(this.id);
    const row=this.ids.length===3?(index+1)+' / 3  ·  '+sum(this.results)+'点':'星 '+(this.book.value.marks[this.id]||0)+' / 3';
    note('washStage',this.run.map?'テスト投球':row);
    note('washPlace',name);
    note('challenge',this.r.spin+' 回転  ·  '+(this.r.distance/100).toFixed(2)+' m  ·  重力 '+this.r.gravity+'%');
    this.host.play(courseSpec(this.r).level,roomFor(this.r));
    this.motion();this.hud();
    if(continueAt&&this.last)this.host.controls.recall(this.last);
    if(done){
      this.payload=this.rallyCard();
      this.result(true,true);
      this.host.show('end');
    }
  }
  online(){
    this.api.room({mode:'rack-rally',label:'ラックラリー',unit:'点',maxPlayers:4,mount:()=>$('washBeacon'),
      onStart:seat=>this.begin({kind:'rally',seed:seat.seed,seat}),
      onLeave:()=>{
        if(!this.seat)return;
        this.seat=null;
        if(this.active&&!this.payload)this.leave(false);
      },
      onState:d=>{
        // Restore the score after rejoining between the last catch and the
        // server acknowledgement. The room rejects duplicate submissions.
        if(this.seat&&this.payload&&d.status==='play'&&d.players.find(p=>p.index===d.index)?.score==null){
          this.api.post(this.payload.score);
        }
      },
    });
  }
  save(){
    if(!this.seat)return;
    const {seed,index,turn}=this.seat;
    this.failedSave=!checkpoint({v:1,seed,index,turn,scores:this.results,left:3-this.offset});
  }
  leave(list=true){
    if(this.seat&&this.api?.roomActive()&&!this.payload&&!confirm('対戦から退出しますか？'))return;
    const closing=!!this.seat;
    this.active=false;this.seat=null;
    if(closing)this.api.closeRoom();
    $('options').close();
    this.desk.dialog.close();
    this.host.menu();
    if(list)this.desk.show(this.run.map?'make':this.run.kind==='rally'?'rally':'travel');
  }
  hud(now){
    if(!this.active)return;
    const left=3-this.offset-this.sim.throws;
    note('washLeft','あと '+left+' 投');
    note('washWind',windText(breeze(this.r,this.sim.motionTime)));
    $('washMoving').disabled=!!this.sim.active.length;
    const aim=this.host.controls.aim;
    if(aim&&!this.sim.active.length&&left>0){
      if(!this.prediction||aim!==this.prediction.aim||this.prediction.t!==this.sim.motionTime){
        this.prediction={...forecast(this.sim,aim),aim,t:this.sim.motionTime};
      }
      if(!this.sim.canThrow(now))return false;
      if($('cast').disabled)$('cast').disabled=false;
      note('hint',this.prediction.hint);
      return true;
    }else this.prediction=null;
    if(left===0){
      $('cast').disabled=true;
      note('hint','3投目の結果を確認中');
      return true;
    }
  }
  motion(){
    $('washMoving').hidden=!this.r.span&&!this.r.gust;
    note('washMoving',this.runClock?'動きを止める':'動きを先に開始');
    $('washMoving').setAttribute('aria-pressed',String(this.runClock));
  }
  get live(){
    return this.active?!!(this.sim.active.length||this.runClock):this.sim.level===8||!!this.sim.active.length;
  }
  get ready(){return !this.active||this.offset+this.sim.throws<3}
  sample(){
    if(this.active)this.film.capture(this.sim);
  }
  event(type,b){
    if(!this.active)return;
    if(type==='launch'){
      this.last={heading:[...b.heading],power:b.power};
      this.spent=true;
    }
    if(navigator.vibrate&&this.book.value.feedback===true&&!document.hidden){
      const pattern={hook:14,cloth:6,clear:[18,34,34]}[type];
      if(pattern)try{navigator.vibrate(pattern)}catch{}
    }
    this.film.event(type,b);
  }
  help(){
    this.host.interrupt();
    this.desk.show('play');
  }
  resume(){
    if(this.active&&!this.desk.dialog.open)this.host.resume();
  }
  manual(node){
    put('p',node,describe(this.r));
    put('h3',node,venues[this.r.venue][3]);
    put('p',node,'ラックに掛けて、揺れ戻るか静止すれば成功。スワイプの長さで強さを決め、左右の角度は「微調整」で数値を入力できます。');
    put('p',node,'続けて3本まで投げられます。服や別のハンガーにぶつかると軌道が変わります。結果は投げた本数で決まります。');
    put('p',node,'黄色い点は障害物を無視した自由飛行の目安。バーの位置でフック中心が近いと輪が緑に変わります。接触や回転によって外れることもあります。');
    if(this.r.gust||this.r.span)put('p',node,'風やラックはリリースと同時に動きます。「動きを先に開始」で投げる瞬間を選べます。');
    button(node,'投球に戻る',()=>this.desk.dialog.close(),'washGo');
    if(this.run.kind==='solo'&&this.run.goal==null){
      const [angle,power]=examples[this.id];
      if(!this.assisted)button(node,'投球例を見る（獲得は星1個まで）',()=>{
        this.assisted=true;
        this.desk.show('play');
      }).id='washExample';
      else put('p',node,'動きを先に開始せず、角度 '+angle+'°、強さ '+power+' を試そう。','washAnswer');
    }
    if(!this.seat)button(node,this.run.map?'作り直す':'コース選択に戻る',()=>this.leave());
    else button(node,'通信対戦をやめる',()=>this.leave(false));
  }
  complete(){
    if(!this.active||!this.spent)return;
    this.spent=false;
    this.clip=this.film.end(this.sim);
    const win=!!this.sim.winner;
    const used=this.offset+this.sim.throws;
    const stars=win?this.assisted?1:4-used:0;
    const passed=win||used>=3;
    this.offset=passed?0:used;
    if(passed){
      const r=this.run;
      if(r.kind==='rally'){
        this.results.push(points[stars]);
        if(this.results.length===3){
          this.payload=this.rallyCard();
          if(r.monthly)this.book.best(r.seed,this.payload.score);
        }
      }else if(win){
        if(r.kind==='solo')this.book.mark(this.id,stars);
        this.payload={mode:r.map?'rack-maker':'rack-tour',label:this.title,
          score:stars,unit:'個',won:true,highlight:stars===3,seed:this.id+1||1,params:r.map||{id:this.id}};
      }
      if(this.payload){
        this.api?.finish(this.payload);
        if(this.seat)this.api.post(this.payload.score);
      }
    }
    this.save();this.result(passed,false,stars);
    this.host.show('end');
  }
  rallyCard(){
    return {mode:'rack-rally',label:'ラックラリー',unit:'点',seed:this.run.seed,
      score:sum(this.results),won:this.results.every(Boolean),highlight:this.results.every(Boolean),limit:3000};
  }
  opinion(q){
    if(!q)return '';
    if(q.won)return q.entered?'フックの内側でバーを受け止め、安定しました。':'バーの端でバランスを保ちました。';
    if(q.other)return 'ハンガー同士が衝突。少し間を空けて投げよう。';
    if(q.hinge)return 'ラックの先客に接触。空いている側へ角度をずらそう。';
    if(q.fell)return '掛かった後に落下。強さを 0.3 ずつ変えて揺れを小さく。';
    if(q.obstacle)return '障害物に接触。高さとすき間を確認しよう。';
    const p=q.position;
    if(!p)return '落ちた位置をリプレイで確認しよう。';
    if(Math.abs(p.dx)>.046)return p.dx>0?'左を通過。角度を＋方向に。':'右を通過。角度を−方向に。';
    if(p.dist<.08)return 'もう少し。強さを 0.1 刻みで調整しよう。';
    return p.dy>.03?'フックが高め。強さを下げてみよう。':'手前に落下。強さを上げてみよう。';
  }
  result(passed,rejoined,stars){
    const parent=$('washResult'),d=this.payload,run=this.run,cup=run.kind==='rally';
    parent.replaceChildren();
    put('small',parent,this.title,'tag');
    const h=d&&cup?d.score.toLocaleString()+' 点':stars?'成功！　'+'★'.repeat(stars):passed?'3投終了':'あと '+(3-this.offset)+' 投';
    put('h2',parent,h);
    if(rejoined)put('p',parent,'この端末で確定した結果を復元しました。');
    if(d&&run.goal!=null)put('p',parent,'目標 '+run.goal+d.unit+'  ·  '+(d.score>=run.goal?'達成！':'再挑戦しよう'));
    if(cup)put('p',parent,'3面戦  ·  '+this.results.map(v=>v+'点').concat(Array(3-this.results.length).fill('—')).join('  /  '));
    const q=this.clip?.main;
    if(q){
      put('p',parent,this.opinion(q));
      const small=put('div',parent,null,'washMeters');
      const near=q.position?.dist;
      for(const [la,val] of [['角度',q.angle.toFixed(1)+'°'],['強さ',q.power.toFixed(1)],['フック中心の最短距離',near!=null?(near*100).toFixed(1)+' cm':'—']]){
        const e=put('div',small);put('small',e,la);put('b',e,val);
      }
    }
    const row=put('div',parent,null,'washRow');
    const add=(name,fn,id,cls)=>{const b=button(row,name,fn,cls);b.id=id;return b};
    if(!passed)add('続ける',()=>this.play(true),'washAgain','washGo');
    else if(cup&&!d)add('次の舞台へ',()=>this.play(),'washNext','washGo');
    else if(!this.seat){
      add('もう一度',()=>this.begin({...run}),'washAgain','washGo');
      if(!cup&&run.kind==='solo'&&this.id<26){
        add('次の舞台へ',()=>{
          const id=this.id+1;
          this.desk.rank=id%3;
          this.begin({kind:'solo',id});
        },'washNext');
      }
    }
    if(this.clip)add('リプレイ',()=>this.director.start(this.clip,this.title),'washReplay');
    if(!this.seat){
      if(d&&run.monthly&&d.seed===month()&&this.api?.league)
        add('月間順位',()=>{if(d.seed===month())this.api.league(d)},'washLeague');
      if(d&&this.api?.share)add('挑戦状',()=>this.api.share(d),'washShare');
      add(run.map?'編集へ':'旅へ戻る',()=>{if(run.map)this.desk.plan={...this.r};this.leave()},'washList');
    }else add('対戦室',()=>this.online(),'washBackRoom');
    if(this.clip){
      const detail=put('details',parent);
      put('summary',detail,'軌道と接触の分析');
      detail.ontoggle=()=>{
        if(!detail.open||detail.childElementCount>1)return;
        const frame=this.clip,trace=[];
        for(let i=0;i<100;i++){
          const slot=frame.sample(i*frame.seconds/99).all[q.index];
          if(slot)trace.push(slot.position);
        }
        diagram(put('canvas',detail,null,'washDiagram'),this.r,trace);
        put('p',detail,'実際の投球軌跡を上と横から表示。ラックは初期位置。');
        for(const row of this.film.events){
          const hit=[row.hinge?'先客と接触':'',row.other?'投球同士が接触':'',row.entered?'フック内にバー':''].filter(Boolean);
          const measurements=[row.power.toFixed(1)+' / '+row.angle.toFixed(1)+'°',
            row.peak?'最高 '+row.peak.toFixed(2)+' m':'',row.turns?'姿勢変化 '+row.turns.toFixed(2)+' 回転分':'',...hit];
          put('p',detail,(row.index+1)+'投目  ·  '+measurements.filter(Boolean).join('  ·  '));
        }
      };
    }
    if(this.book.readonly||this.failedSave)put('p',parent,'端末への保存に失敗しました。このページを閉じずに続けてください。','washWarn');
  }
}
