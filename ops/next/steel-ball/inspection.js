import {dies} from './coupling.js';
import {$,put,item,reveal} from '../../labs/arcade/hall.js';
import {month,target} from './gauge.js';
import {challenge,digits,stars,alloys,stations} from './order.js';
import {time} from './panel.js';

function verdict({k,outcome,row}){
  if(outcome.win)return '完成 600 ＋ 中心 '+outcome.centreBonus+' ＋ 時間 '+outcome.timeBonus+'点';
  const [c,b,,p,status,t,x,z]=row;
  if(status===2)return '8秒で回収。山の前で閉じて、山を越えたら開こう。';
  if(!c||c>206)return '金の印を過ぎる前に閉じよう。205〜206刻が目安。';
  if(c<205)return 'もう少し待ってから閉じよう。205〜206刻が目安。';
  if(!b||!t)return '山を越えたら「開く」。水色の印の前後で調整しよう。';
  const d=target(k,p,t);
  const dx=x-d.x*1000,dz=z-d.z*1000;
  return Math.max(Math.abs(dx),Math.abs(dz))<100?'縁をかすめました。開く時刻を1刻ずらしてみよう。':
    Math.abs(dx)>Math.abs(dz)?'球が'+(dx<0?'左':'右')+'寄り。始点か左右差を調整しよう。':
    dz<0?'球が奥に落ちました。遅く開くと手前を狙えます。':
    '球が手前に落ちました。早く開くと奥を狙えます。';
}
function number(label,value){
  const el=item('span',value);
  el.prepend(item('small',label));return el;
}
export function inspectButtons(app){
  $('smAgain').onclick=()=>{
    const {run}=app;
    if(app.invalid){app.prepare();return}
    if(!run.done){app.prepare();return}
    if(['line','pair'].includes(run.spec.type)){app.adjust();return}
    if(run.spec.type==='month'){app.begin(run.spec);return}
    app.home();
  };
  $('smNext').onclick=()=>{
    const {spec}=app.run;
    if(spec.type==='pair'){app.shop.pair=(spec.pair+1)%dies.length;app.shop.tab=4}
    else app.shop.line=(spec.k+1)%stations.length;
    app.home();
  };
  $('smReview').onclick=()=>app.study(app.run,app.run.items.length-1,false);
  $('smLeague').onclick=()=>app.shop.league();
  $('smSend').onclick=()=>app.api.share(challenge(app.run));
  $('smPhoto').onclick=()=>app.media.preview();
}
export function invalid(app){
  app.invalid=true;
  app.set('Result');
  put('smLeave','中止');
  put('smGrade','再計測');
  put('smTotal','—');
  put('smReport','投球を確認できません。記録を登録せず、この台の調整に戻ります。');
  put('smChange','');
  $('smNumbers').replaceChildren();
  for(const id of ['smTable','smReview','smPublish','smNext'])reveal(id,false);
  reveal('smAgain',true);put('smAgain','調整へ');
}
export function result(app,prior,newTier,saved,message=''){
  const {run,register,save}=app;
  const {spec,done,score,items}=run;
  const {player,k,outcome,row}=items.at(-1);
  const line=spec.type==='line',monthly=spec.type==='month',local=spec.type==='club',online=!!save?.seat;
  const linked=spec.type==='pair';
  const target=spec.target!=null;
  const best=register.best(spec);
  put('smHeading',done?line?stations[k][0]:spec.name:
    local?(player+1)+'P ・ '+stations[k][0]:stations[k][0]);
  put('smBadge',linked?stars(run.seal):line?stars(outcome.stars):run.rows.length+' / '+run.total);
  put('smLeave',online?'退出':'工場');
  reveal('smLeave',!online||done);
  put('smType',linked?'連動 ・ A':local?'1台で交代':online?'自己申告戦':target?'挑戦状':line?'検査票':'月例検定');
  put('smMark',linked?run.hits+' / 2台完成':outcome.win?'完成':'回収');
  put('smClock','最終 '+(linked?Math.max(...items.map(i=>i.row[8])):row[8])+'刻');
  const grade=linked?run.seal===3?'両台精密！':run.seal?'連動成功':'もう一工夫':done&&!line?local?'交代戦の結果':run.hits+' / 3 台完成':
    outcome.win?outcome.stars===3?'精密仕上げ！':'鋳造成功':row[4]===2?'時間切れ':'枠の外';
  put('smGrade',grade);
  put('smTotal',local?done?'':digits(run.list[player].score)+'点':digits(score)+'点');
  const table=$('smTable');
  reveal('smTable',local&&done);
  table.replaceChildren();
  if(local&&done){
    for(const p of run.list.slice().sort((a,b)=>a.rank-b.rank)){
      const el=item('span',p.rank+'位　'+(p.index+1)+'P　'+digits(p.score)+'点');
      el.dataset.place=p.rank;table.append(el);
    }
  }
  const numbers=$('smNumbers');
  if(linked){
    numbers.replaceChildren(...items.map(({k,outcome},i)=>number(
      (i?'B ':'A ')+stations[k][0]+' ・ '+(outcome.distance??'—')+' mm',outcome.score+'点')));
  }else if(done&&!line&&!local){
    numbers.replaceChildren(...items.map(({k,outcome})=>number(stations[k][0],outcome.score+'点')));
  }else if(local&&done)numbers.replaceChildren();
  else numbers.replaceChildren(number('中心との差',outcome.distance==null?'—':outcome.distance+' mm'),
    number('時間',time(row[8])),line?number('着地',row[5]?row[5]+'刻':'—'):number('今回',outcome.score+'点'));
  let report=verdict(items.at(-1));
  if(linked){
    const [first,second]=items;
    const miss=first.outcome.win?second:first;
    report=run.seal?'両方に入りました。★は2台の少ない方です。':
      (miss===first?'A':'B')+'　'+verdict(miss);
  }
  if(done&&local)report='「再生」で全員の投球を選べます。同点は同じ順位です。';
  if(done&&online)report='自己申告制。到達時刻、金型の位置、採点の整合を確認します。';
  if(done&&monthly)report='3台の合計点です。自己申告制で時刻、位置、得点を確認します。';
  if(!done&&local)report=(player+1)+'Pの今回の得点は'+outcome.score+'点。次は'+(run.player+1)+'Pの番です。';
  put('smReport',report);
  let note='';
  if(target&&done){
    const delta=score-spec.target;
    note=delta===0?'目標と同点！':delta>0?'目標を'+digits(delta)+'点超えました。':'あと'+digits(-delta)+'点で同点。';
  }else if(online)note=save.rank||'';
  else if(!local&&done){
    if(newTier!=null)note=alloys[newTier][0]+'の仕上げを獲得。';
    else if(register.note)note=register.note;
    else if(best){
      const delta=prior?score-prior.score:0;
      note=(saved&&prior?'更新　':'')+'保存 '+digits(best.score)+'点'+(prior?'　前の保存比 '+(delta>0?'+':'')+digits(delta)+'点':'');
    }
  }
  if(save?.unsaved&&!done)note='このタブを閉じると途中経過は残りません。';
  if(register.note&&!target&&!online&&!local&&done)note=register.note;
  put('smChange',message||note);
  reveal('smPublish',done);reveal('smPhoto',done&&!!app.media.photo);
  reveal('smReview',!local||done);
  reveal('smNext',(line||linked)&&!target&&done);
  put('smNext',linked?'次の組':'次の台');
  reveal('smAgain',!(online&&done));
  reveal('smSend',!!app.api&&done&&!target&&(line||linked||monthly)&&!online);
  reveal('smLeague',!!app.api&&!target&&monthly&&!online&&done&&month()===spec.seed);
  put('smAgain',!done?(local?(run.player+1)+'Pへ':'次の台'):line||linked?'再調整':monthly?'もう一度':'工場へ');
}
