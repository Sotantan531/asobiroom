import {$,put,item,reveal,room} from '../../labs/arcade/hall.js';
import {drive,relay,month,proof} from './drive.js';
import {signs,machines,speeds,tints,titles,awards,cup,clockFace,bench,request,parameters,result} from './stars.js';
import {join} from './sessions.js';

const svgNS='http://www.w3.org/2000/svg';
// Compact star charts. These are drawings for the cabinet dial.
const figures=[
  [[3,18],[14,11],[27,8],[36,12],[35,19]],
  [[2,1],[13,10],[20,13],[30,23],[20,13],[30,6],[39,3]],
  [[4,22],[10,14],[12,5],[16,10],[26,13],[29,3],[26,13],[23,22],[32,22],[37,15]],
  [[6,21],[17,13],[15,8],[20,2],[15,8],[17,13],[29,16],[36,21]],
  [[4,18],[16,8],[28,14],[36,21],[14,22],[16,8],[15,3],[22,2]],
  [[2,6],[7,11],[16,9],[22,14],[17,21],[22,14],[32,14],[38,5]],
  [[5,22],[12,9],[19,3],[29,10],[12,9],[29,10],[35,21]],
  [[4,15],[5,21],[11,22],[17,16],[22,7],[31,4],[35,11],[39,15]],
  [[3,17],[11,12],[20,4],[29,12],[20,20],[11,12],[29,12],[36,5],[37,20]],
  [[4,4],[19,20],[30,18],[38,4],[20,9],[8,7],[4,4]],
  [[2,11],[7,5],[12,10],[20,13],[27,8],[32,10],[36,4],[32,10],[30,22]],
  [[5,4],[8,8],[12,4],[5,4],[14,16],[19,21],[28,14],[31,11],[37,13],[34,18],[28,14]]
];
function chart(i){
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 41 25');
  svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svgNS,'polyline');
  line.setAttribute('stroke','currentColor');line.setAttribute('fill','none');
  line.setAttribute('stroke-width','1.3');line.setAttribute('opacity','.58');
  line.setAttribute('points',figures[i].map(p=>p.join(',')).join(' '));
  svg.append(line);
  for(const [j,[x,y]] of figures[i].entries()){
    const p=document.createElementNS(svgNS,'circle');
    p.setAttribute('cx',x);p.setAttribute('cy',y);p.setAttribute('r',j===2?2.3:1.58);
    p.setAttribute('fill','currentColor');svg.append(p);
  }
  return svg;
}
export const mark=(el,v)=>el.setAttribute('aria-pressed',String(v));
export const digits=n=>n.toLocaleString('ja-JP');
const points=n=>digits(n)+'点';
const unit=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const add=(key,names)=>names.forEach((name,i)=>$(key).add(new Option(name,i)));
const value=key=>Number($(key).value);

export class Menus{
  constructor(game){
    this.game=game;
    this.tab=0;this.sign=0;this.coop=false;
    const {host,album,api}=game;
    const change=f=>()=>{f();this.render()};
    for(let i=0;i<4;i++)$('crTab'+i).onclick=change(()=>this.tab=i);
    this.buttons=signs.map(([name],i)=>{
      const b=item('button');b.id='crSign'+i;
      b.append(chart(i),item('span',name.replace('座','')),item('small','☆☆☆'));
      b.onclick=change(()=>this.sign=i);
      $('crSigns').append(b);
      return b;
    });
    add('crMachine',machines);add('crRate',speeds);add('crPlate',['1段','2段','3段']);
    $('crRate').value='1';
    for(const id of ['crMachine','crPlate','crRate','crDirection'])$(id).onchange=()=>this.render();
    $('crDecline').onclick=change(()=>{this.incoming=null;this.tab=0});
    $('crRace').onclick=change(()=>this.coop=false);
    $('crRelay').onclick=change(()=>this.coop=true);
    $('crPaint').onclick=()=>this.collection();
    $('crGo').onclick=()=>{
      host.music.unlock();
      if(this.tab===3&&!this.incoming)join(game,this.coop?relay:drive);
      else game.enter(this.current());
    };
    $('crHelp').onclick=()=>this.dialog('crGuide','星時計工房の遊び方');
    $('crBack').onclick=()=>game.back();
    $('crDismiss').onclick=()=>$('crPopup').close();
    $('crAbort').onclick=()=>{$('crPopup').close();game.home()};
    $('crPopup').onclose=()=>{
      room?.resume();game.media.release();
      if(game.page==='Live')game.controls();
      if(game.page==='Intro')this.render();
    };
    reveal('crVibrate',!!navigator.vibrate);
    $('crPulse').onchange=e=>{
      album.edit(data=>{data.pulse=e.target.checked;return true});
      game.vibrate(20);
    };
    $('crTrail').onchange=e=>{
      album.edit(data=>{data.trail=e.target.checked;return true});
      game.host.run();
    };
    $('crArchive').onclick=()=>{
      const run=album.best(this.current());
      if(run)game.inspect(run,run.rows.length-1,'Intro');
    };
    $('crReview').onclick=()=>game.inspect(game.run,game.run.rows.length-1,'Result');
    $('crRetry').onclick=()=>game.enter(game.run.spec);
    $('crNext').onclick=()=>{
      const from=game.run.spec.id;
      const next=Array.from({length:12},(_,i)=>(i+1+from)%12).find(i=>!album.state.runs[i]?.won);
      this.sign=next??(from+1)%12;
      game.home();
    };
    $('crSend').onclick=()=>{
      const {run}=game;
      api.share({...result(run),seed:run.spec.seed,params:parameters(run.spec)});
    };
    $('crLeague').onclick=()=>{
      const {run}=game;
      if(run.spec.mode===drive&&run.spec.seed===month()&&!game.session&&run.spec.target==null)
        api.league({...result(run),limit:3600,proof:proof(run)});
      else put('crSaved','月が変わりました。新しい月例杯でご参加ください。');
    };
  }
  collection(){
    const {album}=this.game,{value,tier}=album.state;
    const list=$('crCollection');
    list.replaceChildren();
    for(let i=0;i<titles.length;i++){
      const b=item('button');
      const chip=item('i');
      chip.style.background='radial-gradient(circle at 32% 23%,white 4%,'+tints[i]+' 29%,#251635 66%,'+tints[i]+' 88%)';
      const condition=!i?'初期装備':i===4?'星を36個集める':awards[i]+'星座を完成';
      b.disabled=i>tier;
      b.append(chip,item('span',titles[i]),item('small',i<=tier?value.finish===i?'装備中':'装備':condition));
      mark(b,i===value.finish);
      b.onclick=()=>{
        album.edit(d=>{if(i>album.state.tier)return false;d.finish=i;return true});
        $('crPopup').close();
      };
      list.append(b);
    }
    list.append(item('p','工房の銀玉の見た目だけが変わります。'));
    this.dialog('crCollection','銀玉のコレクション');
  }
  dialog(key,title){
    put('crDialogName',title);
    for(const child of $('crContents').children)child.hidden=child.id!==key;
    if(!this.game.online)room?.pause();
    $('crPopup').showModal();$('crContents').scrollTop=0;
  }
  open(){
    const {api,album}=this.game;
    album.refresh();
    if(!this.prepared){
      this.prepared=true;
      this.incoming=request(api?.challenge());
      if(this.incoming)this.sign=this.incoming.id??0;
      else if(api?.roomInvite(drive)||api?.roomInvite(relay)){
        this.tab=3;this.coop=!!api.roomInvite(relay);
      }else{
        const requested=/^#clock=([0-9]|1[01])$/.exec(location.hash);
        this.sign=requested?+requested[1]:Math.max(0,album.state.runs.findIndex(r=>!r?.won));
        const trial=/^#clock=bench-([0-5])-([0-2])-([0-2])-([01])$/.exec(location.hash);
        if(trial){
          this.tab=2;
          $('crMachine').value=trial[1];$('crPlate').value=trial[2];$('crRate').value=trial[3];
          $('crDirection').value=trial[4]==='1'?'1':'-1';
        }else if(location.hash==='#clock=cup')this.tab=1;
        else if(/^#clock=(duel|relay)$/.test(location.hash)){
          this.tab=3;this.coop=location.hash==='#clock=relay';
        }
      }
    }
    $('crPulse').checked=album.state.value.pulse;
    $('crTrail').checked=album.state.value.trail!==false;
    this.render();
  }
  current(){
    if(this.incoming)return this.incoming;
    if(this.tab===0)return clockFace(this.sign);
    if(this.tab===2)return bench(value('crMachine'),value('crPlate'),value('crRate'),value('crDirection'));
    return cup(this.tab===3&&this.coop?relay:drive,month(),this.tab===3);
  }
  render(){
    if(this.game.page!=='Intro')return;
    const {tab,incoming,coop,sign}=this,{album}=this.game;
    const spec=this.current(),{runs,stars}=album.state;
    const online=tab===3&&!incoming;
    for(let i=0;i<4;i++)mark($('crTab'+i),tab===i);
    this.buttons.forEach((button,i)=>{
      const star=runs[i]?.stars||0;
      button.dataset.stars=star;
      button.lastChild.textContent=unit(star);
      button.setAttribute('aria-label',signs[i][0]+'　'+(star?'星'+star:'未達成'));
      mark(button,sign===i);
    });
    reveal('crChoices',!incoming);
    reveal('crSigns',!incoming&&tab===0);
    reveal('crRadio',online);reveal('crBench',!incoming&&tab===2);
    reveal('crInvited',!!incoming);
    mark($('crRace'),!coop);mark($('crRelay'),coop);
    const best=incoming||online?null:album.best(spec);
    if(incoming)put('crTarget','目標 '+points(incoming.target));
    put('crHeading','星時計工房');
    put('crBack','戻る');
    put('crTally','★'+stars+'/36');
    put('crName',spec.name+(spec.type==='star'?'　'+unit(best?.stars||0):''));
    put('crPaint',titles[album.state.value.finish]+'　変更');
    put('crNote',album.note);
    const stages=spec.boards.map(b=>machines[b.kind]).join(' → ');
    let intro,button;
    if(incoming){
      intro='同じ条件で挑戦。星座と月例杯の記録には入りません。';
      button='挑戦する';
    }else if(tab===0){
      intro=signs[sign][2];button='台を開く';
    }else if(tab===1){
      intro='日本時間で毎月交代。6球以内に全3段を突破。結果から月間リーグへ任意参加できます。';
      button=(spec.seed%100)+'月の杯に挑戦';
    }else if(tab===2){
      intro='1枚の皿で4球。遊び方で点線をオンにすると、軌道全体が見えます。星や順位の記録なし。';
      button='試運転を始める';
    }else{
      intro=coop?'2〜4人で6球を共有して交代。全員で3枚の皿を突破しましょう。':
        '2〜4人で同じ台を攻略します。全員の6球が終わるか、3段突破で得点を比較します。';
      button='通信室を開く';
    }
    put('crStory',intro);
    put('crGo',button);
    reveal('crArchive',!!best);
    put('crMark',online?'台は通信開始時に決定':stages);
    put('crDiagnostic',online?'2〜4人':best?'保存 '+points(best.score):spec.boards.length+'段 ・ '+(spec.boards.length+3)+'球');
    this.game.demo(spec);
  }
  results(run,record,change){
    const {album,session}=this.game;
    const {won,spec,score,stars,stock,rows,passes}=run;
    const training=spec.type==='bench',incoming=spec.target!=null;
    put('crHeading',spec.name);
    put('crTally','');
    put('crBack',session?'退出':'工房');
    put('crGrade',won?'突破！ '+unit(stars):passes+'段突破');
    put('crTotal',points(score));
    const difference=incoming?score-spec.target:record?score-record.score:0;
    const note=session?session.coop?'協力リレーの結果':'通信室で順位を確認':
      incoming?difference>0?'目標を'+points(difference)+'超えました！':difference?'目標まであと'+points(-difference):'挑戦状と同点':
      training?'試運転の記録です。':record?'前の保存 '+points(record.score)+'　'+(difference>0?'+':'')+difference+'点':'最初の挑戦';
    put('crRecord',note);
    const extra=rows.reduce((a,r)=>a+r.time,0);
    put('crBreakdown','突破 '+points(passes*600)+' ・ 速さ '+points(extra)+' ・ 残球 '+points(won?stock*300:0));
    put('crMark','全'+rows.length+'球 ・ 残り'+stock+'球');
    put('crDiagnostic',won?'全段突破':'最後の軌道を再生できます');
    put('crSaved',change||(!training&&!incoming&&!session?album.note:''));
    reveal('crSend',!session);
    reveal('crLeague',!incoming&&!session&&spec.mode===drive&&spec.seed===month());
    reveal('crContinue',!session);
    reveal('crNext',!incoming&&spec.type==='star'&&won);
  }
}
