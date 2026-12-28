import {panel,el,button} from './sheet.js';

const readKey='asobiroom:next:league:v1';
function identity() {
  try {
    const current=localStorage.getItem(readKey);
    if(current!==null)return /^[a-f0-9]{32}$/.test(current)?current:null;
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(readKey,id);
    return id;
  }catch{return null;}
}
const fmt=n=>n.toLocaleString('ja-JP');

// Submission sends only this game's selected inputs, never the full save.
export function proofNotice(game) {
  const what={
    'choice-ten':'回答した番号',
    'dobon-quiz':'回答した番号',
    'five-bomber':'回答番号と、切符や車掌の助けを使ったかどうか',
    'sky-stack':'各階を置いたタイミングと集中の使用状況',
    'steel-ball':'3台の操作時刻、鉄球の位置や速度、停止状況',
    'croon':'各台で球を放したタイミング'
  };
  const input=Object.hasOwn(what,game)?what[game]:'この回の操作や判定の記録';
  return input+'を得点の照合に使用します。照合用の履歴はサーバーに保存しません。';
}
export function open(options,api) {
  const {mode,unit,label,score}=options;
  const {body,dlg,log}=panel(label,'月間リーグ　／　自己申告・日本時間');
  const token=identity();
  if(!token) {
    log.textContent='この端末では参加情報を保存できません。記録を確認してください。';
    return;
  }
  const session=new AbortController();
  let last=false,seq=0;
  const fmtScore=n=>options.format?options.format(n):fmt(n)+' '+(unit||'pt');
  const draw=(parent,rows,mine)=>{
    const list=el('ol',null,parent);
    for(const p of rows) {
      const self=mine?.id===p.id;
      const li=el('li',null,list,self?'me':'');
      el('b',fmt(p.rank)+'位',li);
      el('span',self?'あなた':'選手 '+String(p.id).padStart(3,'0'),li);
      el('b',fmtScore(p.score),li);
    }
  };
  async function load(action='view'){
    const id=++seq;
    log.textContent='集計を確認中…';
    for(const b of body.querySelectorAll('button'))b.disabled=true;
    try {
      const res=await fetch('/dev/platform/next/league',{method:'POST',headers:{'Content-Type':'application/json'},
        signal:session.signal,body:JSON.stringify({token,game:api.game,mode,action,last,
          score:action==='submit'?score:undefined,
          proof:action==='submit'?options.proof:undefined})});
      if(id!==seq||session.signal.aborted)return;
      if(!res.ok)throw Error(String(res.status));
      const data=await res.json();
      if(id!==seq||session.signal.aborted)return;
      const {period,mine,top,total,improved}=data;
      body.replaceChildren();
      log.textContent='';
      if(action==='submit')log.textContent=improved?'記録を更新しました。':'登録済みのベストを維持しました。';
      if(action==='withdraw')log.textContent='今表示している月の記録を取り消しました。';
      const tabs=el('div',null,body,'row');
      for(const [flag,text] of [[false,'今月'],[true,'先月']]){
        const b=button(tabs,text,()=>{last=flag;load();},last===flag?'primary':'');
        b.setAttribute('aria-pressed',String(last===flag));
      }
      el('small',period.replace('-','年')+'月　'+fmt(total)+'人参加',body);
      if(mine){
        el('strong',fmt(mine.rank)+' 位',body,'score');
        el('p','上位 '+Math.ceil(1000*mine.rank/total)/10+'%　確認できた最高 '+fmt(mine.best)+'位',body);
        if(mine.goal!==null)el('p',mine.tieOnly?
          '上の記録に並ぶには、あと '+fmtScore(mine.goal-1):'一つ上の記録を超えるまで、あと '+fmtScore(mine.goal),body);
        if(total>5){el('small','あなたの前後',body);draw(body,mine.nearby,mine);}
      }
      if(!last&&Number.isSafeInteger(score)) {
        el('p','今回の記録　'+fmtScore(score),body);
        el('small','登録すると順位と得点、今月だけの選手番号がDEV参加者に表示されます。',body);
        if(options.proof)el('small',options.proofLabel||proofNotice(api.game),body);
        const row=el('div',null,body,'row');
        button(row,mine?'今回の記録で更新':'この得点で参加する',()=>load('submit'),'primary');
      }
      if(top.length){
        el('small','上位 '+top.length+'人',body);
        draw(body,top,mine);
      }else el('p','まだ登録された記録がありません。',body);
      el('small','日本時間の月ごとに1端末1ベスト。順位は同点を同順位として数えます。自己申告のため、公式記録やXPには加算されません。月末から32日後に集計を削除します。',body);
      const commands=el('div',null,body,'row');
      button(commands,'再読込',()=>load());
      if(mine)button(commands,'この月の参加を取り消す',()=>{
        commands.replaceChildren();
        button(commands,'取り消しを確定',()=>load('withdraw'));
        button(commands,'戻る',()=>load());
      });
    }catch(e){
      if(id!==seq||session.signal.aborted)return;
      log.textContent=e.message==='422'?'種目または得点を確認してください。':'通信できませんでした。再読込で登録状態を確認できます。';
      for(const b of body.querySelectorAll('button'))b.disabled=false;
      if(!body.childElementCount)button(body,'再読込',()=>load());
    }
  }
  dlg.addEventListener('close',()=>session.abort(),{once:true});
  load();
}
