export function tag(kind,cls,text){
  const node=document.createElement(kind);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
export function button(text,click){
  const node=tag('button','',text);
  node.type='button';
  node.addEventListener('click',click);
  return node;
}
export function select(text,values,current){
  const input=tag('select');
  input.setAttribute('aria-label',text);
  for(const [key,label] of Object.entries(values))input.add(new Option(label,key,false,key===current));
  return input;
}
export function check(text,on){
  const row=tag('label','lr-check'),box=tag('input');
  box.type='checkbox';
  box.checked=on;
  row.append(box,tag('span','',text));
  return {row,box};
}
export const scopes={off:'非公開',friends:'フレンドのみ',dev:'DEV全員'};
export function decorate(avatar,who,p){
  if(!p.outfit)return;
  const ledger=window.asobiProgress?.items;
  if(!Array.isArray(ledger))return;
  const outfit={},earned={};
  for(const item of ledger){
    if(p.outfit[item.slot]!==item.id)continue;
    outfit[item.slot]=item.id;
    earned[item.award]=1;
    if(item.slot==='title')who.append(tag('small','lr-title',item.name));
  }
  avatar.classList.add('arcade-rank-avatar','lr-avatar');
  window.asobiPlayer?.applyIcon?.(avatar,{journey:{outfit,earned}});
  if(outfit.color)who.dataset.ink=outfit.color;
  if(outfit.background)avatar.dataset.scene=outfit.background;
  if(outfit.effect)avatar.dataset.effect=outfit.effect;
}
// Interactions belong to a single signed-in lounge. A late response must
// not populate another profile, an unmounted panel, or a reconnected tab.
export function connection(player,root){
  const id=player.credentials();
  const owns=()=>{
    const current=player.credentials();
    return root.isConnected&&!player.get().loggedOut&&id.playerId===current.playerId&&
      id.sessionToken===current.sessionToken;
  };
  return async (resource,params)=>{
    if(!owns()||!id.sessionToken||location.pathname!=='/dev/home-library/'||!window.devSocialOptIn)
      throw Error('先にDEVで再同期してください。');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
    try{
      const r=await fetch('/dev/platform/social/'+resource,{
        method:'POST',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({...params,playerId:id.playerId,sessionToken:id.sessionToken})
      });
      if(!owns()||r.status===401)throw Error('プロフィールを再接続してください。');
      if(r.status===403)throw Error('公開設定を確認してください。');
      if(r.status===409)throw Error('対象の記録または相手の同意を確認できません。');
      if(!r.ok)throw Error('通信できません。更新して状態を確認してください。');
      const value=await r.json();
      if(!owns()||value?.version!==1)throw Error('再読み込みしてください。');
      return value;
    }finally{clearTimeout(timer);}
  };
}
export const warning=error=>/^[ぁ-んァ-ヶ一-龠A-Z]+.*。$/.test(error?.message||'')?error.message:'通信を確認して、もう一度お試しください。';
