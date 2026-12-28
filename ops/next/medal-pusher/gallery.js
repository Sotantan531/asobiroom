import {$,put,reveal,item,clock,reduced} from '../../labs/arcade/hall.js';
import {badges,groups,measure,levels} from './keeps.js';
import {medal} from './engraving.js';
import {stops} from './lens.js';

const press=(el,value)=>el.setAttribute('aria-pressed',String(value));
const unlocked=[3,2,3,4,5,2];
export function gallery({park,state,enter,resize,render,refresh,audio}){
  let from='menu',selected=0,detail=null,paused=false,preview=false,job=0,last=0,drag;
  const step=()=>park.stage<7?'あと'+(levels[park.stage][0]-park.size)+'種類で'+levels[park.stage][1]:'すべての遊具が完成';
  const current=()=>preview?7:park.stage;
  const pulse=()=>{
    if(park.value.pulse&&typeof navigator.vibrate==='function')try{navigator.vibrate(18)}catch{}
  };
  function update(){
    const v=park.value;
    const name=badges.find(b=>b[0]===v.coat)?.[1]||'星の刻印';
    put('wearing','装着中　'+name+'　・　銀と金の全メダルに反映');
    put('decoration','遊具の表示　'+(v.rides?'オン':'オフ'));
    put('buzz','振動　'+(v.pulse?'オン':'オフ'));
    put('protection',park.note);
    reveal('buzz',typeof navigator.vibrate==='function');
    press($('decoration'),v.rides);press($('buzz'),v.pulse);
    put('gathered','記念メダル　'+park.size+' / '+badges.length+' 種類');
    put('opened',step());
    $('restore').disabled=v.coat==='original';
    for(const [i,b]of [...$('discs').children].entries()){
      const id=badges[6*Math.floor(selected/6)+i][0];
      b.toggleAttribute('data-active',v.coat===id);
      press(b,i===selected%6);
    }
    const [id,title,d,k,goal,unit]=badges[selected];
    const amount=measure(v.stats,k);
    const has=v.earned[id];
    put('awardMode',(selected<18?'通常台':'今月の台')+'　'+(has?'獲得済み':'未獲得'));
    put('awardName',title);put('criteria',d);
    medal($('enamel').getContext('2d'),id,!!has);
    put('attained',has?'獲得 '+new Date(has).toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'}):
      amount+' / '+goal+' '+unit);
    $('advance').max=goal;$('advance').value=Math.min(goal,amount);
    $('advance').setAttribute('aria-label',title+'の進み具合');
    $('equip').disabled=!has||id===v.coat;
    put('equip',!has?'未獲得':id===v.coat?'装着中':'この刻印を使う');
  }
  function chapter(i){
    selected=i;
    const n=Math.floor(selected/6);
    for(const [j,b]of [...$('chapters').children].entries())press(b,j===n);
    const group=badges.slice(6*n,6*n+6);
    $('discs').replaceChildren(...group.map(([id,title],k)=>{
      const b=item('button'),plate=item('canvas');
      plate.width=plate.height=160;
      const have=!!park.value.earned[id];
      medal(plate.getContext('2d'),id,have);
      b.toggleAttribute('data-have',have);
      b.setAttribute('aria-label',title+'　'+(have?'獲得済み':'未獲得'));
      b.append(plate,item('span',title));
      b.onclick=()=>{selected=n*6+k;audio.effect('angle',k%2);update()};
      return b;
    }));
    update();
  }
  for(const [i,g]of groups.entries()){
    const b=item('button',g);
    b.onclick=()=>{audio.effect('view');chapter(i*6)};
    $('chapters').append(b);
  }
  function open(){
    from=state();
    park.refresh();enter('collection');
    const name=park.round.at(-1);
    const index=badges.findIndex(b=>name?b[1]===name:b[0]===park.coat);
    chapter(index>=0?index:selected);
    $('collection').scrollTop=0;
    $('backDoor').focus({preventScroll:true});
  }
  for(const id of ['parkGate','visit'])$(id).onclick=open;
  function set(k,v){park.set(k,v);update();refresh();resize()}
  $('decoration').onclick=()=>set('rides',!park.value.rides);
  $('buzz').onclick=()=>{set('pulse',!park.value.pulse);pulse()};
  function equip(id){
    audio.unlock();set('coat',id);pulse();
    audio.tone(1367,.21,.039,0,'nickel');
    audio.tone(2567,.076,.021,.021,'nickel');
  }
  $('equip').onclick=()=>{
    const id=badges[selected][0];if(park.value.earned[id])equip(id);
  };
  $('restore').onclick=()=>equip('original');
  $('backDoor').onclick=()=>{
    enter(from);resize();refresh();
    $(from==='results'?'visit':'parkGate').focus({preventScroll:true});
  };

  function cancel(){
    if(job)clock.cancelAnimationFrame(job);
    job=0;last=0;
  }
  function running(t){
    job=0;
    if(!detail||state()!=='models'||paused||document.hidden)return;
    if(last&&t-last<1000/40){job=clock.requestAnimationFrame(running);return}
    if(last)detail.time+=Math.max(0,Math.min(.08,(t-last)/1000));
    last=t;render();
    job=clock.requestAnimationFrame(running);
  }
  function animate(){
    cancel();
    put('still',paused?'動かす':'停止');
    reveal('still',!reduced);
    if(!paused&&!reduced)job=clock.requestAnimationFrame(running);
  }
  function view(index){
    detail.index=index;detail.angle=detail.pitch=0;drag=null;
    press($('exhibit'),preview);
    put('previewStamp',preview?'完成見本 ・ 保存や獲得なし':'自分の遊園地');
    put('stopName',stops[index][0]);
    put('unlockGuide',preview&&park.stage<unlocked[index]?
      '記念メダル'+levels[unlocked[index]-1][0]+'種類で登場':'ドラッグで向きを調整');
    reveal('exhibit',park.stage>=2);
    put('exhibit',preview&&park.stage>=2?'自分の台':'完成見本');
    resize();animate();
  }
  function change(by){
    for(let i=1;i<=stops.length;i++){
      const index=(detail.index+stops.length+by*i)%stops.length;
      if(unlocked[index]<=current()){view(index);break}
    }
  }
  $('visitPark').onclick=()=>{
    paused=reduced;preview=park.stage<2;detail={time:0};
    enter('models');view(current()>=3?0:5);
    $('exitTour').focus({preventScroll:true});
  };
  function exit(){
    cancel();detail=drag=null;enter('collection');resize();
    $('visitPark').focus({preventScroll:true});
  }
  $('exitTour').onclick=exit;
  $('prevRide').onclick=()=>change(-1);
  $('nextRide').onclick=()=>change(1);
  $('still').onclick=()=>{paused=!paused;animate()};
  $('exhibit').onclick=()=>{
    if(park.stage<2)return;
    preview=!preview;
    view(current()>=unlocked[detail.index]?detail.index:current()>=3?0:5);
  };
  function rotate(a,b){
    const max=detail.index===0?.47:.656;
    detail.angle=Math.max(-max,Math.min(max,a));
    detail.pitch=Math.max(-.14,Math.min(.321,b));render();
  }
  $('toLeft').onclick=()=>rotate(detail.angle-.2,detail.pitch);
  $('centerLook').onclick=()=>rotate(0,0);
  $('toRight').onclick=()=>rotate(detail.angle+.2,detail.pitch);
  const canvas=$('canvas');
  canvas.addEventListener('pointerdown',e=>{
    if(!detail||e.button!==0||drag)return;
    drag={x:e.clientX,y:e.clientY,a:detail.angle,b:detail.pitch,i:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!detail||drag?.i!==e.pointerId)return;
    rotate(drag.a-(e.clientX-drag.x)*.005,drag.b+(e.clientY-drag.y)*.0025);
  });
  canvas.addEventListener('lostpointercapture',e=>{if(drag?.i===e.pointerId)drag=null});
  document.addEventListener('visibilitychange',()=>{if(detail)document.hidden?cancel():animate()});
  document.addEventListener('keydown',e=>{
    if(!detail||e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
       document.querySelector('dialog[open]'))return;
    const by=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
    if(!by)return;
    e.preventDefault();change(by);
  });
  return {pulse,cancel,get closeup(){return detail},get tier(){return current()}};
}
