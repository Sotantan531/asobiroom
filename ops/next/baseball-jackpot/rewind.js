import {button,el,select,row,note} from './widgets.js';
// The original field renderer is the animation, including the outgoing
// ball and the catch. Scrubbing never calls atBat, swing or settle.
export function rewind(zone,art,games){
  const parent=zone.closest('dialog');
  const cached=Array.from(zone.childNodes);
  let index=games.length-1,q=0,speed=.5,raf=0,last=0;
  const cleanup=()=>{
    stop();
    parent.removeEventListener('close',cleanup);
    document.removeEventListener('visibilitychange',stop);
  };
  zone.replaceChildren();
  zone.scrollTop=0;
  const heading=el(zone,'h3','打席ライブラリ');
  const list=select(zone,'打席',games.map(r=>r.age+'歳　'+r.duel.title),index,i=>{
    stop();index=i;seek(0);
  },'careerSelect');
  const canvas=el(zone,'canvas');canvas.id='careerDisplay';canvas.width=960;canvas.height=578;
  const label=el(zone,'p');
  const scrub=el(zone,'input');scrub.type='range';scrub.min=0;scrub.max=1000;scrub.value=0;
  scrub.id='careerScrub';scrub.setAttribute('aria-label','再生位置');
  const actions=row(zone);
  const play=button(actions,'再生','careerPlay',()=>{
    if(raf)return stop();
    last=performance.now();if(q>=1)seek(0);
    play.textContent='一時停止';
    raf=requestAnimationFrame(animate);
  });
  button(actions,'打つ瞬間','careerHit',()=>{stop();seek(.479);});
  select(actions,'再生速度',['0.25倍','0.5倍','1倍'],1,i=>{speed=[.25,.5,1][i];});
  note(zone,'その打席の記録と元の試合画面を使っています。');
  button(zone,'選手の記録に戻る','careerBack',()=>{
    cleanup();zone.replaceChildren(...cached);zone.scrollTop=0;
  });
  function seek(n){
    q=n;scrub.value=String(Math.round(q*1000));
    const duel=games[index].duel;
    const c=canvas.getContext('2d');c.clearRect(0,0,960,578);
    art.field({c,w:960,h:578},{index:duel.index,duel},q,false);
    label.textContent='打力 '+duel.base+' ＋ '+duel.bonus+'　目標 '+duel.target+'　'+
      ({HR:'本塁打',HIT:'安打',OUT:'アウト'}[duel.outcome]||'');
  }
  function stop(){
    cancelAnimationFrame(raf);raf=0;play.textContent='再生';
  }
  function animate(now){
    if(!parent.open||!canvas.isConnected)return cleanup();
    seek(Math.min(1,q+(now-last)*speed/3260));last=now;
    if(q===1)return stop();
    raf=requestAnimationFrame(animate);
  }
  scrub.oninput=()=>{stop();seek(Number(scrub.value)*.001);};
  parent.addEventListener('close',cleanup);
  document.addEventListener('visibilitychange',stop);
  seek(0);list.focus();
}
