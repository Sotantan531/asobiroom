import {el,add,button,link,two,choose,check,slogan,note,pad,stars} from './ui.js';
import {port,career,cup,sun,custom,home,duet,date,format,zones} from './port.js';
import {cars,read,save,marks,createBook,comparison,presets} from './logbook.js';
import {steering,instrument} from './input.js';
import {Trial} from './trial.js';
import {openView} from './view.js';
import {ready,proof} from './physics.js';
import {checkpoint} from './recording.js';
import {showResults,history} from './lab.js';
import {editor} from './design.js';

const {AsobiRoom:room,AsobiNext:api}=window;
const {clock}=room;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const lobbyName='港湾スプリント';
const modeName=mode=>mode===cup?'月例タイムアタック':mode===sun?'今日の埠頭':'港湾ツアー';

class Garage{
  constructor(){
    this.book=read()||createBook();
    this.api=api;this.clock=clock;
    this.panel=el('panelPort');
    this.frame=0;this.token=0;this.cb=null;
    this.reverse=()=>this.book.reverse;
    this.picking=0;this.tipTimer=null;
    this.slow=reduced;
    this.interrupt=null;
  }
  async init(){
    this.view=await openView(()=>this.book,classic=>{
      if(classic)this.home();
      this.say('3D表示が中断されたため、俯瞰図に切り替えました。');
    });
    this.input=steering(this.view.stage,clock,()=>this.live()&&!this.interrupt,this.reverse,key=>{
      if(key==='KeyC')this.run.changeCamera();
      else if(!this.run.seat){
        if(key==='Escape')this.run.stop();
        if(key==='KeyR')this.retry(this.run);
      }
    });
    for(const id of ['abort','cameraRoll'])
      instrument(el(id),()=>this.live()&&!this.interrupt&&!clock.paused);
    el('yardBack').onclick=()=>this.home();
    room.connect({active:()=>this.live()||!!this.view.base?.classicActive(),
      online:()=>api.roomActive(),notice:()=>api.roomActive()?'通信相手の走行は続きます。':''});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.run?.seat)checkpoint(this.run);
    });
    addEventListener('pagehide',e=>{
      if(this.run?.seat)checkpoint(this.run);
      if(!e.persisted){this.halt();this.view.destroy();}
    });
    addEventListener('pageshow',e=>{if(e.persisted)this.view.resize();});
    addEventListener('storage',()=>{const data=read();if(data)this.book=data;});
    this.home();
    const invitation=api.challenge();
    if(api.roomInvite(duet))this.lobby();
    else if(invitation){
      try{
        const {seed,params,score,mode}=invitation;
        if(![career,cup,sun,duet,home,custom].includes(mode)||score<0||score>150000)throw Error();
        const spec=port(mode,seed,params.code||'');
        this.launchCard(spec,{goal:score,visitor:true});
      }catch{this.say('この挑戦状は読み込めません。');}
    }else if(/^#study-(?:dock|slalom|ramp)$/.test(location.hash)){
      this.launchCard(port(career,location.hash==='#study-dock'?1:location.hash==='#study-slalom'?4:12),{school:true});
    }
    if(!read())this.say('記録を読み込めません。元の値を残して端末への保存を休止します。');
  }
  say(value){
    el('noticePort').textContent=value;
    clearTimeout(this.tipTimer);this.tipTimer=setTimeout(()=>el('noticePort').textContent='',4200);
  }
  async change(edit){
    const data=await save(edit);
    if(data){this.book=data;return true;}
    this.say('保存できません。元の記録を残しました。');
    return false;
  }
  live(){return !!(this.run&&!this.run.finishing);}
  halt(){
    this.token++;
    clock.cancelAnimationFrame(this.frame);
    this.view?.base?.trialSound(false);
    this.input?.clear();
  }
  animate(fn,timed=false,limit=0){
    clock.cancelAnimationFrame(this.frame);
    const token=++this.token;
    let last=-1e3;
    const loop=now=>{
      if(this.token!==token)return;
      const fps=limit||[60,30,60,60,120][this.book.quality];
      const span=1000/fps;
      if(now-last>=span-.8){
        last=now-Math.max(0,Math.min(span*.25,now-last-span));
        if(fn(now)===false)return;
        if(timed)this.view.sample(now);
      }
      if(this.token===token)this.frame=clock.requestAnimationFrame(loop);
    };
    this.frame=clock.requestAnimationFrame(loop);
  }
  clear(mode){
    this.halt();
    this.interrupt=null;
    this.panel.replaceChildren();
    this.panel.className=mode;
    this.panel.hidden=mode==='drive'||mode==='classic';
    el('telemetry').hidden=true;
    el('pit').hidden=true;el('pit').replaceChildren();
    document.body.classList.toggle('harbour',mode!=='classic');
    el('quay').hidden=mode==='classic';
    el('quay').dataset.state=mode;
    this.panel.scrollTop=0;
    if(!this.panel.hidden)this.panel.focus({preventScroll:true});
    document.querySelectorAll('[data-asobi-next-picture]').forEach(n=>n.remove());
  }
  page(title,back=()=>this.home(),mode='sheet-port'){
    this.clear(mode);
    const card=add(this.panel,'section','','dossier');
    const head=add(card,'div','','port-heading');
    if(back)button(head,'‹ 戻る',back,'subtle','portBack');
    add(head,'h2',title);
    return card;
  }
  home(){
    if(api.roomActive()&&this.live()){this.lobby();return;}
    this.clear('garage');this.run=null;
    this.view.leave();
    const spec=port(career,1+this.picking*6);
    this.view.open(spec);
    const pose=ready(spec);
    const paint=angle=>this.view.paint(pose,{mode:'garage',angle});
    paint(0);
    if(!reduced.matches)this.animate(t=>{paint(.27*Math.sin(t*.00034));},false,24);
    const box=add(this.panel,'section','','garage-grid');
    const title=add(box,'div','','port-identity');
    slogan(title,'ASOBIROOM　 /　 DRIVING CLUB');
    const name=add(title,'strong','','garage-logo');
    add(name,'span','MIDNIGHT');add(name,'b','GYMKHANA');
    add(title,'p','ミッドナイト・ジムカーナ');
    const choices=add(box,'div','','wharf-choices');
    const badges=add(choices,'div','','port-strip');
    add(badges,'b',zones[spec.zone].name+'　'+zones[spec.zone].time);
    add(badges,'span','★ '+marks(this.book)+' / 72');
    const first=Math.max(0,this.book.medals.findIndex(n=>!n));
    const specFirst=port(career,first+1);
    link(choices,first===0?'走り始める':'ツアーを続ける',pad(first+1)+'　'+specFirst.name+'　／　'+specFirst.gates.length+'つの門',
      ()=>this.launchCard(specFirst),'portStart','go');
    const a=two(choices);
    link(a,'ツアー','全24コース',()=>this.select(),'portTour');
    link(a,'教習所','お手本と練習',()=>this.select(true),'portSchool');
    const b=two(choices);
    link(b,'大会・通信','日替わり／月例杯',()=>this.events(),'portRace');
    link(b,'コース設計','門を並べて共有',()=>editor(this),'portDesign');
    const c=two(choices);
    const best=this.view.base?.existing();
    if(this.view.available)link(c,'エンドレス',best?'ベスト '+best.toLocaleString('ja'):'20秒からの挑戦',()=>this.endless(),'portEndless');
    else note(c,'エンドレスにはWebGL 2が必要です。');
    link(c,'走行ノート','記録とリプレイ',()=>history(this),'portHistory');
    const foot=add(choices,'div','','port-tools');
    button(foot,'車両・設定',()=>this.settings(),'subtle','portSettings');
    button(foot,'操作説明',()=>this.rules(),'subtle','portHelp');
    if(this.view.flat)add(foot,'small','俯瞰図');
  }
  rules(){
    const card=this.page('港の走り方');
    for(const [title,body] of [
      ['アクセルは自動','左右に小さくドラッグするとグリップ走行。大きく動かすとドリフトします。指を離すとハンドルは中央に戻ります。'],
      ['キーボード','A・D または ←・→。短く押して調節し、長押しで深く曲がります。方向キーに Shift か Space を添えるとすぐに滑ります。C で視点、R で走り直し。通信中は走り直せません。'],
      ['港湾ツアー','車の中心が門の内側を通れば通過。パイロンに接触で0.8秒、外壁で1.2秒、門の外なら3秒加算。最後の門の線を越えた瞬間の合計時間で競います。'],
      ['星を集める','全ての門を通過して1つ。加算なしで2つ。さらに半数以上で中心を通ると3つ。集めると車体色が増えます。'],
      ['通信スプリント','同じ4つの門で2〜4人が各自1回。時間切れは未完走。端末で再生した操作列とタイムを照合します。月例杯は希望したときだけ送信。'],
      ['エンドレス','元のコンテナヤードで20秒から。出口を通ると4秒、パイロンすれすれのドリフトで1.5秒延長。接触で2秒失います。']
    ]){
      add(card,'h3',title);note(card,body);
    }
    button(card,'教習所で試す',()=>this.select(true),'go');
  }
  select(school=false,zone=this.picking){
    this.picking=zone;
    const card=this.page(school?'教習所':'港湾ツアー');
    const nav=add(card,'div','','port-tabs');
    zones.forEach((v,i)=>{
      const b=button(nav,pad(i+1)+' '+v.name,()=>this.select(school,i),i===zone?'chosen':'');
      b.setAttribute('aria-pressed',String(i===zone));
    });
    const list=add(card,'div','','district-list');
    for(let i=zone*6;i<(zone+1)*6;i++){
      const spec=port(career,i+1),best=comparison(this.book,spec);
      const v=link(list,pad(i+1)+'　'+spec.name,spec.gates.length+'門　'+(best?format(best.score):'未記録'),
        ()=>this.launchCard(spec,{school}),'portCourse'+(i+1));
      const badge=add(v,'span',stars(this.book.medals[i]),'medal');v.insertBefore(badge,v.lastChild);
    }
    note(card,school?'目安の運転が水色で走ります。好きな門の手前から練習できます。':'どの地区からでも挑戦できます。');
  }
  launchCard(spec,options={}){
    if(api.roomActive()&&!options.seat){this.lobby();return;}
    const {visitor,school,goal}=options;
    const back=visitor?()=>this.home():spec.mode===career?()=>this.select(school,spec.zone):
      [cup,sun].includes(spec.mode)?()=>this.events():()=>editor(this,spec.code);
    const card=this.page(spec.name,back,'briefing');
    this.view.open(spec);
    this.view.paint(ready(spec),{mode:'drive',hint:true,show:0});
    slogan(card,(school?'教習　／　':visitor?'挑戦状　／　':spec.mode===career?'TOUR '+pad(spec.seed)+'　／　':'')+
      zones[spec.zone].name+'　'+spec.gates.length+'門　'+spec.limit+'秒以内');
    note(card,spec.hint);
    if(school||visitor)note(card,'練習のため記録・大会・実績の対象外です。');
    if(goal)note(card,'挑戦状の目標　'+format(goal));
    let gate=options.gate||0;
    if(school)choose(card,'練習する区間',spec.gates.map((_,i)=>i===0?'スタートから':i+'番通過直後から'),gate,v=>{gate=v;});
    const pb=comparison(this.book,spec);
    if(pb&&!school)note(card,'この配置のベスト　'+format(pb.score));
    button(card,school?'お手本と走る':'走行開始',()=>this.start(spec,{...options,gate}),'go','portDrive');
    if(!visitor&&spec.mode===career&&!school)button(card,'このコースで練習',()=>this.launchCard(spec,{school:true}),'subtle');
    note(card,'自動加速　／　左右にドラッグ、または ← →');
  }
  start(spec,options={}){
    if(api.roomActive()&&!options.seat){this.lobby();return;}
    if([cup,sun].includes(spec.mode)&&!options.visitor&&!options.school&&date(spec.mode)!==spec.seed){
      this.events();this.say('コースが更新されました。もう一度選んでください。');return;
    }
    this.clear('drive');
    this.run=new Trial(this,spec,options);
    this.run.reset();
  }
  retry(run){if(!run.seat)this.start(run.spec,run.options);}
  depart(run){
    if(run.seat){this.lobby();return;}
    this.run=null;
    if(run.spec.mode===career)this.select(run.school,run.spec.zone);
    else this.home();
  }
  pit(run){
    if(this.interrupt||this.run!==run)return;
    el('pit').replaceChildren();
    this.halt();this.interrupt=clock.performance.now();
    api?.activity?.('hold');
    el('telemetry').hidden=true;el('pit').hidden=false;
    const card=add(el('pit'),'div','','dossier');
    add(card,'h2','走行を中断中');
    button(card,'再開',()=>{
      el('pit').hidden=true;el('pit').replaceChildren();el('telemetry').hidden=false;
      this.interrupt=null;run.time=null;this.view.base?.trialSound(true);
      api?.activity?.('resume');
      this.animate(now=>run.update(now),true);
    },'go','portResume');
    button(card,'初めから',()=>this.retry(run),'','portReset');
    button(card,'車庫に戻る',()=>this.home(),'subtle');
  }
  endless(){
    if(api.roomActive())return this.lobby();
    this.clear('classic');this.run=null;
    this.view.endless(this.book.reverse);
  }
  events(){
    const card=this.page('大会・通信');
    link(card,modeName(sun),'6つの門 ・ 日本時間の午前0時に更新',()=>this.launchCard(port(sun,date(sun))),'portToday');
    link(card,modeName(cup),'4つの門 ・ 今月は全員同じ配置',()=>this.launchCard(port(cup,date(cup))),'portMonth');
    link(card,lobbyName,'通信対戦 ・ 2〜4人',()=>this.lobby(),'portOnline');
    button(card,'月間ランキング',()=>this.month(),'subtle','portRanks');
    note(card,'順位は加算後のタイムが短い順。通信対戦には同じ部屋のメンバーだけが参加します。');
  }
  month(s){
    const current=s?.spec.seed===date(cup);
    return api.league({mode:cup,label:modeName(cup),unit:'ms',format,
      proofLabel:'運転の入力列から走行を照合します。入力列は記録の確認にだけ使い、サーバーに保存しません。',
      ...(current?{score:s.score,proof:proof(s)}:{})});
  }
  lobby(){
    api.room({mode:duet,label:lobbyName,maxPlayers:4,unit:'ms',
      format:n=>n===99999?'未完走':format(n),
      top:'calc(var(--asobi-bar,0px) + 3px)',
      onStart:seat=>this.start(port(duet,seat.seed),{seat}),
      onLeave:()=>{if(this.run?.seat){this.run=null;this.home();}}
    });
  }
  waiting(run,score){
    const card=this.page('送信済み',null);
    add(card,'h3',score===99999?'未完走':format(score));
    button(card,'対戦室へ',()=>this.lobby(),'go');
    note(card,'全員が走り終わると順位を表示します。');
  }
  results(run){showResults(this,run);}
  settings(){
    const card=this.page('車両・設定',()=>this.home(),'garage-settings');
    const paint=cars[this.book.color];
    add(card,'h3',paint[0]+'　／　★ '+marks(this.book));
    const options=add(card,'div','','paints');
    for(const [i,[name,n,color]] of cars.entries()){
      const b=button(options,n>marks(this.book)?'★'+n:'',async()=>{
        if(await this.change(d=>{d.color=i;}))this.settings();
      });
      b.disabled=n>marks(this.book);b.setAttribute('aria-label',name+'　★'+n);
      b.setAttribute('aria-pressed',String(this.book.color===i));
      b.style.setProperty('--paint','#'+color.toString(16).padStart(6,'0'));
    }
    choose(card,'画質',presets,this.book.quality,async q=>{
      await this.change(d=>{d.quality=q;});this.view.resize();
    });
    choose(card,'ツアーの視点',['追尾','上空','車載'],this.book.camera,v=>this.change(d=>{d.camera=v;}));
    choose(card,'案内',['なし','誘導線','誘導線＋自己ベスト'],this.book.hint,v=>this.change(d=>{d.hint=v;}));
    check(card,'走行中にタイヤ跡を表示',this.book.traces,v=>this.change(d=>{d.traces=v;}));
    check(card,'左右の操作を反転（旧版と同じ向き）',this.book.reverse,v=>this.change(d=>{d.reverse=v;}));
    if(this.view.available)button(card,this.view.flat?'3Dに戻す':'俯瞰図で走る',()=>{this.view.toggle();this.settings();},'subtle','switchView');
    note(card,'省電力は30、標準と高画質は60、最高画質は対応画面で最大120 FPSを目標に描画します。エンドレスの描画設定は従来通り。');
    this.view.open(port(career,1+this.picking*6));
    this.view.paint(ready(port(career,1+this.picking*6)),{mode:'garage',angle:.3});
  }
}

const garage=new Garage();
garage.init().catch(e=>{
  console.error('Garage initialization',e?.message);
  const target=el('panelPort');target.hidden=false;target.replaceChildren();
  const card=add(target,'div','','dossier');
  add(card,'h2','車庫を開けませんでした');
  note(card,'DEVの接続とログインを確認してから、もう一度お試しください。');
  button(card,'再読み込み',()=>location.reload(),'go');
});
