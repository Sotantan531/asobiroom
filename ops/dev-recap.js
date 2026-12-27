// Retain only the most recent numeric primary metric per profile/game on this
// device. No targets, game inputs, user names or previous-session XP are inferred.
(() => {
  const player=window.asobiPlayer, ledger=window.asobiProgress;
  if(!player || !ledger || !location.pathname.match(/^\/(?:dev\/refresh\/|kyudo\.html)/))return;
  const sessions=new Map();
  const complete=m=>m.current>=m.target;
  function before(id){
    const me=player.get();
    return {owner:me.id,xp:me.xp,level:me.level,
      completed:new Set(player.missions().filter(complete).map(m=>m.id)),
      badges:new Set(Object.keys(me.journey.earned)),
      best:me.journey.best[id+'.'+ledger.records[id]?.[0]]};
  }
  const record=player.record,report=player.result;
  player.record=function(id,action='start',...rest){
    if(action==='start' && Object.hasOwn(player.GAMES,id))sessions.set(id,before(id));
    return record.call(this,id,action,...rest);
  };
  player.result=function(id,facts){
    const [field]=ledger.records[id]||[], n=facts?.[field];
    const current=sessions.get(id);
    if(current && Number.isSafeInteger(n) && n>=0 && n<=1e9 && current.owner===player.get().id){
      const key='asobiroom.dev.previous.v1.'+current.owner+'.'+id;
      current.value=n;
      if(current.prior===undefined){
        current.prior=null;
        try{
          const prior=JSON.parse(localStorage.getItem(key)??'null');
          if(Number.isSafeInteger(prior)&&prior>=0 && prior<=1e9)current.prior=prior;
        }catch{}
      }
      try{localStorage.setItem(key,JSON.stringify(n));}catch{}
    }
    return report.call(this,id,facts);
  };
  let modal;
  window.devRoundDetails=(slug)=>{
    const id=slug==='sector-01'?'sector-09':slug;
    const me=player.get(),g=player.GAMES[id];
    if(!g||me.loggedOut||modal?.open)return;
    const session=sessions.get(id);
    const current=session?.owner===me.id?session:null;
    const host=document.createElement('div');
    document.body.append(host);
    const root=host.attachShadow({mode:'open'});
    const add=(parent,tag,value,cls)=>{
      const el=document.createElement(tag);
      if(value!==undefined)el.textContent=value;
      if(cls)el.className=cls;
      parent.append(el);
      return el;
    };
    add(root,'style',`
      dialog{background:#102338;color:#f1f8ff;font:15px/1.6 system-ui,sans-serif;width:min(92vw,460px);max-height:88dvh;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;border:1px solid #54738c;border-radius:18px;padding:16px;text-align:left}
      dialog::backdrop{background:#021021bb}header,section{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:8px}section{margin-block:14px}
      small{font-size:13px;color:#bed2e2}h2{font-size:20px;margin:8px 0 2px}h3{font-size:14px;margin:18px 0 4px;color:#9ce6cf}
      p{margin:4px 0;overflow-wrap:anywhere}b{font-size:1.25em}
      button,a{font:600 14px system-ui;background:#21405e;color:#f1f8ff;border:1px solid #527191;border-radius:9px;padding:10px 14px;min-height:44px;box-sizing:border-box;cursor:pointer}
      a{display:block;text-decoration:none;margin-top:8px}progress{width:100%;height:12px;accent-color:#5ee1c3}
      .new{color:#ffe28c}@media(prefers-reduced-motion:no-preference){.new{animation:show .32s ease-out}@keyframes show{from{transform:translateY(4px);opacity:.5}}}`);
    const dialog=modal=add(root,'dialog');
    dialog.setAttribute('aria-label','プレイ記録');
    const top=add(dialog,'header');
    add(top,'small','ASOBIROOM　/　プレイ記録');
    add(top,'button','閉じる').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{host.remove();modal=null;},{once:true});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    add(dialog,'h2',g.name);
    const status=add(dialog,'section');
    add(status,'b','レベル '+me.level);
    if(current){
      const xp=me.xp-current.xp;
      if(xp>=0)add(status,'strong','今回 +'+xp+' XP',me.level>current.level?'new':'');
      if(me.level>current.level)add(status,'strong','レベルアップ！','new');
    }
    const bar=add(status,'progress');
    bar.max=me.nextLevelXp-me.currentLevelXp;
    bar.value=me.xp-me.currentLevelXp;
    bar.setAttribute('aria-label','次のレベルまで');
    add(status,'small',me.xp+' XP　次のレベルまで '+(me.nextLevelXp-me.xp)+' XP');
    const best=ledger.bestLabel(me.journey,id);
    if(best){
      const [field,label,unit]=ledger.records[id];
      const score=current?.value;
      const isBest=score!==undefined && current.best!==undefined && score>current.best;
      add(dialog,'h3',isBest?'自己ベスト更新':'自己ベスト',isBest?'new':'');
      add(dialog,'b',best);
      if(score!==undefined && !['difficulty','cpu'].includes(field)){
        const delta=n=>{const d=(score-n)*(field==='precision'?-1:1);return (d>0?'+':'')+d+unit;};
        const text=[];
        if(score!==me.journey.best[id+'.'+field])text.push('今回の'+label+' '+(field==='precision'?1000-score:score)+unit);
        if(current.prior!==null)text.push('前回比 '+delta(current.prior));
        if(current.best!==undefined)text.push('過去最高比 '+delta(current.best));
        if(text.length)add(dialog,'p',text.join('　'));
        if(current.prior!==null)add(dialog,'small','前回比はこの端末の直前の対象プレイと比較します。');
      }
    }
    const badges=player.achievements();
    if(current){
      const unlocked=badges.filter(b=>b.earned&&!current.badges.has(b.id));
      const done=player.missions().filter(m=>complete(m)&&!current.completed.has(m.id));
      if(unlocked.length||done.length)add(dialog,'h3','今回の達成');
      for(const badge of unlocked)add(dialog,'p',badge.rarity+'　'+badge.title,'new');
      for(const m of done)add(dialog,'p','ミッション　'+m.title);
    }
    const goal=badges.find(b=>!b.earned && !b.hidden && b.game===id);
    if(goal){
      add(dialog,'h3','次の目標');
      // Timing and difficulty values are normalized internally. Show the
      // actual goal in the game's own units instead of a normalized score.
      const shown=goal.target>1 && !['new-year-jump','gunman','sector-09','sector-02'].includes(id);
      add(dialog,'p',goal.hint+(shown?'　'+goal.current+' / '+goal.target:''));
    }
    add(dialog,'a','攻略ガイドとプレイ動画 →').href='/dev/platform/features/guides/'+slug+'/';
    add(dialog,'a','実績・ミッションと報酬 →').href='/dev/home-library/#journey';
    dialog.showModal();
  };
})();
