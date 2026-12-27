import {ledger} from './ledger.js';
const $=id=>document.getElementById(id);
function attach(api){
  const entry=$('spire'),dialog=$('spireRoom'),label=$('spireLabel');
  let module=null,style=null;
  const code=location.hash.match(/^#tower=(\d{1,10})\.([0-2])\.([01])\.(\d{1,5})$/);
  const link=code&&Number(code[1])>0&&Number(code[1])<=2147483647?
    {mode:'abyss',seed:Number(code[1]),params:{order:Number(code[2]),trial:Number(code[3]),rules:1},score:Number(code[4])}:
    window.AsobiNext?.challenge('abyss');
  function loadCSS(){
    if(!style)style=new Promise((ok,fail)=>{
      const css=document.createElement('link');
      css.rel='stylesheet';
      css.href=new URL('tower.css',import.meta.url).href;
      css.onload=ok;css.onerror=()=>{css.remove();style=null;fail(Error('Tower styles'));};
      document.head.append(css);
    });
    return style;
  }
  function title(){
    let active=false;
    try{active=!!JSON.parse(localStorage.getItem('asobiroom.dev.dungeon-jackpot.abyss.v1'))?.active;}catch{}
    label.textContent=active?'中断した旅を再開':link?'同じ塔への挑戦状':'装備を鍛え、3つの灯を救う';
    entry.hidden=false;
  }
  entry.onclick=async()=>{
    if(entry.disabled||dialog.open)return;
    api.audio.unlock();entry.disabled=true;
    label.textContent='塔を準備中…';
    try{
      const [{tower}]=await Promise.all([import('./tower.js'),loadCSS()]);
      if($('intro').hidden||$('dialog').open)return;
      module??=tower(api,link,title);
      module.open();
    }catch{
      api.notify('塔を読み込めません。接続を確認してから、もう一度お試しください。',3900);
    }finally{entry.disabled=false;title();}
  };
  window.addEventListener('pagehide',event=>{if(!event.persisted)module?.release();});
  return {
    open:()=>dialog.open,playing:()=>dialog.open&&!!module?.playing(),
    warning:()=>dialog.open&&module?.warning(),title,
    rules(zone){
      const p=document.createElement('p');
      p.textContent='特別編「逆さの塔」は別セーブです。装備の組み合わせを試し、守護者の構えを崩しながら灯の精を救い出します。';
      zone.prepend(p);
    },
    history(zone,state){
      if(!state.log.some(row=>row.turns?.length))return;
      const action=document.createElement('button');
      action.id='spireClassicOpen';action.textContent='記録から戦闘を再生';
      action.onclick=async()=>{
        if($('spireClassic'))return;
        action.disabled=true;
        try{
          const {legacy}=await import('./legacy.js');
          if(action.isConnected&&$('dialog').open&&!legacy(zone,state.log))
            action.textContent='再生に必要な手順がありません';
        }catch{action.textContent='戦闘を再度読み込む';}
        finally{action.disabled=false;}
      };
      zone.prepend(action);
    },
    finish(s){
      if(s.log?.length&&s.phase==='ending')window.AsobiNext?.finish({
        mode:'dungeon',label:'迷宮探索',score:s.defeated,unit:'体',won:s.won,highlight:s.won
      });
    }
  };
}
export const expansion={attach,ledger};
