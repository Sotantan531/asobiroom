import {ledger} from './ledger.js';
const $=id=>document.getElementById(id);
const key='asobiroom.dev.baseball-jackpot.pennant.v1';
function attach(api){
  const dialog=$('diamondRoom'),entry=$('pennant');
  let mode=null,stylesheet=null;
  function css(){
    if(!stylesheet)stylesheet=new Promise((ok,fail)=>{
      const sheet=document.createElement('link');
      sheet.rel='stylesheet';
      sheet.href=new URL('cup.css',import.meta.url).href;
      sheet.onload=ok;
      sheet.onerror=()=>{sheet.remove();stylesheet=null;fail(Error('Cannot load cup styles'));};
      document.head.append(sheet);
    });
    return stylesheet;
  }
  const challenge=window.AsobiNext?.challenge('pennant');
  function title(){
    entry.hidden=false;
    let active=false;
    try{active=!!JSON.parse(localStorage.getItem(key))?.active;}catch{}
    $('pennantLabel').textContent=active?'中断した大会を再開':challenge?'同じ大会に挑戦':'球団を育てて3試合';
  }
  async function start(){
    if(entry.disabled)return;
    api.audio.unlock();
    entry.disabled=true;
    const label=$('pennantLabel').textContent;
    $('pennantLabel').textContent='球場を準備中…';
    try{
      const [{cup}]=await Promise.all([import('./cup.js'),css()]);
      if($('intro').hidden||$('dialog').open)return;
      mode??=cup(api,challenge,title);
      mode.open();
    }catch{
      api.notify('野球場を読み込めません。通信を確認して、もう一度お試しください。',3400);
    }finally{
      $('pennantLabel').textContent=label;
      entry.disabled=false;
    }
  }
  entry.onclick=start;
  window.addEventListener('pagehide',e=>{if(!e.persisted)mode?.release();});
  return {
    open:()=>dialog.open,playing:()=>dialog.open&&!!mode?.playing(),
    warning:()=>dialog.open&&mode?.warning(),title,
    rules(zone){
      const p=document.createElement('p');
      p.textContent='青波カップは別セーブの特別編。選手生活を引退した選手を、次の大会の控え野手として招待できます。';
      zone.prepend(p);
    },
    history(zone,state){
      const games=state.log.filter(x=>x.duel?.outcome);
      if(!games.length)return;
      const launch=document.createElement('button');
      launch.id='careerRewind';launch.textContent='過去の打席を振り返る　'+games.length+'打席';
      launch.onclick=async()=>{
        launch.disabled=true;
        try{
          const {rewind}=await import('./rewind.js');
          if(launch.isConnected&&$('dialog').open)rewind(zone,api.game.art,games);
        }catch{api.notify('打席の映像を読み込めませんでした。',2400);}
        finally{launch.disabled=false;}
      };
      zone.prepend(launch);
    },
    finish(s){
      if(s.career&&s.log.length===16)window.AsobiNext?.finish({
        mode:'career',label:'選手生活',score:s.career.hits,unit:'安打',won:s.career.wins>=5,
        highlight:s.career.wins>=7||s.career.hr>=220
      });
    }
  };
}
export const expansion={attach,ledger};
