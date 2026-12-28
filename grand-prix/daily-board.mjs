import {events} from './rules.mjs';
import {sport} from './sport-shared.mjs';
import {client} from './daily-sync.mjs';
import {el,button} from './venue.mjs';

const invalid=error=>['409','422','400'].includes(error.message);
function control(label,id){
  const node=button(label,null);
  node.id=id;
  return node;
}
function terms(id){
  if(sport(id))return '操作を1回ずつ送信し、競技サーバーで物理と得点を再計算します。';
  if(id==='darts')return '3投の位置と速度から着弾と得点を再計算します。';
  if(id==='crystal-pop')return '5手の交換と連鎖を初期盤面から再計算します。';
  if(id==='otoshidama-gacha')return '選んだポチ袋から抽選結果を再計算します。';
  return '時間は端末申告です。受付からの経過時間と数値の範囲を確認します。';
}
function policy(){
  const text=el('details');
  text.append(el('summary','送信する内容と保存期間'),
    el('p','エントリーした1回だけ、日替わりの匿名ID、競技の入力・記録を送信します。名前やプロフィールを使わず、この端末の最高記録だけを公開します。記録と入力は日本時間の0時にサーバーから削除します。'),
    el('p','操作の途中で通信が切れた場合、弓道・ボウリング・ビリヤードは当日中に同じタブから続けられます。ほかの種目は結果を再送できます。'));
  return text;
}
function rankings(results,id,{top,count,own}){
  const format=events[id].format;
  if(!Array.isArray(top)||!Number.isSafeInteger(count))throw Error();
  results.replaceChildren(el('p','記録のある端末　'+count+'台'));
  if(own){
    const row=el('div','','day-own');
    row.append(el('strong','あなた　'+(own.rank?own.rank+'位':'100位圏外')+'　'+format(own.score)));
    if(own.rank&&count>=10)row.append(el('small','上位 '+Math.ceil(100*own.rank/count)+'%'));
    if(own.next!=null)row.append(el('small','ひとつ上の記録　'+format(own.next)));
    results.append(row);
  }
  if(!count)results.append(el('p','まだ記録はありません。'));
  for(const row of top){
    const result=el('div','','day-place');
    result.append(el('span',row.rank+'位'),el('strong',format(row.score)));
    results.append(result);
  }
}

// Acknowledgement may arrive during a roll. The frame can finish the
// animation, but cannot advance to another shot until the receipt arrives.
// The dialog belongs to the full-screen container, never the inert foyer.
function failed(error,durable){
  const dialog=el('dialog');
  dialog.id='dailyRecovery';
  dialog.setAttribute('aria-labelledby','dailyRecoveryTitle');
  const title=el('h2',invalid(error)?'大会の記録を確認できません':'通信が途切れました');
  title.id='dailyRecoveryTitle';
  dialog.append(title,el('p',invalid(error)?
    '受付終了、別のタブでの挑戦、または競技条件の不一致により、今回の操作を送れません。':
    '今の操作が届いたか確認できません。同じ操作を再送しても2回分にはなりません。'));
  if(!durable)dialog.append(el('p','この画面を再読み込みすると続きから遊べない可能性があります。'));
  const options=[['local','端末の記録だけで続ける'],['pause','中断して大会に戻る']];
  if(!invalid(error))options.unshift(['again','同じ操作を再送']);
  for(const [value,label] of options){
    const item=button(label,()=>dialog.close(value));
    item.value=value;
    dialog.append(item);
  }
  (document.fullscreenElement||document.body).append(dialog);
  return new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue||'pause');};
    dialog.showModal();
  });
}

export function mountBoard({slot,day,id,seed,practice,pocket,update,automatic,start,interrupt}){
  const entry=control('匿名でエントリー','dailyEnter'),refresh=control('ランキングを見る','dailyRefresh');
  const retry=control('結果を再送する','dailyRetry'),cancel=control('送信を取り消す','dailyCancel');
  const resume=control('中断した挑戦を確認','dailyResume');
  const actions=el('div','','daily-actions');
  actions.append(entry,resume,retry,cancel,refresh);
  const status=el('p');status.id='dailyNotice';status.setAttribute('aria-live','polite');
  const results=el('div');results.id='dailyResults';
  slot.className='daily-card';
  const headline=el('h3','本日のオンライン順位');
  headline.append(el('small','任意参加 ・ カジュアル'));
  slot.append(headline,el('small','日替わりの匿名IDで参加。'+terms(id)),policy(),actions,status,results);
  const api=client(day,id);
  let ticket,pending=automatic||api.pending,active=api.active,busy=false,prior=[];
  function sync(){
    practice.disabled=pocket.disabled=!!ticket||busy;
    entry.hidden=!!ticket||!!pending||!!active||practice.checked||api.protectedSave;
    resume.hidden=!active||practice.checked||api.protectedSave;
    retry.hidden=!pending||api.protectedSave;
    cancel.hidden=!pending&&!ticket&&!active||api.protectedSave;
    cancel.textContent=pending?'再送をやめる':active?'挑戦を取り消す':'エントリーを取り消す';
    entry.disabled=resume.disabled=retry.disabled=cancel.disabled=refresh.disabled=busy;
    update(busy);
  }
  function forget(){
    api.discard();
    ticket=pending=active=null;
    prior=[];
  }
  async function run(job){
    if(busy)return;
    busy=true;
    status.textContent='通信中…';
    sync();
    try{await job();}
    catch(error){
      if(!slot.isConnected)return;
      if(invalid(error)){
        status.textContent='日付や受付状況が変わったか、条件が一致しません。再読み込みして確認してください。';
      }else if(error.message==='install'){
        status.textContent='匿名IDを確認できません。端末内の大会を利用できます。';
      }else if(error.message==='429'){
        status.textContent='少し待ってからもう一度お試しください。';
      }else status.textContent=pending?
        '送信を確認できませんでした。本日中は同じ結果を再送できます。':
        active?'操作を確認できませんでした。通信が戻ったら再度お試しください。':
        '接続できませんでした。端末内の大会は引き続き遊べます。';
    }finally{
      busy=false;
      if(slot.isConnected)sync();
    }
  }
  function focusStart(message){
    if(!location.hash)try{history.replaceState(history.state,'','#daily');}catch{}
    if(!api.durable)message+=' この画面内でのみ再開できます。';
    status.textContent=message;
    start.scrollIntoView({block:'center'});
  }
  entry.onclick=()=>run(async()=>{
    const result=await api.begin(Number(pocket.value));
    if(!slot.isConnected)return;
    if(result.seed!==seed)throw Error('409');
    ticket=result.ticket;
    if(sport(id))api.keep(ticket);
    focusStart('エントリーしました。今回の有効な結果を匿名で公開します。');
  });
  resume.onclick=()=>run(async()=>{
    const rows=await api.recover(active);
    if(!slot.isConnected)return;
    ticket=active.ticket;
    active=null;
    prior=rows;
    api.keep(ticket);
    focusStart(rows.length+'回分の操作を確認しました。続きから挑戦できます。');
  });
  refresh.onclick=()=>run(async()=>{
    const result=await api.board();
    if(!slot.isConnected)return;
    rankings(results,id,result);
    status.textContent='上位10件まで表示。同じ記録は同順位です。';
  });
  cancel.onclick=()=>{
    if(busy)return;
    if((pending||active||prior.length)&&!confirm('未送信の記録や途中の挑戦を取り消しますか？　この端末の成績はそのまま残ります。'))return;
    forget();
    sync();
    status.textContent='端末内の大会を遊べます。';
  };
  retry.onclick=()=>run(async()=>{
    const result=await api.submit(pending);
    if(!slot.isConnected)return;
    rankings(results,id,result);
    forget();
    status.textContent='記録を確認しました。端末ごとに最高記録を1件掲載します。';
    status.scrollIntoView({block:'nearest'});
  });
  practice.addEventListener('change',sync);
  if(api.protectedSave)status.textContent='未送信のデータを保護するため、端末内の大会のみ利用できます。';
  else if(pending)status.textContent='未確認の記録があります。再送できるのは本日中です。';
  else if(active)status.textContent='本日のオンライン挑戦を中断しています。確認すると続きから遊べます。';
  if(automatic&&!api.protectedSave)retry.onclick();
  else sync();

  async function commit(index,move){
    if(!ticket||!slot.isConnected)return;
    const waiting={index,move};
    api.keep(ticket,waiting);
    while(ticket&&slot.isConnected){
      try{
        const result=await api.send(ticket,waiting);
        if(!slot.isConnected)return;
        api.keep(ticket);
        return result;
      }catch(error){
        if(!slot.isConnected)return;
        const action=await failed(error,api.durable);
        if(!slot.isConnected)return;
        if(action==='again')continue;
        if(action==='local'){
          forget();
          return {issue:'この端末だけに記録します。'};
        }
        interrupt();
        return;
      }
    }
  }
  return {
    get label(){return busy?'通信中…':ticket?(prior.length?'再開して記録を公開':'挑戦して記録を公開'):'';},
    get entered(){return !!ticket;},
    ready:()=>!busy,
    sport(){return ticket?{online:true,prior,commit}:null;},
    finish(score,moves){
      if(!ticket)return;
      if(score===null){forget();return;}
      return api.result(ticket,score,moves);
    }
  };
}
