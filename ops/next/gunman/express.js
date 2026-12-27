import {vault,randomSeed} from '../core/vault.js';
import {isSave,defaults,route,stations,ticket,monthSeed,monthStation,storeRun} from './line.js';
import {director as createDirector} from './controls.js';
import {projection as project} from './motion.js';
import {contest} from './contest.js';

const markup='__TRAIN__';
const book=vault('gunman-express',defaults,isSave);
const num=n=>n.toLocaleString('ja-JP');
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const result=x=>ticket(x.seed,x.station,x.shots);
const el=(tag,cls,...kids)=>{
  const x=document.createElement(tag);if(cls)x.className=cls;x.append(...kids);return x;
};
const p=(t,cls)=>el('p',cls,t);
const over=t=>el('div','over',t);
const twins=(...nodes)=>el('div','twins',...nodes);
const title=t=>el('h2','',t);
const btn=(id,t,fn,style,sub)=>{
  const b=el('button',style,t);
  if(id)b.id=id;
  b.type='button';b.onclick=fn;
  if(sub)b.append(el('small','',sub));
  return b;
};

export async function train({clock,sound,muted,initAudio,changeMute,motion,close}){
  const api=window.AsobiNext;
  if(api?.game!=='gunman')throw Error('Game mismatch');
  const month=()=>api.jst(Date.now()).slice(0,7);
  const host=el('div');host.hidden=true;host.id='westernExpress';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=markup;
  const $=key=>root.getElementById(key);
  const css=el('link');css.rel='stylesheet';css.href=new URL('express.css',import.meta.url).href;
  const ready=new Promise((yes,no)=>{css.onload=yes;css.onerror=no;});
  root.append(css);document.body.append(host);
  try{await ready;}catch(e){host.remove();throw e;}
  const page=$('line'),panel=$('panel');
  let director,back,run,invite,selected=0,notice,tried=null,drill=false;
  const projection=project($('panorama'),s=>{
    $('quality').textContent=s;$('quality').ariaLabel='画質 '+s+'・タップで変更';
  },motion,()=>director?.idle());
  director=createDirector({$,api,clock,motion,projection,initAudio,sound});
  const duel=contest({api,director,projection,screen,home,$});
  function warn(text){
    clearTimeout(notice);
    $('warning').hidden=!text;$('warning').textContent=text||'';
    if(text)notice=setTimeout(()=>{$('warning').hidden=true;},4800);
  }
  function volume(){
    $('audio').textContent='音 '+(muted()?'OFF':'ON');
    $('audio').setAttribute('aria-pressed',String(muted()));
  }
  $('audio').onclick=()=>{changeMute();volume();};
  document.addEventListener('asobi:mix',volume);
  $('quality').onclick=()=>{
    const n=(projection.quality+1)%5;
    projection.set(selected,n);
    void book.change(d=>{d.quality=n;}).then(()=>warn(book.problem));
  };
  $('leave').onclick=()=>{if(!director.recording)back?.();};
  const state=(key,name,who,left)=>{
    page.dataset.page=key;
    $('location').textContent=name;
    $('location').focus({preventScroll:true});
    $('leave').textContent='‹ '+left;back=who;
    $('quality').disabled=false;volume();
  };
  function lounge(key,name,children,station=selected,who=home,left='駅に戻る'){
    director.reset();selected=station;
    state(key,name,who,left);
    $('lounge').hidden=false;$('range').hidden=true;
    panel.replaceChildren(...children);
    $('desk').scrollTop=0;
    projection.set(station);
    director.menu();warn(book.problem);
  }
  function screen(level,name,who,left='駅に戻る'){
    director.reset();selected=level;
    state('play',name,who,left);
    $('lounge').hidden=true;$('range').hidden=false;
    projection.set(level);
    $('quality').disabled=true;
    if(duel.online())$('leave').textContent='‹ 対戦室';
  }
  function exit(){
    director.reset();projection.release();
    clearTimeout(notice);host.hidden=true;
    api.closeRoom();
    close();
  }
  function home(){
    if(host.hidden)return;
    drill=false;
    const d=book.read();
    const stop=d.station;
    const total=d.stars.reduce((a,b)=>a+b,0);
    const starters=[over('西部鉄道　／　'+total+' ★ ・ 全18個'),
      title((stop+1)+'駅目　'+stations[stop][0]),
      p(stations[stop][1]+' 5回中3回命中で通過。'),
      btn('board','乗車する',()=>start('route',stop),'main','FIRE! で指定の印をタップ'),
      twins(btn('choose','6駅を選ぶ',()=>stationMenu(stop)),btn('archive','記録と再生',records)),
      twins(btn('month','月替わり戦',monthly,'action'),btn('match','早撃ち決闘',()=>duel.open(),'action')),
      btn('rangeGuide','フェイント練習',()=>practice(2),'','記録なし・動く的にも切替可')];
    if(d.partial.length){
      const recent=d.partial[0];
      starters.splice(2,0,btn('resume','続きから・'+stations[recent.station][0],()=>resume(recent),'action',
        (recent.shots.length+1)+'回目　'+num(result(recent).score)+' pt'));
    }
    lounge('menu','夕映え急行',starters,stop,exit,'決闘を選ぶ');
  }
  function stationMenu(i){
    const d=book.read(),list=el('div','stops');
    stations.forEach(([name],j)=>{
      const locked=j&&!d.stars[j-1];
      const b=btn('s'+j,(j+1)+'　'+name,()=>stationMenu(j),'',locked?'前駅を通過で開放':stars(d.stars[j]));
      b.disabled=!!locked;
      b.setAttribute('aria-pressed',String(i===j));
      list.append(b);
    });
    const best=d.best[i];
    lounge('stations','路線図',[
      over('夕映え急行　／　第'+(i+1)+'駅'),title(stations[i][0]),p(stations[i][1]),
      p('3回命中で星1つ、4回で2つ。全て命中し平均 '+stations[i][2]+' ms 以内なら星3つ。','muted'),
      list,btn('board','この駅で遊ぶ',()=>start('route',i),'main',best?'ベスト '+num(result(best).score)+' pt':'5回の射的に挑戦'),
      ...(best?[btn('old','自己ベストを再生',()=>replay(best,()=>stationMenu(i)))]:[])],i);
  }
  function practice(level){
    const link=el('a','','攻略ガイドへ');link.href='/dev/platform/features/guides/gunman/index.html';
    const swap=level===4;
    lounge('practice','射的場',[
      over('攻略練習　／　記録・XPなし'),title(swap?'印の移動を読む':'フェイントを見分ける'),
      p(swap?'鐘のあと約1秒ごとに印が隣の窓へ移動します。左端の次は右端、右端の次は左端です。':
        '「構えろ。」のときは印を覚えます。カラスや WAIT! が消えても、鐘と FIRE! まで待ちます。'),
      p('窓をタップするか、左から F・G・H を押します。','tip'),
      btn('train','5回試す',()=>start('training',level),'main'),
      btn('swap',swap?'フェイントを練習':'動く的を練習',()=>practice(swap?2:4)),link],level);
  }
  function monthly(){
    const ym=month(),station=monthStation(ym);
    lounge('month','月替わり戦',[
      over(ym+'　／　共通の5回・日本時間'),title(stations[station][0]),p(stations[station][1]),
      p('早く正確に撃つと最高1,000 pt。100 ms 未満は予測撃ちです。全員同じ順番で、何度でも挑戦できます。'),
      p('記録の登録は結果画面から。端末の性能や入力機器による差が残るカジュアル対戦です。','muted'),
      btn('race','月替わり戦を始める',()=>start('express',station,monthSeed(ym),ym),'main'),
      btn('hall','月間ランキング',()=>league())],station);
  }
  function league(x){
    api.league({mode:'express',label:'夕映え急行',unit:'pt',score:x?result(x).score:undefined,
      proof:x?.shots.map(s=>[s.ms,s.lane]),
      proofLabel:'5回の反応時間と押した窓から得点を照合します。履歴はサーバーに保存しません。'});
  }
  function invitation(){
    const entry=api.challenge('express');
    const {station,edition}=entry?.params||{};
    if(!entry||edition!==1||!Number.isInteger(station)||!stations[station]||entry.score<0||entry.score>5000){
      home();warn('挑戦状の条件を確認できませんでした。');return;
    }
    invite=entry;
    lounge('invite','挑戦状',[
      over('挑戦状　／　同じ配置で勝負'),title(stations[station][0]),
      p('目標 '+num(entry.score)+' pt','digits'),p(stations[station][1]),
      p('リンクの得点は送り主の自己申告です。通常の星や月間順位には影響しません。','muted'),
      btn('accept','同じ条件で挑む',()=>start('friendly',station,entry.seed),'main')],station);
  }
  function start(mode,station,seed=randomSeed(),ym=month()){
    const id=crypto.randomUUID();
    run={id,mode,seed,station,at:Date.now(),month:ym,shots:[]};
    drill=mode==='training';
    if(!drill)window.asobiActivity?.play('gunman');
    tried=null;
    aim();
  }
  function resume(record){
    run=structuredClone(record);drill=false;tried=null;aim();
  }
  function aim(){
    const {station,seed,shots}=run,i=shots.length;
    screen(station,(drill?'練習・':'')+stations[station][0],()=>drill?practice(station):home());
    $('progress').textContent=(i+1)+' / 5';
    $('score').textContent=drill?'攻略練習':num(result(run).score)+' pt';
    director.aim({plan:route(seed,station,i),onShot:land});
  }
  function land(shot,response){
    run.shots.push(shot);
    const record=structuredClone(run);
    const rec=result(record),done=record.shots.length===5;
    $('score').textContent=drill?rec.n+'回命中':num(rec.score)+' pt';
    const baseline=book.read().best[record.station];
    tried=record.mode==='route'&&baseline?result(baseline):null;
    if(!drill){
      book.change(d=>storeRun(d,record)).then(saved=>{
        if(!saved)warn(book.problem||'この記録は別の画面で進んでいます。変更しませんでした。');
      });
      if(done)api.finish({mode:record.mode==='route'?'station-'+record.station:record.mode,
        score:rec.score,unit:'pt',label:'夕映え急行・'+stations[record.station][0],won:rec.n>=3,
        highlight:rec.stars===3,id:record.id});
    }
    const after=()=>done?finale(record):aim();
    director.advance(done?'成績を見る':'次の窓へ',after);
  }
  function finale(x){
    const {mode,station:i,seed}=x,r=result(x);
    const normal=mode==='route',training=mode==='training';
    const replayIt=()=>replay(x,()=>finale(x));
    const stats=el('div','stats');
    for(const row of r.rows)stats.append(el('span',row.miss?'miss':'',el('b','',row.miss?'×':String(row.ms)),row.miss||'ms'));
    let banner=normal?(r.stars?i===5?'終点に到着！':'通過！　'+stars(r.stars):'もう一度、鐘を待とう'):
      training?'射的場での練習':mode==='express'?'月替わり戦':invite?.seed===seed?
        r.score>invite.score?'挑戦成功！':r.score===invite.score?'引き分け':'目標まで '+num(invite.score-r.score)+' pt':'挑戦状';
    const children=[
      over(stations[i][0]+'　／　'+banner),title(num(r.score)+' pt　'+r.n+'回命中'),stats,
      p(r.avg?'有効タイムの平均 '+r.avg+' ms':'合図のあと、窓の下に出る印にも注目。'),
    ];
    if(tried&&normal)children.push(p((r.score>tried.score?'自己ベスト更新！　＋':'前のベスト比　')+num(r.score-tried.score)+' pt','tip'));
    const retry=()=>start(mode,i,normal||training?randomSeed():seed,x.month);
    if(normal&&r.stars&&i<5)children.push(btn('travel','次の駅へ　'+stations[i+1][0],()=>start('route',i+1),'main'));
    if(mode==='express'&&x.month===month())children.push(btn('send','月間リーグを見る・参加',()=>league(x),'action'));
    if(mode==='express'&&x.month!==month())children.push(p('月が替わりました。この回は端末記録のみです。'));
    children.push(twins(btn('retry','もう一度',retry,'main'),btn('playback','再生・動画',replayIt)));
    if(training)children.push(btn('continue','練習の切替・ガイドへ',()=>practice(i)));
    else children.push(btn('sendLink','この5回の挑戦状を作る',()=>api.share({mode:'express',seed,score:r.score,unit:'pt',
      label:'夕映え急行・'+stations[i][0],params:{edition:1,station:i}})));
    lounge('result','乗車記録',children,i);
  }
  function records(){
    const {partial,history}=book.read();
    const children=[over('端末の記録　／　最近の10件'),title('乗車日誌')];
    if(partial.length)children.push(p('プレイ中・5件まで'));
    for(const x of [...partial,...history]){
      const r=result(x),done=x.shots.length===5;
      const name={route:'沿線',friendly:'挑戦状',express:'月替わり'}[x.mode];
      children.push(btn('',(done?'再生':'続きから')+'　'+stations[x.station][0]+'　'+num(r.score)+' pt',
        ()=>done?replay(x,records):resume(x),'record',name+'　'+api.jst(x.at)+'　'+x.shots.length+'回中'+r.n+'回命中'));
    }
    if(!partial.length&&!history.length)children.push(p('1回撃つとここから再開できます。5回遊ぶと好きな場面を再生できます。'));
    lounge('records','乗車日誌',children);
  }
  function replay(x,prev){
    screen(x.station,stations[x.station][0],prev,'記録に戻る');
    const acts=$('takes');
    acts.replaceChildren();
    const select=i=>{
      for(const [j,y] of [...acts.children].entries())y.setAttribute('aria-pressed',String(i===j));
      director.replay(x,i);
    };
    const r=result(x),best=r.rows.reduce((a,e,i)=>e.points>r.rows[a].points?i:a,0);
    for(let i=0;i<5;i++)acts.append(btn('',(i+1)+'',()=>select(i)));
    select(best);
  }
  return {
    open(path){
      host.hidden=false;
      projection.set(book.read().station,book.read().quality);
      if(path==='#study-feint')practice(2);
      else if(path==='#study-switch')practice(4);
      else if(path.startsWith('#ch='))invitation();
      else{
        home();
        if(path==='match'||api.roomInvite('quickdraw'))duel.open();
      }
    },
    visible:()=>!host.hidden,
    online:duel.online,
    active:()=>!host.hidden&&page.dataset.page==='play'
  };
}
