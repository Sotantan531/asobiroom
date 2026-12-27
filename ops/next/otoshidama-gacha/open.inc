let fair=null,entering=false;
const street=$('fair');
function atMarket(){return !street.hidden;}
async function visitMarket(){
  if(entering||atMarket()||batch||preview||!['result','ready'].includes(phase)||document.querySelector('dialog[open]'))return;
  entering=true;$('pass').disabled=true;
  try{
    const [library]=await Promise.all([
      import('/dev/refresh/next/otoshidama-gacha/fair.js'),
      fair||new Promise((resolve,reject)=>{
        const s=document.createElement('link');s.rel='stylesheet';s.href='/dev/refresh/next/otoshidama-gacha/fair.css';
        s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('CSS'));};document.head.append(s);
      })
    ]);
    if(batch||preview||phase==='opening'||document.querySelector('dialog[open]'))return;
    cancelMotion();music.stop();latest();stats();
    $('app').inert=true;street.hidden=false;
    fair??=library.createFair({
      root:street,items:ITEMS,rarities:RARITIES,clock:playClock,draw,music,motion,markStart,
      read:()=>state,protected:()=>protect,
      pull(){
        latest();markStart();const item=draw();
        const entry={item,first:!state.found[item.id]?.count};
        const award=commit([entry]);stats();
        return {...entry,award};
      },
      leave(){
        $('app').inert=false;street.hidden=true;ready();
        $('pass').focus({preventScroll:true});
      }
    });
    await fair.open();
  }catch(error){
    console.warn('福の市の読込に失敗しました',error);
    $('app').inert=false;street.hidden=true;wake();
    $('notice').textContent='福の市を読み込めません。接続を確認してもう一度押してください。';
  }finally{entering=false;$('pass').disabled=!!batch||!!preview||phase==='opening';}
}
$('pass').onclick=visitMarket;
addEventListener('storage',e=>{
  if(e.key===key&&!protect&&!batch&&phase!=='opening'){
    latest();stats();
    if(atMarket())fair?.updated?.();
  }
});
$('replayGift').onclick=()=>{
  if(phase!=='result'||!lastItem||batch||preview||atMarket())return;
  music.resume();
  beginPull({item:lastItem,first:false,replay:true});
};
