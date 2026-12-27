// Inserted in the original module so the controls use its mute switch,
// audio buses and pause clock. No access to the legacy service URL.
export function wire({$,playClock,initAudio,muted,sound,menu,inMenu,refresh,motion}){
  let cab,loading;
  async function open(route){
    if(loading||!inMenu())return;
    if(!route.startsWith('#'))initAudio();
    loading=true;
    $('expressStart').disabled=true;
    try{
      if(!cab){
        const {train}=await import('/dev/refresh/next/gunman/express.js');
        cab=await train({clock:playClock,muted,sound,initAudio,motion,
          changeMute:()=>$('mute').click(),close(){
            $('arena').inert=false;
            document.querySelector('header').inert=false;
            menu();refresh();$('expressStart').focus({preventScroll:true});
          }});
      }
      if(!inMenu())return;
      $('arena').inert=true;
      document.querySelector('header').inert=true;
      cab.open(route);
    }catch{
      $('arena').inert=false;
      document.querySelector('header').inert=false;
      $('menuNotice').textContent='列車を読み込めません。接続を確認してもう一度開いてください。';
    }finally{loading=false;$('expressStart').disabled=false;}
  }
  $('expressStart').onclick=()=>open('menu');
  const route=()=>{if(/^#(?:express|study-(?:feint|switch)|nr=\d{6}\.quickdraw|ch=.+)$/.test(location.hash))void open(location.hash);};
  window.addEventListener('hashchange',()=>{if(!cab?.visible())route();});
  route();
  return {open,visible:()=>!!cab?.visible(),active:()=>!!cab?.active(),online:()=>!!cab?.online()};
}
