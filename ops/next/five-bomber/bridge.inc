updateBest();
state.phase='menu';
paintLanes();
updateHUD();
const station=$('railway'),shell=$('app');
const quit=$('railQuit'),confirm=$('railStop');
// Lift the modal out of the stage's isolated stacking context.
shell.append($('overlay'));
let rail,loading=false;
const directions=$('modal-menu').querySelector('p');
function instructions(){
  const hyper=document.querySelector('.mode-card.active')?.dataset.mode==='hyper';
  directions.replaceChildren(hyper?'60秒で10個の答えを集めよう。':'30秒で5個の答えを集めよう。',
    document.createElement('br'),hyper?'5つの席を2周するとクリア。':'正解すると次の席へ進みます。',
    document.createElement('br'),'3ラウンドの合計得点を競います。');
}
instructions();
for(const b of document.querySelectorAll('.mode-card'))b.addEventListener('click',instructions);
function classic(){
  station.hidden=true;
  shell.hidden=false;
  menu();
  scrollTo(0,0);
  $('start-btn').focus({preventScroll:true});
}
AsobiRoom.connect({
  active:()=>station.hidden?state.phase==='playing':Boolean(rail?.active()),
  online:()=>AsobiNext.roomActive()
});
function exit(){
  if(state.phase!=='playing'){menu();return;}
  AsobiRoom.pause();
  confirm.showModal();
}
confirm.addEventListener('close',()=>{
  if(confirm.returnValue==='quit')menu();
  confirm.returnValue='';
  AsobiRoom.resume();
});
quit.onclick=exit;
$('railClassic').onclick=exit;
async function open(user){
  if(loading)return;
  loading=true;
  const opener=$('railOpen');
  try{
    if(!rail){
      const {connect}=await import('./rail-app.js');
      if(!$('railSheet').sheet){
        if(user)$('railSheet').href='./night.css?retry=1';
        await new Promise((resolve,reject)=>{
          if($('railSheet').sheet)return resolve();
          const t=window.setTimeout(()=>reject(Error('night')),2400);
          $('railSheet').onload=()=>{window.clearTimeout(t);resolve();};
        });
      }
      rail=connect({station,bank,lookup,normalize,tone,classic,currentBest});
    }
    if(state.phase!=='menu')return;
    shell.hidden=true;
    station.hidden=false;
    rail.arrive();
  }catch(e){
    console.warn('星継ぎ鉄道の読み込み',e);
    shell.hidden=false;
    station.hidden=true;
    opener.textContent='星継ぎ鉄道を再読込';
    opener.onclick=()=>location.reload();
  }finally{loading=false;delete document.documentElement.dataset.boarding;}
}
$('railRules').onclick=()=>$('rules-btn').click();
$('railSound').onclick=()=>{
  $('sound-btn').click();
  $('railSound').textContent=state.sound?'音 ON':'音 OFF';
};
$('sound-btn').addEventListener('click',()=>{$('railSound').textContent=state.sound?'音 ON':'音 OFF';});
$('railOpen').onclick=()=>open(true);
if(location.hash!=='#classic')open(false);
document.addEventListener('asobi:resume',()=>{if(station.hidden&&state.phase==='playing')$('answer-input').focus({preventScroll:true});});
const resize=()=>{
  const v=window.visualViewport;
  const h=Math.round(v?.height||innerHeight);
  document.documentElement.style.setProperty('--rail-height',h+'px');
  document.documentElement.toggleAttribute('data-rail-keys',h<innerHeight*.78&&document.activeElement?.tagName==='INPUT');
};
window.visualViewport?.addEventListener('resize',resize);
window.addEventListener('resize',resize);
resize();
