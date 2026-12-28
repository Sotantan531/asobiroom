import {duels} from '../online/client.js?v=stadium1228a';
import {arsenal,plan,pitchAt,parks,venue,ceilingAt} from './mound.js?v=stadium1228a';
import {Card,Series,summarize,windLine,config,fresh} from './season.js?v=stadium1228a';
import {Match} from './match.js?v=stadium1228a';
import {mode as inningMode} from './innings.js?v=stadium1228a';
import {Battery,swingPacket,action,battle} from './battery.js?v=stadium1228a';
import {Dugout,$,press,put,select} from './dugout.js?v=stadium1228a';
import {Review,Take} from './reel.js?v=stadium1228a';
import {Runners} from './grandstand.js?v=stadium1228a';
import {Airshow,dress} from './flood.js?v=stadium1228a';

export class League{
  constructor(host){
    this.api=duels;this.host=host;this.session=null;
    this.card=new Card();this.match=new Match(this);
    this.desk=new Dugout(this);
    this.review=new Review(host,this.api);
    this.air=new Airshow(host.T,$('nightAir'));
    this.opening=performance.now();this.intro=true;
    this.runners=new Runners(host.T,host.scene);
    host.club.watchBases(this.runners);
    dress(host.club);
    if(!navigator.vibrate)$('nightFeel').hidden=true;
    $('nightVibrate').checked=this.card.v.taps;
    $('nightVibrate').onchange=e=>{
      this.card.edit(v=>v.taps=e.target.checked);
      this.pulse(24);
    };
    $('menu').addEventListener('pointerdown',()=>{this.intro=false;host.schedule()});
  }
  get diamond(){return this.session?.name==='diamond'}
  get fieldOptions(){
    if(!this.diamond)return this.session?.inning?{runners:this.session.inning.runners,outs:2}:{};
    const {target,shift}=this.session.offer;
    return {...this.session.inning,target,shift};
  }
  get active(){return !!this.session}
  get battle(){return this.session?.duel}
  get home(){return parks[this.session?.park]}
  get wind(){return this.session?.wind}
  get scale(){return this.session?.rate||1}
  get watch(){return !!this.echo||!!this.battle&&!this.battle.attack}
  get finished(){
    const r=this.session;
    return r?.done&&(!this.diamond||!r.duel||r.rows.length===r.duel.count);
  }
  pulse(n){
    if(this.card.v.taps&&!document.hidden)navigator.vibrate?.(n);
  }
  pan(camera,low){
    if(low||!this.intro)return;
    const t=(performance.now()-this.opening)/1230;
    if(t>=1){this.intro=false;return}
    const eased=(1-t)**2;
    camera.position.x-=eased*.63;
    camera.position.z+=eased*.39;
    camera.position.y+=eased*.064;
    camera.lookAt(0,1.456,0);camera.updateMatrixWorld();
    this.host.schedule();
  }
  begin(cfg,duel=null){
    this.desk.dismissPoster();
    if(this.desk.dialog.open)this.desk.dialog.close();
    this.session=cfg.name==='diamond'?cfg:new Series(cfg,duel);

    this.echo=null;this.ended=false;this.gate=null;
    this.intro=false;
    $('stage').dataset.night=cfg.name;
    $('nightReport').hidden=false;
    $('nightPanel').hidden=true;
    $('score').nextElementSibling.textContent=' '+this.session.unit;
    $('ballIndicator').setAttribute('aria-label',this.session.limit+'球の投球結果');
    $('modeLabel').textContent={yard:'DERBY',lab:'練習',rush:'200',clutch:'9回裏',rookie:'育成',battle:'投打'}[cfg.name];
    this.host.start();
    const r=this.session;
    if(r.duel){
      this.sync();
    }else{
      this.host.write('hint',r.goal?r.goal[1]:
        r.name==='lab'?arsenal[r.kind][6]:
        r.inning?'見送ればボールも。4点で逆転！':'ドラッグで狙い、水色の輪が重なったら離そう');
    }
    this.board();
  }
  reset(){
    this.match.hide();this.match.stop();this.desk.dismissPoster();
    this.session=null;this.echo=null;this.echoAt=null;this.gate=null;this.remote=null;
    clearTimeout(this.rejoin);
    delete $('stage').dataset.night;
    $('nightPanel').hidden=$('nightReport').hidden=true;
    $('nightPanel').replaceChildren();
    $('score').nextElementSibling.textContent=' PT';
    $('ballIndicator').setAttribute('aria-label','10球の投球結果');
  }
  online(match=false){
    this.host.unlock();
    this.api.room({mode:match?inningMode:battle,maxPlayers:2,random:true,label:match?'野球 1回勝負':'投手 vs 打者',unit:match?'点':'塁打',
      mount:()=>$('nightBeacon'),
      onStart:seat=>{
        clearTimeout(this.rejoin);
        this.waiting=false;
        this.host.readyRoom();
        $('pause').disabled=true;
        if(match){
          const launch=this.match.remote(seat);
          if(seat.resumed)this.rejoin=setTimeout(launch,380);
          else launch();
          return;
        }
        const duel=this.remote=new Battery(this.api,seat,()=>this.sync());
        const start=()=>{
          const state=fresh('battle',2,this.card.v);
          state.seed=seat.seed;
          this.begin(config(this.card.v,state),duel);
        };
        if(seat.resumed)this.rejoin=setTimeout(start,380);
        else start();
      },
      onState:msg=>{
        if(msg.status==='wait'||msg.status==='results'&&!this.battle){
          this.waiting=true;
          if(this.desk.dialog.open)this.desk.dialog.close();
          if(this.host.state()==='studio')this.host.back();
          $('menu').hidden=true;
          const stage=this.gatePanel(msg.status==='wait'?'ルームで準備中':'対戦終了');
          press(stage,'通信ルームに戻る',()=>this.online(match),'nightJoin','primary');
        }
      },
      onLeave:()=>{
        clearTimeout(this.rejoin);
        $('pause').disabled=false;
        if(this.remote||this.waiting)this.host.title();
        this.waiting=false;
      },
      onMove:packet=>this.remote?.receive(packet),
    });
  }
  gatePanel(msg){
    this.match.stop();
    this.desk.dismissPoster();
    const shell=$('nightPanel');
    shell.hidden=false;shell.replaceChildren();
    const box=put(shell,'div',null,'nlSignal');
    put(box,'b',msg);
    if(this.battle&&!this.diamond){
      const r=this.session;
      put(box,'small','1P '+r.total(0)+' − '+r.total(1)+' 2P','nlScore');
    }
    return box;
  }
  choose(duel){
    const box=this.gatePanel('あなたが投手　·　'+(1+Math.floor(duel.count/2))+' / 3球');
    const picks={kind:0,speed:155,col:1,row:1};
    const line=put(box,'div',null,'nlPitcher');
    const inputs=put(line,'div');
    const choices=put(line,'div',null,'nlNine');
    const buttons=[];
    const choose=(i)=>{
      picks.col=i%3;picks.row=Math.floor(i/3);
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    };
    for(let i=0;i<9;i++){
      const b=press(choices,String(i+1),()=>choose(i),'nightSpot'+i);
      b.setAttribute('aria-label',['左','中央','右'][i%3]+['高め','真ん中','低め'][Math.floor(i/3)]);
      buttons.push(b);
    }
    choose(4);
    const pitch=select(inputs,'球種',arsenal.map(r=>r[0]),0,'nightPitch',i=>{
      picks.kind=i;
      const [,lo,hi]=arsenal[i];
      v.min=lo;v.max=hi;v.value=Math.round((lo+hi)/2);v.oninput();
    });
    const text=put(inputs,'label','155 km/h');text.htmlFor='nightMPH';
    const v=put(inputs,'input');v.type='range';v.id='nightMPH';
    v.min=145;v.max=162;v.value=155;
    v.oninput=()=>{picks.speed=Number(v.value);text.textContent=picks.speed+' km/h'};
    put(box,'small','打者側から見た9コース。全てストライクです。');
    const go=press(box,'投げる',()=>{
      if(duel.serve(picks)){
        go.disabled=true;go.textContent='投球を送信中';
        pitch.disabled=v.disabled=true;
        for(const b of buttons)b.disabled=true;
      }
    },'nightThrow','primary');
  }
  sync(){
    const d=this.battle,r=this.session;
    if(!d||d!==this.remote||this.ended)return;
    if(d.conflict){
      this.gatePanel('端末間の判定が一致しません。記録せず退出してください。');return;
    }
    if(this.diamond)return this.match.sync(d,r);
    // After a reload the relay supplies complete, independently judged
    // plate appearances first. Never re-send an old result as a new hit.
    while(r.rows.length<d.count){
      const n=r.rows.length;
      const row=d.log[n].result;
      this.host.restore(n,row);
      r.rows.push(row);
      this.host.refresh();
    }
    if(this.host.state()!=='waiting')return;
    const n=r.rows.length;
    if(d.count<n){
      d.verdict(n-1,r.rows[n-1]);
      if(this.gate!=='judge'+n){
        this.gate='judge'+n;
        this.gatePanel('相手の画面で再生・判定中');
      }
      return;
    }
    if(n>=6){$('nightPanel').hidden=true;this.host.schedule();return}
    const row=d.row();
    const status=!row.pitch?(d.attack?'pitch':'pick'):!row.swing?(d.attack?'bat':'watch'):'repeat';
    if(this.gate===n+status)return;
    this.gate=n+status;
    this.echo=null;
    this.board();
    this.host.refresh();
    if(status==='pitch')this.gatePanel('あなたの打席　·　相手が球種を選択中');
    else if(status==='pick')this.choose(d);
    else if(status==='watch')this.gatePanel('投球を送りました　·　相手の打席を待っています');
    else if(status==='bat'&&d.restorePending())this.gatePanel('直前の打撃を復元中');
    else{
      this.echo=status==='repeat'?row.swing:null;
      r.offer=row.pitch;
      $('nightPanel').hidden=true;
      this.host.restart(this.echo ? .34:1.42);
      this.host.write('hint',this.echo?'打撃を再現中':'あなたの打席。照準を合わせて離そう');
    }
  }
  between(){
    this.echo=null;
    if(this.battle)this.sync();
    else if(this.diamond)this.match.next();
  }
  get pending(){return (!!this.battle||this.diamond)&&!$('nightPanel').hidden}
  throwAt(clock,n){
    const cast=pitchAt(this.diamond?this.session.pitch(n):plan(this.session,n),clock,n);
    this.lastPitch=cast;
    this.echoAt=action(this.echo,this.session,cast);
    return cast;
  }
  swing(pitch,at,aim){
    const m=swingPacket(pitch.index,pitch,at,aim);
    this.battle.swing(m);
    return action(m,this.session,pitch);
  }
  track(contact){
    if(this.active&&contact.spin){
      contact.spin.air=this.wind;
      if(this.home==='dome')contact.spin.dome=true;
    }
    if(!contact.miss)this.pulse(contact.sweetHit?32:12);
  }
  roof(camera,ball){
    if(this.home!=='dome'||camera.position.y<31)return;
    const top=ceilingAt(camera.position)-1.12;
    if(camera.position.y<=top)return;
    camera.position.y=top;
    camera.lookAt(ball.position);
    camera.updateMatrixWorld();
  }
  take(f,pitch,swing,hand){
    const r=this.session,row=summarize(pitch,f,swing?.hand||hand);
    row.pitch=pitch;
    if(row.bases===4)this.pulse([26,55,35]);
    if(!r){
      this.review.legacy[pitch.index]=new Take(pitch,f,swing,row.hand,row);
      return row;
    }
    const mask=r.inning?.runners;
    if(this.battle&&!this.echo&&row.timing===null)this.battle.swing(swingPacket(pitch.index,pitch,null,null));
    r.take(row,pitch,f.livePlay);
    if(this.diamond){this.board(row);return row}
    row.reel=new Take(pitch,f,swing,row.hand,row,mask);
    this.board(row);
    return row;
  }
  hud(){
    const r=this.session,write=this.host.write;
    if(this.diamond)return this.match.hud(r,write);
    const n=r.rows.length,u=r.inning;
    write('score',r.score);
    write('left',Math.max(0,r.limit-n));
    $('progress').style.width=n/r.limit*100+'%';
    write('chain',windLine(r.wind));
    let label='',detail='';
    if(u){
      label='相手 3　B '+u.balls+'　S '+u.strikes+'　2死';
      detail=[0,1,2].map(i=>u.runners&(1<<i)?'◆':'◇').join(' ');
      $('nightDetail').title='一塁・二塁・三塁の順';
    }else if(r.goal){
      label=r.goal[1];detail=Math.min(r.progress,r.goal[4])+' / '+r.goal[4];
    }else if(r.duel){
      label='1P '+r.total(0)+' − '+r.total(1)+' 2P';
      detail='あなたは '+(r.duel.index+1)+'P';
    }else if(r.name==='lab'){
      label='練習速度 '+Math.round(r.rate*100)+'%';detail=arsenal[r.kind][0];
    }else{
      label=venue(r.park);detail=r.target!=null?'目標 '+r.target+r.unit:r.name==='rush'?'塁打勝負':'最長HR';
    }
    write('nightStat',label);write('nightDetail',detail);
    if(!u)$('nightDetail').removeAttribute('title');
  }
  board(row){
    const r=this.session;
    const detail=row?.bases?row.distance+' m  /  '+row.speed+' km/h':null;
    this.host.board({
      hr:row?.bases===4,
      club:this.diamond?r.detail[0]:venue(r.park)+'    /    NIGHT LEAGUE',
      headline:row?.bases===4?'HOME RUN!':row?.label||r.detail[0],
      stat:detail||(r.rows.length+' / '+r.limit+'   ·   '+r.score+' '+r.unit),
    });
  }
  matchReview(){
    const r=this.session;
    const recap=this.gatePanel('対戦終了　·　あなたは '+r.score+' 塁打');
    const list=put(recap,'div',null,'nlMatch');
    for(const [i,row] of r.rows.entries()){
      const label=(i%2+1)+'P　'+(1+Math.floor(i/2))+'打席目　'+row.label;
      if(row.reel){
        press(list,label,()=>{
          if(this.waiting)return;
          $('nightPanel').hidden=true;this.host.review(row.reel);
        },'nightDuel-'+i);
      }else put(list,'span',label);
    }
    this.desk.poster(recap,r);
    put(recap,'small','打席のボタンでリプレイを再生。読み込み直しの前の映像は残りません。');
  }
  finish(){
    const r=this.session;
    if(this.ended||!r.done)return;
    this.ended=true;
    if(this.diamond)return this.match.finish(r);
    this.card.save(r);
    if(r.name!=='lab'){
      const item=r.data;
      if(this.battle)item.id='pb-'+this.battle.key;
      this.api?.finish(item);
    }
    if(this.battle){
      this.matchReview();
      this.api.post(r.score);
    }else this.desk.end();
  }
}
