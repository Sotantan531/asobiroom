import {el,add,button,two,slogan,note,pad,stars,delta,link} from './ui.js';
import {badge,marker} from './trial.js';
import {frame,at,film} from './recording.js';
import {career,cup,duet,sun,format,tour,port,clamp} from './port.js';
import {unpack,marks,cars,comparison} from './logbook.js';
import {tally} from './physics.js';

function goal(s){
  const {passed,clean,bull}=tally(s),size=s.spec.gates.length;
  if(!s.finish)return '制限は '+s.spec.limit+' 秒。直線に戻ったらハンドルから手を離してみよう。';
  if(passed<size){
    const i=s.rows.findIndex(v=>!v.inside);
    return (i+1)+'番で門の外。教習でひとつ前の門からやり直せます。';
  }
  if(s.walls)return '壁に近づいたら手前で切り返して、外壁への接触を減らそう。';
  if(clean<size)return (size-clean)+'回の接触。門に着く少し前にハンドルを戻そう。';
  if(!s.penalty&&s.stars<3)return '中心をあと'+(Math.ceil(size/2)-bull)+'回通ってゴールドを目指そう。';
  return 'タイヤがまっすぐになる時間を長くして、さらにタイムを縮めよう。';
}
const dateText=ms=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(ms);
export function invitation(s){
  return {label:s.spec.name,seed:s.spec.seed,mode:s.spec.mode,better:'low',unit:'ms',
    score:s.score,params:s.spec.code?{code:s.spec.code}:{}};
}
function poster(app,run){
  const img=app.view.photo();
  if(!img)return;
  import('./photo.js').then(({print})=>print(app,run,img)).catch(()=>app.say('画像を開けません。接続を確認してください。'));
}
export function showResults(app,run){
  const {state:s,spec,seat,school,visitor,log}=run;
  const {passed,bull}=tally(s);
  const card=app.page(spec.name,null,'report');
  app.view.paint(frame(s),{mode:'orbit',angle:.81,hint:false});
  const picture=app.view.photo();
  if(picture){
    picture.setAttribute('data-asobi-next-picture','');picture.hidden=true;
    app.panel.append(picture);
  }
  const recorded=s.finish&&!school&&!visitor;
  slogan(card,school||visitor?'練習　／　記録なし':seat?'通信スプリント　／　'+(seat.index+1)+'P':log?.improved?'自己ベスト　／　'+badge(s):badge(s));
  const display=add(card,'div','','port-result');
  add(display,'strong',s.finish?format(s.score):'未完走');
  add(display,'b',stars(s.stars),'medal');
  if(s.finish)add(card,'small','走行 '+format(s.ms)+'　＋　加算 '+format(s.penalty));
  const commands=two(card);
  if(!seat){
    button(commands,'もう一度',()=>app.retry(run),'go','portRetry');
    if(!school&&!visitor&&spec.mode===career&&s.stars>0&&spec.seed<tour.length){
      button(commands,'次のコース',()=>app.launchCard(port(career,spec.seed+1)),'','portNext');
    }else button(commands,'車庫へ',()=>app.home(),'','portExit');
  }else button(commands,'対戦室と順位',()=>app.lobby(),'go','portRoomResults');
  const stats=add(card,'div','','port-figures');
  for(const [name,value] of [['通過',passed+' / '+spec.gates.length],['中心',bull+'回'],['横滑り',(s.driftTicks/120).toFixed(1)+'秒']]){
    const piece=add(stats,'div');add(piece,'small',name);add(piece,'b',value);
  }
  if(recorded&&!log?.data&&!log?.repeat)note(card,'記録を更新できません。以前の保存内容を維持しました。');
  if(recorded&&log?.data){
    const best=comparison(app.book,spec);
    const prev=app.book.recent.slice(1).find(r=>r.mode===spec.mode&&r.seed===spec.seed&&r.code===spec.code);
    if(best)note(card,'ベスト '+format(best.score)+(log?.previous?'　従来比 '+delta(s.score-log.previous.score):'')+(prev?'　前回比 '+delta(s.score-prev.score):''));
  }
  if(run.goal&&s.finish)note(card,(s.score<=run.goal?'目標達成　':'目標まで ')+delta(s.score-run.goal));
  note(card,goal(s));
  const replay=two(card);
  button(replay,'走行を再生',()=>playback(app,run,()=>showResults(app,run)),'','portFilm');
  if(recorded)button(replay,'記念写真',()=>poster(app,run),'','portPhoto');
  const more=two(card);
  if(recorded)button(more,'挑戦状を送る',()=>app.api.share(invitation(s)),'subtle','portChallenge');
  if(recorded&&spec.mode===cup)button(more,'月間ランキング',()=>app.month(s),'subtle','portLeague');
  if(!seat&&s.rows.length){
    const d=add(card,'details');
    add(d,'summary','各ゲートのタイムと練習');
    splits(app,d,run);
  }
  const footer=two(card);
  if(!seat)button(footer,'コース選択',()=>app.depart(run),'subtle');
  if(!el('portExit'))button(footer,'車庫に戻る',()=>app.home(),'subtle','portExit');
}
function splits(app,box,run){
  for(const [i,row] of run.state.rows.entries()){
    const r=add(box,'div','','port-split');
    const shift=Math.abs(row.delta).toFixed(2);
    const d=(row.delta>0?'右':row.delta<0?'左':'')+shift+' m';
    const best=run.pb?.rows[i];
    const details=add(r,'div');
    add(details,'b',pad(i+1)+'　'+marker(row)+'　'+d);
    add(details,'small',format(row.total)+(best?'　'+delta(row.total-best.total):''));
    button(r,'練習',()=>app.start(run.spec,{school:true,gate:i}),'subtle','portGate'+i);
  }
}
export function playback(app,run,back){
  app.clear('projection');
  const {state:s,spec}=run;
  const source=run.frames||film(spec,s.controls);
  const previous=run.prior||null;
  app.view.open(spec);
  const lens=add(app.panel,'section','','lens');
  const head=add(lens,'div','','port-heading');
  button(head,'‹ 戻る',back,'subtle','portFilmBack');
  const meter=add(head,'strong');
  const score=add(head,'small');
  const seek=add(lens,'input');
  const end=source.length-1;
  seek.type='range';seek.min=0;seek.max=end;seek.value=0;seek.step='1';
  seek.id='portSeek';seek.setAttribute('aria-label','走行位置');
  const strip=add(lens,'div','','port-tools');
  let offset=0,rate=1,last=-1,running=!app.slow.matches,ghost=!!previous,show=0;
  const views=app.view.flat?['標準','広域','拡大','車両']:['追尾','上空','車載','横から'];
  const play=button(strip,'',()=>{
    if(offset>=end)offset=0;
    running=!running;last=-1;redraw();if(running)animate();
  },'go','portPlayFilm');
  const advance=n=>{running=false;offset=clamp(n,0,end);redraw();};
  button(strip,'−1',()=>advance(Math.ceil(offset)-1)).setAttribute('aria-label','1コマ戻る');
  button(strip,'＋1',()=>advance(Math.floor(offset)+1)).setAttribute('aria-label','1コマ送る');
  const speed=button(strip,'1×',()=>{
    rate=rate===1?.25:rate===.25?.5:rate===.5?2:1;
    speed.textContent=rate+'×';
  });
  const view=button(strip,views[show],()=>{
    show=(show+1)%4;view.textContent=views[show];redraw();
  },'','portAngle');
  if(previous){
    const cmp=button(strip,'比較中',()=>{
      ghost=!ghost;cmp.textContent=ghost?'比較中':'比較';cmp.setAttribute('aria-pressed',String(ghost));redraw();
    });
    cmp.setAttribute('aria-pressed','true');
  }
  if(s.finish&&!run.school&&!run.visitor)button(strip,'写真',()=>{
    advance(offset);poster(app,run);
  },'','portStill');
  seek.oninput=()=>advance(+seek.value);
  const marks=add(lens,'div','','port-tools marks');
  for(const [i,row] of s.rows.entries())
    button(marks,'門 '+(i+1),()=>advance(Math.ceil(row.tick/4)),row.clean?'':'caution');
  function redraw(){
    const f=at(source,offset);
    const g=ghost&&f.tick<=(previous?.at(-1)?.tick??-1)?at(previous,offset):null;
    app.view.paint(f,{mode:show===3?'orbit':'film',show,angle:1.31,hint:true,ghost:g,traces:app.book.traces});
    const m=(f.ms/1000).toFixed(3)+' 秒';
    if(meter.textContent!==m)meter.textContent=m;
    score.textContent=Math.round(f.speed*3.6)+' km/h';
    seek.value=String(Math.floor(offset));
    play.textContent=running?'停止':offset>=end?'最初から':'再生';
  }
  function animate(){
    app.animate(now=>{
      if(!running)return false;
      if(last!==-1)offset=clamp(offset+Math.max(0,now-last)*rate*.03,0,end);
      last=now;
      if(offset>=end)running=false;
      redraw();return running;
    });
  }
  redraw();if(running)animate();
}

export function history(app,all=false){
  const card=app.page('走行ノート');
  const data=app.book;
  const row=two(card);
  button(row,'直近の8本',()=>history(app,false),all?'':'chosen');
  button(row,'自己ベスト',()=>history(app,true),all?'chosen':'');
  note(card,'完走 '+data.starts+'回　／　★ '+marks(data)+' 個　／　'+cars[data.color][0]);
  const rows=all?Object.values(data.best).sort((a,b)=>b.at-a.at):data.recent;
  if(!rows.length)note(card,'まだ記録がありません。ツアーを完走すると、ここでその走りを再生できます。');
  for(const r of rows){
    const state=unpack(r);
    if(!state){note(card,'再現できない入力です。保存内容はそのまま残しています。');continue;}
    const spec=state.spec;
    const pb=comparison(data,spec);
    const prior=pb&&pb.controls!==state.controls?film(spec,pb.controls):null;
    link(card,spec.name+'　'+format(r.score),dateText(r.at)+'　'+stars(state.stars),
      ()=>playback(app,{state,spec,prior},()=>history(app,all)));
  }
}
